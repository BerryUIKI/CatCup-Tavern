import {
    entityGateBlockers,
    type GameEntityView,
    type GameGateBlockers,
    type GameSaveBundle,
    type GameTaskDefinition,
    type GameView,
    hasGameGateBlockers,
    taskGateBlockers,
} from '@catcup/shared';
import { useEffect, useMemo, useState } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../lib/cn';
import {
    completedSet,
    entityProgress,
    entityTaskEntries,
    entityText,
    gameText,
    gateContext,
    gradedEntities,
    groupedEntities,
    mediaOf,
    mediaUrl,
    meterFraction,
    stateValue,
    taskText,
} from '../../lib/game';
import { DoneBadge, EntityArt, EntityCard, EntityRow, LockBadge, useLockHint } from './shared';

/**
 * The host's views.
 *
 * A pack says which one to draw and what to read; every pixel here is the
 * host's. That is the whole argument for a declarative plugin host — a pack
 * cannot decide how a button is made, so the interface stays one interface.
 *
 * `onNavigate` is what makes a list a game rather than a catalogue: opening an
 * entity leads to the view that runs its tasks.
 */

export interface ViewProps {
    bundle: GameSaveBundle;
    view: GameView;
    /** The view this component is drawing, so a detail can fall back to itself. */
    viewId: string;
    /** Open another view by id, optionally focused on an entity or one of its tasks. */
    onNavigate: (viewId: string, focus?: { entityId: string; taskId?: string }) => void;
}

/** The entities a view reads. No `source` means every entity the pack declares. */
export function entitiesFor(bundle: GameSaveBundle, view: GameView): GameEntityView[] {
    if (!view.source) {
        return bundle.entities;
    }
    return bundle.entities.filter((entity) => entity.source === view.source);
}

/** The title a view shows, falling back to its type's name. */
function titleOf(bundle: GameSaveBundle, view: GameView, fallback: string): string {
    return view.title ? gameText(bundle, view.title) : fallback;
}

/** How an `entity_list` lays itself out. The person chooses; the pack does not. */
export type EntityListDisplay = 'list' | 'grid';

/** The grid, because a pack's pictures are usually why it carries them. */
export const DEFAULT_ENTITY_LIST_DISPLAY: EntityListDisplay = 'grid';

export function EntityListView({
    bundle,
    view,
    viewId,
    onNavigate,
    display = DEFAULT_ENTITY_LIST_DISPLAY,
}: ViewProps & { display?: EntityListDisplay }) {
    const { t } = useI18n();
    const completed = completedSet(bundle);
    const entities = entitiesFor(bundle, view);
    const groups = useMemo(() => groupedEntities(entities, view.groupBy), [entities, view.groupBy]);
    const detail = view.detail ?? viewId;

    if (display === 'grid') {
        return (
            <div className="space-y-6 p-4">
                {groups.map((group) => (
                    <section
                        key={group.key || 'all'}
                        aria-label={group.key || titleOf(bundle, view, t('game.entities'))}
                    >
                        {group.key ? (
                            <h3 className="mb-2 px-1 text-caption font-medium uppercase tracking-wide text-muted">
                                {view.groupBy === 'tier' ? t('game.tier', { tier: group.key }) : group.key}
                            </h3>
                        ) : null}
                        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                            {group.entities.map((entity) => (
                                <EntityCard
                                    key={entity.id}
                                    bundle={bundle}
                                    entity={entity}
                                    completed={completed}
                                    onOpen={() => onNavigate(detail, { entityId: entity.id })}
                                />
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4">
            {groups.map((group) => (
                <section key={group.key || 'all'} aria-label={group.key || titleOf(bundle, view, t('game.entities'))}>
                    {group.key ? (
                        <h3 className="mb-2 px-1 text-caption font-medium uppercase tracking-wide text-muted">
                            {view.groupBy === 'tier' ? t('game.tier', { tier: group.key }) : group.key}
                        </h3>
                    ) : null}
                    <div className="divide-y divide-line-soft/60 overflow-hidden rounded-xl border border-line-soft bg-surface/40">
                        {group.entities.map((entity) => (
                            <EntityRow
                                key={entity.id}
                                bundle={bundle}
                                entity={entity}
                                completed={completed}
                                onOpen={() => onNavigate(detail, { entityId: entity.id })}
                            />
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}

export function EntityDetailView({
    bundle,
    view,
    viewId,
    focus,
    onNavigate,
}: ViewProps & { focus: { entityId: string; taskId?: string } | null }) {
    const { t } = useI18n();
    const completed = completedSet(bundle);
    const entity = focus ? (bundle.entities.find((candidate) => candidate.id === focus.entityId) ?? null) : null;
    const tasks = entity ? entityTaskEntries(entity) : [];
    const context = gateContext(bundle, completed);

    if (!entity) {
        return <EmptyView />;
    }

    const progress = entityProgress(entity, completed);
    const blockers = entityGateBlockers(entity, context);
    const name = entityText(bundle, entity, 'name');
    const description = entityText(bundle, entity, 'description');

    return (
        <div className="space-y-5 p-4">
            <header className="flex items-start gap-4">
                {view.media !== 'none' ? (
                    <EntityArt bundle={bundle} media={mediaOf(entity.media)} name={name} size={72} />
                ) : null}
                <div className="min-w-0 flex-1">
                    <h2 className="font-display text-xl text-parchment">{name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
                        <DoneBadge done={progress.done} total={progress.total} label={t('game.tasksDone')} />
                        <GateBadge bundle={bundle} blockers={blockers} />
                    </div>
                </div>
            </header>

            {description ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-parchment-dim">{description}</p>
            ) : null}

            {entity.tags.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                    {entity.tags.map((tag) => (
                        <li
                            key={tag}
                            className="rounded-full border border-line-soft px-2 py-0.5 text-caption text-muted"
                        >
                            {tag}
                        </li>
                    ))}
                </ul>
            ) : null}

            {tasks.length > 0 ? (
                <div>
                    <h3 className="mb-2 text-sm font-medium text-parchment">{t('game.views.task_runner')}</h3>
                    <ul className="space-y-1.5">
                        {tasks.map((entry) => (
                            <TaskRow
                                key={entry.task.id}
                                bundle={bundle}
                                task={entry.task}
                                done={completed.has(entry.task.id)}
                                blockers={taskGateBlockers(entry, context)}
                                onOpen={() =>
                                    onNavigate(view.taskRunner ?? viewId, {
                                        entityId: entity.id,
                                        taskId: entry.task.id,
                                    })
                                }
                            />
                        ))}
                    </ul>
                </div>
            ) : null}
        </div>
    );
}

export function ProgressView({ bundle, view }: ViewProps) {
    const { t } = useI18n();
    const completed = completedSet(bundle);
    // `grades` names the content kinds that get a row, so a pack with hundreds
    // of entities does not put all of them on one page.
    const entities = gradedEntities(bundle.entities, view.grades);

    return (
        <div className="space-y-3 p-4">
            {entities.map((entity) => {
                const progress = entityProgress(entity, completed);
                const fraction = progress.total > 0 ? progress.done / progress.total : 0;
                return (
                    <div key={entity.id} className="rounded-xl border border-line-soft bg-surface/40 p-3">
                        <div className="flex items-center justify-between text-sm">
                            <span className="truncate text-parchment">{entityText(bundle, entity, 'name')}</span>
                            <span className="text-caption text-muted">
                                {t('game.progress', { done: progress.done, total: progress.total })}
                            </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                            <div
                                className="h-full rounded-full bg-amber transition-[width] duration-300"
                                style={{ width: `${Math.round(fraction * 100)}%` }}
                            />
                        </div>
                    </div>
                );
            })}
            {entities.length === 0 ? <EmptyView /> : null}
        </div>
    );
}

/** What a value looks like when it is shown as a figure rather than a gauge. */
function meterText(value: unknown): string {
    if (Array.isArray(value)) {
        return String(value.length);
    }
    if (typeof value === 'boolean') {
        return value ? '●' : '○';
    }
    return String(value ?? '');
}

export function MeterView({ bundle, view }: ViewProps) {
    const keys = view.keys ?? Object.keys(bundle.declarations);
    const namespace = bundle.pack.namespace;

    return (
        <div className="grid gap-3 p-4 sm:grid-cols-2">
            {keys.map((bare) => {
                const declaration = bundle.declarations[bare];
                if (!declaration) {
                    return null;
                }
                const value = stateValue(bundle.state, namespace, bare);
                const fraction = meterFraction(value, declaration);
                return (
                    <div key={bare} className="rounded-xl border border-line-soft bg-surface/40 p-3">
                        <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-caption text-muted">
                                {gameText(bundle, declaration.label ?? bare)}
                            </span>
                            <span className="font-display text-lg text-parchment">{meterText(value)}</span>
                        </div>
                        {fraction !== null ? (
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                                <div
                                    className="h-full rounded-full bg-sage transition-[width] duration-300"
                                    style={{ width: `${Math.round(fraction * 100)}%` }}
                                />
                            </div>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
}

/** A media list, which `gallery`, `feed` and `wardrobe` all read the same way. */
function mediaIds(view: GameView): string[] {
    return Array.isArray(view.media) ? view.media : [];
}

/**
 * One picture from a media id.
 *
 * The id is what the pack declares; `mediaUrl` is the only place that turns one
 * into a path, so an id the index does not carry draws nothing and an id that
 * does cannot be mistaken for a path.
 */
function Picture({ bundle, id, className }: { bundle: GameSaveBundle; id: string; className?: string }) {
    const url = mediaUrl(bundle, id);
    return url ? <img src={url} alt="" className={className} /> : null;
}

export function GalleryView({ bundle, view }: ViewProps) {
    const { t } = useI18n();
    const ids = mediaIds(view);
    if (ids.length === 0) {
        return <EmptyView />;
    }
    return (
        <ul className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-3">
            {ids.map((id) => (
                <li key={id} className="overflow-hidden rounded-xl border border-line-soft bg-surface/40">
                    <Picture bundle={bundle} id={id} className="h-32 w-full object-cover" />
                </li>
            ))}
            <li className="sr-only">{t('game.views.gallery')}</li>
        </ul>
    );
}

/**
 * A feed shows one item at a time and moves on.
 *
 * `seconds` is how long an item stays; without it every item is listed, which
 * is what a pack that names no pace means. The clock is the person's browser,
 * like the task runner's — a feed is a reading pace, not something the server
 * needs to know about.
 */
export function FeedView({ bundle, view }: ViewProps) {
    const ids = mediaIds(view);
    const seconds = view.seconds;
    const [index, setIndex] = useState(0);

    useEffect(() => {
        if (!seconds || ids.length < 2) {
            return;
        }
        const timer = window.setInterval(() => setIndex((current) => (current + 1) % ids.length), seconds * 1000);
        return () => window.clearInterval(timer);
    }, [seconds, ids.length]);

    if (ids.length === 0) {
        return <EmptyView />;
    }

    if (!seconds) {
        return (
            <ol className="space-y-2 p-4">
                {ids.map((id) => (
                    <li key={id} className="overflow-hidden rounded-xl border border-line-soft bg-surface/40">
                        <Picture bundle={bundle} id={id} className="h-40 w-full object-cover" />
                    </li>
                ))}
            </ol>
        );
    }

    const id = ids[Math.min(index, ids.length - 1)] ?? ids[0] ?? '';
    return (
        <div className="space-y-2 p-4">
            <div className="overflow-hidden rounded-xl border border-line-soft bg-surface/40" aria-live="polite">
                <Picture bundle={bundle} id={id} className="h-40 w-full object-cover" />
            </div>
            {ids.length > 1 ? (
                <div className="flex justify-center gap-1.5" aria-hidden="true">
                    {ids.map((entry, position) => (
                        <span
                            key={entry}
                            className={cn(
                                'h-1.5 w-1.5 rounded-full transition-colors',
                                position === index ? 'bg-amber' : 'bg-surface-2',
                            )}
                        />
                    ))}
                </div>
            ) : null}
        </div>
    );
}

/** Layered images, drawn in the order the pack lists them. */
export function WardrobeView({ bundle, view }: ViewProps) {
    const ids = mediaIds(view);
    if (ids.length === 0) {
        return <EmptyView />;
    }
    return (
        <div className="mx-auto aspect-[3/4] w-full max-w-xs p-4">
            <div className="relative h-full w-full">
                {ids.map((id, index) => (
                    <Picture
                        key={id}
                        bundle={bundle}
                        id={id}
                        className="absolute inset-0 h-full w-full object-contain"
                    />
                ))}
            </div>
        </div>
    );
}

/**
 * A weekday grid is a schedule over completions that carry timestamps, which a
 * game pack does not declare yet. Until it does, this shows what is unlocked
 * and what is not — the same question a schedule answers, without inventing a
 * data shape to answer it from.
 */
export function ScheduleView({ bundle }: ViewProps) {
    const context = gateContext(bundle);
    return (
        <div className="space-y-2 p-4">
            {bundle.entities.map((entity) => {
                const blockers = entityGateBlockers(entity, context);
                return (
                    <div
                        key={entity.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-line-soft bg-surface/40 px-3 py-2 text-sm"
                    >
                        <span className="truncate text-parchment-dim">{entityText(bundle, entity, 'name')}</span>
                        <GateBadge bundle={bundle} blockers={blockers} />
                    </div>
                );
            })}
        </div>
    );
}

function GateBadge({ bundle, blockers }: { bundle: GameSaveBundle; blockers: GameGateBlockers }) {
    const hint = useLockHint(bundle, blockers);
    return hasGameGateBlockers(blockers) ? <LockBadge hint={hint} showHint /> : null;
}

function TaskRow({
    bundle,
    task,
    done,
    blockers,
    onOpen,
}: {
    bundle: GameSaveBundle;
    task: GameTaskDefinition;
    done: boolean;
    blockers: GameGateBlockers;
    onOpen: () => void;
}) {
    const { t } = useI18n();
    const className =
        'flex w-full items-center gap-2 rounded-lg border border-line-soft bg-surface/40 px-3 py-2 text-left text-sm text-parchment-dim';
    const label = (
        <span className={cn('min-w-0 flex-1 truncate', done && 'text-muted line-through')}>
            {taskText(bundle, task, 'label')}
        </span>
    );
    return (
        <li>
            {hasGameGateBlockers(blockers) ? (
                <div className={className}>
                    {label}
                    <GateBadge bundle={bundle} blockers={blockers} />
                </div>
            ) : (
                <button
                    type="button"
                    onClick={onOpen}
                    className={cn(className, 'transition hover:border-amber/40 hover:text-parchment')}
                >
                    {label}
                    <span className="shrink-0 text-caption text-muted">{t('game.views.task_runner')}</span>
                </button>
            )}
        </li>
    );
}

function EmptyView() {
    const { t } = useI18n();
    return <p className="p-4 text-sm text-muted">{t('game.unchanged')}</p>;
}
