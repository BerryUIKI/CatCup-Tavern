import { rm } from 'node:fs/promises';

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createProfileDataDir, fixturePath, TEST_PROFILE_ID } from '../testHelpers/profile.js';

/**
 * A save, end to end through the API.
 *
 * The properties these hold are the ones RFC 0005 promises: a save survives a
 * restart, several live side by side, the ring evicts automatic checkpoints
 * and never a manual one, and a state write goes through the pack's own
 * declarations rather than around them.
 */

let root: string;
let app: FastifyInstance;
let cookie: string;

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: Record<string, unknown>) {
    return app.inject({ method, url, payload, headers: { cookie } });
}

beforeAll(async () => {
    root = await createProfileDataDir('catcup-games-');
    vi.stubEnv('CATCUP_DATA_DIR', root);
    vi.stubEnv('CATCUP_LOG_LEVEL', 'silent');
    vi.resetModules();
    const { buildApp } = await import('../app.js');
    app = await buildApp();

    const setup = await app.inject({
        method: 'POST',
        url: '/api/auth/setup',
        payload: { password: 'a long enough password' },
        remoteAddress: '127.0.0.1',
    });
    expect(setup.statusCode).toBe(200);
    cookie = String(setup.headers['set-cookie'] ?? '').split(';')[0] ?? '';

    const sample = await call('POST', '/api/game-packs/sample');
    expect(sample.statusCode).toBe(201);
});

afterAll(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
    vi.unstubAllEnvs();
});

describe('starting a save', () => {
    it('creates one from the sample pack, with the declared defaults', async () => {
        const response = await call('POST', '/api/games', { packId: 'sample-tavern-lessons' });
        expect(response.statusCode).toBe(201);
        const save = (response.json() as { save: { id: string; name: string; pack: { id: string } } }).save;
        expect(save.name).toBe('Tavern Lessons');
        expect(save.pack.id).toBe('sample-tavern-lessons');

        const one = (await call('GET', `/api/games/${encodeURIComponent(save.id)}`)).json() as {
            state: Record<string, unknown>;
            entities: Array<{ id: string }>;
            views: { main: string };
            problems: string[];
        };
        expect(one.state['tl.credits']).toBe(0);
        expect(one.state['tl.mood']).toBe('quiet');
        expect(one.state['tl.completed']).toEqual([]);
        expect(one.entities.map((entity) => entity.id)).toEqual(['posture', 'patience']);
        expect(one.views.main).toBe('subjects');
        expect(one.problems).toEqual([]);
    });

    it('gives a second save of the same pack a free name rather than overwriting', async () => {
        const second = await call('POST', '/api/games', { packId: 'sample-tavern-lessons' });
        expect(second.statusCode).toBe(201);
        expect((second.json() as { save: { name: string } }).save.name).toBe('Tavern Lessons (2)');

        const list = (await call('GET', '/api/games')).json() as { saves: Array<{ id: string }> };
        expect(list.saves).toHaveLength(2);
    });

    it('refuses a pack that is not installed', async () => {
        const response = await call('POST', '/api/games', { packId: 'nowhere' });
        expect(response.statusCode).toBe(404);
    });
});

describe('writing state', () => {
    it('applies the pack’s effects and reports the diff', async () => {
        const id = encodeURIComponent('Tavern Lessons');
        const response = await call('POST', `/api/games/${id}/state`, {
            effects: [
                { kind: 'state', key: 'credits', op: 'add', by: 5 },
                { kind: 'list', key: 'completed', op: 'append', value: 'posture-read' },
            ],
        });
        expect(response.statusCode).toBe(200);
        const body = response.json() as {
            state: Record<string, unknown>;
            changes: Array<{ key: string; before: unknown; after: unknown }>;
        };
        expect(body.state['tl.credits']).toBe(5);
        expect(body.state['tl.completed']).toEqual(['posture-read']);
        expect(body.changes).toEqual(
            expect.arrayContaining([
                { key: 'tl.credits', before: 0, after: 5 },
                { key: 'tl.completed', before: [], after: ['posture-read'] },
            ]),
        );

        // The write reached the file, not just the response.
        const fresh = (await call('GET', `/api/games/${id}`)).json() as { state: Record<string, unknown> };
        expect(fresh.state['tl.credits']).toBe(5);
    });

    it('refuses an effect the pack’s declarations do not allow, and changes nothing', async () => {
        const id = encodeURIComponent('Tavern Lessons');
        const response = await call('POST', `/api/games/${id}/state`, {
            effects: [{ kind: 'state', key: 'credits', op: 'set', value: 'lots' }],
        });
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('integer');

        const fresh = (await call('GET', `/api/games/${id}`)).json() as { state: Record<string, unknown> };
        expect(fresh.state['tl.credits']).toBe(5);
    });

    it('refuses an effect touching another pack’s namespace', async () => {
        const id = encodeURIComponent('Tavern Lessons');
        const response = await call('POST', `/api/games/${id}/state`, {
            effects: [{ kind: 'state', key: 'other.credits', op: 'add', by: 1 }],
        });
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('namespace');
    });
});

describe('checkpoints', () => {
    it('takes a manual one and lists it', async () => {
        const id = encodeURIComponent('Tavern Lessons');
        const response = await call('POST', `/api/games/${id}/saves`, { label: 'Before the minute' });
        expect(response.statusCode).toBe(201);
        const checkpoint = (response.json() as { checkpoint: { id: string; kind: string; state: unknown } }).checkpoint;
        expect(checkpoint.kind).toBe('manual');
        expect(checkpoint.state).toEqual(expect.objectContaining({ 'tl.credits': 5 }));

        const list = (await call('GET', `/api/games/${id}/saves`)).json() as {
            checkpoints: Array<{ label?: string }>;
        };
        expect(list.checkpoints.map((entry) => entry.label)).toContain('Before the minute');
    });

    it('keeps manual checkpoints and evicts the oldest automatic ones', async () => {
        const created = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Ring test' });
        const id = encodeURIComponent((created.json() as { save: { id: string } }).save.id);

        // A ring of three, then five automatic checkpoints and one manual at
        // the start: the manual one has to survive all five.
        const limited = await call('PATCH', `/api/games/${id}`, { autoSaveLimit: 3 });
        expect(limited.statusCode).toBe(200);

        const { writeCheckpoint, readSaveState } = await import('../storage/gameSaves.js');
        const saveId = decodeURIComponent(id);
        await call('POST', `/api/games/${id}/saves`, { label: 'Keep me' });
        const current = await readSaveState(saveId);
        expect(current).not.toBeNull();
        for (let index = 0; index < 5; index += 1) {
            await writeCheckpoint(saveId, current!.state, { kind: 'auto', reason: 'state-changed' });
        }

        const list = (await call('GET', `/api/games/${id}/saves`)).json() as {
            checkpoints: Array<{ kind: string; label?: string }>;
        };
        expect(list.checkpoints.filter((entry) => entry.kind === 'auto')).toHaveLength(3);
        expect(list.checkpoints.filter((entry) => entry.kind === 'manual')).toHaveLength(1);
        expect(list.checkpoints.some((entry) => entry.label === 'Keep me')).toBe(true);
    });

    it('removes a checkpoint and says whether there was one', async () => {
        const id = encodeURIComponent('Ring test');
        const list = (await call('GET', `/api/games/${id}/saves`)).json() as {
            checkpoints: Array<{ id: string }>;
        };
        const first = list.checkpoints[0]!;
        expect((await call('DELETE', `/api/games/${id}/saves/${first.id}`)).json()).toEqual({ removed: true });
        expect((await call('DELETE', `/api/games/${id}/saves/${first.id}`)).json()).toEqual({ removed: false });
    });
});

describe('a save survives a restart', () => {
    it('reads back the state from disk in a new app instance', async () => {
        const id = 'Tavern Lessons';
        await call('POST', `/api/games/${encodeURIComponent(id)}/state`, {
            effects: [{ kind: 'state', key: 'mood', op: 'set', value: 'warm' }],
        });

        vi.resetModules();
        const { buildApp } = await import('../app.js');
        const restarted = await buildApp();
        try {
            const response = await restarted.inject({
                method: 'GET',
                url: `/api/games/${encodeURIComponent(id)}`,
                headers: { cookie },
            });
            const body = response.json() as { state: Record<string, unknown> };
            expect(body.state['tl.mood']).toBe('warm');
            expect(body.state['tl.credits']).toBe(5);
        } finally {
            await restarted.close();
        }
    });

    it('is on disk where the format says it is', async () => {
        const statePath = fixturePath(root, 'games', 'Tavern Lessons', 'state.json');
        const { readFile } = await import('node:fs/promises');
        const stored = JSON.parse(await readFile(statePath, 'utf8')) as Record<string, unknown>;
        expect(stored['tl.mood']).toBe('warm');
        expect(TEST_PROFILE_ID).toBe('default');
    });
});

describe('deleting a save', () => {
    it('removes it and leaves the pack installed', async () => {
        const id = encodeURIComponent('Ring test');
        expect((await call('DELETE', `/api/games/${id}`)).json()).toEqual({ removed: true });
        expect((await call('DELETE', `/api/games/${id}`)).json()).toEqual({ removed: false });

        const packs = (await call('GET', '/api/game-packs')).json() as { packs: Array<{ id: string }> };
        expect(packs.packs.map((pack) => pack.id)).toContain('sample-tavern-lessons');
    });
});
