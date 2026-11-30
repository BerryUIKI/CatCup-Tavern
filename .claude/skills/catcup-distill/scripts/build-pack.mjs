#!/usr/bin/env node
// Build a `.catcup.game` from a `game/` source folder.
//
//   node build-pack.mjs <pack-dir> [--out <file.catcup>]
//
// Validates first — a pack that would not install is not written — then zips
// `game/` into `<pack-dir>/game/<manifest id>.catcup`.
//
// Everything is stored, nothing is compressed. A game pack is JSON and media,
// and media is already compressed; re-deflating a PNG or a woff2 buys a few
// percent and is the classic way to hand a reader an archive it cannot open.
//
// No dependencies, for the same reason the validator has none: a skill runs in a
// checkout that may never have been built, and `fflate` lives in `node_modules`
// of the app, not of the skill.

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';

/**
 * The archive limits, copied from `apps/server/src/packs/archive.ts`.
 *
 * Copied rather than imported because a skill may not import from `apps/`. If
 * those constants ever change, this file changes with them — the numbers are
 * the reader's, and a pack built past them is refused at install. They moved
 * once already: 200 entries and 60 MB were a character card's numbers, and a
 * game pack carrying a picture per entity does not fit in them.
 */
const MAX_ENTRIES = 512;
const MAX_ENTRY_BYTES = 25 * 1024 * 1024;
const MAX_TOTAL_BYTES = 256 * 1024 * 1024;
const MAX_PATH_LENGTH = 400;
const MAX_MANIFEST_BYTES = 10 * 1024 * 1024;

// --- CRC-32, required by the ZIP format -----------------------------------

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let index = 0; index < 256; index += 1) {
        let value = index;
        for (let bit = 0; bit < 8; bit += 1) {
            value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
        }
        table[index] = value >>> 0;
    }
    return table;
})();

function crc32(buffer) {
    let crc = 0xffffffff;
    for (const byte of buffer) {
        crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

// --- writing one archive --------------------------------------------------

/** Every file under `dir`, as archive paths, sorted so a rebuild is byte-identical. */
function walk(dir, base = dir) {
    const out = [];
    for (const name of readdirSync(dir).sort()) {
        const full = join(dir, name);
        const stats = statSync(full);
        if (stats.isDirectory()) {
            out.push(...walk(full, base));
        } else if (stats.isFile()) {
            out.push({ path: relative(base, full).split(sep).join('/'), full, size: stats.size });
        }
    }
    return out;
}

/** Refuse a path the app's reader would refuse, before it is written. */
function checkPath(entry) {
    if (entry.path.length > MAX_PATH_LENGTH) {
        throw new Error(`${entry.path}: path is longer than ${MAX_PATH_LENGTH} characters`);
    }
    if (entry.path.startsWith('/') || /^[A-Za-z]:/.test(entry.path)) {
        throw new Error(`${entry.path}: absolute path`);
    }
    if (entry.path.split('/').some((segment) => segment === '..' || segment === '.' || segment === '')) {
        throw new Error(`${entry.path}: empty or relative path segment`);
    }
    if (entry.size > MAX_ENTRY_BYTES) {
        throw new Error(`${entry.path}: ${entry.size} bytes, over the ${MAX_ENTRY_BYTES}-byte entry limit`);
    }
}

function dosDateTime(date) {
    // 1980 is the earliest representable year; anything before it reads as 1980.
    const year = Math.max(date.getFullYear(), 1980);
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    return { time, day };
}

/** Build the ZIP. Stored entries only — see the header for why. */
function zip(files) {
    if (files.length > MAX_ENTRIES) {
        throw new Error(`${files.length} entries, over the ${MAX_ENTRIES}-entry archive limit`);
    }

    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_TOTAL_BYTES) {
        throw new Error(`${total} bytes in total, over the ${MAX_TOTAL_BYTES}-byte archive limit`);
    }

    const { time, day } = dosDateTime(new Date());
    const locals = [];
    const centrals = [];
    let offset = 0;

    for (const file of files) {
        const data = readFileSync(file.full);
        const name = Buffer.from(file.path, 'utf8');
        const checksum = crc32(data);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0); // local file header signature
        local.writeUInt16LE(20, 4); // version needed
        local.writeUInt16LE(0x0800, 6); // flags: UTF-8 names
        local.writeUInt16LE(0, 8); // method: stored
        local.writeUInt16LE(time, 10);
        local.writeUInt16LE(day, 12);
        local.writeUInt32LE(checksum, 14);
        local.writeUInt32LE(data.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(name.length, 26);
        local.writeUInt16LE(0, 28); // extra field length

        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0); // central directory signature
        central.writeUInt16LE(20, 4); // version made by
        central.writeUInt16LE(20, 6); // version needed
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(0, 10);
        central.writeUInt16LE(time, 12);
        central.writeUInt16LE(day, 14);
        central.writeUInt32LE(checksum, 16);
        central.writeUInt32LE(data.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(name.length, 28);
        central.writeUInt16LE(0, 30); // extra
        central.writeUInt16LE(0, 32); // comment
        central.writeUInt16LE(0, 34); // disk
        central.writeUInt16LE(0, 36); // internal attributes
        central.writeUInt32LE(0, 38); // external attributes
        central.writeUInt32LE(offset, 42); // local header offset

        locals.push(local, name, data);
        centrals.push(central, name);
        offset += local.length + name.length + data.length;
    }

    const centralBuffer = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); // end of central directory
    end.writeUInt16LE(0, 4); // this disk
    end.writeUInt16LE(0, 6); // disk with central directory
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(centralBuffer.length, 12);
    end.writeUInt32LE(offset, 16);
    end.writeUInt16LE(0, 20); // comment length

    return Buffer.concat([...locals, centralBuffer, end]);
}

// --- main -----------------------------------------------------------------

function main() {
    const args = process.argv.slice(2);
    const packDir = args.find((arg, index) => !arg.startsWith('--') && args[index - 1] !== '--out');
    const outIndex = args.indexOf('--out');
    const explicitOut = outIndex >= 0 ? args[outIndex + 1] : undefined;

    if (!packDir || (outIndex >= 0 && !explicitOut)) {
        process.stderr.write('Usage: node build-pack.mjs <pack-dir> [--out <file.catcup>]\n');
        process.exit(2);
    }

    const gameDir = join(packDir, 'game');

    // Validate first. A pack that would not install is not worth writing, and a
    // written file is the one people ship.
    const validator = join(import.meta.dirname, 'validate-pack.mjs');
    const check = spawnSync(process.execPath, [validator, packDir, '--game-only'], { stdio: 'inherit' });
    if (check.status !== 0) {
        process.stderr.write('\nNot writing a pack the validator refused. Fix the problems above and run again.\n');
        process.exit(1);
    }

    let manifest;
    try {
        const raw = readFileSync(join(gameDir, 'manifest.json'));
        if (raw.length > MAX_MANIFEST_BYTES) {
            throw new Error(`manifest.json is ${raw.length} bytes, over the ${MAX_MANIFEST_BYTES}-byte limit`);
        }
        manifest = JSON.parse(raw.toString('utf8'));
    } catch (error) {
        process.stderr.write(`Cannot read game/manifest.json — ${error.message}\n`);
        process.exit(1);
    }

    // The manifest first, as the reader reads it first; then everything else.
    const files = walk(gameDir);
    const manifestEntry = files.find((file) => file.path === 'manifest.json');
    if (!manifestEntry) {
        process.stderr.write('game/manifest.json is missing\n');
        process.exit(1);
    }
    const ordered = [manifestEntry, ...files.filter((file) => file.path !== 'manifest.json')];

    for (const file of ordered) {
        checkPath(file);
    }

    const target = explicitOut ?? join(gameDir, `${manifest.id}.catcup`);

    try {
        writeFileSync(target, zip(ordered));
    } catch (error) {
        process.stderr.write(`Could not write ${target} — ${error.message}\n`);
        process.exit(1);
    }

    const bytes = statSync(target).size;
    process.stdout.write(
        `\nWrote ${relative(process.cwd(), target) || basename(target)} — ${ordered.length} entries, ${bytes} bytes.\n` +
            'Install it with Library → Games → Install a pack, or POST it to /api/game-packs/import.\n',
    );
}

main();
