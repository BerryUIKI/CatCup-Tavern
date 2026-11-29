import { describe, expect, it } from 'vitest';

import {
    GAME_NAMESPACE_PATTERN,
    gameContentFileSchema,
    gameEffectSchema,
    gameManifestSchema,
    gameSaveFileSchema,
    gameStateFileSchema,
    gameTaskSchema,
    gameToolsFileSchema,
    gameViewsFileSchema,
    gameViewsOf,
} from './game.js';

/**
 * The game format's schema, independent of any server.
 *
 * The properties worth holding here are the ones the format makes promises
 * about: an unknown field survives, a namespace has to be usable as a key
 * prefix, a task may nest and a malformed one names its field.
 */

const MANIFEST = {
    format: 'catcup.game',
    formatVersion: 1,
    id: 'example-pack',
    name: 'Example Pack',
    version: '1.0.0',
    namespace: 'ex',
    state: 'state.json',
};

describe('gameManifestSchema', () => {
    it('fills the arrays and leaves the optional files absent', () => {
        const manifest = gameManifestSchema.parse(MANIFEST);
        expect(manifest.content).toEqual([]);
        expect(manifest.skins).toEqual([]);
        expect(manifest.tools).toBeUndefined();
        expect(manifest.version).toBe('1.0.0');
    });

    it('keeps a field a newer format adds, rather than stripping it', () => {
        // RFC 0007's compatibility promise: an older host reads a newer pack.
        const manifest = gameManifestSchema.parse({ ...MANIFEST, futureField: { nested: true } });
        expect(manifest.futureField).toEqual({ nested: true });
    });

    it('refuses a namespace that could not be a key prefix', () => {
        for (const namespace of ['Ex', '1ex', 'ex.pack', '', 'ex pack', 'a'.repeat(33)]) {
            expect(gameManifestSchema.safeParse({ ...MANIFEST, namespace }).success, namespace).toBe(false);
        }
        expect(GAME_NAMESPACE_PATTERN.test('ex-am_1')).toBe(true);
    });

    it('requires the state file and refuses another format', () => {
        const { state: _state, ...withoutState } = MANIFEST;
        expect(gameManifestSchema.safeParse(withoutState).success).toBe(false);
        expect(gameManifestSchema.safeParse({ ...MANIFEST, format: 'catcup.skin' }).success).toBe(false);
        expect(gameManifestSchema.safeParse({ ...MANIFEST, formatVersion: 2 }).success).toBe(false);
    });
});

describe('state declarations', () => {
    it('reads every declared type', () => {
        const file = gameStateFileSchema.parse({
            keys: {
                credits: { type: 'integer', default: 0, min: 0 },
                mood: { type: 'enum', values: ['calm', 'tense'], default: 'calm' },
                completed: { type: 'set', of: 'string', default: [] },
                flags: { type: 'record', of: 'boolean', default: {} },
                name: { type: 'string', default: 'Mira' },
                ready: { type: 'boolean', default: false },
                ratio: { type: 'number', default: 0.5 },
            },
        });
        expect(file.format).toBe('catcup.gameState');
        expect(Object.keys(file.keys)).toHaveLength(7);
    });

    it('refuses a type it does not implement', () => {
        const parsed = gameStateFileSchema.safeParse({ keys: { odd: { type: 'date' } } });
        expect(parsed.success).toBe(false);
    });
});

describe('gameTaskSchema', () => {
    it('nests a composite and defaults both effect lists', () => {
        const task = gameTaskSchema.parse({
            id: 'warmup',
            kind: 'composite',
            label: 'Warm up',
            children: [{ id: 'a', kind: 'instant', label: 'A' }],
        });
        expect(task.children?.[0]?.id).toBe('a');
        expect(task.children?.[0]?.onComplete).toEqual([]);
        expect(task.onComplete).toEqual([]);
    });

    it('names the field a malformed task gets wrong', () => {
        const parsed = gameTaskSchema.safeParse({ id: 'x', kind: 'teleport', label: 'X' });
        expect(parsed.success).toBe(false);
        if (!parsed.success) {
            expect(parsed.error.issues[0]?.path.join('.')).toBe('kind');
        }
    });

    it('nests a dismiss cost inside an effect', () => {
        const effect = gameEffectSchema.parse({
            kind: 'dismiss',
            cost: [{ kind: 'state', key: 'credits', op: 'add', by: -5 }],
        });
        expect(effect.cost?.[0]?.by).toBe(-5);
    });
});

describe('content and tools', () => {
    it('reads entities with their tasks and defaults', () => {
        const file = gameContentFileSchema.parse({
            entities: [{ id: 'c1', name: 'Course one', tasks: [{ id: 't1', kind: 'instant', label: 'Read it' }] }],
        });
        expect(file.entities[0]?.requires).toEqual([]);
        expect(file.entities[0]?.tags).toEqual([]);
        expect(file.entities[0]?.tasks[0]?.kind).toBe('instant');
    });

    it('reads a tool declaration whose effect is a state add', () => {
        const file = gameToolsFileSchema.parse({
            tools: {
                add_credits: {
                    description: 'Award or deduct credits.',
                    params: { amount: { type: 'integer', min: -1000, max: 1000 } },
                    required: ['amount'],
                    effect: { kind: 'state', key: 'credits', op: 'add', by: '$amount' },
                },
            },
        });
        expect(file.tools.add_credits?.effect.by).toBe('$amount');
        expect(file.tools.add_credits?.params.amount?.type).toBe('integer');
    });
});

describe('gameViewsOf', () => {
    it('falls back to an entity list over the first content file', () => {
        const fallback = gameViewsOf(null, ['content/classes.json']);
        expect(fallback.main).toBe('entities');
        expect(fallback.views.entities?.view).toBe('entity_list');
        expect(fallback.views.entities?.source).toBe('content/classes.json');
    });

    it('uses the declared main view, and the first one when main names nothing', () => {
        const parsed = gameViewsFileSchema.parse({
            mainView: 'missing',
            views: {
                first: { view: 'progress' },
                second: { view: 'meter', keys: ['ex.mood'] },
            },
        });
        const views = gameViewsOf(parsed, []);
        expect(views.main).toBe('first');
        expect(views.views.second?.view).toBe('meter');
    });

    it('treats an empty views file as no views at all', () => {
        expect(gameViewsOf(gameViewsFileSchema.parse({ views: {} }), []).main).toBe('entities');
    });
});

describe('gameSaveFileSchema', () => {
    it('defaults the automatic checkpoint limit', () => {
        const save = gameSaveFileSchema.parse({
            packId: 'example-pack',
            packVersion: '1.0.0',
            name: 'Example',
            created: '2026-11-29T00:00:00.000Z',
        });
        expect(save.autoSaveLimit).toBe(10);
        expect(save.format).toBe('catcup.gameSave');
    });
});
