import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

import { assetPath } from '../assets.js';
import { badRequest, conflict, notFound } from '../http/errors.js';
import { MAX_ARCHIVE_UPLOAD_BYTES } from '../packs/archive.js';
import { type ArchiveBuildEntry, buildArchive } from '../packs/zip.js';
import {
    getPack,
    installPack,
    listPacks,
    PackRejectedError,
    packMediaPaths,
    previewPack,
    readPackMedia,
    removePack,
} from '../storage/gamePacks.js';

const idParams = z.object({ id: z.string().min(1).max(160) });

/** The sample pack, relative to the server's assets folder. */
const SAMPLE_PACK = 'samples/sample-game';

/**
 * Installed game packs.
 *
 * A pack is installed from a file and read back as a record of what that
 * install meant; this route is what lists them, installs one, removes one and
 * serves the media it carries. Every write goes through `previewPack` first,
 * which is also what the review sheet on the client shows — so a package the
 * sheet describes as installable is one this route accepts.
 */
export async function registerGamePackRoutes(app: FastifyInstance): Promise<void> {
    /** Installed packs, newest first. */
    app.get('/api/game-packs', async () => {
        const packs = await listPacks();
        return {
            packs: packs.map((pack) => ({
                id: pack.id,
                name: pack.name,
                version: pack.version,
                namespace: pack.namespace,
                ...(pack.description ? { description: pack.description } : {}),
                installedAt: pack.installedAt,
                entityCount: pack.entityCount,
                assetCount: pack.assetCount,
            })),
        };
    });

    /**
     * Remove an installed pack.
     *
     * A save that was started from the pack is left alone rather than deleted
     * with it: the save is the run, and a pack reinstalled later is the same
     * run again. `GET /api/games` marks a save whose pack is gone, so the
     * consequence is visible before anyone wonders where a game went.
     */
    app.delete('/api/game-packs/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        return { removed: await removePack(id) };
    });

    app.get('/api/game-packs/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        const pack = await getPack(id);
        if (!pack) {
            throw notFound('Game pack not found');
        }
        return { pack };
    });

    /**
     * A pack's own files, read-only.
     *
     * Only what the install declared is reachable: the served set is the media
     * index, not the folder, so a file dropped in by hand is not a way in. A
     * path that escapes answers 404 rather than 403 — a caller is not entitled
     * to learn what else is on the disk.
     */
    app.get('/api/game-packs/:id/media/*', async (request, reply) => {
        const { id } = idParams.parse(request.params);
        const rest = (request.params as Record<string, string>)['*'] ?? '';
        const asset = await readPackMedia(id, rest);
        if (!asset) {
            throw notFound();
        }
        return reply
            .header('Cache-Control', 'private, max-age=3600')
            .header('X-Content-Type-Options', 'nosniff')
            .type(asset.contentType)
            .send(asset.data);
    });

    /** The media paths an install declared, so a client can build URLs it knows resolve. */
    app.get('/api/game-packs/:id/media', async (request) => {
        const { id } = idParams.parse(request.params);
        const paths = await packMediaPaths(id);
        if (!(await getPack(id))) {
            throw notFound('Game pack not found');
        }
        return { paths };
    });

    /**
     * Install from a file a person has on disk.
     *
     * `?replace=1` takes a newer version over an installed one; without it a
     * second package for the same id is refused and names the version that is
     * already there, because a save that quietly changes its rules is worse
     * than an install that asks.
     *
     * A refusal is a *request* problem, so its message reaches the person
     * rather than becoming "Internal server error"; `previewPack` writes those
     * messages for exactly this reason.
     */
    app.post(
        '/api/game-packs/import',
        {
            // Derived from the archive reader's own cap, so a package the reader
            // would accept is never refused here first.
            bodyLimit: MAX_ARCHIVE_UPLOAD_BYTES,
        },
        async (request) => {
            const replace = (request.query as { replace?: string }).replace === '1';
            for await (const part of request.parts()) {
                if (part.type !== 'file') {
                    continue;
                }
                const buffer = await part.toBuffer();
                let preview: Awaited<ReturnType<typeof previewPack>>;
                try {
                    preview = await previewPack(buffer);
                } catch (error) {
                    // `parsePack` writes these messages for a person — a missing
                    // file, a field that will not parse, a package of the wrong
                    // kind — so they are a request problem, not a server fault.
                    if (error instanceof PackRejectedError) {
                        throw badRequest(error.message, 'GAME_PACK_REJECTED');
                    }
                    throw badRequest(error instanceof Error ? error.message : 'That package could not be read.');
                }
                const fileName = part.filename ?? 'pack.catcup';
                if (preview.problems.length > 0) {
                    throw badRequest(
                        preview.problems
                            .map((problem) => `${problem.file} ${problem.path}: ${problem.message}`)
                            .join('; '),
                        'GAME_PACK_UNRESOLVED',
                    );
                }
                try {
                    const pack = await installPack(preview.pack, { replace });
                    return {
                        pack: {
                            id: pack.id,
                            name: pack.name,
                            version: pack.version,
                            entityCount: pack.entityCount,
                            assetCount: pack.assetCount,
                        },
                        fileName,
                        notes: preview.notes,
                    };
                } catch (error) {
                    if (error instanceof PackRejectedError) {
                        throw conflict(error.message, 'GAME_PACK_EXISTS');
                    }
                    throw error;
                }
            }
            throw badRequest('No file was uploaded');
        },
    );

    /**
     * Install the sample pack that ships with the build.
     *
     * The sample is a folder of JSON under `assets/`, assembled into a
     * `.catcup` here and then handed to the same reader and installer a
     * downloaded package goes through. That is deliberate: the writer and the
     * reader prove each other every time someone clicks it, and a first-time
     * install has a game to open without a file from anywhere else.
     *
     * Running it twice returns the pack already installed rather than
     * reinstalling over whatever save is pointing at it.
     */
    app.post('/api/game-packs/sample', async (_request, reply) => {
        let buffer: Buffer;
        try {
            buffer = await buildSamplePack();
        } catch {
            throw notFound('The sample game pack is missing from this build');
        }

        const preview = await previewPack(buffer);
        if (preview.existing) {
            const pack = await getPack(preview.existing.id);
            return { pack: pack ? summaryOf(pack) : null, created: false };
        }
        if (preview.problems.length > 0) {
            // A broken sample is a build fault, not a request one, and it has
            // to be loud: it is the first thing a new install tries.
            throw new Error(`The sample game pack is invalid: ${preview.problems[0]?.message ?? 'unknown problem'}`);
        }

        const pack = await installPack(preview.pack);
        reply.code(201);
        return { pack: summaryOf(pack), created: true };
    });
}

function summaryOf(pack: { id: string; name: string; version: string; entityCount: number; assetCount: number }) {
    return {
        id: pack.id,
        name: pack.name,
        version: pack.version,
        entityCount: pack.entityCount,
        assetCount: pack.assetCount,
    };
}

/** Read the sample pack folder and write it as a `.catcup` in memory. */
async function buildSamplePack(): Promise<Buffer> {
    const root = assetPath(SAMPLE_PACK);
    const files: ArchiveBuildEntry[] = [];

    const walk = async (directory: string, prefix: string): Promise<void> => {
        for (const entry of await readdir(directory, { withFileTypes: true })) {
            const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
            const full = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                await walk(full, relative);
            } else if (entry.isFile()) {
                files.push({ path: relative, data: await readFile(full) });
            }
        }
    };
    await walk(root, '');

    const manifest = files.find((file) => file.path === 'manifest.json');
    if (!manifest) {
        throw new Error('The sample pack has no manifest.json');
    }
    return buildArchive(
        JSON.parse(strToU8Text(manifest.data)),
        files.filter((file) => file.path !== 'manifest.json'),
    );
}

/** One archive entry's bytes as text, for the sample's manifest. */
function strToU8Text(data: string | Uint8Array): string {
    return typeof data === 'string' ? data : new TextDecoder().decode(data);
}
