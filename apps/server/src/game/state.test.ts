import type { GameStateDeclaration } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { applyEffects, checkValue, defaultFor, EffectRejectedError, initialState, readState } from './state.js';

/**
 * The state layer, with no disk involved.
 *
 * These are the rules every write goes through — a task's effects, a model's
 * action block, a hand edit of a save — so they are tested against a small
 * declaration rather than a particular pack.
 */

const DECLS: Record<string, GameStateDeclaration> = {
    credits: { type: 'integer', default: 0, min: 0, max: 100 },
    mood: { type: 'enum', values: ['quiet', 'steady', 'warm'], default: 'quiet' },
    completed: { type: 'set', of: 'string', default: [] },
    flags: { type: 'record', of: 'boolean', default: {} },
    ready: { type: 'boolean', default: false },
    ratio: { type: 'number', default: 0.5 },
    note: { type: 'string', default: '' },
};

const NS = 'ex';

function run(
    effects: Parameters<typeof applyEffects>[0]['effects'],
    input: Partial<Parameters<typeof applyEffects>[0]> = {},
    rng?: () => number,
) {
    return applyEffects(
        {
            state: initialState(DECLS, NS),
            declarations: DECLS,
            namespace: NS,
            effects,
            ...input,
        },
        rng ?? (() => 0),
    );
}

describe('initialState and defaults', () => {
    it('gives every declared key its default, namespaced', () => {
        const state = initialState(DECLS, NS);
        expect(state['ex.credits']).toBe(0);
        expect(state['ex.mood']).toBe('quiet');
        expect(state['ex.completed']).toEqual([]);
        expect(state['ex.flags']).toEqual({});
        expect(state['ex.ready']).toBe(false);
    });

    it('falls back to a type-neutral default when the pack names none', () => {
        expect(defaultFor({ type: 'integer' })).toBe(0);
        expect(defaultFor({ type: 'string' })).toBe('');
        expect(defaultFor({ type: 'enum', values: ['a', 'b'] })).toBe('a');
        expect(defaultFor({ type: 'set' })).toEqual([]);
        expect(defaultFor({ type: 'record' })).toEqual({});
    });
});

describe('checkValue', () => {
    it('names the key and what it must be', () => {
        expect(checkValue('credits', DECLS.credits!, 3)).toBeNull();
        expect(checkValue('credits', DECLS.credits!, '3')).toContain('integer');
        expect(checkValue('mood', DECLS.mood!, 'angry')).toContain('quiet, steady, warm');
        expect(checkValue('completed', DECLS.completed!, [1, 2])).toContain('list of strings');
        expect(checkValue('flags', DECLS.flags!, { a: 'yes' })).toContain('true or false');
        expect(checkValue('credits', DECLS.credits!, 101)).toContain('maximum of 100');
        expect(checkValue('credits', DECLS.credits!, -1)).toContain('minimum of 0');
    });
});

describe('applyEffects', () => {
    it('applies every kind in order and reports what changed', () => {
        const result = run([
            { kind: 'state', key: 'credits', op: 'add', by: 5 },
            { kind: 'state', key: 'credits', op: 'add', by: 2 },
            { kind: 'list', key: 'completed', op: 'append', value: 'task-1' },
            { kind: 'state', key: 'mood', op: 'set', value: 'warm' },
            { kind: 'state', key: 'ready', op: 'toggle' },
            { kind: 'directive', directive: 'timer', seconds: 30, text: 'Hold it' },
            { kind: 'random', from: 'one;two;three', separator: ';' },
        ]);

        expect(result.state['ex.credits']).toBe(7);
        expect(result.state['ex.completed']).toEqual(['task-1']);
        expect(result.state['ex.mood']).toBe('warm');
        expect(result.state['ex.ready']).toBe(true);
        expect(result.directives).toEqual([{ directive: 'timer', seconds: 30, text: 'Hold it' }]);
        expect(result.picks).toEqual(['one']);
        // One row per key, even though credits was written twice.
        expect(result.changes.map((change) => change.key)).toEqual([
            'ex.credits',
            'ex.completed',
            'ex.mood',
            'ex.ready',
        ]);
        expect(result.changes[0]).toEqual({ key: 'ex.credits', before: 0, after: 7 });
    });

    it('clamps an add to the declared bounds instead of refusing it', () => {
        expect(run([{ kind: 'state', key: 'credits', op: 'add', by: 500 }]).state['ex.credits']).toBe(100);
        expect(run([{ kind: 'state', key: 'credits', op: 'add', by: -50 }]).state['ex.credits']).toBe(0);
    });

    it('refuses a set outside the bounds rather than clamping it', () => {
        expect(() => run([{ kind: 'state', key: 'credits', op: 'set', value: 500 }])).toThrow(/maximum of 100/);
    });

    it('accepts a namespaced key and refuses another pack’s', () => {
        expect(run([{ kind: 'state', key: 'ex.credits', op: 'add', by: 1 }]).state['ex.credits']).toBe(1);
        expect(() => run([{ kind: 'state', key: 'other.credits', op: 'add', by: 1 }])).toThrow(/namespace/);
    });

    it('refuses a key nobody declared, naming it', () => {
        expect(() => run([{ kind: 'state', key: 'gold', op: 'add', by: 1 }])).toThrow(/"gold" is not declared/);
    });

    it('refuses a whole write when one effect in it is bad', () => {
        // The contract is atomic: a half-applied turn is worse than none.
        const state = initialState(DECLS, NS);
        expect(() =>
            run(
                [
                    { kind: 'state', key: 'credits', op: 'add', by: 5 },
                    { kind: 'state', key: 'credits', op: 'set', value: 'lots' },
                ],
                { state },
            ),
        ).toThrow(EffectRejectedError);
        // The input state is untouched, because the write was computed on a copy.
        expect(state['ex.credits']).toBe(0);
    });

    it('names the position of the effect that failed', () => {
        try {
            run([
                { kind: 'state', key: 'credits', op: 'add', by: 1 },
                { kind: 'state', key: 'credits', op: 'add', by: 1 },
                { kind: 'state', key: 'gold', op: 'add', by: 1 },
            ]);
            throw new Error('expected a refusal');
        } catch (error) {
            expect(error).toBeInstanceOf(EffectRejectedError);
            expect((error as EffectRejectedError).effectIndex).toBe(2);
            expect((error as EffectRejectedError).message).toContain('Effect 3');
        }
    });

    it('does not append a set member twice', () => {
        const result = run([
            { kind: 'list', key: 'completed', op: 'append', value: 'a' },
            { kind: 'list', key: 'completed', op: 'append', value: 'a' },
        ]);
        expect(result.state['ex.completed']).toEqual(['a']);
    });

    it('removes a set member and ignores one that is not there', () => {
        const state = { ...initialState(DECLS, NS), 'ex.completed': ['a', 'b'] };
        expect(
            run([{ kind: 'list', key: 'completed', op: 'remove', value: 'a' }], { state }).state['ex.completed'],
        ).toEqual(['b']);
        expect(
            run([{ kind: 'list', key: 'completed', op: 'remove', value: 'z' }], { state }).state['ex.completed'],
        ).toEqual(['a', 'b']);
    });

    it('fills a $parameter from the tool’s arguments', () => {
        const result = run([{ kind: 'state', key: 'credits', op: 'add', by: '$amount' }], {
            params: { amount: 12 },
        });
        expect(result.state['ex.credits']).toBe(12);
    });

    it('refuses a $parameter the tool does not have', () => {
        expect(() => run([{ kind: 'state', key: 'credits', op: 'add', by: '$missing' }])).toThrow(/is not a parameter/);
    });

    it('applies a dismiss cost in the same write, at its own position', () => {
        const result = run([
            {
                kind: 'dismiss',
                cost: [
                    { kind: 'state', key: 'credits', op: 'add', by: -2 },
                    { kind: 'state', key: 'ready', op: 'set', value: true },
                ],
            },
        ]);
        expect(result.state['ex.credits']).toBe(0);
        expect(result.state['ex.ready']).toBe(true);
    });

    it('reports a bad effect inside a dismiss cost at its outer position', () => {
        try {
            run([
                { kind: 'state', key: 'credits', op: 'add', by: 1 },
                { kind: 'dismiss', cost: [{ kind: 'state', key: 'gold', op: 'add', by: 1 }] },
            ]);
            throw new Error('expected a refusal');
        } catch (error) {
            expect((error as EffectRejectedError).effectIndex).toBe(1);
        }
    });

    it('picks the last option when the random source returns 1', () => {
        expect(run([{ kind: 'random', from: 'a;b;c' }], {}, () => 1).picks).toEqual(['c']);
    });

    it('refuses a random with nothing to pick from', () => {
        expect(() => run([{ kind: 'random', from: ' ; ' }])).toThrow(/needs something to pick/);
    });

    it('refuses an op the key’s type cannot carry', () => {
        expect(() => run([{ kind: 'state', key: 'completed', op: 'add', by: 1 }])).toThrow(/cannot be added to/);
        expect(() => run([{ kind: 'state', key: 'credits', op: 'toggle' }])).toThrow(/cannot be toggled/);
        expect(() => run([{ kind: 'list', key: 'credits', op: 'append', value: 'x' }])).toThrow(/not a set/);
    });
});

describe('readState', () => {
    it('fills a key the file does not carry', () => {
        const { state, problems } = readState({ 'ex.credits': 4 }, DECLS, NS);
        expect(problems).toEqual([]);
        expect(state['ex.credits']).toBe(4);
        expect(state['ex.mood']).toBe('quiet');
    });

    it('keeps a key the pack no longer declares rather than losing it', () => {
        const { state } = readState({ 'ex.credits': 4, 'ex.oldThing': ['a'] }, DECLS, NS);
        expect(state['ex.oldThing']).toEqual(['a']);
    });

    it('reports a value that no longer has the declared shape, and keeps the default', () => {
        const { state, problems } = readState({ 'ex.credits': 'lots' }, DECLS, NS);
        expect(problems).toHaveLength(1);
        expect(problems[0]).toContain('integer');
        expect(state['ex.credits']).toBe(0);
    });

    it('reports a state file that is not an object', () => {
        expect(readState([], DECLS, NS).problems).toHaveLength(1);
    });
});
