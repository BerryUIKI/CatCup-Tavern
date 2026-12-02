import { gzipSync, strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { ArchiveTooLargeError, MAX_ENTRIES } from './archive.js';
import { looksLikeArchive, parsePack, UnknownFormatError } from './catcup.js';

/**
 * The `.catcup` container is one extension carrying several formats, and the
 * manifest is what decides which. These cases are about that decision: what is
 * recognised, what is refused by name, and what a file from before this format
 * does.
 */

const SKIN = {
    format: 'catcup.skin',
    formatVersion: 1,
    id: 'grimoire-night',
    name: 'Grimoire Night',
    version: '1.0.0',
    scope: 'app',
    tokens: { color: { surface: '#16161f' } },
};

const GAME = {
    format: 'catcup.game',
    formatVersion: 1,
    id: 'example-pack',
    name: 'Example Pack',
    version: '1.0.0',
    namespace: 'ex',
    state: 'state.json',
    content: ['content/classes.json'],
};

function archive(files: Record<string, string | Uint8Array>): Buffer {
    const zippable: Record<string, Uint8Array> = {};
    for (const [name, value] of Object.entries(files)) {
        zippable[name] = typeof value === 'string' ? strToU8(value) : value;
    }
    return Buffer.from(zipSync(zippable, { level: 6 }));
}

describe('looksLikeArchive', () => {
    it('recognises a ZIP by its signature, not its name', () => {
        expect(looksLikeArchive(archive({ 'manifest.json': JSON.stringify(SKIN) }))).toBe(true);
        expect(looksLikeArchive(Buffer.from(JSON.stringify(SKIN)))).toBe(false);
        expect(looksLikeArchive(Buffer.alloc(0))).toBe(false);
    });
});

describe('parsePack', () => {
    it('reads a skin package and returns its manifest', () => {
        const pack = parsePack(archive({ 'manifest.json': JSON.stringify(SKIN), 'skin.css': 'body{}' }));
        expect(pack.kind).toBe('skin');
        if (pack.kind !== 'skin') {
            return;
        }
        expect(pack.header.id).toBe('grimoire-night');
        expect(pack.manifest.tokens.color?.surface).toBe('#16161f');
        // Every entry is kept, so a later feature can read the stylesheet or a font.
        expect(pack.entries.map((entry) => entry.path)).toContain('skin.css');
    });

    it('refuses a format this build does not read, naming it', () => {
        const buffer = archive({
            'manifest.json': JSON.stringify({ format: 'catcup.world', formatVersion: 1, id: 'x', name: 'X' }),
        });
        expect(() => parsePack(buffer)).toThrow(UnknownFormatError);
        expect(() => parsePack(buffer)).toThrow(/catcup\.world/);
        // The message says what *is* readable, so a person knows what to do.
        expect(() => parsePack(buffer)).toThrow(/catcup\.skin/);
        expect(() => parsePack(buffer)).toThrow(/catcup\.game/);
    });

    it('reads a game package and resolves everything it names', () => {
        const pack = parsePack(
            archive({
                'manifest.json': JSON.stringify({ ...GAME, views: 'views.json' }),
                'state.json': JSON.stringify({ keys: { credits: { type: 'integer', default: 0 } } }),
                'views.json': JSON.stringify({ mainView: 'classes', views: { classes: { view: 'entity_list' } } }),
                'content/classes.json': JSON.stringify({ entities: [{ id: 'c1', name: 'Course one' }] }),
            }),
        );
        expect(pack.kind).toBe('game');
        if (pack.kind !== 'game') {
            return;
        }
        expect(pack.header.namespace).toBe('ex');
        expect(pack.state.keys.credits?.type).toBe('integer');
        expect(pack.content[0]?.entities[0]?.id).toBe('c1');
        expect(pack.views?.main).toBe('classes');
        // No tools file, no media: both are optional and both read as absent.
        expect(pack.tools).toBeNull();
        expect(pack.assets).toEqual([]);
    });

    it('names the game file a manifest points at but the package does not carry', () => {
        const buffer = archive({ 'manifest.json': JSON.stringify(GAME) });
        expect(() => parsePack(buffer)).toThrow(/state names "state\.json"/);
    });

    it('names the field inside a game file that will not parse', () => {
        const buffer = archive({
            'manifest.json': JSON.stringify(GAME),
            'state.json': JSON.stringify({ keys: { credits: { type: 'gold' } } }),
        });
        expect(() => parsePack(buffer)).toThrow(/state\.json\.keys\.credits\.type/);
    });

    it('refuses a game whose media index names a file it does not carry', () => {
        const buffer = archive({
            'manifest.json': JSON.stringify({ ...GAME, media: 'media/index.json', content: [] }),
            'state.json': JSON.stringify({ keys: { credits: { type: 'integer' } } }),
            'media/index.json': JSON.stringify({ media: { portrait: { type: 'image', path: 'media/mira.png' } } }),
        });
        expect(() => parsePack(buffer)).toThrow(/portrait/);
    });

    it('gives a game with no views file a list over its first content file', () => {
        const pack = parsePack(
            archive({
                'manifest.json': JSON.stringify(GAME),
                'state.json': JSON.stringify({ keys: { credits: { type: 'integer' } } }),
                'content/classes.json': JSON.stringify({ entities: [] }),
            }),
        );
        if (pack.kind !== 'game') {
            throw new Error('expected a game');
        }
        expect(pack.views?.views.entities?.view).toBe('entity_list');
        expect(pack.views?.views.entities?.source).toBe('content/classes.json');
    });

    it('refuses a format version it has never published, naming it', () => {
        const buffer = archive({ 'manifest.json': JSON.stringify({ ...SKIN, formatVersion: 2 }) });
        expect(() => parsePack(buffer)).toThrow(UnknownFormatError);
        expect(() => parsePack(buffer)).toThrow(/format version 2/);
    });

    it('says a card package belongs to the card importer, not the skin installer', () => {
        const buffer = archive({
            'manifest.json': JSON.stringify({ format: 'catcup.card', formatVersion: 1, id: 'mira', name: 'Mira' }),
            'card.json': JSON.stringify({ spec: 'chara_card_v3', data: { name: 'Mira' } }),
        });
        expect(() => parsePack(buffer)).toThrow(/Import button/);
    });

    it('reports a missing manifest rather than guessing', () => {
        const buffer = archive({ 'card.json': '{}' });
        expect(() => parsePack(buffer)).toThrow(/manifest\.json/);
    });

    it('names the field a skin manifest gets wrong', () => {
        const buffer = archive({
            'manifest.json': JSON.stringify({ ...SKIN, tokens: { color: { surfce: '#000000' } } }),
        });
        expect(() => parsePack(buffer)).toThrow(/surfce/);
    });

    it('reports a manifest that is not JSON', () => {
        expect(() => parsePack(archive({ 'manifest.json': '{not json' }))).toThrow(/not valid JSON/);
    });

    it('refuses a file that is not an archive at all', () => {
        expect(() => parsePack(Buffer.from('hello'))).toThrow();
    });

    it('opens a package someone gzipped before sending it', () => {
        // The container is a ZIP; a gzip of one is the same package, and the
        // "not an archive" refusal is about the contents rather than the
        // wrapper. `parsePack` is the whole path an upload takes.
        const plain = archive({ 'manifest.json': JSON.stringify(SKIN) });
        const wrapped = Buffer.from(gzipSync(new Uint8Array(plain)));
        expect(looksLikeArchive(wrapped)).toBe(true);
        expect(parsePack(wrapped).kind).toBe('skin');
    });

    it('still calls a gzip of a non-archive not an archive', () => {
        const wrapped = Buffer.from(gzipSync(strToU8('hello')));
        expect(() => parsePack(wrapped)).toThrow(/ZIP archive/);
    });

    it('keeps an unknown manifest field, because a newer format must survive an older host', () => {
        const pack = parsePack(archive({ 'manifest.json': JSON.stringify({ ...SKIN, futureField: 'kept' }) }));
        expect((pack.manifest as unknown as Record<string, unknown>).futureField).toBe('kept');
    });

    it('drops an entry whose path tries to escape, without refusing the whole package', () => {
        // A package may carry a file for another tool; the reader only needs
        // `manifest.json`, and a traversal attempt is not that file.
        const pack = parsePack(
            archive({ 'manifest.json': JSON.stringify(SKIN), '../evil.css': 'x', 'assets/ok.css': 'y' }),
        );
        const paths = pack.entries.map((entry) => entry.path);
        expect(paths).toContain('assets/ok.css');
        expect(paths.some((path) => path.includes('..'))).toBe(false);
    });

    it('refuses an archive past the entry cap', () => {
        // One over the cap rather than a round number: the cap is a game pack's
        // number now, and this test should follow it rather than count to 210.
        const files: Record<string, string> = { 'manifest.json': JSON.stringify(SKIN) };
        for (let index = 0; index < MAX_ENTRIES + 1; index += 1) {
            files[`assets/${index}.txt`] = 'x';
        }
        expect(() => parsePack(archive(files))).toThrow(ArchiveTooLargeError);
    });

    it('finds manifest.json regardless of case, because archives differ', () => {
        const pack = parsePack(archive({ 'Manifest.JSON': JSON.stringify(SKIN) }));
        expect(pack.kind).toBe('skin');
    });
});
