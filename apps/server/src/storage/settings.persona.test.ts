import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AppSettings } from '@catcup/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as SettingsStore from './settings.js';

/**
 * The default persona's name, and what happens to a profile that still carries
 * the old one.
 *
 * A settings file is the person's data, so the one value that may be rewritten
 * on read is one the person never chose: `name: 'You'` was written by every
 * build before this one, and a `{{user}}` that reads as the reader is what made
 * a model answer as if it were the user. A name that is anything else is a
 * choice and must survive the load untouched.
 */

let root: string;
let settings: typeof SettingsStore;
let profileDir: string;

/** Point the module at `root` and a fresh `alpha` profile holding `file`. */
async function load(file: unknown): Promise<AppSettings> {
    profileDir = path.join(root, 'profiles', 'alpha');
    await mkdir(profileDir, { recursive: true });
    await writeFile(path.join(profileDir, 'settings.json'), JSON.stringify(file));

    vi.resetModules();
    settings = await import('./settings.js');
    const profiles = await import('./profiles.js');
    await profiles.activateProfile('alpha');
    return settings.getSettings();
}

beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'catcup-persona-name-'));
    vi.stubEnv('CATCUP_DATA_DIR', root);
});

afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
});

describe('the built-in persona name', () => {
    it('corrects the `You` every earlier build wrote, and stores the correction', async () => {
        const loaded = await load({
            personas: [{ id: 'default', name: 'You', description: '' }],
            activePersonaId: 'default',
        });
        expect(loaded?.personas[0]?.name).toBe('User');

        // Stored, not only applied in memory: the next start has no migration
        // to run, so a file left saying `You` would undo this on reboot.
        const written = JSON.parse(await readFile(path.join(profileDir, 'settings.json'), 'utf8')) as {
            personas: Array<{ name: string }>;
        };
        expect(written.personas[0]?.name).toBe('User');
    });

    it('leaves a name the person chose alone', async () => {
        const loaded = await load({
            personas: [{ id: 'default', name: 'Alex', description: 'A curious traveler.' }],
            activePersonaId: 'default',
        });
        expect(loaded?.personas[0]?.name).toBe('Alex');
    });

    it('leaves a list the person has edited alone, even if it holds a `You`', async () => {
        const loaded = await load({
            personas: [
                { id: 'default', name: 'You', description: '' },
                { id: 'second', name: 'Alex', description: '' },
            ],
            activePersonaId: 'default',
        });
        // Two entries means the list was edited by hand, and `You` among them
        // may be deliberate. Only the untouched single-persona file is corrected.
        expect(loaded?.personas.map((persona) => persona.name)).toEqual(['You', 'Alex']);
    });
});
