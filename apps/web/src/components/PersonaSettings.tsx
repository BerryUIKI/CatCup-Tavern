import { DEFAULT_PERSONA, type Persona, type PersonaView } from '@catcup/shared';
import { Check, Globe, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useState } from 'react';

import { useCreatePersona, useDeletePersona, useSettings, useUpdatePersona, useUpdateSettings } from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { cn } from '../lib/cn';
import { type RegisterSettingsDraft, useSettingsDraftHandle } from '../lib/settingsDraft';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { confirm } from '../store/confirm';
import { SharedBadge } from './SharedBadge';
import { Spinner } from './Spinner';

/**
 * Manage the personas a user can speak as.
 *
 * One is the account default; a chat can pin a different one from its header.
 * Deleting the persona a chat pointed at is safe: the chat falls back to the
 * first persona rather than failing to open.
 */
export function PersonaSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settingsQuery = useSettings();
    const updateSettings = useUpdateSettings();
    const createPersona = useCreatePersona();
    const updatePersona = useUpdatePersona();
    const deletePersona = useDeletePersona();
    const pushToast = useAppStore((state) => state.pushToast);

    const settings = settingsQuery.data;
    const personas = settings?.personas ?? [];
    const activePersonaId = settings?.activePersonaId ?? personas[0]?.id ?? null;

    const [draft, setDraft] = useState<Persona | null>(null);
    const [creating, setCreating] = useState(false);
    /** What the open editor started from, so the guard can tell if it changed. */
    const [draftBaseline, setDraftBaseline] = useState<Persona | null>(null);

    const beginDraft = (next: Persona | null, isNew: boolean) => {
        setCreating(isNew);
        setDraft(next);
        setDraftBaseline(next ? { ...next } : null);
    };

    const startCreate = () => {
        beginDraft({ id: crypto.randomUUID(), ...DEFAULT_PERSONA }, true);
    };

    const startEdit = (persona: Persona) => {
        beginDraft({ ...persona }, false);
    };

    const cancel = () => {
        beginDraft(null, false);
    };

    const showError = (error: unknown) => {
        pushErrorToast('personaSettings.saveFailed', error);
    };

    const save = async (): Promise<boolean> => {
        if (!draft) {
            return true;
        }
        const name = draft.name.trim();
        if (!name) {
            pushToast(t('personaSettings.nameRequired'), 'error');
            return false;
        }

        // A shared persona is written to `shared/personas.json`, a profile one to
        // this profile's settings. The dedicated endpoints know which, so an edit
        // never lands in the wrong file.
        const existing: PersonaView | undefined = personas.find((persona) => persona.id === draft.id);
        // Only the fields that carry something travel, so an untouched persona
        // is written back exactly as it was.
        const voice = {
            ...(draft.personality?.trim() ? { personality: draft.personality } : {}),
            ...(draft.scenario?.trim() ? { scenario: draft.scenario } : {}),
            ...(draft.mesExample?.trim() ? { mesExample: draft.mesExample } : {}),
        };
        try {
            if (creating) {
                await createPersona.mutateAsync({
                    name,
                    description: draft.description,
                    ...voice,
                    scope: 'profile',
                });
            } else if (existing?.scope === 'shared') {
                await updatePersona.mutateAsync({
                    id: draft.id,
                    patch: { name, description: draft.description, ...voice },
                });
            } else {
                await updateSettings.mutateAsync({
                    personas: personas.map((persona) =>
                        persona.id === draft.id
                            ? { ...persona, name, description: draft.description, ...voice }
                            : persona,
                    ),
                    activePersonaId: activePersonaId ?? draft.id,
                });
            }
            pushToast(t('personaSettings.saved'), 'success');
            cancel();
            return true;
        } catch (error) {
            showError(error);
            return false;
        }
    };

    /**
     * An open editor is an unsaved edit.
     *
     * Creating counts even before anything is typed, because the row is not in
     * the list yet — leaving would lose the fact that one was started. Editing
     * counts only once a field actually differs from what was opened.
     */
    const draftDirty =
        draft !== null &&
        (creating || (draftBaseline !== null && JSON.stringify(draft) !== JSON.stringify(draftBaseline)));

    useSettingsDraftHandle(registerDraft, {
        isDirty: () => draftDirty,
        save,
        discard: cancel,
    });

    const remove = async (persona: PersonaView) => {
        const confirmed = await confirm({
            title: `Delete the persona "${persona.name}"?`,
            description: 'Chats that spoke as this persona fall back to the default one. Their messages are unchanged.',
            confirmLabel: 'Delete persona',
            tone: 'danger',
        });
        if (!confirmed) {
            return;
        }
        try {
            if (persona.scope === 'shared') {
                await deletePersona.mutateAsync(persona.id);
            } else {
                await updateSettings.mutateAsync({ personas: personas.filter((item) => item.id !== persona.id) });
            }
            if (draft?.id === persona.id) {
                cancel();
            }
        } catch (error) {
            showError(error);
        }
    };

    /**
     * Change where a persona lives.
     *
     * A persona is a list entry, not a file, so neither direction overwrites:
     * going shared copies it into `shared/personas.json` and drops the profile
     * copy, and taking one back copies it into this profile.
     */
    const sharePersona = async (persona: PersonaView) => {
        try {
            if (persona.scope === 'shared') {
                await createPersona.mutateAsync({
                    name: persona.name,
                    description: persona.description,
                    scope: 'profile',
                });
                pushToast(t('personaSettings.copied', { name: persona.name }), 'success');
            } else {
                await createPersona.mutateAsync({
                    name: persona.name,
                    description: persona.description,
                    scope: 'shared',
                });
                await updateSettings.mutateAsync({ personas: personas.filter((item) => item.id !== persona.id) });
                pushToast(t('personaSettings.shared', { name: persona.name }), 'success');
            }
            if (draft?.id === persona.id) {
                cancel();
            }
        } catch (error) {
            showError(error);
        }
    };

    const makeDefault = async (persona: PersonaView) => {
        try {
            await updateSettings.mutateAsync({ activePersonaId: persona.id });
        } catch (error) {
            showError(error);
        }
    };

    return (
        <div className="space-y-4 p-5">
            <p className="text-sm leading-relaxed text-muted">{t('personaSettings.intro')}</p>

            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn-ghost" onClick={startCreate}>
                    <Plus size={15} />
                    {t('personaSettings.newPersona')}
                </button>
                {settingsQuery.isLoading ? <Spinner size={15} className="text-muted" /> : null}
            </div>

            {personas.length === 0 ? (
                <p className="text-sm text-muted">{t('personaSettings.noPersonas')}</p>
            ) : (
                <ul className="space-y-1.5">
                    {personas.map((persona) => {
                        const isDefault = persona.id === activePersonaId;
                        return (
                            <li
                                key={persona.id}
                                className={cn(
                                    'flex items-center gap-2 rounded-xl border px-3 py-2',
                                    draft?.id === persona.id
                                        ? 'border-amber/40 bg-surface-2'
                                        : 'border-line bg-surface/50',
                                )}
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="flex items-center gap-1.5 truncate text-sm text-parchment">
                                        {persona.name}
                                        {isDefault ? (
                                            <span className="rounded bg-amber/15 px-1.5 py-0.5 text-caption uppercase tracking-wide text-amber">
                                                {t('personaSettings.defaultBadge')}
                                            </span>
                                        ) : null}
                                        {persona.scope === 'shared' ? <SharedBadge /> : null}
                                    </p>
                                    <p className="truncate text-footnote text-muted">
                                        {persona.description || t('personaSettings.noDescription')}
                                    </p>
                                </div>

                                {isDefault ? (
                                    <Check size={14} className="shrink-0 text-sage" />
                                ) : (
                                    <button
                                        type="button"
                                        className="icon-btn size-7"
                                        onClick={() => void makeDefault(persona)}
                                        disabled={updateSettings.isPending}
                                        title={t('personaSettings.useAsDefault')}
                                        aria-label={t('personaSettings.makeDefault', { name: persona.name })}
                                    >
                                        <Check size={14} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="icon-btn size-7"
                                    onClick={() => startEdit(persona)}
                                    aria-label={t('personaSettings.edit', { name: persona.name })}
                                >
                                    <Pencil size={14} />
                                </button>
                                <button
                                    type="button"
                                    className="icon-btn size-7"
                                    onClick={() => void sharePersona(persona)}
                                    aria-label={t(
                                        persona.scope === 'shared'
                                            ? 'personaSettings.takeIntoProfile'
                                            : 'personaSettings.makeReusable',
                                        { name: persona.name },
                                    )}
                                    title={t(
                                        persona.scope === 'shared'
                                            ? 'shared.takeIntoThisProfile'
                                            : 'shared.reusableInEveryProfile',
                                    )}
                                >
                                    <Globe size={14} />
                                </button>
                                <button
                                    type="button"
                                    className="icon-btn size-7 hover:text-danger"
                                    onClick={() => void remove(persona)}
                                    disabled={updateSettings.isPending}
                                    aria-label={t('personaSettings.delete', { name: persona.name })}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            {draft ? (
                <div className="space-y-3 rounded-xl border border-amber/30 bg-surface-2/60 p-4">
                    <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-parchment">
                            {t(creating ? 'personaSettings.newPersona' : 'personaSettings.editPersona')}
                        </h4>
                        <button
                            type="button"
                            className="icon-btn size-7"
                            onClick={cancel}
                            aria-label={t('personaSettings.closeEditor')}
                        >
                            <X size={14} />
                        </button>
                    </div>

                    <div>
                        <span className="label-text">{t('personaSettings.name')}</span>
                        <input
                            className="input-shell"
                            value={draft.name}
                            placeholder={t('personaSettings.namePlaceholder')}
                            onChange={(event) =>
                                setDraft((current) => (current ? { ...current, name: event.target.value } : current))
                            }
                        />
                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            <RichMessage
                                message={t('personaSettings.nameHint')}
                                slots={{ user: <code>{'{{user}}'}</code> }}
                            />
                        </p>
                    </div>

                    <div>
                        <span className="label-text">{t('personaSettings.description')}</span>
                        <textarea
                            className="input-shell min-h-[120px] resize-y leading-relaxed"
                            value={draft.description}
                            placeholder={t('personaSettings.descriptionPlaceholder')}
                            onChange={(event) =>
                                setDraft((current) =>
                                    current ? { ...current, description: event.target.value } : current,
                                )
                            }
                        />
                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            <RichMessage
                                message={t('personaSettings.descriptionHint')}
                                slots={{ persona: <code>{'{{persona}}'}</code> }}
                            />
                        </p>
                    </div>

                    {/*
                     * The card-derived fields. They sit behind a disclosure
                     * because the common persona is still two inputs, and
                     * someone who never makes one from a card should not have
                     * to scroll past three boxes to find Save.
                     */}
                    <details
                        className="rounded-lg border border-line-soft bg-surface/40 px-3 py-2"
                        open={Boolean(draft.personality || draft.scenario || draft.mesExample)}
                    >
                        <summary className="cursor-pointer text-xs text-parchment-dim">
                            {t('personaSettings.voice')}
                        </summary>
                        <div className="mt-3 space-y-3">
                            <div>
                                <span className="label-text">{t('personaSettings.personality')}</span>
                                <textarea
                                    className="input-shell min-h-[70px] resize-y leading-relaxed"
                                    value={draft.personality ?? ''}
                                    placeholder={t('personaSettings.personalityPlaceholder')}
                                    onChange={(event) =>
                                        setDraft((current) =>
                                            current ? { ...current, personality: event.target.value } : current,
                                        )
                                    }
                                />
                            </div>
                            <div>
                                <span className="label-text">{t('personaSettings.scenario')}</span>
                                <textarea
                                    className="input-shell min-h-[70px] resize-y leading-relaxed"
                                    value={draft.scenario ?? ''}
                                    placeholder={t('personaSettings.scenarioPlaceholder')}
                                    onChange={(event) =>
                                        setDraft((current) =>
                                            current ? { ...current, scenario: event.target.value } : current,
                                        )
                                    }
                                />
                            </div>
                            <div>
                                <span className="label-text">{t('personaSettings.exampleMessages')}</span>
                                <textarea
                                    className="input-shell min-h-[90px] resize-y font-mono text-xs leading-relaxed"
                                    value={draft.mesExample ?? ''}
                                    placeholder={'{{user}}: Is there a room?\n{{char}}: One.'}
                                    onChange={(event) =>
                                        setDraft((current) =>
                                            current ? { ...current, mesExample: event.target.value } : current,
                                        )
                                    }
                                />
                                <p className="mt-1 text-footnote leading-relaxed text-muted">
                                    <RichMessage
                                        message={t('personaSettings.exampleHint')}
                                        slots={{
                                            user: <code>{'{{user}}'}</code>,
                                            char: <code>{'{{char}}'}</code>,
                                        }}
                                    />
                                </p>
                            </div>
                        </div>
                    </details>

                    <div className="flex items-center gap-2">
                        <p className="mr-auto text-footnote text-muted">
                            {t(draftDirty ? 'shared.unsaved' : 'shared.saved')}
                        </p>
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void save()}
                            disabled={updateSettings.isPending || !draftDirty}
                        >
                            {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                            {t('personaSettings.savePersona')}
                        </button>
                        <button type="button" className="btn-ghost" onClick={cancel}>
                            {t('common.cancel')}
                        </button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
