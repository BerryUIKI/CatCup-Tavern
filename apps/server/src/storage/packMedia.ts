import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isRecord } from '@catcup/shared';

import { type ArchiveEntry, entryText, findEntry } from '../packs/archive.js';
import { resolveInside } from './paths.js';

/**
 * The media a pack carries, and the rules every pack kind shares.
 *
 * RFC 0007 §`media` gives every format the same promise: the pack's own files
 * are served read-only from that one pack's folder, the loader verifies at
 * install that every id the index names exists, and a file the index does not
 * name is not reachable. A skin and a game differ only in where their folder
 * lives and what they call the index, so the rules live here once.
 *
 * The declaration file is written before the assets, so a crash halfway through
 * an install leaves a folder the host will not serve rather than one it
 * half-trusts.
 */

/** The three things a pack may carry, because those are the three it can use. */
export const PACK_MEDIA_TYPES = ['image', 'audio', 'font'] as const;
export type PackMediaType = (typeof PACK_MEDIA_TYPES)[number];

/**
 * Content types the host will speak, by extension.
 *
 * Anything else is refused at install rather than left to a browser: with
 * `nosniff` on, a browser left to guess from an unknown extension guesses
 * wrong, and the failure arrives as a broken image with no reason attached.
 */
const CONTENT_TYPES: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    avif: 'image/avif',
    svg: 'image/svg+xml',
    ogg: 'audio/ogg',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    flac: 'audio/flac',
    woff2: 'font/woff2',
};

/** The content type for one archived file, or `null` for one the host cannot speak. */
export function packContentType(filePath: string): string | null {
    return CONTENT_TYPES[path.extname(filePath).slice(1).toLowerCase()] ?? null;
}

/** The extensions a pack may carry, for a message that tells an author what to do. */
export function packMediaExtensions(): string[] {
    return Object.keys(CONTENT_TYPES);
}

/** One declared asset, resolved against the archive. */
export interface PackAsset {
    /** What the index calls it. */
    id: string;
    type: PackMediaType;
    /** Archive-relative path, already validated by the reader. */
    path: string;
    contentType: string;
    bytes: Uint8Array;
}

/** A `media/index.json`, as any pack kind writes it. */
interface MediaIndex {
    media?: Record<string, { type?: unknown; path?: unknown; [key: string]: unknown }>;
}

/**
 * Read the assets an index declares, resolving each against the archive.
 *
 * `label` is what the pack kind calls itself in a message — `skin`, `game` —
 * so an author is told which of their files has the problem rather than which
 * generic concept does.
 *
 * Every failure here is an install failure on purpose: a pack that names a file
 * it does not carry should be refused while the person still has the file they
 * picked, not at the first paint or task that wanted it.
 */
export function readMediaAssets(entries: ArchiveEntry[], indexPath: string, label: string): PackAsset[] {
    const indexEntry = findEntry(entries, indexPath);
    if (!indexEntry) {
        throw new Error(`The ${label} names "${indexPath}" as its media index, but the package does not contain it.`);
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(entryText(indexEntry));
    } catch {
        throw new Error(`${indexPath} is not valid JSON.`);
    }
    if (!isRecord(parsed)) {
        throw new Error(`${indexPath} needs a "media" object.`);
    }

    const index = parsed as MediaIndex;
    if (!index.media || !isRecord(index.media)) {
        throw new Error(`${indexPath} has no "media" object.`);
    }

    const assets: PackAsset[] = [];
    for (const [id, declaration] of Object.entries(index.media)) {
        if (!isRecord(declaration)) {
            throw new Error(`${indexPath}: "${id}" is not an object.`);
        }
        const type = declaration.type;
        if (typeof type !== 'string' || !(PACK_MEDIA_TYPES as readonly string[]).includes(type)) {
            throw new Error(`${indexPath}: "${id}" needs a type of ${PACK_MEDIA_TYPES.join(', ')}.`);
        }
        const mediaPath = declaration.path;
        if (typeof mediaPath !== 'string' || !mediaPath.trim()) {
            throw new Error(`${indexPath}: "${id}" needs a path.`);
        }

        const entry = findEntry(entries, mediaPath);
        if (!entry) {
            throw new Error(`${indexPath}: "${id}" names "${mediaPath}", which the package does not contain.`);
        }

        const contentType = packContentType(entry.path);
        if (!contentType) {
            const extension = path.extname(entry.path).slice(1).toLowerCase();
            throw new Error(
                `${indexPath}: "${id}" is a .${extension} file, which a ${label} cannot carry. Use one of: ${packMediaExtensions().join(
                    ', ',
                )}.`,
            );
        }

        assets.push({ id, type: type as PackMediaType, path: entry.path, contentType, bytes: entry.bytes });
    }

    return assets;
}

/** One asset as an install recorded it: enough to rebuild the media index. */
export interface DeclaredPackAsset {
    id: string;
    type: PackMediaType;
    path: string;
}

/** The file an install writes beside the assets, naming what may be served. */
const DECLARED_FILE = 'index.json';

interface Declaration {
    paths: string[];
    assets: DeclaredPackAsset[];
    /** Whatever else the pack kind needs to recover from the files: a skin's font families. */
    extra: Record<string, unknown>;
}

/**
 * Write a pack's assets under one directory, replacing what a previous install left.
 *
 * The declaration records what the index said — id, type and path — rather than
 * only the paths, because an export has to rebuild `media/index.json` and the
 * ids and types are the part of it a bare file name cannot supply.
 */
export async function writePackAssets(
    directory: string,
    assets: readonly PackAsset[],
    extra: Record<string, unknown> = {},
): Promise<void> {
    await rm(directory, { recursive: true, force: true });
    if (assets.length === 0) {
        return;
    }
    await mkdir(directory, { recursive: true });
    await writeFile(
        path.join(directory, DECLARED_FILE),
        JSON.stringify({
            paths: assets.map((asset) => asset.path),
            ...extra,
            assets: assets.map((asset) => ({ id: asset.id, type: asset.type, path: asset.path })),
        }),
    );
    for (const asset of assets) {
        const target = resolveInside(directory, asset.path);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, asset.bytes);
    }
}

/**
 * Read one served asset.
 *
 * `declared` is the list this install wrote, held the same way the manifest is:
 * a pack serves exactly the files its index names, so an asset dropped into the
 * folder by hand is not reachable. That is the difference between a folder the
 * host reads and a folder the host trusts.
 */
export async function readDeclaredAsset(
    directory: string,
    declared: readonly string[],
    relativePath: string,
): Promise<{ data: Buffer; contentType: string } | null> {
    const normalised = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!declared.includes(normalised)) {
        return null;
    }
    let target: string;
    try {
        target = resolveInside(directory, normalised);
    } catch {
        return null;
    }
    try {
        const data = await readFile(target);
        return {
            data,
            contentType: packContentType(normalised) ?? 'application/octet-stream',
        };
    } catch {
        return null;
    }
}

async function readDeclaration(directory: string): Promise<Declaration> {
    const raw = await readFile(path.join(directory, DECLARED_FILE), 'utf8').catch(() => null);
    if (!raw) {
        return { paths: [], assets: [], extra: {} };
    }
    try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const paths = Array.isArray(parsed.paths)
            ? parsed.paths.filter((entry): entry is string => typeof entry === 'string')
            : [];
        const assets: DeclaredPackAsset[] = [];
        if (Array.isArray(parsed.assets)) {
            for (const entry of parsed.assets) {
                if (!isRecord(entry)) {
                    continue;
                }
                if (
                    typeof entry.id === 'string' &&
                    typeof entry.path === 'string' &&
                    typeof entry.type === 'string' &&
                    (PACK_MEDIA_TYPES as readonly string[]).includes(entry.type)
                ) {
                    assets.push({ id: entry.id, type: entry.type as PackMediaType, path: entry.path });
                }
            }
        }
        const { paths: _paths, assets: _assets, ...extra } = parsed;
        return { paths, assets, extra };
    } catch {
        return { paths: [], assets: [], extra: {} };
    }
}

/** The paths this install declared. */
export async function declaredMediaPaths(directory: string): Promise<string[]> {
    return (await readDeclaration(directory)).paths;
}

/** The assets this install declared, with the id and type the index gave them. */
export async function declaredMediaAssets(directory: string): Promise<DeclaredPackAsset[]> {
    return (await readDeclaration(directory)).assets;
}

/** Everything the install recorded beyond the assets — a skin's font families, today. */
export async function declaredMediaExtra(directory: string): Promise<Record<string, unknown>> {
    return (await readDeclaration(directory)).extra;
}

/** Remove a pack's media folder. */
export async function removePackMedia(directory: string): Promise<void> {
    await rm(directory, { recursive: true, force: true });
}
