import type { GameEntity, GameStateDeclaration, GameTaskDefinition } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { applyEffects, initialState } from './state.js';
import {
    applyCompletion,
    applyDismissal,
    completedTasks,
    durationRefusal,
    type FoundTask,
    indexTasks,
    labelOf,
    progressOf,
    progressRefusal,
    taskRefusal,
} from './tasks.js';

/**
 * Progression, with no disk and no browser.
 *
 * The rules are three sentences — an entity unlocks when the tasks it requires
 * are done, a task is done once, and a completion records and awards together —
 * so each case here is one of them, plus the ways a pack can get them wrong.
 */

const DECLS: Record<string, GameStateDeclaration> = {
    credits: { type: 'integer', default: 0, min: 0 },
    completed: { type: 'set', of: 'string', default: [] },
};

const NS = 'ex';

const ENTITIES = [
    {
        id: 'one',
        name: 'Subject one',
        requires: [],
        tags: [],
        tasks: [
            {
                id: 'a',
                kind: 'instant' as const,
                label: 'Read it',
                onComplete: [{ kind: 'state' as const, key: 'credits', op: 'add' as const, by: 2 }],
                dismissCost: [],
            },
            {
                id: 'composite',
                kind: 'composite' as const,
                label: 'The whole drill',
                onComplete: [],
                dismissCost: [],
                children: [
                    {
                        id: 'child',
                        kind: 'instant' as const,
                        label: 'Step one',
                        onComplete: [],
                        dismissCost: [],
                    },
                ],
            },
        ],
    },
    {
        id: 'two',
        name: 'Subject two',
        requires: ['a'],
        tags: [],
        tasks: [
            {
                id: 'b',
                kind: 'duration' as const,
                label: 'Hold it',
                seconds: 30,
                onComplete: [{ kind: 'state' as const, key: 'credits', op: 'add' as const, by: 5 }],
                dismissCost: [{ kind: 'state' as const, key: 'credits', op: 'add' as const, by: -1 }],
            },
        ],
    },
];

const emptyState = () => initialState(DECLS, NS);

describe('indexTasks', () => {
    it('finds nested tasks and the entity each belongs to', () => {
        const index = indexTasks(ENTITIES);
        expect([...index.keys()]).toEqual(['a', 'composite', 'child', 'b']);
        expect(index.get('child')?.entity.id).toBe('one');
        expect(index.get('child')?.ancestors.map((task) => task.id)).toEqual(['composite']);
    });
});

describe('taskRefusal', () => {
    const index = indexTasks(ENTITIES);
    const found = (id: string) => index.get(id) as FoundTask;
    const context = (state = emptyState(), hasCompletionSet = true) => ({
        state,
        namespace: NS,
        hasCompletionSet,
        completed: completedTasks(state, NS, DECLS),
    });

    it('allows a first task', () => {
        expect(taskRefusal(found('a'), context())).toBeNull();
    });

    it('refuses one that is already done', () => {
        const state = applyEffects({
            state: emptyState(),
            declarations: DECLS,
            namespace: NS,
            effects: [{ kind: 'list', key: 'completed', op: 'append', value: 'a' }],
        }).state;
        expect(taskRefusal(found('a'), context(state))).toContain('already done');
    });

    it('refuses a task in a locked entity, naming the entity', () => {
        expect(taskRefusal(found('b'), context())).toContain('Subject two');
    });

    it('allows a child and refuses direct completion of its non-empty composite', () => {
        expect(taskRefusal(found('child'), context())).toBeNull();
        expect(taskRefusal(found('composite'), context())).toContain('child tasks');
        expect(taskRefusal(found('composite'), context(emptyState(), false))).toContain('child tasks');
    });

    it('allows direct completion of an empty composite', () => {
        const foundEmpty = found('composite');
        expect(taskRefusal({ ...foundEmpty, task: { ...foundEmpty.task, children: [] } }, context())).toBeNull();
    });
});

describe('durationRefusal', () => {
    const task = ENTITIES[1]!.tasks[0]!;
    const now = Date.parse('2026-12-11T10:00:00.000Z');
    const startAgo = (seconds: number) => new Date(now - seconds * 1000).toISOString();

    it('refuses a completion that claims less time than the task needs', () => {
        expect(durationRefusal(task, 10)).toContain('30 seconds');
        expect(durationRefusal(task, undefined)).toContain('how long you took');
    });

    it('allows one at or past the declared duration, with a clock tolerance', () => {
        expect(durationRefusal(task, 30)).toBeNull();
        // Two seconds of tolerance for a browser timer that starts on the
        // client and is checked here: 28 is the last second that passes.
        expect(durationRefusal(task, 28)).toBeNull();
        expect(durationRefusal(task, 27)).not.toBeNull();
    });

    it('measures a running task from the save’s stamp, not the claim', () => {
        // A reload starts the browser's counter again at zero; the record is
        // what remembers the half minute already spent.
        expect(durationRefusal(task, 0, startAgo(12), now)).toContain('12 have passed');
        expect(durationRefusal(task, 0, startAgo(30), now)).toBeNull();
        expect(durationRefusal(task, undefined, startAgo(40), now)).toBeNull();
    });

    it('still refuses when the stamp is fresh, however little the claim', () => {
        expect(durationRefusal(task, 1, startAgo(1), now)).toContain('30 seconds');
        expect(durationRefusal(task, undefined, startAgo(0), now)).toContain('30 seconds');
    });

    it('takes the more generous of the stamp and the claim', () => {
        // A claim past the floor passes even with a stamp that has not; the
        // stamp is the floor, not a cap.
        expect(durationRefusal(task, 45, startAgo(2), now)).toBeNull();
    });

    it('reads an unreadable stamp as no time at all', () => {
        expect(durationRefusal(task, undefined, 'yesterday-ish', now)).toContain('30 seconds');
    });

    it('does not apply to a kind with no timer', () => {
        expect(durationRefusal(ENTITIES[0]!.tasks[0]!, undefined)).toBeNull();
    });
});

describe('progressRefusal', () => {
    const counter = { ...ENTITIES[0]!.tasks[0]!, kind: 'counter' as const, count: 5 };
    const sequence = { ...ENTITIES[0]!.tasks[0]!, kind: 'sequence' as const, steps: ['one', 'two'] };
    const record = (taskId: string, fields: { count?: number; step?: number }) => ({
        taskId,
        startedAt: '2026-12-11T10:00:00.000Z',
        ...fields,
    });

    it('accepts a tally within the count and a step within the list', () => {
        expect(progressRefusal(counter, record(counter.id, { count: 5 }))).toBeNull();
        expect(progressRefusal(sequence, record(sequence.id, { step: 1 }))).toBeNull();
    });

    it('refuses a record the pack has since outgrown, naming the task', () => {
        expect(progressRefusal(counter, record(counter.id, { count: 9 }))).toContain(counter.label);
        expect(progressRefusal(sequence, record(sequence.id, { step: 2 }))).toContain('fewer steps');
    });

    it('leaves another task’s record to the route that replaces it', () => {
        expect(progressRefusal(counter, record('something-else', { count: 99 }))).toBeNull();
        expect(progressRefusal(counter, null)).toBeNull();
    });
});

describe('applyCompletion', () => {
    const index = indexTasks(ENTITIES);
    const leaf = (id: string): GameTaskDefinition => ({
        id,
        kind: 'instant',
        label: id,
        onComplete: [{ kind: 'state', key: 'credits', op: 'add', by: 1 }],
        dismissCost: [],
    });
    const first = leaf('first');
    const second = leaf('second');
    const inner: GameTaskDefinition = { ...leaf('inner'), kind: 'composite', children: [first, second] };
    const outer: GameTaskDefinition = { ...leaf('outer'), kind: 'composite', children: [inner] };
    const complete = (
        task: GameTaskDefinition,
        ancestors: GameTaskDefinition[],
        state = emptyState(),
        declarations = DECLS,
    ) => applyCompletion({ state, declarations, namespace: NS, found: { task, ancestors, entity: ENTITIES[0]! } });

    it('awards the first child alone, then cascades inside out with one change per key', () => {
        const before = complete(first, [outer, inner]);
        if (!('result' in before)) throw new Error(before.refusal);
        expect(before.result.state['ex.completed']).toEqual(['first']);
        const after = complete(second, [outer, inner], before.result.state);
        if (!('result' in after)) throw new Error(after.refusal);
        expect(after.result.state['ex.completed']).toEqual(['first', 'second', 'inner', 'outer']);
        expect(after.result.changes.filter(({ key }) => key === 'ex.credits')).toEqual([
            { key: 'ex.credits', before: 1, after: 4 },
        ]);
    });

    it('discards staged completions if an ancestor reward fails', () => {
        const state = Object.assign(emptyState(), { 'ex.completed': ['first'] });
        const broken = { ...outer, onComplete: [{ kind: 'state' as const, key: 'gold', op: 'add' as const, by: 1 }] };
        expect(complete(second, [broken, inner], state)).toEqual({
            refusal: expect.stringContaining('"outer"'),
        });
        expect(state['ex.completed']).toEqual(['first']);
        expect(state['ex.credits']).toBe(0);
    });

    it('does not pay a parent already recorded', () => {
        const state = { ...emptyState(), 'ex.completed': ['first', 'inner'] };
        const after = complete(second, [outer, inner], state);
        if (!('result' in after)) throw new Error(after.refusal);
        expect(after.result.state['ex.credits']).toBe(2);
        expect(after.result.state['ex.completed']).toEqual(['first', 'inner', 'second', 'outer']);
    });

    it('records an empty composite like a leaf', () => {
        const after = complete({ ...inner, children: [] }, []);
        if (!('result' in after)) throw new Error(after.refusal);
        expect(after.result.state['ex.completed']).toEqual(['inner']);
    });
    it('records the task and awards its effects in one state', () => {
        const applied = applyCompletion({
            state: emptyState(),
            declarations: DECLS,
            namespace: NS,
            found: index.get('a')!,
        });
        if (!('result' in applied)) {
            throw new Error('expected a completion');
        }
        expect(applied.result.state['ex.completed']).toEqual(['a']);
        expect(applied.result.state['ex.credits']).toBe(2);
    });

    it('refuses the whole completion when an effect is bad, recording nothing', () => {
        const broken = {
            id: 'broken',
            kind: 'instant' as const,
            label: 'Broken',
            onComplete: [{ kind: 'state' as const, key: 'gold', op: 'add' as const, by: 1 }],
            dismissCost: [],
        };
        const applied = complete(broken, []);
        expect('refusal' in applied && applied.refusal).toContain('gold');
    });

    it('completes a task in a pack with no completion set without recording it', () => {
        const noSet: Record<string, GameStateDeclaration> = { credits: DECLS.credits! };
        const applied = applyCompletion({
            state: initialState(noSet, NS),
            declarations: noSet,
            namespace: NS,
            found: index.get('a')!,
        });
        if (!('result' in applied)) {
            throw new Error('expected a completion');
        }
        expect(applied.result.state['ex.credits']).toBe(2);
        expect(applied.result.state['ex.completed']).toBeUndefined();
    });
});

describe('applyDismissal', () => {
    it('applies the cost and records nothing as completed', () => {
        const state = { ...emptyState(), 'ex.credits': 5 };
        const applied = applyDismissal({
            state,
            declarations: DECLS,
            namespace: NS,
            task: ENTITIES[1]!.tasks[0]!,
        });
        if (!('result' in applied)) {
            throw new Error('expected a dismissal');
        }
        expect(applied.result.state['ex.credits']).toBe(4);
        expect(applied.result.state['ex.completed']).toEqual([]);
    });
});

describe('progressOf', () => {
    it('counts what is done and says what is unlocked', () => {
        const progress = progressOf(ENTITIES, {
            state: emptyState(),
            namespace: NS,
            completed: new Set(['a']),
            hasCompletionSet: true,
        });
        expect(progress[0]).toEqual(expect.objectContaining({ unlocked: true, done: 1, total: 3 }));
        expect(progress[1]).toEqual(expect.objectContaining({ unlocked: true, done: 0, total: 1 }));
    });
});

/**
 * `$name` in text a person reads (RFC 0008 §3.2). The server renders it in two
 * places — a refusal naming a task or entity, and the prompt's state line — and
 * both read the same save the screens do, so the sentence on screen and the
 * sentence in the model's prompt cannot disagree.
 */
describe('interpolated text', () => {
    const intro: GameTaskDefinition = {
        id: 'intro',
        kind: 'instant',
        label: 'Read the $credits-credit note',
        onComplete: [],
        dismissCost: [],
    };
    const hold: GameTaskDefinition = {
        id: 'hold',
        kind: 'duration',
        label: 'Hold for $duration seconds, $times times',
        seconds: 45,
        onComplete: [],
        dismissCost: [],
    };
    const entity: GameEntity = {
        id: 'drill',
        name: 'Drill for $credits credits',
        requires: ['missing'],
        tags: [],
        tasks: [intro, hold],
    };

    const context = (state = { ...emptyState(), 'ex.credits': 7 }) => ({
        state,
        namespace: NS,
        hasCompletionSet: true,
        completed: completedTasks(state, NS, DECLS),
    });

    it('fills a label from the save and the task’s own numbers', () => {
        expect(labelOf(hold, context())).toBe('Hold for 45 seconds, $times times');
        expect(labelOf(intro, context())).toBe('Read the 7-credit note');
    });

    it('fills a state key in an entity’s name inside a refusal', () => {
        // `requires: ['missing']` never satisfies, so the entity stays locked and
        // the refusal is the one place its name is rendered.
        const found: FoundTask = { task: intro, entity, ancestors: [] };
        expect(taskRefusal(found, context())).toContain('"Drill for 7 credits" is still locked');
    });

    it('leaves an unknown placeholder as written, in a label and in a refusal', () => {
        expect(labelOf({ ...intro, label: 'Use $nonsense' }, context())).toBe('Use $nonsense');
    });
});
