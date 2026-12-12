import {
    type GameGateContext,
    type GameSaveBundle,
    type GameTaskDefinition,
    hasGameGateBlockers,
    resumedProgress,
    resumes,
    taskGateBlockers,
} from '@catcup/shared';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { entityTaskEntries, entityText, gateContext, taskSteps, taskText } from '../../lib/game';
import { DoneBadge, LockBadge, useLockHint } from './shared';

/**
 * The task runner: the six kinds, and the place each one holds.
 *
 * This is the one place where the host does real work of its own — a timer has
 * to survive a re-render, a sequence has to hold its place between steps, and a
 * rhythm has to keep audio and highlights on the same beat. Everything else in
 * a game is a list or a figure.
 *
 * **The place is on the save.** The clock, a counter's tally and a sequence's
 * step are written through the progress route, whose `startedAt` the server
 * stamps from its own clock; the runner reads them back on mount, so leaving
 * the entity, switching view or reloading the page costs nothing. The browser
 * is still where the tick paints, because it is where the person is — and the
 * server still owns the floor, measuring a running timer from that stamp rather
 * than from a number the client sends. RFC 0008 §3.3.
 */

/** How often the timer repaints. Four a second is smooth and cheap. */
const TICK_MS = 250;

/**
 * A clock that starts where the save says it already is.
 *
 * `elapsed` is painted locally and `anchor` is what the save holds: a running
 * record's `startedAt`, or `null` when nothing is running. A local anchor is
 * what lets the tick begin before the round trip returns; the first record from
 * the save then replaces it, and from then on the two agree. `reset` drops the
 * local paint to zero, which is what a cancelled timer shows.
 */
function useClock(seconds: number, anchor: string | null): { elapsed: number; reset: () => void } {
    const [elapsed, setElapsed] = useState(0);

    useEffect(() => {
        if (!anchor) {
            setElapsed(0);
            return;
        }
        const started = Date.parse(anchor);
        if (!Number.isFinite(started)) {
            setElapsed(0);
            return;
        }
        const paint = () => setElapsed(Math.min(seconds, Math.max(0, (Date.now() - started) / 1000)));
        paint();
        const timer = window.setInterval(paint, TICK_MS);
        return () => window.clearInterval(timer);
    }, [anchor, seconds]);

    return { elapsed, reset: () => setElapsed(0) };
}

/** A local `startedAt`, used for the first paint before the server's stamp returns. */
function localStamp(): string {
    return new Date().toISOString();
}

export interface TaskRunnerProps {
    bundle: GameSaveBundle;
    /** The entity whose tasks are being run. */
    entityId: string | null;
    /** One task to show, or every task in the entity when absent. */
    taskId: string | null;
    onComplete: (task: GameTaskDefinition, elapsedSeconds?: number) => void;
    onDismiss: (task: GameTaskDefinition) => void;
    /** Write a running task's place to the save, or clear it when `progress` is null. */
    onProgress: (task: GameTaskDefinition, progress: { count?: number; step?: number } | null) => void;
    busy: boolean;
    completed: ReadonlySet<string>;
}

export function TaskRunnerView({
    bundle,
    entityId,
    taskId,
    onComplete,
    onDismiss,
    onProgress,
    busy,
    completed,
}: TaskRunnerProps) {
    const { t } = useI18n();
    const entity = bundle.entities.find((candidate) => candidate.id === entityId) ?? bundle.entities[0] ?? null;
    const entries = useMemo(() => (entity ? entityTaskEntries(entity) : []), [entity]);
    const tasks = entries.map(({ task }) => task);
    const context = gateContext(bundle, completed);
    const inlineChildren = new Set(
        tasks.flatMap((task) => (task.kind === 'composite' ? (task.children ?? []).map((child) => child.id) : [])),
    );
    const shown = taskId
        ? entries.filter(({ task }) => task.id === taskId)
        : entries.filter(({ task }) => !inlineChildren.has(task.id));

    if (!entity || shown.length === 0) {
        return <p className="p-4 text-sm text-muted">{t('game.noSaveYet')}</p>;
    }

    return (
        <div className="space-y-3 p-4">
            <header className="flex items-center justify-between">
                <h2 className="font-display text-lg text-parchment">{entityText(bundle, entity, 'name')}</h2>
                <DoneBadge
                    done={tasks.filter((task) => completed.has(task.id)).length}
                    total={tasks.length}
                    label={t('game.tasksDone')}
                />
            </header>
            {shown.map((entry) => (
                <TaskPanel
                    key={entry.task.id}
                    entry={entry}
                    bundle={bundle}
                    context={context}
                    completed={completed}
                    busy={busy}
                    onComplete={onComplete}
                    onDismiss={onDismiss}
                    onProgress={onProgress}
                />
            ))}
        </div>
    );
}

function TaskPanel({
    entry,
    bundle,
    context,
    completed,
    busy,
    onComplete,
    onDismiss,
    onProgress,
}: {
    entry: ReturnType<typeof entityTaskEntries>[number];
    bundle: GameSaveBundle;
    context: GameGateContext;
    completed: ReadonlySet<string>;
    busy: boolean;
    onComplete: TaskRunnerProps['onComplete'];
    onDismiss: TaskRunnerProps['onDismiss'];
    onProgress: TaskRunnerProps['onProgress'];
}) {
    const { t } = useI18n();
    const { task } = entry;
    const label = taskText(bundle, task, 'label');
    const prompt = task.prompt ? taskText(bundle, task, 'prompt') : '';
    const steps = taskSteps(bundle, task);
    const blockers = taskGateBlockers(entry, context);
    const locked = hasGameGateBlockers(blockers);
    const hint = useLockHint(bundle, blockers);
    const done = completed.has(task.id);
    const hasChildren = task.kind === 'composite' && Boolean(task.children?.length);
    const seconds = task.seconds ?? 0;

    // The record the save holds for this task, if it is the one running.
    const saved = resumes(bundle.save.inProgress, task) ? bundle.save.inProgress : null;
    const restored = useMemo(() => (saved ? resumedProgress(saved, task) : null), [saved, task]);

    // A timer begins from the record; a counter and a sequence from its tally
    // and step. What is painted locally before the save answers is anchored on
    // a fresh stamp, so pressing Begin shows the clock moving at once.
    const [anchor, setAnchor] = useState<string | null>(null);
    const [count, setCount] = useState(restored?.count ?? 0);
    const [step, setStep] = useState(restored?.step ?? 0);
    const { elapsed, reset } = useClock(seconds, anchor && !done && !locked && task.kind !== 'instant' ? anchor : null);

    // The save is the source of truth, and it can change under this panel: a
    // second tab begins or cancels the same task. Taking the record again only
    // when it actually differs is what keeps a Begin from being undone by the
    // render that its own response causes.
    const savedStart = saved?.startedAt ?? null;
    useEffect(() => {
        setCount(restored?.count ?? 0);
        setStep(restored?.step ?? 0);
        if (task.kind === 'duration' || task.kind === 'timed') {
            setAnchor(savedStart);
        }
        // A counter and a sequence have no clock; `savedStart` is what tells
        // this effect the save said something new.
    }, [restored?.count, restored?.step, savedStart, task.kind]);

    const started = anchor !== null || saved !== null;
    const remaining = Math.max(0, seconds - elapsed);
    const ready = task.kind === 'duration' || task.kind === 'timed' ? elapsed >= seconds : true;

    const finish = () => {
        onComplete(task, task.kind === 'duration' || task.kind === 'timed' ? Math.round(elapsed) : undefined);
        setAnchor(null);
        reset();
    };
    const begin = () => {
        setAnchor(localStamp());
        onProgress(task, {});
    };
    const cancel = () => {
        setAnchor(null);
        reset();
        onProgress(task, null);
    };
    const advance = (next: { count?: number; step?: number }) => {
        if (next.count !== undefined) setCount(next.count);
        if (next.step !== undefined) setStep(next.step);
        onProgress(task, next);
    };

    return (
        <section aria-labelledby={`task-${task.id}`} className="rounded-xl border border-line-soft bg-surface/40 p-3">
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <h3 id={`task-${task.id}`} className="text-sm font-medium text-parchment">
                        {label}
                    </h3>
                    {prompt ? <p className="mt-1 text-caption leading-relaxed text-muted">{prompt}</p> : null}
                </div>
                {done ? <span className="text-caption text-sage">{t('game.tasksDone')}</span> : null}
            </div>

            {locked ? (
                <div className="mt-2">
                    <LockBadge hint={hint} showHint />
                </div>
            ) : done && !hasChildren ? null : task.kind === 'instant' || (task.kind === 'composite' && !hasChildren) ? (
                <div className="mt-3">
                    <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={busy} onClick={finish}>
                        {t('game.finish')}
                    </button>
                </div>
            ) : task.kind === 'duration' || task.kind === 'timed' ? (
                <div className="mt-3 space-y-2">
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                        <div
                            className="h-full rounded-full bg-amber transition-[width] duration-200 ease-linear"
                            style={{ width: `${seconds > 0 ? Math.min(100, (elapsed / seconds) * 100) : 0}%` }}
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="tabular-nums text-caption text-muted">
                            {t('game.remaining', { seconds: Math.ceil(remaining) })}
                        </span>
                        <span className="flex-1" />
                        {started ? (
                            <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={cancel}>
                                <RotateCcw size={12} aria-hidden="true" /> {t('game.cancel')}
                            </button>
                        ) : (
                            <button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={begin}>
                                <Play size={13} aria-hidden="true" /> {t('game.begin')}
                            </button>
                        )}
                        <button
                            type="button"
                            className="btn-primary px-3 py-1.5 text-sm"
                            disabled={busy || !ready || !started}
                            onClick={finish}
                        >
                            {t('game.finish')}
                        </button>
                    </div>
                </div>
            ) : task.kind === 'counter' ? (
                <div className="mt-3 flex items-center gap-2">
                    <span className="tabular-nums text-caption text-muted">
                        {t('game.counterDone', { count, total: task.count ?? 1 })}
                    </span>
                    <span className="flex-1" />
                    <button
                        type="button"
                        className="btn-ghost px-2 py-1 text-xs"
                        onClick={() => advance({ count: Math.max(0, count - 1) })}
                    >
                        −
                    </button>
                    <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-sm"
                        onClick={() => advance({ count: Math.min(task.count ?? 1, count + 1) })}
                    >
                        {t('game.counter')}
                    </button>
                    <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-sm"
                        disabled={busy || count < (task.count ?? 1)}
                        onClick={finish}
                    >
                        {t('game.finish')}
                    </button>
                </div>
            ) : task.kind === 'sequence' && steps ? (
                <div className="mt-3 space-y-2">
                    <p className="text-sm text-parchment-dim">
                        {t('game.steps', { index: Math.min(step + 1, steps.length), total: steps.length })}
                    </p>
                    <p className="rounded-lg border border-line-soft bg-surface-2/50 px-3 py-2 text-sm text-parchment">
                        {steps[step] ?? ''}
                    </p>
                    <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-sm"
                        disabled={busy}
                        onClick={() => {
                            if (step + 1 < steps.length) {
                                advance({ step: step + 1 });
                            } else {
                                finish();
                            }
                        }}
                    >
                        {step + 1 < steps.length ? t('game.next') : t('game.finish')}
                    </button>
                </div>
            ) : task.kind === 'composite' ? (
                <ul className="mt-3 space-y-1.5">
                    {(task.children ?? []).map((child) => (
                        <li key={child.id}>
                            <TaskPanel
                                entry={{ entity: entry.entity, task: child, ancestors: [...entry.ancestors, task] }}
                                bundle={bundle}
                                context={context}
                                completed={completed}
                                busy={busy}
                                onComplete={onComplete}
                                onDismiss={onDismiss}
                                onProgress={onProgress}
                            />
                        </li>
                    ))}
                </ul>
            ) : (
                // `rhythm` needs audio kept in step with highlights; until that
                // renderer lands, its completion is still recorded as a plain
                // confirmation rather than the task being ungated.
                <div className="mt-3 flex items-center gap-2">
                    <Pause size={12} className="text-muted" aria-hidden="true" />
                    <span className="text-caption text-muted">
                        {task.bpm ?? 60} bpm · {task.beats ?? 0} beats
                    </span>
                    <span className="flex-1" />
                    <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={busy} onClick={finish}>
                        {t('game.finish')}
                    </button>
                </div>
            )}

            {task.dismissCost.length > 0 && !done && !locked ? (
                <div className="mt-2 flex items-center justify-between border-t border-line-soft/60 pt-2">
                    <span className="text-caption text-muted">{t('game.dismissCost')}</span>
                    <button
                        type="button"
                        className="text-caption text-muted underline-offset-2 transition hover:text-parchment hover:underline"
                        disabled={busy}
                        onClick={() => onDismiss(task)}
                    >
                        {t('game.dismiss')}
                    </button>
                </div>
            ) : null}
        </section>
    );
}
