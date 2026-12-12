import {
    dayKey,
    GAME_WEEKDAYS,
    type GameEntityView,
    type GameGateContext,
    type GameSaveBundle,
    type GameStateDeclaration,
    type GameStateValue,
    type GameTaskDefinition,
    type GameView,
    type GameWeekday,
    interpolateGameText,
    weekOf,
} from '@catcup/shared';

/** A save's state as every helper here takes it. */
export type StoredStateLike = Record<string, GameStateValue>;

/**
 * Reading a game for the screen, with no component in it.
 *
 * Three things a view needs are not in the bundle as such: a state value by its
 * bare name (the bundle keys are namespaced), whether an entity can be opened
 * yet, and what a task is asking for in words. Each is small and each is easy
 * to get subtly wrong, so they live here rather than inside a render.
 */

/** The state key a save stores a pack's key under. A bare name is what a view writes. */
export function stateKey(namespace: string, bare: string): string {
    return `${namespace}.${bare}`;
}

/** A declared key's value, as the save currently holds it. */
export function stateValue(state: StoredStateLike, namespace: string, bare: string): unknown {
    return state[stateKey(namespace, bare)];
}

/** What a save has completed, as a set, for the lock badges. */
export function completedSet(bundle: GameSaveBundle): Set<string> {
    const value = stateValue(bundle.state, bundle.pack.namespace, 'completed');
    return new Set(Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []);
}

/**
 * A pack's text as the screen shows it: `$name` filled from the save, exactly
 * as the server renders the same template for a bound chat's prompt.
 *
 * Rendering rather than storing is what makes one declaration serve every save
 * (RFC 0008 §3.2) — the file is the template, and `$credits` is whatever the
 * run holds when the sentence is painted.
 */
export function gameText(bundle: GameSaveBundle, text: string, task?: GameTaskDefinition): string {
    return interpolateGameText(text, {
        state: bundle.state,
        namespace: bundle.pack.namespace,
        ...(task ? { task } : {}),
    });
}

/** An entity's `name` or `description`, filled. */
export function entityText(bundle: GameSaveBundle, entity: GameEntityView, field: 'name' | 'description'): string {
    return gameText(bundle, field === 'name' ? entity.name : (entity.description ?? ''));
}

/** A task's `label` or `prompt`, filled from the save and the task's own numbers. */
export function taskText(bundle: GameSaveBundle, task: GameTaskDefinition, field: 'label' | 'prompt'): string {
    return gameText(bundle, field === 'label' ? task.label : (task.prompt ?? ''), task);
}

/** A task's `steps`, each filled; an absent list stays absent. */
export function taskSteps(bundle: GameSaveBundle, task: GameTaskDefinition): string[] | null {
    return task.steps ? task.steps.map((step) => gameText(bundle, step, task)) : null;
}

export function gateContext(
    bundle: GameSaveBundle,
    completed: ReadonlySet<string> = completedSet(bundle),
): GameGateContext {
    return {
        state: bundle.state,
        namespace: bundle.pack.namespace,
        completed,
        hasCompletionSet: Object.hasOwn(bundle.declarations, 'completed'),
    };
}

/** Every task and its ancestry, including nested tasks reached directly. */
export function entityTaskEntries(entity: GameEntityView) {
    const entries: Array<{ entity: GameEntityView; task: GameTaskDefinition; ancestors: GameTaskDefinition[] }> = [];
    const walk = (task: GameTaskDefinition, ancestors: GameTaskDefinition[]) => {
        entries.push({ entity, task, ancestors });
        for (const child of task.children ?? []) walk(child, [...ancestors, task]);
    };
    for (const task of entity.tasks) walk(task, []);
    return entries;
}

export function entityTasks(entity: GameEntityView): GameTaskDefinition[] {
    return entityTaskEntries(entity).map(({ task }) => task);
}

/** `{done, total}` for one entity, counting the tasks a person can actually see. */
export function entityProgress(
    entity: GameEntityView,
    completed: ReadonlySet<string>,
): { done: number; total: number } {
    const tasks = entityTasks(entity);
    return { done: tasks.filter((task) => completed.has(task.id)).length, total: tasks.length };
}

/** An entity's groups for an `entity_list` with `groupBy`. */
export function groupedEntities(
    entities: readonly GameEntityView[],
    groupBy: string | undefined,
): Array<{ key: string; entities: GameEntityView[] }> {
    if (!groupBy) {
        return [{ key: '', entities: [...entities] }];
    }
    const groups = new Map<string, GameEntityView[]>();
    for (const entity of entities) {
        const value =
            groupBy === 'tier'
                ? (entity.tier ?? '')
                : groupBy === 'kind'
                  ? (entity.kind ?? '')
                  : groupBy === 'tags'
                    ? entity.tags.join(', ')
                    : groupBy;
        const key = value === '' || value === undefined ? '' : String(value);
        const bucket = groups.get(key);
        if (bucket) {
            bucket.push(entity);
        } else {
            groups.set(key, [entity]);
        }
    }
    return [...groups.entries()]
        .sort(([left], [right]) => compareGroupKeys(left, right))
        .map(([key, list]) => ({ key, entities: list }));
}

/**
 * Group order for a list: numbers first and ascending, then labels, then the
 * ungrouped bucket last.
 *
 * A map's insertion order is the order the content files happened to list
 * entities in, which at a few hundred entities reads as no order at all. A
 * numeric tier is compared as a number so tier 10 comes after tier 9; a string
 * tier is compared as text, and a bucket with no key is the pack's "everything
 * else" and belongs at the end rather than at the top.
 */
function compareGroupKeys(left: string, right: string): number {
    if (left === right) {
        return 0;
    }
    if (left === '') {
        return 1;
    }
    if (right === '') {
        return -1;
    }
    const leftNumber = Number(left);
    const rightNumber = Number(right);
    const leftIsNumber = left.trim() !== '' && Number.isFinite(leftNumber);
    const rightIsNumber = right.trim() !== '' && Number.isFinite(rightNumber);
    if (leftIsNumber && rightIsNumber) {
        return leftNumber - rightNumber;
    }
    if (leftIsNumber !== rightIsNumber) {
        return leftIsNumber ? -1 : 1;
    }
    return left.localeCompare(right);
}

/** The views a game offers, in declaration order, with their ids. */
export function viewList(views: Record<string, GameView>): Array<{ id: string; view: GameView }> {
    return Object.entries(views).map(([id, view]) => ({ id, view }));
}

/** The view that runs a detail's tasks, when the pack names one. */
export function taskRunnerOf(views: Record<string, GameView>, view: GameView): GameView | null {
    if (!view.taskRunner) {
        return null;
    }
    return views[view.taskRunner] ?? null;
}

/**
 * The entities a `progress` view covers.
 *
 * `grades` names the content `kind`s that get a row — a degree, a course, a
 * class — rather than every entity the pack declares, which is what a pack with
 * a few hundred entities would otherwise put on one page. Omitted means every
 * entity, which is what a small pack wants.
 */
export function gradedEntities(
    entities: readonly GameEntityView[],
    grades: readonly string[] | undefined,
): GameEntityView[] {
    if (!grades || grades.length === 0) {
        return [...entities];
    }
    return entities.filter((entity) => entity.kind !== null && grades.includes(entity.kind));
}

/**
 * Whether a value could be drawn as a number and, if so, what fraction of its
 * declared range it fills.
 *
 * A gauge with no declared `max` has no scale, so the caller draws a number
 * instead of a bar; returning the fraction here keeps that decision out of the
 * component.
 */
export function meterFraction(value: unknown, declaration: GameStateDeclaration | undefined): number | null {
    if (typeof value !== 'number' || !declaration) {
        return null;
    }
    const min = declaration.min ?? 0;
    const max = declaration.max;
    if (max === undefined || max <= min) {
        return null;
    }
    return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/**
 * A media id an entity or directive names, or `null` when it names none.
 *
 * The value is an **id** from `media/index.json`, not a path. `mediaUrl` below
 * is what turns one into a URL, and a pack the installer accepted always has a
 * mapping for every id it names.
 */
export function mediaOf(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value : null;
}

/** The URL for a media id, or `null` when the pack's index does not declare it. */
export function mediaUrl(bundle: GameSaveBundle, id: string): string | null {
    const path = bundle.media[id];
    return path ? apiGamePackMediaUrl(bundle.pack.id, path) : null;
}

/**
 * One class on a `schedule` grid: an entity's day, and whether it was attended.
 *
 * `day` is the weekday the pack declared, not a date: a timetable is the same
 * every week, and the grid is over *this* week.
 */
export interface ScheduleSlot {
    entity: GameEntityView;
    weekday: GameWeekday;
    /** The day this week the slot falls on, `YYYY-MM-DD`. */
    day: string;
    /** How many of the entity's tasks were finished on that day. */
    done: number;
    /** How many tasks it has altogether, so the cell can say "1 of 3". */
    total: number;
    /** Whether anything at all was finished on that day. */
    attended: boolean;
}

/**
 * The schedule grid: each weekday's declared slots, and what was attended.
 *
 * A slot is attended when **any** of its entity's tasks was completed on that
 * calendar day — the class happened, whatever part of it came later. The date
 * comes from the completion's own `at` read in the reader's time zone, because
 * "Monday" is a fact about where the person is standing, not about UTC; two
 * completions a minute apart that a schedule could place on different days is
 * exactly the bug a UTC weekday would not have.
 *
 * Everything here is computed on read (RFC 0005's `schedule` row): the save
 * stores when things happened, and a week, an attendance mark and a streak are
 * questions asked of that one list rather than five counters kept in step.
 */
export function scheduleSlots(
    bundle: GameSaveBundle,
    entities: readonly GameEntityView[],
    options: { now?: Date; timeZone?: string } = {},
): ScheduleSlot[] {
    const week = weekOf(options.now ?? new Date(), options.timeZone);
    const byWeekday = new Map(week.map(({ weekday, day }) => [weekday, day]));
    const completedOn = new Map<string, Set<string>>();
    for (const completion of bundle.save.completions) {
        const day = dayKey(completion.at, options.timeZone);
        if (!day) {
            continue;
        }
        const tasks = completedOn.get(day) ?? new Set<string>();
        tasks.add(completion.taskId);
        completedOn.set(day, tasks);
    }

    const slots: ScheduleSlot[] = [];
    for (const entity of entities) {
        for (const weekday of entity.days ?? []) {
            const day = byWeekday.get(weekday);
            if (!day) {
                continue;
            }
            const tasks = completedOn.get(day) ?? new Set<string>();
            const done = entityTasks(entity).filter((task) => tasks.has(task.id)).length;
            slots.push({ entity, weekday, day, done, total: entityTasks(entity).length, attended: done > 0 });
        }
    }
    // Sunday first, which is the order `GAME_WEEKDAYS` declares and therefore
    // the order a pack writes its own `days` against.
    return slots.sort((left, right) => GAME_WEEKDAYS.indexOf(left.weekday) - GAME_WEEKDAYS.indexOf(right.weekday));
}

/**
 * A media file's URL. Kept here rather than in `lib/api` so a view has one way
 * to go from an id to an image and cannot accidentally treat the id as a path.
 */
function apiGamePackMediaUrl(packId: string, path: string): string {
    return `/api/game-packs/${encodeURIComponent(packId)}/media/${path.split('/').map(encodeURIComponent).join('/')}`;
}
