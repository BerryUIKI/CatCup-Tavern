import type { GameCondition, GameEntity, GameStateDeclaration, GameTaskDefinition } from './schemas/game.js';

/** Conditions name bare keys as declared in state.json, not paths into values. */
export function conditionProblem(
    { key, op, value }: GameCondition,
    declarations: Record<string, GameStateDeclaration>,
): { field: 'key' | 'op' | 'value'; message: string } | null {
    const declaration = Object.hasOwn(declarations, key) ? declarations[key] : undefined;
    if (!declaration) {
        return { field: 'key', message: `"${key}" is not a declared state key` };
    }
    const { type } = declaration;
    if (op === 'has' || op === 'not has') {
        if (type !== 'set') return { field: 'op', message: `${op} requires a set key` };
        return typeof value === 'string' ? null : { field: 'value', message: `${op} needs a string member` };
    }
    if ((op === '>=' || op === '<=') && type !== 'integer' && type !== 'number') {
        return { field: 'op', message: `${op} requires a numeric key` };
    }
    if (type === 'set' || type === 'record') {
        return { field: 'op', message: `${op} cannot compare a ${type}` };
    }
    const matches =
        type === 'integer'
            ? Number.isInteger(value)
            : type === 'number'
              ? typeof value === 'number' && Number.isFinite(value)
              : type === 'enum'
                ? typeof value === 'string' && (declaration.values ?? []).includes(value)
                : typeof value === type;
    return matches ? null : { field: 'value', message: `Expected a ${type} value for "${key}"` };
}

export interface GameGateContext {
    state: Readonly<Record<string, unknown>>;
    namespace: string;
    completed: ReadonlySet<string>;
    hasCompletionSet: boolean;
}

export interface GameGateBlockers {
    tasks: string[];
    conditions: GameCondition[];
}

function conditionHolds({ key, op, value }: GameCondition, context: GameGateContext): boolean {
    const current = context.state[`${context.namespace}.${key}`];
    // Missing or incomparable state must not satisfy even a negative condition.
    switch (op) {
        case '==':
            return current === value;
        case '!=':
            return typeof current === typeof value && current !== value;
        case '>=':
            return typeof current === 'number' && typeof value === 'number' && current >= value;
        case '<=':
            return typeof current === 'number' && typeof value === 'number' && current <= value;
        case 'has':
            return Array.isArray(current) && current.includes(value);
        case 'not has':
            return Array.isArray(current) && !current.includes(value);
    }
}

export function entityGateBlockers(entity: GameEntity, context: GameGateContext): GameGateBlockers {
    return {
        tasks: context.hasCompletionSet ? entity.requires.filter((id) => !context.completed.has(id)) : [],
        conditions: (entity.when ?? []).filter((condition) => !conditionHolds(condition, context)),
    };
}

export function taskGateBlockers(
    {
        entity,
        task,
        ancestors,
    }: { entity: GameEntity; task: GameTaskDefinition; ancestors: readonly GameTaskDefinition[] },
    context: GameGateContext,
): GameGateBlockers {
    const blockers = entityGateBlockers(entity, context);
    for (const ancestor of ancestors) {
        if (context.hasCompletionSet && ancestor.kind !== 'composite' && !context.completed.has(ancestor.id)) {
            blockers.tasks.push(ancestor.id);
        }
    }
    for (const owner of [...ancestors, task]) {
        blockers.conditions.push(...(owner.when ?? []).filter((condition) => !conditionHolds(condition, context)));
    }
    return blockers;
}

export function hasGameGateBlockers({ tasks, conditions }: GameGateBlockers): boolean {
    return tasks.length > 0 || conditions.length > 0;
}
