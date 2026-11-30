import { DEFAULT_MEMORY_PROMPT, memorySettingsSchema } from '@catcup/shared';
import { RotateCcw, Save } from 'lucide-react';
import { useSettings, useUpdateSettings } from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { type RegisterSettingsDraft, useSettingsDraft, useSettingsDraftHandle } from '../lib/settingsDraft';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { Select } from './Select';
import { Spinner } from './Spinner';

const POSITIONS = [
    { value: -1, label: 'memorySettings.positionNone' },
    { value: 2, label: 'memorySettings.positionBeforeMain' },
    { value: 0, label: 'memorySettings.positionAfterMain' },
    { value: 1, label: 'memorySettings.positionInChat' },
] as const;

const ROLES = [
    { value: 0, label: 'memorySettings.roleSystem' },
    { value: 1, label: 'memorySettings.roleUser' },
    { value: 2, label: 'memorySettings.roleAssistant' },
] as const;

/**
 * Summary memory settings, mirroring SillyTavern's Memory extension.
 *
 * The prompt and template are edited as text because they are macro-bearing;
 * the numeric controls are the same knobs the extension exposes.
 */
export function MemorySettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settings = useSettings().data;
    const updateSettings = useUpdateSettings();
    const pushToast = useAppStore((state) => state.pushToast);
    const {
        draft: form,
        dirty,
        update: set,
        discard,
        markSaved,
    } = useSettingsDraft(settings?.memory ?? null, () => memorySettingsSchema.parse({}));

    const handleSave = async (): Promise<boolean> => {
        try {
            await updateSettings.mutateAsync({ memory: form });
            markSaved();
            pushToast(t('memorySettings.saved'), 'success');
            return true;
        } catch (error) {
            pushErrorToast('memorySettings.saveFailed', error);
            return false;
        }
    };

    useSettingsDraftHandle(registerDraft, {
        isDirty: () => dirty,
        save: handleSave,
        discard,
    });

    return (
        <div className="space-y-5 p-5">
            <p className="text-sm leading-relaxed text-muted">{t('memorySettings.intro')}</p>

            <label className="flex items-center gap-2 text-sm text-parchment-dim">
                <input
                    type="checkbox"
                    checked={form.enabled}
                    onChange={(event) => set('enabled', event.target.checked)}
                    className="size-4 accent-amber"
                />
                {t('memorySettings.autoUpdate')}
            </label>
            {form.enabled && form.promptInterval <= 0 && form.promptForceWords <= 0 ? (
                <p className="text-footnote text-amber">{t('memorySettings.triggersZero')}</p>
            ) : null}

            <div className="rounded-xl border border-line-soft bg-surface/40 px-3 py-2.5">
                <label className="flex items-start gap-2 text-sm text-parchment-dim">
                    <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0 accent-amber"
                        checked={form.appendOnly}
                        onChange={(event) => set('appendOnly', event.target.checked)}
                    />
                    <span>
                        {t('memorySettings.appendOnly')}
                        <span className="mt-0.5 block text-footnote leading-relaxed text-muted">
                            {t('memorySettings.appendOnlyHint')}
                        </span>
                    </span>
                </label>
                {form.appendOnly && form.prompt === DEFAULT_MEMORY_PROMPT ? (
                    <p className="mt-2 text-footnote leading-relaxed text-muted">
                        {t('memorySettings.appendOnlyPromptNote')}
                    </p>
                ) : null}
            </div>

            <div>
                <label className="label-text" htmlFor="memory-prompt">
                    {t('memorySettings.summaryPrompt')}
                </label>
                <textarea
                    id="memory-prompt"
                    className="input-shell min-h-32 resize-y font-normal leading-relaxed"
                    value={form.prompt}
                    onChange={(event) => set('prompt', event.target.value)}
                />
                <div className="mt-1 flex items-center justify-between text-footnote text-muted">
                    <span>
                        <RichMessage
                            message={t('memorySettings.promptHint')}
                            slots={{ macro: <code>{'{{words}}'}</code> }}
                        />
                    </span>
                    <button
                        type="button"
                        className="btn-ghost px-2 py-1 text-footnote"
                        onClick={() => set('prompt', DEFAULT_MEMORY_PROMPT)}
                    >
                        <RotateCcw size={12} />
                        {t('memorySettings.default')}
                    </button>
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div>
                    <label className="label-text" htmlFor="memory-words">
                        {t('memorySettings.targetLength')}
                    </label>
                    <input
                        id="memory-words"
                        type="number"
                        min={25}
                        max={1000}
                        className="input-shell"
                        value={form.promptWords}
                        onChange={(event) => set('promptWords', Number(event.target.value))}
                    />
                </div>
                <div>
                    <label className="label-text" htmlFor="memory-interval">
                        {t('memorySettings.updateEveryMessages')}
                    </label>
                    <input
                        id="memory-interval"
                        type="number"
                        min={0}
                        max={250}
                        className="input-shell"
                        value={form.promptInterval}
                        onChange={(event) => set('promptInterval', Number(event.target.value))}
                    />
                    <p className="mt-1 text-footnote text-muted">{t('memorySettings.messagesZero')}</p>
                </div>
                <div>
                    <label className="label-text" htmlFor="memory-force-words">
                        {t('memorySettings.updateEveryWords')}
                    </label>
                    <input
                        id="memory-force-words"
                        type="number"
                        min={0}
                        max={10000}
                        className="input-shell"
                        value={form.promptForceWords}
                        onChange={(event) => set('promptForceWords', Number(event.target.value))}
                    />
                    <p className="mt-1 text-footnote text-muted">{t('memorySettings.wordsZero')}</p>
                </div>
                <div>
                    <label className="label-text" htmlFor="memory-max-messages">
                        {t('memorySettings.messagesPerRequest')}
                    </label>
                    <input
                        id="memory-max-messages"
                        type="number"
                        min={0}
                        max={250}
                        className="input-shell"
                        value={form.maxMessages}
                        onChange={(event) => set('maxMessages', Number(event.target.value))}
                    />
                    <p className="mt-1 text-footnote text-muted">{t('memorySettings.messagesPerRequestZero')}</p>
                </div>
            </div>

            <div className="border-t border-line-soft pt-4">
                <div>
                    <label className="label-text" htmlFor="memory-template">
                        {t('memorySettings.template')}
                    </label>
                    <input
                        id="memory-template"
                        className="input-shell"
                        value={form.template}
                        onChange={(event) => set('template', event.target.value)}
                    />
                    <p className="mt-1 text-footnote text-muted">
                        <RichMessage
                            message={t('memorySettings.templateHint')}
                            slots={{ macro: <code>{'{{summary}}'}</code> }}
                        />
                    </p>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                        <Select<string>
                            id="memory-position"
                            label={t('memorySettings.position')}
                            value={String(form.position)}
                            onChange={(value) => set('position', Number(value))}
                            options={POSITIONS.map((position) => ({
                                value: String(position.value),
                                label: t(position.label),
                            }))}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        {form.position === 1 ? (
                            <div>
                                <label className="label-text" htmlFor="memory-depth">
                                    {t('memorySettings.depth')}
                                </label>
                                <input
                                    id="memory-depth"
                                    type="number"
                                    min={0}
                                    max={10000}
                                    className="input-shell"
                                    value={form.depth}
                                    onChange={(event) => set('depth', Number(event.target.value))}
                                />
                            </div>
                        ) : null}
                        <div>
                            <Select<string>
                                id="memory-role"
                                label={t('memorySettings.role')}
                                value={String(form.role)}
                                onChange={(value) => set('role', Number(value))}
                                options={ROLES.map((role) => ({
                                    value: String(role.value),
                                    label: t(role.label),
                                }))}
                            />
                        </div>
                    </div>
                </div>

                <label className="mt-4 flex items-center gap-2 text-sm text-parchment-dim">
                    <input
                        type="checkbox"
                        checked={form.scan}
                        onChange={(event) => set('scan', event.target.checked)}
                        className="size-4 accent-amber"
                    />
                    {t('memorySettings.scan')}
                </label>
            </div>

            <div className="flex items-center justify-end gap-3">
                <p className="text-footnote text-muted">{t(dirty ? 'shared.unsaved' : 'shared.saved')}</p>
                <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void handleSave()}
                    disabled={updateSettings.isPending || !dirty}
                >
                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    {t('memorySettings.save')}
                </button>
            </div>
        </div>
    );
}
