import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createProfileDataDir, fixturePath } from '../testHelpers/profile.js';

/**
 * A game turn, end to end through the API.
 *
 * This is the acceptance criterion RFC 0005 cares most about and the one the
 * whole design exists for: the model writes prose and a sentinel block, the
 * block is stripped before storage, the actions are checked against the pack
 * and the save's state changes — with no tool calling anywhere.
 *
 * A second case holds the promise that matters to every chat that is not a
 * game: a reply with the same shape produces the same file it produced before
 * M6.
 */

let root: string;
let app: FastifyInstance;
let stub: Server;
let cookie: string;
let baseUrl: string;
/** What the stub will answer with next. */
let replyText = '';
/** The body of the last completion request, so a test can read the prompt. */
let lastPrompt = '';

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

/** The stored messages of a chat, header aside. */
async function storedMessages(characterId: string, chatId: string) {
    const file = fixturePath(root, 'chats', characterId, `${chatId}.jsonl`);
    const lines = (await readFile(file, 'utf8')).trimEnd().split('\n');
    return lines.slice(1).map((line) => JSON.parse(line) as { mes: string; extra?: Record<string, unknown> });
}

beforeAll(async () => {
    root = await createProfileDataDir('catcup-game-turn-');
    await mkdir(fixturePath(root, 'characters'), { recursive: true });
    await writeFile(
        fixturePath(root, 'characters', 'Aria.json'),
        JSON.stringify({
            spec: 'chara_card_v2',
            spec_version: '2.0',
            data: { name: 'Aria', first_mes: 'Hello.' },
        }),
    );

    stub = createServer((request, response) => {
        let payload = '';
        request.on('data', (chunk) => {
            payload += chunk;
        });
        request.on('end', () => {
            if (request.method === 'POST' && request.url?.endsWith('/chat/completions')) {
                lastPrompt = payload;
                response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
                // One delta carrying the whole reply is enough: the route joins
                // the deltas and only reads the result when the stream ends.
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
        void payload;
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
    expect(provider.statusCode).toBe(200);
    const providerId = provider.json().provider.id as string;
    expect((await call('PATCH', '/api/settings', { activeProviderId: providerId })).statusCode).toBe(200);

    const sample = await call('POST', '/api/game-packs/sample');
    expect(sample.statusCode).toBe(201);
});

afterAll(async () => {
    await app.close();
    await new Promise<void>((done) => {
        stub.close(() => done());
    });
    await rm(root, { recursive: true, force: true });
    vi.unstubAllEnvs();
});

describe('a game turn', () => {
    let gameId: string;
    let chatId: string;

    beforeAll(async () => {
        const save = await call('POST', '/api/games', { packId: 'sample-tavern-lessons', name: 'Turn test' });
        gameId = (save.json() as { save: { id: string } }).save.id;

        const chat = await call('POST', '/api/characters/Aria/chats', {});
        chatId = (chat.json() as { chat: { chatId: string } }).chat.chatId;

        const bound = await call('PUT', `/api/chats/Aria/${encodeURIComponent(chatId)}/game`, { gameId });
        expect(bound.statusCode).toBe(200);
    });

    it('strips the block, applies the actions and records what it did', async () => {
        replyText =
            'Very good. Ten minutes, starting now.\n\n<<<ACTION>>>\naward_credits amount=4\nset_mood mood=warm\n<<<END>>>';
        await generate('/api/generate', { characterId: 'Aria', chatId, action: 'send', message: 'I am ready.' });

        const messages = await storedMessages('Aria', chatId);
        const reply = messages.at(-1);
        if (!reply) {
            throw new Error('Expected a stored reply');
        }
        // Stripped before storage: the sentinel never reaches the log.
        expect(reply.mes).toBe('Very good. Ten minutes, starting now.');
        expect(reply.mes).not.toContain('ACTION');
        expect(reply.extra?.game).toEqual({
            actions: ['award_credits amount=4', 'set_mood mood=warm'],
            changes: expect.arrayContaining([
                { key: 'tl.credits', before: 0, after: 4 },
                { key: 'tl.mood', before: 'quiet', after: 'warm' },
            ]),
        });

        // The save's state changed on disk, not just in the message.
        const state = (await call('GET', `/api/games/${encodeURIComponent(gameId)}`)).json() as {
            state: Record<string, unknown>;
        };
        expect(state.state['tl.credits']).toBe(4);
        expect(state.state['tl.mood']).toBe('warm');

        const trace = (await call('GET', `/api/chats/Aria/${encodeURIComponent(chatId)}/game/trace`)).json() as {
            trace: { applied: string[]; changes: unknown[] };
        };
        expect(trace.trace.applied).toEqual(['award_credits', 'set_mood']);
        expect(trace.trace.changes).toHaveLength(2);
    });

    it('stores the reply unchanged when one line is not a tool the pack declares', async () => {
        const before = (await call('GET', `/api/games/${encodeURIComponent(gameId)}`)).json() as {
            state: Record<string, unknown>;
        };

        replyText = 'She frowns.\n\n<<<ACTION>>>\naward_credits amount=10\nteleport\n<<<END>>>';
        await generate('/api/generate', { characterId: 'Aria', chatId, action: 'send', message: 'Again.' });

        const messages = await storedMessages('Aria', chatId);
        const reply = messages.at(-1);
        if (!reply) {
            throw new Error('Expected a stored reply');
        }
        // The block is still stripped — sentinels do not belong in a log —
        // and the player is told that the game did not change.
        expect(reply.mes).toBe('She frowns.');
        expect(reply.extra?.game).toEqual({
            refusal: 'An action did not match its tool.',
            changes: [],
        });

        const after = (await call('GET', `/api/games/${encodeURIComponent(gameId)}`)).json() as {
            state: Record<string, unknown>;
        };
        expect(after.state).toEqual(before.state);

        const trace = (await call('GET', `/api/chats/Aria/${encodeURIComponent(chatId)}/game/trace`)).json() as {
            trace: { rejected: Array<{ line: string }> };
        };
        expect(trace.trace.rejected.map((entry) => entry.line)).toContain('teleport');
    });

    it('sends the tools and the sentinel to the model, in the prompt', async () => {
        // The stub records what it was sent, so this is the prompt the app
        // really builds rather than the instruction function in isolation.
        replyText = 'Nothing to change.';
        await generate('/api/generate', { characterId: 'Aria', chatId, action: 'send', message: 'And now?' });

        expect(lastPrompt).toContain('<<<ACTION>>>');
        expect(lastPrompt).toContain('award_credits');
        expect(lastPrompt).toContain('set_mood');
        // The prompt carries the range a pack declared, not a generic list.
        expect(lastPrompt).toContain('-100..100');
    });

    it('leaves the chat an ordinary chat again when the binding is removed', async () => {
        const removed = await call('PUT', `/api/chats/Aria/${encodeURIComponent(chatId)}/game`, { gameId: null });
        expect(removed.statusCode).toBe(200);

        replyText = 'Just a reply.\n\n<<<ACTION>>>\naward_credits amount=1\n<<<END>>>';
        await generate('/api/generate', { characterId: 'Aria', chatId, action: 'send', message: 'Hello again.' });

        const state = (await call('GET', `/api/games/${encodeURIComponent(gameId)}`)).json() as {
            state: Record<string, unknown>;
        };
        // A block in an unbound chat is stripped and discarded, never applied.
        expect(state.state['tl.credits']).toBe(4);
        const messages = await storedMessages('Aria', chatId);
        expect(messages.at(-1)?.extra?.game).toBeUndefined();
    });
});

describe('a chat that never had a game', () => {
    it('stores exactly the reply the model wrote', async () => {
        const chat = await call('POST', '/api/characters/Aria/chats', {});
        const chatId = (chat.json() as { chat: { chatId: string } }).chat.chatId;
        replyText = 'An ordinary reply.';
        await generate('/api/generate', { characterId: 'Aria', chatId, action: 'send', message: 'Hi.' });

        const messages = await storedMessages('Aria', chatId);
        const reply = messages.at(-1);
        if (!reply) {
            throw new Error('Expected a stored reply');
        }
        expect(reply.mes).toBe('An ordinary reply.');
        expect(reply.extra?.game).toBeUndefined();
        expect(Object.keys(reply.extra ?? {})).not.toContain('game');

        // No trace either: a chat that is not a game has nothing to debug.
        const trace = (await call('GET', `/api/chats/Aria/${encodeURIComponent(chatId)}/game/trace`)).json() as {
            trace: unknown;
        };
        expect(trace.trace).toBeNull();
    });
});
