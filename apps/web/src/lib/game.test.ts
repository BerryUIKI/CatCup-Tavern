import type { GameEntityView } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { gradedEntities, groupedEntities } from './game';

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
