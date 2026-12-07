import type { GameEntity, GameTaskDefinition, GameTaskKind } from '@catcup/shared';
import { namespacedKey } from './resolve.js';
import { applyEffects, EffectRejectedError, type StoredState } from './state.js';

/**
 * The task runner's rules, with no browser involved.
 *
 * A pack's progression is one sentence — an entity unlocks when every task it
 * requires has been completed — and everything else here is the bookkeeping
 * that sentence needs. It runs on the server because that is where the state
 * and the write live; the browser's job is to draw a timer and say when it is
 * done, which is why the same rules serve a person clicking Instant and a
 * model's action block.
 *
 * **Completion is a single write.** The task's id goes into `completed`, its
 * `onComplete` effects apply, and the checkpoint is taken — one state write,
 * under the save's lock. A completion that recorded the task and then failed to
 * award it is worse than one that did nothing, because the first is permanent.
 */

/** The task kinds this build can run, and the order they arrived in. */
export const RUNNABLE_KINDS: readonly GameTaskKind[] = [
    'instant',
    'duration',
    'timed',
    'counter',
    'sequence',
    'composite',
    'rhythm',
];

/** A task, with the entity it belongs to and where in the tree it sits. */
export interface FoundTask {
    task: GameTaskDefinition;
    entity: GameEntity;
    /** The task's parents, outermost first; empty for an entity's own task. */
    ancestors: GameTaskDefinition[];
}

/** Every task in a pack's content, by id, with the entity it belongs to. */
export function indexTasks(entities: readonly GameEntity[]): Map<string, FoundTask> {
    const tasks = new Map<string, FoundTask>();
    const walk = (task: GameTaskDefinition, entity: GameEntity, ancestors: GameTaskDefinition[]): void => {
        // First declaration wins: the resolver already refused a duplicate id
        // in two files, and a nested repeat would be the same mistake.
        if (!tasks.has(task.id)) {
            tasks.set(task.id, { task, entity, ancestors });
        }
        for (const child of task.children ?? []) {
            walk(child, entity, [...ancestors, task]);
        }
    };
    for (const entity of entities) {
        for (const task of entity.tasks) {
            walk(task, entity, []);
        }
    }
    return tasks;
}

/** The state key a pack keeps its completion set under, if it declares one. */
export function completionKey(declarations: Record<string, { type: string }>): string | null {
    return Object.hasOwn(declarations, 'completed') ? 'completed' : null;
}

/** What a save has completed, as a set of task ids. */
export function completedTasks(
    state: StoredState,
    namespace: string,
    declarations: Record<string, { type: string }>,
): Set<string> {
    const key = completionKey(declarations);
    if (!key) {
        return new Set();
    }
    const value = state[namespacedKey(key, namespace)];
    return new Set(Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []);
}

/**
 * Whether an entity is unlocked.
 *
 * A pack with no `completed` key in its declarations cannot express progress,
 * so everything is unlocked: the alternative is a game where nothing is ever
 * reachable, which is worse than a game with no gates.
 */
export function isUnlocked(entity: GameEntity, completed: ReadonlySet<string>, hasCompletionSet: boolean): boolean {
    if (!hasCompletionSet) {
        return true;
    }
    return entity.requires.every((taskId) => completed.has(taskId));
}

/** Why a task cannot be completed right now, or `null` when it can. */
export function taskRefusal(
    found: FoundTask,
    completed: ReadonlySet<string>,
    hasCompletionSet: boolean,
): string | null {
    if (completed.has(found.task.id)) {
        return 'That practice is already done.';
    }
    if (found.task.kind === 'composite' && found.task.children?.length) {
        return 'Finish the child tasks to complete this practice.';
    }
    if (!hasCompletionSet) {
        // Without a completion set there is no record to check, so a leaf task
        // stays repeatable and ungated.
        return null;
    }
    for (const ancestor of found.ancestors) {
        if (ancestor.kind !== 'composite' && !completed.has(ancestor.id)) {
            return `Finish "${ancestor.label}" first.`;
        }
    }
    if (!isUnlocked(found.entity, completed, hasCompletionSet)) {
        return `"${found.entity.name}" is still locked.`;
    }
    return null;
}

/**
 * How long a `duration` or `timed` task takes, as the server enforces it.
 *
 * The browser owns the countdown; the server owns the floor. A completion that
 * claims less time than the task declares is refused unless the task sets no
 * duration, so a client cannot skip the waiting by posting early. Two seconds
 * of tolerance for the clock that starts on the client and is checked here.
 */
export const DURATION_TOLERANCE_SECONDS = 2;

export function durationRefusal(task: GameTaskDefinition, elapsedSeconds: number | undefined): string | null {
    if (task.kind !== 'duration' && task.kind !== 'timed') {
        return null;
    }
    if (task.seconds === undefined) {
        return null;
    }
    if (elapsedSeconds === undefined) {
        return `This practice needs ${task.seconds} seconds; send how long you took.`;
    }
    if (elapsedSeconds + DURATION_TOLERANCE_SECONDS < task.seconds) {
        return `Not yet: ${task.seconds} seconds are required and ${Math.round(elapsedSeconds)} have passed.`;
    }
    return null;
}

/** The effects a completion applies: the record, then the task's own. */
export function completionEffects(
    task: GameTaskDefinition,
    hasCompletionSet: boolean,
): Parameters<typeof applyEffects>[0]['effects'] {
    return [
        ...(hasCompletionSet
            ? [{ kind: 'list' as const, key: 'completed', op: 'append' as const, value: task.id }]
            : []),
        ...task.onComplete,
    ];
}

/**
 * Apply a completion to a state, and say what changed.
 *
 * Pure: the caller owns the write and the checkpoint, because those need the
 * save's lock. This is the part worth testing on its own — that a completion
 * records and awards in one result, and that a bad `onComplete` refuses the
 * whole thing rather than recording a task it could not pay out.
 */
export function applyCompletion(input: {
    state: StoredState;
    declarations: Parameters<typeof applyEffects>[0]['declarations'];
    namespace: string;
    found: FoundTask;
}): { result: ReturnType<typeof applyEffects> } | { refusal: string } {
    const { state, declarations, namespace, found } = input;
    const hasCompletionSet = completionKey(declarations) !== null;
    const apply = (task: GameTaskDefinition, current: StoredState) =>
        applyEffects({ state: current, declarations, namespace, effects: completionEffects(task, hasCompletionSet) });
    let recording = found.task;
    try {
        const result = apply(recording, state);
        if (!hasCompletionSet) {
            return { result };
        }

        const changes = new Map(result.changes.map((change) => [change.key, change]));
        for (const parent of [...found.ancestors].reverse()) {
            const completed = completedTasks(result.state, namespace, declarations);
            if (parent.kind !== 'composite' || !parent.children?.every((child) => completed.has(child.id))) {
                break;
            }
            if (completed.has(parent.id)) {
                continue;
            }
            recording = parent;
            const next = apply(parent, result.state);
            result.state = next.state;
            for (const change of next.changes) {
                const previous = changes.get(change.key);
                changes.set(change.key, previous ? { ...change, before: previous.before } : change);
            }
            result.directives.push(...next.directives);
            result.picks.push(...next.picks);
        }
        result.changes = [...changes.values()];
        return { result };
    } catch (error) {
        if (error instanceof EffectRejectedError) {
            return { refusal: `"${recording.label}" could not be recorded: ${error.reason}` };
        }
        throw error;
    }
}

/** The effects a dismissal applies: the task's cost, and nothing recorded as done. */
export function applyDismissal(input: {
    state: StoredState;
    declarations: Parameters<typeof applyEffects>[0]['declarations'];
    namespace: string;
    task: GameTaskDefinition;
}): { result: ReturnType<typeof applyEffects> } | { refusal: string } {
    try {
        const result = applyEffects({
            state: input.state,
            declarations: input.declarations,
            namespace: input.namespace,
            effects: input.task.dismissCost,
        });
        return { result };
    } catch (error) {
        if (error instanceof EffectRejectedError) {
            return { refusal: `"${input.task.label}" could not be dismissed: ${error.reason}` };
        }
        throw error;
    }
}

/** How every entity stands, for a progress view and for a list's lock badges. */
export function progressOf(
    entities: readonly GameEntity[],
    completed: ReadonlySet<string>,
    hasCompletionSet: boolean,
): Array<{ entity: GameEntity; unlocked: boolean; done: number; total: number }> {
    return entities.map((entity) => {
        const tasks = indexTasks([entity]);
        let done = 0;
        for (const id of tasks.keys()) {
            if (completed.has(id)) {
                done += 1;
            }
        }
        return {
            entity,
            unlocked: isUnlocked(entity, completed, hasCompletionSet),
            done,
            total: tasks.size,
        };
    });
}
