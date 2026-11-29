import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createProfileDataDir, fixturePath } from '../testHelpers/profile.js';

/**
 * Binding a conversation to a run, from a single chat and from a group.
 *
 * The binding is one key in the chat header, so what these hold is mostly the
 * edges: a save that does not exist, a save whose pack is gone, unbinding
 * leaving the chat as it was, and — the one that matters — that a group chat
 * changes state exactly as a single chat does.
 */

let root: string;
let app: FastifyInstance;
let stub: Server;
let cookie: string;
let baseUrl: string;
let replyText = '';

async function call(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    url: string,
    payload?: Record<string, unknown>,
) {
    return app.inject({ method, url, payload, headers: { cookie } });
}

async function generate(url: string, body: Record<string, unknown>): Promise<string> {
    const response = await fetch(`${baseUrl}${url}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify(body),
    });
    expect(response.status).toBe(200);
    return response.text();
}

beforeAll(async () => {
    root = await createProfileDataDir('catcup-game-binding-');
    await mkdir(fixturePath(root, 'characters'), { recursive: true });
    for (const name of ['Aria', 'Bram']) {
        await writeFile(
            fixturePath(root, 'characters', `${name}.json`),
            JSON.stringify({
                spec: 'chara_card_v2',
                spec_version: '2.0',
                data: { name, first_mes: `Hello from ${name}.` },
            }),
        );
    }

    stub = createServer((request, response) => {
        request.on('data', () => undefined);
        request.on('end', () => {
            if (request.method === 'POST' && request.url?.endsWith('/chat/completions')) {
                response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
                response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: replyText } }] })}\n\n`);
                response.write('data: [DONE]\n\n');
                response.end();
                return;
            }
            if (request.method === 'GET' && request.url?.endsWith('/models')) {
                response.writeHead(200, { 'content-type': 'application/json' });
                response.end(JSON.stringify({ data: [{ id: 'stub-model' }] }));
                return;
            }
            response.writeHead(404);
            response.end();
        });
    });
    await new Promise<void>((done) => {
        stub.listen(0, '127.0.0.1', done);
    });
    const address = stub.address() as AddressInfo;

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

    baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });

    const provider = await call('POST', '/api/providers', {
        name: 'Stub',
        kind: 'openai',
        baseUrl: `http://127.0.0.1:${address.port}/v1`,
        models: ['stub-model'],
        defaultModel: 'stub-model',
        apiKey: 'stub-key',
    });
    const providerId = (provider.json() as { provider: { id: string } }).provider.id;
    await call('PATCH', '/api/settings', { activeProviderId: providerId });
    expect((await call('POST', '/api/game-packs/sample')).statusCode).toBe(201);
});

afterAll(async () => {
    await app.close();
    await new Promise<void>((done) => {
        stub.close(() => done());
    });
    await rm(root, { recursive: true, force: true });
    vi.unstubAllEnvs();
});

describe('binding a single chat', () => {
    let saveId: string;
    let chatId: string;

    beforeAll(async () => {
        const save = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Single' });
        saveId = (save.json() as { save: { id: string } }).save.id;
        const created = await call('POST', '/api/characters/Aria/chats', {});
        chatId = (created.json() as { chat: { chatId: string } }).chat.chatId;
    });

    it('starts unbound and binds to a save', async () => {
        const url = `/api/chats/Aria/${encodeURIComponent(chatId)}/game`;
        expect((await call('GET', url)).json()).toEqual({ game: null });

        expect((await call('PUT', url, { gameId: saveId })).statusCode).toBe(200);
        expect((await call('GET', url)).json()).toEqual({ game: { gameId: saveId } });
    });

    it('refuses a save that does not exist', async () => {
        const response = await call('PUT', `/api/chats/Aria/${encodeURIComponent(chatId)}/game`, {
            gameId: 'nowhere',
        });
        expect(response.statusCode).toBe(404);
    });

    it('refuses a save whose pack is gone, rather than binding a chat that cannot act', async () => {
        const other = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Orphan' });
        const orphan = (other.json() as { save: { id: string } }).save.id;
        expect((await call('DELETE', '/api/game-packs/sample-tavern-lessons')).statusCode).toBe(200);

        const response = await call('PUT', `/api/chats/Aria/${encodeURIComponent(chatId)}/game`, { gameId: orphan });
        expect(response.statusCode).toBe(400);
        expect(response.body).toContain('not installed');

        // Put the pack back for the cases after this one. Removing it also
        // removed the save's pack, so the reinstall is a fresh install (201).
        expect((await call('POST', '/api/game-packs/sample')).statusCode).toBe(201);
    });

    it('lets the model change the bound save', async () => {
        replyText = 'As you like.\n\n<<<ACTION>>>\naward_credits amount=6\n<<<END>>>';
        await generate('/api/generate', { characterId: 'Aria', chatId, action: 'send', message: 'Reward me.' });

        const state = (await call('GET', `/api/games/${encodeURIComponent(saveId)}`)).json() as {
            state: Record<string, unknown>;
        };
        expect(state.state['tl.credits']).toBe(6);
    });

    it('unbinds, and the same reply then changes nothing', async () => {
        const url = `/api/chats/Aria/${encodeURIComponent(chatId)}/game`;
        expect((await call('PUT', url, { gameId: null })).json()).toEqual({ game: null });
        expect((await call('GET', url)).json()).toEqual({ game: null });

        const before = (await call('GET', `/api/games/${encodeURIComponent(saveId)}`)).json() as {
            state: Record<string, unknown>;
        };
        await generate('/api/generate', { characterId: 'Aria', chatId, action: 'send', message: 'Again.' });
        const after = (await call('GET', `/api/games/${encodeURIComponent(saveId)}`)).json() as {
            state: Record<string, unknown>;
        };
        expect(after.state).toEqual(before.state);
    });
});

describe('binding a group chat', () => {
    let saveId: string;
    let groupId: string;
    let chatId: string;

    beforeAll(async () => {
        const save = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Group' });
        saveId = (save.json() as { save: { id: string } }).save.id;

        const group = await call('POST', '/api/groups', {
            name: 'The pair',
            members: ['Aria', 'Bram'],
        });
        expect(group.statusCode, group.body).toBeLessThan(400);
        groupId = (group.json() as { group: { id: string } }).group.id;

        const created = await call('POST', `/api/groups/${encodeURIComponent(groupId)}/chats`, {});
        expect(created.statusCode, created.body).toBe(201);
        chatId = (created.json() as { chat: { chatId: string } }).chat.chatId;
    });

    it('binds through the group route and reads back', async () => {
        const url = `/api/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/game`;
        expect((await call('GET', url)).json()).toEqual({ game: null });
        expect((await call('PUT', url, { gameId: saveId })).statusCode).toBe(200);
        expect((await call('GET', url)).json()).toEqual({ game: { gameId: saveId } });
    });

    it('lets a group reply change the save’s state', async () => {
        replyText = 'She nods.\n\n<<<ACTION>>>\naward_credits amount=3\nset_mood mood=warm\n<<<END>>>';
        await generate(`/api/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/generate`, {
            action: 'send',
            message: 'Give me something.',
        });

        const state = (await call('GET', `/api/games/${encodeURIComponent(saveId)}`)).json() as {
            state: Record<string, unknown>;
        };
        expect(state.state['tl.credits']).toBe(3);
        expect(state.state['tl.mood']).toBe('warm');
    });

    it('stores the reply with the block stripped and the actions recorded', async () => {
        const file = fixturePath(root, 'group chats', `${chatId}.jsonl`);
        const lines = (await readFile(file, 'utf8')).trimEnd().split('\n');
        const messages = lines
            .slice(1)
            .map((line) => JSON.parse(line) as { mes: string; extra?: Record<string, unknown> });
        const reply = messages.at(-1)!;
        expect(reply.mes).not.toContain('<<<ACTION>>>');
        expect(reply.extra?.game).toEqual(
            expect.objectContaining({ actions: ['award_credits amount=3', 'set_mood mood=warm'] }),
        );
    });

    it('reports the group turn’s trace', async () => {
        const url = `/api/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/game/trace`;
        const response = await call('GET', url);
        expect(response.statusCode, response.body).toBe(200);
        const trace = response.json() as { trace: { applied: string[] } | null };
        expect(trace.trace?.applied).toEqual(['award_credits', 'set_mood']);
    });
});

describe('the trace route', () => {
    it('answers null for a chat that has never had a turn', async () => {
        const created = await call('POST', '/api/characters/Bram/chats', {});
        const chatId = (created.json() as { chat: { chatId: string } }).chat.chatId;
        const response = await call('GET', `/api/chats/Bram/${encodeURIComponent(chatId)}/game/trace`);
        expect(response.json()).toEqual({ trace: null });
    });

    it('answers 404 for a group that does not exist', async () => {
        const response = await call('GET', '/api/groups/nowhere/chats/anything/game/trace');
        expect(response.statusCode).toBe(404);
    });
});
