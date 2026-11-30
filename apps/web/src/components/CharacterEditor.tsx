import type { CharacterPatch } from '@catcup/shared';
import { BookOpen, Download, ImagePlus, Package, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
    useCharacter,
    useDeleteCharacter,
    useImportCharacterBook,
    useSettings,
    useUpdateCharacter,
} from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { confirm } from '../store/confirm';
import { CharacterAvatar } from './CharacterAvatar';
import { Modal } from './Modal';
import { PortraitDialog } from './PortraitDialog';
import { Select } from './Select';
import { Spinner } from './Spinner';

interface Draft {
    name: string;
    creator: string;
    character_version: string;
    tags: string;
    creator_notes: string;
    description: string;
    personality: string;
    scenario: string;
    first_mes: string;
    mes_example: string;
    alternate_greetings: string[];
    system_prompt: string;
    post_history_instructions: string;
    /** The model this character asks for; empty means the provider default. */
    model: string;
}

function toDraft(
    card: {
        name: string;
        creator: string;
        character_version: string;
        tags: string[];
        creator_notes: string;
        description: string;
        personality: string;
        scenario: string;
        first_mes: string;
        mes_example: string;
        alternate_greetings: string[];
        system_prompt: string;
        post_history_instructions: string;
    },
    model: string,
): Draft {
    return {
        name: card.name,
        creator: card.creator,
        character_version: card.character_version,
        tags: card.tags.join(', '),
        creator_notes: card.creator_notes,
        description: card.description,
        personality: card.personality,
        scenario: card.scenario,
        first_mes: card.first_mes,
        mes_example: card.mes_example,
        alternate_greetings: [...card.alternate_greetings],
        system_prompt: card.system_prompt,
        post_history_instructions: card.post_history_instructions,
        model,
    };
}

/** Split a comma list, dropping blanks. */
function splitList(value: string): string[] {
    return value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
}

function Field({
    label,
    hint,
    value,
    onChange,
    rows,
    placeholder,
}: {
    label: string;
    hint?: string;
    value: string;
    onChange: (value: string) => void;
    rows?: number;
    placeholder?: string;
}) {
    return (
        <div>
            <span className="label-text">{label}</span>
            {rows ? (
                <textarea
                    className="input-shell resize-y leading-relaxed"
                    rows={rows}
                    value={value}
                    placeholder={placeholder}
                    onChange={(event) => onChange(event.target.value)}
                />
            ) : (
                <input
                    className="input-shell"
                    value={value}
                    placeholder={placeholder}
                    onChange={(event) => onChange(event.target.value)}
                />
            )}
            {hint ? <p className="mt-1 text-footnote leading-relaxed text-muted">{hint}</p> : null}
        </div>
    );
}

/**
 * Edit a character card in place.
 *
 * The file keeps its name — that id is what chats, avatars and world info
 * already reference — so renaming a character changes only the card's `name`.
 */
export function CharacterEditor({ characterId, onClose }: { characterId: string | null; onClose: () => void }) {
    const characterQuery = useCharacter(characterId);
    const updateCharacter = useUpdateCharacter();
    const deleteCharacterMutation = useDeleteCharacter();
    const importBook = useImportCharacterBook(characterId);
    const pushToast = useAppStore((state) => state.pushToast);
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settings = useSettings().data;
    const [draft, setDraft] = useState<Draft | null>(null);
    const [portraitOpen, setPortraitOpen] = useState(false);

    // The model list comes from the active provider; a character can also keep
    // a model that provider no longer lists, so it stays selectable and marked.
    const activeProvider = settings?.providers.find((provider) => provider.id === settings.activeProviderId) ?? null;
    const providerModels = activeProvider?.models ?? [];

    const character = characterQuery.data ?? null;
    const linkedWorld =
        character && typeof character.card.extensions.world === 'string' ? character.card.extensions.world : '';

    useEffect(() => {
        if (character) {
            setDraft(toDraft(character.card, character.model));
        } else {
            setDraft(null);
        }
    }, [character]);

    const update = (field: keyof Draft, value: string) => {
        setDraft((current) => (current ? { ...current, [field]: value } : current));
    };

    const save = async () => {
        if (!character || !draft) {
            return;
        }
        const patch: CharacterPatch = {
            name: draft.name.trim() || character.card.name,
            creator: draft.creator,
            character_version: draft.character_version,
            tags: splitList(draft.tags),
            creator_notes: draft.creator_notes,
            description: draft.description,
            personality: draft.personality,
            scenario: draft.scenario,
            first_mes: draft.first_mes,
            mes_example: draft.mes_example,
            alternate_greetings: draft.alternate_greetings.filter((greeting) => greeting.trim().length > 0),
            system_prompt: draft.system_prompt,
            post_history_instructions: draft.post_history_instructions,
            model: draft.model,
        };

        try {
            await updateCharacter.mutateAsync({ id: character.id, patch });
            pushToast(t('characterEditor.saved'), 'success');
            onClose();
        } catch (error) {
            pushErrorToast('characterEditor.saveFailed', error);
        }
    };

    const remove = async () => {
        if (!character) {
            return;
        }
        const confirmed = await confirm({
            title: `Delete ${character.name}?`,
            description:
                'The card file is removed. Its chats stay on disk but no longer appear in the library, and the file cannot be recovered from here.',
            confirmLabel: 'Delete character',
            tone: 'danger',
        });
        if (!confirmed) {
            return;
        }
        try {
            await deleteCharacterMutation.mutateAsync(character.id);
            pushToast(t('characterEditor.deleted'), 'success');
            onClose();
        } catch (error) {
            pushErrorToast('characterEditor.deleteFailed', error);
        }
    };

    const importLorebook = async () => {
        if (!character) {
            return;
        }
        try {
            const result = await importBook.mutateAsync();
            pushToast(
                result.created
                    ? `Imported "${result.world.id}" and linked it to this card.`
                    : `This card is already linked to "${result.world.id}".`,
                'success',
            );
        } catch (error) {
            pushErrorToast('characterEditor.loreFailed', error);
        }
    };

    return (
        <Modal
            open={characterId !== null}
            onClose={onClose}
            title={t('characterEditor.title')}
            widthClassName="max-w-3xl"
        >
            {characterQuery.isLoading || !character || !draft ? (
                <div className="flex justify-center p-12">
                    <Spinner size={20} className="text-muted" />
                </div>
            ) : (
                <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
                    <div className="flex items-center gap-3">
                        <CharacterAvatar name={character.card.name} src={character.avatarUrl} size={48} />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-parchment">{character.fileName}</p>
                            <p className="text-footnote text-muted">
                                {character.spec.toUpperCase()} · {character.format.toUpperCase()}
                            </p>
                        </div>
                        <a className="btn-ghost" href={api.characters.exportUrl(character.id, 'json')} download>
                            <Download size={15} />
                            JSON
                        </a>
                        <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => setPortraitOpen(true)}
                            title={t('characterEditor.portraitHint')}
                        >
                            <ImagePlus size={15} />
                            {t('characterEditor.portrait')}
                        </button>
                        {character.format === 'png' ? (
                            <a className="btn-ghost" href={api.characters.exportUrl(character.id, 'png')} download>
                                <Download size={15} />
                                PNG
                            </a>
                        ) : (
                            <span
                                className="btn-ghost cursor-not-allowed opacity-50"
                                title={t('characterEditor.noImage')}
                            >
                                <Download size={15} />
                                PNG
                            </span>
                        )}
                        <a className="btn-ghost" href={api.characters.exportUrl(character.id, 'catcup')} download>
                            <Package size={15} />
                            CatCup
                        </a>
                        <a className="btn-ghost" href={api.characters.exportUrl(character.id, 'charx')} download>
                            <Package size={15} />
                            CharX
                        </a>
                        {character.hasCharacterBook ? (
                            <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => void importLorebook()}
                                disabled={importBook.isPending || Boolean(linkedWorld)}
                                title={t(
                                    linkedWorld ? 'characterEditor.loreLinked' : 'characterEditor.loreImportHint',
                                    { name: linkedWorld ?? '' },
                                )}
                            >
                                {importBook.isPending ? <Spinner size={15} /> : <BookOpen size={15} />}
                                {t(linkedWorld ? 'characterEditor.loreLinkedShort' : 'characterEditor.loreImport')}
                            </button>
                        ) : null}
                        <button
                            type="button"
                            className="btn-ghost hover:text-danger"
                            onClick={() => void remove()}
                            disabled={deleteCharacterMutation.isPending}
                        >
                            {deleteCharacterMutation.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                            {t('common.delete')}
                        </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                        <Field
                            label={t('characterEditor.name')}
                            value={draft.name}
                            onChange={(value) => update('name', value)}
                        />
                        <Field
                            label={t('characterEditor.creator')}
                            value={draft.creator}
                            onChange={(value) => update('creator', value)}
                        />
                        <Field
                            label={t('characterEditor.version')}
                            value={draft.character_version}
                            onChange={(value) => update('character_version', value)}
                        />
                    </div>

                    <Field
                        label={t('characterEditor.tags')}
                        hint={t('characterEditor.tagsHint')}
                        value={draft.tags}
                        onChange={(value) => update('tags', value)}
                    />

                    <div>
                        <Select
                            id="character-model"
                            label={t('characterEditor.model')}
                            value={draft.model}
                            options={[
                                {
                                    value: '',
                                    label: activeProvider?.defaultModel
                                        ? t('characterEditor.modelDefault', {
                                              model: activeProvider.defaultModel,
                                          })
                                        : t('characterEditor.modelDefaultPlain'),
                                    description: t('characterEditor.modelDefaultHint'),
                                },
                                ...providerModels.map((model) => ({ value: model, label: model })),
                                ...(draft.model && !providerModels.includes(draft.model)
                                    ? [
                                          {
                                              value: draft.model,
                                              label: t('characterEditor.modelNotServed', { model: draft.model }),
                                          },
                                      ]
                                    : []),
                            ]}
                            onChange={(model) => update('model', model)}
                        />
                        <p className="field-hint">
                            {activeProvider
                                ? t('characterEditor.modelHint', { name: activeProvider.name })
                                : t('characterEditor.modelNoProvider')}
                        </p>
                    </div>

                    <Field
                        label={t('characterEditor.description')}
                        rows={5}
                        value={draft.description}
                        onChange={(value) => update('description', value)}
                    />
                    <Field
                        label={t('characterEditor.personality')}
                        rows={3}
                        value={draft.personality}
                        onChange={(value) => update('personality', value)}
                    />
                    <Field
                        label={t('characterEditor.scenario')}
                        rows={3}
                        value={draft.scenario}
                        onChange={(value) => update('scenario', value)}
                    />
                    <Field
                        label={t('characterEditor.firstMessage')}
                        rows={5}
                        value={draft.first_mes}
                        onChange={(value) => update('first_mes', value)}
                    />
                    <div>
                        <span className="label-text">{t('characterEditor.alternateGreetings')}</span>
                        <p className="mb-1 text-footnote leading-relaxed text-muted">
                            {t('characterEditor.alternateGreetingsHint')}
                        </p>
                        <div className="space-y-2">
                            {draft.alternate_greetings.map((greeting, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: greetings have no stable id
                                <div key={index} className="flex items-start gap-2">
                                    <textarea
                                        className="input-shell min-h-[80px] resize-y leading-relaxed"
                                        value={greeting}
                                        onChange={(event) => {
                                            const next = [...draft.alternate_greetings];
                                            next[index] = event.target.value;
                                            setDraft((current) =>
                                                current ? { ...current, alternate_greetings: next } : current,
                                            );
                                        }}
                                    />
                                    <button
                                        type="button"
                                        className="icon-btn mt-1 size-7 shrink-0 hover:text-danger"
                                        onClick={() =>
                                            setDraft((current) =>
                                                current
                                                    ? {
                                                          ...current,
                                                          alternate_greetings: current.alternate_greetings.filter(
                                                              (_, position) => position !== index,
                                                          ),
                                                      }
                                                    : current,
                                            )
                                        }
                                        aria-label={t('characterEditor.removeGreeting', {
                                            number: index + 1,
                                        })}
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <button
                            type="button"
                            className="btn-ghost mt-2"
                            onClick={() =>
                                setDraft((current) =>
                                    current
                                        ? {
                                              ...current,
                                              alternate_greetings: [...current.alternate_greetings, ''],
                                          }
                                        : current,
                                )
                            }
                        >
                            <Plus size={15} />
                            {t('characterEditor.addGreeting')}
                        </button>
                    </div>
                    <Field
                        label={t('characterEditor.exampleMessages')}
                        rows={5}
                        value={draft.mes_example}
                        onChange={(value) => update('mes_example', value)}
                    />
                    <Field
                        label={t('characterEditor.systemPrompt')}
                        hint={t('characterEditor.systemPromptHint')}
                        rows={3}
                        value={draft.system_prompt}
                        onChange={(value) => update('system_prompt', value)}
                    />
                    <Field
                        label={t('characterEditor.postHistory')}
                        rows={3}
                        value={draft.post_history_instructions}
                        onChange={(value) => update('post_history_instructions', value)}
                    />
                    <Field
                        label={t('characterEditor.creatorNotes')}
                        rows={3}
                        value={draft.creator_notes}
                        onChange={(value) => update('creator_notes', value)}
                    />

                    <div className="flex items-center gap-2 border-t border-line-soft pt-3">
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void save()}
                            disabled={updateCharacter.isPending}
                        >
                            {updateCharacter.isPending ? <Spinner size={15} /> : <Save size={15} />}
                            {t('characterEditor.save')}
                        </button>
                        <button type="button" className="btn-ghost" onClick={onClose}>
                            {t('common.cancel')}
                        </button>
                    </div>
                </div>
            )}

            {/*
             * Rendered outside the card body so the portrait flow keeps its own
             * focus trap and Escape target rather than nesting two modals.
             */}
            {portraitOpen && characterId ? (
                <PortraitDialog
                    characterId={characterId}
                    characterName={character?.name ?? characterId}
                    onClose={() => setPortraitOpen(false)}
                />
            ) : null}
        </Modal>
    );
}
