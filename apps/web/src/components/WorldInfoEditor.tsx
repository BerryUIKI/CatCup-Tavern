import {
    formatKeywords,
    PROMPT_ROLE,
    splitKeywordsAndRegexes,
    WORLD_INFO_LOGIC,
    WORLD_INFO_POSITION,
    type WorldInfoEntryPatch,
    type WorldInfoEntryView,
} from '@catcup/shared';
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Plus, Save, Search, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
    useCreateWorldEntry,
    useDeleteWorldEntry,
    useDuplicateWorldEntry,
    useReorderWorldEntries,
    useSetWorldAliases,
    useUpdateWorldEntry,
    useWorld,
    useWorldAliases,
} from '../hooks/data';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import { type RegisterSettingsDraft, useSettingsDraftHandle } from '../lib/settingsDraft';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { confirm } from '../store/confirm';
import { AliasChips } from './AliasChips';
import { AliasGenerateDialog } from './AliasGenerateDialog';
import { Select } from './Select';
import { Spinner } from './Spinner';

const POSITION_LABELS: Record<number, PathNames<Messages>> = {
    [WORLD_INFO_POSITION.BEFORE_CHAR]: 'worldEditor.positionBeforeChar',
    [WORLD_INFO_POSITION.AFTER_CHAR]: 'worldEditor.positionAfterChar',
    [WORLD_INFO_POSITION.AN_TOP]: 'worldEditor.positionAnTop',
    [WORLD_INFO_POSITION.AN_BOTTOM]: 'worldEditor.positionAnBottom',
    [WORLD_INFO_POSITION.AT_DEPTH]: 'worldEditor.positionAtDepth',
    [WORLD_INFO_POSITION.EM_TOP]: 'worldEditor.positionEmTop',
    [WORLD_INFO_POSITION.EM_BOTTOM]: 'worldEditor.positionEmBottom',
    [WORLD_INFO_POSITION.OUTLET]: 'worldEditor.positionOutlet',
};

const LOGIC_LABELS: Record<number, PathNames<Messages>> = {
    [WORLD_INFO_LOGIC.AND_ANY]: 'worldEditor.logicAndAny',
    [WORLD_INFO_LOGIC.NOT_ALL]: 'worldEditor.logicNotAll',
    [WORLD_INFO_LOGIC.NOT_ANY]: 'worldEditor.logicNotAny',
    [WORLD_INFO_LOGIC.AND_ALL]: 'worldEditor.logicAndAll',
};

/** Everything the editor form exposes, with keyword lists kept as text. */
interface EntryDraft {
    comment: string;
    content: string;
    key: string;
    keysecondary: string;
    constant: boolean;
    disable: boolean;
    probability: number;
    useProbability: boolean;
    selectiveLogic: number;
    order: number;
    position: number;
    depth: number;
    role: number | null;
    scanDepth: number | null;
    caseSensitive: boolean | null;
    matchWholeWords: boolean | null;
    useGroupScoring: boolean | null;
    group: string;
    groupWeight: number;
    groupOverride: boolean;
    sticky: number;
    cooldown: number;
    delay: number;
    delayUntilRecursion: number;
    excludeRecursion: boolean;
    preventRecursion: boolean;
    ignoreBudget: boolean;
    outletName: string;
    matchPersonaDescription: boolean;
    matchCharacterDescription: boolean;
    matchCharacterPersonality: boolean;
    matchCharacterDepthPrompt: boolean;
    matchScenario: boolean;
    matchCreatorNotes: boolean;
    triggers: string;
}

function toDraft(entry: WorldInfoEntryView): EntryDraft {
    return {
        comment: entry.comment,
        content: entry.content,
        key: formatKeywords(entry.key),
        keysecondary: formatKeywords(entry.keysecondary),
        constant: entry.constant,
        disable: entry.disable,
        probability: entry.probability,
        useProbability: entry.useProbability,
        selectiveLogic: entry.selectiveLogic,
        order: entry.order,
        position: entry.position,
        depth: entry.depth,
        role: entry.role,
        scanDepth: entry.scanDepth,
        caseSensitive: entry.caseSensitive,
        matchWholeWords: entry.matchWholeWords,
        useGroupScoring: entry.useGroupScoring,
        group: entry.group,
        groupWeight: entry.groupWeight,
        groupOverride: entry.groupOverride,
        sticky: entry.sticky,
        cooldown: entry.cooldown,
        delay: entry.delay,
        delayUntilRecursion: entry.delayUntilRecursion === true ? 1 : Number(entry.delayUntilRecursion) || 0,
        excludeRecursion: entry.excludeRecursion,
        preventRecursion: entry.preventRecursion,
        ignoreBudget: entry.ignoreBudget,
        outletName: entry.outletName,
        matchPersonaDescription: entry.matchPersonaDescription,
        matchCharacterDescription: entry.matchCharacterDescription,
        matchCharacterPersonality: entry.matchCharacterPersonality,
        matchCharacterDepthPrompt: entry.matchCharacterDepthPrompt,
        matchScenario: entry.matchScenario,
        matchCreatorNotes: entry.matchCreatorNotes,
        triggers: formatKeywords(entry.triggers),
    };
}

function toPatch(draft: EntryDraft): WorldInfoEntryPatch {
    return {
        comment: draft.comment,
        content: draft.content,
        key: splitKeywordsAndRegexes(draft.key),
        keysecondary: splitKeywordsAndRegexes(draft.keysecondary),
        constant: draft.constant,
        disable: draft.disable,
        probability: draft.probability,
        useProbability: draft.useProbability,
        selectiveLogic: draft.selectiveLogic,
        order: draft.order,
        position: draft.position,
        depth: draft.depth,
        // SillyTavern nulls the role for every position except at-depth.
        role: draft.position === WORLD_INFO_POSITION.AT_DEPTH ? (draft.role ?? PROMPT_ROLE.SYSTEM) : null,
        scanDepth: draft.scanDepth,
        caseSensitive: draft.caseSensitive,
        matchWholeWords: draft.matchWholeWords,
        useGroupScoring: draft.useGroupScoring,
        group: draft.group,
        groupWeight: draft.groupWeight,
        groupOverride: draft.groupOverride,
        sticky: draft.sticky,
        cooldown: draft.cooldown,
        delay: draft.delay,
        delayUntilRecursion: draft.delayUntilRecursion,
        excludeRecursion: draft.excludeRecursion,
        preventRecursion: draft.preventRecursion,
        ignoreBudget: draft.ignoreBudget,
        outletName: draft.outletName,
        matchPersonaDescription: draft.matchPersonaDescription,
        matchCharacterDescription: draft.matchCharacterDescription,
        matchCharacterPersonality: draft.matchCharacterPersonality,
        matchCharacterDepthPrompt: draft.matchCharacterDepthPrompt,
        matchScenario: draft.matchScenario,
        matchCreatorNotes: draft.matchCreatorNotes,
        triggers: splitKeywordsAndRegexes(draft.triggers),
    };
}

function entryTitle(entry: WorldInfoEntryView): string {
    if (entry.comment.trim()) {
        return entry.comment.trim();
    }
    if (entry.key.length > 0) {
        return entry.key.join(', ');
    }
    return `Entry ${entry.uid}`;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return (
        <div>
            <span className="label-text">{label}</span>
            {children}
            {hint ? <p className="mt-1 text-footnote leading-relaxed text-muted">{hint}</p> : null}
        </div>
    );
}

type Section = 'content' | 'matching' | 'placement' | 'effects';

const SECTIONS: { id: Section; label: PathNames<Messages> }[] = [
    { id: 'content', label: 'worldEditor.sectionContent' },
    { id: 'matching', label: 'worldEditor.sectionMatching' },
    { id: 'placement', label: 'worldEditor.sectionPlacement' },
    { id: 'effects', label: 'worldEditor.sectionEffects' },
];

/**
 * Edit the entries of one world info book.
 *
 * Saved per entry rather than per keystroke: SillyTavern writes on every field
 * change, but a network round trip behind every edit would make the form feel
 * unpredictable on a slow host. The list marks unsaved work, and switching away
 * from a dirty entry asks first.
 */
export function WorldInfoEditor({
    bookId,
    onClose,
    registerDraft,
}: {
    bookId: string;
    onClose: () => void;
    registerDraft?: RegisterSettingsDraft;
}) {
    const worldQuery = useWorld(bookId);
    const createEntry = useCreateWorldEntry(bookId);
    const duplicateEntry = useDuplicateWorldEntry(bookId);
    const updateEntry = useUpdateWorldEntry(bookId);
    const deleteEntry = useDeleteWorldEntry(bookId);
    const reorderEntries = useReorderWorldEntries(bookId);
    const aliasesQuery = useWorldAliases(bookId);
    const setAliases = useSetWorldAliases(bookId);
    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();
    const pushErrorToast = useErrorToast();

    const entries = useMemo(() => worldQuery.data?.world.entries ?? [], [worldQuery.data]);
    const aliasMap = aliasesQuery.data?.aliases ?? {};
    const generatedMap = aliasesQuery.data?.generated ?? {};
    const staleAliases = useMemo(() => new Set(aliasesQuery.data?.stale ?? []), [aliasesQuery.data]);

    const [selectedUid, setSelectedUid] = useState<number | null>(null);
    /** The open generation dialog: whole book, or one entry when `onlyUid` is set. */
    const [generate, setGenerate] = useState<{ onlyUid?: number } | null>(null);
    const [draft, setDraft] = useState<EntryDraft | null>(null);
    const [search, setSearch] = useState('');
    const [section, setSection] = useState<Section>('content');
    const dirtyRef = useRef(false);

    const selected = useMemo(() => entries.find((entry) => entry.uid === selectedUid) ?? null, [entries, selectedUid]);

    // Select the first entry once the book loads.
    useEffect(() => {
        if (selectedUid === null && entries.length > 0) {
            setSelectedUid(entries[0]?.uid ?? null);
        }
    }, [entries, selectedUid]);

    // Refresh the form whenever the selection or the stored book changes.
    // Every mutation returns the whole book, so this is what makes a save show
    // up in the form. Anything that triggers a refresh while the draft is dirty
    // asks first, so a refresh never loses typing silently.
    useEffect(() => {
        const entry = entries.find((candidate) => candidate.uid === selectedUid) ?? null;
        setDraft(entry ? toDraft(entry) : null);
        dirtyRef.current = false;
    }, [entries, selectedUid]);

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) {
            return entries;
        }
        return entries.filter((entry) =>
            [entry.comment, entry.content, entry.key.join(' '), entry.keysecondary.join(' ')]
                .join('\n')
                .toLowerCase()
                .includes(term),
        );
    }, [entries, search]);

    const update = <K extends keyof EntryDraft>(field: K, value: EntryDraft[K]) => {
        dirtyRef.current = true;
        setDraft((current) => (current ? { ...current, [field]: value } : current));
    };

    /** Every action that refreshes the book must not silently drop a draft. */
    const confirmDiscard = async () => {
        if (!dirtyRef.current) {
            return true;
        }
        return confirm({
            title: 'Discard the changes to this entry?',
            description: 'The fields you edited are not saved; the entry goes back to its stored version.',
            confirmLabel: 'Discard changes',
            tone: 'danger',
        });
    };

    const select = async (uid: number) => {
        if (uid === selectedUid) {
            return;
        }
        if (!(await confirmDiscard())) {
            return;
        }
        setSelectedUid(uid);
    };

    const save = async (): Promise<boolean> => {
        if (!selected || !draft) {
            return true;
        }
        try {
            await updateEntry.mutateAsync({ uid: selected.uid, patch: toPatch(draft) });
            dirtyRef.current = false;
            pushToast(t('worldEditor.saved'), 'success');
            return true;
        } catch (error) {
            pushErrorToast('worldEditor.saveFailed', error);
            return false;
        }
    };

    /**
     * An edited entry is an unsaved edit.
     *
     * The panel already guards a *change of entry* with its own prompt, because
     * that is a visible move to another row. Closing Settings is not a visible
     * move, so it goes through the dialog's guard instead.
     */
    useSettingsDraftHandle(registerDraft, {
        isDirty: () => dirtyRef.current,
        save,
        discard: () => {
            dirtyRef.current = false;
            setDraft(selected ? toDraft(selected) : null);
        },
    });

    const addEntry = async () => {
        if (!(await confirmDiscard())) {
            return;
        }
        try {
            const result = await createEntry.mutateAsync();
            dirtyRef.current = false;
            setSelectedUid(result.uid ?? null);
            setSection('content');
        } catch (error) {
            pushErrorToast('worldEditor.createFailed', error);
        }
    };

    const copyEntry = async (entry: WorldInfoEntryView) => {
        if (!(await confirmDiscard())) {
            return;
        }
        try {
            const result = await duplicateEntry.mutateAsync(entry.uid);
            dirtyRef.current = false;
            setSelectedUid(result.uid ?? null);
            pushToast(t('worldEditor.duplicated'), 'success');
        } catch (error) {
            pushErrorToast('worldEditor.duplicateFailed', error);
        }
    };

    const removeEntry = async (entry: WorldInfoEntryView) => {
        if (entry.uid !== selectedUid && !(await confirmDiscard())) {
            return;
        }
        const confirmed = await confirm({
            title: `Delete the entry "${entryTitle(entry)}"?`,
            description: 'It is removed from the book on disk, and cannot be recovered from here.',
            confirmLabel: 'Delete entry',
            tone: 'danger',
        });
        if (!confirmed) {
            return;
        }
        try {
            await deleteEntry.mutateAsync(entry.uid);
            dirtyRef.current = false;
            if (entry.uid === selectedUid) {
                setSelectedUid(null);
            }
        } catch (error) {
            pushErrorToast('worldEditor.deleteFailed', error);
        }
    };

    const move = async (index: number, delta: number) => {
        const target = index + delta;
        if (target < 0 || target >= entries.length || !(await confirmDiscard())) {
            return;
        }
        const uids = entries.map((entry) => entry.uid);
        const current = uids[index];
        const other = uids[target];
        if (current === undefined || other === undefined) {
            return;
        }
        uids[index] = other;
        uids[target] = current;
        try {
            await reorderEntries.mutateAsync(uids);
        } catch (error) {
            pushErrorToast('worldEditor.reorderFailed', error);
        }
    };

    if (worldQuery.isLoading) {
        return (
            <div className="flex justify-center p-12">
                <Spinner size={20} className="text-muted" />
            </div>
        );
    }

    if (worldQuery.isError) {
        return (
            <div className="space-y-3 p-5">
                <p className="text-sm text-danger">{t('worldEditor.loadFailed')}</p>
                <button type="button" className="btn-ghost" onClick={onClose}>
                    <ArrowLeft size={15} />
                    {t('worldEditor.backToBooks')}
                </button>
            </div>
        );
    }

    return (
        <div className="p-5">
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <button type="button" className="btn-ghost" onClick={onClose}>
                    <ArrowLeft size={15} />
                    {t('worldEditor.books')}
                </button>
                <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-parchment">{bookId}</h3>
                <span className="text-xs text-muted">{tp('bookEntries', entries.length)}</span>
                <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setGenerate({})}
                    title={t('worldEditor.generateHint')}
                >
                    <Sparkles size={15} />
                    {t('worldEditor.generateAliases')}
                </button>
                <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => void addEntry()}
                    disabled={createEntry.isPending}
                >
                    {createEntry.isPending ? <Spinner size={15} /> : <Plus size={15} />}
                    {t('worldEditor.newEntry')}
                </button>
            </div>

            <div className="grid gap-4 md:grid-cols-[240px_1fr]">
                <aside className="min-w-0 space-y-2">
                    <div className="relative">
                        <Search size={13} className="pointer-events-none absolute left-2.5 top-2.5 text-muted" />
                        <input
                            className="input-shell pl-7 text-xs"
                            placeholder={t('worldEditor.searchPlaceholder')}
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    <ul className="max-h-[58vh] space-y-1 overflow-y-auto pr-1">
                        {filtered.map((entry) => {
                            const index = entries.indexOf(entry);
                            return (
                                <li
                                    key={entry.uid}
                                    className={cn(
                                        'rounded-lg border px-2 py-1.5 transition',
                                        entry.uid === selectedUid
                                            ? 'border-amber/40 bg-surface-2'
                                            : 'border-transparent hover:bg-surface/70',
                                    )}
                                >
                                    <div className="flex items-start gap-1.5">
                                        <button
                                            type="button"
                                            className="min-w-0 flex-1 text-left"
                                            onClick={() => void select(entry.uid)}
                                        >
                                            <span
                                                className={cn(
                                                    'block truncate text-xs',
                                                    entry.disable ? 'text-muted line-through' : 'text-parchment',
                                                )}
                                            >
                                                {entryTitle(entry)}
                                            </span>
                                            <span className="block truncate text-caption text-muted">
                                                {entry.constant ? t('worldEditor.constant') : ''}
                                                {POSITION_LABELS[entry.position]
                                                    ? t(POSITION_LABELS[entry.position])
                                                    : t('worldEditor.positionFallback', { value: entry.position })}
                                                {t('worldEditor.order', { value: entry.order })}
                                            </span>
                                        </button>
                                        <div className="flex shrink-0 flex-col gap-0.5">
                                            <button
                                                type="button"
                                                className="icon-btn size-4"
                                                onClick={() => void move(index, -1)}
                                                disabled={index <= 0 || reorderEntries.isPending}
                                                aria-label={t('worldEditor.moveUp', { name: entryTitle(entry) })}
                                            >
                                                <ArrowUp size={10} />
                                            </button>
                                            <button
                                                type="button"
                                                className="icon-btn size-4"
                                                onClick={() => void move(index, 1)}
                                                disabled={index >= entries.length - 1 || reorderEntries.isPending}
                                                aria-label={t('worldEditor.moveDown', { name: entryTitle(entry) })}
                                            >
                                                <ArrowDown size={10} />
                                            </button>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>

                    {filtered.length === 0 ? (
                        <p className="px-1 text-xs text-muted">
                            {t(entries.length === 0 ? 'worldEditor.noEntries' : 'worldEditor.noMatch')}
                        </p>
                    ) : null}
                </aside>

                <section className="min-w-0">
                    {!selected || !draft ? (
                        <div className="rounded-xl border border-line-soft bg-surface/40 p-6 text-center text-sm text-muted">
                            {t('worldEditor.selectEntry')}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center gap-1 border-b border-line-soft">
                                {SECTIONS.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setSection(item.id)}
                                        className={cn(
                                            'rounded-t-lg border-b-2 px-2.5 py-1.5 text-xs transition',
                                            section === item.id
                                                ? 'border-amber text-parchment'
                                                : 'border-transparent text-muted hover:text-parchment-dim',
                                        )}
                                    >
                                        {t(item.label)}
                                    </button>
                                ))}
                                <span className="ml-auto pr-1 text-caption text-muted">uid {selected.uid}</span>
                            </div>

                            {section === 'content' ? (
                                <div className="space-y-3">
                                    <Field label={t('worldEditor.title')} hint={t('worldEditor.titleHint')}>
                                        <input
                                            className="input-shell"
                                            value={draft.comment}
                                            onChange={(event) => update('comment', event.target.value)}
                                        />
                                    </Field>
                                    <Field label={t('worldEditor.keywords')} hint={t('worldEditor.keywordsHint')}>
                                        <input
                                            className="input-shell font-mono text-xs"
                                            value={draft.key}
                                            onChange={(event) => update('key', event.target.value)}
                                        />
                                    </Field>
                                    <Field
                                        label={t('worldEditor.secondaryKeywords')}
                                        hint={t('worldEditor.secondaryKeywordsHint')}
                                    >
                                        <input
                                            className="input-shell font-mono text-xs"
                                            value={draft.keysecondary}
                                            onChange={(event) => update('keysecondary', event.target.value)}
                                        />
                                    </Field>
                                    <AliasChips
                                        aliases={aliasMap[String(selected.uid)] ?? []}
                                        stale={staleAliases.has(selected.uid)}
                                        model={generatedMap[String(selected.uid)]?.model}
                                        onRefresh={() => setGenerate({ onlyUid: selected.uid })}
                                        busy={setAliases.isPending}
                                        onChange={(next) => {
                                            setAliases.mutate(
                                                { uid: selected.uid, aliases: next },
                                                {
                                                    onError: (error) =>
                                                        pushToast(
                                                            error instanceof Error
                                                                ? error.message
                                                                : t('worldEditor.aliasSaveFailed'),
                                                            'error',
                                                        ),
                                                },
                                            );
                                        }}
                                    />
                                    <Field label={t('worldEditor.content')}>
                                        <textarea
                                            className="input-shell min-h-[160px] resize-y font-mono text-xs leading-relaxed"
                                            value={draft.content}
                                            onChange={(event) => update('content', event.target.value)}
                                        />
                                    </Field>
                                    <div className="flex flex-wrap items-center gap-4 pt-1">
                                        <label className="flex items-center gap-2 text-xs text-parchment-dim">
                                            <input
                                                type="checkbox"
                                                className="accent-amber"
                                                checked={draft.constant}
                                                onChange={(event) => update('constant', event.target.checked)}
                                            />
                                            {t('worldEditor.alwaysActive')}
                                        </label>
                                        <label className="flex items-center gap-2 text-xs text-parchment-dim">
                                            <input
                                                type="checkbox"
                                                className="accent-amber"
                                                checked={draft.disable}
                                                onChange={(event) => update('disable', event.target.checked)}
                                            />
                                            {t('worldEditor.disabled')}
                                        </label>
                                    </div>
                                </div>
                            ) : null}

                            {section === 'matching' ? (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field label={t('worldEditor.secondaryLogic')}>
                                        <Select<string>
                                            label={t('worldEditor.secondaryLogic')}
                                            hideLabel
                                            value={String(draft.selectiveLogic)}
                                            onChange={(value) => update('selectiveLogic', Number(value))}
                                            options={Object.entries(LOGIC_LABELS).map(([value, label]) => ({
                                                value,
                                                label: t(label),
                                            }))}
                                        />
                                    </Field>
                                    <Field label={t('worldEditor.scanDepth')} hint={t('worldEditor.scanDepthHint')}>
                                        <NullableNumber
                                            value={draft.scanDepth}
                                            min={0}
                                            onChange={(value) => update('scanDepth', value)}
                                        />
                                    </Field>
                                    <TriState
                                        label={t('worldEditor.caseSensitive')}
                                        value={draft.caseSensitive}
                                        onChange={(value) => update('caseSensitive', value)}
                                    />
                                    <TriState
                                        label={t('worldEditor.wholeWords')}
                                        value={draft.matchWholeWords}
                                        onChange={(value) => update('matchWholeWords', value)}
                                    />
                                    <TriState
                                        label={t('worldEditor.groupScoring')}
                                        value={draft.useGroupScoring}
                                        onChange={(value) => update('useGroupScoring', value)}
                                    />
                                    <Field
                                        label={t('worldEditor.inclusionGroup')}
                                        hint={t('worldEditor.inclusionGroupHint')}
                                    >
                                        <input
                                            className="input-shell text-xs"
                                            value={draft.group}
                                            onChange={(event) => update('group', event.target.value)}
                                        />
                                    </Field>
                                    <Field label={t('worldEditor.groupWeight')}>
                                        <input
                                            type="number"
                                            min={1}
                                            className="input-shell text-xs"
                                            value={draft.groupWeight}
                                            onChange={(event) => update('groupWeight', Number(event.target.value))}
                                        />
                                    </Field>
                                    <label className="flex items-end gap-2 pb-1 text-xs text-parchment-dim">
                                        <input
                                            type="checkbox"
                                            className="accent-amber"
                                            checked={draft.groupOverride}
                                            onChange={(event) => update('groupOverride', event.target.checked)}
                                        />
                                        {t('worldEditor.winGroup')}
                                    </label>
                                    <div className="sm:col-span-2">
                                        <span className="label-text">{t('worldEditor.matchAgainst')}</span>
                                        <div className="grid gap-1.5 pt-1 sm:grid-cols-2">
                                            <MatchToggle
                                                label={t('worldEditor.matchPersona')}
                                                checked={draft.matchPersonaDescription}
                                                onChange={(value) => update('matchPersonaDescription', value)}
                                            />
                                            <MatchToggle
                                                label={t('worldEditor.matchCharacterDescription')}
                                                checked={draft.matchCharacterDescription}
                                                onChange={(value) => update('matchCharacterDescription', value)}
                                            />
                                            <MatchToggle
                                                label={t('worldEditor.matchCharacterPersonality')}
                                                checked={draft.matchCharacterPersonality}
                                                onChange={(value) => update('matchCharacterPersonality', value)}
                                            />
                                            <MatchToggle
                                                label={t('worldEditor.matchCharacterDepthPrompt')}
                                                checked={draft.matchCharacterDepthPrompt}
                                                onChange={(value) => update('matchCharacterDepthPrompt', value)}
                                            />
                                            <MatchToggle
                                                label={t('worldEditor.matchScenario')}
                                                checked={draft.matchScenario}
                                                onChange={(value) => update('matchScenario', value)}
                                            />
                                            <MatchToggle
                                                label={t('worldEditor.matchCreatorNotes')}
                                                checked={draft.matchCreatorNotes}
                                                onChange={(value) => update('matchCreatorNotes', value)}
                                            />
                                        </div>
                                    </div>
                                    <Field label={t('worldEditor.triggers')} hint={t('worldEditor.triggersHint')}>
                                        <input
                                            className="input-shell font-mono text-xs"
                                            value={draft.triggers}
                                            onChange={(event) => update('triggers', event.target.value)}
                                        />
                                    </Field>
                                </div>
                            ) : null}

                            {section === 'placement' ? (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field label={t('worldEditor.position')}>
                                        <Select<string>
                                            label={t('worldEditor.position')}
                                            hideLabel
                                            value={String(draft.position)}
                                            onChange={(value) => update('position', Number(value))}
                                            options={Object.entries(POSITION_LABELS).map(([value, label]) => ({
                                                value,
                                                label: t(label),
                                            }))}
                                        />
                                    </Field>
                                    <Field
                                        label={t('worldEditor.insertionOrder')}
                                        hint={t('worldEditor.insertionOrderHint')}
                                    >
                                        <input
                                            type="number"
                                            className="input-shell text-xs"
                                            value={draft.order}
                                            onChange={(event) => update('order', Number(event.target.value))}
                                        />
                                    </Field>
                                    {draft.position === WORLD_INFO_POSITION.AT_DEPTH ? (
                                        <>
                                            <Field label={t('worldEditor.depth')} hint={t('worldEditor.depthHint')}>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    className="input-shell text-xs"
                                                    value={draft.depth}
                                                    onChange={(event) => update('depth', Number(event.target.value))}
                                                />
                                            </Field>
                                            <Field label={t('worldEditor.role')}>
                                                <Select<string>
                                                    label={t('worldEditor.role')}
                                                    hideLabel
                                                    value={String(draft.role ?? PROMPT_ROLE.SYSTEM)}
                                                    onChange={(value) => update('role', Number(value))}
                                                    options={[
                                                        {
                                                            value: String(PROMPT_ROLE.SYSTEM),
                                                            label: t('worldEditor.roleSystem'),
                                                        },
                                                        {
                                                            value: String(PROMPT_ROLE.USER),
                                                            label: t('worldEditor.roleUser'),
                                                        },
                                                        {
                                                            value: String(PROMPT_ROLE.ASSISTANT),
                                                            label: t('worldEditor.roleAssistant'),
                                                        },
                                                    ]}
                                                />
                                            </Field>
                                        </>
                                    ) : null}
                                    {draft.position === WORLD_INFO_POSITION.OUTLET ? (
                                        <Field label={t('worldEditor.outletName')}>
                                            <input
                                                className="input-shell text-xs"
                                                value={draft.outletName}
                                                onChange={(event) => update('outletName', event.target.value)}
                                            />
                                        </Field>
                                    ) : null}
                                    <Field label={t('worldEditor.probability')} hint={t('worldEditor.probabilityHint')}>
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            className="input-shell text-xs"
                                            value={draft.probability}
                                            onChange={(event) => update('probability', Number(event.target.value))}
                                        />
                                    </Field>
                                    <label className="flex items-end gap-2 pb-1 text-xs text-parchment-dim">
                                        <input
                                            type="checkbox"
                                            className="accent-amber"
                                            checked={draft.useProbability}
                                            onChange={(event) => update('useProbability', event.target.checked)}
                                        />
                                        {t('worldEditor.useProbability')}
                                    </label>
                                </div>
                            ) : null}

                            {section === 'effects' ? (
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <Field label={t('worldEditor.sticky')} hint={t('worldEditor.stickyHint')}>
                                        <input
                                            type="number"
                                            min={0}
                                            className="input-shell text-xs"
                                            value={draft.sticky}
                                            onChange={(event) => update('sticky', Number(event.target.value))}
                                        />
                                    </Field>
                                    <Field label={t('worldEditor.cooldown')} hint={t('worldEditor.cooldownHint')}>
                                        <input
                                            type="number"
                                            min={0}
                                            className="input-shell text-xs"
                                            value={draft.cooldown}
                                            onChange={(event) => update('cooldown', Number(event.target.value))}
                                        />
                                    </Field>
                                    <Field label={t('worldEditor.delay')} hint={t('worldEditor.delayHint')}>
                                        <input
                                            type="number"
                                            min={0}
                                            className="input-shell text-xs"
                                            value={draft.delay}
                                            onChange={(event) => update('delay', Number(event.target.value))}
                                        />
                                    </Field>
                                    <Field
                                        label={t('worldEditor.delayRecursion')}
                                        hint={t('worldEditor.delayRecursionHint')}
                                    >
                                        <input
                                            type="number"
                                            min={0}
                                            className="input-shell text-xs"
                                            value={draft.delayUntilRecursion}
                                            onChange={(event) =>
                                                update('delayUntilRecursion', Number(event.target.value))
                                            }
                                        />
                                    </Field>
                                    <label className="flex items-end gap-2 pb-1 text-xs text-parchment-dim">
                                        <input
                                            type="checkbox"
                                            className="accent-amber"
                                            checked={draft.excludeRecursion}
                                            onChange={(event) => update('excludeRecursion', event.target.checked)}
                                        />
                                        {t('worldEditor.excludeRecursion')}
                                    </label>
                                    <label className="flex items-end gap-2 pb-1 text-xs text-parchment-dim">
                                        <input
                                            type="checkbox"
                                            className="accent-amber"
                                            checked={draft.preventRecursion}
                                            onChange={(event) => update('preventRecursion', event.target.checked)}
                                        />
                                        {t('worldEditor.preventRecursion')}
                                    </label>
                                    <label className="flex items-end gap-2 pb-1 text-xs text-parchment-dim">
                                        <input
                                            type="checkbox"
                                            className="accent-amber"
                                            checked={draft.ignoreBudget}
                                            onChange={(event) => update('ignoreBudget', event.target.checked)}
                                        />
                                        {t('worldEditor.ignoreBudget')}
                                    </label>
                                </div>
                            ) : null}

                            <div className="flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
                                <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={() => void save()}
                                    disabled={updateEntry.isPending}
                                >
                                    {updateEntry.isPending ? <Spinner size={15} /> : <Save size={15} />}
                                    {t('worldEditor.saveEntry')}
                                </button>
                                <button
                                    type="button"
                                    className="btn-ghost"
                                    onClick={() => void copyEntry(selected)}
                                    disabled={duplicateEntry.isPending}
                                >
                                    {duplicateEntry.isPending ? <Spinner size={15} /> : <Copy size={15} />}
                                    {t('worldEditor.duplicate')}
                                </button>
                                <button
                                    type="button"
                                    className="btn-ghost hover:text-danger"
                                    onClick={() => void removeEntry(selected)}
                                    disabled={deleteEntry.isPending}
                                >
                                    {deleteEntry.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                                    {t('worldEditor.deleteEntry')}
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            <AliasGenerateDialog
                bookId={bookId}
                open={generate !== null}
                onClose={() => setGenerate(null)}
                {...(generate?.onlyUid !== undefined ? { onlyUid: generate.onlyUid } : {})}
            />
        </div>
    );
}

function MatchToggle({
    label,
    checked,
    onChange,
}: {
    label: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <label className="flex items-center gap-2 text-xs text-parchment-dim">
            <input
                type="checkbox"
                className="accent-amber"
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
            />
            {label}
        </label>
    );
}

function TriState({
    label,
    value,
    onChange,
}: {
    label: string;
    value: boolean | null;
    onChange: (value: boolean | null) => void;
}) {
    const { t } = useI18n();
    return (
        <Field label={label}>
            <Select<string>
                label={label}
                hideLabel
                value={value === null ? 'inherit' : value ? 'on' : 'off'}
                onChange={(next) => onChange(next === 'inherit' ? null : next === 'on')}
                options={[
                    { value: 'inherit', label: t('worldEditor.useGlobal') },
                    { value: 'on', label: t('worldEditor.triOn') },
                    { value: 'off', label: t('worldEditor.triOff') },
                ]}
            />
        </Field>
    );
}

function NullableNumber({
    value,
    min,
    onChange,
}: {
    value: number | null;
    min: number;
    onChange: (value: number | null) => void;
}) {
    const { t } = useI18n();
    return (
        <input
            type="number"
            min={min}
            className="input-shell text-xs"
            value={value ?? ''}
            placeholder={t('worldEditor.global')}
            onChange={(event) => {
                const raw = event.target.value.trim();
                onChange(raw === '' ? null : Number(raw));
            }}
        />
    );
}
