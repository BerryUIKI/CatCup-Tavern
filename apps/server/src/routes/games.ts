import { type GameEffect, type GameEntity, gameEffectSchema, gameViewsOf } from '@catcup/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { applyEffects, EffectRejectedError } from '../game/state.js';
import { badRequest, notFound } from '../http/errors.js';
import { getPack } from '../storage/gamePacks.js';
import {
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

const idParams = z.object({ id: z.string().min(1).max(160) });
const checkpointParams = z.object({ id: z.string().min(1).max(160), saveId: z.string().min(1).max(160) });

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
