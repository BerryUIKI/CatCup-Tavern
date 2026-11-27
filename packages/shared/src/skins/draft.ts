import {
    SKIN_TOKENS,
    type SkinManifest,
    type SkinScope,
    type SkinTokenGroup,
    type SkinTokens,
    skinManifestSchema,
    skinTokensSchema,
    skinTokenVariable,
} from '../schemas/skin.js';
import { BUILTIN_COLORS } from './contrast.js';

/**
 * The editor's model of a skin, kept away from React.
 *
 * Everything here is derived from the schema rather than written down twice.
 * The field list is `SKIN_TOKENS` flattened, so adding a name to the whitelist
 * adds a field to the editor with no other change — and a name the schema does
 * not know cannot reach the editor at all, which is what keeps the whitelist a
 * whitelist instead of a suggestion. A test beside this file asserts the field
 * list and `SKIN_VARIABLES` contain exactly the same names.
 *
 * The one rule the rest of the module is built around: **an untouched token is
 * absent, not defaulted.** A draft value of `''` means "inherit the built-in
 * theme", and it produces no key in `tokens` — that is what makes a skin that
 * changes two colours a two-line file rather than a forty-line one that freezes
 * every other value at whatever this release happened to ship.
 */

/** Which control a field gets. A colour gets a picker; everything else is text. */
export type SkinFieldControl = 'color' | 'text';

export interface SkinTokenField {
    /** A `SKIN_TOKENS` group, or `scalars` for the top-level values beside them. */
    group: SkinTokenGroup | 'scalars';
    /** The member name inside the group. Empty on a scalar, which has no member. */
    name: string;
    /** The custom property this field writes, e.g. `--color-ink`. */
    variable: string;
    /** What the field is called in the panel. */
    label: string;
    control: SkinFieldControl;
}

/**
 * Names whose humanised form would read badly.
 *
 * Deliberately partial: anything missing falls back to the name with its
 * hyphens turned into spaces, so a token added tomorrow still gets a field and
 * a label without anyone remembering to come back here.
 */
const FIELD_LABELS: Record<string, string> = {
    'color/ink': 'Ink (deepest background)',
    'color/ink-soft': 'Ink soft',
    'color/surface': 'Surface',
    'color/surface-2': 'Surface, raised',
    'color/surface-3': 'Surface, highest',
    'color/line': 'Border',
    'color/line-soft': 'Border, faint',
    'color/parchment': 'Parchment (body text)',
    'color/parchment-dim': 'Parchment dim',
    'color/muted': 'Muted text',
    'color/amber': 'Amber (accent)',
    'color/amber-strong': 'Amber, bright',
    'color/ember': 'Ember',
    'color/wine': 'Wine (warning fill)',
    'color/sage': 'Sage',
    'color/danger': 'Danger text',
    'color/danger-strong': 'Danger, bright',
    'radius/lg': 'Large',
    'radius/xl': 'Extra large',
    'radius/2xl': 'Double extra large',
    'font/display': 'Display',
    'font/sans': 'Body',
    'font/mono': 'Monospace',
    'text/caption': 'Caption',
    'text/footnote': 'Footnote',
    'text/code': 'Code',
    'text/body': 'Body',
    'shadow/card': 'Card',
    'shadow/raised': 'Raised',
    'shadow/float': 'Floating',
    'other/page-top': 'Page top',
    'other/page-bottom': 'Page bottom',
    'other/glow-a': 'Glow, first',
    'other/glow-b': 'Glow, second',
    'other/grain-opacity': 'Grain opacity',
    'other/md-em': 'Markdown emphasis',
    'other/md-strong': 'Markdown strong',
    'other/md-code-surface': 'Inline code background',
    'other/md-pre-surface': 'Code block background',
    'other/scrollbar-thumb': 'Scrollbar thumb',
    'other/scrollbar-thumb-hover': 'Scrollbar thumb, hovered',
    'other/selection-surface': 'Selected text background',
    'other/selection-text': 'Selected text',
    'other/avatar-sat': 'Avatar saturation',
    'other/avatar-light': 'Avatar brightness',
    'other/logo-glow': 'Logo halo',
    'scalars/spacing': 'Density',
};

function humanise(name: string): string {
    const spaced = name.replace(/-/g, ' ');
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function fieldLabel(group: SkinTokenField['group'], name: string): string {
    return FIELD_LABELS[`${group}/${name}`] ?? humanise(name);
}

/** The top-level scalars `skinTokensSchema` declares beside the groups. */
const SCALAR_TOKENS: readonly string[] = Object.entries(skinTokensSchema.shape)
    .filter(([key]) => !(key in SKIN_TOKENS))
    .map(([key]) => key);

/**
 * Every field the editor shows, in the order it shows them.
 *
 * Derived, not listed: the groups are `SKIN_TOKENS`' own keys in declaration
 * order, and the scalars — today only `spacing` — are whatever
 * `skinTokensSchema` declares outside those groups. The scalars sit after
 * `radius` because they are the other geometry lever; that placement is the
 * only thing here written by hand.
 */
export const SKIN_TOKEN_FIELDS: readonly SkinTokenField[] = (() => {
    const fields: SkinTokenField[] = [];
    const scalarFields = (): SkinTokenField[] =>
        SCALAR_TOKENS.map((name) => ({
            group: 'scalars' as const,
            name,
            variable: `--${name}`,
            label: FIELD_LABELS[`scalars/${name}`] ?? humanise(name),
            control: 'text' as const,
        }));

    for (const group of Object.keys(SKIN_TOKENS) as SkinTokenGroup[]) {
        if (group === 'font' && fields.length > 0 && fields[fields.length - 1]?.group !== 'scalars') {
            // Geometry before type.
            fields.push(...scalarFields());
        }
        for (const name of SKIN_TOKENS[group]) {
            fields.push({
                group,
                name,
                variable: skinTokenVariable(group, name),
                label: fieldLabel(group, name),
                control: group === 'color' ? 'color' : 'text',
            });
        }
    }
    // A whitelist with no `font` group would never have reached the branch
    // above, so the scalars are appended here if nothing has added them yet.
    if (!fields.some((field) => field.group === 'scalars')) {
        fields.push(...scalarFields());
    }
    return fields;
})();

export interface SkinFieldGroup {
    /** A `SKIN_TOKENS` group, or `scalars` for the top-level values beside them. */
    id: SkinTokenGroup | 'scalars';
    label: string;
    description: string;
    fields: SkinTokenField[];
}

const GROUP_COPY: Record<SkinTokenField['group'], { label: string; description: string }> = {
    color: {
        label: 'Colours',
        description: 'The palette everything readable is painted with. Check the contrast readout below.',
    },
    radius: { label: 'Corners', description: 'How rounded a panel, a control or a card is.' },
    scalars: { label: 'Spacing', description: 'One number the whole layout multiplies. Lower is denser.' },
    font: { label: 'Typefaces', description: 'A font stack, exactly as CSS would write it.' },
    text: { label: 'Text sizes', description: 'The four sizes the interface names instead of typing.' },
    shadow: { label: 'Elevation', description: 'A full CSS box-shadow for each of the three roles.' },
    other: {
        label: 'Atmosphere and details',
        description: 'The page glow, the noise, the scrollbar, selected text and the markdown accents.',
    },
};

export const SKIN_FIELD_GROUPS: readonly SkinFieldGroup[] = (() => {
    const groups: SkinFieldGroup[] = [];
    for (const field of SKIN_TOKEN_FIELDS) {
        const last = groups[groups.length - 1];
        if (last && last.id === field.group) {
            last.fields.push(field);
            continue;
        }
        const copy = GROUP_COPY[field.group];
        groups.push({ id: field.group, label: copy.label, description: copy.description, fields: [field] });
    }
    return groups;
})();

/** A colour a field shows when nothing is set, as `#rrggbb`, or `null`. */
export function builtinColor(name: string): string | null {
    const value = (BUILTIN_COLORS as Record<string, string>)[name];
    return value ?? null;
}

/**
 * What the editor holds: one string per variable, `''` for "inherits".
 *
 * Keyed by the custom property rather than by group and name, because that is
 * what the preview writes and what the diff between two drafts is about.
 */
export type SkinDraftValues = Record<string, string>;

/** No tokens set — the built-in theme, expressed as a skin that changes nothing. */
export function emptyDraftValues(): SkinDraftValues {
    return Object.fromEntries(SKIN_TOKEN_FIELDS.map((field) => [field.variable, '']));
}

/** Read an installed manifest back into the editor. */
export function draftValuesFromManifest(manifest: SkinManifest): SkinDraftValues {
    const values = emptyDraftValues();
    const tokens = manifest.tokens ?? {};
    for (const field of SKIN_TOKEN_FIELDS) {
        if (field.group === 'scalars') {
            values[field.variable] = tokens.spacing ?? '';
            continue;
        }
        const group = (tokens as Record<string, unknown>)[field.group];
        if (!group || typeof group !== 'object') {
            continue;
        }
        const value = (group as Record<string, unknown>)[field.name];
        if (typeof value === 'string') {
            values[field.variable] = value;
        }
    }
    return values;
}

/**
 * Turn the editor's strings into a manifest `tokens` object.
 *
 * An empty or whitespace-only value is dropped, and so is a group that ends up
 * with no members: `{ "color": {} }` is not a smaller way of writing `{}`, it
 * is a schema shape with nothing in it, and leaving it out keeps the file the
 * size of the change it makes.
 */
export function draftTokens(values: SkinDraftValues): SkinTokens {
    const tokens: Record<string, Record<string, string> | string> = {};
    for (const field of SKIN_TOKEN_FIELDS) {
        const value = (values[field.variable] ?? '').trim();
        if (!value) {
            continue;
        }
        if (field.group === 'scalars') {
            tokens[field.name] = value;
            continue;
        }
        const group = (tokens[field.group] as Record<string, string> | undefined) ?? {};
        group[field.name] = value;
        tokens[field.group] = group;
    }
    return tokens as SkinTokens;
}

/** How many tokens a draft sets — the "this skin changes N values" line. */
export function draftTokenCount(values: SkinDraftValues): number {
    return SKIN_TOKEN_FIELDS.filter((field) => (values[field.variable] ?? '').trim()).length;
}

/** Everything about a skin that is not a token. */
export interface SkinDraftMeta {
    id: string;
    name: string;
    description: string;
    version: string;
    author: string;
    scope: SkinScope;
    colorScheme: SkinManifest['colorScheme'];
}

export type SkinBuildResult = { ok: true; manifest: SkinManifest } | { ok: false; error: string };

/**
 * Build the manifest the editor will save, and check it before it leaves.
 *
 * `base` is the installed manifest when an edit started from one. Its fields
 * are spread first so everything the editor does not own survives — notably
 * `css`, `assets` and any field a newer format added, which
 * `skinManifestSchema` promises to keep.
 *
 * Validation here is the same `skinManifestSchema` the install path runs, so a
 * value this refuses would be refused by the route as well; doing it in the
 * browser is what lets the message appear beside the field that caused it
 * instead of as a failed request.
 */
export function buildSkinManifest(
    meta: SkinDraftMeta,
    values: SkinDraftValues,
    base: SkinManifest | null = null,
): SkinBuildResult {
    const raw: Record<string, unknown> = {
        ...(base ?? {}),
        format: 'catcup.skin',
        formatVersion: 1,
        id: meta.id.trim(),
        name: meta.name.trim(),
        version: meta.version.trim() || '1.0.0',
        scope: meta.scope,
        colorScheme: meta.colorScheme,
        tokens: draftTokens(values),
    };
    // An optional string the person cleared is removed rather than written as
    // an empty one, so the manifest says nothing about it.
    for (const key of ['description', 'author'] as const) {
        if (meta[key].trim()) {
            raw[key] = meta[key].trim();
        } else {
            delete raw[key];
        }
    }

    const parsed = skinManifestSchema.safeParse(raw);
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const where = issue?.path.join('.') || 'manifest';
        return { ok: false, error: `${where}: ${issue?.message ?? 'the manifest is not valid'}` };
    }
    return { ok: true, manifest: parsed.data };
}

/**
 * A URL-safe id from a name.
 *
 * Lower-case, ASCII, hyphens: the id becomes a file name on every shape this
 * app runs on, and an id that needs escaping is an id that eventually breaks a
 * path. An empty slug falls back to `skin` rather than to nothing, because
 * `skinManifestSchema` requires the id to be non-empty.
 */
export function slugifySkinId(name: string): string {
    const slug = name
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60)
        .replace(/-+$/g, '');
    return slug || 'skin';
}

/**
 * The first id derived from `name` that no installed skin already uses.
 *
 * Two skins cannot share an id — it is the file name and what the selection
 * stores — so a second "My skin" becomes `my-skin-2` rather than silently
 * replacing the first.
 */
export function uniqueSkinId(name: string, taken: Iterable<string>): string {
    const used = new Set(taken);
    const base = slugifySkinId(name);
    if (!used.has(base)) {
        return base;
    }
    for (let suffix = 2; suffix < 1000; suffix += 1) {
        const candidate = `${base}-${suffix}`;
        if (!used.has(candidate)) {
            return candidate;
        }
    }
    return `${base}-${Date.now()}`;
}

/** The file name an export of this skin gets, without the extension. */
export function skinExportName(manifest: Pick<SkinManifest, 'id' | 'name'>): string {
    const base = manifest.name.trim() || manifest.id.trim();
    const safe = base.replace(/[^\w.-]+/g, '_').replace(/^[._]+/, '');
    return safe || 'skin';
}
