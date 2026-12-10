import { describe, expect, it } from 'vitest';

import { entityGateBlockers, type GameGateContext } from './gameGates.js';
import { type GameCondition, gameEntitySchema } from './schemas/game.js';

const context: GameGateContext = { namespace: 'ex', state: {}, completed: new Set(), hasCompletionSet: false };

function blockers(when: GameCondition[], current: unknown) {
    const entity = gameEntitySchema.parse({ id: 'exam', name: 'Exam', requires: ['intro'], when });
    return entityGateBlockers(entity, { ...context, state: { 'ex.key': current } });
}

describe('game state gates', () => {
    it.each([
        ['==', 'ready', 'ready', 'waiting'],
        ['!=', true, false, true],
        ['>=', 100, 100, 99],
        ['<=', 100, 100, 101],
        ['has', 'pass', ['pass'], []],
        ['not has', 'pass', [], ['pass']],
    ] as const)('evaluates %s from current state even without a completion set', (op, value, open, locked) => {
        const when = [{ key: 'key', op, value }];
        expect(blockers(when, open)).toEqual({ tasks: [], conditions: [] });
        expect(blockers(when, locked)).toEqual({ tasks: [], conditions: when });
        expect(blockers(when, undefined)).toEqual({ tasks: [], conditions: when });
    });

    it('preserves legacy requires semantics without a when field', () => {
        const entity = gameEntitySchema.parse({ id: 'exam', name: 'Exam', requires: ['intro'] });
        expect(entity.when).toBeUndefined();
        expect(entityGateBlockers(entity, context)).toEqual({ tasks: [], conditions: [] });
        expect(entityGateBlockers(entity, { ...context, hasCompletionSet: true }).tasks).toEqual(['intro']);
        expect(
            entityGateBlockers(entity, { ...context, hasCompletionSet: true, completed: new Set(['intro']) }).tasks,
        ).toEqual([]);
    });
});
