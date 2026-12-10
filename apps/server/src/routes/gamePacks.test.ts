import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { GAME_TASK_KINDS } from '@catcup/shared';
import type { FastifyInstance } from 'fastify';
import { strToU8, zipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { gameStateInstruction } from '../game/actions.js';
import { createProfileDataDir, TEST_PROFILE_ID } from '../testHelpers/profile.js';
import { APP_VERSION } from '../version.js';

/**
 * Installing a game pack.
 *
 * These cases are about the route as the only thing between a file a person
 * brought and the disk: what it accepts, what it refuses by name, that a
 * refusal writes nothing, and that the sample ships in a state this build can
 * actually install — the last one because the sample is the first thing a new
 * install tries and a broken one would be a build fault nobody notices.
 */

let root: string;
let app: FastifyInstance;
let cookie: string;

const PACK = {
    format: 'catcup.game',
    formatVersion: 1,
    id: 'example-pack',
    name: 'Example Pack',
    version: '1.0.0',
    namespace: 'ex',
    state: 'state.json',
    tools: 'tools.json',
    views: 'views.json',
    content: ['content/classes.json'],
    media: 'media/index.json',
};

const STATE = {
    keys: {
        credits: { type: 'integer', default: 0, min: 0 },
        completed: { type: 'set', of: 'string', default: [] },
    },
};

const TOOLS = {
    tools: {
        add_credits: {
            params: { amount: { type: 'integer', min: -1000, max: 1000 } },
            required: ['amount'],
            effect: { kind: 'state', key: 'credits', op: 'add', by: '$amount' },
        },
    },
};

const CONTENT = {
    entities: [
        {
            id: 'c1',
            name: 'Course one',
            tasks: [
                {
                    id: 't1',
                    kind: 'instant',
                    label: 'Read it',
                    onComplete: [{ kind: 'state', key: 'credits', op: 'add', by: 1 }],
                },
            ],
        },
    ],
};

const VIEWS = {
    mainView: 'classes',
    views: {
        classes: { view: 'entity_list', source: 'content/classes.json', detail: 'detail' },
        detail: { view: 'entity_detail', media: 'image' },
        progress: { view: 'progress' },
    },
};

/** A 1×1 PNG, so a media declaration has a real file behind it. */
const PNG = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108020000009077' +
        '4c9d0000000c4944415408d763f8cfc0000003030100c9fe92ef0000000049454e44ae426082',
    'hex',
);

function archive(files: Record<string, string | Uint8Array>): Buffer {
    const zippable: Record<string, Uint8Array> = {};
    for (const [name, value] of Object.entries(files)) {
        zippable[name] = typeof value === 'string' ? strToU8(value) : value;
    }
    return Buffer.from(zipSync(zippable, { level: 6 }));
}

/** A well-formed pack, so each case can break exactly one thing. */
function pack(overrides: { manifest?: Record<string, unknown>; files?: Record<string, string | Uint8Array> } = {}) {
    return archive({
        'manifest.json': JSON.stringify({ ...PACK, ...overrides.manifest }),
        'state.json': JSON.stringify(STATE),
        'tools.json': JSON.stringify(TOOLS),
        'views.json': JSON.stringify(VIEWS),
        'content/classes.json': JSON.stringify(CONTENT),
        'media/index.json': JSON.stringify({ media: { icon: { type: 'image', path: 'media/icon.png' } } }),
        'media/icon.png': PNG,
        ...overrides.files,
    });
}

async function upload(body: Buffer, query = '') {
    const boundary = '----catcupgameboundary';
    const head = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="pack.catcup"\r\n` +
            'Content-Type: application/octet-stream\r\n\r\n',
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    return app.inject({
        method: 'POST',
        url: `/api/game-packs/import${query}`,
        payload: Buffer.concat([head, body, tail]),
        headers: { cookie, 'content-type': `multipart/form-data; boundary=${boundary}` },
    });
}

async function call(method: 'GET' | 'DELETE', url: string) {
    return app.inject({ method, url, headers: { cookie } });
}

/** Everything under the profile's `packs/`, to prove a refusal wrote nothing. */
async function packFolderNames(): Promise<string[]> {
    const { readdir } = await import('node:fs/promises');
    const directory = path.join(root, 'profiles', TEST_PROFILE_ID, 'packs');
    return (await readdir(directory).catch(() => [])).sort();
}

beforeAll(async () => {
    root = await createProfileDataDir('catcup-game-packs-');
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
});

afterAll(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
    vi.unstubAllEnvs();
});

describe('installing a game pack', () => {
    it('installs, lists and reads back what the pack declares', async () => {
        const response = await upload(pack());
        expect(response.statusCode).toBe(200);
        const body = response.json() as { pack: { id: string; entityCount: number; assetCount: number } };
        expect(body.pack.id).toBe('example-pack');
        expect(body.pack.entityCount).toBe(1);
        expect(body.pack.assetCount).toBe(1);

        const list = (await call('GET', '/api/game-packs')).json() as {
            packs: Array<{ id: string; namespace: string }>;
        };
        expect(list.packs.map((entry) => entry.id)).toEqual(['example-pack']);
        expect(list.packs[0]?.namespace).toBe('ex');

        const one = (await call('GET', '/api/game-packs/example-pack')).json() as {
            pack: {
                views: { main: string };
                tools: Record<string, unknown>;
                content: Array<{ path: string; body: { entities: Array<{ id: string }> } }>;
            };
        };
        expect(one.pack.views.main).toBe('classes');
        expect(Object.keys(one.pack.tools)).toEqual(['add_credits']);
        expect(one.pack.content[0]?.body.entities[0]?.id).toBe('c1');
    });

    it('serves a declared media file and refuses one it did not declare', async () => {
        const served = await call('GET', '/api/game-packs/example-pack/media/media/icon.png');
        expect(served.statusCode).toBe(200);
        expect(served.headers['content-type']).toBe('image/png');

        // A file that is in the archive but not in the media index is not a way in.
        const undeclared = await call('GET', '/api/game-packs/example-pack/media/manifest.json');
        expect(undeclared.statusCode).toBe(404);
        const escaping = await call('GET', '/api/game-packs/example-pack/media/..%2F..%2Fgame.json');
        expect(escaping.statusCode).toBe(404);
    });

    it('refuses a second install of the same id and names the version there', async () => {
        const response = await upload(pack({ manifest: { version: '2.0.0' } }));
        expect(response.statusCode).toBe(409);
        expect(response.body).toContain('1.0.0');
    });

    it('replaces an installed pack only when the request says so', async () => {
        const response = await upload(pack({ manifest: { version: '2.0.0' } }), '?replace=1');
        expect(response.statusCode).toBe(200);
        const list = (await call('GET', '/api/game-packs')).json() as { packs: Array<{ version: string }> };
        expect(list.packs[0]?.version).toBe('2.0.0');
    });

    it('removes a pack and says whether there was one', async () => {
        expect(((await call('DELETE', '/api/game-packs/example-pack')).json() as { removed: boolean }).removed).toBe(
            true,
        );
        expect(((await call('DELETE', '/api/game-packs/example-pack')).json() as { removed: boolean }).removed).toBe(
            false,
        );
        expect((await call('GET', '/api/game-packs')).json()).toEqual({ packs: [] });
    });
});

it('installs and preserves unknown fields, reporting their exact paths', async () => {
    const content = {
        entities: [
            {
                id: 'c1',
                name: 'Course',
                typo: true,
                tasks: [
                    {
                        id: 'parent',
                        label: 'Parent',
                        kind: 'composite',
                        typo: true,
                        children: [
                            {
                                id: 'child',
                                label: 'Child',
                                kind: 'instant',
                                requires: ['not-a-gate'],
                            },
                        ],
                    },
                ],
            },
        ],
    };
    const response = await upload(
        pack({
            manifest: { typo: true },
            files: {
                'content/classes.json': JSON.stringify(content),
                'views.json': JSON.stringify({ views: { 'list.main': { view: 'entity_list', typo: true } } }),
            },
        }),
    );
    expect(response.statusCode).toBe(200);
    expect(response.json().notes).toEqual([
        { file: 'manifest.json', path: 'typo' },
        { file: 'content/classes.json', path: 'entities[0].typo' },
        { file: 'content/classes.json', path: 'entities[0].tasks[0].typo' },
        { file: 'content/classes.json', path: 'entities[0].tasks[0].children[0].requires' },
        { file: 'views.json', path: 'views["list.main"].typo' },
    ]);
    const installed = await call('GET', '/api/game-packs/example-pack');
    expect(installed.json().pack.content[0].body.entities[0].tasks[0].children[0].requires).toEqual(['not-a-gate']);
    await call('DELETE', '/api/game-packs/example-pack');
});

describe('refusing a package, and writing nothing', () => {
    it('refuses a tool that names a state key nobody declared', async () => {
        const before = await packFolderNames();
        const response = await upload(
            archive({
                'manifest.json': JSON.stringify({
                    ...PACK,
                    content: [],
                    media: undefined,
                    tools: 'tools.json',
                }),
                'state.json': JSON.stringify(STATE),
                'tools.json': JSON.stringify({
                    tools: {
                        add: { params: {}, required: [], effect: { kind: 'state', key: 'gold', op: 'add', by: 1 } },
                    },
                }),
                'views.json': JSON.stringify({ views: { main: { view: 'progress' } } }),
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('gold');
        expect(response.body).toContain('not declared in state.json');
        // A refusal writes nothing: the folder list is the same as before it,
        // and no staging folder is left behind.
        expect(await packFolderNames()).toEqual(before);
    });

    it('refuses a tool that reaches into another pack’s namespace', async () => {
        const response = await upload(
            archive({
                'manifest.json': JSON.stringify({ ...PACK, content: [], media: undefined, views: 'views.json' }),
                'state.json': JSON.stringify(STATE),
                'tools.json': JSON.stringify({
                    tools: {
                        steal: {
                            params: {},
                            required: [],
                            effect: { kind: 'state', key: 'other.credits', op: 'add', by: 1 },
                        },
                    },
                }),
                'views.json': JSON.stringify({ views: { main: { view: 'progress' } } }),
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('namespace');
    });

    it('refuses an entity that requires a task the pack does not declare', async () => {
        const response = await upload(
            archive({
                'manifest.json': JSON.stringify({ ...PACK, tools: undefined, media: undefined, views: undefined }),
                'state.json': JSON.stringify(STATE),
                'content/classes.json': JSON.stringify({
                    entities: [{ id: 'c1', name: 'Course one', requires: ['nowhere'] }],
                }),
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('nowhere');
    });

    it('refuses a view that names a content file the manifest does not list', async () => {
        const response = await upload(
            archive({
                'manifest.json': JSON.stringify({ ...PACK, tools: undefined, media: undefined, content: [] }),
                'state.json': JSON.stringify(STATE),
                'views.json': JSON.stringify({ views: { main: { view: 'entity_list', source: 'content/x.json' } } }),
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('content/x.json');
    });

    it('refuses a pack whose media index names a file it does not carry', async () => {
        const response = await upload(
            archive({
                'manifest.json': JSON.stringify({ ...PACK, content: [], tools: undefined, views: undefined }),
                'state.json': JSON.stringify(STATE),
                'media/index.json': JSON.stringify({ media: { icon: { type: 'image', path: 'media/none.png' } } }),
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('media/none.png');
    });

    it('refuses a pack that needs a newer host, naming both versions', async () => {
        const response = await upload(pack({ manifest: { engine: { min: '99.0.0' } } }));
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('99.0.0');
        // The host's own version, read rather than typed: a release bump must
        // not make this test claim the build is older than it is.
        expect(response.body).toContain(APP_VERSION);
    });

    it('refuses an entity whose media is a path instead of a declared id', async () => {
        // The mistake an author makes when they copy `media/index.json`'s
        // `path` rather than its key. Before this check it installed and then
        // asked the media route for a file that answers 404 for ever.
        const response = await upload(
            pack({
                files: {
                    'content/classes.json': JSON.stringify({
                        entities: [
                            {
                                id: 'c1',
                                name: 'Course one',
                                media: 'media/icon.png',
                                tasks: [{ id: 't1', kind: 'instant', label: 'Read it' }],
                            },
                        ],
                    }),
                },
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('entities[0].media');
        expect(response.body).toContain('media/icon.png');
    });

    it('refuses an entity that names media the pack does not declare', async () => {
        const response = await upload(
            pack({
                files: {
                    'content/classes.json': JSON.stringify({
                        entities: [{ id: 'c1', name: 'Course one', media: 'portrait', tasks: [] }],
                    }),
                },
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('portrait');
    });

    it('refuses a view whose media list names an id the index does not carry', async () => {
        const response = await upload(
            pack({
                files: {
                    'views.json': JSON.stringify({
                        mainView: 'classes',
                        views: {
                            classes: { view: 'gallery', media: ['icon', 'ghost'] },
                        },
                    }),
                },
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('ghost');
    });

    it('refuses a directive that shows a media id the index does not carry', async () => {
        const response = await upload(
            pack({
                files: {
                    'tools.json': JSON.stringify({
                        tools: {
                            show: {
                                params: {},
                                effect: { kind: 'directive', directive: 'picture', asset: 'poster' },
                            },
                        },
                    }),
                },
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('poster');
    });

    it('says a skin belongs in Appearance rather than here', async () => {
        const response = await upload(
            archive({
                'manifest.json': JSON.stringify({
                    format: 'catcup.skin',
                    formatVersion: 1,
                    id: 'grimoire',
                    name: 'Grimoire',
                }),
            }),
        );
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('Appearance');
    });
});

describe('the sample pack', () => {
    it('installs from the build’s own assets, through the same reader', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/api/game-packs/sample',
            headers: { cookie },
        });
        expect(response.statusCode).toBe(201);
        const body = response.json() as { pack: { id: string; entityCount: number }; created: boolean };
        expect(body.created).toBe(true);
        expect(body.pack.id).toBe('sample-tavern-lessons');
        expect(body.pack.entityCount).toBeGreaterThan(1);

        const one = (await call('GET', '/api/game-packs/sample-tavern-lessons')).json() as {
            pack: { views: { main: string }; assetCount: number };
        };
        expect(one.pack.views.main).toBe('subjects');
        expect(one.pack.assetCount).toBe(2);
    });

    it('answers with what is already there the second time', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/api/game-packs/sample',
            headers: { cookie },
        });
        expect(response.statusCode).toBe(200);
        expect((response.json() as { created: boolean }).created).toBe(false);
    });
});

describe('state-based unlocks', () => {
    it.each([
        [{ key: 'missing', op: '==', value: 0 }, 'key'],
        [{ key: 'credits', op: '>', value: 0 }, 'op'],
        [{ key: 'credits', op: 'has', value: 'badge' }, 'op'],
        [{ key: 'credits', op: '>=', value: '100' }, 'value'],
        [{ key: 'credits', op: '==', value: {} }, 'value'],
    ])('rejects an invalid nested condition with its file and field: %j', async (condition, field) => {
        const content = {
            entities: [
                {
                    id: 'exam',
                    name: 'Exam',
                    tasks: [
                        {
                            id: 'parent',
                            kind: 'composite',
                            label: 'Parent',
                            children: [
                                {
                                    id: 'child',
                                    kind: 'instant',
                                    label: 'Child',
                                    when: [condition],
                                },
                            ],
                        },
                    ],
                },
            ],
        };
        const before = await packFolderNames();
        const response = await upload(
            pack({
                manifest: { id: 'invalid-when' },
                files: {
                    'content/classes.json': JSON.stringify(content),
                },
            }),
        );
        expect(response.statusCode, response.body).toBe(400);
        expect(response.body).toContain('content/classes.json');
        const path = response.json().error.replaceAll('[0]', '.0');
        expect(path).toContain(`entities.0.tasks.0.children.0.when.0.${field}`);
        expect(await packFolderNames()).toEqual(before);
    });

    it('keeps completion and the model task list in sync as prerequisites and state change', async () => {
        const packId = 'when-gates';
        const gate = (key: string, op: string, value: string | number) => ({ key, op, value });
        const task = (id: string, label: string) => ({ id, label, kind: 'instant' });
        const content = {
            entities: [
                { id: 'start', name: 'Start', tasks: [task('intro', 'Read the introduction')] },
                {
                    id: 'exam',
                    name: 'Exam',
                    requires: ['intro'],
                    when: [gate('credits', '>=', 100)],
                    tasks: [
                        {
                            id: 'parent',
                            kind: 'composite',
                            label: 'Take the exam',
                            when: [gate('owned', 'has', 'pass')],
                            children: [
                                {
                                    ...task('final', 'Answer the final question'),
                                    when: [gate('standing', '==', 'ready')],
                                },
                            ],
                        },
                    ],
                },
            ],
        };
        const installed = await upload(
            pack({
                manifest: { id: packId },
                files: {
                    'state.json': JSON.stringify({
                        keys: {
                            ...STATE.keys,
                            owned: { type: 'set' },
                            standing: { type: 'enum', values: ['waiting', 'ready'] },
                        },
                    }),
                    'content/classes.json': JSON.stringify(content),
                },
            }),
        );
        expect(installed.statusCode, installed.body).toBe(200);
        expect(installed.json().notes).toEqual([]);
        const post = (url: string, payload?: Record<string, unknown>) =>
            app.inject({ method: 'POST', url, headers: { cookie }, payload });
        const created = await post('/api/games', { packId });
        expect(created.statusCode, created.body).toBe(201);
        const url = `/api/games/${created.json().save.id}`;
        const complete = (id: string) => post(`${url}/tasks/${id}/complete`);
        const set = async (effect: Record<string, unknown>) => {
            const response = await post(`${url}/state`, { effects: [effect] });
            expect(response.statusCode, response.body).toBe(200);
        };
        const prompt = async () => {
            const bundle = (await call('GET', url)).json();
            return gameStateInstruction({
                state: bundle.state,
                declarations: bundle.declarations,
                entities: bundle.entities,
                namespace: 'ex',
            });
        };
        const refuse = async (reason: string) => {
            const before = (await call('GET', `${url}/saves`)).json();
            expect(await prompt()).not.toContain('Answer the final question');
            const response = await complete('final');
            expect(response.statusCode, response.body).toBe(400);
            expect(response.body).toContain(reason);
            expect((await call('GET', `${url}/saves`)).json()).toEqual(before);
        };
        await refuse('credits >= 100');
        const dismissed = await post(`${url}/tasks/final/dismiss`);
        expect(dismissed.statusCode, dismissed.body).toBe(400);
        expect(dismissed.body).toContain('credits >= 100');
        await set({ kind: 'state', key: 'credits', op: 'set', value: 100 });
        await refuse('owned has');
        await set({ kind: 'list', key: 'owned', op: 'append', value: 'pass' });
        await refuse('standing ==');
        await set({ kind: 'state', key: 'standing', op: 'set', value: 'ready' });
        await refuse('still locked');
        expect((await complete('intro')).statusCode).toBe(200);
        expect(await prompt()).toContain('Answer the final question');
        await set({ kind: 'state', key: 'credits', op: 'set', value: 99 });
        await refuse('credits >= 100');
        await set({ kind: 'state', key: 'credits', op: 'set', value: 100 });
        const done = await complete('final');
        expect(done.statusCode, done.body).toBe(200);
        expect(done.json().state['ex.completed']).toEqual(['intro', 'final', 'parent']);
        expect(await prompt()).not.toContain('Answer the final question');
    });
});

describe('playing an imported pack', () => {
    it('completes every declared task kind through the save API', async () => {
        const packId = 'all-task-kinds';
        const completedKey = 'coverage.completed';
        const contentPath = 'content/tasks.json';
        const child = { id: 'read', kind: 'instant', label: 'Read a note' };
        const parent = { id: 'practice', kind: 'composite', label: 'Finish a practice', children: [child] };
        const timedTasks = [
            { id: 'wait', kind: 'duration', label: 'Wait a moment', seconds: 10 },
            { id: 'timer', kind: 'timed', label: 'Run a timer', seconds: 15 },
        ];
        const otherTasks = [
            { id: 'repeat', kind: 'counter', label: 'Repeat a step', count: 2 },
            { id: 'steps', kind: 'sequence', label: 'Follow the steps', steps: ['First', 'Second'] },
            { id: 'beat', kind: 'rhythm', label: 'Follow the beat', bpm: 60, beats: 4 },
        ];
        const tasks = [...timedTasks, ...otherTasks, parent];
        const allTasks = [...tasks, child];
        expect(allTasks.map(({ kind }) => kind).sort()).toEqual([...GAME_TASK_KINDS].sort());

        const installed = await upload(
            archive({
                'manifest.json': JSON.stringify({
                    format: 'catcup.game',
                    formatVersion: 1,
                    id: packId,
                    name: 'Task Kind Coverage',
                    version: '1.0.0',
                    namespace: 'coverage',
                    state: 'state.json',
                    views: 'views.json',
                    content: [contentPath],
                }),
                'state.json': JSON.stringify({ keys: { completed: { type: 'set', of: 'string', default: [] } } }),
                'views.json': JSON.stringify({ mainView: 'runner', views: { runner: { view: 'task_runner' } } }),
                [contentPath]: JSON.stringify({ entities: [{ id: 'exercises', name: 'Exercises', tasks }] }),
            }),
        );
        expect(installed.statusCode, installed.body).toBe(200);
        expect(installed.json()).toMatchObject({ pack: { id: packId }, notes: [] });

        const created = await app.inject({
            method: 'POST',
            url: '/api/games',
            headers: { cookie },
            payload: { packId },
        });
        expect(created.statusCode, created.body).toBe(201);
        const saveUrl = `/api/games/${encodeURIComponent(created.json().save.id)}`;
        const complete = (id: string, elapsedSeconds?: number) =>
            app.inject({
                method: 'POST',
                url: `${saveUrl}/tasks/${encodeURIComponent(id)}/complete`,
                headers: { cookie },
                payload: elapsedSeconds === undefined ? undefined : { elapsedSeconds },
            });
        const readSave = async () => {
            const response = await call('GET', saveUrl);
            expect(response.statusCode, response.body).toBe(200);
            return response.json();
        };

        const initial = await readSave();
        expect(initial.state[completedKey]).toEqual([]);
        expect(initial.entities).toMatchObject([{ id: 'exercises', tasks }]);
        const direct = await complete(parent.id);
        expect(direct.statusCode, direct.body).toBe(400);

        for (const task of timedTasks) {
            const early = await complete(task.id, 1);
            expect(early.statusCode, `${task.kind}: ${early.body}`).toBe(400);
            expect(early.body).toContain(`${task.seconds} seconds`);
            const done = await complete(task.id, task.seconds);
            expect(done.statusCode, `${task.kind}: ${done.body}`).toBe(200);
        }
        for (const task of otherTasks) {
            const done = await complete(task.id);
            expect(done.statusCode, `${task.kind}: ${done.body}`).toBe(200);
        }

        const beforeChild = [...timedTasks, ...otherTasks].map(({ id }) => id).sort();
        expect([...(await readSave()).state[completedKey]].sort()).toEqual(beforeChild);
        const last = await complete(child.id);
        expect(last.statusCode, `${child.kind}: ${last.body}`).toBe(200);
        const expectedIds = allTasks.map(({ id }) => id).sort();
        expect(last.json().checkpoint.kind).toBe('auto');
        expect([...last.json().checkpoint.state[completedKey]].sort()).toEqual(expectedIds);
        expect([...(await readSave()).state[completedKey]].sort()).toEqual(expectedIds);
    });
});

/** A folder that looks installed but has no record is not an installed pack. */
describe('a pack folder this build cannot read', () => {
    it('is skipped by the list rather than failing it', async () => {
        const directory = path.join(root, 'profiles', TEST_PROFILE_ID, 'packs', 'hand-made');
        await mkdir(directory, { recursive: true });
        await writeFile(path.join(directory, 'manifest.json'), '{}');

        const list = (await call('GET', '/api/game-packs')).json() as { packs: Array<{ id: string }> };
        expect(list.packs.map((entry) => entry.id)).not.toContain('hand-made');
    });
});
