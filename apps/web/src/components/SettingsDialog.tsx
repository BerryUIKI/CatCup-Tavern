// biome-ignore-all lint/a11y/noNoninteractiveTabindex: a tabpanel must be focusable when it contains no controls (e.g. About)
import type { GenerationSettings, WorldInfoConfig } from '@catcup/shared';
import {
    BookOpen,
    Brain,
    Download,
    Globe,
    ImagePlus,
    Info,
    Layers,
    ListOrdered,
    MessageCircle,
    Paintbrush,
    Pencil,
    Regex,
    Save,
    Server,
    SlidersHorizontal,
    Trash2,
    Upload,
    UserRound,
    Volume2,
    Zap,
} from 'lucide-react';
import { type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useId, useRef, useState } from 'react';

import {
    useDeletePreset,
    useDeleteWorld,
    useImportPreset,
    useImportWorld,
    usePresets,
    useProfiles,
    useSettings,
    useShareItem,
    useUpdateSettings,
    useWorlds,
} from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import type { SettingsDraftHandle } from '../lib/settingsDraft';
import { useErrorToast } from '../lib/toast';
import { type SettingsSectionId, useAppStore } from '../store/app';
import { confirm } from '../store/confirm';
import { AboutTab } from './AboutTab';
import { AppearanceSettings } from './AppearanceSettings';
import { ConfirmDialog } from './ConfirmDialog';
import { ImageSettings } from './ImageSettings';
import { ImSettings } from './ImSettings';
import { MemorySettings } from './MemorySettings';
import { Modal } from './Modal';
import { PersonaSettings } from './PersonaSettings';
import { ProfileSettings } from './ProfileSettings';
import { PromptOrderEditor } from './PromptOrderEditor';
import { ProviderSettings, type ProviderSettingsHandle } from './ProviderSettings';
import { QuickReplySettings } from './QuickReplySettings';
import { RegexSettings } from './RegexSettings';
import { RetrievalSettings } from './RetrievalSettings';
import { Select } from './Select';
import { ScopeMarks } from './SharedBadge';
import { Spinner } from './Spinner';
import { TtsSettings } from './TtsSettings';
import { WorldInfoEditor } from './WorldInfoEditor';

export type { SettingsSectionId };

/**
 * The five headings the navigation groups sections under.
 *
 * A stable key rather than the English word: the heading is looked up in the
 * deck at render time, so the grouping stays a property of the code while what
 * the group is called belongs to the language. `GROUPS` below is the order.
 */
type SettingsGroup = 'model' | 'prompt' | 'chat' | 'media' | 'about';

interface SettingsSection {
    id: SettingsSectionId;
    icon: typeof Server;
    group: SettingsGroup;
}

/**
 * Where a section's name and description live in the deck.
 *
 * The type is a template literal over the section id, so the key is derived
 * from `id` rather than written beside it — a section cannot point at another
 * section's words, and a new id has no key until the deck has one.
 */
const sectionLabel = (id: SettingsSectionId) => `settings.sections.${id}.label` as const;
const sectionDescription = (id: SettingsSectionId) => `settings.sections.${id}.description` as const;
const groupLabel = (group: SettingsGroup) => `settings.groups.${group}` as const;

const SECTIONS: SettingsSection[] = [
    { id: 'profiles', icon: Layers, group: 'model' },
    { id: 'providers', icon: Server, group: 'model' },
    { id: 'generation', icon: SlidersHorizontal, group: 'model' },
    { id: 'prompts', icon: ListOrdered, group: 'prompt' },
    { id: 'worldinfo', icon: BookOpen, group: 'prompt' },
    { id: 'regex', icon: Regex, group: 'prompt' },
    { id: 'memory', icon: Brain, group: 'prompt' },
    { id: 'im', icon: MessageCircle, group: 'chat' },
    { id: 'persona', icon: UserRound, group: 'chat' },
    { id: 'quickreplies', icon: Zap, group: 'chat' },
    { id: 'tts', icon: Volume2, group: 'media' },
    { id: 'images', icon: ImagePlus, group: 'media' },
    { id: 'appearance', icon: Paintbrush, group: 'about' },
    { id: 'about', icon: Info, group: 'about' },
];

const GROUPS: SettingsGroup[] = ['model', 'prompt', 'chat', 'media', 'about'];

type PendingLeave = { type: 'section'; id: SettingsSectionId } | { type: 'close' } | null;

function generationEqual(left: GenerationSettings, right: GenerationSettings): boolean {
    return (
        left.temperature === right.temperature &&
        left.topP === right.topP &&
        left.maxTokens === right.maxTokens &&
        left.contextSize === right.contextSize &&
        left.stream === right.stream
    );
}

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const shareItem = useShareItem();
    const profilesQuery = useProfiles();
    const profiles = profilesQuery.data?.profiles ?? [];
    const settingsQuery = useSettings();
    const settings = settingsQuery.data;
    const updateSettings = useUpdateSettings();
    const presetsQuery = usePresets();
    const importPreset = useImportPreset();
    const deletePreset = useDeletePreset();
    const presets = presetsQuery.data?.presets ?? [];
    const worldsQuery = useWorlds();
    const importWorld = useImportWorld();
    const deleteWorldMutation = useDeleteWorld();
    const worlds = worldsQuery.data?.worlds ?? [];
    const globalBooks = settings?.worldInfo.globalBooks ?? [];
    const activePreset = presets.find((preset) => preset.id === settings?.activePresetId) ?? null;
    const pushToast = useAppStore((state) => state.pushToast);
    const requestedSection = useAppStore((state) => state.settingsSection);

    const [section, setSection] = useState<SettingsSectionId>('providers');
    const [generationForm, setGenerationForm] = useState<GenerationSettings | null>(null);
    const [editingBookId, setEditingBookId] = useState<string | null>(null);
    const [pendingLeave, setPendingLeave] = useState<PendingLeave>(null);
    const [leaveBusy, setLeaveBusy] = useState(false);
    const initializedRef = useRef(false);
    const providerRef = useRef<ProviderSettingsHandle | null>(null);
    const presetFileRef = useRef<HTMLInputElement>(null);
    const worldFileRef = useRef<HTMLInputElement>(null);

    /**
     * Every panel draft on screen, not just one known by name.
     *
     * A section holds one panel at a time, but a panel can hold a nested draft
     * (the library and the entry editor, the preset list and its order editor),
     * so this is a set rather than a slot. It is a ref because it is read at the
     * moment of navigating and never drawn: the panel's own Save button shows
     * its dirty state, and the guard only has to answer yes or no.
     */
    const drafts = useRef(new Set<SettingsDraftHandle>());
    const registerPanelDraft = useCallback((handle: SettingsDraftHandle) => {
        drafts.current.add(handle);
        return () => {
            drafts.current.delete(handle);
        };
    }, []);

    const { t, tp } = useI18n();
    const pushErrorToast = useErrorToast();
    const activeSection = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];
    const ActiveSectionIcon = activeSection?.icon ?? Server;
    const generationDirty =
        section === 'generation' && generationForm !== null && settings
            ? !generationEqual(generationForm, settings.generation)
            : false;

    useEffect(() => {
        if (!open) {
            initializedRef.current = false;
            setEditingBookId(null);
            setPendingLeave(null);
            setLeaveBusy(false);
            return;
        }
        if (!settings || initializedRef.current) {
            return;
        }
        initializedRef.current = true;
        // A surface that deep-linked here (the chat header's provider pill,
        // or a hint inside a tool menu) opens on that section; otherwise the
        // dialog keeps showing wherever it was last left.
        if (requestedSection) {
            setSection(requestedSection);
            setEditingBookId(null);
        }
        setGenerationForm({ ...settings.generation });
    }, [open, settings, requestedSection]);

    const providerIsDirty = () => section === 'providers' && (providerRef.current?.isDirty() ?? false);
    const hasUnsavedChanges = () => providerIsDirty() || generationDirty || dirtyPanelDrafts().length > 0;

    const requestSection = (next: SettingsSectionId) => {
        if (next === section) {
            return;
        }
        if (hasUnsavedChanges()) {
            setPendingLeave({ type: 'section', id: next });
            return;
        }
        setSection(next);
        setEditingBookId(null);
    };

    const requestClose = () => {
        if (hasUnsavedChanges()) {
            setPendingLeave({ type: 'close' });
            return;
        }
        onClose();
    };

    /** Registered drafts that currently hold edits the person has not saved. */
    const dirtyPanelDrafts = () => Array.from(drafts.current).filter((handle) => handle.isDirty());

    const finishLeave = (discard: boolean) => {
        const pending = pendingLeave;
        setPendingLeave(null);
        if (!pending) {
            return;
        }
        if (discard) {
            if (section === 'providers') {
                providerRef.current?.discard();
            }
            if (section === 'generation' && settings) {
                setGenerationForm({ ...settings.generation });
            }
            for (const handle of dirtyPanelDrafts()) {
                handle.discard();
            }
        }
        if (pending.type === 'close') {
            onClose();
            return;
        }
        setSection(pending.id);
        setEditingBookId(null);
    };

    const saveGeneration = async (): Promise<boolean> => {
        if (!generationForm) {
            return false;
        }
        try {
            await updateSettings.mutateAsync({ generation: generationForm });
            pushToast(t('settingsPanels.generationSaved'), 'success');
            return true;
        } catch (error) {
            pushErrorToast('settingsPanels.generationSaveFailed', error);
            return false;
        }
    };

    /**
     * Save everything the guard is holding before moving on.
     *
     * A section holds a single panel, so in practice at most one of these has
     * edits; the loop is there because a panel may hold a nested draft and
     * because a future panel could register more than once. One failure keeps
     * the dialog open on that panel, so its inline error stays readable.
     */
    const saveAndLeave = async () => {
        setLeaveBusy(true);
        let saved = true;
        if (section === 'generation') {
            saved = await saveGeneration();
        } else if (section === 'providers') {
            saved = (await providerRef.current?.save()) ?? true;
        }
        if (saved) {
            for (const handle of dirtyPanelDrafts()) {
                saved = await handle.save();
                if (!saved) {
                    break;
                }
            }
        }
        setLeaveBusy(false);
        if (saved) {
            finishLeave(false);
        } else {
            // Keep the panel open so its inline error stays visible.
            setPendingLeave(null);
        }
    };

    const handleNavKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            return;
        }
        event.preventDefault();
        const focusedIndex = SECTIONS.findIndex((item) => `settings-tab-${item.id}` === document.activeElement?.id);
        const index = focusedIndex >= 0 ? focusedIndex : SECTIONS.findIndex((item) => item.id === section);
        let nextIndex = index;
        if (event.key === 'ArrowDown') {
            nextIndex = (index + 1) % SECTIONS.length;
        } else if (event.key === 'ArrowUp') {
            nextIndex = (index - 1 + SECTIONS.length) % SECTIONS.length;
        } else if (event.key === 'Home') {
            nextIndex = 0;
        } else {
            nextIndex = SECTIONS.length - 1;
        }
        const next = SECTIONS[nextIndex];
        if (next) {
            document.getElementById(`settings-tab-${next.id}`)?.focus();
        }
    };

    const handleSelectPreset = async (id: string | null) => {
        try {
            await updateSettings.mutateAsync({ activePresetId: id });
            pushToast(id ? `Activated preset "${id}".` : 'Using the built-in prompt defaults.', 'success');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not change the preset.', 'error');
        }
    };

    const handleImportPreset = async (file: File) => {
        try {
            const preset = JSON.parse(await file.text()) as unknown;
            const result = await importPreset.mutateAsync({ fileName: file.name, preset });
            await updateSettings.mutateAsync({ activePresetId: result.preset.id });
            pushToast(t('settingsPanels.presetActivated', { id: result.preset.id }), 'success');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not import the preset.', 'error');
        }
    };

    const handleDeletePreset = async () => {
        const id = settings?.activePresetId;
        if (!id) {
            return;
        }
        try {
            await deletePreset.mutateAsync(id);
            pushToast(t('settingsPanels.presetDeleted', { id }), 'success');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not delete the preset.', 'error');
        }
    };

    const handleToggleBook = async (id: string, enabled: boolean) => {
        const next = enabled ? [...new Set([...globalBooks, id])] : globalBooks.filter((book) => book !== id);
        try {
            await updateSettings.mutateAsync({ worldInfo: { globalBooks: next } });
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not update the world info books.', 'error');
        }
    };

    /**
     * Save one or more retrieval settings.
     *
     * A `PATCH` carries only the fields that changed — the settings patch is a
     * true partial, so a value the panel does not send keeps its stored one.
     */
    const handleRetrievalChange = async (patch: Partial<WorldInfoConfig>) => {
        try {
            await updateSettings.mutateAsync({ worldInfo: patch });
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not update the retrieval settings.', 'error');
        }
    };

    const handleImportWorld = async (file: File) => {
        try {
            const book = JSON.parse(await file.text()) as unknown;
            const result = await importWorld.mutateAsync({ fileName: file.name, book });
            await updateSettings.mutateAsync({
                worldInfo: { globalBooks: [...new Set([...globalBooks, result.world.id])] },
            });
            pushToast(t('settingsPanels.bookImported', { id: result.world.id }), 'success');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not import the world info book.', 'error');
        }
    };

    const handleDeleteWorld = async (id: string) => {
        const confirmed = await confirm({
            title: `Delete the book "${id}"?`,
            description:
                'The file is removed from this profile. Chats that linked it keep working; they simply stop finding its entries.',
            confirmLabel: 'Delete book',
            tone: 'danger',
        });
        if (!confirmed) {
            return;
        }
        try {
            await deleteWorldMutation.mutateAsync(id);
            pushToast(t('settingsPanels.bookDeleted', { id }), 'success');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not delete the book.', 'error');
        }
    };

    /**
     * Move a world info book, a preset or a quick reply set between this profile
     * and the shared scope.
     *
     * The confirmation names how many profiles the item becomes visible in when
     * it goes shared, because a preset every profile inherits is a decision a
     * person should make knowingly rather than discover.
     */
    const handleShare = async (
        kind: 'worlds' | 'presets' | 'quickreplies',
        item: { id: string; scope: string; name?: string },
        label: string,
    ) => {
        const target = item.scope === 'shared' ? 'profile' : 'shared';
        if (target === 'shared' && profiles.length > 1) {
            const confirmed = await confirm({
                title: `Make "${label}" shared?`,
                description: `It becomes visible in every profile on this machine — ${profiles.length} of them — and each can use it from then on.`,
                confirmLabel: 'Make shared',
            });
            if (!confirmed) {
                return;
            }
        }
        try {
            await shareItem.mutateAsync({ kind, id: item.id, action: 'move', scope: target });
            pushToast(
                target === 'shared' ? `"${label}" is now shared.` : `"${label}" belongs to this profile again.`,
                'success',
            );
        } catch (error) {
            pushToast(error instanceof Error ? error.message : 'Could not change where this lives.', 'error');
        }
    };

    const renderGenerationPanel = () => (
        <div className="space-y-5 p-5">
            <p className="text-sm leading-relaxed text-muted">{t('settingsPanels.generationIntro')}</p>

            {generationForm ? (
                <div className="grid gap-5 sm:grid-cols-2">
                    <SliderField
                        label={t('settingsPanels.temperature')}
                        hint={t('settingsPanels.temperatureHint')}
                        min={0}
                        max={2}
                        step={0.05}
                        value={generationForm.temperature}
                        onChange={(value) =>
                            setGenerationForm((current) => (current ? { ...current, temperature: value } : current))
                        }
                    />
                    <SliderField
                        label={t('settingsPanels.topP')}
                        hint={t('settingsPanels.topPHint')}
                        min={0}
                        max={1}
                        step={0.01}
                        value={generationForm.topP}
                        onChange={(value) =>
                            setGenerationForm((current) => (current ? { ...current, topP: value } : current))
                        }
                    />
                    <NumberField
                        id="max-tokens"
                        label={t('settingsPanels.maxTokens')}
                        hint={t('settingsPanels.maxTokensHint')}
                        min={1}
                        max={200000}
                        value={generationForm.maxTokens}
                        onChange={(value) =>
                            setGenerationForm((current) => (current ? { ...current, maxTokens: value } : current))
                        }
                    />
                    <NumberField
                        id="context-size"
                        label={t('settingsPanels.contextSize')}
                        hint={t('settingsPanels.contextSizeHint')}
                        min={512}
                        max={2000000}
                        value={generationForm.contextSize}
                        onChange={(value) =>
                            setGenerationForm((current) => (current ? { ...current, contextSize: value } : current))
                        }
                    />
                </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
                {generationDirty ? (
                    <>
                        <span className="inline-flex items-center gap-1.5 text-xs text-amber">
                            <span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />
                            {t('providerSettings.unsavedChanges')}
                        </span>
                        <button
                            type="button"
                            className="inline-flex min-h-8 items-center text-xs text-muted transition hover:text-parchment"
                            onClick={() => {
                                if (settings) {
                                    setGenerationForm({ ...settings.generation });
                                }
                            }}
                        >
                            {t('providerSettings.discard')}
                        </button>
                    </>
                ) : null}
                <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void saveGeneration()}
                    disabled={!generationDirty || updateSettings.isPending}
                >
                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    {t('settingsPanels.saveGeneration')}
                </button>
            </div>
        </div>
    );

    const renderPromptsPanel = () => (
        <div className="space-y-5 p-5">
            <p className="text-sm leading-relaxed text-muted">{t('settingsPanels.promptsIntro')}</p>

            <div>
                <Select<string>
                    id="active-preset"
                    label={t('settingsPanels.activePreset')}
                    value={settings?.activePresetId ?? ''}
                    disabled={updateSettings.isPending}
                    options={[
                        { value: '', label: t('settingsPanels.builtInDefaults') },
                        ...presets.map((preset) => ({
                            value: preset.id,
                            label: t('settingsPanels.presetOption', {
                                id: preset.id,
                                prompts: tp('presetPrompts', preset.promptCount),
                                shared: preset.scope === 'shared' ? t('settingsPanels.presetSharedSuffix') : '',
                            }),
                        })),
                    ]}
                    onChange={(id) => void handleSelectPreset(id || null)}
                />
                <p className="mt-1 text-xs text-parchment-dim">
                    {settings?.activePresetId
                        ? t('settingsPanels.activePresetLine', { id: settings.activePresetId })
                        : t('settingsPanels.noPresetSelected')}
                </p>
            </div>

            {activePreset ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface/50 px-3 py-2 text-xs">
                    <span className="truncate text-parchment">{activePreset.id}</span>
                    <ScopeMarks item={activePreset} />
                    <button
                        type="button"
                        className="btn-ghost ml-auto"
                        onClick={() => void handleShare('presets', activePreset, activePreset.id)}
                    >
                        <Globe size={14} />
                        {t(
                            activePreset.scope === 'shared'
                                ? 'shared.takeIntoThisProfile'
                                : 'shared.reusableInEveryProfile',
                        )}
                    </button>
                </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => presetFileRef.current?.click()}
                    disabled={importPreset.isPending}
                >
                    {importPreset.isPending ? <Spinner size={15} /> : <Upload size={15} />}
                    Import JSON
                </button>
                <input
                    ref={presetFileRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    disabled={importPreset.isPending}
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (file) {
                            void handleImportPreset(file);
                        }
                    }}
                />

                {settings?.activePresetId ? (
                    <>
                        <a className="btn-ghost" href={api.presets.exportUrl(settings.activePresetId)} download>
                            <Download size={15} />
                            {t('settingsPanels.export')}
                        </a>
                        <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => void handleDeletePreset()}
                            disabled={deletePreset.isPending}
                        >
                            {deletePreset.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                            {t('common.delete')}
                        </button>
                    </>
                ) : null}
            </div>

            {settings?.activePresetId ? (
                <div className="border-t border-line-soft pt-4">
                    <PromptOrderEditor
                        key={settings.activePresetId}
                        presetId={settings.activePresetId}
                        registerDraft={registerPanelDraft}
                    />
                </div>
            ) : null}
        </div>
    );

    const renderWorldInfoPanel = () => (
        <div className="space-y-5 p-5">
            <p className="text-sm leading-relaxed text-muted">
                <RichMessage
                    message={t('settingsPanels.worldsIntro')}
                    slots={{ folder: <code className="text-parchment-dim">data/worlds</code> }}
                />
            </p>

            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => worldFileRef.current?.click()}
                    disabled={importWorld.isPending}
                >
                    {importWorld.isPending ? <Spinner size={15} /> : <Upload size={15} />}
                    {t('settingsPanels.importJson')}
                </button>
                <input
                    ref={worldFileRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    disabled={importWorld.isPending}
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (file) {
                            void handleImportWorld(file);
                        }
                    }}
                />
                {worldsQuery.isLoading ? <Spinner size={15} className="text-muted" /> : null}
            </div>

            {worlds.length === 0 ? (
                <p className="text-sm text-muted">{t('settingsPanels.noBooks')}</p>
            ) : (
                <ul className="space-y-2">
                    {worlds.map((world) => (
                        <li
                            key={world.id}
                            className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface/50 px-3 py-2"
                        >
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                                <input
                                    type="checkbox"
                                    className="accent-amber"
                                    checked={globalBooks.includes(world.id)}
                                    onChange={(event) => void handleToggleBook(world.id, event.target.checked)}
                                />
                                <span className="truncate text-sm text-parchment">{world.id}</span>
                                <ScopeMarks item={world} />
                                <span className="shrink-0 text-xs text-muted">
                                    {tp('worldEntries', world.entryCount)}
                                </span>
                            </label>
                            <button
                                type="button"
                                className="icon-btn size-7"
                                onClick={() => void handleShare('worlds', world, world.id)}
                                title={t(
                                    world.scope === 'shared'
                                        ? 'shared.takeIntoThisProfile'
                                        : 'shared.reusableInEveryProfile',
                                )}
                                aria-label={t(
                                    world.scope === 'shared'
                                        ? 'settingsPanels.takeIntoProfile'
                                        : 'settingsPanels.makeReusable',
                                    { name: world.id },
                                )}
                            >
                                <Globe size={14} />
                            </button>
                            <a
                                className="icon-btn size-7"
                                href={api.worlds.exportUrl(world.id)}
                                download
                                title={t('settingsPanels.export')}
                                aria-label={t('settingsPanels.exportNamed', { name: world.id })}
                            >
                                <Download size={14} />
                            </a>
                            <button
                                type="button"
                                className="icon-btn size-7"
                                onClick={() => setEditingBookId(world.id)}
                                title={t('settingsPanels.editEntries')}
                                aria-label={t('settingsPanels.editNamed', { name: world.id })}
                            >
                                <Pencil size={14} />
                            </button>
                            <button
                                type="button"
                                className="icon-btn size-7 hover:text-danger"
                                onClick={() => void handleDeleteWorld(world.id)}
                                title={t('common.delete')}
                                aria-label={t('settingsPanels.deleteNamed', { name: world.id })}
                            >
                                <Trash2 size={14} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {settings ? (
                <div className="border-t border-line-soft pt-5">
                    <RetrievalSettings
                        config={settings.worldInfo}
                        onChange={(patch) => void handleRetrievalChange(patch)}
                        busy={updateSettings.isPending}
                    />
                </div>
            ) : null}
        </div>
    );

    const renderPanel = () => {
        if (settingsQuery.isError && !settings) {
            return (
                <div className="flex h-full items-center justify-center p-8">
                    <div className="max-w-md text-center">
                        <p className="font-display text-lg text-parchment">{t('settingsPanels.loadFailed')}</p>
                        <p className="mt-2 text-sm leading-relaxed text-muted">
                            {settingsQuery.error instanceof Error
                                ? settingsQuery.error.message
                                : t('settingsPanels.noSettingsReturned')}
                        </p>
                        <button
                            type="button"
                            className="btn-ghost mt-4"
                            onClick={() => void settingsQuery.refetch()}
                            disabled={settingsQuery.isFetching}
                        >
                            {settingsQuery.isFetching ? <Spinner size={15} /> : null}
                            Try again
                        </button>
                    </div>
                </div>
            );
        }

        if (!settings) {
            return (
                <div className="flex h-full items-center justify-center p-12">
                    <Spinner size={20} className="text-muted" />
                </div>
            );
        }

        if (section === 'providers') {
            return <ProviderSettings settings={settings} handleRef={providerRef} />;
        }

        const panel =
            section === 'profiles' ? (
                <ProfileSettings />
            ) : section === 'generation' ? (
                renderGenerationPanel()
            ) : section === 'prompts' ? (
                renderPromptsPanel()
            ) : section === 'worldinfo' && editingBookId ? (
                <WorldInfoEditor
                    bookId={editingBookId}
                    onClose={() => setEditingBookId(null)}
                    registerDraft={registerPanelDraft}
                />
            ) : section === 'worldinfo' ? (
                renderWorldInfoPanel()
            ) : section === 'persona' ? (
                <PersonaSettings registerDraft={registerPanelDraft} />
            ) : section === 'memory' ? (
                <MemorySettings registerDraft={registerPanelDraft} />
            ) : section === 'im' ? (
                <ImSettings registerDraft={registerPanelDraft} />
            ) : section === 'quickreplies' ? (
                <QuickReplySettings registerDraft={registerPanelDraft} />
            ) : section === 'regex' ? (
                <RegexSettings registerDraft={registerPanelDraft} />
            ) : section === 'tts' ? (
                <TtsSettings registerDraft={registerPanelDraft} />
            ) : section === 'images' ? (
                <ImageSettings registerDraft={registerPanelDraft} />
            ) : section === 'appearance' ? (
                <AppearanceSettings registerDraft={registerPanelDraft} />
            ) : (
                <AboutTab />
            );

        return panel;
    };

    return (
        <>
            <Modal
                open={open}
                onClose={requestClose}
                title={t('settings.title')}
                widthClassName="max-w-5xl"
                bodyClassName="overflow-hidden"
            >
                <div className="flex h-[min(78dvh,760px)] flex-col md:flex-row">
                    <div className="shrink-0 border-b border-line-soft p-3 md:hidden">
                        <Select<SettingsSectionId>
                            id="settings-section-select"
                            label={t('settings.sectionSelect')}
                            value={section}
                            options={SECTIONS.map((item) => ({
                                value: item.id,
                                label: t(sectionLabel(item.id)),
                                description: t(groupLabel(item.group)),
                            }))}
                            onChange={requestSection}
                        />
                    </div>

                    <nav
                        className="hidden w-52 shrink-0 overflow-y-auto border-r border-line-soft px-3 py-4 md:block"
                        aria-label={t('settings.sectionsNav')}
                    >
                        <div role="tablist" aria-orientation="vertical" onKeyDown={handleNavKeyDown}>
                            {GROUPS.map((group) => (
                                <div key={group} role="presentation" className="mb-4 last:mb-0">
                                    <p
                                        role="presentation"
                                        className="mb-1 px-2 text-footnote font-medium uppercase tracking-[0.14em] text-muted"
                                    >
                                        {t(groupLabel(group))}
                                    </p>
                                    <div className="space-y-0.5">
                                        {SECTIONS.filter((item) => item.group === group).map((item) => {
                                            const Icon = item.icon;
                                            const active = item.id === section;
                                            return (
                                                <button
                                                    key={item.id}
                                                    id={`settings-tab-${item.id}`}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={active}
                                                    aria-controls="settings-panel"
                                                    tabIndex={active ? 0 : -1}
                                                    onClick={() => requestSection(item.id)}
                                                    className={cn(
                                                        'relative flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
                                                        active
                                                            ? 'bg-amber/10 text-parchment'
                                                            : 'text-muted hover:bg-surface/60 hover:text-parchment-dim',
                                                    )}
                                                >
                                                    {active ? (
                                                        <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-amber" />
                                                    ) : null}
                                                    <Icon
                                                        size={15}
                                                        className={active ? 'shrink-0 text-amber' : 'shrink-0'}
                                                    />
                                                    <span className="truncate">{t(sectionLabel(item.id))}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </nav>

                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <div className="flex shrink-0 items-start gap-3 border-b border-line-soft px-4 py-4 md:px-5">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber/25 bg-amber/10 text-amber">
                                <ActiveSectionIcon size={18} />
                            </span>
                            <div className="min-w-0">
                                <h3
                                    id={`settings-heading-${section}`}
                                    className="font-display text-lg leading-tight text-parchment"
                                >
                                    {activeSection ? t(sectionLabel(activeSection.id)) : null}
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-muted">
                                    {activeSection ? t(sectionDescription(activeSection.id)) : null}
                                </p>
                            </div>
                        </div>
                        {settingsQuery.isError && settings ? (
                            <div
                                className="flex shrink-0 flex-wrap items-center gap-2 border-b border-wine/40 bg-wine/10 px-4 py-2 text-xs text-parchment-dim"
                                role="alert"
                            >
                                <span className="min-w-0 flex-1">{t('settings.refreshFailed')}</span>
                                <button
                                    type="button"
                                    className="btn-ghost px-2 py-1 text-xs"
                                    onClick={() => void settingsQuery.refetch()}
                                    disabled={settingsQuery.isFetching}
                                >
                                    {settingsQuery.isFetching ? <Spinner size={12} /> : null}
                                    {t('common.retry')}
                                </button>
                            </div>
                        ) : null}
                        <div
                            key={section}
                            id="settings-panel"
                            role="tabpanel"
                            aria-labelledby={`settings-heading-${section}`}
                            tabIndex={0}
                            className={cn(
                                'min-h-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber/40',
                                section === 'providers' ? 'overflow-hidden' : 'overflow-y-auto',
                            )}
                        >
                            {renderPanel()}
                        </div>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                open={pendingLeave !== null}
                title={t('settings.leaveTitle')}
                description={t('settings.leaveDescription')}
                confirmLabel={t('settings.leaveSave')}
                alternateLabel={t('settings.leaveDiscard')}
                cancelLabel={t('settings.leaveKeepEditing')}
                onConfirm={() => void saveAndLeave()}
                onAlternate={() => finishLeave(true)}
                onCancel={() => setPendingLeave(null)}
                busy={leaveBusy}
                initialFocus="cancel"
            />
        </>
    );
}

function SliderField({
    label,
    hint,
    min,
    max,
    step,
    value,
    onChange,
}: {
    label: string;
    hint: string;
    min: number;
    max: number;
    step: number;
    value: number;
    onChange: (value: number) => void;
}) {
    const id = useId();
    const hintId = `${id}-hint`;
    return (
        <div>
            <div className="flex items-center justify-between gap-3">
                <label className="label-text mb-0" htmlFor={id}>
                    {label}
                </label>
                <span className="text-xs tabular-nums text-parchment-dim">{value}</span>
            </div>
            <input
                id={id}
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                aria-describedby={hintId}
                onChange={(event) => onChange(Number(event.target.value))}
                className="mt-2 w-full accent-amber"
            />
            <p id={hintId} className="mt-1 text-footnote leading-relaxed text-muted">
                {hint}
            </p>
        </div>
    );
}

function NumberField({
    id,
    label,
    hint,
    min,
    max,
    value,
    onChange,
}: {
    id: string;
    label: string;
    hint: string;
    min: number;
    max: number;
    value: number;
    onChange: (value: number) => void;
}) {
    const hintId = `${id}-hint`;
    return (
        <div>
            <label className="label-text" htmlFor={id}>
                {label}
            </label>
            <input
                id={id}
                type="number"
                min={min}
                max={max}
                value={value}
                aria-describedby={hintId}
                onChange={(event) => onChange(Number(event.target.value))}
                className="input-shell"
            />
            <p id={hintId} className="mt-1 text-footnote leading-relaxed text-muted">
                {hint}
            </p>
        </div>
    );
}
