import { type GameEffect, type GameEntity, gameEffectSchema, gameViewsOf } from '@catcup/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { applyEffects, EffectRejectedError } from '../game/state.js';
import {
    applyCompletion,
    applyDismissal,
    completedTasks,
    durationRefusal,
    indexTasks,
    taskRefusal,
} from '../game/tasks.js';
import { readTrace } from '../game/trace.js';
import { badRequest, notFound } from '../http/errors.js';
import { patchChatMetadata, readChat } from '../storage/chats.js';
import { getPack } from '../storage/gamePacks.js';
import {
    commitState,
    createSave,
    getSave,
    listCheckpoints,
    listSaves,
    readSaveRecord,
    readSaveState,
    removeCheckpoint,
    removeSave,
    saveNow,
    setAutoSaveLimit,
    writeSaveState,
} from '../storage/gameSaves.js';
import { requireCharacter } from './helpers.js';

const idParams = z.object({ id: z.string().min(1).max(160) });
const checkpointParams = z.object({ id: z.string().min(1).max(160), saveId: z.string().min(1).max(160) });
const traceParams = z.object({
    characterId: z.string().trim().min(1).max(200),
    chatId: z.string().trim().min(1).max(300),
});
const taskParams = z.object({
    id: z.string().min(1).max(160),
    taskId: z.string().min(1).max(160),
});

/**
 * The task a request names, checked against the save it names.
 *
 * Every task route starts here, and each failure has its own message because
 * they mean different things to a person: a save that is gone, a task the pack
 * does not have, a task that is not unlocked yet, and a task already done.
 */
async function resolveTask(id: string, taskId: string) {
    const current = await readSaveState(id);
    if (!current) {
        throw notFound('Save not found');
    }
    const index = indexTasks(current.pack.content.flatMap((file) => file.body.entities));
    const found = index.get(taskId);
    if (!found) {
        throw notFound('That task is not in this game');
    }
    const completed = completedTasks(current.state, current.pack.namespace, current.pack.state);
    return { current, found, completed };
}

/**
 * Saves of an installed pack.
 *
 * A save is where a run lives: its state, its checkpoints and the pack it was
 * started from. The routes here are the whole of that — no provider is touched
 * and no model is called, which is what makes a game playable on an install
 * that has never configured one.
 */
export async function registerGameRoutes(app: FastifyInstance): Promise<void> {
    app.get('/api/games', async () => ({ saves: await listSaves() }));

    /**
     * Start a run.
     *
     * The name is optional and a clash gets a suffix rather than an overwrite,
     * because two runs of one pack are ordinary.
     */
    app.post('/api/games', async (request, reply) => {
        const body = z
            .object({ packId: z.string().min(1).max(160), name: z.string().max(200).optional() })
            .parse(request.body ?? {});
        const pack = await getPack(body.packId);
        if (!pack) {
            throw notFound('That game pack is not installed');
        }
        const save = await createSave(pack, body.name ? { name: body.name } : {});
        reply.code(201);
        return { save };
    });

    /**
     * One save, with everything a view needs to render: the state, the pack's
     * declarations and every entity.
     *
     * Sent together because a first paint would otherwise be three round trips,
     * and because a view is meaningless without the state it reads. Problems
     * with the state file travel with it rather than becoming a 500: a save a
     * person edited into an invalid value still opens, with the complaint
     * visible, which is what lets them fix it.
     */
    app.get('/api/games/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        const summary = await getSave(id);
        if (!summary) {
            throw notFound('Save not found');
        }
        const current = await readSaveState(id);
        if (!current) {
            throw notFound('The pack this save was started from is not installed');
        }
        const { pack } = current;

        return {
            save: summary,
            state: current.state,
            problems: current.problems,
            pack: {
                id: pack.id,
                name: pack.name,
                version: pack.version,
                namespace: pack.namespace,
                ...(pack.description ? { description: pack.description } : {}),
            },
            views: pack.views,
            declarations: pack.state,
            entities: pack.content.flatMap((file) =>
                file.body.entities.map((entity: GameEntity) => ({
                    ...entity,
                    source: file.path,
                    kind: file.body.kind ?? null,
                })),
            ),
        };
    });

    app.delete('/api/games/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        return { removed: await removeSave(id) };
    });

    /** A save's views and content alone, for a client that already has the state. */
    app.get('/api/games/:id/views', async (request) => {
        const { id } = idParams.parse(request.params);
        const record = await readSaveRecord(id);
        if (!record) {
            throw notFound('Save not found');
        }
        const pack = await getPack(record.packId);
        if (!pack) {
            throw notFound('The pack this save was started from is not installed');
        }
        return {
            views: pack.views,
            content: Object.fromEntries(pack.content.map((file) => [file.path, file.body])),
            fallback: gameViewsOf(
                null,
                pack.content.map((file) => file.path),
            ),
        };
    });

    /**
     * Bind a chat to a run, or unbind it.
     *
     * One key in `chat_metadata`, written through the same merge
     * `patchChatMetadata` gives every other chat-owned state. `gameId: null`
     * removes it, which is what makes a game chat an ordinary chat again — the
     * chat file keeps its history and loses only the pointer.
     */
    app.put('/api/chats/:characterId/:chatId/game', async (request) => {
        const { characterId, chatId } = traceParams.parse(request.params);
        const character = await requireCharacter(characterId);
        const body = z.object({ gameId: z.string().max(200).nullable() }).parse(request.body ?? {});

        const chat = await readChat(character, chatId);
        if (!chat) {
            throw notFound('Chat not found');
        }
        if (body.gameId !== null) {
            const record = await readSaveRecord(body.gameId);
            if (!record) {
                throw notFound('Save not found');
            }
        }

        // `null` removes the key rather than storing a null, because a chat with
        // no `game` has to be byte-identical to one that never had one. The
        // header is written as JSON, which drops an `undefined` value — so the
        // merge removes the key it was given rather than setting it to nothing.
        await patchChatMetadata(character, chatId, {
            game: body.gameId === null ? undefined : { gameId: body.gameId },
        });
        return { game: body.gameId === null ? null : { gameId: body.gameId } };
    });

    /**
     * A manual write of the state.
     *
     * Takes effects rather than a whole state, so it goes through the same
     * validation a task or an action block does — a caller cannot write a value
     * the pack would refuse to produce. Used by the developer surface and by
     * the tests; the client's ordinary path is a task or an action.
     */
    app.post('/api/games/:id/state', async (request) => {
        const { id } = idParams.parse(request.params);
        const body = z.object({ effects: z.array(gameEffectSchema).max(200) }).parse(request.body ?? {});
        const current = await readSaveState(id);
        if (!current) {
            throw notFound('Save not found');
        }
        try {
            const result = applyEffects({
                state: current.state,
                declarations: current.pack.state,
                namespace: current.pack.namespace,
                // Parsed above, so an unknown effect kind is a 400 rather than
                // something `applyEffects` has to guess at.
                effects: body.effects as GameEffect[],
            });
            await writeSaveState(id, result.state);
            return { state: result.state, changes: result.changes, directives: result.directives, picks: result.picks };
        } catch (error) {
            if (error instanceof EffectRejectedError) {
                throw badRequest(error.message, 'GAME_EFFECT_REJECTED');
            }
            throw error;
        }
    });

    app.get('/api/games/:id/saves', async (request) => {
        const { id } = idParams.parse(request.params);
        const summary = await getSave(id);
        if (!summary) {
            throw notFound('Save not found');
        }
        return { checkpoints: await listCheckpoints(id) };
    });

    /**
     * Complete a task.
     *
     * The record and the reward are one write, and the checkpoint is taken
     * with it, so a person who does something and closes the tab comes back to
     * a save that has it. `elapsedSeconds` is what the browser's timer counted;
     * the server enforces the task's own floor.
     */
    app.post('/api/games/:id/tasks/:taskId/complete', async (request) => {
        const { id, taskId } = taskParams.parse(request.params);
        const body = z.object({ elapsedSeconds: z.number().min(0).max(86400).optional() }).parse(request.body ?? {});
        const { current, found, completed } = await resolveTask(id, taskId);

        const hasCompletionSet = Object.hasOwn(current.pack.state, 'completed');
        const refusal = taskRefusal(found, completed, hasCompletionSet);
        if (refusal) {
            throw badRequest(refusal, 'GAME_TASK_UNAVAILABLE');
        }
        const timing = durationRefusal(found.task, body.elapsedSeconds);
        if (timing) {
            throw badRequest(timing, 'GAME_TASK_TOO_SOON');
        }

        const applied = applyCompletion({
            state: current.state,
            declarations: current.pack.state,
            namespace: current.pack.namespace,
            task: found.task,
        });
        if ('refusal' in applied) {
            throw badRequest(applied.refusal, 'GAME_TASK_UNPAYABLE');
        }

        const checkpoint = await commitState(id, applied.result.state, {
            reason: 'task-completed',
            label: found.task.label,
        });
        return {
            state: applied.result.state,
            changes: applied.result.changes,
            directives: applied.result.directives,
            picks: applied.result.picks,
            checkpoint,
        };
    });

    /**
     * Dismiss a task.
     *
     * Recorded as dismissed, not completed: its cost applies, it is not added to
     * the completion set, and it can be done later — a dismissal is "not now",
     * not "never again".
     */
    app.post('/api/games/:id/tasks/:taskId/dismiss', async (request) => {
        const { id, taskId } = taskParams.parse(request.params);
        const { current, found } = await resolveTask(id, taskId);

        const applied = applyDismissal({
            state: current.state,
            declarations: current.pack.state,
            namespace: current.pack.namespace,
            task: found.task,
        });
        if ('refusal' in applied) {
            throw badRequest(applied.refusal, 'GAME_TASK_UNPAYABLE');
        }

        const checkpoint = await commitState(id, applied.result.state, {
            reason: 'task-dismissed',
            label: found.task.label,
        });
        return {
            state: applied.result.state,
            changes: applied.result.changes,
            directives: applied.result.directives,
            picks: applied.result.picks,
            checkpoint,
        };
    });

    /** A manual checkpoint of what is on disk right now. */
    app.post('/api/games/:id/saves', async (request, reply) => {
        const { id } = idParams.parse(request.params);
        const body = z
            .object({
                label: z.string().max(300).optional(),
                anchor: z.object({ chatId: z.string().max(300), messageIndex: z.number().int().min(0) }).optional(),
            })
            .parse(request.body ?? {});
        const checkpoint = await saveNow(id, {
            ...(body.label ? { label: body.label } : {}),
            ...(body.anchor ? { anchor: body.anchor } : {}),
        });
        if (!checkpoint) {
            throw notFound('Save not found');
        }
        reply.code(201);
        return { checkpoint };
    });

    app.delete('/api/games/:id/saves/:saveId', async (request) => {
        const { id, saveId } = checkpointParams.parse(request.params);
        return { removed: await removeCheckpoint(id, saveId) };
    });

    /**
     * The debugger's view of the last turn in a chat.
     *
     * In memory only (RFC 0006's retention rule): what the model proposed, what
     * was refused and why, and what the state did. A chat that has never had a
     * turn answers with `null` rather than 404, because "nothing yet" is the
     * truth and a 404 would read as "wrong chat".
     */
    app.get('/api/chats/:characterId/:chatId/game/trace', async (request) => {
        const { characterId, chatId } = traceParams.parse(request.params);
        await requireCharacter(characterId);
        return { trace: readTrace(chatId) };
    });

    /** How many automatic checkpoints a save keeps; manual ones are never evicted. */
    app.patch('/api/games/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        const body = z.object({ autoSaveLimit: z.number().int().min(1).max(200) }).parse(request.body ?? {});
        const record = await setAutoSaveLimit(id, body.autoSaveLimit);
        if (!record) {
            throw notFound('Save not found');
        }
        return { save: await getSave(id) };
    });
}
