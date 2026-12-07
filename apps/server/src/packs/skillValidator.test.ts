import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { GAME_PACK_FIELD_KEYS } from '@catcup/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { assetPath } from '../assets.js';
import { config } from '../config.js';

/**
 * The distill skill's validator, held to the host's own format.
 *
 * `validate-pack.mjs` lives in `.claude/skills/` and may not import from
 * `apps/` — a skill runs in a checkout that may never have been built — so it
 * re-implements the shapes in `packages/shared/src/schemas/game.ts` and the
 * references in `game/resolve.ts` by hand. Two hand-written readings of one
 * format drift; #215 is what that looks like, where the validator reported
 * hundreds of problems on packs that install and told a pack author to write
 * `requires` against entity ids when the host reads task ids.
 *
 * These cases are the pin. The first is the one that would have caught every
 * row of #215's table: the app's own sample pack installs through the real
 * reader, so a validator that refuses it is wrong about the format. The other
 * two are the mistakes that are worst to get backwards — a `requires` naming an
 * entity instead of a task, and a game file read without its wrapper.
 *
 * The script is run as a child process rather than imported: that is how a
 * person runs it, its exit code is its answer, and `--json` is a contract the
 * skill documents.
 */

let workDir: string;

/** Where the skill lives, resolved from the repo root rather than the test's own folder. */
const VALIDATOR = path.join(config.repoRoot, '.claude', 'skills', 'catcup-distill', 'scripts', 'validate-pack.mjs');

interface ValidatorResult {
    code: number;
    problems: string[];
    notes: string[];
}

function runValidator(dir: string): ValidatorResult {
    const result = spawnSync(process.execPath, [VALIDATOR, dir, '--game-only', '--json'], {
        encoding: 'utf8',
    });
    const parsed = JSON.parse(result.stdout) as { ok: boolean; problems: string[]; notes: string[] };
    return { code: result.status ?? -1, problems: parsed.problems, notes: parsed.notes };
}

/**
 * The sample pack, laid out the way the skill delivers one: `game/` inside a
 * pack folder.
 */
async function copySample(): Promise<string> {
    const packDir = path.join(workDir, 'pack');
    await cp(assetPath('samples/sample-game'), path.join(packDir, 'game'), { recursive: true });
    return packDir;
}

beforeEach(async () => {
    workDir = await mkdtemp(path.join(tmpdir(), 'catcup-skill-validator-'));
});

afterEach(async () => {
    await rm(workDir, { recursive: true, force: true });
});

describe('the distill skill’s game-pack validator', () => {
    it('keeps the standalone known keys in sync with the schemas', async () => {
        const source = await readFile(VALIDATOR, 'utf8');
        for (const [kind, keys] of Object.entries(GAME_PACK_FIELD_KEYS)) {
            const list = source.match(new RegExp(`^ +${kind}:\\s*'([^']+)'`, 'm'))?.[1];
            expect(list?.split(' ').sort()).toEqual([...keys].sort());
        }
    });

    it('notes a misplaced task requires without rejecting the pack', async () => {
        const packDir = await copySample();
        const file = path.join(packDir, 'game', 'content', 'subjects.json');
        const content = JSON.parse(await readFile(file, 'utf8'));
        content.entities[0].tasks[0].requires = ['not-a-gate'];
        await writeFile(file, JSON.stringify(content));
        const result = runValidator(packDir);
        expect(result.code).toBe(0);
        expect(result.problems).toEqual([]);
        expect(result.notes).toEqual(
            expect.arrayContaining([expect.stringContaining('entities[0].tasks[0].requires: unknown field')]),
        );
    });

    it('reports nothing on the sample pack the app itself installs', () => {
        // The sample goes through `parsePack` and `resolveGame` in this build, so
        // the host has already said it is valid. A validator that disagrees is
        // the bug, not the pack.
        return copySample().then((packDir) => {
            const result = runValidator(packDir);
            expect(result.problems).toEqual([]);
            expect(result.code).toBe(0);
        });
    });

    it('refuses a `requires` naming an entity, and says the word task', async () => {
        // #215's worst row: the validator used to compare `requires` against
        // entity ids, so a pack written to its rule installed and then reported
        // "X is not a task" for every requirement.
        const packDir = await copySample();
        const file = path.join(packDir, 'game', 'content', 'subjects.json');
        const content = JSON.parse(await readFile(file, 'utf8')) as {
            entities: Array<{ requires: string[] }>;
        };
        const locked = content.entities.find((entity) => entity.requires.length > 0);
        if (!locked) {
            throw new Error('the sample has no entity with a requires list');
        }
        locked.requires = ['posture'];

        await writeFile(file, JSON.stringify(content, null, 4));

        const result = runValidator(packDir);
        expect(result.code).toBe(1);
        expect(result.problems.join('\n')).toMatch(/requires "posture", which is not a task/);
    });

    it('refuses a game file written without its wrapper', async () => {
        // `state.json` is `{ format, formatVersion, keys }`, not a bare key map.
        // Reading it raw made `format` and `formatVersion` look like state keys.
        const packDir = await copySample();
        const file = path.join(packDir, 'game', 'state.json');
        const wrapped = JSON.parse(await readFile(file, 'utf8')) as { keys: Record<string, unknown> };
        await writeFile(file, JSON.stringify(wrapped.keys, null, 4));

        const result = runValidator(packDir);
        expect(result.code).toBe(1);
        expect(result.problems.join('\n')).toMatch(/no "keys"/);
    });
});
