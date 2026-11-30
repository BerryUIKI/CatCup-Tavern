#!/usr/bin/env node
// Open a `.catcup` and write what is inside as ordinary files.
//
//   node unpack-pack.mjs <file.catcup> <out-dir> [--force]
//
// The other direction: a teardown. Used to read a pack someone else made before
// rebuilding it, and to check what build-pack.mjs actually produced.
//
// The limits are the app's own (`apps/server/src/packs/archive.ts`), applied to
// the bytes that arrived rather than to what the ZIP header claims: 512 entries,
// 25 MB per entry, 256 MB in total, 400-character paths, no absolute paths and no
// `..`. A refusal names the entry. Nothing is written until every entry has been
// checked, so a bad archive leaves no partial tree behind.
//
// No dependencies: an uncompressed and a deflated entry are both handled here,
// because a pack may have been zipped by anything.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const MAX_ENTRIES = 512;
const MAX_ENTRY_BYTES = 25 * 1024 * 1024;
const MAX_TOTAL_BYTES = 256 * 1024 * 1024;
const MAX_PATH_LENGTH = 400;

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;

/** The central directory, which is the only trustworthy index of a ZIP. */
function readCentralDirectory(buffer) {
    let end = -1;
    for (let offset = buffer.length - 22; offset >= Math.max(0, buffer.length - 66_000); offset -= 1) {
        if (buffer.readUInt32LE(offset) === SIG_END) {
            end = offset;
            break;
        }
    }
    if (end < 0) {
        throw new Error('not a ZIP archive — no end-of-central-directory record');
    }

    const count = buffer.readUInt16LE(end + 10);
    let offset = buffer.readUInt32LE(end + 16);
    const entries = [];

    for (let index = 0; index < count; index += 1) {
        if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== SIG_CENTRAL) {
            throw new Error(`central directory entry ${index} is malformed`);
        }
        const method = buffer.readUInt16LE(offset + 10);
        const compressedSize = buffer.readUInt32LE(offset + 20);
        const uncompressedSize = buffer.readUInt32LE(offset + 24);
        const nameLength = buffer.readUInt16LE(offset + 28);
        const extraLength = buffer.readUInt16LE(offset + 30);
        const commentLength = buffer.readUInt16LE(offset + 32);
        const localOffset = buffer.readUInt32LE(offset + 42);
        const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');

        entries.push({ name, method, compressedSize, uncompressedSize, localOffset });
        offset += 46 + nameLength + extraLength + commentLength;
    }

    return entries;
}

/** Refuse a path the app's reader would refuse. */
function checkPath(name) {
    if (!name || name.length > MAX_PATH_LENGTH) {
        throw new Error(`${name || '(empty)'}: path is empty or longer than ${MAX_PATH_LENGTH} characters`);
    }
    const segments = name.split('/');
    if (name.startsWith('/') || /^[A-Za-z]:/.test(name)) {
        throw new Error(`${name}: absolute path`);
    }
    for (const segment of segments) {
        if (!segment || segment === '.' || segment === '..') {
            throw new Error(`${name}: empty or relative path segment`);
        }
    }
}

/** The bytes of one entry, after `checkPath` and the size checks. */
function readEntry(buffer, entry) {
    if (buffer.readUInt32LE(entry.localOffset) !== SIG_LOCAL) {
        throw new Error(`${entry.name}: local header signature is wrong`);
    }
    const nameLength = buffer.readUInt16LE(entry.localOffset + 26);
    const extraLength = buffer.readUInt16LE(entry.localOffset + 28);
    const start = entry.localOffset + 30 + nameLength + extraLength;
    const data = buffer.subarray(start, start + entry.compressedSize);

    if (data.length !== entry.compressedSize) {
        throw new Error(`${entry.name}: archive ends before the entry does`);
    }

    let content;
    if (entry.method === 0) {
        content = Buffer.from(data);
    } else if (entry.method === 8) {
        content = inflateRawSync(data);
    } else {
        throw new Error(`${entry.name}: compression method ${entry.method} — only stored and deflate are read`);
    }

    if (content.length !== entry.uncompressedSize) {
        throw new Error(`${entry.name}: expands to ${content.length} bytes, header said ${entry.uncompressedSize}`);
    }
    if (content.length > MAX_ENTRY_BYTES) {
        throw new Error(`${entry.name}: ${content.length} bytes, over the ${MAX_ENTRY_BYTES}-byte entry limit`);
    }

    return content;
}

function main() {
    const args = process.argv.slice(2).filter((arg) => arg !== '--force');
    const [source, target] = args;

    if (!source || !target) {
        process.stderr.write('Usage: node unpack-pack.mjs <file.catcup> <out-dir> [--force]\n');
        process.exit(2);
    }

    let buffer;
    try {
        buffer = readFileSync(source);
    } catch (error) {
        process.stderr.write(`Cannot read ${source} — ${error.message}\n`);
        process.exit(2);
    }

    let entries;
    try {
        entries = readCentralDirectory(buffer);
        if (entries.length > MAX_ENTRIES) {
            throw new Error(`${entries.length} entries, over the ${MAX_ENTRIES}-entry archive limit`);
        }

        let total = 0;
        for (const entry of entries) {
            checkPath(entry.name);
            total += entry.uncompressedSize;
        }
        if (total > MAX_TOTAL_BYTES) {
            throw new Error(`${total} bytes in total, over the ${MAX_TOTAL_BYTES}-byte archive limit`);
        }
    } catch (error) {
        process.stderr.write(`${source}: ${error.message}\n`);
        process.exit(1);
    }

    // Read everything before writing anything: a refusal must not leave a
    // half-extracted tree that looks like a pack.
    const files = [];
    try {
        for (const entry of entries) {
            files.push({ entry, content: readEntry(buffer, entry) });
        }
    } catch (error) {
        process.stderr.write(`${source}: ${error.message}\n`);
        process.exit(1);
    }

    for (const { entry, content } of files) {
        const path = join(target, ...entry.name.split('/'));
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, content);
        process.stdout.write(`  ${entry.name} (${content.length} bytes)\n`);
    }

    process.stdout.write(`\n${files.length} entries written to ${target}\n`);

    const manifest = files.find(({ entry }) => entry.name === 'manifest.json');
    if (manifest) {
        try {
            const parsed = JSON.parse(manifest.content.toString('utf8'));
            process.stdout.write(`format: ${parsed.format ?? '(none)'}  id: ${parsed.id ?? '(none)'}\n`);
        } catch {
            process.stdout.write('manifest.json is not valid JSON\n');
        }
    } else {
        process.stdout.write('no manifest.json — a legacy package, most likely a character card\n');
    }
}

main();
