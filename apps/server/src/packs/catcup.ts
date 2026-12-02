import {
    checkSkinCss,
    type GameContentFile,
    type GameManifest,
    type GameStateFile,
    type GameToolsFile,
    type GameView,
    type GameViewsFile,
    gameContentFileSchema,
    gameManifestSchema,
    gameStateFileSchema,
    gameToolsFileSchema,
    gameViewsFileSchema,
    gameViewsOf,
    isRecord,
    type SkinManifest,
    skinManifestSchema,
} from '@catcup/shared';
import type { z } from 'zod';
import { type PackAsset, readMediaAssets } from '../storage/packMedia.js';
import { readSkinAssets, type SkinAsset } from '../storage/skinAssets.js';
import { type ArchiveEntry, entryText, findEntry, looksGzipped, readArchive } from './archive.js';
/**
 * One container, many formats: the `.catcup` reader.
 *
 * See `docs/RFC/0007-skins-and-packs.md`. The extension says nothing; the
 * archive's `manifest.json` says everything. That is what lets a person keep
 * one file type and still get a card, a skin or a game back, and it is why this
 * module is the only place that decides what a file is.
 */

/** The formats this build reads. A `format` outside this list is refused by name. */
export const KNOWN_FORMATS = ['catcup.card', 'catcup.skin', 'catcup.game'] as const;
export type KnownFormat = (typeof KNOWN_FORMATS)[number];

/** A manifest this build cannot read, with enough detail to act on. */
export class UnknownFormatError extends Error {
    constructor(
        readonly format: string,
        readonly version: unknown,
    ) {
        super(
            `This file is a "${format}" package${
                typeof version === 'number' ? ` (format version ${version})` : ''
            }. This build reads: ${KNOWN_FORMATS.join(', ')}.`,
        );
    }
}

/** The manifest's shared header, as every format carries it. */
export interface PackHeader {
    format: KnownFormat;
    formatVersion: number;
    id: string;
    name: string;
    version: string;
    namespace?: string;
    engine?: { min?: string };
    author?: string;
    license?: string;
    preview?: string;
}

export interface ParsedSkinPack {
    kind: 'skin';
    header: PackHeader;
    manifest: SkinManifest;
    /** The checked stylesheet, already scoped — or `null` when the skin ships none. */
    css: string | null;
    /** The assets the skin declares, read and type-checked. */
    assets: SkinAsset[];
    /** Every entry this reader validated, so a later feature can read CSS or fonts. */
    entries: ArchiveEntry[];
}

export type ParsedPack = ParsedSkinPack | ParsedGamePack;

/**
 * A `catcup.game` package, read and checked but not installed.
 *
 * Everything a pack names has been resolved against the archive here: the
 * state declarations, the tools, the views, every content file and every media
 * id. A file the manifest names and the archive does not carry fails at this
 * point, while the person still has the file they picked, rather than at the
 * first task that wanted it.
 */
export interface ParsedGamePack {
    kind: 'game';
    header: PackHeader;
    manifest: GameManifest;
    state: GameStateFile;
    tools: GameToolsFile | null;
    views: { main: string; views: Record<string, GameView> };
    /** `views.json` as the package wrote it, or `null` when it ships none. */
    viewsFile: GameViewsFile | null;
    /** Each content file, in the order the manifest lists them. */
    content: GameContentFile[];
    /** The media this install will write, already type-checked. */
    assets: PackAsset[];
    /** `media/index.json`'s path, when the pack carries one. */
    mediaIndex: string | null;
    entries: ArchiveEntry[];
}

/** The manifest path, which is the only entry read before the rest is trusted. */
const MANIFEST = 'manifest.json';

/** A manifest larger than this is not a manifest. */
const MAX_MANIFEST_BYTES = 10 * 1024 * 1024;

function readHeader(raw: unknown): PackHeader {
    if (!isRecord(raw)) {
        throw new Error('The package has no manifest.json at its root');
    }
    if (typeof raw.format !== 'string' || !raw.format) {
        throw new Error('manifest.json does not say what kind of package this is (missing "format")');
    }
    if (!(KNOWN_FORMATS as readonly string[]).includes(raw.format)) {
        throw new UnknownFormatError(raw.format, raw.formatVersion);
    }
    const format = raw.format as KnownFormat;

    // `formatVersion` is the compatibility contract: a version this build has
    // never published is refused rather than half-read.
    const formatVersion = typeof raw.formatVersion === 'number' ? raw.formatVersion : 0;
    if (formatVersion !== 1) {
        throw new UnknownFormatError(format, raw.formatVersion);
    }

    if (typeof raw.id !== 'string' || !raw.id.trim()) {
        throw new Error('manifest.json needs an "id"');
    }
    if (typeof raw.name !== 'string' || !raw.name.trim()) {
        throw new Error('manifest.json needs a "name"');
    }

    return {
        format,
        formatVersion,
        id: raw.id,
        name: raw.name,
        version: typeof raw.version === 'string' ? raw.version : '1.0.0',
        ...(typeof raw.namespace === 'string' ? { namespace: raw.namespace } : {}),
        ...(isRecord(raw.engine) && typeof raw.engine.min === 'string' ? { engine: { min: raw.engine.min } } : {}),
        ...(typeof raw.author === 'string' ? { author: raw.author } : {}),
        ...(typeof raw.license === 'string' ? { license: raw.license } : {}),
        ...(typeof raw.preview === 'string' ? { preview: raw.preview } : {}),
    };
}

/**
 * Read a `.catcup` and say what it is.
 *
 * Only `manifest.json` is read first; the rest of the archive is not interpreted
 * until the header validates. A package at the size cap with a broken manifest
 * therefore costs one entry rather than the whole archive — and, more
 * importantly, a package cannot influence what this build does before it is
 * known to be a format we read.
 */
export function parsePack(buffer: Buffer | Uint8Array): ParsedPack {
    // `readArchive` already throws a typed error for each failure it owns, so
    // it is not wrapped: a caller that wants to tell "too large" from "not a
    // ZIP" can, and the message a person sees is the one written for them.
    const entries: ArchiveEntry[] = readArchive(buffer);

    const manifestEntry = findEntry(entries, MANIFEST);
    if (!manifestEntry) {
        throw new Error(
            'The package has no manifest.json at its root. A .catcup needs one; a card package from before this format did is opened with the card importer instead.',
        );
    }
    if (manifestEntry.bytes.byteLength > MAX_MANIFEST_BYTES) {
        throw new Error('The package’s manifest.json is too large');
    }

    let raw: unknown;
    try {
        raw = JSON.parse(entryText(manifestEntry));
    } catch {
        throw new Error('The package’s manifest.json is not valid JSON');
    }

    const header = readHeader(raw);

    if (header.format === 'catcup.skin') {
        const parsed = skinManifestSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            const where = issue?.path.join('.') || 'manifest';
            throw new Error(`manifest.json ${where}: ${issue?.message ?? 'is not valid'}`);
        }
        // A stylesheet is checked here rather than at install: the manifest
        // says a `css` file is part of the skin, so a sheet that is refused is
        // a package that will not install, and the person hears about it while
        // the file they picked is still in front of them.
        // Assets are read and type-checked here for the same reason the
        // stylesheet is: a package that names a file it does not carry should
        // be refused while the person still has the file they picked.
        const assets = readSkinAssets(parsed.data, entries);
        return {
            kind: 'skin',
            header,
            manifest: parsed.data,
            css: readSkinCss(parsed.data, entries),
            assets,
            entries,
        };
    }

    if (header.format === 'catcup.game') {
        return readGamePack(raw, header, entries);
    }

    // `catcup.card` is the legacy layout: a `card.json` this build already
    // imports through the character route. It is recognised here so a person is
    // told to use that path rather than shown "unknown format".
    throw new Error(
        'This is a character card package. Open it from the library’s Import button instead of the skin installer.',
    );
}

/**
 * Read and check a skin's stylesheet.
 *
 * Returns the sheet **as the author wrote it, checked but not wrapped**: the
 * stored file is a package member, and a package member has to be what goes
 * back into an export. Scoping is a load-time concern — `GET /api/skins/:id/css`
 * wraps the sheet and rewrites its `url()`s when it serves it — so doing it
 * here as well would both double-wrap the rules and leave an export carrying a
 * stylesheet the author never wrote.
 *
 * A refusal is thrown with the file, line and reason, so the message an author
 * gets names the thing they have to change.
 */
function readSkinCss(manifest: SkinManifest, entries: ArchiveEntry[]): string | null {
    if (!manifest.css) {
        return null;
    }
    const entry = findEntry(entries, manifest.css);
    if (!entry) {
        throw new Error(`The skin names "${manifest.css}" as its stylesheet, but the package does not contain it.`);
    }

    const source = entryText(entry);
    const result = checkSkinCss(source);
    if (result.problems.length > 0) {
        const first = result.problems[0];
        const more = result.problems.length > 1 ? ` (and ${result.problems.length - 1} more)` : '';
        throw new Error(`${manifest.css}, line ${first?.line ?? 1}: ${first?.message ?? 'is not valid CSS'}${more}`);
    }
    return result.scoped ? source : null;
}

/**
 * Whether a buffer is a package this build can open.
 *
 * A ZIP is the container; a gzip of one is the same package as most tools and
 * upload paths will hand it over, and `readArchive` expands it. Both are
 * accepted here so the "not an archive" refusal is reserved for files that are
 * genuinely not one, rather than for a person who compressed their package.
 */
export function looksLikeArchive(buffer: Buffer): boolean {
    return isZip(buffer) || looksGzipped(buffer);
}

/** Whether a buffer starts like a ZIP. */
function isZip(buffer: Buffer): boolean {
    return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
}

/**
 * Read one entry the manifest names, or say which file is missing.
 *
 * RFC 0007's install path verifies every referenced file **before** writing
 * anything, and the message an author gets is what makes that useful: naming
 * the manifest field and the path together is the difference between "invalid
 * pack" and a one-line fix.
 */
function requireEntry(entries: ArchiveEntry[], named: string, field: string): ArchiveEntry {
    const entry = findEntry(entries, named);
    if (!entry) {
        throw new Error(`manifest.json ${field} names "${named}", which the package does not contain.`);
    }
    return entry;
}

/** Parse one JSON entry, naming the file and the field it came from when it will not parse. */
function readJsonEntry(entry: ArchiveEntry, what: string): unknown {
    try {
        return JSON.parse(entryText(entry));
    } catch {
        throw new Error(`${entry.path} is not valid JSON (${what}).`);
    }
}

/** Parse a named file against a schema, naming the file, the field and the reason. */
function parseEntry<Output>(
    entry: ArchiveEntry,
    schema: { safeParse: (value: unknown) => z.ZodSafeParseResult<Output> },
): Output {
    const parsed = schema.safeParse(readJsonEntry(entry, entry.path));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const where = issue && issue.path.length > 0 ? `.${issue.path.map(String).join('.')}` : '';
        throw new Error(`${entry.path}${where}: ${issue?.message ?? 'is not valid'}`);
    }
    return parsed.data;
}

/**
 * Read a `catcup.game` package.
 *
 * Everything the manifest points at is resolved here, in the manifest's own
 * order, so a refusal names the field as well as the file. The checks stop at
 * "does this file exist and does it have the shape the format declares"; what
 * the declarations *mean* — that a tool's effect names a declared key, that a
 * task's requirement names a task — is `game/install.ts`'s job, because that is
 * where the whole pack is in hand at once.
 */
function readGamePack(raw: unknown, header: PackHeader, entries: ArchiveEntry[]): ParsedGamePack {
    const parsed = gameManifestSchema.safeParse(raw);
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const where = issue?.path.join('.') || 'manifest';
        throw new Error(`manifest.json ${where}: ${issue?.message ?? 'is not valid'}`);
    }
    const manifest = parsed.data;

    const state = parseEntry<GameStateFile>(requireEntry(entries, manifest.state, 'state'), gameStateFileSchema);
    if (Object.keys(state.keys).length === 0) {
        throw new Error(`${manifest.state} declares no keys, so nothing could be stored in a save.`);
    }

    const tools = manifest.tools
        ? parseEntry<GameToolsFile>(requireEntry(entries, manifest.tools, 'tools'), gameToolsFileSchema)
        : null;

    // `views.json` is optional and so is a `main` inside it: `gameViewsOf`
    // supplies the fallback a minimal pack gets, so a package with only content
    // still opens on something rather than on a blank pane.
    const viewsFile = manifest.views
        ? parseEntry<GameViewsFile>(requireEntry(entries, manifest.views, 'views'), gameViewsFileSchema)
        : null;
    const views = gameViewsOf(viewsFile, manifest.content);

    const content = manifest.content.map((file, index) =>
        parseEntry<GameContentFile>(requireEntry(entries, file, `content[${index}]`), gameContentFileSchema),
    );

    // Every media id is verified against the archive, so a missing file fails
    // the install rather than the first task that needed it.
    const assets = manifest.media ? readMediaAssets(entries, manifest.media, 'game') : [];

    return {
        kind: 'game',
        header,
        manifest,
        state,
        tools,
        views,
        viewsFile,
        content,
        assets,
        mediaIndex: manifest.media ?? null,
        entries,
    };
}
