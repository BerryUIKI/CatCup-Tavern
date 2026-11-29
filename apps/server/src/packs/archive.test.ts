import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import {
    ArchiveTooLargeError,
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
