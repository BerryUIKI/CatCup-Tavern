import type { CharacterSummary, GroupView } from '@catcup/shared';
import { ArrowDown, ArrowUp, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useCreateGroup, useDeleteGroup, useUpdateGroup } from '../hooks/data';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { useAppStore } from '../store/app';
import { confirm } from '../store/confirm';
import { CharacterAvatar } from './CharacterAvatar';
import { Modal } from './Modal';
import { Select } from './Select';
import { Spinner } from './Spinner';

interface MemberDraft {
    fileName: string;
    name: string;
    avatarUrl: string | null;
    /** False when the card behind a stored member is gone. */
    available: boolean;
}

interface GroupEditorProps {
    open: boolean;
    /** The group to edit, or null to create one. */
    group: GroupView | null;
    characters: CharacterSummary[];
    onClose: () => void;
    onSaved: (group: GroupView, created: boolean) => void;
    onDeleted?: (id: string) => void;
}

const ACTIVATION_OPTIONS: { value: number; label: PathNames<Messages> }[] = [
    { value: 0, label: 'groupEditor.activationNatural' },
    { value: 1, label: 'groupEditor.activationList' },
    { value: 2, label: 'groupEditor.activationManual' },
    { value: 3, label: 'groupEditor.activationPooled' },
];

/** SillyTavern's `group_generation_mode`, with its own option labels. */
const GENERATION_MODE_OPTIONS: { value: number; label: PathNames<Messages>; hint: PathNames<Messages> }[] = [
    { value: 0, label: 'groupEditor.modeSwap', hint: 'groupEditor.modeSwapHint' },
    { value: 1, label: 'groupEditor.modeJoinExclude', hint: 'groupEditor.modeJoinExcludeHint' },
    { value: 2, label: 'groupEditor.modeJoinInclude', hint: 'groupEditor.modeJoinIncludeHint' },
];

function draftsFromGroup(group: GroupView): MemberDraft[] {
    return group.memberDetails.map((member) => ({
        fileName: member.fileName,
        name: member.name,
        avatarUrl: member.avatarUrl,
        available: member.id !== null,
    }));
}

export function GroupEditor({ open, group, characters, onClose, onSaved, onDeleted }: GroupEditorProps) {
    const pushToast = useAppStore((state) => state.pushToast);
    const { t } = useI18n();
    const createMutation = useCreateGroup();
    const updateMutation = useUpdateGroup(group?.id ?? null);
    const deleteMutation = useDeleteGroup();

    const [name, setName] = useState('');
    const [members, setMembers] = useState<MemberDraft[]>([]);
    const [disabledMembers, setDisabledMembers] = useState<string[]>([]);
    const [activationStrategy, setActivationStrategy] = useState(0);
    const [generationMode, setGenerationMode] = useState(0);
    const [joinPrefix, setJoinPrefix] = useState('');
    const [joinSuffix, setJoinSuffix] = useState('');
    const [allowSelfResponses, setAllowSelfResponses] = useState(false);
    const [query, setQuery] = useState('');

    // Reset the draft when the dialog opens for a different group.
    // biome-ignore lint/correctness/useExhaustiveDependencies: resetting is keyed to the opened entity
    useEffect(() => {
        if (!open) {
            return;
        }
        setName(group?.name ?? '');
        setMembers(group ? draftsFromGroup(group) : []);
        setDisabledMembers(group?.disabled_members ?? []);
        setActivationStrategy(group?.activation_strategy ?? 0);
        setGenerationMode(group?.generation_mode ?? 0);
        setJoinPrefix(group?.generation_mode_join_prefix ?? '');
        setJoinSuffix(group?.generation_mode_join_suffix ?? '');
        setAllowSelfResponses(group?.allow_self_responses ?? false);
        setQuery('');
    }, [open, group?.id]);

    const selected = useMemo(() => new Set(members.map((member) => member.fileName)), [members]);
    const normalizedQuery = query.trim().toLowerCase();
    const candidates = useMemo(() => {
        const free = characters.filter((character) => !selected.has(character.fileName));
        if (!normalizedQuery) {
            return free;
        }
        return free.filter(
            (character) =>
                character.name.toLowerCase().includes(normalizedQuery) ||
                character.creator.toLowerCase().includes(normalizedQuery) ||
                character.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery)),
        );
    }, [characters, selected, normalizedQuery]);

    const addMember = (character: CharacterSummary) => {
        setMembers((current) => [
            ...current,
            {
                fileName: character.fileName,
                name: character.name,
                avatarUrl: character.avatarUrl,
                available: true,
            },
        ]);
    };

    const removeMember = (fileName: string) => {
        setMembers((current) => current.filter((member) => member.fileName !== fileName));
        setDisabledMembers((current) => current.filter((entry) => entry !== fileName));
    };

    const move = (index: number, delta: number) => {
        setMembers((current) => {
            const target = index + delta;
            if (target < 0 || target >= current.length) {
                return current;
            }
            const next = [...current];
            const [item] = next.splice(index, 1);
            if (item) {
                next.splice(target, 0, item);
            }
            return next;
        });
    };

    const toggleDisabled = (fileName: string) => {
        setDisabledMembers((current) =>
            current.includes(fileName) ? current.filter((entry) => entry !== fileName) : [...current, fileName],
        );
    };

    const saving = createMutation.isPending || updateMutation.isPending;
    const canSave = members.length > 0 && (!group || name.trim().length > 0) && !saving;

    const handleSave = () => {
        if (!canSave) {
            return;
        }
        const payload = {
            ...(name.trim() ? { name: name.trim() } : {}),
            members: members.map((member) => member.fileName),
            disabled_members: disabledMembers.filter((entry) => members.some((member) => member.fileName === entry)),
            activation_strategy: activationStrategy,
            generation_mode: generationMode,
            generation_mode_join_prefix: joinPrefix,
            generation_mode_join_suffix: joinSuffix,
            allow_self_responses: allowSelfResponses,
        };

        if (group) {
            updateMutation.mutate(payload, {
                onSuccess: (updated) => {
                    onSaved(updated, false);
                    pushToast(t('groupEditor.updated'), 'success');
                    onClose();
                },
                onError: (error) => pushToast(error.message, 'error'),
            });
            return;
        }

        createMutation.mutate(
            { ...payload, members: payload.members },
            {
                onSuccess: (created) => {
                    onSaved(created, true);
                    pushToast(t('groupEditor.created'), 'success');
                    onClose();
                },
                onError: (error) => pushToast(error.message, 'error'),
            },
        );
    };

    const handleDelete = async () => {
        if (!group) {
            return;
        }
        const confirmed = await confirm({
            title: t('groupEditor.deleteTitle'),
            description: t('groupEditor.deleteBody'),
            confirmLabel: t('groupEditor.deleteConfirmLabel'),
            tone: 'danger',
        });
        if (!confirmed) {
            return;
        }
        deleteMutation.mutate(group.id, {
            onSuccess: () => {
                pushToast(t('groupEditor.deleted'), 'success');
                onDeleted?.(group.id);
                onClose();
            },
            onError: (error) => pushToast(error.message, 'error'),
        });
    };

    return (
        <Modal
            open={open}
            onClose={onClose}
            title={t(group ? 'groupEditor.titleEdit' : 'groupEditor.titleNew')}
            widthClassName="max-w-3xl"
        >
            <div className="space-y-5 p-5">
                <div>
                    <label className="label-text" htmlFor="group-name">
                        {t('groupEditor.name')}
                    </label>
                    <input
                        id="group-name"
                        className="input-shell"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder={
                            members.length > 0
                                ? t('groupEditor.namePlaceholderWith', {
                                      names: members.map((item) => item.name).join(', '),
                                  })
                                : t('groupEditor.namePlaceholderEmpty')
                        }
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">{t('groupEditor.nameHint')}</p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <div className="min-w-0">
                        <span className="label-text">{t('groupEditor.members', { count: members.length })}</span>
                        <div className="max-h-64 overflow-y-auto rounded-xl border border-line bg-ink-soft/60">
                            {members.length === 0 ? (
                                <p className="px-3 py-6 text-center text-xs leading-relaxed text-muted">
                                    {t('groupEditor.noMembers')}
                                </p>
                            ) : (
                                <ul className="divide-y divide-line-soft">
                                    {members.map((member, index) => (
                                        <li key={member.fileName} className="flex items-center gap-2 px-2.5 py-2">
                                            <CharacterAvatar name={member.name} src={member.avatarUrl} size={30} />
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm text-parchment">{member.name}</p>
                                                {member.available ? (
                                                    <label className="flex items-center gap-1.5 text-footnote text-muted">
                                                        <input
                                                            type="checkbox"
                                                            className="size-3 accent-amber"
                                                            aria-label={t('groupEditor.mute', {
                                                                name: member.name,
                                                            })}
                                                            checked={disabledMembers.includes(member.fileName)}
                                                            onChange={() => toggleDisabled(member.fileName)}
                                                        />
                                                        {t('groupEditor.muted')}
                                                    </label>
                                                ) : (
                                                    <p className="text-footnote text-danger">
                                                        {t('groupEditor.cardMissing')}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex flex-col">
                                                <button
                                                    type="button"
                                                    className="icon-btn size-6"
                                                    onClick={() => move(index, -1)}
                                                    disabled={index === 0}
                                                    aria-label={t('groupEditor.moveUp', {
                                                        name: member.name,
                                                    })}
                                                >
                                                    <ArrowUp size={12} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-btn size-6"
                                                    onClick={() => move(index, 1)}
                                                    disabled={index === members.length - 1}
                                                    aria-label={t('groupEditor.moveDown', {
                                                        name: member.name,
                                                    })}
                                                >
                                                    <ArrowDown size={12} />
                                                </button>
                                            </div>
                                            <button
                                                type="button"
                                                className="icon-btn size-7 hover:text-danger"
                                                onClick={() => removeMember(member.fileName)}
                                                aria-label={t('groupEditor.remove', {
                                                    name: member.name,
                                                })}
                                            >
                                                <X size={14} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <p className="mt-1 text-footnote leading-relaxed text-muted">{t('groupEditor.orderHint')}</p>
                    </div>

                    <div className="min-w-0">
                        <span className="label-text">{t('groupEditor.addCharacter')}</span>
                        <div className="relative">
                            <Search
                                size={14}
                                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                            />
                            <input
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder={t('groupEditor.searchPlaceholder')}
                                className="input-shell py-2 pl-9 text-sm"
                                aria-label={t('groupEditor.searchLabel')}
                            />
                        </div>
                        <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-line bg-ink-soft/60">
                            {candidates.length === 0 ? (
                                <p className="px-3 py-6 text-center text-xs leading-relaxed text-muted">
                                    {t(characters.length === 0 ? 'groupEditor.libraryEmpty' : 'groupEditor.allAdded')}
                                </p>
                            ) : (
                                <ul className="divide-y divide-line-soft">
                                    {candidates.map((character) => (
                                        <li key={character.id}>
                                            <button
                                                type="button"
                                                className="flex w-full items-center gap-2 px-2.5 py-2 text-left transition hover:bg-surface/70"
                                                onClick={() => addMember(character)}
                                            >
                                                <CharacterAvatar
                                                    name={character.name}
                                                    src={character.avatarUrl}
                                                    size={28}
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm text-parchment">
                                                        {character.name}
                                                    </span>
                                                    <span className="block truncate text-footnote text-muted">
                                                        {character.tags.slice(0, 3).join(' · ') ||
                                                            character.creator ||
                                                            t('groupEditor.noTags')}
                                                    </span>
                                                </span>
                                                <Plus size={15} className="shrink-0 text-amber/80" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <Select<string>
                            id="group-activation"
                            label={t('groupEditor.replyOrder')}
                            value={String(activationStrategy)}
                            onChange={(value) => setActivationStrategy(Number(value))}
                            options={ACTIVATION_OPTIONS.map((option) => ({
                                value: String(option.value),
                                label: t(option.label),
                            }))}
                        />
                    </div>
                    <div className="flex flex-col justify-end">
                        <label className="flex items-center gap-2 text-xs text-parchment-dim">
                            <input
                                type="checkbox"
                                className="size-4 accent-amber"
                                checked={allowSelfResponses}
                                onChange={(event) => setAllowSelfResponses(event.target.checked)}
                            />
                            {t('groupEditor.allowSelf')}
                        </label>
                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            {t('groupEditor.allowSelfHint')}
                        </p>
                    </div>
                </div>

                <div>
                    <Select<string>
                        id="group-generation-mode"
                        label={t('groupEditor.cardHandling')}
                        value={String(generationMode)}
                        onChange={(value) => setGenerationMode(Number(value))}
                        options={GENERATION_MODE_OPTIONS.map((option) => ({
                            value: String(option.value),
                            label: t(option.label),
                            description: t(option.hint),
                        }))}
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {(() => {
                            const current = GENERATION_MODE_OPTIONS.find((option) => option.value === generationMode);
                            return current ? t(current.hint) : null;
                        })()}
                    </p>
                </div>

                {generationMode !== 0 ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="label-text" htmlFor="group-join-prefix">
                                {t('groupEditor.joinPrefix')}
                            </label>
                            <input
                                id="group-join-prefix"
                                className="input-shell"
                                value={joinPrefix}
                                onChange={(event) => setJoinPrefix(event.target.value)}
                                placeholder="—"
                            />
                            <p className="field-hint">
                                <RichMessage
                                    message={t('groupEditor.joinPrefixHint')}
                                    slots={{
                                        char: <code>{'{{char}}'}</code>,
                                        field: <code>{'<FIELDNAME>'}</code>,
                                    }}
                                />
                            </p>
                        </div>
                        <div>
                            <label className="label-text" htmlFor="group-join-suffix">
                                {t('groupEditor.joinSuffix')}
                            </label>
                            <input
                                id="group-join-suffix"
                                className="input-shell"
                                value={joinSuffix}
                                onChange={(event) => setJoinSuffix(event.target.value)}
                                placeholder="—"
                            />
                            <p className="field-hint">{t('groupEditor.joinSuffixHint')}</p>
                        </div>
                    </div>
                ) : (
                    <p className="text-footnote leading-relaxed text-muted">{t('groupEditor.swapExplain')}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-4">
                    {group ? (
                        <button
                            type="button"
                            className="btn-ghost text-danger hover:border-danger/50"
                            onClick={() => void handleDelete()}
                            disabled={deleteMutation.isPending || saving}
                        >
                            {deleteMutation.isPending ? <Spinner size={14} /> : <Trash2 size={14} />}
                            {t('groupEditor.deleteGroup')}
                        </button>
                    ) : (
                        <span />
                    )}
                    <div className="ml-auto flex items-center gap-2">
                        <button type="button" className="btn-ghost" onClick={onClose}>
                            {t('common.cancel')}
                        </button>
                        <button type="button" className="btn-primary" onClick={handleSave} disabled={!canSave}>
                            {saving ? <Spinner size={15} /> : null}
                            {t(group ? 'groupEditor.saveChanges' : 'groupEditor.createGroup')}
                        </button>
                    </div>
                </div>
            </div>
        </Modal>
    );
}
