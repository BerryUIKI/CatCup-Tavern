"""PersonaSettings: the persona list and its editor."""

PATH = 'apps/web/src/components/PersonaSettings.tsx'

pairs = [
    (
        """import { useCreatePersona, useDeletePersona, useSettings, useUpdatePersona, useUpdateSettings } from '../hooks/data';
import { cn } from '../lib/cn';""",
        """import { useCreatePersona, useDeletePersona, useSettings, useUpdatePersona, useUpdateSettings } from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { cn } from '../lib/cn';
import { useErrorToast } from '../lib/toast';""",
    ),
    (
        """export function PersonaSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const settingsQuery = useSettings();""",
        """export function PersonaSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settingsQuery = useSettings();""",
    ),
    (
        """        pushToast(error instanceof Error ? error.message : 'Could not save the persona.', 'error');""",
        """        pushErrorToast('personaSettings.saveFailed', error);""",
    ),
    (
        """            pushToast('A persona needs a name.', 'error');""",
        """            pushToast(t('personaSettings.nameRequired'), 'error');""",
    ),
    (
        """            pushToast('Persona saved.', 'success');""",
        """            pushToast(t('personaSettings.saved'), 'success');""",
    ),
    (
        """            <p className="text-sm leading-relaxed text-muted">
                Your persona is how the model refers to you. The default applies to new chats; any chat can pin a
                different one from its header.
            </p>""",
        """            <p className="text-sm leading-relaxed text-muted">{t('personaSettings.intro')}</p>""",
    ),
    (
        """                    <Plus size={15} />
                    New persona""",
        """                    <Plus size={15} />
                    {t('personaSettings.newPersona')}""",
    ),
    (
        """                <p className="text-sm text-muted">
                    No personas yet. Create one to give yourself a name and a description.
                </p>""",
        """                <p className="text-sm text-muted">{t('personaSettings.noPersonas')}</p>""",
    ),
    (
        """                                            <span className="rounded bg-amber/15 px-1.5 py-0.5 text-caption uppercase tracking-wide text-amber">
                                                Default
                                            </span>""",
        """                                            <span className="rounded bg-amber/15 px-1.5 py-0.5 text-caption uppercase tracking-wide text-amber">
                                                {t('personaSettings.defaultBadge')}
                                            </span>""",
    ),
    (
        """                                        {persona.description || 'No description'}""",
        """                                        {persona.description || t('personaSettings.noDescription')}""",
    ),
    (
        """                                        title="Use as default"
                                        aria-label={`Make ${persona.name} the default`}""",
        """                                        title={t('personaSettings.useAsDefault')}
                                        aria-label={t('personaSettings.makeDefault', { name: persona.name })}""",
    ),
    (
        """                                    aria-label={`Edit ${persona.name}`}""",
        """                                    aria-label={t('personaSettings.edit', { name: persona.name })}""",
    ),
    (
        """                                    aria-label={
                                        persona.scope === 'shared'
                                            ? `Take ${persona.name} into this profile`
                                            : `Make ${persona.name} reusable in every profile`
                                    }
                                    title={
                                        persona.scope === 'shared'
                                            ? 'Take into this profile'
                                            : 'Reusable in every profile'
                                    }""",
        """                                    aria-label={t(
                                        persona.scope === 'shared'
                                            ? 'personaSettings.takeIntoProfile'
                                            : 'personaSettings.makeReusable',
                                        { name: persona.name },
                                    )}
                                    title={t(
                                        persona.scope === 'shared'
                                            ? 'shared.takeIntoThisProfile'
                                            : 'shared.reusableInEveryProfile',
                                    )}""",
    ),
    (
        """                                    aria-label={`Delete ${persona.name}`}""",
        """                                    aria-label={t('personaSettings.delete', { name: persona.name })}""",
    ),
    (
        """                            {creating ? 'New persona' : 'Edit persona'}""",
        """                            {t(creating ? 'personaSettings.newPersona' : 'personaSettings.editPersona')}""",
    ),
    (
        """                        <button type="button" className="icon-btn size-7" onClick={cancel} aria-label="Close editor">""",
        """                        <button
                            type="button"
                            className="icon-btn size-7"
                            onClick={cancel}
                            aria-label={t('personaSettings.closeEditor')}
                        >""",
    ),
    (
        """                        <span className="label-text">Name</span>""",
        """                        <span className="label-text">{t('personaSettings.name')}</span>""",
    ),
    (
        """                            placeholder="What the model calls you\"""",
        """                            placeholder={t('personaSettings.namePlaceholder')}""",
    ),
    (
        """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            This is who the model thinks is talking to it, and the word it sees for {'{{user}}'}. Your
                            own name works better than a pronoun.
                        </p>""",
        """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            <RichMessage
                                message={t('personaSettings.nameHint')}
                                slots={{ user: <code>{'{{user}}'}</code> }}
                            />
                        </p>""",
    ),
    (
        """                        <span className="label-text">Description</span>""",
        """                        <span className="label-text">{t('personaSettings.description')}</span>""",
    ),
    (
        """                            placeholder="Optional description of your persona…\"""",
        """                            placeholder={t('personaSettings.descriptionPlaceholder')}""",
    ),
    (
        """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            Available to prompts as {'{{persona}}'}. Keep it short: it is sent with every turn.
                        </p>""",
        """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            <RichMessage
                                message={t('personaSettings.descriptionHint')}
                                slots={{ persona: <code>{'{{persona}}'}</code> }}
                            />
                        </p>""",
    ),
    (
        """                            Voice — how you behave, not just who you are""",
        """                            {t('personaSettings.voice')}""",
    ),
    (
        """                                <span className="label-text">Personality</span>""",
        """                                <span className="label-text">{t('personaSettings.personality')}</span>""",
    ),
    (
        """                                    placeholder="Dry, watchful, kind underneath…\"""",
        """                                    placeholder={t('personaSettings.personalityPlaceholder')}""",
    ),
    (
        """                                <span className="label-text">Scenario</span>""",
        """                                <span className="label-text">{t('personaSettings.scenario')}</span>""",
    ),
    (
        """                                    placeholder="Where the scene starts…\"""",
        """                                    placeholder={t('personaSettings.scenarioPlaceholder')}""",
    ),
    (
        """                                <span className="label-text">Example messages</span>""",
        """                                <span className="label-text">{t('personaSettings.exampleMessages')}</span>""",
    ),
    (
        """                                <p className="mt-1 text-footnote leading-relaxed text-muted">
                                    Your own lines, written as <code>{'{{user}}'}</code>. The character answers as{' '}
                                    <code>{'{{char}}'}</code>, so the model learns your voice without taking your seat.
                                </p>""",
        """                                <p className="mt-1 text-footnote leading-relaxed text-muted">
                                    <RichMessage
                                        message={t('personaSettings.exampleHint')}
                                        slots={{
                                            user: <code>{'{{user}}'}</code>,
                                            char: <code>{'{{char}}'}</code>,
                                        }}
                                    />
                                </p>""",
    ),
    (
        """                        <p className="mr-auto text-footnote text-muted">{draftDirty ? 'Unsaved changes.' : 'Saved.'}</p>""",
        """                        <p className="mr-auto text-footnote text-muted">
                            {t(draftDirty ? 'shared.unsaved' : 'shared.saved')}
                        </p>""",
    ),
    (
        """                            {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                            Save persona""",
        """                            {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                            {t('personaSettings.savePersona')}""",
    ),
    (
        """                        <button type="button" className="btn-ghost" onClick={cancel}>
                            Cancel
                        </button>""",
        """                        <button type="button" className="btn-ghost" onClick={cancel}>
                            {t('common.cancel')}
                        </button>""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:70])
    source = source.replace(old, new, 1)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
