import { rm } from 'node:fs/promises';

import type { FastifyInstance } from 'fastify';
import { strToU8, zipSync } from 'fflate';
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

describe('composite completion', () => {
    it('serializes sibling completions and checkpoints the parent reward with the last child', async () => {
        const files = {
            'manifest.json': {
                format: 'catcup.game',
                formatVersion: 1,
                id: 'composite-test',
                name: 'Composite Test',
                version: '1.0.0',
                namespace: 'ct',
                state: 'state.json',
                views: 'views.json',
                content: ['content/test.json'],
            },
            'state.json': {
                keys: {
                    completed: { type: 'set', of: 'string', default: [] },
                    credits: { type: 'integer', default: 0 },
                },
            },
            'views.json': { mainView: 'runner', views: { runner: { view: 'task_runner' } } },
            'content/test.json': {
                entities: [
                    {
                        id: 'first',
                        name: 'First',
                        tasks: [
                            {
                                id: 'parent',
                                label: 'Parent',
                                kind: 'composite',
                                children: ['left', 'right'].map((id) => ({ id, label: id, kind: 'instant' })),
                                onComplete: [{ kind: 'state', key: 'credits', op: 'add', by: 5 }],
                            },
                        ],
                    },
                    {
                        id: 'next',
                        name: 'Next',
                        requires: ['parent'],
                        tasks: [{ id: 'next-task', label: 'Next task', kind: 'instant' }],
                    },
                ],
            },
        };
        const { previewPack, installPack } = await import('../storage/gamePacks.js');
        const pack = await previewPack(
            Buffer.from(
                zipSync(
                    Object.fromEntries(
                        Object.entries(files).map(([name, value]) => [name, strToU8(JSON.stringify(value))]),
                    ),
                ),
            ),
        );
        expect(pack.problems).toEqual([]);
        await installPack(pack.pack);
        const created = await call('POST', '/api/games', { packId: 'composite-test', name: 'Composite' });
        expect(created.statusCode).toBe(201);
        const saveUrl = `/api/games/${encodeURIComponent(created.json().save.id)}`;
        const complete = (id: string) => call('POST', `${saveUrl}/tasks/${id}/complete`);
        expect((await complete('parent')).statusCode).toBe(400);
        expect((await complete('next-task')).statusCode).toBe(400);
        const siblings = await Promise.all([complete('left'), complete('right')]);
        expect(siblings.map(({ statusCode }) => statusCode)).toEqual([200, 200]);
        const { checkpoints } = (await call('GET', `${saveUrl}/saves`)).json();
        expect(checkpoints).toHaveLength(2);
        expect(checkpoints[0].state['ct.completed']).toHaveLength(1);
        expect(checkpoints[0].state['ct.credits']).toBe(0);
        expect(checkpoints[1].state['ct.completed']).toEqual([
            ...new Set([
                ...checkpoints[0].state['ct.completed'],
                checkpoints[0].state['ct.completed'][0] === 'left' ? 'right' : 'left',
                'parent',
            ]),
        ]);
        expect(checkpoints[1].state['ct.credits']).toBe(5);
        expect((await complete('left')).statusCode).toBe(400);
        expect((await complete('next-task')).statusCode).toBe(200);
    });
});

describe('running a task', () => {
    let saveId: string;

    beforeAll(async () => {
        const created = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Tasks' });
        saveId = (created.json() as { save: { id: string } }).save.id;
    });

    const url = (taskId: string, action: 'complete' | 'dismiss' = 'complete') =>
        `/api/games/${encodeURIComponent(saveId)}/tasks/${encodeURIComponent(taskId)}/${action}`;

    it('completes an instant task and records it', async () => {
        const response = await call('POST', url('posture-read'));
        expect(response.statusCode).toBe(200);
        const body = response.json() as { state: Record<string, unknown>; checkpoint: { kind: string } };
        expect(body.state['tl.completed']).toEqual(['posture-read']);
        expect(body.state['tl.notes']).toEqual(['posture']);
        // A completion checkpoints itself, so the run has something to return to.
        expect(body.checkpoint.kind).toBe('auto');

        const listed = (await call('GET', `/api/games/${encodeURIComponent(saveId)}/saves`)).json() as {
            checkpoints: Array<{ reason?: string; label?: string; state: Record<string, unknown> }>;
        };
        const checkpoint = listed.checkpoints.at(-1);
        expect(checkpoint?.reason).toBe('task-completed');
        expect(checkpoint?.label).toBe('Read the posture note');
        expect(checkpoint?.state['tl.completed']).toEqual(['posture-read']);
    });

    it('refuses a task twice, and says it is already done', async () => {
        const response = await call('POST', url('posture-read'));
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('already done');
    });

    it('refuses a duration task that has not run long enough', async () => {
        const response = await call('POST', url('posture-still-30'), { elapsedSeconds: 5 });
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('30 seconds');

        const done = await call('POST', url('posture-still-30'), { elapsedSeconds: 30 });
        expect(done.statusCode).toBe(200);
        const body = done.json() as { state: Record<string, unknown> };
        expect(body.state['tl.credits']).toBe(3);
        expect(body.state['tl.streak']).toBe(1);
    });

    it('refuses a task in a subject that is still locked', async () => {
        // Patience requires posture-still-30, which the case above completed —
        // so a fresh save is what makes this a lock rather than a pass.
        const fresh = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Locked' });
        const freshId = (fresh.json() as { save: { id: string } }).save.id;
        const response = await call('POST', `/api/games/${encodeURIComponent(freshId)}/tasks/patience-minute/complete`);
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('Patience');
    });

    it('dismisses a task, applying its cost and recording nothing as done', async () => {
        const fresh = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Dismissal' });
        const freshId = (fresh.json() as { save: { id: string } }).save.id;
        // Posture's dismissal sets the streak to zero; give it one first.
        await call('POST', `/api/games/${encodeURIComponent(freshId)}/state`, {
            effects: [{ kind: 'state', key: 'streak', op: 'set', value: 4 }],
        });

        const response = await call('POST', `/api/games/${encodeURIComponent(freshId)}/tasks/posture-still-30/dismiss`);
        expect(response.statusCode).toBe(200);
        const body = response.json() as { state: Record<string, unknown> };
        expect(body.state['tl.streak']).toBe(0);
        expect(body.state['tl.completed']).toEqual([]);
    });

    it('refuses a task the pack does not have', async () => {
        const response = await call('POST', url('nowhere'));
        expect(response.statusCode).toBe(404);
    });
});

describe('text rendered against the save', () => {
    /**
     * The one place a pack's text reaches a stored file: a checkpoint's label.
     * It must be the sentence a screen draws, not the template, or a rollback
     * list would show `$credits` for the life of the run.
     */
    it('stores a checkpoint label with its $name placeholders filled', async () => {
        const files = {
            'manifest.json': {
                format: 'catcup.game',
                formatVersion: 1,
                id: 'text-test',
                name: 'Text Test',
                version: '1.0.0',
                namespace: 'tx',
                state: 'state.json',
                views: 'views.json',
                content: ['content/test.json'],
            },
            'state.json': {
                keys: {
                    credits: { type: 'integer', default: 12 },
                    completed: { type: 'set', of: 'string', default: [] },
                },
            },
            'views.json': { mainView: 'runner', views: { runner: { view: 'task_runner' } } },
            'content/test.json': {
                entities: [
                    {
                        id: 'drill',
                        name: 'Drill for $credits credits',
                        tasks: [
                            {
                                // `$credits` is state; `$duration` and an undeclared
                                // name are beside it so both halves are covered.
                                id: 'hold',
                                label: 'Hold $duration s ($credits credits, $nonsense)',
                                kind: 'duration',
                                seconds: 5,
                                onComplete: [],
                            },
                        ],
                    },
                ],
            },
        };
        const { previewPack, installPack } = await import('../storage/gamePacks.js');
        const pack = await previewPack(
            Buffer.from(
                zipSync(
                    Object.fromEntries(
                        Object.entries(files).map(([name, value]) => [name, strToU8(JSON.stringify(value))]),
                    ),
                ),
            ),
        );
        expect(pack.problems).toEqual([]);
        await installPack(pack.pack);
        const created = await call('POST', '/api/games', { packId: 'text-test', name: 'Text' });
        const saveUrl = `/api/games/${encodeURIComponent(created.json().save.id)}`;

        const done = await call('POST', `${saveUrl}/tasks/hold/complete`, { elapsedSeconds: 5 });
        expect(done.statusCode).toBe(200);
        const body = done.json() as { checkpoint: { label?: string } };
        expect(body.checkpoint.label).toBe('Hold 5 s (12 credits, $nonsense)');

        const listed = (await call('GET', `${saveUrl}/saves`)).json() as {
            checkpoints: Array<{ reason?: string; label?: string }>;
        };
        expect(listed.checkpoints.at(-1)?.label).toBe('Hold 5 s (12 credits, $nonsense)');
    });
});
