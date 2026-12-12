import {
    type GameEffect,
    type GameEntity,
    gameEffectSchema,
    gameOf,
    gameViewsOf,
    holdsProgress,
    taskGateBlockers,
} from '@catcup/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { applyEffects, EffectRejectedError } from '../game/state.js';
import {
    applyCompletion,
    applyDismissal,
    completedTasks,
    durationRefusal,
    indexTasks,
    labelOf,
    progressRefusal,
    taskRefusal,
    unmetConditionRefusal,
} from '../game/tasks.js';
import { readTrace } from '../game/trace.js';
import { badRequest, notFound } from '../http/errors.js';
import { patchChatMetadata, readChat } from '../storage/chats.js';
import { gamePackMedia, getPack } from '../storage/gamePacks.js';
import {
    clearTaskProgress,
    commitState,
    commitTaskCompletion,
    createSave,
    getSave,
    listCheckpoints,
    listSaves,
    readSaveRecord,
    readSaveState,
    recordCompletion,
    removeCheckpoint,
    removeSave,
    saveNow,
    setAutoSaveLimit,
    setTaskProgress,
    writeSaveState,
} from '../storage/gameSaves.js';
import { getGroup, patchGroupChatMetadata, readGroupChat } from '../storage/groups.js';
import { requireCharacter } from './helpers.js';

const idParams = z.object({ id: z.string().min(1).max(160) });
const checkpointParams = z.object({ id: z.string().min(1).max(160), saveId: z.string().min(1).max(160) });
const traceParams = z.object({
    characterId: z.string().trim().min(1).max(200),
    chatId: z.string().trim().min(1).max(300),
});
const groupTraceParams = z.object({
    groupId: z.string().trim().min(1).max(200),
    chatId: z.string().trim().min(1).max(300),
});
const taskParams = z.object({
    id: z.string().min(1).max(160),
    taskId: z.string().min(1).max(160),
});

/** A binding request: a save's id, or `null` to unbind. */
const bindingBody = z.object({ gameId: z.string().max(200).nullable() });

/** The binding as the header holds it, or `null` when the chat is not a game. */
function chatGameKey(metadata: Record<string, unknown>): { gameId: string } | null {
    const binding = gameOf(metadata);
    return binding ? { gameId: binding.gameId } : null;
}

/**
 * Refuse a binding a turn could not act on.
 *
 * A save that does not exist is a 404. A save whose pack is gone is a 400: the
 * chat would bind and then silently stop changing anything on every reply,
 * which is a failure nobody can see. Refusing it here says what to install.
 */
async function requireBindableSave(gameId: string | null): Promise<void> {
    if (gameId === null) {
        return;
    }
    const record = await readSaveRecord(gameId);
    if (!record) {
        throw notFound('Save not found');
    }
    const pack = await getPack(record.packId);
    if (!pack) {
        throw badRequest(
            `"${record.name}" was started from "${record.packId}", which is not installed. Reinstall the pack to bind this chat to the run.`,
            'GAME_PACK_MISSING',
        );
    }
}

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
    const gate = {
        state: current.state,
        namespace: current.pack.namespace,
        completed,
        hasCompletionSet: Object.hasOwn(current.pack.state, 'completed'),
    };
    return { current, found, gate };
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
            // `entity.media` is a media id; the URL needs the path the index
            // gave it. Sending the map keeps the client from knowing both.
            media: await gamePackMedia(pack.id),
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
     * The run a chat is bound to, or `null`.
     *
     * Read from the chat header rather than from the save, because the binding
     * is the chat's: a save does not know which conversations point at it, and
     * a chat that lost its save still has a binding to show and to clear.
     */
    app.get('/api/chats/:characterId/:chatId/game', async (request) => {
        const { characterId, chatId } = traceParams.parse(request.params);
        const character = await requireCharacter(characterId);
        const chat = await readChat(character, chatId);
        if (!chat) {
            throw notFound('Chat not found');
        }
        return { game: chatGameKey(chat.header.chat_metadata) };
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
        const body = bindingBody.parse(request.body ?? {});

        const chat = await readChat(character, chatId);
        if (!chat) {
            throw notFound('Chat not found');
        }
        await requireBindableSave(body.gameId);

        // `null` removes the key rather than storing a null, because a chat with
        // no `game` has to be byte-identical to one that never had one. The
        // header is written as JSON, which drops an `undefined` value — so the
        // merge removes the key it was given rather than setting it to nothing.
        await patchChatMetadata(character, chatId, {
            game: body.gameId === null ? undefined : { gameId: body.gameId },
        });
        return { game: body.gameId === null ? null : { gameId: body.gameId } };
    });

    /** A group chat's binding, and the same rules the single-chat pair follows. */
    app.get('/api/groups/:groupId/chats/:chatId/game', async (request) => {
        const { groupId, chatId } = groupTraceParams.parse(request.params);
        const found = await getGroup(groupId);
        if (!found) {
            throw notFound('Group not found');
        }
        const chat = await readGroupChat(found.group, chatId);
        if (!chat) {
            throw notFound('Chat not found');
        }
        return { game: chatGameKey(chat.header.chat_metadata) };
    });

    app.put('/api/groups/:groupId/chats/:chatId/game', async (request) => {
        const { groupId, chatId } = groupTraceParams.parse(request.params);
        const found = await getGroup(groupId);
        if (!found) {
            throw notFound('Group not found');
        }
        const chat = await readGroupChat(found.group, chatId);
        if (!chat) {
            throw notFound('Chat not found');
        }
        const body = bindingBody.parse(request.body ?? {});
        await requireBindableSave(body.gameId);

        await patchGroupChatMetadata(found.group, chatId, {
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
     * the server enforces the task's own floor, measured against the record the
     * progress route wrote when there is one, so a reload cannot reset the clock.
     *
     * A record for a kind that is not a timer sends no floor at all — a tally
     * past what the task now asks for is a stale save, and the person did at
     * least the work, so it does not stand between them and finishing. The
     * record is dropped afterwards, because one that outlived its task would
     * offer to resume something already done.
     *
     * The completion also goes into `completions` on the record, stamped with
     * the **server's** time (RFC 0008 §3.4), after the state write succeeded:
     * a schedule is read from that list, and a task that was recorded but not
     * stamped — or stamped and not recorded — would be a Monday nobody can
     * find. The composite ancestors a cascade finishes are stamped too, in the
     * same order they were recorded.
     */
    app.post('/api/games/:id/tasks/:taskId/complete', async (request) => {
        const { id, taskId } = taskParams.parse(request.params);
        const body = z.object({ elapsedSeconds: z.number().min(0).max(86400).optional() }).parse(request.body ?? {});
        const completion = await commitTaskCompletion(id, async () => {
            const { current, found, gate } = await resolveTask(id, taskId);
            const refusal = taskRefusal(found, gate);
            if (refusal) {
                throw badRequest(refusal, 'GAME_TASK_UNAVAILABLE');
            }
            const record = await readSaveRecord(id);
            const progress = record?.inProgress;
            const measured = progress?.taskId === found.task.id ? progress : undefined;
            const timing = durationRefusal(found.task, body.elapsedSeconds, measured?.startedAt);
            if (timing) {
                throw badRequest(timing, 'GAME_TASK_TOO_SOON');
            }

            const applied = applyCompletion({
                state: current.state,
                declarations: current.pack.state,
                namespace: current.pack.namespace,
                found,
            });
            if ('refusal' in applied) {
                throw badRequest(applied.refusal, 'GAME_TASK_UNPAYABLE');
            }
            return { result: applied.result, label: labelOf(found.task, gate), recorded: applied.recorded };
        });
        if (!completion) {
            throw notFound('Save not found');
        }
        // Stamped after the state write landed, one entry per recorded task and
        // in the order they were recorded. A schedule reads this list, so a
        // completion that reached the state without reaching it would be work
        // nobody can place on a calendar.
        const at = new Date().toISOString();
        for (const recorded of completion.recorded) {
            await recordCompletion(id, recorded, at);
        }
        await clearTaskProgress(id);
        const { recorded: _stamped, ...result } = completion;
        return result;
    });

    /**
     * Save how far a running task has got.
     *
     * The **server** writes `startedAt` from its own clock rather than trusting
     * the browser's, which is what makes the duration floor worth anything
     * across a reload (RFC 0008 §3.3). Sending the route again for the same
     * task advances the tally or the step and keeps the original stamp, so a
     * double click, a reopened tab or two devices cannot move a clock that has
     * already started.
     *
     * `instant`, `composite` and `rhythm` have nothing to hold between visits,
     * so starting one is refused rather than stored as a record nothing would
     * ever resume.
     */
    app.put('/api/games/:id/tasks/:taskId/progress', async (request) => {
        const { id, taskId } = taskParams.parse(request.params);
        const body = z
            .object({
                count: z.number().int().min(0).max(1000).optional(),
                step: z.number().int().min(0).max(500).optional(),
            })
            .parse(request.body ?? {});
        const { found, gate } = await resolveTask(id, taskId);
        const refusal = taskRefusal(found, gate);
        if (refusal) {
            throw badRequest(refusal, 'GAME_TASK_UNAVAILABLE');
        }
        if (!holdsProgress(found.task)) {
            throw badRequest('This practice has nothing to keep between visits.', 'GAME_TASK_UNTRACKED');
        }
        const invalid = progressRefusal(found.task, {
            taskId,
            startedAt: new Date().toISOString(),
            ...body,
        });
        if (invalid) {
            throw badRequest(invalid, 'GAME_TASK_UNAVAILABLE');
        }

        const record = await readSaveRecord(id);
        if (!record) {
            throw notFound('Save not found');
        }
        const existing = record.inProgress?.taskId === taskId ? record.inProgress : null;
        const saved = await setTaskProgress(id, {
            taskId,
            startedAt: existing?.startedAt ?? new Date().toISOString(),
            // Only what a kind actually holds is written: a timer keeps no
            // tally, and a counter has no second clock to start.
            ...(body.count !== undefined ? { count: body.count } : {}),
            ...(body.step !== undefined ? { step: body.step } : {}),
        });
        if (!saved) {
            throw notFound('Save not found');
        }
        return { save: await getSave(id) };
    });

    /** Drop a running task's record — the cancel button. */
    app.delete('/api/games/:id/tasks/:taskId/progress', async (request) => {
        const { id, taskId } = taskParams.parse(request.params);
        const record = await readSaveRecord(id);
        if (!record) {
            throw notFound('Save not found');
        }
        if (record.inProgress?.taskId === taskId) {
            await clearTaskProgress(id);
        }
        return { save: await getSave(id) };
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
        const { current, found, gate } = await resolveTask(id, taskId);
        // Keep legacy dismissal semantics; a new state gate also withholds the dismissal effect.
        const refusal = unmetConditionRefusal(taskGateBlockers(found, gate).conditions);
        if (refusal) throw badRequest(refusal, 'GAME_TASK_UNAVAILABLE');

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
            label: labelOf(found.task, gate),
        });
        // "Not now" is not "partway": a dismissed task's clock or tally is not
        // something to resume, so the record goes with the dismissal.
        const record = await readSaveRecord(id);
        if (record?.inProgress?.taskId === taskId) {
            await clearTaskProgress(id);
        }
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

    /**
     * The same trace for a group chat.
     *
     * A trace is keyed by the chat id alone, so one lookup serves both: a group
     * chat and a single chat cannot share an id, and the turn that wrote it did
     * not need to know which kind it was.
     */
    app.get('/api/groups/:groupId/chats/:chatId/game/trace', async (request) => {
        const { groupId, chatId } = groupTraceParams.parse(request.params);
        if (!(await getGroup(groupId))) {
            throw notFound('Group not found');
        }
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
