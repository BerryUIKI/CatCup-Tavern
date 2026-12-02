import { checkSkin, SKIN_CONTRAST_PAIRS, type SkinManifest, skinManifestSchema } from '@catcup/shared';
import { AlertTriangle, Check, Download, Paintbrush, Pencil, Plus, RotateCcw, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useImportSkin, useInstallSkin, useRemoveSkin, useSettings, useSkins, useUpdateSettings } from '../hooks/data';
import type { Translator } from '../i18n/I18nProvider';
import { useI18n, useLocale } from '../i18n/I18nProvider';
import { LOCALES } from '../i18n/locales';
import { i18nFor } from '../i18n/registry';
import { cn } from '../lib/cn';
import { type RegisterSettingsDraft, useSettingsDraftHandle } from '../lib/settingsDraft';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { applySkin, type InstalledSkin, toInstalledSkin, useSkinStore } from '../store/skin';
import { Select } from './Select';
import { SkinEditor } from './SkinEditor';
import { SkinSurface } from './SkinSurface';
import { Spinner } from './Spinner';

/**
 * Appearance: which skin is applied, what installing one tells you first, and
 * the editor that makes one without a text editor.
 *
 * A skin is still a file — the list reads `catcup.skin` and nothing else — but
 * "write JSON by hand" was the only way to make one. The editor writes the
 * same manifest through the same route, so a skin made here and a skin dragged
 * in from disk are the same thing, and one can become the other by exporting
 * and importing it. See `docs/RFC/0007-skins-and-packs.md`.
 */

/** What the review sheet shows before a skin is accepted. */
interface PendingSkin {
    fileName: string;
    manifest: SkinManifest;
    installed: InstalledSkin;
    warnings: { foreground: string; background: string; ratio: number }[];
    unreadable: string[];
    /** The file to upload, when the manifest came out of an archive. */
    kind?: 'manifest' | 'archive';
    file?: File;
}

/**
 * Read a `.json` skin the way the container will read a `.catcup`.
 *
 * Two shapes arrive here. A bare `manifest.json` is read and validated in the
 * browser, so the review sheet can show its tokens and warnings before a single
 * byte is sent. A `.catcup` is a ZIP, which the browser cannot open — the server
 * reads it, so the file is uploaded and the review sheet appears once it has.
 *
 * The browser's copy of the schema is the same one the server validates with,
 * so a manifest refused here would be refused there, and the two paths cannot
 * drift about what a skin is.
 */
async function readSkinFile(file: File, t: Translator['t']): Promise<PendingSkin> {
    // A `.catcup` is a ZIP: the manifest is inside it and only the server can
    // read one. The review sheet still needs the manifest to show what will be
    // installed, so an archive is previewed after the upload rather than
    // before — `kind` says which happened.
    if (/\.catcup$/i.test(file.name)) {
        return {
            kind: 'archive',
            fileName: file.name,
            file,
            // Filled in by the caller once the server has read the archive.
            manifest: {} as SkinManifest,
            installed: { id: '', name: file.name, scope: 'app', colorScheme: 'dark', hasCss: false, properties: {} },
            warnings: [],
            unreadable: [],
        };
    }

    const text = await file.text();
    if (text.length > 256 * 1024) {
        throw new Error(t('aspectManifest.tooLarge'));
    }

    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        throw new Error(t('aspectManifest.notJson'));
    }

    const parsed = skinManifestSchema.safeParse(raw);
    if (!parsed.success) {
        // Name what is wrong rather than "invalid skin": the whole point of the
        // whitelist is that the author can act on the message.
        const issue = parsed.error.issues[0];
        const where = issue?.path.join('.') || 'manifest';
        throw new Error(`${where}: ${issue?.message ?? t('aspectManifest.invalid')}`);
    }

    const installed = toInstalledSkin(parsed.data);
    const check = checkSkin(parsed.data.tokens, SKIN_CONTRAST_PAIRS);
    return {
        kind: 'manifest',
        fileName: file.name,
        manifest: parsed.data,
        installed,
        warnings: check.findings,
        unreadable: check.unreadable,
    };
}

export function AppearanceSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t, tp } = useI18n();
    const { setLocale } = useLocale();
    const settings = useSettings().data;
    const updateSettings = useUpdateSettings();
    const pushToast = useAppStore((state) => state.pushToast);
    const pushErrorToast = useErrorToast();
    const skinsQuery = useSkins();
    const importSkin = useImportSkin();
    const installSkin = useInstallSkin();
    const removeSkin = useRemoveSkin();
    const installed = useSkinStore((state) => state.installed);
    const setInstalled = useSkinStore((state) => state.setInstalled);
    const active = useSkinStore((state) => state.active);
    const setActive = useSkinStore((state) => state.setActive);
    const fileRef = useRef<HTMLInputElement>(null);
    const [pending, setPending] = useState<PendingSkin | null>(null);
    /** A surface skin shown in the preview box, not applied to the window. */
    const [preview, setPreview] = useState<InstalledSkin | null>(null);
    const [reading, setReading] = useState(false);
    /**
     * The editor's target: an installed skin, `null` inside an open dialog for a
     * new one, and `undefined` when the editor is closed.
     *
     * Three states rather than two, because "New skin" and "closed" would both
     * be `null` otherwise and the dialog would open the moment it closed.
     */
    const [editing, setEditing] = useState<InstalledSkin | null | undefined>(undefined);

    const activeId = settings?.ui.skinId ?? '';

    // The server is the source of truth: a skin is installed once and survives
    // a reload, a restart and a profile switch. The store is a mirror the
    // applier reads, not a second copy that could drift.
    useEffect(() => {
        if (skinsQuery.data) {
            setInstalled(
                skinsQuery.data.skins.map((manifest) =>
                    toInstalledSkin(
                        manifest,
                        // The server sends path → family; the browser only has
                        // to look the token's path up in it.
                        (manifest as SkinManifest & { fonts?: Record<string, string> }).fonts ?? {},
                    ),
                ),
            );
        }
    }, [skinsQuery.data, setInstalled]);

    // The mirror the list draws from. Applying the skin is `SkinApplier`'s job,
    // at the app root: an effect here would only run while Settings is open,
    // which is exactly the bug the root component exists to avoid.
    useEffect(() => {
        setActive(installed.find((skin) => skin.id === activeId) ?? null);
    }, [activeId, installed, setActive]);

    const missingReference = activeId !== '' && active === null;
    const sorted = useMemo(() => [...installed].sort((a, b) => a.name.localeCompare(b.name)), [installed]);

    const choose = async (skin: InstalledSkin | null) => {
        if (skin && skin.scope === 'surface') {
            // A surface skin cannot be the window's skin: it would be written
            // to `ui.skinId`, read by `SkinApplier`, and set on `:root` — which
            // is exactly the leak `surface` exists to prevent. It is previewed
            // here instead, and a host that wants it scopes its own view.
            setPreview(skin);
            return;
        }
        try {
            setPreview(null);
            await updateSettings.mutateAsync({ ui: { skinId: skin?.id ?? '' } });
            pushToast(skin ? `${skin.name} is now the active skin.` : 'Back to the built-in theme.', 'success');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not switch the skin.', 'error');
        }
    };

    const accept = async () => {
        if (!pending) {
            return;
        }
        try {
            // An archive is read and stored by the server in one step; a bare
            // manifest was already validated here, so it is sent as-is. Both
            // end in the same stored file, because the route validates either.
            const skin = pending.file
                ? (await importSkin.mutateAsync(pending.file)).skin
                : (await installSkin.mutateAsync(pending.manifest)).skin;
            setPending(null);
            await choose(toInstalledSkin(skin));
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not install the skin.', 'error');
        }
    };

    /**
     * Removing the active skin clears the selection first, then the file.
     *
     * The other order would leave `ui.skinId` naming a skin that no longer
     * exists for as long as the two requests are apart — which is exactly the
     * state the panel draws a warning about.
     */
    const remove = async (skin: InstalledSkin) => {
        try {
            if (active?.id === skin.id) {
                await choose(null);
            }
            await removeSkin.mutateAsync(skin.id);
            pushToast(t('appearance.removed', { name: skin.name }), 'success');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not remove the skin.', 'error');
        }
    };

    useSettingsDraftHandle(registerDraft, {
        // Choosing a skin saves immediately, so there is never a pending edit
        // for the leave guard to hold. It registers anyway, because the guard's
        // rule is "every panel that can lose something", and a future field
        // here should not have to remember to add itself.
        isDirty: () => false,
        save: async () => true,
        discard: () => {},
    });

    const pickFile = async (file: File | undefined) => {
        if (!file) {
            return;
        }
        setReading(true);
        try {
            setPending(await readSkinFile(file, t));
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not read the skin.', 'error');
        } finally {
            setReading(false);
        }
    };

    /**
     * Save the language and repaint in it.
     *
     * The order matters: the server is written first and the interface switches
     * once that succeeds, so a failed save leaves the screen saying what the
     * settings file still says. It is saved immediately rather than through the
     * leave guard for the same reason a skin choice is — there is nothing to
     * discard, and the result is visible at once.
     */
    const chooseLanguage = async (code: string) => {
        try {
            await updateSettings.mutateAsync({ ui: { language: code } });
            // The toast is written in the language being switched *to*, so it is
            // built from the new deck rather than the closure's `t`, which still
            // belongs to the language the window is leaving. A confirmation that
            // arrives in the old language reads as if the switch half-worked.
            const next = i18nFor(code);
            setLocale(code);
            const name = LOCALES.find((locale) => locale.code === code)?.name ?? code;
            pushToast(next.t('appearance.languageChanged', { language: name }), 'success');
        } catch (error) {
            // The one place this panel reports a failure through the shared
            // helper: the sentence is the panel's own, and the server's line
            // rides underneath it rather than replacing it.
            pushErrorToast('appearance.languageFailed', error);
        }
    };

    const language = settings?.ui.language ?? 'en';

    return (
        <div className="space-y-5 p-5">
            <section aria-labelledby="language-heading">
                <h3 id="language-heading" className="mb-2 text-sm font-medium text-parchment">
                    {t('appearance.languageHeading')}
                </h3>
                <Select
                    id="appearance-language"
                    label={t('appearance.languageField')}
                    description={t('appearance.languageHint')}
                    value={language}
                    options={LOCALES.map((locale) => ({ value: locale.code, label: locale.name }))}
                    onChange={(code) => void chooseLanguage(code)}
                    disabled={updateSettings.isPending}
                />
            </section>

            <p className="text-sm leading-relaxed text-muted">{t('appearance.skinIntro')}</p>

            {missingReference ? (
                <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-danger/40 bg-wine/10 px-3 py-2 text-sm text-parchment-dim"
                >
                    <AlertTriangle size={15} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                    <span>{t('appearance.skinMissing')}</span>
                </div>
            ) : null}

            <section aria-labelledby="skin-list-heading">
                <h3 id="skin-list-heading" className="mb-2 text-sm font-medium text-parchment">
                    {t('appearance.installedSkins')}
                </h3>

                <ul className="space-y-2">
                    <li
                        className={cn(
                            'flex items-center gap-3 rounded-xl border px-3 py-2.5',
                            active === null ? 'border-amber/40 bg-amber/5' : 'border-line bg-surface/50',
                        )}
                    >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-amber/25 bg-amber/10 text-amber">
                            <Paintbrush size={16} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-parchment">{t('appearance.builtInTheme')}</p>
                            <p className="truncate text-footnote text-muted">{t('appearance.builtInHint')}</p>
                        </div>
                        {active === null ? (
                            <span className="flex items-center gap-1 text-xs text-amber">
                                <Check size={13} aria-hidden="true" />
                                {t('appearance.active')}
                            </span>
                        ) : (
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => void choose(null)}
                                disabled={updateSettings.isPending}
                            >
                                {t('appearance.use')}
                            </button>
                        )}
                    </li>

                    {sorted.map((skin) => {
                        const isActive = active?.id === skin.id;
                        return (
                            <li
                                key={skin.id}
                                className={cn(
                                    'flex items-center gap-3 rounded-xl border px-3 py-2.5',
                                    isActive ? 'border-amber/40 bg-amber/5' : 'border-line bg-surface/50',
                                )}
                            >
                                <span
                                    className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line"
                                    style={{ background: skin.properties['--color-surface'] ?? undefined }}
                                    aria-hidden="true"
                                >
                                    <span
                                        className="size-4 rounded-full"
                                        style={{ background: skin.properties['--color-amber'] ?? undefined }}
                                    />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm text-parchment">{skin.name}</p>
                                    <p className="truncate text-footnote text-muted">
                                        {skin.description ?? t('appearance.schemeTheme', { scheme: skin.colorScheme })}
                                        {skin.scope === 'surface' ? t('appearance.scopedToView') : ''}
                                    </p>
                                </div>
                                {isActive ? (
                                    <span className="flex items-center gap-1 text-xs text-amber">
                                        <Check size={13} aria-hidden="true" />
                                        {t('appearance.active')}
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn-ghost px-2 py-1 text-xs"
                                        onClick={() => void choose(skin)}
                                        disabled={updateSettings.isPending}
                                    >
                                        {t(skin.scope === 'surface' ? 'appearance.preview' : 'appearance.use')}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="icon-btn"
                                    title={t('appearance.editSkin', { name: skin.name })}
                                    aria-label={t('appearance.editSkin', { name: skin.name })}
                                    onClick={() => setEditing(skin)}
                                >
                                    <Pencil size={14} />
                                </button>
                                <a
                                    className="icon-btn"
                                    href={`/api/skins/${encodeURIComponent(skin.id)}/export`}
                                    download
                                    title={t('appearance.exportSkin', { name: skin.name })}
                                    aria-label={t('appearance.exportSkin', { name: skin.name })}
                                >
                                    <Download size={14} />
                                </a>
                                <button
                                    type="button"
                                    className="btn-ghost px-2 py-1 text-xs hover:border-danger/50 hover:text-danger"
                                    onClick={() => void remove(skin)}
                                >
                                    {t('appearance.remove')}
                                </button>
                            </li>
                        );
                    })}
                </ul>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" className="btn-primary" onClick={() => setEditing(null)}>
                        <Plus size={15} />
                        {t('appearance.newSkin')}
                    </button>
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => fileRef.current?.click()}
                        disabled={reading}
                    >
                        {reading || importSkin.isPending || installSkin.isPending ? (
                            <Spinner size={15} />
                        ) : (
                            <Upload size={15} />
                        )}
                        {t('appearance.installSkin')}
                    </button>
                    <input
                        ref={fileRef}
                        type="file"
                        accept=".catcup,.json,application/json"
                        className="hidden"
                        aria-label={t('appearance.chooseSkinFile')}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            void pickFile(file);
                        }}
                    />
                    {active ? (
                        <button
                            type="button"
                            className="btn-ghost ml-auto"
                            onClick={() => {
                                applySkin(null);
                                setActive(null);
                            }}
                            title={t('appearance.clearPreview')}
                        >
                            <RotateCcw size={15} />
                            {t('appearance.showBuiltIn')}
                        </button>
                    ) : null}
                </div>
            </section>

            {preview ? (
                <section aria-labelledby="skin-preview-heading">
                    <div className="mb-2 flex items-center justify-between gap-2">
                        <h3 id="skin-preview-heading" className="text-sm font-medium text-parchment">
                            {t('appearance.previewHeading', { name: preview.name })}
                        </h3>
                        <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setPreview(null)}>
                            {t('appearance.closePreview')}
                        </button>
                    </div>
                    <p className="mb-2 text-footnote leading-relaxed text-muted">{t('appearance.surfaceHint')}</p>
                    <SkinSurface skin={preview} className="rounded-xl border border-line bg-surface p-4">
                        <p className="font-display text-lg text-parchment">{preview.name}</p>
                        <p className="mt-1 text-sm text-parchment-dim">{t('appearance.sampleBody')}</p>
                        <div className="mt-3 flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber px-3 py-1.5 text-sm font-semibold text-ink">
                                {t('appearance.samplePrimary')}
                            </span>
                            <span className="rounded-lg border border-line px-3 py-1.5 text-sm text-parchment-dim">
                                {t('appearance.sampleSecondary')}
                            </span>
                        </div>
                    </SkinSurface>
                </section>
            ) : null}

            {pending ? (
                <section
                    aria-labelledby="skin-review-heading"
                    className="rounded-xl border border-line bg-surface-2/60 p-4"
                >
                    <h3 id="skin-review-heading" className="font-display text-base text-parchment">
                        {t('appearance.installHeading', { name: pending.manifest.name })}
                    </h3>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                        <dt className="text-muted">{t('appearance.fieldFile')}</dt>
                        <dd className="truncate text-parchment-dim">{pending.fileName}</dd>
                        <dt className="text-muted">{t('appearance.fieldVersion')}</dt>
                        <dd className="text-parchment-dim">{pending.manifest.version}</dd>
                        <dt className="text-muted">{t('appearance.fieldAppliesTo')}</dt>
                        <dd className="text-parchment-dim">
                            {t(
                                pending.manifest.scope === 'app'
                                    ? 'appearance.scopeWindow'
                                    : 'appearance.scopeSurfaces',
                            )}
                        </dd>
                        <dt className="text-muted">{t('appearance.fieldTokens')}</dt>
                        <dd className="text-parchment-dim">{Object.keys(pending.installed.properties).length}</dd>
                        {pending.manifest.license ? (
                            <>
                                <dt className="text-muted">{t('appearance.fieldLicence')}</dt>
                                <dd className="truncate text-parchment-dim">{pending.manifest.license}</dd>
                            </>
                        ) : null}
                    </dl>

                    {pending.warnings.length > 0 ? (
                        <div className="mt-3">
                            <p className="flex items-center gap-1.5 text-sm text-amber">
                                <AlertTriangle size={14} aria-hidden="true" />
                                {tp('contrastFailing', pending.warnings.length)}
                            </p>
                            <ul className="mt-1 space-y-0.5 text-footnote text-muted">
                                {pending.warnings.map((warning) => (
                                    <li key={`${warning.foreground}-${warning.background}`}>
                                        {warning.foreground} on {warning.background}: {warning.ratio.toFixed(2)}:1
                                    </li>
                                ))}
                            </ul>
                            <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                                {t('appearance.contrastWarning')}
                            </p>
                        </div>
                    ) : null}

                    {pending.unreadable.length > 0 ? (
                        <p className="mt-2 text-footnote leading-relaxed text-muted">
                            {tp('unreadablePairs', pending.unreadable.length)}, {t('appearance.unreadableSuffix')}
                        </p>
                    ) : null}

                    <div className="mt-4 flex items-center justify-end gap-2">
                        <button type="button" className="btn-ghost" onClick={() => setPending(null)}>
                            {t('common.cancel')}
                        </button>
                        <button type="button" className="btn-primary" onClick={() => void accept()}>
                            {t('appearance.installAndUse')}
                        </button>
                    </div>
                </section>
            ) : null}

            <SkinEditor
                key={editing?.id ?? (editing === null ? 'new' : 'closed')}
                open={editing !== undefined}
                skin={editing ?? null}
                registerDraft={registerDraft}
                onClose={() => setEditing(undefined)}
                onSaved={(id) => {
                    // A new skin becomes the one the dialog edits, so a second
                    // Save writes the same file rather than a copy. The key
                    // above remounts the editor with the saved id as its base.
                    const saved = skinsQuery.data?.skins.find((entry) => entry.id === id);
                    setEditing(saved ? toInstalledSkin(saved) : (editing ?? null));
                }}
            />
        </div>
    );
}
