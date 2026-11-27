import {
    buildSkinManifest,
    checkSkin,
    draftTokenCount,
    draftTokens,
    draftValuesFromManifest,
    effectiveColors,
    emptyDraftValues,
    SKIN_CONTRAST_FLOOR,
    SKIN_CONTRAST_PAIRS,
    SKIN_FIELD_GROUPS,
    type SkinDraftMeta,
    type SkinDraftValues,
    type SkinFieldGroup,
    type SkinManifest,
    type SkinScope,
    type SkinTokenField,
    skinCustomProperties,
    uniqueSkinId,
} from '@catcup/shared';
import { AlertTriangle, Check, Download, Save, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { useInstallSkin, useSkins } from '../hooks/data';
import { cn } from '../lib/cn';
import { type RegisterSettingsDraft, useSettingsDraftHandle } from '../lib/settingsDraft';
import { useAppStore } from '../store/app';
import type { InstalledSkin } from '../store/skin';
import { Modal } from './Modal';
import { Select } from './Select';
import { SkinSurface } from './SkinSurface';
import { Spinner } from './Spinner';

/** The built-in palette, for the picker of a token that has no value of its own. */
const BUILTIN = effectiveColors({});

function pickerColor(variable: string, value: string): string {
    const trimmed = value.trim();
    if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
        return trimmed;
    }
    // `--color-surface` → the built-in `surface`, so an untouched field shows
    // the colour the preview beside it is painting.
    return BUILTIN[variable.replace(/^--color-/, '')] ?? '#000000';
}

function TokenField({
    field,
    value,
    onChange,
    idPrefix,
}: {
    field: SkinTokenField;
    value: string;
    onChange: (next: string) => void;
    idPrefix: string;
}) {
    const id = `${idPrefix}-${field.variable.replace(/^--/, '')}`;
    const isSet = Boolean(value.trim());

    return (
        <div>
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={id} className="text-xs text-parchment-dim">
                    {field.label}
                </label>
                <span className="truncate font-mono text-caption text-muted">{field.variable}</span>
            </div>
            <div className="mt-1 flex items-center gap-2">
                {field.control === 'color' ? (
                    <input
                        type="color"
                        aria-label={`${field.label} picker`}
                        className="size-9 shrink-0 cursor-pointer rounded-lg border border-line bg-ink-soft p-0.5"
                        value={pickerColor(field.variable, value)}
                        onChange={(event) => onChange(event.target.value)}
                    />
                ) : null}
                <input
                    id={id}
                    className="input-shell font-mono text-code"
                    value={value}
                    placeholder={field.control === 'color' ? `inherit (${pickerColor(field.variable, '')})` : 'inherit'}
                    spellCheck={false}
                    onChange={(event) => onChange(event.target.value)}
                />
                <button
                    type="button"
                    className="icon-btn shrink-0"
                    title={isSet ? 'Clear, and inherit the built-in value' : 'Inheriting the built-in value'}
                    aria-label={`Clear ${field.label}`}
                    disabled={!isSet}
                    onClick={() => onChange('')}
                >
                    <X size={14} />
                </button>
            </div>
        </div>
    );
}

/** One collapsible section of fields, open when it has something set. */
function FieldGroup({
    group,
    values,
    onChange,
    idPrefix,
}: {
    group: SkinFieldGroup;
    values: SkinDraftValues;
    onChange: (variable: string, value: string) => void;
    idPrefix: string;
}) {
    const set = group.fields.filter((field) => (values[field.variable] ?? '').trim()).length;
    return (
        <details open={set > 0 || group.id === 'color'} className="rounded-xl border border-line bg-surface/40">
            <summary className="flex cursor-pointer items-center gap-2 px-3 py-2.5 text-sm text-parchment">
                <span className="flex-1">{group.label}</span>
                <span className="text-footnote text-muted">
                    {set === 0 ? 'all inherited' : `${set} of ${group.fields.length} set`}
                </span>
            </summary>
            <div className="space-y-3 border-t border-line-soft px-3 py-3">
                <p className="text-footnote leading-relaxed text-muted">{group.description}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                    {group.fields.map((field) => (
                        <TokenField
                            key={field.variable}
                            field={field}
                            value={values[field.variable] ?? ''}
                            onChange={(next) => onChange(field.variable, next)}
                            idPrefix={idPrefix}
                        />
                    ))}
                </div>
            </div>
        </details>
    );
}

/**
 * The visual skin editor: a form over the token whitelist, with a live preview.
 *
 * Three rules shape the whole component, and each is taken from the format
 * rather than invented here:
 *
 * 1. **The field list is `SKIN_FIELD_GROUPS`, which is derived from
 *    `SKIN_TOKENS`.** Nothing in this file names a token. Add one to the
 *    whitelist and it appears under its group with no other change.
 * 2. **An empty field is an absent token.** Clearing a value restores the
 *    built-in theme for that one property, so a skin that changes two colours
 *    saves a two-line `tokens` object rather than freezing the whole palette.
 * 3. **A warning does not block a save.** The install review sheet already
 *    says so, and this readout is the same `checkSkin` over the same pairs, so
 *    the two cannot disagree about whether a skin is hard to read.
 *
 * There is deliberately no stylesheet field, and no field for a token outside
 * the whitelist. A sheet is a package member written by hand; an editor that
 * could write arbitrary CSS would have to decide what a skin's scope means,
 * which is a different feature (RFC 0007 §What this does not do).
 */

/** What the form holds: the tokens, and the fields beside them. */
interface Draft {
    meta: SkinDraftMeta;
    values: SkinDraftValues;
}

function draftFor(base: SkinManifest | null, taken: string[]): Draft {
    return {
        meta: {
            id: base?.id ?? uniqueSkinId('My skin', taken),
            name: base?.name ?? 'My skin',
            description: base?.description ?? '',
            version: base?.version ?? '1.0.0',
            author: base?.author ?? '',
            scope: base?.scope ?? 'app',
            colorScheme: base?.colorScheme ?? 'dark',
        },
        values: base ? draftValuesFromManifest(base) : emptyDraftValues(),
    };
}

function sameDraft(left: Draft, right: Draft): boolean {
    return JSON.stringify(left) === JSON.stringify(right);
}

export interface SkinEditorProps {
    open: boolean;
    onClose: () => void;
    /** The skin being edited, or `null` for a new one. */
    skin: InstalledSkin | null;
    /** Told after a save, so the panel can select a skin that was created here. */
    onSaved?: (id: string) => void;
    registerDraft?: RegisterSettingsDraft;
}
export function SkinEditor({ open, onClose, skin, onSaved, registerDraft }: SkinEditorProps) {
    const skinsQuery = useSkins();
    const installSkin = useInstallSkin();
    const pushToast = useAppStore((state) => state.pushToast);
    const idPrefix = useId();

    /**
     * The stored manifest, so a save keeps the fields this form does not own.
     *
     * `css` and `assets` are the ones that matter: a skin installed from a
     * package has them, this form has no field for them, and dropping them on
     * save would quietly turn a packaged skin into a bare token file.
     */
    const base = useMemo<SkinManifest | null>(() => {
        if (!skin) {
            return null;
        }
        return skinsQuery.data?.skins.find((entry) => entry.id === skin.id) ?? null;
    }, [skin, skinsQuery.data]);

    const taken = useMemo(() => (skinsQuery.data?.skins ?? []).map((entry) => entry.id), [skinsQuery.data]);

    const [saved, setSaved] = useState<Draft | null>(null);
    const [draft, setDraft] = useState<Draft>(() => draftFor(null, []));
    const [error, setError] = useState<string | null>(null);
    /** Once someone types an id, the name stops rewriting it. */
    const idEdited = useRef(false);
    /** The manifest this form was last loaded from, so it loads exactly once. */
    const loadedFrom = useRef<string | null>(skin === null ? 'new' : null);
    const draftRef = useRef(draft);
    draftRef.current = draft;
    const savedRef = useRef(saved);
    savedRef.current = saved;

    const load = (next: Draft) => {
        draftRef.current = next;
        savedRef.current = next;
        setDraft(next);
        setSaved(next);
        setError(null);
        idEdited.current = skin !== null;
    };

    /**
     * Fill the form: once from the stored manifest, and nothing after that.
     *
     * The panel remounts this editor when its target changes (`key` on the
     * dialog), so "load once per skin" is all this has to do. Reloading on
     * every refetch would overwrite an edit in progress, which is exactly what
     * the save button and its leave guard exist to prevent.
     */
    useEffect(() => {
        if (!open) {
            // A closed dialog forgets what it loaded, so reopening the same
            // skin reads the manifest again rather than a stale copy.
            loadedFrom.current = skin === null ? 'new' : null;
            return;
        }

        if (skin !== null) {
            // A named skin waits for its manifest: without it the id, scope and
            // every token would load as a new skin's defaults.
            if (base === null || loadedFrom.current === base.id) {
                return;
            }
            loadedFrom.current = base.id;
            const next = draftFor(base, taken);
            draftRef.current = next;
            savedRef.current = next;
            setDraft(next);
            setSaved(next);
            setError(null);
            idEdited.current = true;
            return;
        }

        // A new skin's id follows its name. The list may still have been
        // loading when this mounted, so the id is worked out again here — but
        // only while the form is untouched, or a person's typing is undone.
        if (idEdited.current) {
            return;
        }
        const id = uniqueSkinId(draftFor(null, taken).meta.name, taken);
        if (id === draftRef.current.meta.id) {
            return;
        }
        const next: Draft = { ...draftRef.current, meta: { ...draftRef.current.meta, id } };
        draftRef.current = next;
        savedRef.current = next;
        setDraft(next);
        setSaved(next);
    }, [open, skin, base, taken]);

    const dirty = saved !== null && !sameDraft(draft, saved);

    const update = (patch: Partial<SkinDraftMeta>) => {
        setDraft((current) => ({ ...current, meta: { ...current.meta, ...patch } }));
    };

    const updateToken = (variable: string, value: string) => {
        setDraft((current) => ({ ...current, values: { ...current.values, [variable]: value } }));
    };

    const renameTo = (name: string) => {
        setDraft((current) => ({
            ...current,
            meta: {
                ...current.meta,
                name,
                // A new skin takes its id from its name until someone types one,
                // so "My skin" does not stay `my-skin` once it is renamed.
                ...(idEdited.current ? {} : { id: uniqueSkinId(name, taken) }),
            },
        }));
    };

    const built = useMemo(() => buildSkinManifest(draft.meta, draft.values, base), [draft, base]);
    const tokenCount = draftTokenCount(draft.values);
    const contrast = useMemo(() => checkSkin(draftTokens(draft.values), SKIN_CONTRAST_PAIRS), [draft.values]);

    /**
     * The draft as a skin the preview can wear.
     *
     * Through `skinCustomProperties` and `SkinSurface` rather than a bespoke
     * style object, so the box shows the same path an installed skin takes to
     * the window. `hasCss` is false: a stylesheet belongs to an installed skin
     * and is served from its own route.
     */
    const preview = useMemo<InstalledSkin>(
        () => ({
            id: draft.meta.id || 'draft',
            name: draft.meta.name.trim() || 'Untitled skin',
            scope: 'surface',
            colorScheme: draft.meta.colorScheme,
            hasCss: false,
            properties: skinCustomProperties({ tokens: draftTokens(draft.values) }),
        }),
        [draft],
    );

    const save = async (): Promise<boolean> => {
        if (!built.ok) {
            setError(built.error);
            return false;
        }
        try {
            const result = await installSkin.mutateAsync(built.manifest);
            const stored = result.skin;
            // The parent remounts this editor with the saved id once it hears,
            // so from here every later Save writes the same file.
            load(draftFor(stored, taken));
            pushToast(`${stored.name} was saved.`, 'success');
            onSaved?.(stored.id);
            return true;
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Could not save the skin.');
            return false;
        }
    };

    useSettingsDraftHandle(registerDraft, {
        isDirty: () => dirty,
        save,
        discard: () => load(draftFor(base, taken)),
    });

    const exportSkin = () => {
        if (!base) {
            pushToast('Save the skin before exporting it.', 'info');
            return;
        }
        // A plain navigation: the route sets the disposition, so the browser
        // names the file and the server's ZIP never has to pass through a blob.
        window.location.href = `/api/skins/${encodeURIComponent(base.id)}/export`;
    };

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={skin ? `Edit skin — ${skin.name}` : 'New skin'}
            widthClassName="max-w-5xl"
            bodyClassName="flex flex-col overflow-hidden"
        >
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="min-h-0 space-y-4 overflow-y-auto p-5">
                    <section className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <label className="label-text" htmlFor={`${idPrefix}-name`}>
                                Name
                            </label>
                            <input
                                id={`${idPrefix}-name`}
                                className="input-shell"
                                value={draft.meta.name}
                                onChange={(event) => renameTo(event.target.value)}
                            />
                        </div>
                        <div>
                            <label className="label-text" htmlFor={`${idPrefix}-id`}>
                                Id
                            </label>
                            <input
                                id={`${idPrefix}-id`}
                                className="input-shell font-mono text-code"
                                value={draft.meta.id}
                                disabled={skin !== null}
                                spellCheck={false}
                                onChange={(event) => {
                                    idEdited.current = true;
                                    update({ id: event.target.value });
                                }}
                            />
                            <p className="field-hint">
                                {skin
                                    ? 'A skin keeps the id it was installed under.'
                                    : 'The file name it is stored under. Follows the name until you type one.'}
                            </p>
                        </div>
                        <div>
                            <label className="label-text" htmlFor={`${idPrefix}-description`}>
                                Description
                            </label>
                            <input
                                id={`${idPrefix}-description`}
                                className="input-shell"
                                value={draft.meta.description}
                                placeholder="One sentence, shown in the list"
                                onChange={(event) => update({ description: event.target.value })}
                            />
                        </div>
                        <div>
                            <label className="label-text" htmlFor={`${idPrefix}-version`}>
                                Version
                            </label>
                            <input
                                id={`${idPrefix}-version`}
                                className="input-shell font-mono text-code"
                                value={draft.meta.version}
                                onChange={(event) => update({ version: event.target.value })}
                            />
                        </div>
                        <div>
                            <Select<SkinScope>
                                label="Applies to"
                                value={draft.meta.scope}
                                options={[
                                    {
                                        value: 'app',
                                        label: 'The whole window',
                                        description: 'Every view wears it, Settings included.',
                                    },
                                    {
                                        value: 'surface',
                                        label: 'Content the app scopes',
                                        description: 'Shown in a preview box, and wherever a view asks for it.',
                                    },
                                ]}
                                onChange={(next) => update({ scope: next })}
                            />
                        </div>
                        <div>
                            <Select<'dark' | 'light'>
                                label="Colour scheme"
                                value={draft.meta.colorScheme}
                                options={[
                                    { value: 'dark', label: 'Dark' },
                                    {
                                        value: 'light',
                                        label: 'Light',
                                        description: 'Recorded for later; nothing reads it yet.',
                                    },
                                ]}
                                onChange={(next) => update({ colorScheme: next })}
                            />
                        </div>
                    </section>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-medium text-parchment">Tokens</h3>
                            <span className="text-footnote text-muted">
                                {tokenCount === 0
                                    ? 'Nothing set — this skin changes nothing yet'
                                    : `${tokenCount} ${tokenCount === 1 ? 'value' : 'values'} set`}
                            </span>
                        </div>
                        {SKIN_FIELD_GROUPS.map((group) => (
                            <FieldGroup
                                key={group.id}
                                group={group}
                                values={draft.values}
                                onChange={updateToken}
                                idPrefix={idPrefix}
                            />
                        ))}
                    </div>
                </div>

                <aside className="min-h-0 space-y-3 overflow-y-auto border-t border-line-soft p-5 lg:border-t-0 lg:border-l">
                    <h3 className="text-sm font-medium text-parchment">Preview</h3>
                    <SkinSurface skin={preview} className="rounded-xl border border-line bg-surface p-4">
                        <p className="font-display text-lg text-parchment">{preview.name}</p>
                        <p className="mt-1 text-sm text-parchment-dim">
                            Body text sits on the skin&rsquo;s surface, in its own type scale.
                        </p>
                        <p className="mt-1 text-footnote text-muted">A quiet line, for a hint or a timestamp.</p>
                        <p className="mt-1 text-caption text-muted">A caption, the smallest thing the app prints.</p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3 py-1.5 text-sm font-semibold text-ink">
                                A primary action
                            </span>
                            <span className="rounded-lg border border-line px-3 py-1.5 text-sm text-parchment-dim">
                                A secondary one
                            </span>
                        </div>
                        <div className="mt-3 rounded-lg border border-line bg-surface-2 p-2">
                            <p className="text-sm text-parchment-dim">
                                A raised panel, with <em className="text-parchment">emphasis</em> in it.
                            </p>
                        </div>
                    </SkinSurface>
                    <p className="text-footnote leading-relaxed text-muted">
                        This box wears the draft and nothing outside it changes. A token left unset inherits the
                        built-in theme, which is why an empty skin looks exactly like the app does now.
                    </p>

                    <div>
                        <h3 className="mb-1.5 text-sm font-medium text-parchment">Contrast</h3>
                        {contrast.findings.length === 0 ? (
                            <p className="flex items-center gap-1.5 text-sm text-sage">
                                <Check size={14} aria-hidden="true" />
                                Every measured pair reaches {SKIN_CONTRAST_FLOOR}:1.
                            </p>
                        ) : (
                            <div>
                                <p className="flex items-center gap-1.5 text-sm text-amber">
                                    <AlertTriangle size={14} aria-hidden="true" />
                                    {contrast.findings.length === 1
                                        ? `One pair falls under ${SKIN_CONTRAST_FLOOR}:1`
                                        : `${contrast.findings.length} pairs fall under ${SKIN_CONTRAST_FLOOR}:1`}
                                </p>
                                <ul className="mt-1 space-y-0.5 text-footnote text-muted">
                                    {contrast.findings.map((finding) => (
                                        <li key={`${finding.foreground}-${finding.background}`}>
                                            {finding.foreground} on {finding.background}: {finding.ratio.toFixed(2)}:1
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {contrast.unreadable.length > 0 ? (
                            <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                                {contrast.unreadable.length === 1
                                    ? 'One pair uses a colour syntax the checker cannot read'
                                    : `${contrast.unreadable.length} pairs use a colour syntax the checker cannot read`}
                                , so they were not measured.
                            </p>
                        ) : null}
                        <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                            A warning does not stop a save. It is here so a skin that is hard to read is a choice rather
                            than a surprise.
                        </p>
                    </div>

                    {error ? (
                        <p
                            role="alert"
                            className="rounded-lg border border-danger/40 bg-wine/10 px-2.5 py-2 text-sm text-parchment-dim"
                        >
                            {error}
                        </p>
                    ) : null}
                </aside>
            </div>

            <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line-soft px-5 py-3">
                <span className={cn('text-footnote', dirty ? 'text-amber' : 'text-muted')}>
                    {dirty ? 'Unsaved changes.' : 'Saved.'}
                </span>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={exportSkin}
                        disabled={!base || installSkin.isPending}
                        title={base ? 'Download this skin as a .catcup' : 'Save the skin first'}
                    >
                        <Download size={15} />
                        Export .catcup
                    </button>
                    <button type="button" className="btn-ghost" onClick={onClose}>
                        Close
                    </button>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={() => void save()}
                        disabled={installSkin.isPending || !built.ok}
                    >
                        {installSkin.isPending ? <Spinner size={15} /> : <Save size={15} />}
                        Save skin
                    </button>
                </div>
            </footer>
        </Modal>
    );
}
