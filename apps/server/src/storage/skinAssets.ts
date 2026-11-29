import { readdir } from 'node:fs/promises';

import { type SkinManifest, skinFontFamily } from '@catcup/shared';

import type { ArchiveEntry } from '../packs/archive.js';
import {
    declaredMediaAssets,
    declaredMediaExtra,
    declaredMediaPaths,
    type PackAsset,
    readDeclaredAsset,
    readMediaAssets,
    removePackMedia,
    writePackAssets,
} from './packMedia.js';
import { paths, resolveInside } from './paths.js';

/**
 * A skin's own files: the images it paints with and the fonts it names.
 *
 * RFC 0007 §`media` says a pack carries its assets and the host serves them
 * read-only from that one pack's folder. The rules themselves live in
 * `packMedia.ts` because a game pack follows exactly the same ones; what is
 * here is the part a skin adds — the CSS family name derived from its id, which
 * is what turns `tokens.font` in a manifest into an `@font-face`.
 */

/** The three things a skin may carry, because those are the three it can use. */
export const SKIN_MEDIA_TYPES = ['image', 'audio', 'font'] as const;
export type SkinMediaType = (typeof SKIN_MEDIA_TYPES)[number];

/** One declared asset, resolved against the archive. */
export type SkinAsset = PackAsset;

/**
 * Read the assets a skin declares.
 *
 * The index is optional: a skin with only tokens and a stylesheet is the common
 * case, and requiring an empty `media/index.json` for it would be ceremony.
 */
export function readSkinAssets(manifest: SkinManifest, entries: ArchiveEntry[]): SkinAsset[] {
    if (!manifest.assets) {
        return [];
    }
    return readMediaAssets(entries, manifest.assets, 'skin');
}

/** Where one skin's assets live on disk. */
export function skinMediaDirectory(id: string): string {
    // `resolveInside` throws on a path that escapes the profile, so an id is
    // never trusted to be a file name even though the caller validated it.
    return resolveInside(paths.skins, `${id}.media`);
}

/** One asset as the install recorded it: enough to rebuild a media index. */
export interface DeclaredAsset {
    id: string;
    type: SkinMediaType;
    path: string;
}

/**
 * Write a skin's assets, replacing whatever a previous install left.
 *
 * The font families are recorded beside the assets, because the client has to
 * turn a `tokens.font` path into the family the `@font-face` uses, and that
 * mapping is derived from the skin and asset ids at install time.
 */
export async function writeSkinAssets(id: string, assets: SkinAsset[]): Promise<void> {
    await writePackAssets(skinMediaDirectory(id), assets, {
        fonts: Object.fromEntries(
            assets.filter((asset) => asset.type === 'font').map((asset) => [asset.path, skinFontFamily(id, asset.id)]),
        ),
    });
}

/** Read one served asset, if the install declared it. */
export async function readSkinAsset(
    id: string,
    declared: string[],
    relativePath: string,
): Promise<{ data: Buffer; contentType: string } | null> {
    return readDeclaredAsset(skinMediaDirectory(id), declared, relativePath);
}

/**
 * Archive path → the CSS family name the server declared for it.
 *
 * Read from the declaration `writeSkinAssets` wrote, so the client can turn a
 * `tokens.font` path into the family the `@font-face` actually uses without
 * re-deriving it from a media index it does not have.
 */
export async function declaredFontFamilies(id: string): Promise<Record<string, string>> {
    const extra = await declaredMediaExtra(skinMediaDirectory(id));
    const fonts = extra.fonts;
    if (!fonts || typeof fonts !== 'object') {
        return {};
    }
    const families: Record<string, string> = {};
    for (const [fontPath, family] of Object.entries(fonts as Record<string, unknown>)) {
        if (typeof family === 'string') {
            families[fontPath] = family;
        }
    }
    return families;
}

/**
 * The paths this install declared.
 *
 * Kept beside the assets rather than re-read from the archive: the archive is
 * not stored after install, and the served set must be what *this* install
 * wrote. A file put in the folder by hand is therefore not a way in.
 */
export async function declaredAssetPaths(id: string): Promise<string[]> {
    return declaredMediaPaths(skinMediaDirectory(id));
}

/** The assets this install declared, with the id and type the index gave them. */
export async function declaredAssets(id: string): Promise<DeclaredAsset[]> {
    return declaredMediaAssets(skinMediaDirectory(id));
}

/** Every file a skin's media folder holds, for a clean removal. */
export async function removeSkinAssets(id: string): Promise<void> {
    await removePackMedia(skinMediaDirectory(id));
}

/** Whether the folder exists, used only to keep a test honest. */
export async function skinAssetNames(id: string): Promise<string[]> {
    try {
        return await readdir(skinMediaDirectory(id));
    } catch {
        return [];
    }
}
