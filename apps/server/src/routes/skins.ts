import { checkSkinCss, rewriteSkinUrls, skinExportName, skinFontFaces } from '@catcup/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

import { badRequest, notFound } from '../http/errors.js';
import { MAX_ARCHIVE_UPLOAD_BYTES } from '../packs/archive.js';
import { looksLikeArchive, parsePack } from '../packs/catcup.js';
import { type ArchiveBuildEntry, buildArchive } from '../packs/zip.js';
import { declaredAssetPaths, declaredAssets, declaredFontFamilies, readSkinAsset } from '../storage/skinAssets.js';
import { getSkin, installSkin, listSkins, readSkinCssFile, readSkinMedia, removeSkin } from '../storage/skins.js';

const idParams = z.object({ id: z.string().min(1).max(160) });

/**
 * Installed skins.
 *
 * The server stores and returns a manifest; it does not decide what a skin
 * looks like. Validation is `skinManifestSchema`, the same schema the client
 * uses, so the two cannot disagree about what a skin is — and the client's
 * review sheet shows exactly what this route will accept.
 */
export async function registerSkinRoutes(app: FastifyInstance): Promise<void> {
    /**
     * Installed skins.
     *
     * `fonts` maps an archive path to the family the server declared for it.
     * The client needs that to turn a `tokens.font` path into a family name,
     * and it cannot work it out alone: the asset ids live in the media index,
     * which is only in the archive the server read. One map here is cheaper
     * than sending the whole index and rebuilding the same mapping twice.
     */
    app.get('/api/skins', async () => {
        const skins = await listSkins();
        return {
            skins: await Promise.all(
                skins.map(async (skin) => ({ ...skin, fonts: await declaredFontFamilies(skin.id) })),
            ),
        };
    });

    /**
     * The skin's checked stylesheet, ready for the document.
     *
     * The stored file is the one the package carried — checked, not rewritten —
     * because it has to go back into an export exactly as its author wrote it.
     * What a browser needs is the other direction: the rules wrapped in the
     * skin's own scope, every relative `url()` pointed at this skin's media
     * route, and an `@font-face` for each font the skin carries, since the
     * browser will not apply a family it has never been told about.
     *
     * Served rather than embedded in the manifest so the sheet is a document
     * the person can read and a browser can cache, and so the manifest stays
     * editable by hand. 404 when the skin ships none.
     */
    app.get('/api/skins/:id/css', async (request, reply) => {
        const { id } = idParams.parse(request.params);
        const stored = await readSkinCssFile(id);
        if (stored === null) {
            throw notFound();
        }

        // `checkSkinCss` on the way out is not a second install check: it is
        // how the scope wrap is produced, and it re-runs on every serve because
        // a sheet edited on disk between two loads must not be served unchecked.
        const result = checkSkinCss(stored);
        if (result.problems.length > 0 || result.scoped === null) {
            throw notFound();
        }

        const fonts = (await declaredAssets(id))
            .filter((asset) => asset.type === 'font')
            .map((asset) => ({ id: asset.id, path: asset.path }));
        const faces = fonts.length > 0 ? skinFontFaces(id, fonts) : '';
        const css = [faces, rewriteSkinUrls(result.scoped, id)].filter(Boolean).join(String.fromCharCode(10));

        return reply
            .type('text/css; charset=utf-8')
            .header('Cache-Control', 'no-cache')
            .header('X-Content-Type-Options', 'nosniff')
            .send(css);
    });

    /**
     * A skin's own files, read-only.
     *
     * Only what the install wrote is reachable: the served set is the media
     * index, not the folder, so a file dropped in by hand is not a way in. A
     * path that escapes answers 404 rather than 403 — a caller is not entitled
     * to learn what else is on the disk.
     */
    app.get('/api/skins/:id/media/*', async (request, reply) => {
        const { id } = idParams.parse(request.params);
        const rest = (request.params as Record<string, string>)['*'] ?? '';
        const declared = await declaredAssetPaths(id);
        const asset = await readSkinAsset(id, declared, rest);
        if (!asset) {
            throw notFound();
        }
        return reply
            .header('Cache-Control', 'private, max-age=3600')
            .header('X-Content-Type-Options', 'nosniff')
            .type(asset.contentType)
            .send(asset.data);
    });

    app.get('/api/skins/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        const skin = await getSkin(id);
        if (!skin) {
            throw notFound();
        }
        return { skin };
    });

    /**
     * A skin as a `.catcup`, ready to install somewhere else.
     *
     * Written here rather than in the browser because a `.catcup` is a ZIP and
     * `fflate` is a server dependency: a second ZIP implementation on the
     * client would be a second thing that has to agree with the reader about
     * where `manifest.json` goes.
     *
     * What goes in is the stored manifest plus the stylesheet and media the
     * install wrote — the same two things a package is allowed to carry. Their
     * paths are unchanged, so `css` and `assets` in the manifest still name
     * entries the archive contains, and the file re-imports through
     * `POST /api/skins/import` to the same skin.
     */
    app.get('/api/skins/:id/export', async (request, reply) => {
        const { id } = idParams.parse(request.params);
        const skin = await getSkin(id);
        if (!skin) {
            throw notFound();
        }

        const files: ArchiveBuildEntry[] = [];
        const css = await readSkinCssFile(id);
        if (css !== null) {
            // The stored sheet is already scoped and already checked — it is
            // what the app loaded — so it is written back as it stands. Running
            // it through the checker again would scope it a second time and
            // refuse the wrapper this install put there itself.
            files.push({ path: skin.css ?? 'skin.css', data: css });
        }
        const media = await readSkinMedia(id);
        for (const asset of media) {
            files.push({ path: asset.path, data: asset.bytes });
        }
        if (skin.assets && media.length > 0) {
            // The index is rebuilt from what the install recorded, not kept as
            // an entry of its own: the install never stored it, and the ids and
            // types it holds are the part of the package a file name cannot
            // supply. Written last so every path it names is already in the zip.
            const index = Object.fromEntries(media.map((asset) => [asset.id, { type: asset.type, path: asset.path }]));
            files.push({ path: skin.assets, data: `${JSON.stringify({ media: index }, null, 4)}\n` });
        }

        const archive = buildArchive(skin, files);
        const fileName = `${skinExportName(skin)}.catcup`;
        return reply
            .header('Content-Type', 'application/zip')
            .header('Content-Disposition', `attachment; filename="${fileName}"`)
            .header('Cache-Control', 'no-store')
            .send(archive);
    });

    app.put('/api/skins/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        const body = request.body as { manifest?: unknown } | undefined;
        const manifest = body?.manifest;
        if (!manifest || typeof manifest !== 'object') {
            throw badRequest('A skin is installed from its manifest');
        }
        // The id in the URL and the id in the manifest have to agree, or a
        // request could write one skin's values under another's name and the
        // selection would silently point at the wrong file.
        //
        // The stylesheet and media are not sent with a manifest, so they are
        // left as they are: this route edits what a skin says, and a skin that
        // ships a stylesheet keeps it when its tokens change.
        const parsed = await installSkin(manifest);
        if (parsed.id !== id) {
            throw badRequest('The manifest id does not match the id it was sent as');
        }
        return { skin: parsed };
    });

    app.delete('/api/skins/:id', async (request) => {
        const { id } = idParams.parse(request.params);
        return { removed: await removeSkin(id) };
    });

    /**
     * Install from a file a person has on disk.
     *
     * Accepts a `.catcup` holding a `catcup.skin` manifest, or a bare
     * `manifest.json` — the same JSON, so the two paths agree about what a skin
     * is and a person who has not read RFC 0007 can still bring one. What makes
     * it a container is the ZIP signature, not the file extension: an archive
     * renamed to `.json` is read as an archive, and JSON renamed to `.catcup` is
     * read as JSON.
     */
    app.post(
        '/api/skins/import',
        {
            // The global multipart limit is sized for a card upload. A package may
            // legitimately be larger — the archive reader's total cap governs it —
            // so without this a valid skin would be refused by the upload layer
            // before the reader ever saw it. Derived rather than repeated.
            bodyLimit: MAX_ARCHIVE_UPLOAD_BYTES,
        },
        async (request) => {
            for await (const part of request.parts()) {
                if (part.type !== 'file') {
                    continue;
                }
                const buffer = await part.toBuffer();
                const fileName = part.filename ?? 'skin';

                if (looksLikeArchive(buffer)) {
                    // A package that is not a skin, uses a format this build
                    // does not read, or has no manifest is a *request* problem
                    // rather than a server fault, so its message reaches the
                    // person instead of becoming "Internal server error".
                    // `parsePack` writes those messages for exactly this reason.
                    let pack: ReturnType<typeof parsePack>;
                    try {
                        pack = parsePack(buffer);
                    } catch (error) {
                        throw badRequest(error instanceof Error ? error.message : 'That package could not be read.');
                    }
                    if (pack.kind !== 'skin') {
                        throw badRequest('That package is not a skin');
                    }
                    return { skin: await installSkin(pack.manifest, pack.css, pack.assets), fileName };
                }

                let raw: unknown;
                try {
                    raw = JSON.parse(buffer.toString('utf8'));
                } catch {
                    throw badRequest(`${fileName} is neither a .catcup package nor valid JSON.`);
                }
                return { skin: await installSkin(raw), fileName };
            }
            throw badRequest('No file was uploaded');
        },
    );
}
