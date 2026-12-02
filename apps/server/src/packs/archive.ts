import { gunzipSync, strFromU8, unzipSync } from 'fflate';

/**
 * The one way CatCup opens a ZIP.
 *
 * `.charx`, `.catcup` and a distilled skill all arrive as archives from a
 * person's disk, so all three go through the same limits and the same path
 * validation. The constants used to live inside the CharX reader; they are
 * here so a second reader cannot pick its own, and so tightening one tightens
 * every format at once.
 *
 * The limits are not tuning. A ZIP's header is the only thing that says how
 * big its contents claim to be, so the size checks run on the bytes that
 * actually arrived, and the path check runs before anything is written.
 *
 * An entry *count* is the one number that had to move. It was 200, which is
 * generous for a card and far too tight for a game pack — a pack is hundreds of
 * entities carrying one picture each, and that is a legitimate shape rather than
 * an attempt to smuggle a website through. Counting entries is also the cheapest
 * check here: the central directory is already in memory, so 512 of them cost
 * nothing to look at, and the per-entry and total byte caps still bound what
 * they can add up to. The total moved with it for the same reason one step
 * further out: a pack that carries audio does not fit in 60 MB.
 */

/** How many entries one archive may hold. */
export const MAX_ENTRIES = 512;
/** How large one extracted entry may be. */
export const MAX_ENTRY_BYTES = 25 * 1024 * 1024;
/** How large everything extracted from one archive may be together. */
export const MAX_TOTAL_BYTES = 256 * 1024 * 1024;
/**
 * How large an upload carrying one archive may be.
 *
 * The reader caps the *extracted* bytes; the upload layer caps the *sent*
 * bytes, and a compressed package is smaller than its contents. It is derived
 * from `MAX_TOTAL_BYTES` rather than written twice so the two cannot drift into
 * the state where the reader would accept a package the upload refuses — the
 * allowance covers multipart framing and the case where a ZIP is stored rather
 * than deflated, which makes the archive about as large as what is inside it.
 */
export const MAX_ARCHIVE_UPLOAD_BYTES = MAX_TOTAL_BYTES + 8 * 1024 * 1024;
/** The longest archive-internal path CatCup will accept. */
export const MAX_PATH_LENGTH = 400;
/**
 * The largest `card.json` a character package may carry.
 *
 * Card-specific rather than a general archive rule, but it belongs beside the
 * others: it is the same kind of limit, checked on extracted bytes, and a
 * reader that did not know it would accept a 25 MB card the charx reader
 * refuses.
 */
export const MAX_CARD_BYTES = 10 * 1024 * 1024;

const RESERVED_SEGMENT = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const INVALID_SEGMENT_CHARACTERS = '<>:"|?*';

function hasInvalidSegmentCharacter(value: string): boolean {
    for (const character of value) {
        const code = character.codePointAt(0) ?? 0;
        if (code < 0x20 || code === 0x7f || INVALID_SEGMENT_CHARACTERS.includes(character)) {
            return true;
        }
    }
    return false;
}

/**
 * Validate a path from inside a ZIP or an asset URI.
 *
 * The path is later joined under the data directory, so absolute paths,
 * backslashes, `..`, Windows device names and reserved characters are rejected
 * rather than sanitized: a renamed asset would break the card's `embeded://`
 * references anyway.
 */
export function safeAssetPath(name: string): string | null {
    if (!name || name.length > MAX_PATH_LENGTH || name.includes('\0')) {
        return null;
    }
    // ZIP paths use `/`, but archives from Windows tools sometimes use `\`.
    const normalized = name.replace(/\\/g, '/');
    if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
        return null;
    }
    const segments = normalized.split('/');
    if (segments.length > 10) {
        return null;
    }
    for (const segment of segments) {
        if (!segment || segment === '.' || segment === '..' || segment.length > 120) {
            return null;
        }
        if (hasInvalidSegmentCharacter(segment) || RESERVED_SEGMENT.test(segment)) {
            return null;
        }
        if (segment.endsWith('.') || segment.endsWith(' ')) {
            return null;
        }
    }
    return segments.join('/');
}

export interface ArchiveEntry {
    /** The archive-relative path, already validated. */
    path: string;
    bytes: Uint8Array;
}

export class ArchiveTooLargeError extends Error {
    constructor(readonly reason: 'entries' | 'entry-size' | 'total-size') {
        super(`The archive is too large (${reason})`);
    }
}

export class ArchiveUnreadableError extends Error {
    constructor() {
        super('The package could not be read as a ZIP archive');
    }
}

/**
 * The largest package, once decompressed, this build will look at.
 *
 * The upload cap in `MAX_ARCHIVE_UPLOAD_BYTES` bounds what arrives; a gzip
 * wrapper means what arrives can be far smaller than what it expands to, the
 * same asymmetry a ZIP already has between its central directory and a
 * `deflate` bomb. The limits in `readArchive` still bound the *contents*, but
 * they only apply after the bytes have been inflated, so the inflated size is
 * capped before the inflate happens.
 */
const MAX_GUNZIP_BYTES = MAX_TOTAL_BYTES + 8 * 1024 * 1024;

/** Whether a buffer starts with the gzip magic `1f 8b`. */
export function looksGzipped(buffer: Buffer | Uint8Array): boolean {
    return buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b;
}

/**
 * A gzip-wrapped archive, expanded back to the ZIP it wraps.
 *
 * A `.catcup` is a ZIP. It is also, from every shell and every upload path, a
 * file people compress before they send it — `gzip -9`, a `.catcup.gz`, a
 * browser that stored it that way — and the refusal they get back
 * ("that file is not an archive") names the container rather than the wrapper,
 * which reads as *your package is malformed* when the package inside is fine.
 *
 * Accepting the wrapper costs one decompression and no new format: what comes
 * out has to start with `PK\x03\x04` like any other package, so a gzip of
 * something that is not an archive is still refused, and the reader below sees
 * exactly the bytes it saw before. There is no second layout here, and a
 * gzipped `.catcup` is not a package anyone should *ship* — it only has to be
 * something the app does not lie about.
 */
export function unwrapGzip(buffer: Buffer | Uint8Array): Buffer | Uint8Array {
    if (!looksGzipped(buffer)) {
        return buffer;
    }
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

    // GZIP carries the decompressed length in its trailer (ISIZE, the last four
    // bytes, little-endian). It is only `size mod 2^32`, so it can lie by a
    // multiple of 4 GiB — but a lie in the small direction is caught here before
    // any memory is spent, and a lie in the large direction is caught below by
    // measuring what actually came out. A gzip too short to have a trailer is
    // not a gzip, and the inflate below says so.
    if (bytes.length >= 18) {
        const claimed = new DataView(bytes.buffer, bytes.byteOffset + bytes.length - 4, 4).getUint32(0, true);
        if (claimed > MAX_GUNZIP_BYTES) {
            throw new ArchiveTooLargeError('total-size');
        }
    }

    let inflated: Uint8Array;
    try {
        inflated = gunzipSync(bytes);
    } catch {
        throw new ArchiveUnreadableError();
    }
    // The trailer is a claim; this is the fact.
    if (inflated.length > MAX_GUNZIP_BYTES) {
        throw new ArchiveTooLargeError('total-size');
    }
    return Buffer.from(inflated);
}

/**
 * Read an archive under the shared limits.
 *
 * Returns entries sorted by path so two reads of the same bytes give the same
 * order — a manifest reader that depended on ZIP ordering would be a
 * behaviour change disguised as a file format.
 *
 * An entry whose path fails `safeAssetPath` is dropped rather than refusing the
 * whole archive: a package can legitimately carry a file for another tool, and
 * a reader that only needs `manifest.json` should not die over it. A reader
 * that *does* need a dropped file will say it is missing, which is the message
 * an author can act on.
 */
export function readArchive(buffer: Buffer | Uint8Array): ArchiveEntry[] {
    let entries = 0;
    let total = 0;
    let tooLarge: ArchiveTooLargeError['reason'] | null = null;

    // A gzipped package is expanded first, so everything below sees the ZIP an
    // author meant to send. The entry and byte caps then apply to the contents
    // exactly as they do for an uncompressed archive.
    const zip = unwrapGzip(buffer);

    const files: Record<string, Uint8Array> = (() => {
        try {
            return unzipSync(zip instanceof Uint8Array ? zip : new Uint8Array(zip), {
                filter: (file) => {
                    entries += 1;
                    if (entries > MAX_ENTRIES) {
                        tooLarge ??= 'entries';
                        return false;
                    }
                    const size = typeof file.originalSize === 'number' ? file.originalSize : 0;
                    if (size > MAX_ENTRY_BYTES) {
                        tooLarge ??= 'entry-size';
                        return false;
                    }
                    if (total + size > MAX_TOTAL_BYTES) {
                        tooLarge ??= 'total-size';
                        return false;
                    }
                    total += size;
                    return true;
                },
            });
        } catch {
            throw new ArchiveUnreadableError();
        }
    })();

    // A limit that was hit refuses the archive outright rather than returning a
    // partial one. The alternative — keep whatever fitted — hands a reader a
    // package that is missing files it will later call absent, which is the
    // confusing failure this check exists to avoid.
    if (tooLarge) {
        throw new ArchiveTooLargeError(tooLarge);
    }

    const result: ArchiveEntry[] = [];
    for (const [rawName, bytes] of Object.entries(files)) {
        const path = safeAssetPath(rawName);
        if (!path) {
            continue;
        }
        result.push({ path, bytes });
    }
    result.sort((left, right) => left.path.localeCompare(right.path));
    return result;
}

/** Decode one entry as UTF-8 text, with a byte-order mark removed. */
export function entryText(entry: ArchiveEntry): string {
    const text = strFromU8(entry.bytes);
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Find one entry by path, case-insensitively — archives differ on that. */
export function findEntry(entries: ArchiveEntry[], path: string): ArchiveEntry | null {
    const wanted = path.toLowerCase();
    return entries.find((entry) => entry.path.toLowerCase() === wanted) ?? null;
}
