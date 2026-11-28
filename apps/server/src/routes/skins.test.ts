import { rm } from 'node:fs/promises';

import type { FastifyInstance } from 'fastify';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createProfileDataDir } from '../testHelpers/profile.js';

/**
 * Installing a skin is a write of a file a person brought, and the route is the
 * only thing between that file and the disk. These cases are about the parts
 * the schema cannot check on its own: that the stored id is the one the
 * manifest declares, that a skin survives a reload, and that a removal leaves
 * nothing behind.
 */

let root: string;
let app: FastifyInstance;
let cookie: string;

const skin = {
    format: 'catcup.skin',
    formatVersion: 1,
    id: 'grimoire-night',
    name: 'Grimoire Night',
    version: '1.0.0',
    scope: 'app',
    colorScheme: 'dark',
    tokens: { color: { surface: '#16161f', amber: '#c9a227' }, radius: { xl: '8px' } },
};

async function call(method: 'GET' | 'PUT' | 'DELETE' | 'POST', url: string, payload?: Record<string, unknown>) {
    return app.inject({ method, url, payload, headers: { cookie } });
}

/** Upload an archive the way the installer does, as multipart. */
async function upload(fileName: string, body: Buffer) {
    const boundary = '----catcupskinboundary';
    const head = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\n` +
            'Content-Type: application/octet-stream\r\n\r\n',
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    return app.inject({
        method: 'POST',
        url: '/api/skins/import',
        payload: Buffer.concat([head, body, tail]),
        headers: { cookie, 'content-type': `multipart/form-data; boundary=${boundary}` },
    });
}

function pack(files: Record<string, string | Uint8Array>): Buffer {
    const zippable: Record<string, Uint8Array> = {};
    for (const [name, value] of Object.entries(files)) {
        zippable[name] = typeof value === 'string' ? strToU8(value) : value;
    }
    return Buffer.from(zipSync(zippable, { level: 6 }));
}

beforeAll(async () => {
    root = await createProfileDataDir('catcup-skin-routes-');
    vi.stubEnv('CATCUP_DATA_DIR', root);
    vi.stubEnv('CATCUP_LOG_LEVEL', 'silent');
    vi.resetModules();
    const { buildApp } = await import('../app.js');
    app = await buildApp();

    const setup = await app.inject({
        method: 'POST',
        url: '/api/auth/setup',
        payload: { password: 'a long enough password' },
        remoteAddress: '127.0.0.1',
    });
    expect(setup.statusCode).toBe(200);
    cookie = String(setup.headers['set-cookie'] ?? '').split(';')[0] ?? '';
});

afterAll(async () => {
    await app.close();
    await rm(root, { recursive: true, force: true });
    vi.unstubAllEnvs();
});

describe('installing a skin', () => {
    it('starts with nothing installed', async () => {
        const response = await call('GET', '/api/skins');
        expect(response.statusCode).toBe(200);
        expect((response.json() as { skins: unknown[] }).skins).toEqual([]);
    });

    it('writes the manifest and returns it on the next read', async () => {
        const put = await call('PUT', `/api/skins/${skin.id}`, { manifest: skin });
        expect(put.statusCode).toBe(200);

        const list = await call('GET', '/api/skins');
        const skins = (list.json() as { skins: Array<{ id: string; tokens: { color?: Record<string, string> } }> })
            .skins;
        expect(skins).toHaveLength(1);
        expect(skins[0]?.id).toBe('grimoire-night');
        // The values come back as written: a skin is stored as the file it
        // arrived as, not flattened, so editing it reaches the theme.
        expect(skins[0]?.tokens.color?.surface).toBe('#16161f');
    });

    it('refuses a manifest whose id is not the one it was sent as', async () => {
        const response = await call('PUT', '/api/skins/some-other-name', {
            manifest: { ...skin, id: 'grimoire-night' },
        });
        expect(response.statusCode).toBeGreaterThanOrEqual(400);
        expect(response.statusCode).toBeLessThan(500);
    });

    it('refuses a token the app does not declare', async () => {
        const response = await call('PUT', '/api/skins/typo', {
            manifest: { ...skin, id: 'typo', tokens: { color: { surfce: '#000000' } } },
        });
        expect(response.statusCode).toBeGreaterThanOrEqual(400);
        expect(response.body).toContain('surfce');
    });

    it('refuses a manifest for another format', async () => {
        const response = await call('PUT', '/api/skins/not-a-skin', {
            manifest: { ...skin, id: 'not-a-skin', format: 'catcup.game' },
        });
        expect(response.statusCode).toBeGreaterThanOrEqual(400);
    });

    it('keeps an unknown field, because a newer format must survive an older host', async () => {
        const withExtra = { ...skin, id: 'forward-compatible', futureField: 'kept' };
        await call('PUT', '/api/skins/forward-compatible', { manifest: withExtra });

        const read = await call('GET', '/api/skins/forward-compatible');
        expect((read.json() as { skin: Record<string, unknown> }).skin.futureField).toBe('kept');
    });

    it('refuses a skin id that would address another file', async () => {
        // The id becomes a file name. A control character or a separator would
        // let it name something outside the skins folder.
        const nul = String.fromCharCode(0);
        const backslash = String.fromCharCode(92);
        for (const id of ['../escape', 'a/b', `a${backslash}b`, `x${nul}y`]) {
            const response = await call('DELETE', `/api/skins/${encodeURIComponent(id)}`);
            expect(response.statusCode, id).toBeGreaterThanOrEqual(400);
        }
    });

    it('removes a skin and says whether there was one', async () => {
        const first = await call('DELETE', `/api/skins/${skin.id}`);
        expect((first.json() as { removed: boolean }).removed).toBe(true);

        const again = await call('DELETE', `/api/skins/${skin.id}`);
        expect((again.json() as { removed: boolean }).removed).toBe(false);

        const list = await call('GET', '/api/skins');
        const ids = (list.json() as { skins: Array<{ id: string }> }).skins.map((entry) => entry.id);
        expect(ids).not.toContain('grimoire-night');
    });
});

/**
 * What an exported skin has to be: not "a ZIP", but a file the installer takes
 * and turns back into the same skin. Each case goes all the way round — export,
 * delete, import — because a round trip that only checks the bytes it wrote
 * would pass while the reader refused the archive.
 */
describe('exporting a skin', () => {
    const packaged = {
        format: 'catcup.skin',
        formatVersion: 1,
        id: 'ember-archive',
        name: 'Ember Archive',
        version: '2.0.0',
        description: 'A test skin that carries everything a package may.',
        scope: 'app',
        colorScheme: 'dark',
        css: 'skin.css',
        assets: 'media/index.json',
        tokens: { color: { surface: '#20160f', amber: '#d99a4e' }, font: { display: 'media/display.woff2' } },
    };
    const sheet = '[data-skin] h1 { letter-spacing: 0.04em; }';
    const WOFF2 = Uint8Array.from([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x02]);

    it('exports a skin that re-imports with the same id, name and tokens', async () => {
        // A plain skin: tokens and nothing else. A package that carries a
        // stylesheet is the next case, because keeping the two apart is what
        // makes a failure here a failure of the export rather than of a file.
        const plain = {
            ...skin,
            id: 'plain-archive',
            name: 'Plain Archive',
            tokens: { color: { surface: '#20160f' } },
        };
        const install = await upload('plain.catcup', pack({ 'manifest.json': JSON.stringify(plain) }));
        expect(install.statusCode).toBe(200);

        const exported = await call('GET', `/api/skins/${plain.id}/export`);
        expect(exported.statusCode).toBe(200);
        expect(exported.headers['content-type']).toContain('application/zip');
        expect(exported.headers['content-disposition']).toContain('Plain_Archive.catcup');

        const entries = unzipSync(new Uint8Array(exported.rawPayload));
        const manifest = JSON.parse(strFromU8(entries['manifest.json'] ?? new Uint8Array())) as {
            format: string;
            id: string;
        };
        expect(manifest.format).toBe('catcup.skin');
        expect(manifest.id).toBe(plain.id);
        expect(Object.keys(entries)).toEqual(['manifest.json']);

        await call('DELETE', `/api/skins/${plain.id}`);
        const reimport = await upload('Plain_Archive.catcup', Buffer.from(exported.rawPayload));
        expect(reimport.statusCode).toBe(200);
        const back = (
            reimport.json() as { skin: { id: string; name: string; tokens: { color?: Record<string, string> } } }
        ).skin;
        expect(back.id).toBe(plain.id);
        expect(back.name).toBe('Plain Archive');
        expect(back.tokens.color).toEqual({ surface: '#20160f' });
    });

    it('carries the stylesheet and media, so the package is what it says it is', async () => {
        const install = await upload(
            'packaged.catcup',
            pack({
                'manifest.json': JSON.stringify(packaged),
                'skin.css': sheet,
                'media/index.json': JSON.stringify({
                    media: { display: { type: 'font', path: 'media/display.woff2' } },
                }),
                'media/display.woff2': WOFF2,
            }),
        );
        expect(install.statusCode).toBe(200);

        const exported = await call('GET', `/api/skins/${packaged.id}/export`);
        const entries = unzipSync(new Uint8Array(exported.rawPayload));
        expect(Object.keys(entries).sort()).toEqual([
            'manifest.json',
            'media/display.woff2',
            'media/index.json',
            'skin.css',
        ]);
        // The sheet comes out as the author wrote it. Wrapping it here would
        // mean the file a package carries is not the file an export writes.
        expect(strFromU8(entries['skin.css'] ?? new Uint8Array())).toBe(sheet);
        expect(Array.from(entries['media/display.woff2'] ?? [])).toEqual(Array.from(WOFF2));

        // What the browser gets is the other direction: scoped, with the
        // font's `@font-face` declared and every relative `url()` pointed at
        // this skin's own media route.
        const served = await call('GET', `/api/skins/${packaged.id}/css`);
        expect(served.statusCode).toBe(200);
        expect(served.body).toContain('@font-face');
        expect(served.body).toContain('CatCupSkin-ember-archive-display');
        expect(served.body).toContain('/api/skins/ember-archive/media/media/display.woff2');
        expect(served.body).toMatch(/\[data-skin\]\s*\{\s*\[data-skin\] h1/);

        await call('DELETE', `/api/skins/${packaged.id}`);
        const reimport = await upload('packaged.catcup', Buffer.from(exported.rawPayload));
        expect(reimport.statusCode).toBe(200);
        const back = (
            reimport.json() as { skin: { id: string; css?: string; assets?: string; tokens: Record<string, unknown> } }
        ).skin;
        expect(back.id).toBe(packaged.id);
        expect(back.css).toBe('skin.css');
        expect(back.assets).toBe('media/index.json');
        expect(back.tokens).toEqual(packaged.tokens);
    });

    it('keeps a stylesheet when the manifest is edited without one', async () => {
        // The editor saves tokens and nothing else, so the PUT that follows an
        // edit carries no stylesheet. That must not remove the sheet the
        // package brought: the skin would survive with a different appearance.
        const edited = { ...packaged, tokens: { color: { surface: '#101010' } } };
        const put = await call('PUT', `/api/skins/${packaged.id}`, { manifest: edited });
        expect(put.statusCode).toBe(200);

        const css = await call('GET', `/api/skins/${packaged.id}/css`);
        expect(css.statusCode).toBe(200);
        expect(css.body).toContain('[data-skin] h1');
        const media = await call('GET', `/api/skins/${packaged.id}/media/media/display.woff2`);
        expect(media.statusCode).toBe(200);
        expect(media.rawPayload.length).toBe(WOFF2.length);

        // Keeping the files is only half of it. The manifest also says the skin
        // *has* a stylesheet and where its media index lives; a PUT that carries
        // tokens alone must not write that declaration away, or the sheet stays
        // on disk while `hasCss` says there is none and the next export ships an
        // orphan the re-import drops.
        const stored = await call('GET', `/api/skins/${packaged.id}`);
        const skin = (stored.json() as { skin: { css?: string; assets?: string } }).skin;
        expect(skin.css).toBe(packaged.css);
        expect(skin.assets).toBe(packaged.assets);
    });

    it('exports the same declaration an edited skin still holds', async () => {
        // The trip that exposes a lost declaration: edit, then export. If the
        // manifest inside the archive has forgotten the stylesheet it carries,
        // a re-import installs a skin that silently lost its styling.
        await call('PUT', `/api/skins/${packaged.id}`, {
            manifest: { ...packaged, tokens: { color: { ink: '#eeeeee' } } },
        });

        const exported = await call('GET', `/api/skins/${packaged.id}/export`);
        expect(exported.statusCode).toBe(200);

        const files = unzipSync(new Uint8Array(exported.rawPayload));
        const manifest = JSON.parse(strFromU8(files['manifest.json'] ?? new Uint8Array())) as {
            css?: string;
            assets?: string;
        };
        expect(Object.keys(files)).toContain(packaged.css ?? '');
        expect(manifest.css).toBe(packaged.css);
        expect(manifest.assets).toBe(packaged.assets);
    });

    it('answers 404 for a skin that is not installed', async () => {
        const response = await call('GET', '/api/skins/no-such-skin/export');
        expect(response.statusCode).toBe(404);
    });
});
