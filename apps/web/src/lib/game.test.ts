import type { GameEntityView, GameSaveBundle } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { entityText, gameText, gradedEntities, groupedEntities, taskSteps, taskText } from './game';

function entity(id: string, extra: Partial<GameEntityView> = {}): GameEntityView {
    return { id, name: id, requires: [], tags: [], tasks: [], source: 'content/x.json', kind: null, ...extra };
}

describe('groupedEntities', () => {
    it('orders numeric tiers as numbers and puts labels after them', () => {
        const groups = groupedEntities(
            [
                entity('c', { tier: 'general' }),
                entity('a', { tier: 10 }),
                entity('b', { tier: 2 }),
                entity('d', { tier: 'special' }),
            ],
            'tier',
        );
        expect(groups.map((group) => group.key)).toEqual(['2', '10', 'general', 'special']);
    });

    it('puts the ungrouped bucket last rather than first', () => {
        const groups = groupedEntities([entity('none'), entity('one', { tier: 1 })], 'tier');
        expect(groups.map((group) => group.key)).toEqual(['1', '']);
    });

    it('keeps every entity when the view does not group', () => {
        const groups = groupedEntities([entity('a'), entity('b')], undefined);
        expect(groups).toHaveLength(1);
        expect(groups[0]?.entities.map((entry) => entry.id)).toEqual(['a', 'b']);
    });
});

describe('gradedEntities', () => {
    it('keeps only the content kinds the view names', () => {
        const entities = [
            entity('degree', { kind: 'degree' }),
            entity('class', { kind: 'class' }),
            entity('item', { kind: 'item' }),
        ];
        expect(gradedEntities(entities, ['degree', 'class']).map((entry) => entry.id)).toEqual(['degree', 'class']);
    });

    it('keeps everything when the view names no kinds', () => {
        const entities = [entity('a', { kind: 'class' }), entity('b', { kind: 'item' })];
        expect(gradedEntities(entities, undefined)).toHaveLength(2);
        expect(gradedEntities(entities, [])).toHaveLength(2);
    });

    it('never matches an entity whose content file declares no kind', () => {
        const entities = [entity('a')];
        expect(gradedEntities(entities, ['class'])).toHaveLength(0);
    });
});

/** The bundle fields the text helpers read, and nothing else. */
function bundle(state: Record<string, number | string>): GameSaveBundle {
    return { state, pack: { id: 'p', name: 'P', version: '1', namespace: 'ex' } } as unknown as GameSaveBundle;
}

describe('game text', () => {
    const save = bundle({ 'ex.credits': 30 });
    const task = {
        id: 't',
        kind: 'duration' as const,
        seconds: 30,
        label: 'Hold $seconds s',
        prompt: 'You have $credits.',
        steps: ['$credits left', 'last'],
        onComplete: [],
        dismissCost: [],
    };

    it('fills a task label from the save and its own numbers', () => {
        expect(taskText(save, task, 'label')).toBe('Hold 30 s');
        expect(taskText(save, task, 'prompt')).toBe('You have 30.');
    });

    it('fills every step, and keeps an absent list absent', () => {
        expect(taskSteps(save, task)).toEqual(['30 left', 'last']);
        expect(taskSteps(save, { ...task, steps: undefined })).toBeNull();
    });

    it('fills an entity’s name and description', () => {
        const cage = entity('e', { name: 'Cage $credits', description: 'Worth $credits' });
        expect(entityText(save, cage, 'name')).toBe('Cage 30');
        expect(entityText(save, cage, 'description')).toBe('Worth 30');
        expect(entityText(save, { ...cage, description: undefined }, 'description')).toBe('');
    });

    it('leaves an undeclared placeholder as written', () => {
        expect(gameText(save, '$nonsense')).toBe('$nonsense');
    });
});
