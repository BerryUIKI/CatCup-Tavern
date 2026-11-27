import { describe, expect, it } from 'vitest';
import { SKIN_TOKENS, SKIN_VARIABLES, skinManifestSchema } from '../schemas/skin.js';
import {
    buildSkinManifest,
    draftTokenCount,
    draftTokens,
    draftValuesFromManifest,
    emptyDraftValues,
    SKIN_FIELD_GROUPS,
    SKIN_TOKEN_FIELDS,
    skinExportName,
    slugifySkinId,
    uniqueSkinId,
} from './draft.js';

/**
 * The editor's field list is derived from the whitelist, and these cases are
 * what keeps that true: if a token is added to `SKIN_TOKENS` and the editor
 * does not show it, the first test fails; if the editor ever shows something
 * the schema would refuse, the same test fails from the other direction.
 */

const manifest = {
    format: 'catcup.skin',
    formatVersion: 1,
    id: 'grimoire-night',
    name: 'Grimoire Night',
    version: '1.2.0',
    scope: 'app',
    colorScheme: 'dark',
    tokens: {
        color: { surface: '#16161f', amber: '#c9a227' },
        radius: { xl: '8px' },
        spacing: '0.24rem',
    },
};

const meta = {
    id: 'grimoire-night',
    name: 'Grimoire Night',
    description: 'Cool ink and old gold.',
    version: '1.2.0',
    author: '',
    scope: 'app' as const,
    colorScheme: 'dark' as const,
};

describe('the field list comes from the whitelist', () => {
    it('shows exactly the variables the schema accepts', () => {
        const shown = SKIN_TOKEN_FIELDS.map((field) => field.variable).sort();
        expect(shown).toEqual([...SKIN_VARIABLES].sort());
    });

    it('gives every group in SKIN_TOKENS its own section, and nothing else', () => {
        const groupIds = SKIN_FIELD_GROUPS.map((group) => group.id);
        expect(groupIds).toEqual(['color', 'radius', 'scalars', 'font', 'text', 'shadow', 'other']);
    });

    it('picks a colour picker for colours and a text field for everything else', () => {
        for (const field of SKIN_TOKEN_FIELDS) {
            expect(field.control, field.variable).toBe(field.group === 'color' ? 'color' : 'text');
        }
    });

    it('has a control for every member of every group', () => {
        for (const [group, names] of Object.entries(SKIN_TOKENS)) {
            for (const name of names) {
                const field = SKIN_TOKEN_FIELDS.find((entry) => entry.group === group && entry.name === name);
                expect(field, `${group}/${name}`).toBeDefined();
            }
        }
    });

    it('labels every field, without falling back to a bare name', () => {
        for (const field of SKIN_TOKEN_FIELDS) {
            expect(field.label.trim(), field.variable).not.toBe('');
        }
    });
});

describe('a draft only writes what it changed', () => {
    it('starts empty and produces no tokens at all', () => {
        const values = emptyDraftValues();
        expect(draftTokens(values)).toEqual({});
        expect(draftTokenCount(values)).toBe(0);
    });

    it('omits a token left blank rather than writing the built-in value', () => {
        const values = { ...emptyDraftValues(), '--color-surface': '#16161f', '--color-ink': '   ' };
        expect(draftTokens(values)).toEqual({ color: { surface: '#16161f' } });
    });

    it('drops a group that ends up with no members', () => {
        const values = { ...emptyDraftValues(), '--radius-xl': '8px' };
        const tokens = draftTokens(values);
        expect(tokens).toEqual({ radius: { xl: '8px' } });
        expect('color' in tokens).toBe(false);
    });

    it('writes spacing at the top level, where the schema puts it', () => {
        const values = { ...emptyDraftValues(), '--spacing': '0.2rem' };
        expect(draftTokens(values)).toEqual({ spacing: '0.2rem' });
    });

    it('reads an installed manifest back into the fields it came from', () => {
        const parsed = skinManifestSchema.parse(manifest);
        const values = draftValuesFromManifest(parsed);
        expect(values['--color-surface']).toBe('#16161f');
        expect(values['--color-amber']).toBe('#c9a227');
        expect(values['--radius-xl']).toBe('8px');
        expect(values['--spacing']).toBe('0.24rem');
        expect(values['--color-muted']).toBe('');
    });

    it('round-trips a manifest through the editor unchanged', () => {
        const parsed = skinManifestSchema.parse(manifest);
        const built = buildSkinManifest(meta, draftValuesFromManifest(parsed), parsed);
        expect(built.ok).toBe(true);
        if (!built.ok) {
            return;
        }
        expect(built.manifest.tokens).toEqual(parsed.tokens);
    });
});

describe('buildSkinManifest', () => {
    it('validates before it returns, naming the field that is wrong', () => {
        const built = buildSkinManifest({ ...meta, id: '' }, emptyDraftValues());
        expect(built.ok).toBe(false);
        if (built.ok) {
            return;
        }
        expect(built.error).toContain('id');
    });

    it('refuses a value that could escape its declaration', () => {
        const values = { ...emptyDraftValues(), '--color-surface': '#fff; background: red' };
        const built = buildSkinManifest(meta, values);
        expect(built.ok).toBe(false);
    });

    it('keeps the fields the editor does not own, css and assets among them', () => {
        const base = skinManifestSchema.parse({ ...manifest, css: 'skin.css', assets: 'media/index.json' });
        const built = buildSkinManifest(meta, draftValuesFromManifest(base), base);
        expect(built.ok).toBe(true);
        if (!built.ok) {
            return;
        }
        expect(built.manifest.css).toBe('skin.css');
        expect(built.manifest.assets).toBe('media/index.json');
    });

    it('drops an optional string that was cleared rather than storing it empty', () => {
        const built = buildSkinManifest({ ...meta, author: '   ' }, emptyDraftValues());
        expect(built.ok).toBe(true);
        if (!built.ok) {
            return;
        }
        expect('author' in built.manifest).toBe(false);
        expect(built.manifest.description).toBe('Cool ink and old gold.');
    });

    it('keeps an unknown field a newer format added', () => {
        const base = skinManifestSchema.parse({ ...manifest, futureField: { kept: true } });
        const built = buildSkinManifest(meta, draftValuesFromManifest(base), base);
        expect(built.ok).toBe(true);
        if (!built.ok) {
            return;
        }
        expect((built.manifest as Record<string, unknown>).futureField).toEqual({ kept: true });
    });
});

describe('ids', () => {
    it('makes a file-name-safe id from a name', () => {
        expect(slugifySkinId('Grimoire Night')).toBe('grimoire-night');
        expect(slugifySkinId('  Café  Noir! ')).toBe('cafe-noir');
        expect(slugifySkinId('///')).toBe('skin');
    });

    it('never reuses an installed id', () => {
        expect(uniqueSkinId('My skin', [])).toBe('my-skin');
        expect(uniqueSkinId('My skin', ['my-skin'])).toBe('my-skin-2');
        expect(uniqueSkinId('My skin', ['my-skin', 'my-skin-2'])).toBe('my-skin-3');
    });

    it('names an export after the skin, without characters a file system hates', () => {
        expect(skinExportName({ id: 'grimoire-night', name: 'Grimoire Night' })).toBe('Grimoire_Night');
        expect(skinExportName({ id: 'x', name: '   ' })).toBe('x');
    });
});
