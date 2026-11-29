import type {
    GameEntityView,
    GameSaveBundle,
    GameStateDeclaration,
    GameStateValue,
    GameTaskDefinition,
    GameView,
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

/** Whether a pack keeps a completion set at all; a pack that does not gates nothing. */
export function hasCompletionSet(declarations: Record<string, GameStateDeclaration>): boolean {
    return Object.hasOwn(declarations, 'completed');
}

/** Whether an entity can be opened: every task it requires is done. */
export function entityUnlocked(entity: GameEntityView, completed: ReadonlySet<string>, gated: boolean): boolean {
    return !gated || entity.requires.every((taskId) => completed.has(taskId));
}

/** Every task in an entity, nested ones included, in the order they are drawn. */
export function entityTasks(entity: GameEntityView): GameTaskDefinition[] {
    const tasks: GameTaskDefinition[] = [];
    const walk = (task: GameTaskDefinition): void => {
        tasks.push(task);
        for (const child of task.children ?? []) {
            walk(child);
        }
    };
    for (const task of entity.tasks) {
        walk(task);
    }
    return tasks;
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
    return [...groups.entries()].map(([key, list]) => ({ key, entities: list }));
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

/** A media path an entity or directive names, or `null` when it names none. */
export function mediaOf(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value : null;
}
