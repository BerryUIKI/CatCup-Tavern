import { mkdir, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
    GAME_PACK_FIELD_KEYS,
    type GameContentFile,
    type GamePackFieldNote,
    type GameStateDeclaration,
    type GameTaskDefinition,
    type GameToolsFile,
    type GameView,
} from '@catcup/shared';

import { engineRefusal } from '../game/engine.js';
import { formatProblem, type PackProblem, resolveGame } from '../game/resolve.js';
import { looksLikeArchive, type ParsedGamePack, parsePack } from '../packs/catcup.js';
import { readJsonFile, writeJsonFile } from './jsonFile.js';
import { withFileLock } from './mutex.js';
import { declaredMediaAssets, declaredMediaPaths, readDeclaredAsset, writePackAssets } from './packMedia.js';
import { assertSimpleName, paths, resolveInside } from './paths.js';

/**
 * Installed game packs, unpacked under the profile.
 *
 * A pack is read many times per turn — every view render, every media lookup —
 * so it is unpacked once at install rather than inflated from a ZIP each time.
 * The folder is the archive's contents, which also makes it a thing a person can
 * open and read; beside it, `pack.json`, is the host's own record of what that
 * install meant: the resolved declarations, so a render is one file read rather
 * than a walk over the manifest.
 *
 * **Installing is atomic.** The archive is written to a sibling temporary
 * folder and renamed into place only after every file has been read and every
 * reference resolved, so a package that fails half way through leaves the pack
 * that was already installed untouched rather than a mixture of two.
 */

/** The host's record of one install. Not a pack member; written here. */
const RECORD_FILE = 'pack.json';

function packDirectory(id: string): string {
    assertSimpleName(id);
    return resolveInside(paths.packs, id);
}

function packMediaDirectory(id: string): string {
    assertSimpleName(id);
    return resolveInside(paths.packs, `${id}.media`);
}

/** One installed pack, as a list row and a render need it. */
export interface InstalledPack {
    id: string;
    name: string;
    version: string;
    namespace: string;
    description?: string;
    installedAt: string;
    /** The pack's declarations, already resolved against each other. */
    state: Record<string, GameStateDeclaration>;
    tools: GameToolsFile['tools'];
    views: { main: string; views: Record<string, GameView> };
    /** Each content file, in the order the manifest lists them. */
    content: Array<{ path: string; body: GameContentFile }>;
    mediaIndex: string | null;
    assetCount: number;
    /** Every entity, flattened, with the file it came from. */
    entityCount: number;
}

/** The record an install writes, which is the shape `InstalledPack` reads back. */
type PackRecord = Omit<InstalledPack, 'assetCount' | 'entityCount'> & {
    format: 'catcup.packRecord';
    formatVersion: 1;
    assetCount: number;
    entityCount: number;
};

/** A pack this build refuses, with the reasons an author can act on. */
export class PackRejectedError extends Error {
    constructor(
        message: string,
        readonly problems: PackProblem[] = [],
    ) {
        super(message);
        this.name = 'PackRejectedError';
    }
}

/** What an install would do, without writing anything. */
export interface PackPreview {
    pack: ParsedGamePack;
    /** A pack already installed under this id, if there is one. */
    existing: { id: string; version: string } | null;
    /** Every way this pack would load cleanly and then do nothing. */
    problems: PackProblem[];
    notes: GamePackFieldNote[];
    /** How many entities and assets an install would write. */
    entityCount: number;
    assetCount: number;
}

/**
 * Read an archive and say what installing it would mean.
 *
 * The review sheet needs the manifest, its counts and every problem **before**
 * anything is written, and `POST /api/game-packs/import` answers with this
 * first — the same function installing then uses, so what the sheet shows is
 * what the install does.
 */
export async function previewPack(buffer: Buffer): Promise<PackPreview> {
    if (!looksLikeArchive(buffer)) {
        throw new PackRejectedError('A game pack is a .catcup file. That file is not an archive.');
    }
    const pack = parsePack(buffer);
    if (pack.kind !== 'game') {
        throw new PackRejectedError(
            pack.kind === 'skin'
                ? 'That package is a skin. Install it from Settings → Appearance.'
                : 'That package is a character card. Open it from the library’s Import button.',
        );
    }
    // `engine.min` is an install check rather than a later surprise: a pack
    // written against a newer host may use a field this build does not have,
    // and both versions belong in the message either way.
    const refusal = engineRefusal(pack.manifest.engine);
    if (refusal) {
        throw new PackRejectedError(refusal);
    }

    const { resolved, problems } = resolveGame({
        manifest: pack.manifest,
        state: pack.state.keys,
        tools: pack.tools?.tools ?? null,
        content: pack.content.map((body, index) => ({
            file: pack.manifest.content[index] ?? `content[${index}]`,
            body,
        })),
        viewsFile: pack.viewsFile,
        views: pack.views,
        mediaIds: pack.assets.map((asset) => asset.id),
    });

    return {
        pack,
        existing: await installedHeader(pack.manifest.id),
        problems,
        notes: fieldNotes(pack),
        entityCount: resolved?.entities.length ?? pack.content.reduce((total, file) => total + file.entities.length, 0),
        assetCount: pack.assets.length,
    };
}

function fieldNotes(pack: ParsedGamePack): GamePackFieldNote[] {
    const notes: GamePackFieldNote[] = [];
    const fieldPath = (parent: string, key: string) =>
        /^[A-Za-z_$][\w$]*$/.test(key) ? (parent ? `${parent}.${key}` : key) : `${parent}[${JSON.stringify(key)}]`;
    const collect = (file: string, parent: string, value: object, known: readonly string[]) => {
        for (const key of Object.keys(value)) {
            if (!known.includes(key)) notes.push({ file, path: fieldPath(parent, key) });
        }
    };
    const taskNotes = (file: string, parent: string, task: GameTaskDefinition) => {
        collect(file, parent, task, GAME_PACK_FIELD_KEYS.task);
        task.children?.forEach((child, i) => {
            taskNotes(file, `${parent}.children[${i}]`, child);
        });
    };
    collect('manifest.json', '', pack.manifest, GAME_PACK_FIELD_KEYS.manifest);
    pack.content.forEach((body, i) => {
        const file = pack.manifest.content[i] ?? `content[${i}]`;
        body.entities.forEach((entity, j) => {
            const parent = `entities[${j}]`;
            collect(file, parent, entity, GAME_PACK_FIELD_KEYS.entity);
            entity.tasks.forEach((task, k) => {
                taskNotes(file, `${parent}.tasks[${k}]`, task);
            });
        });
    });
    if (pack.manifest.views && pack.viewsFile) {
        for (const [id, view] of Object.entries(pack.viewsFile.views)) {
            collect(pack.manifest.views, fieldPath('views', id), view, GAME_PACK_FIELD_KEYS.view);
        }
    }
    return notes;
}

/** The header of a pack already installed under an id, or `null`. */
async function installedHeader(id: string): Promise<{ id: string; version: string } | null> {
    const record = await readRecord(id);
    return record ? { id: record.id, version: record.version } : null;
}

async function readRecord(id: string): Promise<PackRecord | null> {
    let file: string;
    try {
        file = resolveInside(packDirectory(id), RECORD_FILE);
    } catch {
        return null;
    }
    const raw = await readJsonFile<unknown>(file, null).catch(() => null);
    if (!raw || typeof raw !== 'object') {
        return null;
    }
    const record = raw as Partial<PackRecord>;
    if (typeof record.id !== 'string' || typeof record.name !== 'string' || typeof record.version !== 'string') {
        return null;
    }
    if (!record.state || !record.views || !Array.isArray(record.content)) {
        return null;
    }
    return record as PackRecord;
}

/**
 * Install a package.
 *
 * `replace` is for a reinstall of the same id: a pack that is already
 * installed is otherwise refused, naming the version that is there, because
 * silently replacing one under a save is how a save stops meaning what it
 * meant. The route decides, so a person sees the choice.
 */
export async function installPack(pack: ParsedGamePack, options: { replace?: boolean } = {}): Promise<InstalledPack> {
    const { resolved, problems } = resolveGame({
        manifest: pack.manifest,
        state: pack.state.keys,
        tools: pack.tools?.tools ?? null,
        content: pack.content.map((body, index) => ({
            file: pack.manifest.content[index] ?? `content[${index}]`,
            body,
        })),
        viewsFile: pack.viewsFile,
        views: pack.views,
        mediaIds: pack.assets.map((asset) => asset.id),
    });
    if (!resolved) {
        throw new PackRejectedError(
            `The pack has ${problems.length} reference${problems.length === 1 ? '' : 's'} that cannot be resolved: ` +
                problems.map(formatProblem).join('; '),
            problems,
        );
    }

    const existing = await installedHeader(pack.manifest.id);
    if (existing && !options.replace) {
        throw new PackRejectedError(
            `"${pack.manifest.name}" is already installed at version ${existing.version}. ` +
                'Confirm the reinstall to take this version instead.',
        );
    }

    const id = pack.manifest.id;
    const target = packDirectory(id);
    // A sibling folder rather than a child: renaming a directory into a
    // directory is a merge on some platforms, and a merge would leave a file
    // from the previous version that this one does not carry.
    const staging = resolveInside(paths.packs, `.${id}.incoming`);
    await rm(staging, { recursive: true, force: true });
    await mkdir(staging, { recursive: true });

    const installedAt = new Date().toISOString();
    const record: PackRecord = {
        format: 'catcup.packRecord',
        formatVersion: 1,
        id,
        name: pack.manifest.name,
        version: pack.manifest.version,
        namespace: pack.manifest.namespace,
        ...(pack.manifest.description ? { description: pack.manifest.description } : {}),
        installedAt,
        state: pack.state.keys,
        tools: resolved.tools,
        views: resolved.views,
        content: pack.content.map((body, index) => ({
            path: pack.manifest.content[index] ?? `content[${index}]`,
            body,
        })),
        mediaIndex: pack.mediaIndex,
        assetCount: pack.assets.length,
        entityCount: resolved.entities.length,
    };

    try {
        for (const entry of pack.entries) {
            const destination = resolveInside(staging, entry.path);
            await mkdir(path.dirname(destination), { recursive: true });
            await writeFile(destination, entry.bytes);
        }
        // Written last, so a folder without a record is a folder this build
        // does not list rather than one it half-trusts.
        await writeJsonFile(path.join(staging, RECORD_FILE), record);

        await rm(target, { recursive: true, force: true });
        await rename(staging, target);
    } catch (error) {
        // Nothing was renamed into place, so the pack that was there — if the
        // failure came before the rename — is still exactly as it was.
        await rm(staging, { recursive: true, force: true }).catch(() => undefined);
        throw error;
    }

    // Media lives outside the pack folder, like a skin's: the pack folder is the
    // archive's own bytes, and the served set is a declaration the host wrote.
    await writePackAssets(packMediaDirectory(id), pack.assets);

    return record;
}

/** One installed pack, or `null`. */
export async function getPack(id: string): Promise<InstalledPack | null> {
    return readRecord(id);
}

/** Every installed pack, newest install first, skipping a folder that will not read. */
export async function listPacks(): Promise<InstalledPack[]> {
    let names: string[];
    try {
        names = await readdir(paths.packs);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return [];
        }
        throw error;
    }

    const packs: InstalledPack[] = [];
    for (const name of names) {
        // A staging or media folder is not an installed pack.
        if (name.startsWith('.') || name.endsWith('.media')) {
            continue;
        }
        const info = await stat(path.join(paths.packs, name)).catch(() => null);
        if (!info?.isDirectory()) {
            continue;
        }
        const pack = await readRecord(name).catch(() => null);
        if (pack) {
            packs.push(pack);
        }
    }
    return packs.sort((left, right) => right.installedAt.localeCompare(left.installedAt));
}

/** Remove a pack and its media. Returns whether there was one. */
export async function removePack(id: string): Promise<boolean> {
    const directory = packDirectory(id);
    return withFileLock(directory, async () => {
        const existed = (await readRecord(id)) !== null;
        await rm(directory, { recursive: true, force: true });
        await rm(packMediaDirectory(id), { recursive: true, force: true });
        return existed;
    });
}

/** The media paths this install declared for serving. */
export async function packMediaPaths(id: string): Promise<string[]> {
    return declaredMediaPaths(packMediaDirectory(id));
}

/** One media file, if this install declared it. */
export async function readPackMedia(
    id: string,
    relativePath: string,
): Promise<{ data: Buffer; contentType: string } | null> {
    return readDeclaredAsset(packMediaDirectory(id), await packMediaPaths(id), relativePath);
}

/**
 * A pack's media index as id → path, which is what a client needs to turn an
 * `entity.media` id into a URL. Empty when the pack ships no media.
 */
export async function gamePackMedia(id: string): Promise<Record<string, string>> {
    const assets = await declaredMediaAssets(packMediaDirectory(id));
    return Object.fromEntries(assets.map((asset) => [asset.id, asset.path]));
}

/** Whether a pack ships media at all, for a route that has nothing to serve. */
export async function packAssetCount(id: string): Promise<number> {
    return (await declaredMediaAssets(packMediaDirectory(id))).length;
}

/** Re-exported so a caller that only has a buffer does not import the reader as well. */
export { looksLikeArchive };
