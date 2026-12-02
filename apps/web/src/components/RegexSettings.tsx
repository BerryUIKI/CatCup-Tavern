import {
    REGEX_PLACEMENT,
    type RegexScript,
    type RegexScriptPatch,
    runRegexScript,
    SUBSTITUTE_REGEX,
} from '@catcup/shared';
import { ArrowDown, ArrowUp, Download, Globe, Pencil, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';

import {
    useCreateRegexScript,
    useDeleteRegexScript,
    useImportRegexScripts,
    useRegexScripts,
    useReorderRegexScripts,
    useShareItem,
    useUpdateRegexScript,
} from '../hooks/data';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { type RegisterSettingsDraft, useSettingsDraftHandle } from '../lib/settingsDraft';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { confirm } from '../store/confirm';
import { Select } from './Select';
import { SharedBadge } from './SharedBadge';
import { Spinner } from './Spinner';

const PLACEMENTS: { value: number; label: PathNames<Messages> }[] = [
    { value: REGEX_PLACEMENT.USER_INPUT, label: 'regexSettings.placementUserInput' },
    { value: REGEX_PLACEMENT.AI_OUTPUT, label: 'regexSettings.placementAiOutput' },
    { value: REGEX_PLACEMENT.SLASH_COMMAND, label: 'regexSettings.placementSlashCommand' },
    { value: REGEX_PLACEMENT.WORLD_INFO, label: 'regexSettings.placementWorldInfo' },
    { value: REGEX_PLACEMENT.REASONING, label: 'regexSettings.placementReasoning' },
];

interface Draft {
    scriptName: string;
    findRegex: string;
    replaceString: string;
    trimStrings: string;
    placement: number[];
    disabled: boolean;
    markdownOnly: boolean;
    promptOnly: boolean;
    runOnEdit: boolean;
    substituteRegex: number;
    minDepth: string;
    maxDepth: string;
}

const EMPTY_DRAFT: Draft = {
    scriptName: '',
    findRegex: '',
    replaceString: '',
    trimStrings: '',
    // SillyTavern's editor pre-checks "Alter Chat Display", "Run on edit" and
    // the user-input placement for a new script.
    placement: [REGEX_PLACEMENT.USER_INPUT],
    disabled: false,
    markdownOnly: true,
    promptOnly: false,
    runOnEdit: true,
    substituteRegex: SUBSTITUTE_REGEX.NONE,
    minDepth: '',
    maxDepth: '',
};

function toDraft(script: RegexScript): Draft {
    return {
        scriptName: script.scriptName,
        findRegex: script.findRegex,
        replaceString: script.replaceString,
        trimStrings: script.trimStrings.join('\n'),
        placement: [...script.placement],
        disabled: script.disabled,
        markdownOnly: script.markdownOnly,
        promptOnly: script.promptOnly,
        runOnEdit: script.runOnEdit,
        substituteRegex: script.substituteRegex,
        minDepth: script.minDepth === null ? '' : String(script.minDepth),
        maxDepth: script.maxDepth === null ? '' : String(script.maxDepth),
    };
}

function toPatch(draft: Draft): RegexScriptPatch {
    const depth = (value: string): number | null => {
        const parsed = Number.parseInt(value, 10);
        return Number.isFinite(parsed) ? parsed : null;
    };

    return {
        scriptName: draft.scriptName,
        findRegex: draft.findRegex,
        replaceString: draft.replaceString,
        trimStrings: draft.trimStrings
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
        placement: draft.placement,
        disabled: draft.disabled,
        markdownOnly: draft.markdownOnly,
        promptOnly: draft.promptOnly,
        runOnEdit: draft.runOnEdit,
        substituteRegex: draft.substituteRegex,
        minDepth: depth(draft.minDepth),
        maxDepth: depth(draft.maxDepth),
    };
}

function toScript(draft: Draft): RegexScript {
    return {
        id: 'preview',
        ...toPatch(draft),
        trimStrings: toPatch(draft).trimStrings ?? [],
        placement: draft.placement,
    } as RegexScript;
}

function scopeKey(script: RegexScript): PathNames<Messages> {
    if (script.markdownOnly) {
        return 'regexSettings.scopeDisplay';
    }
    if (script.promptOnly) {
        return 'regexSettings.scopePrompt';
    }
    return 'regexSettings.scopeStored';
}

/**
 * Regex script manager.
 *
 * The list order is behaviour, not cosmetics: scripts run top to bottom and
 * each sees the previous one's output, so reordering is offered explicitly.
 */
export function RegexSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const scriptsQuery = useRegexScripts();
    const createScript = useCreateRegexScript();
    const updateScript = useUpdateRegexScript();
    const deleteScript = useDeleteRegexScript();
    const reorderScripts = useReorderRegexScripts();
    const importScripts = useImportRegexScripts();
    const shareItem = useShareItem();
    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();
    const pushErrorToast = useErrorToast();

    const scripts = scriptsQuery.data?.scripts ?? [];
    const [editingId, setEditingId] = useState<string | null>(null);
    const [creating, setCreating] = useState(false);
    const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
    /** What the open editor started from, so the guard can tell if it changed. */
    const [baseline, setBaseline] = useState<Draft>(EMPTY_DRAFT);
    const [testInput, setTestInput] = useState('');

    const startCreate = () => {
        setCreating(true);
        setEditingId(null);
        setDraft(EMPTY_DRAFT);
        setBaseline(EMPTY_DRAFT);
        setTestInput('');
    };

    const startEdit = (script: RegexScript) => {
        const next = toDraft(script);
        setCreating(false);
        setEditingId(script.id);
        setDraft(next);
        setBaseline(next);
        setTestInput('');
    };

    const cancel = () => {
        setCreating(false);
        setEditingId(null);
    };

    const save = async (): Promise<boolean> => {
        const patch = toPatch(draft);
        if (patch.placement && patch.placement.length === 0) {
            pushToast(t('regexSettings.needPlacement'), 'error');
            return false;
        }
        try {
            if (editingId) {
                await updateScript.mutateAsync({ id: editingId, patch });
            } else {
                await createScript.mutateAsync({ patch });
            }
            pushToast(t('regexSettings.saved'), 'success');
            cancel();
            return true;
        } catch (error) {
            pushErrorToast('regexSettings.saveFailed', error);
            return false;
        }
    };

    /**
     * An open script editor is an unsaved edit.
     *
     * `creating` with an untouched draft does not count: an empty new script
     * is the same shape as the list it came from, so nothing is lost by
     * leaving. Editing counts once a field differs from what was opened.
     */
    const draftDirty = (creating || editingId !== null) && JSON.stringify(draft) !== JSON.stringify(baseline);

    useSettingsDraftHandle(registerDraft, {
        isDirty: () => draftDirty,
        save,
        discard: cancel,
    });

    /** Move this rule between the profile's list and the shared one. */
    const share = async (script: RegexScript) => {
        const target = script.scope === 'shared' ? 'profile' : 'shared';
        try {
            await shareItem.mutateAsync({ kind: 'regex', id: script.id, action: 'move', scope: target });
            if (editingId === script.id) {
                cancel();
            }
            pushToast(
                t(target === 'shared' ? 'regexSettings.nowShared' : 'regexSettings.nowProfile', {
                    name: script.scriptName || t('regexSettings.untitled'),
                }),
                'success',
            );
        } catch (error) {
            pushErrorToast('regexSettings.shareFailed', error);
        }
    };

    const remove = async (script: RegexScript) => {
        const confirmed = await confirm({
            title: t('regexSettings.deleteTitle', { name: script.scriptName || t('regexSettings.untitled') }),
            description: t('regexSettings.deleteBody'),
            confirmLabel: t('regexSettings.deleteConfirm'),
            tone: 'danger',
        });
        if (!confirmed) {
            return;
        }
        try {
            await deleteScript.mutateAsync(script.id);
            if (editingId === script.id) {
                cancel();
            }
        } catch (error) {
            pushErrorToast('regexSettings.deleteFailed', error);
        }
    };

    const move = async (index: number, delta: number) => {
        const target = index + delta;
        if (target < 0 || target >= scripts.length) {
            return;
        }
        const ids = scripts.map((script) => script.id);
        const current = ids[index];
        const other = ids[target];
        if (current === undefined || other === undefined) {
            return;
        }
        ids[index] = other;
        ids[target] = current;
        try {
            await reorderScripts.mutateAsync({ ids });
        } catch (error) {
            pushErrorToast('regexSettings.reorderFailed', error);
        }
    };

    const toggleEnabled = async (script: RegexScript) => {
        try {
            await updateScript.mutateAsync({ id: script.id, patch: { disabled: !script.disabled } });
        } catch (error) {
            pushErrorToast('regexSettings.updateFailed', error);
        }
    };

    const importFile = async (file: File) => {
        try {
            const data = JSON.parse(await file.text()) as unknown;
            const result = await importScripts.mutateAsync({ data, mode: 'append' });
            const imported = result.scripts.length - scripts.length;
            pushToast(
                t('regexSettings.imported', {
                    count: imported,
                    scripts: tp('regexScripts', imported),
                }) + (result.errors.length > 0 ? `. ${tp('regexUnreadable', result.errors.length)}.` : ''),
                result.errors.length > 0 ? 'error' : 'success',
            );
        } catch (error) {
            pushErrorToast('regexSettings.importFailed', error);
        }
    };

    const preview = testInput && draft.findRegex ? runRegexScript(toScript(draft), testInput) : '';

    return (
        <div className="space-y-4 p-5">
            <p className="text-sm leading-relaxed text-muted">{t('regexSettings.intro')}</p>

            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn-ghost" onClick={startCreate}>
                    <Plus size={15} />
                    {t('regexSettings.newScript')}
                </button>
                <label className={cn('btn-ghost cursor-pointer', importScripts.isPending && 'opacity-60')}>
                    {importScripts.isPending ? <Spinner size={15} /> : <Upload size={15} />}
                    {t('regexSettings.importJson')}
                    <input
                        type="file"
                        accept=".json,application/json"
                        className="sr-only"
                        disabled={importScripts.isPending}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = '';
                            if (file) {
                                void importFile(file);
                            }
                        }}
                    />
                </label>
                <a className="btn-ghost" href={api.regex.exportUrl()} download>
                    <Download size={15} />
                    {t('regexSettings.export')}
                </a>
                {scriptsQuery.isLoading ? <Spinner size={15} className="text-muted" /> : null}
            </div>

            {scripts.length === 0 ? (
                <p className="text-sm text-muted">{t('regexSettings.noScripts')}</p>
            ) : (
                <ul className="space-y-1.5">
                    {scripts.map((script, index) => (
                        <li
                            key={script.id}
                            className={cn(
                                'flex items-center gap-2 rounded-xl border px-3 py-2',
                                editingId === script.id ? 'border-amber/40 bg-surface-2' : 'border-line bg-surface/50',
                            )}
                        >
                            <div className="flex flex-col gap-0.5">
                                <button
                                    type="button"
                                    className="icon-btn size-4"
                                    onClick={() => void move(index, -1)}
                                    disabled={index === 0 || reorderScripts.isPending}
                                    aria-label={t('regexSettings.moveUp', { name: script.scriptName })}
                                >
                                    <ArrowUp size={10} />
                                </button>
                                <button
                                    type="button"
                                    className="icon-btn size-4"
                                    onClick={() => void move(index, 1)}
                                    disabled={index === scripts.length - 1 || reorderScripts.isPending}
                                    aria-label={t('regexSettings.moveDown', { name: script.scriptName })}
                                >
                                    <ArrowDown size={10} />
                                </button>
                            </div>

                            <input
                                type="checkbox"
                                className="accent-amber"
                                checked={!script.disabled}
                                onChange={() => void toggleEnabled(script)}
                                aria-label={t('regexSettings.enable', { name: script.scriptName })}
                            />

                            <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1.5 truncate text-sm text-parchment">
                                    <span className="truncate">{script.scriptName || t('regexSettings.untitled')}</span>
                                    {script.scope === 'shared' ? <SharedBadge /> : null}
                                </p>
                                <p className="truncate text-footnote text-muted">
                                    {t('regexSettings.rowMeta', {
                                        scope: t(scopeKey(script)),
                                        places: tp('regexPlaces', script.placement.length),
                                        pattern: script.findRegex || t('regexSettings.noPattern'),
                                    })}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="icon-btn size-7"
                                onClick={() => startEdit(script)}
                                aria-label={t('regexSettings.edit', { name: script.scriptName })}
                            >
                                <Pencil size={14} />
                            </button>
                            <button
                                type="button"
                                className="icon-btn size-7"
                                onClick={() => void share(script)}
                                aria-label={t(
                                    script.scope === 'shared'
                                        ? 'regexSettings.takeIntoProfile'
                                        : 'regexSettings.makeReusable',
                                    { name: script.scriptName },
                                )}
                                title={t(
                                    script.scope === 'shared'
                                        ? 'shared.takeIntoThisProfile'
                                        : 'shared.reusableInEveryProfile',
                                )}
                            >
                                <Globe size={14} />
                            </button>
                            <button
                                type="button"
                                className="icon-btn size-7 hover:text-danger"
                                onClick={() => void remove(script)}
                                aria-label={t('regexSettings.delete', { name: script.scriptName })}
                            >
                                <Trash2 size={14} />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {creating || editingId ? (
                <div className="space-y-3 rounded-xl border border-amber/30 bg-surface-2/60 p-4">
                    <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-parchment">
                            {t(editingId ? 'regexSettings.editScript' : 'regexSettings.newScript')}
                        </h4>
                        <button
                            type="button"
                            className="icon-btn size-7"
                            onClick={cancel}
                            aria-label={t('regexSettings.closeEditor')}
                        >
                            <X size={14} />
                        </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <span className="label-text">{t('regexSettings.name')}</span>
                            <input
                                className="input-shell"
                                value={draft.scriptName}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current, scriptName: event.target.value }))
                                }
                            />
                        </div>
                        <div>
                            <Select<string>
                                label={t('regexSettings.macros')}
                                value={String(draft.substituteRegex)}
                                onChange={(value) =>
                                    setDraft((current) => ({
                                        ...current,
                                        substituteRegex: Number(value),
                                    }))
                                }
                                options={[
                                    { value: String(SUBSTITUTE_REGEX.NONE), label: t('regexSettings.macroNone') },
                                    { value: String(SUBSTITUTE_REGEX.RAW), label: t('regexSettings.macroRaw') },
                                    {
                                        value: String(SUBSTITUTE_REGEX.ESCAPED),
                                        label: t('regexSettings.macroEscaped'),
                                    },
                                ]}
                            />
                        </div>
                    </div>

                    <div>
                        <span className="label-text">{t('regexSettings.findRegex')}</span>
                        <input
                            className="input-shell font-mono text-xs"
                            placeholder={t('regexSettings.regexPlaceholder')}
                            value={draft.findRegex}
                            onChange={(event) => setDraft((current) => ({ ...current, findRegex: event.target.value }))}
                        />
                    </div>

                    <div>
                        <span className="label-text">{t('regexSettings.replaceWith')}</span>
                        <textarea
                            className="input-shell min-h-[64px] resize-y font-mono text-xs"
                            placeholder={t('regexSettings.replacePlaceholder')}
                            value={draft.replaceString}
                            onChange={(event) =>
                                setDraft((current) => ({ ...current, replaceString: event.target.value }))
                            }
                        />
                    </div>

                    <div>
                        <span className="label-text">{t('regexSettings.trim')}</span>
                        <textarea
                            className="input-shell min-h-[48px] resize-y font-mono text-xs"
                            placeholder={t('regexSettings.trimPlaceholder')}
                            value={draft.trimStrings}
                            onChange={(event) =>
                                setDraft((current) => ({ ...current, trimStrings: event.target.value }))
                            }
                        />
                    </div>

                    <div>
                        <span className="label-text">{t('regexSettings.applyTo')}</span>
                        <div className="grid gap-1.5 pt-1 sm:grid-cols-3">
                            {PLACEMENTS.map((placement) => (
                                <label
                                    key={placement.value}
                                    className="flex items-center gap-2 text-xs text-parchment-dim"
                                >
                                    <input
                                        type="checkbox"
                                        className="accent-amber"
                                        checked={draft.placement.includes(placement.value)}
                                        onChange={(event) =>
                                            setDraft((current) => ({
                                                ...current,
                                                placement: event.target.checked
                                                    ? [...current.placement, placement.value]
                                                    : current.placement.filter((value) => value !== placement.value),
                                            }))
                                        }
                                    />
                                    {t(placement.label)}
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="grid gap-1.5 sm:grid-cols-2">
                        <label className="flex items-center gap-2 text-xs text-parchment-dim">
                            <input
                                type="checkbox"
                                className="accent-amber"
                                checked={draft.markdownOnly}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current, markdownOnly: event.target.checked }))
                                }
                            />
                            {t('regexSettings.displayOnly')}
                        </label>
                        <label className="flex items-center gap-2 text-xs text-parchment-dim">
                            <input
                                type="checkbox"
                                className="accent-amber"
                                checked={draft.promptOnly}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current, promptOnly: event.target.checked }))
                                }
                            />
                            {t('regexSettings.promptOnly')}
                        </label>
                        <label className="flex items-center gap-2 text-xs text-parchment-dim">
                            <input
                                type="checkbox"
                                className="accent-amber"
                                checked={draft.runOnEdit}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current, runOnEdit: event.target.checked }))
                                }
                            />
                            {t('regexSettings.runOnEdit')}
                        </label>
                        <label className="flex items-center gap-2 text-xs text-parchment-dim">
                            <input
                                type="checkbox"
                                className="accent-amber"
                                checked={draft.disabled}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current, disabled: event.target.checked }))
                                }
                            />
                            {t('regexSettings.disabled')}
                        </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <span className="label-text">{t('regexSettings.newestDepth')}</span>
                            <input
                                type="number"
                                className="input-shell text-xs"
                                placeholder={t('regexSettings.noLimit')}
                                value={draft.minDepth}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current, minDepth: event.target.value }))
                                }
                            />
                        </div>
                        <div>
                            <span className="label-text">{t('regexSettings.oldestDepth')}</span>
                            <input
                                type="number"
                                className="input-shell text-xs"
                                placeholder={t('regexSettings.noLimit')}
                                value={draft.maxDepth}
                                onChange={(event) =>
                                    setDraft((current) => ({ ...current, maxDepth: event.target.value }))
                                }
                            />
                        </div>
                    </div>

                    <div>
                        <span className="label-text">{t('regexSettings.test')}</span>
                        <textarea
                            className="input-shell min-h-[56px] resize-y text-xs"
                            placeholder={t('regexSettings.testPlaceholder')}
                            value={testInput}
                            onChange={(event) => setTestInput(event.target.value)}
                        />
                        {testInput ? (
                            <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap rounded-lg border border-line-soft bg-ink-soft/60 p-2 text-xs text-parchment-dim">
                                {preview || t('regexSettings.noChange')}
                            </pre>
                        ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                        <p className="mr-auto text-footnote text-muted">
                            {t(draftDirty ? 'shared.unsaved' : 'shared.saved')}
                        </p>
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void save()}
                            disabled={updateScript.isPending || createScript.isPending}
                        >
                            {updateScript.isPending || createScript.isPending ? (
                                <Spinner size={15} />
                            ) : (
                                <Save size={15} />
                            )}
                            {t('regexSettings.saveScript')}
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
