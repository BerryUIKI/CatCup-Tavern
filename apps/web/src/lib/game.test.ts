import type { GameEntityView, GameSaveBundle } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { entityText, gameText, gradedEntities, groupedEntities, scheduleSlots, taskSteps, taskText } from './game';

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

describe('scheduleSlots', () => {
    /** A save whose completion list is what the grid reads. */
    function scheduledApp(completions: Array<{ taskId: string; at: string }>): GameSaveBundle {
        return {
            state: {},
            save: { completions, inProgress: null },
            pack: { id: 'p', name: 'P', version: '1', namespace: 'ex' },
        } as unknown as GameSaveBundle;
    }

    const lecture = entity('lecture', {
        days: ['mon', 'wed'],
        tasks: [
            { id: 'read', kind: 'instant', label: 'Read', onComplete: [], dismissCost: [] },
            { id: 'write', kind: 'instant', label: 'Write', onComplete: [], dismissCost: [] },
        ],
    });
    const practice = entity('practice', { days: ['tue'] });
    // A Wednesday, so "this week" is 2026-12-06..12 and the columns are fixed.
    const now = new Date('2026-12-09T15:00:00.000Z');

    it('places a slot on the weekday the pack declared, in this week', () => {
        const slots = scheduleSlots(scheduledApp([]), [lecture, practice], { now, timeZone: 'UTC' });
        expect(slots.map((slot) => [slot.entity.id, slot.weekday, slot.day])).toEqual([
            ['lecture', 'mon', '2026-12-07'],
            ['practice', 'tue', '2026-12-08'],
            ['lecture', 'wed', '2026-12-09'],
        ]);
    });

    it('counts a slot attended when a task was finished on that day', () => {
        const bundleNow = scheduledApp([{ taskId: 'read', at: '2026-12-07T10:00:00.000Z' }]);
        const monday = scheduleSlots(bundleNow, [lecture, practice], { now, timeZone: 'UTC' })[0];
        expect(monday).toMatchObject({ done: 1, total: 2, attended: true });
        // Wednesday's slot is untouched by Monday's completion.
        expect(scheduleSlots(bundleNow, [lecture, practice], { now, timeZone: 'UTC' })[2]).toMatchObject({
            done: 0,
            attended: false,
        });
    });

    it('reads the day in the reader’s zone, not in UTC', () => {
        // Monday 23:30 in UTC is Monday in UTC and still Monday in New York;
        // 02:00 Tuesday UTC is Monday evening in New York, and it counts as
        // Monday's class for the person who did it there.
        const late = scheduledApp([{ taskId: 'read', at: '2026-12-08T02:00:00.000Z' }]);
        const utc = scheduleSlots(late, [lecture], { now, timeZone: 'UTC' })[0];
        const west = scheduleSlots(late, [lecture], { now, timeZone: 'America/New_York' })[0];
        expect(utc).toMatchObject({ weekday: 'mon', done: 0 });
        expect(west).toMatchObject({ weekday: 'mon', done: 1, attended: true });
    });

    it('keeps an earlier week’s completion off this week’s grid', () => {
        const stale = scheduledApp([{ taskId: 'read', at: '2026-11-30T10:00:00.000Z' }]);
        expect(scheduleSlots(stale, [lecture], { now, timeZone: 'UTC' })[0]).toMatchObject({ done: 0 });
    });

    it('skips a completion whose stamp cannot be read', () => {
        const broken = scheduledApp([{ taskId: 'read', at: 'yesterday-ish' }]);
        expect(scheduleSlots(broken, [lecture], { now, timeZone: 'UTC' })[0]).toMatchObject({ done: 0 });
    });

    it('draws nothing for an entity the pack put no days on', () => {
        expect(scheduleSlots(scheduledApp([]), [entity('plain')], { now, timeZone: 'UTC' })).toEqual([]);
    });
});
