import {
    type GameGateContext,
    type GameSaveBundle,
    type GameTaskDefinition,
    hasGameGateBlockers,
    taskGateBlockers,
} from '@catcup/shared';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { entityTaskEntries, entityText, gateContext, taskSteps, taskText } from '../../lib/game';
import { DoneBadge, LockBadge, useLockHint } from './shared';

/**
 * The task runner: the six kinds, and the clock each one needs.
 *
 * This is the one place where the host does real work of its own — a timer has
 * to survive a re-render, a sequence has to hold its place between steps, and a
 * rhythm has to keep audio and highlights on the same beat. Everything else in
 * a game is a list or a figure.
 *
 * The client owns the countdown and the server enforces the floor: a completion
 * sends how long it took, and `durationRefusal` on the server refuses one that
 * claims less than the task declares. That split is deliberate — the browser is
 * where the person is, so it is where a clock belongs, and trusting it entirely
 * would let a reload skip the waiting.
 */

/** How often the timer repaints. Four a second is smooth and cheap. */
const TICK_MS = 250;

function useClock(seconds: number, running: boolean): { elapsed: number; reset: () => void } {
    const [elapsed, setElapsed] = useState(0);
    const startedAt = useRef<number | null>(null);
    const base = useRef(0);

    useEffect(() => {
        if (!running) {
            return;
        }
        startedAt.current = Date.now();
        const timer = window.setInterval(() => {
            const since = startedAt.current === null ? 0 : (Date.now() - startedAt.current) / 1000;
            setElapsed(Math.min(seconds, base.current + since));
        }, TICK_MS);
        return () => {
            window.clearInterval(timer);
            base.current = 0;
            startedAt.current = null;
        };
    }, [running, seconds]);

    return {
        elapsed,
        reset: () => {
            base.current = 0;
            setElapsed(0);
        },
    };
}

export interface TaskRunnerProps {
    bundle: GameSaveBundle;
    /** The entity whose tasks are being run. */
    entityId: string | null;
    /** One task to show, or every task in the entity when absent. */
    taskId: string | null;
    onComplete: (task: GameTaskDefinition, elapsedSeconds?: number) => void;
    onDismiss: (task: GameTaskDefinition) => void;
    busy: boolean;
    completed: ReadonlySet<string>;
}

export function TaskRunnerView({ bundle, entityId, taskId, onComplete, onDismiss, busy, completed }: TaskRunnerProps) {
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
}: {
    entry: ReturnType<typeof entityTaskEntries>[number];
    bundle: GameSaveBundle;
    context: GameGateContext;
    completed: ReadonlySet<string>;
    busy: boolean;
    onComplete: TaskRunnerProps['onComplete'];
    onDismiss: TaskRunnerProps['onDismiss'];
}) {
    const { t } = useI18n();
    const { task } = entry;
    const label = taskText(bundle, task, 'label');
    const prompt = task.prompt ? taskText(bundle, task, 'prompt') : '';
    const steps = taskSteps(bundle, task);
    const blockers = taskGateBlockers(entry, context);
    const locked = hasGameGateBlockers(blockers);
    const hint = useLockHint(bundle, blockers);
    const [started, setStarted] = useState(false);
    const [step, setStep] = useState(0);
    const [count, setCount] = useState(0);
    const done = completed.has(task.id);
    const hasChildren = task.kind === 'composite' && Boolean(task.children?.length);
    const seconds = task.seconds ?? 0;
    const { elapsed, reset } = useClock(seconds, started && !done && !locked && task.kind !== 'instant');

    const remaining = Math.max(0, seconds - elapsed);
    const ready = task.kind === 'duration' || task.kind === 'timed' ? elapsed >= seconds : true;

    const finish = () => {
        onComplete(task, task.kind === 'duration' || task.kind === 'timed' ? Math.round(elapsed) : undefined);
        setStarted(false);
        reset();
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
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => {
                                    setStarted(false);
                                    reset();
                                }}
                            >
                                <RotateCcw size={12} aria-hidden="true" /> {t('game.cancel')}
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="btn-primary px-3 py-1.5 text-sm"
                                onClick={() => setStarted(true)}
                            >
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
                        onClick={() => setCount((value) => Math.max(0, value - 1))}
                    >
                        −
                    </button>
                    <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-sm"
                        onClick={() => setCount((value) => Math.min(task.count ?? 1, value + 1))}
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
                                setStep(step + 1);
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
