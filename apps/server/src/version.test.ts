import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { config } from './config.js';
import { APP_VERSION } from './version.js';

/**
 * The host's own version, and the reason it is read rather than written.
 *
 * `gameManifestSchema`'s `engine.min` is checked against this number, so a
 * build that reports the wrong one refuses packs it can run — or worse, runs a
 * pack that needs a host it does not have. It sat at `'0.4.0'` through three
 * releases because nothing read it. These cases hold it to the package.
 */
describe('APP_VERSION', () => {
    const packageVersion = (
        JSON.parse(readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf8')) as { version: string }
    ).version;

    it('is the version in apps/server/package.json', () => {
        expect(APP_VERSION).toBe(packageVersion);
    });

    it('is three dotted numbers, which is all `engine.min` compares', () => {
        // A pre-release suffix would be compared as unreadable, so a version
        // that carries one is a release decision rather than an accident here.
        expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    });

    it('is what the server reports, not a second copy', () => {
        expect(config.version).toBe(APP_VERSION);
    });
});
