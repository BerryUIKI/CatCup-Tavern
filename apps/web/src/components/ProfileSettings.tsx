import type { ProfileSummary } from '@catcup/shared';
import { Archive, ArchiveRestore, Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
    useActivateProfile,
    useArchiveProfile,
    useCreateProfile,
    useDeleteProfile,
    useProfiles,
    useRenameProfile,
    useRestoreProfile,
} from '../hooks/data';
import type { Translator } from '../i18n/I18nProvider';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { cn } from '../lib/cn';
import { useAppStore } from '../store/app';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
import { Spinner } from './Spinner';

function formatSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function countsLine(profile: ProfileSummary, t: Translator['t'], tp: Translator['tp']): string {
    return t('profile.counts', {
        characters: tp('profileCharacters', profile.counts.characters),
        chats: tp('profileChats', profile.counts.chats),
        books: tp('profileBooks', profile.counts.books),
        presets: tp('profilePresets', profile.counts.presets),
    });
}

/**
 * Settings → Profiles.
 *
 * Unlike the Providers panel this one applies immediately — every action is a
 * request of its own — so it has no dirty state and no save bar, which is what
 * DESIGN.md asks for an immediate-apply panel.
 */
export function ProfileSettings() {
    const profilesQuery = useProfiles();
    const createProfile = useCreateProfile();
    const renameProfile = useRenameProfile();
    const activateProfile = useActivateProfile();
    const archiveProfile = useArchiveProfile();
    const restoreProfile = useRestoreProfile();
    const deleteProfile = useDeleteProfile();
    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();
    const resetSelection = useAppStore((state) => state.resetSelection);

    const [creating, setCreating] = useState(false);
    const [newName, setNewName] = useState('');
    const [copyFrom, setCopyFrom] = useState(true);
    const [renaming, setRenaming] = useState<ProfileSummary | null>(null);
    const [renameValue, setRenameValue] = useState('');
    const [confirming, setConfirming] = useState<
        { kind: 'archive'; profile: ProfileSummary } | { kind: 'delete'; profile: ProfileSummary } | null
    >(null);

    const data = profilesQuery.data;
    if (!data) {
        return (
            <div className="flex h-full items-center justify-center p-12">
                <Spinner size={20} className="text-muted" />
            </div>
        );
    }

    const active = data.profiles.find((profile) => profile.id === data.activeProfileId);
    const error = (caught: unknown) =>
        pushToast(caught instanceof Error ? caught.message : t('profileSettings.actionFailed'), 'error');

    const handleCreate = () => {
        const name = newName.trim();
        if (!name) {
            return;
        }
        createProfile.mutate(
            {
                name,
                ...(copyFrom && active ? { copyFromId: active.id } : {}),
            },
            {
                onSuccess: (profile) => {
                    setCreating(false);
                    setNewName('');
                    pushToast(t('profileSettings.created', { name: profile.name }), 'success');
                },
                onError: error,
            },
        );
    };

    const handleRename = () => {
        if (!renaming || !renameValue.trim()) {
            return;
        }
        renameProfile.mutate(
            { id: renaming.id, patch: { name: renameValue.trim() } },
            {
                onSuccess: () => {
                    setRenaming(null);
                    pushToast(t('profileSettings.renamed'), 'success');
                },
                onError: error,
            },
        );
    };

    const handleActivate = (profile: ProfileSummary) => {
        activateProfile.mutate(profile.id, {
            onSuccess: () => {
                resetSelection();
                pushToast(t('profileSettings.switched', { name: profile.name }), 'success');
            },
            onError: error,
        });
    };

    const renderRow = (profile: ProfileSummary) => (
        <li
            key={profile.id}
            className={cn(
                'flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5',
                profile.active ? 'border-amber/35 bg-amber/5' : 'border-line-soft bg-ink-soft/50',
            )}
        >
            <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate text-sm text-parchment">
                    {profile.name}
                    {profile.active ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-caption text-amber">
                            <Check size={10} />
                            {t('profileSettings.activeBadge')}
                        </span>
                    ) : null}
                    {profile.archived ? (
                        <span className="rounded-full border border-line/70 px-2 py-0.5 text-caption text-muted">
                            {t('profileSettings.archived')}
                        </span>
                    ) : null}
                </p>
                <p className="mt-0.5 truncate text-footnote text-muted">
                    {profile.archived ? t('profileSettings.archived') : countsLine(profile, t, tp)} ·{' '}
                    {formatSize(profile.sizeBytes)}
                </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
                {profile.archived ? (
                    <>
                        <button
                            type="button"
                            className="btn-ghost px-2 py-1 text-xs"
                            onClick={() =>
                                restoreProfile.mutate(profile.id, {
                                    onSuccess: () =>
                                        pushToast(t('profileSettings.restored', { name: profile.name }), 'success'),
                                    onError: error,
                                })
                            }
                        >
                            <ArchiveRestore size={13} />
                            {t('profileSettings.restore')}
                        </button>
                        <button
                            type="button"
                            className="btn-ghost px-2 py-1 text-xs text-danger hover:border-danger/50"
                            onClick={() => setConfirming({ kind: 'delete', profile })}
                        >
                            <Trash2 size={13} />
                            {t('profileSettings.delete')}
                        </button>
                    </>
                ) : (
                    <>
                        {!profile.active ? (
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => handleActivate(profile)}
                                disabled={activateProfile.isPending}
                            >
                                {activateProfile.isPending && activateProfile.variables === profile.id ? (
                                    <Spinner size={13} />
                                ) : null}
                                {t('profileSettings.makeActive')}
                            </button>
                        ) : null}
                        <button
                            type="button"
                            className="icon-btn size-8"
                            onClick={() => {
                                setRenaming(profile);
                                setRenameValue(profile.name);
                            }}
                            title={t('profileSettings.rename')}
                            aria-label={t('profileSettings.renameProfile', { name: profile.name })}
                        >
                            <Pencil size={13} />
                        </button>
                        <button
                            type="button"
                            className="icon-btn size-8"
                            onClick={() => setConfirming({ kind: 'archive', profile })}
                            disabled={profile.active}
                            title={t(
                                profile.active ? 'profileSettings.cannotArchiveActive' : 'profileSettings.archive',
                            )}
                            aria-label={t('profileSettings.archiveProfile', { name: profile.name })}
                        >
                            <Archive size={13} />
                        </button>
                    </>
                )}
            </div>
        </li>
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line-soft px-4 py-3 md:px-5">
                <div className="min-w-0">
                    <h4 className="text-sm font-medium text-parchment">{t('profile.profiles')}</h4>
                    <p className="truncate text-footnote text-muted">{t('profileSettings.intro')}</p>
                </div>
                <button
                    type="button"
                    className="btn-primary shrink-0 px-3 py-1.5 text-xs"
                    onClick={() => setCreating(true)}
                >
                    <Plus size={14} />
                    {t('profileSettings.newProfile')}
                </button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 md:px-5">
                <ul className="space-y-2">{data.profiles.map(renderRow)}</ul>

                {data.archived.length > 0 ? (
                    <section>
                        <h5 className="label-text">{t('profileSettings.archivedHeading')}</h5>
                        <ul className="space-y-2">{data.archived.map(renderRow)}</ul>
                    </section>
                ) : null}
            </div>

            <Modal
                open={creating}
                onClose={() => setCreating(false)}
                title={t('profileSettings.newProfile')}
                widthClassName="max-w-lg"
            >
                <div className="space-y-4 p-5">
                    <div>
                        <label className="label-text" htmlFor="new-profile-name">
                            {t('profileSettings.name')}
                        </label>
                        <input
                            id="new-profile-name"
                            className="input-shell"
                            value={newName}
                            onChange={(event) => setNewName(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    handleCreate();
                                }
                            }}
                            placeholder={t('profileSettings.namePlaceholder')}
                        />
                    </div>
                    <label className="flex items-start gap-2 text-xs text-parchment-dim">
                        <input
                            type="checkbox"
                            className="mt-0.5 size-3.5 accent-amber"
                            checked={copyFrom}
                            onChange={(event) => setCopyFrom(event.target.checked)}
                        />
                        <span>
                            <RichMessage
                                message={t('profileSettings.copyFrom')}
                                slots={{
                                    name: <strong>{active?.name ?? t('profileSettings.theActiveProfile')}</strong>,
                                }}
                            />
                            <span className="mt-0.5 block text-footnote text-muted">
                                {t('profileSettings.copyFromHint')}
                            </span>
                        </span>
                    </label>
                    <div className="flex justify-end gap-2">
                        <button type="button" className="btn-ghost" onClick={() => setCreating(false)}>
                            {t('common.cancel')}
                        </button>
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={handleCreate}
                            disabled={!newName.trim() || createProfile.isPending}
                        >
                            {createProfile.isPending ? <Spinner size={14} /> : <Copy size={14} />}
                            {t('profileSettings.create')}
                        </button>
                    </div>
                </div>
            </Modal>

            <Modal
                open={renaming !== null}
                onClose={() => setRenaming(null)}
                title={t('profileSettings.renameTitle')}
                widthClassName="max-w-lg"
            >
                <div className="space-y-4 p-5">
                    <div>
                        <label className="label-text" htmlFor="rename-profile-name">
                            {t('profileSettings.name')}
                        </label>
                        <input
                            id="rename-profile-name"
                            className="input-shell"
                            value={renameValue}
                            onChange={(event) => setRenameValue(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    handleRename();
                                }
                            }}
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button type="button" className="btn-ghost" onClick={() => setRenaming(null)}>
                            {t('common.cancel')}
                        </button>
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={handleRename}
                            disabled={!renameValue.trim() || renameProfile.isPending}
                        >
                            {renameProfile.isPending ? <Spinner size={14} /> : null}
                            {t('profileSettings.rename')}
                        </button>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                open={confirming !== null}
                tone={confirming?.kind === 'delete' ? 'danger' : 'default'}
                title={
                    confirming?.kind === 'delete'
                        ? t('profileSettings.deleteTitle', { name: confirming.profile.name })
                        : t('profileSettings.archiveTitle', {
                              name: confirming?.profile.name ?? t('profileSettings.thisProfile'),
                          })
                }
                description={
                    confirming?.kind === 'delete'
                        ? t('profileSettings.deleteBody')
                        : confirming
                          ? t('profileSettings.archiveBody', {
                                summary: countsLine(confirming.profile, t, tp),
                            })
                          : ''
                }
                confirmLabel={t(
                    confirming?.kind === 'delete' ? 'profileSettings.deleteForever' : 'profileSettings.archive',
                )}
                onCancel={() => setConfirming(null)}
                onConfirm={() => {
                    const target = confirming;
                    setConfirming(null);
                    if (!target) {
                        return;
                    }
                    if (target.kind === 'archive') {
                        archiveProfile.mutate(target.profile.id, {
                            onSuccess: () =>
                                pushToast(t('profileSettings.archivedToast', { name: target.profile.name }), 'success'),
                            onError: error,
                        });
                    } else {
                        deleteProfile.mutate(target.profile.id, {
                            onSuccess: () =>
                                pushToast(t('profileSettings.deletedToast', { name: target.profile.name }), 'success'),
                            onError: error,
                        });
                    }
                }}
                busy={archiveProfile.isPending || deleteProfile.isPending}
            />
        </div>
    );
}
