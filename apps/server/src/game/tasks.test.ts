import type { GameStateDeclaration } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { applyEffects, initialState } from './state.js';
import {
    applyCompletion,
    applyDismissal,
    completedTasks,
    durationRefusal,
    type FoundTask,
    indexTasks,
    isUnlocked,
    progressOf,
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

describe('unlocking', () => {
    it('locks an entity until the tasks it requires are done', () => {
        expect(isUnlocked(ENTITIES[1]!, new Set(), true)).toBe(false);
        expect(isUnlocked(ENTITIES[1]!, new Set(['a']), true)).toBe(true);
    });

    it('unlocks everything when the pack keeps no completion set', () => {
        // A pack that cannot record progress cannot gate anything, and a game
        // where nothing is reachable is worse than one with no gates.
        expect(isUnlocked(ENTITIES[1]!, new Set(), false)).toBe(true);
    });
});

describe('taskRefusal', () => {
    const index = indexTasks(ENTITIES);
    const found = (id: string) => index.get(id) as FoundTask;

    it('allows a first task', () => {
        expect(taskRefusal(found('a'), completedTasks(emptyState(), NS, DECLS), true)).toBeNull();
    });

    it('refuses one that is already done', () => {
        const state = applyEffects({
            state: emptyState(),
            declarations: DECLS,
            namespace: NS,
            effects: [{ kind: 'list', key: 'completed', op: 'append', value: 'a' }],
        }).state;
        expect(taskRefusal(found('a'), completedTasks(state, NS, DECLS), true)).toContain('already done');
    });

    it('refuses a task in a locked entity, naming the entity', () => {
        expect(taskRefusal(found('b'), completedTasks(emptyState(), NS, DECLS), true)).toContain('Subject two');
    });

    it('refuses a child until its parent is done', () => {
        const completed = new Set(['a']);
        expect(taskRefusal(found('child'), completed, true)).toContain('The whole drill');
    });
});

describe('durationRefusal', () => {
    const task = ENTITIES[1]!.tasks[0]!;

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

    it('does not apply to a kind with no timer', () => {
        expect(durationRefusal(ENTITIES[0]!.tasks[0]!, undefined)).toBeNull();
    });
});

describe('applyCompletion', () => {
    it('records the task and awards its effects in one state', () => {
        const applied = applyCompletion({
            state: emptyState(),
            declarations: DECLS,
            namespace: NS,
            task: ENTITIES[0]!.tasks[0]!,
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
        const applied = applyCompletion({ state: emptyState(), declarations: DECLS, namespace: NS, task: broken });
        expect('refusal' in applied && applied.refusal).toContain('gold');
    });

    it('completes a task in a pack with no completion set without recording it', () => {
        const noSet: Record<string, GameStateDeclaration> = { credits: DECLS.credits! };
        const applied = applyCompletion({
            state: initialState(noSet, NS),
            declarations: noSet,
            namespace: NS,
            task: ENTITIES[0]!.tasks[0]!,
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
        const progress = progressOf(ENTITIES, new Set(['a']), true);
        expect(progress[0]).toEqual(expect.objectContaining({ unlocked: true, done: 1, total: 3 }));
        expect(progress[1]).toEqual(expect.objectContaining({ unlocked: true, done: 0, total: 1 }));
    });
});
