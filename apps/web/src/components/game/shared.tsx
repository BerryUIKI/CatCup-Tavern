import {
    entityGateBlockers,
    type GameEntityView,
    type GameGateBlockers,
    type GameSaveBundle,
    hasGameGateBlockers,
} from '@catcup/shared';
import { Check, Lock } from 'lucide-react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../lib/cn';
import {
    entityProgress,
    entityTasks,
    entityText,
    gameText,
    gateContext,
    mediaOf,
    mediaUrl,
    taskText,
} from '../../lib/game';

/**
 * The pieces every game view draws with.
 *
 * Each is the host's own — a pack chooses a view type and supplies content, and
 * nothing in the pack is code. Keeping the shared bits here is what makes the
 * nine view types one system rather than nine small ones.
 */

/** An entity's picture, falling back to its initial when the pack carries none. */
export function EntityArt({
    bundle,
    media,
    name,
    className,
    size = 44,
}: {
    bundle: GameSaveBundle;
    /** A media id from the pack's index, or `null` when the entity names none. */
    media: string | null;
    name: string;
    className?: string;
    size?: number;
}) {
    const url = media ? mediaUrl(bundle, media) : null;
    if (url) {
        return (
            <img
                src={url}
                alt=""
                width={size}
                height={size}
                className={cn('shrink-0 rounded-lg border border-line-soft object-cover', className)}
                style={{ width: size, height: size }}
            />
        );
    }
    // The initial rather than a blank box: a pack with no art still has names,
    // and a row of empty squares is harder to read than a row of letters.
    return (
        <span
            className={cn(
                'flex shrink-0 items-center justify-center rounded-lg border border-line-soft bg-surface-2 font-display text-parchment-dim',
                className,
            )}
            style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
            aria-hidden="true"
        >
            {name.slice(0, 1)}
        </span>
    );
}

/** Localize the reasons without translating author-written keys or values. */
export function useLockHint(bundle: GameSaveBundle, blockers: GameGateBlockers): string {
    const { t } = useI18n();
    const tasks = blockers.tasks.length ? requiredTaskNames(bundle, blockers.tasks) : [];
    const conditions = blockers.conditions.map(({ key, op, value }) =>
        t(`game.condition.${op}`, {
            key: gameText(
                bundle,
                Object.hasOwn(bundle.declarations, key) ? bundle.declarations[key]?.label || key : key,
            ),
            value: JSON.stringify(value),
        }),
    );
    return [tasks.length ? t('game.unlock', { tasks: tasks.join(', ') }) : '', ...conditions]
        .filter(Boolean)
        .join(' · ');
}

/** The lock badge a row carries when it cannot be opened yet. */
export function LockBadge({ hint, showHint = false }: { hint: string; showHint?: boolean }) {
    const { t } = useI18n();
    return (
        <span className="inline-flex flex-col gap-1">
            <span
                className="inline-flex items-center gap-1 self-start rounded-full border border-line-soft px-2 py-0.5 text-caption text-muted"
                title={hint || t('game.locked')}
            >
                <Lock size={11} aria-hidden="true" />
                {t('game.locked')}
            </span>
            {/* The hint on screen, not only in a tooltip: a pack whose first page is
                mostly locked rows reads as broken unless the row says what opens it. */}
            {showHint && hint ? <span className="text-caption text-muted">{hint}</span> : null}
        </span>
    );
}

/** A task's or an entity's completion state as a small figure. */
export function DoneBadge({ done, total, label }: { done: number; total: number; label?: string }) {
    // A `<span>` carries no role, so a label on it is ignored by assistive
    // technology; the figure is the label, and the tick is what needs the name.
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-caption',
                done === total && total > 0 ? 'bg-sage/15 text-sage' : 'border border-line-soft text-muted',
            )}
            title={label}
        >
            {done === total && total > 0 ? <Check size={11} aria-hidden="true" /> : null}
            {done}/{total}
        </span>
    );
}

/**
 * An entity row, as every list-shaped view draws one.
 *
 * `onOpen` is absent for an entity that cannot be opened, so the row is a
 * plain row rather than a disabled button: a locked thing in this interface is
 * read, not pressed (docs/DESIGN.md §Degrade, do not disable).
 */
export function EntityRow({
    bundle,
    entity,
    completed,
    onOpen,
}: {
    bundle: GameSaveBundle;
    entity: GameEntityView;
    completed: ReadonlySet<string>;
    onOpen?: () => void;
}) {
    const { t } = useI18n();
    const blockers = entityGateBlockers(entity, gateContext(bundle, completed));
    const unlocked = !hasGameGateBlockers(blockers);
    const hint = useLockHint(bundle, blockers);
    const progress = entityProgress(entity, completed);
    const name = entityText(bundle, entity, 'name');
    const description = entityText(bundle, entity, 'description');
    const content = (
        <>
            <EntityArt bundle={bundle} media={mediaOf(entity.media)} name={name} />
            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                    <span className="truncate text-sm text-parchment">{name}</span>
                    {!unlocked ? <LockBadge hint={hint} /> : null}
                </span>
                {description ? (
                    <span className="mt-0.5 block truncate text-caption text-muted">{description}</span>
                ) : null}
                {!unlocked && hint ? (
                    <span className="mt-0.5 block truncate text-caption text-amber/80">{hint}</span>
                ) : null}
            </span>
            <DoneBadge done={progress.done} total={progress.total} label={t('game.tasksDone')} />
        </>
    );

    if (!onOpen || !unlocked) {
        return <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 opacity-70">{content}</div>;
    }
    return (
        <button
            type="button"
            onClick={onOpen}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-amber"
        >
            {content}
        </button>
    );
}

/**
 * An entity as a picture card, for an `entity_list` in grid display.
 *
 * The same contract as `EntityRow` — open when unlocked, read when not — at a
 * size where the art leads and the name follows. A pack with no art for the
 * entity falls back to the initial, exactly as the row does.
 */
export function EntityCard({
    bundle,
    entity,
    completed,
    onOpen,
}: {
    bundle: GameSaveBundle;
    entity: GameEntityView;
    completed: ReadonlySet<string>;
    onOpen?: () => void;
}) {
    const { t } = useI18n();
    const blockers = entityGateBlockers(entity, gateContext(bundle, completed));
    const unlocked = !hasGameGateBlockers(blockers);
    const hint = useLockHint(bundle, blockers);
    const progress = entityProgress(entity, completed);
    const name = entityText(bundle, entity, 'name');
    const url = mediaUrl(bundle, mediaOf(entity.media) ?? '');
    const content = (
        <>
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-line-soft bg-surface-2">
                {url ? (
                    <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                    // The initial, as the row draws it: a pack with no art still has names.
                    <span
                        className="flex h-full w-full items-center justify-center bg-surface-2 font-display text-parchment-dim"
                        style={{ fontSize: 40 }}
                        aria-hidden="true"
                    >
                        {name.slice(0, 1)}
                    </span>
                )}
                <span className="absolute right-1 top-1">
                    <DoneBadge done={progress.done} total={progress.total} label={t('game.tasksDone')} />
                </span>
                {!unlocked ? (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-ink/60 px-2 text-center">
                        <LockBadge hint={hint} />
                        {hint ? (
                            <span className="line-clamp-2 text-caption leading-snug text-parchment-dim">{hint}</span>
                        ) : null}
                    </span>
                ) : null}
            </div>
            <span className="mt-1 block w-full truncate px-0.5 text-center text-caption text-parchment">{name}</span>
        </>
    );

    if (!onOpen || !unlocked) {
        return <li className="opacity-70">{content}</li>;
    }
    return (
        <li>
            <button
                type="button"
                onClick={onOpen}
                className="flex w-full flex-col items-center rounded-lg text-left transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-amber"
            >
                {content}
            </button>
        </li>
    );
}

/** The names of the tasks an entity still needs, for a lock badge's tooltip. */
function requiredTaskNames(bundle: GameSaveBundle, ids: readonly string[]): string[] {
    // Nested tasks count too: a composite's children are tasks a person sees,
    // and a lock explanation naming only the top-level ones would be short.
    const byId = new Map<string, string>();
    for (const candidate of bundle.entities) {
        for (const task of entityTasks(candidate)) {
            byId.set(task.id, taskText(bundle, task, 'label'));
        }
    }
    return ids.map((id) => byId.get(id) ?? id);
}
