import type { GameSaveBundle, GameView as GameViewDefinition } from '@catcup/shared';
import { ChevronRight, LayoutGrid, List, Menu } from 'lucide-react';
import { useState } from 'react';

import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import { completedSet, gameText, viewList } from '../lib/game';
import { CheckpointPanel } from './game/Checkpoints';
import { TaskRunnerView } from './game/TaskRunner';
import {
    DEFAULT_ENTITY_LIST_DISPLAY,
    EntityDetailView,
    type EntityListDisplay,
    EntityListView,
    FeedView,
    GalleryView,
    MeterView,
    ProgressView,
    ScheduleView,
    type ViewProps,
    WardrobeView,
} from './game/views';

/**
 * Display preference for `entity_list` views, remembered per view id.
 *
 * A pack with hundreds of entities reads as a catalogue in list form and as a
 * shelf in grid form, and a pack's art is usually why it was made at all — so
 * the grid is the default and the list is there when a pack has no pictures or
 * the names are what matters. Which one fits is the person's call, so it is a
 * host setting rather than something the pack declares. Survives a reload in
 * `localStorage`, like the character library's sort.
 */
const DISPLAY_STORAGE_KEY = 'catcup.game.entityListDisplay';

function readDisplays(): Record<string, EntityListDisplay> {
    try {
        const raw = window.localStorage.getItem(DISPLAY_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as Record<string, EntityListDisplay>) : {};
    } catch {
        return {};
    }
}

function writeDisplay(viewId: string, display: EntityListDisplay): void {
    try {
        const displays = readDisplays();
        displays[viewId] = display;
        window.localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify(displays));
    } catch {
        // A preference that cannot persist is a preference that resets; the
        // toggle still works for this session.
    }
}

/**
 * One run of a game, as the main pane.
 *
 * The pane is the pack's declaration rendered by the host: a strip of the views
 * it names, and whichever one is open. Nothing here knows what the game is
 * about — the same component draws a course pack, an inventory and a mood meter
 * — which is what a declarative plugin host buys.
 */
export interface GameViewProps {
    bundle: GameSaveBundle;
    saveId: string;
    onOpenSidebar: () => void;
    onCompleteTask: (taskId: string, elapsedSeconds?: number) => void;
    onDismissTask: (taskId: string) => void;
    /** Write a running task's place to the save, or clear it with `null`. */
    onTaskProgress: (taskId: string, progress: { count?: number; step?: number } | null) => void;
    writeBusy: boolean;
    titleBarHeight: number;
}

interface Focus {
    viewId: string;
    entityId?: string;
    taskId?: string;
}

export function GameView({
    bundle,
    saveId,
    onOpenSidebar,
    onCompleteTask,
    onDismissTask,
    onTaskProgress,
    writeBusy,
    titleBarHeight,
}: GameViewProps) {
    const { t } = useI18n();
    const [focus, setFocus] = useState<Focus>({ viewId: bundle.views.main });
    const [checkpointsOpen, setCheckpointsOpen] = useState(false);
    const [displays, setDisplays] = useState<Record<string, EntityListDisplay>>(readDisplays);

    const views = viewList(bundle.views.views);
    // A pack updated under a save can retire the view it was opened on; falling
    // back to the declared main is better than an empty pane.
    const current = bundle.views.views[focus.viewId] ?? bundle.views.views[bundle.views.main];
    const currentId = bundle.views.views[focus.viewId] ? focus.viewId : bundle.views.main;
    const completed = completedSet(bundle);
    const display: EntityListDisplay = displays[currentId] ?? DEFAULT_ENTITY_LIST_DISPLAY;
    const toggleDisplay = () => {
        const next = display === 'list' ? 'grid' : 'list';
        setDisplays((previous) => ({ ...previous, [currentId]: next }));
        writeDisplay(currentId, next);
    };

    const props: ViewProps = {
        bundle,
        view: current,
        viewId: currentId,
        onNavigate: (viewId, nextFocus) =>
            setFocus({
                viewId,
                ...(nextFocus ? { entityId: nextFocus.entityId } : {}),
                ...(nextFocus?.taskId ? { taskId: nextFocus.taskId } : {}),
            }),
    };

    return (
        <div
            className="flex h-full min-h-0 flex-col"
            style={titleBarHeight > 0 ? { paddingTop: titleBarHeight } : undefined}
        >
            <header className="flex flex-wrap items-center gap-2 border-b border-line-soft px-3 py-2">
                <button
                    type="button"
                    className="icon-btn md:hidden"
                    onClick={onOpenSidebar}
                    aria-label={t('sidebar.library')}
                >
                    <Menu size={18} />
                </button>
                <div className="min-w-0 flex-1">
                    <h1 className="truncate font-display text-base text-parchment">{bundle.pack.name}</h1>
                    <p className="truncate text-caption text-muted">{bundle.save.name}</p>
                </div>
                <button
                    type="button"
                    className="btn-ghost px-2 py-1 text-xs"
                    onClick={() => setCheckpointsOpen((open) => !open)}
                >
                    {t('game.checkpoints')}
                </button>
            </header>

            <nav
                className="flex gap-1 overflow-x-auto border-b border-line-soft px-2 py-1.5"
                aria-label={t('game.games')}
            >
                {views.map(({ id, view }) => (
                    <button
                        key={id}
                        type="button"
                        onClick={() => setFocus({ viewId: id })}
                        aria-pressed={id === currentId}
                        className={cn(
                            'shrink-0 rounded-lg px-2.5 py-1 text-xs transition',
                            id === currentId
                                ? 'bg-surface-2 text-parchment ring-1 ring-amber/25'
                                : 'text-muted hover:text-parchment-dim',
                        )}
                    >
                        {view.title ? gameText(bundle, view.title) : t(`game.views.${view.view}`)}
                    </button>
                ))}
                {current?.view === 'entity_list' ? (
                    <button
                        type="button"
                        onClick={toggleDisplay}
                        aria-pressed={display === 'grid'}
                        title={t(display === 'list' ? 'game.displayGrid' : 'game.displayList')}
                        className="ml-auto shrink-0 rounded-lg px-2 py-1 text-muted transition hover:text-parchment-dim"
                    >
                        {display === 'list' ? (
                            <LayoutGrid size={14} aria-hidden="true" />
                        ) : (
                            <List size={14} aria-hidden="true" />
                        )}
                        <span className="sr-only">
                            {t(display === 'list' ? 'game.displayGrid' : 'game.displayList')}
                        </span>
                    </button>
                ) : null}
            </nav>

            {bundle.problems.length > 0 ? (
                <div className="border-b border-danger/40 bg-danger/10 px-3 py-2 text-caption text-danger">
                    <p className="font-medium">{t('game.problemTitle')}</p>
                    <ul className="mt-1 list-disc pl-4">
                        {bundle.problems.map((problem) => (
                            <li key={problem}>{problem}</li>
                        ))}
                    </ul>
                </div>
            ) : null}

            <div className="min-h-0 flex-1 overflow-y-auto">
                <ViewBody
                    {...props}
                    focus={focus}
                    onCompleteTask={onCompleteTask}
                    onDismissTask={onDismissTask}
                    onTaskProgress={onTaskProgress}
                    writeBusy={writeBusy}
                    completed={completed}
                    entityId={focus.entityId ?? null}
                    display={display}
                />
            </div>

            {checkpointsOpen ? (
                <CheckpointPanel saveId={saveId} bundle={bundle} onClose={() => setCheckpointsOpen(false)} />
            ) : null}

            <footer className="flex items-center gap-2 border-t border-line-soft px-3 py-1.5 text-caption text-muted">
                <ChevronRight size={12} aria-hidden="true" />
                {bundle.pack.version}
            </footer>
        </div>
    );
}

function ViewBody({
    bundle,
    view,
    viewId,
    onNavigate,
    focus,
    entityId,
    onCompleteTask,
    onDismissTask,
    onTaskProgress,
    writeBusy,
    completed,
    display,
}: ViewProps & {
    focus: Focus;
    entityId: string | null;
    onCompleteTask: GameViewProps['onCompleteTask'];
    onDismissTask: GameViewProps['onDismissTask'];
    onTaskProgress: GameViewProps['onTaskProgress'];
    writeBusy: boolean;
    completed: ReadonlySet<string>;
    display: EntityListDisplay;
}) {
    const props = { bundle, view, viewId, onNavigate };
    switch (view.view) {
        case 'entity_list':
            return <EntityListView {...props} display={display} />;
        case 'entity_detail':
            return <EntityDetailView {...props} focus={focus.entityId ? { entityId: focus.entityId } : null} />;
        case 'task_runner':
            return (
                <TaskRunnerView
                    bundle={bundle}
                    entityId={entityId}
                    taskId={focus.taskId ?? null}
                    completed={completed}
                    busy={writeBusy}
                    onComplete={(task: { id: string }, elapsed?: number) => onCompleteTask(task.id, elapsed)}
                    onDismiss={(task: { id: string }) => onDismissTask(task.id)}
                    onProgress={(task, progress) => onTaskProgress(task.id, progress)}
                />
            );
        case 'progress':
            return <ProgressView {...props} />;
        case 'meter':
            return <MeterView {...props} />;
        case 'gallery':
            return <GalleryView {...props} />;
        case 'wardrobe':
            return <WardrobeView {...props} />;
        case 'feed':
            return <FeedView {...props} />;
        case 'schedule':
            return <ScheduleView {...props} />;
        default:
            return <UnsupportedView view={view} />;
    }
}

function UnsupportedView({ view }: { view: GameViewDefinition }) {
    const { t } = useI18n();
    return <p className="p-4 text-sm text-muted">{t(`game.views.${view.view}`)}</p>;
}
