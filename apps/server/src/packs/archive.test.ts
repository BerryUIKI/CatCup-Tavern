import { gzipSync, strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import {
    ArchiveTooLargeError,
    ArchiveUnreadableError,
    MAX_ARCHIVE_UPLOAD_BYTES,
    MAX_ENTRIES,
    MAX_TOTAL_BYTES,
    readArchive,
    safeAssetPath,
} from './archive.js';

/** A stored-entry archive of `count` tiny files, so sizes stay predictable. */
function archiveOf(count: number): Buffer {
    const zip: Record<string, Uint8Array> = {};
    for (let index = 0; index < count; index += 1) {
        zip[`file-${index}.txt`] = strToU8('x');
    }
    return Buffer.from(zipSync(zip, { level: 0 }));
}

/** A stored-entry archive of named files. */
function zipOf(files: Record<string, string>): Buffer {
    const zip: Record<string, Uint8Array> = {};
    for (const [name, value] of Object.entries(files)) {
        zip[name] = strToU8(value);
    }
    return Buffer.from(zipSync(zip, { level: 0 }));
}

describe('readArchive limits', () => {
    it('reads an archive carrying a picture per entity, which is what a game pack is', () => {
        // A 492-entity pack needed 283 entries and was refused by the old cap of 200.
        expect(readArchive(archiveOf(300))).toHaveLength(300);
    });

    it('accepts exactly MAX_ENTRIES and refuses one more', () => {
        expect(readArchive(archiveOf(MAX_ENTRIES))).toHaveLength(MAX_ENTRIES);
        expect(() => readArchive(archiveOf(MAX_ENTRIES + 1))).toThrow(ArchiveTooLargeError);
    });

    it('has room above what a large pack of pictures and audio needs', () => {
        // The pack this was raised for: 283 entries, 14.3 MB of pictures. Audio
        // is the case that actually breaks a 60 MB total.
        expect(MAX_ENTRIES).toBeGreaterThan(283);
        expect(MAX_TOTAL_BYTES).toBeGreaterThanOrEqual(256 * 1024 * 1024);
    });

    it('lets the upload layer take anything the reader will accept', () => {
        // A stored ZIP is about the size of its contents, so the sent-byte cap
        // must sit above the extracted-byte cap or a valid package is refused
        // by the upload layer before the reader ever sees it.
        expect(MAX_ARCHIVE_UPLOAD_BYTES).toBeGreaterThan(MAX_TOTAL_BYTES);
    });
});

describe('a gzip-wrapped archive', () => {
    it('reads a package someone compressed before sending it', () => {
        // The failure this covers: `gzip -9 pack.catcup` then uploading the
        // result. The package inside is fine; only the wrapper changed.
        const wrapped = Buffer.from(gzipSync(archiveOf(3)));
        expect(readArchive(wrapped)).toHaveLength(3);
    });

    it('does not store the wrapper as an entry, so the manifest is still at the root', () => {
        const wrapped = Buffer.from(gzipSync(zipOf({ 'manifest.json': '{}', 'a.txt': 'x' })));
        expect(readArchive(wrapped).map((entry) => entry.path)).toEqual(['a.txt', 'manifest.json']);
    });

    it('still refuses a gzip of something that is not an archive', () => {
        expect(() => readArchive(Buffer.from(gzipSync(strToU8('hello'))))).toThrow(ArchiveUnreadableError);
    });

    it('refuses a wrapper whose trailer claims more than the cap', () => {
        // ISIZE is the last four bytes; claim 0xffffffff and the pre-check must
        // stop it before inflating rather than trusting the header inside.
        const bytes = new Uint8Array(gzipSync(archiveOf(2)));
        new DataView(bytes.buffer, bytes.byteOffset + bytes.length - 4, 4).setUint32(0, 0xffffffff, true);
        expect(() => readArchive(Buffer.from(bytes))).toThrow(ArchiveTooLargeError);
    });

    it('leaves an uncompressed archive alone', () => {
        const plain = archiveOf(2);
        expect(readArchive(plain)).toHaveLength(2);
    });
});

describe('safeAssetPath', () => {
    it('refuses a path that leaves the archive', () => {
        expect(safeAssetPath('../secrets.json')).toBeNull();
        expect(safeAssetPath('/etc/passwd')).toBeNull();
        expect(safeAssetPath('C:/Windows/system32')).toBeNull();
        expect(safeAssetPath('media/../../x.png')).toBeNull();
    });

    it('keeps an ordinary media path', () => {
        expect(safeAssetPath('media/images/class-beauty1.jpg')).toBe('media/images/class-beauty1.jpg');
    });
});
