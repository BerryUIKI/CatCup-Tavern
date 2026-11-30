"""ProfileSettings: the profiles panel, its two dialogs and its confirmations."""

PATH = 'apps/web/src/components/ProfileSettings.tsx'

pairs = [
    (
        """import { cn } from '../lib/cn';
import { useAppStore } from '../store/app';""",
        """import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { cn } from '../lib/cn';
import { useAppStore } from '../store/app';""",
    ),
    (
        """function countsLine(profile: ProfileSummary): string {
    const parts = [
        `${profile.counts.characters} ${profile.counts.characters === 1 ? 'character' : 'characters'}`,
        `${profile.counts.chats} ${profile.counts.chats === 1 ? 'chat' : 'chats'}`,
        `${profile.counts.books} ${profile.counts.books === 1 ? 'book' : 'books'}`,
        `${profile.counts.presets} ${profile.counts.presets === 1 ? 'preset' : 'presets'}`,
    ];
    return parts.join(' · ');
}""",
        """function countsLine(profile: ProfileSummary, t: Translations['t'], tp: Translations['tp']): string {
    return t('profile.counts', {
        characters: tp('profileCharacters', profile.counts.characters),
        chats: tp('profileChats', profile.counts.chats),
        books: tp('profileBooks', profile.counts.books),
        presets: tp('profilePresets', profile.counts.presets),
    });
}""",
    ),
    (
        """    const pushToast = useAppStore((state) => state.pushToast);""",
        """    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();""",
    ),
    (
        """    const error = (caught: unknown) =>
        pushToast(caught instanceof Error ? caught.message : 'The profile action failed.', 'error');""",
        """    const error = (caught: unknown) =>
        pushToast(caught instanceof Error ? caught.message : t('profileSettings.actionFailed'), 'error');""",
    ),
    (
        """                    pushToast(`Created ${profile.name}.`, 'success');""",
        """                    pushToast(t('profileSettings.created', { name: profile.name }), 'success');""",
    ),
    (
        """                    pushToast('Profile renamed.', 'success');""",
        """                    pushToast(t('profileSettings.renamed'), 'success');""",
    ),
    (
        """                pushToast(`Switched to ${profile.name}.`, 'success');""",
        """                pushToast(t('profileSettings.switched', { name: profile.name }), 'success');""",
    ),
    (
        """                            <Check size={10} />
                            Active
                        </span>""",
        """                            <Check size={10} />
                            {t('profile.active')}
                        </span>""",
    ),
    (
        """                        <span className="rounded-full border border-line/70 px-2 py-0.5 text-caption text-muted">
                            Archived
                        </span>""",
        """                        <span className="rounded-full border border-line/70 px-2 py-0.5 text-caption text-muted">
                            {t('profileSettings.archived')}
                        </span>""",
    ),
    (
        """                    {profile.archived ? 'Archived' : countsLine(profile)} · {formatSize(profile.sizeBytes)}""",
        """                    {profile.archived ? t('profileSettings.archived') : countsLine(profile, t, tp)} ·{' '}
                    {formatSize(profile.sizeBytes)}""",
    ),
    (
        """                                    onSuccess: () => pushToast(`Restored ${profile.name}.`, 'success'),""",
        """                                    onSuccess: () =>
                                        pushToast(t('profileSettings.restored', { name: profile.name }), 'success'),""",
    ),
    (
        """                            <ArchiveRestore size={13} />
                            Restore""",
        """                            <ArchiveRestore size={13} />
                            {t('profileSettings.restore')}""",
    ),
    (
        """                            <Trash2 size={13} />
                            Delete""",
        """                            <Trash2 size={13} />
                            {t('profileSettings.delete')}""",
    ),
    (
        """                                Make active""",
        """                                {t('profileSettings.makeActive')}""",
    ),
    (
        """                            title="Rename"
                            aria-label={`Rename ${profile.name}`}""",
        """                            title={t('profileSettings.rename')}
                            aria-label={t('profileSettings.renameProfile', { name: profile.name })}""",
    ),
    (
        """                            title={profile.active ? 'The active profile cannot be archived' : 'Archive'}
                            aria-label={`Archive ${profile.name}`}""",
        """                            title={t(
                                profile.active
                                    ? 'profileSettings.cannotArchiveActive'
                                    : 'profileSettings.archive',
                            )}
                            aria-label={t('profileSettings.archiveProfile', { name: profile.name })}""",
    ),
    (
        """                    <h4 className="text-sm font-medium text-parchment">Profiles</h4>
                    <p className="truncate text-footnote text-muted">
                        A profile is its own cast, lorebooks, presets and settings. The provider list is shared.
                    </p>""",
        """                    <h4 className="text-sm font-medium text-parchment">{t('profile.profiles')}</h4>
                    <p className="truncate text-footnote text-muted">{t('profileSettings.intro')}</p>""",
    ),
    (
        """                    <Plus size={14} />
                    New profile""",
        """                    <Plus size={14} />
                    {t('profileSettings.newProfile')}""",
    ),
    (
        """                        <h5 className="label-text">Archived</h5>""",
        """                        <h5 className="label-text">{t('profileSettings.archivedHeading')}</h5>""",
    ),
    (
        """            <Modal open={creating} onClose={() => setCreating(false)} title="New profile" widthClassName="max-w-lg">""",
        """            <Modal
                open={creating}
                onClose={() => setCreating(false)}
                title={t('profileSettings.newProfile')}
                widthClassName="max-w-lg"
            >""",
    ),
    (
        """                        <label className="label-text" htmlFor="new-profile-name">
                            Name
                        </label>""",
        """                        <label className="label-text" htmlFor="new-profile-name">
                            {t('profileSettings.name')}
                        </label>""",
    ),
    (
        """                            placeholder="e.g. Novel\"""",
        """                            placeholder={t('profileSettings.namePlaceholder')}""",
    ),
    (
        """                        <span>
                            Copy configuration from <strong>{active?.name ?? 'the active profile'}</strong>
                            <span className="mt-0.5 block text-footnote text-muted">
                                Settings, regex and personas only — the cast, chats, lorebooks and presets start empty.
                            </span>
                        </span>""",
        """                        <span>
                            <RichMessage
                                message={t('profileSettings.copyFrom')}
                                slots={{
                                    name: <strong>{active?.name ?? t('profileSettings.theActiveProfile')}</strong>,
                                }}
                            />
                            <span className="mt-0.5 block text-footnote text-muted">
                                {t('profileSettings.copyFromHint')}
                            </span>
                        </span>""",
    ),
    (
        """                        <button type="button" className="btn-ghost" onClick={() => setCreating(false)}>
                            Cancel
                        </button>""",
        """                        <button type="button" className="btn-ghost" onClick={() => setCreating(false)}>
                            {t('common.cancel')}
                        </button>""",
    ),
    (
        """                            {createProfile.isPending ? <Spinner size={14} /> : <Copy size={14} />}
                            Create""",
        """                            {createProfile.isPending ? <Spinner size={14} /> : <Copy size={14} />}
                            {t('profileSettings.create')}""",
    ),
    (
        """                title="Rename profile\"""",
        """                title={t('profileSettings.renameTitle')}""",
    ),
    (
        """                        <label className="label-text" htmlFor="rename-profile-name">
                            Name
                        </label>""",
        """                        <label className="label-text" htmlFor="rename-profile-name">
                            {t('profileSettings.name')}
                        </label>""",
    ),
    (
        """                        <button type="button" className="btn-ghost" onClick={() => setRenaming(null)}>
                            Cancel
                        </button>""",
        """                        <button type="button" className="btn-ghost" onClick={() => setRenaming(null)}>
                            {t('common.cancel')}
                        </button>""",
    ),
    (
        """                            {renameProfile.isPending ? <Spinner size={14} /> : null}
                            Rename""",
        """                            {renameProfile.isPending ? <Spinner size={14} /> : null}
                            {t('profileSettings.rename')}""",
    ),
    (
        """                title={
                    confirming?.kind === 'delete'
                        ? `Delete ${confirming.profile.name} permanently?`
                        : `Archive ${confirming?.profile.name ?? 'this profile'}?`
                }
                description={
                    confirming?.kind === 'delete'
                        ? 'The folder and everything in it is removed from disk. This cannot be undone.'
                        : confirming
                          ? `Its ${countsLine(confirming.profile)} move to the archive. Nothing is deleted, and Restore brings them back.`
                          : ''
                }
                confirmLabel={confirming?.kind === 'delete' ? 'Delete permanently' : 'Archive'}""",
        """                title={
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
                )}""",
    ),
    (
        """                            onSuccess: () => pushToast(`Archived ${target.profile.name}.`, 'success'),""",
        """                            onSuccess: () =>
                                pushToast(t('profileSettings.archivedToast', { name: target.profile.name }), 'success'),""",
    ),
    (
        """                            onSuccess: () => pushToast(`Deleted ${target.profile.name}.`, 'success'),""",
        """                            onSuccess: () =>
                                pushToast(t('profileSettings.deletedToast', { name: target.profile.name }), 'success'),""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:70])
    source = source.replace(old, new, 1)
source = source.replace(
    "import type { ProfileSummary } from '@catcup/shared';",
    "import type { ProfileSummary } from '@catcup/shared';\nimport type { Translator } from '../i18n/I18nProvider';",
    1,
)
source = source.replace("function countsLine(profile: ProfileSummary, t: Translations['t'], tp: Translations['tp']): string {",
                        "function countsLine(profile: ProfileSummary, t: Translator['t'], tp: Translator['tp']): string {", 1)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
