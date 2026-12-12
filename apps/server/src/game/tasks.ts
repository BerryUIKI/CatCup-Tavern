import {
    entityGateBlockers,
    type GameCondition,
    type GameEntity,
    type GameGateContext,
    type GameTaskDefinition,
    type GameTaskKind,
    type GameTaskProgress,
    hasGameGateBlockers,
    interpolateGameText,
    runsTimer,
    taskGateBlockers,
} from '@catcup/shared';
import { namespacedKey } from './resolve.js';
import { applyEffects, EffectRejectedError, type StoredState } from './state.js';

/**
 * The task runner's rules, with no browser involved.
 *
 * Tasks and entities unlock against the current state and task prerequisites.
 * Completion runs on the server because that is where the state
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

/** A state-gate refusal can also explain why a task cannot be dismissed. */
export function unmetConditionRefusal(conditions: readonly GameCondition[]): string | null {
    if (conditions.length === 0) return null;
    const unmet = conditions.map(({ key, op, value }) => `${key} ${op} ${JSON.stringify(value)}`);
    return `Unmet game state conditions: ${unmet.join('; ')}.`;
}

/** Why a task cannot be completed right now, or null when it can. */
export function taskRefusal(found: FoundTask, context: GameGateContext): string | null {
    if (context.completed.has(found.task.id)) {
        return 'That practice is already done.';
    }
    const blockers = taskGateBlockers(found, context);
    const conditionRefusal = unmetConditionRefusal(blockers.conditions);
    if (conditionRefusal) return conditionRefusal;
    if (found.task.kind === 'composite' && found.task.children?.length) {
        return 'Finish the child tasks to complete this practice.';
    }
    if (blockers.tasks.length > 0) {
        const ancestor = found.ancestors.find((task) => task.kind !== 'composite' && !context.completed.has(task.id));
        if (ancestor) {
            return `Finish "${labelOf(ancestor, context)}" first.`;
        }
        const name = interpolateGameText(found.entity.name, {
            state: context.state,
            namespace: context.namespace,
        });
        return `"${name}" is still locked.`;
    }
    return null;
}

/** A task's label as a person reads it, with its `$name` templates filled. */
export function labelOf(task: GameTaskDefinition, context: GameGateContext): string {
    return interpolateGameText(task.label, { state: context.state, namespace: context.namespace, task });
}

/**
 * How long a `duration` or `timed` task takes, as the server enforces it.
 *
 * The server owns the floor. A completion is refused unless the time it claims
 * covers what the task declares, and the tolerance is for the clock that starts
 * on the client and is checked here.
 *
 * **A running task is measured against the save, not the claim.** When
 * `startedAt` is present — the record the begin request wrote, RFC 0008 §3.3 —
 * the server computes how long ago that was and takes the more generous of it
 * and the client's own number. Without that, a reload would lose the half hour
 * already spent, because the browser's counter restarts from zero; with it, the
 * claim only ever helps, never skips, since the server's timestamp is the one
 * the player cannot move.
 */
export const DURATION_TOLERANCE_SECONDS = 2;

export function durationRefusal(
    task: GameTaskDefinition,
    elapsedSeconds: number | undefined,
    startedAt?: string,
    now: number = Date.now(),
): string | null {
    if (!runsTimer(task)) {
        return null;
    }
    if (task.seconds === undefined) {
        return null;
    }
    if (elapsedSeconds === undefined && startedAt === undefined) {
        return `This practice needs ${task.seconds} seconds; send how long you took.`;
    }
    const claimed = elapsedSeconds ?? 0;
    const measured = startedAt === undefined ? 0 : recordedSeconds(startedAt, now);
    if (Math.max(claimed, measured) + DURATION_TOLERANCE_SECONDS < task.seconds) {
        return `Not yet: ${task.seconds} seconds are required and ${Math.round(Math.max(claimed, measured))} have passed.`;
    }
    return null;
}

/** Seconds between a saved start and now, or zero when the stamp cannot be read. */
function recordedSeconds(startedAt: string, now: number): number {
    const started = Date.parse(startedAt);
    if (!Number.isFinite(started)) {
        return 0;
    }
    return Math.max(0, (now - started) / 1000);
}

/**
 * Why a task's saved progress cannot be kept, or null when it can.
 *
 * A record that names this task but holds a tally past what it now asks for, or
 * a step past its list, is a save written against a different version of the
 * pack. It is refused loudly at the route rather than clamped silently, because
 * the alternative is a counter that reads 10 of 5 and never finishes.
 */
export function progressRefusal(
    task: GameTaskDefinition,
    progress: GameTaskProgress | null | undefined,
): string | null {
    if (!progress || progress.taskId !== task.id) {
        return null;
    }
    if (task.kind === 'counter' && (progress.count ?? 0) > (task.count ?? 1)) {
        return `"${task.label}" now asks for ${task.count ?? 1}, and this run counted ${progress.count}.`;
    }
    if (task.kind === 'sequence' && (progress.step ?? 0) >= (task.steps?.length ?? 1)) {
        return `"${task.label}" has fewer steps than this run reached.`;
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
 *
 * `recorded` is every task id this write marked done: the task itself, then any
 * composite ancestor the cascade finished. A pack that declares no `completed`
 * key still finishes a task — there is just nowhere in the state that says so —
 * and the list still answers "what did this request complete", which is what a
 * completion timestamp is written for. In the cascade order, so the stamps a
 * caller takes from it read in the order the tasks were recorded.
 */
export function applyCompletion(input: {
    state: StoredState;
    declarations: Parameters<typeof applyEffects>[0]['declarations'];
    namespace: string;
    found: FoundTask;
}): { result: ReturnType<typeof applyEffects>; recorded: string[] } | { refusal: string } {
    const { state, declarations, namespace, found } = input;
    const hasCompletionSet = completionKey(declarations) !== null;
    const apply = (task: GameTaskDefinition, current: StoredState) =>
        applyEffects({ state: current, declarations, namespace, effects: completionEffects(task, hasCompletionSet) });
    let recording = found.task;
    try {
        const result = apply(recording, state);
        if (!hasCompletionSet) {
            return { result, recorded: [found.task.id] };
        }

        const recorded = [found.task.id];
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
            recorded.push(parent.id);
            for (const change of next.changes) {
                const previous = changes.get(change.key);
                changes.set(change.key, previous ? { ...change, before: previous.before } : change);
            }
            result.directives.push(...next.directives);
            result.picks.push(...next.picks);
        }
        result.changes = [...changes.values()];
        return { result, recorded };
    } catch (error) {
        if (error instanceof EffectRejectedError) {
            const label = interpolateGameText(recording.label, { state, namespace, task: recording });
            return { refusal: `"${label}" could not be recorded: ${error.reason}` };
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
            const label = interpolateGameText(input.task.label, {
                state: input.state,
                namespace: input.namespace,
                task: input.task,
            });
            return { refusal: `"${label}" could not be dismissed: ${error.reason}` };
        }
        throw error;
    }
}

/** How every entity stands, for a progress view and for a list's lock badges. */
export function progressOf(
    entities: readonly GameEntity[],
    context: GameGateContext,
): Array<{ entity: GameEntity; unlocked: boolean; done: number; total: number }> {
    return entities.map((entity) => {
        const tasks = indexTasks([entity]);
        let done = 0;
        for (const id of tasks.keys()) {
            if (context.completed.has(id)) {
                done += 1;
            }
        }
        return {
            entity,
            unlocked: !hasGameGateBlockers(entityGateBlockers(entity, context)),
            done,
            total: tasks.size,
        };
    });
}
