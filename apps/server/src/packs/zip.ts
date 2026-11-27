import { strToU8, type Zippable, zipSync } from 'fflate';

/**
 * The one way CatCup writes a ZIP.
 *
 * `archive.ts` beside this file is the reader; this is its counterpart, and it
 * exists for the same reason: `.catcup` is one container with several formats
 * in it, and a second writer with its own layout would produce files the
 * reader accepts and another client's does not.
 *
 * The order is deliberate. `manifest.json` is written first and the reader
 * reads it alone before trusting anything else, so the entry a person sees at
 * the top of the archive is also the entry that decides what the archive is.
 */

/** How a package names itself, and what the reader looks for first. */
export const MANIFEST_PATH = 'manifest.json';

export interface ArchiveBuildEntry {
    /** Archive-relative path. Already validated by the caller. */
    path: string;
    /** Text is written as UTF-8; bytes are stored as they are. */
    data: string | Uint8Array;
}

/**
 * Build a `.catcup` from its manifest and whatever the format carries.
 *
 * The manifest is pretty-printed with a trailing newline: it is a file a person
 * may open and edit by hand, and a one-line JSON is a file they will not.
 *
 * Assets are stored at level 0 rather than 6. A skin's pictures, fonts and
 * audio are already compressed — PNG, woff2, mp3 — so deflating them costs time
 * and buys a few bytes, and a font that is re-compressed is a font some readers
 * fail to parse.
 */
export function buildArchive(manifest: unknown, files: ArchiveBuildEntry[] = []): Buffer {
    const zip: Zippable = {
        [MANIFEST_PATH]: [strToU8(`${JSON.stringify(manifest, null, 4)}\n`), { level: 6 }],
    };
    for (const file of files) {
        zip[file.path] = [typeof file.data === 'string' ? strToU8(file.data) : new Uint8Array(file.data), { level: 0 }];
    }
    return Buffer.from(zipSync(zip, { level: 6 }));
}
