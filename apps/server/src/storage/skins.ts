import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';

import { isRecord, type SkinManifest, skinManifestSchema } from '@catcup/shared';

import { readJsonFile, readTextFile, writeJsonFile, writeTextFile } from './jsonFile.js';
import { withFileLock } from './mutex.js';
import { paths } from './paths.js';
import {
    type DeclaredAsset,
    declaredAssetPaths,
    declaredAssets,
    readSkinAsset,
    removeSkinAssets,
    type SkinAsset,
    writeSkinAssets,
} from './skinAssets.js';

/**
 * Installed skins, one loose file each, in a folder beside the profile.
 *
 * A skin is a file a person brings and may edit, so it is stored as **the
 * manifest it arrived as** rather than flattened into settings. That is what
 * makes editing a skin's JSON reach the theme on the next read, and it is why
 * the selection stores an id rather than a copy of the values.
 *
 * One file per skin rather than one list: a skin is installed and removed
 * independently, a broken one is a broken file rather than a broken list, and
 * the folder is small enough that reading all of them is cheap.
 */

function skinFile(id: string): string {
    // `id` comes from a manifest, which caps it at 120 characters and requires
    // it non-empty; `assertSimpleName` is not used here because a skin id may
    // carry a space and this is a directory we create rather than one a caller
    // navigates. The traversal check is the same one every storage path uses.
    if (!isValidSkinId(id)) {
        throw new Error('Invalid skin id');
    }
    return path.join(paths.skins, `${id}.json`);
}

function isValidSkinId(id: string): boolean {
    if (!id || id === '.' || id === '..') {
        return false;
    }
    for (const character of id) {
        const code = character.codePointAt(0) ?? 0;
        // A control character or a path separator would let an id address
        // something other than the one file it names.
        if (code < 0x20 || code === 0x7f || character === '/' || character === String.fromCharCode(92)) {
            return false;
        }
    }
    return true;
}

function skinCssFile(id: string): string {
    // Same validation as `skinFile`, for the same reason: this is a path built
    // from a manifest, not one a caller navigates.
    if (!isValidSkinId(id)) {
        throw new Error('Invalid skin id');
    }
    return path.join(paths.skins, `${id}.css`);
}

/** Every installed skin, newest write last, skipping any file that will not parse. */
export async function listSkins(): Promise<SkinManifest[]> {
    const directory = paths.skins;
    let names: string[];
    try {
        names = await readdir(directory);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return [];
        }
        throw error;
    }

    const skins: SkinManifest[] = [];
    for (const name of names.sort()) {
        if (!name.endsWith('.json')) {
            continue;
        }
        const raw = await readJsonFile<unknown>(path.join(directory, name), null);
        if (!isRecord(raw)) {
            continue;
        }
        const parsed = skinManifestSchema.safeParse(raw);
        // A skin that no longer validates — edited by hand into a shape the
        // format does not allow — is skipped rather than crashing the list. Its
        // file stays, so the author can see what they have.
        if (parsed.success) {
            skins.push(parsed.data);
        }
    }
    return skins;
}

/** One installed skin, or `null`. */
export async function getSkin(id: string): Promise<SkinManifest | null> {
    const raw = await readJsonFile<unknown>(skinFile(id), null);
    if (!isRecord(raw)) {
        return null;
    }
    const parsed = skinManifestSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
}

/**
 * Install a skin from a manifest the client already validated.
 *
 * Validated again here rather than trusted: the route is reachable by anything
 * that can speak HTTP, and a manifest is the one thing a skin's whole behaviour
 * is derived from.
 *
 * `css` and `assets` default to keeping what is already stored rather than to
 * "none". Three different callers write a manifest and two of them cannot carry
 * a file: the editor saves tokens and knows nothing of the skin's stylesheet,
 * and a bare `manifest.json` in the installer has no archive to read one out
 * of. Deleting on the omitted argument meant editing a skin that ships a
 * stylesheet removed the stylesheet — the edit succeeded and the skin quietly
 * became a different one. `null` and `[]` still mean "remove", because the pack
 * reader passes exactly those when the package carries none.
 *
 * Keeping the *files* is not enough, and that is the second half of the same
 * bug: a manifest also says whether it has a stylesheet and where its media
 * index is. A caller that sends tokens alone leaves `css` and `assets` out of
 * the manifest it sends, so writing that manifest verbatim left the sheet on
 * disk but undeclared — served, yet invisible to `hasCss`, and exported as an
 * orphan the re-import would drop. An omitted declaration is therefore carried
 * forward from the manifest already stored, for exactly the same reason an
 * omitted file is.
 */
export async function installSkin(manifest: unknown, css?: string | null, assets?: SkinAsset[]): Promise<SkinManifest> {
    const parsed = skinManifestSchema.parse(manifest);
    const previous = css === undefined || assets === undefined ? await getSkin(parsed.id) : null;
    const merged: SkinManifest = {
        ...parsed,
        ...(parsed.css === undefined && previous?.css !== undefined ? { css: previous.css } : {}),
        ...(parsed.assets === undefined && previous?.assets !== undefined ? { assets: previous.assets } : {}),
    };
    await withFileLock(skinFile(merged.id), async () => {
        await writeJsonFile(skinFile(merged.id), merged);
        // The stylesheet lives beside the manifest rather than inside it: it is
        // a document the browser inserts, not data the app reads, and putting a
        // whole sheet in a JSON string would make the manifest unreadable by the
        // person editing it.
        if (css !== undefined) {
            const sheet = skinCssFile(merged.id);
            if (css) {
                await writeTextFile(sheet, css);
            } else {
                await rm(sheet, { force: true });
            }
        }
        if (assets !== undefined) {
            await writeSkinAssets(merged.id, assets);
        }
    });
    return merged;
}

/** One file an export carries, with the declaration it was installed under. */
export interface SkinMediaFile extends DeclaredAsset {
    bytes: Uint8Array;
}

/**
 * A skin's media, as the export needs it: the declaration's ids and types, and
 * each file's bytes.
 *
 * Read through the same declaration the media route serves from, so an export
 * can only ever carry what the install wrote — a file dropped into the folder
 * by hand stays there.
 */
export async function readSkinMedia(id: string): Promise<SkinMediaFile[]> {
    const declared = await declaredAssetPaths(id);
    const media: SkinMediaFile[] = [];
    const byPath = new Map((await declaredAssets(id)).map((asset) => [asset.path, asset]));
    for (const path of declared) {
        const asset = await readSkinAsset(id, declared, path);
        if (!asset) {
            continue;
        }
        const declaration = byPath.get(path);
        // A skin installed before the declaration recorded ids keeps its files
        // and loses the index entry. Inventing an id would rename an asset the
        // skin's stylesheet still refers to by path.
        if (declaration) {
            media.push({ ...declaration, bytes: new Uint8Array(asset.data) });
        }
    }
    return media;
}

/** The checked, scoped stylesheet of an installed skin, or `null`. */
export async function readSkinCssFile(id: string): Promise<string | null> {
    return readTextFile(skinCssFile(id));
}

/** Remove a skin's file. Returns whether there was one. */
export async function removeSkin(id: string): Promise<boolean> {
    const file = skinFile(id);
    return withFileLock(file, async () => {
        try {
            await rm(file);
            await rm(skinCssFile(id), { force: true });
            await removeSkinAssets(id);
            return true;
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
                return false;
            }
            throw error;
        }
    });
}
