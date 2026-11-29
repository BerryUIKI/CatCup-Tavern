import type { GameSaveSummary } from '@catcup/shared';
import { Check, Gamepad2, Plus } from 'lucide-react';
import { useState } from 'react';

import {
    type ChatTarget,
    useChatGame,
    useCreateGameSave,
    useGamePacks,
    useGameSaves,
    useSetChatGame,
} from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { Modal } from './Modal';
import { Select } from './Select';
import { Spinner } from './Spinner';

/**
 * Binding a conversation to a run of a game.
 *
 * The binding is one key in the chat header, and everything here exists to make
 * it one click: pick a run, or start one without leaving the conversation. The
 * difference between "bind to a run" and "create a run and bind to it" is a
 * trip through another tab, which is exactly the sort of friction that means a
 * feature nobody uses.
 *
 * A run whose pack is gone is listed but cannot be bound to: its state is still
 * on disk and it becomes usable again when the pack is reinstalled, so hiding
 * it would be a lie — and binding to it would be a chat that silently stops
 * changing anything, because the turn reads the pack's tools.
 */
export function GameBindingDialog({
    open,
    onClose,
    target,
    chatId,
}: {
    open: boolean;
    onClose: () => void;
    /** The conversation being bound. */
    target: ChatTarget | null;
    chatId: string | null;
}) {
    const { t } = useI18n();
    const pushToast = useAppStore((state) => state.pushToast);
    const pushError = useErrorToast();
    const binding = useChatGame(target, chatId);
    const saves = useGameSaves();
    const packs = useGamePacks();
    const bind = useSetChatGame(target, chatId);
    const createSave = useCreateGameSave();

    const [newPackId, setNewPackId] = useState('');

    const boundId = binding.data?.game?.gameId ?? null;
    const runs = saves.data?.saves ?? [];
    const installed = packs.data?.packs ?? [];
    const busy = bind.isPending || createSave.isPending;

    /** Bind, say so, and close. A second click after this is a no-op. */
    const bindTo = (gameId: string | null, name?: string) => {
        bind.mutate(gameId, {
            onSuccess: () => {
                pushToast(
                    gameId === null ? t('game.binding.unbound') : t('game.binding.bound', { name: name ?? gameId }),
                    'success',
                );
                onClose();
            },
            onError: (error) => pushError('game.binding.failed', error),
        });
    };

    const startAndBind = async () => {
        const packId = newPackId || installed[0]?.id;
        if (!packId) {
            return;
        }
        try {
            const { save } = await createSave.mutateAsync({ packId });
            bindTo(save.id, save.name);
        } catch (error) {
            pushError('game.binding.failed', error);
        }
    };

    return (
        <Modal open={open} onClose={onClose} title={t('game.binding.title')} widthClassName="max-w-xl">
            <div className="space-y-4 p-5">
                <p className="text-sm leading-relaxed text-muted">{t('game.binding.description')}</p>

                <p className="text-sm text-parchment">
                    {boundId
                        ? t('game.binding.current', {
                              name: runs.find((run) => run.id === boundId)?.name ?? boundId,
                          })
                        : t('game.binding.none')}
                </p>

                {binding.isLoading ? (
                    <div className="flex justify-center py-4">
                        <Spinner size={18} />
                    </div>
                ) : runs.length === 0 ? (
                    <p className="rounded-xl border border-line-soft bg-surface/40 px-3 py-2 text-sm text-muted">
                        {t('game.binding.empty')}
                    </p>
                ) : (
                    <ul className="max-h-64 space-y-1 overflow-y-auto">
                        {runs.map((run) => (
                            <RunRow
                                key={run.id}
                                run={run}
                                bound={run.id === boundId}
                                disabled={busy || run.pack === null}
                                onBind={() => bindTo(run.id, run.name)}
                            />
                        ))}
                    </ul>
                )}

                <div className="rounded-xl border border-line-soft bg-surface/40 p-3">
                    <p className="text-sm font-medium text-parchment">{t('game.binding.newRun')}</p>
                    <p className="mt-0.5 text-caption text-muted">{t('game.binding.newRunHint')}</p>
                    {installed.length === 0 ? (
                        <p className="mt-2 text-caption text-muted">{t('game.binding.noPacks')}</p>
                    ) : (
                        <div className="mt-2 flex gap-2">
                            <div className="min-w-0 flex-1">
                                <Select<string>
                                    label={t('game.binding.newRun')}
                                    hideLabel
                                    size="xs"
                                    value={newPackId || (installed[0]?.id ?? '')}
                                    options={installed.map((pack) => ({ value: pack.id, label: pack.name }))}
                                    onChange={setNewPackId}
                                />
                            </div>
                            <button
                                type="button"
                                className="btn-primary flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-sm"
                                onClick={() => void startAndBind()}
                                disabled={busy}
                            >
                                {createSave.isPending ? <Spinner size={13} /> : <Plus size={14} />}
                                {t('game.start')}
                            </button>
                        </div>
                    )}
                </div>

                <div className="flex justify-end gap-2 border-t border-line-soft/60 pt-3">
                    {boundId ? (
                        <button
                            type="button"
                            className="btn-ghost px-3 py-1.5 text-sm text-danger"
                            onClick={() => bindTo(null)}
                            disabled={busy}
                        >
                            {t('game.binding.unbind')}
                        </button>
                    ) : null}
                    <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={onClose}>
                        {t('common.cancel')}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

/** One run in the list: what it is, and whether it can be bound to. */
function RunRow({
    run,
    bound,
    disabled,
    onBind,
}: {
    run: GameSaveSummary;
    bound: boolean;
    disabled: boolean;
    onBind: () => void;
}) {
    const { t } = useI18n();
    return (
        <li>
            <button
                type="button"
                onClick={onBind}
                disabled={disabled || bound}
                aria-pressed={bound}
                className={cn(
                    'flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left transition',
                    bound
                        ? 'border-amber/40 bg-surface-2'
                        : 'border-transparent hover:border-line-soft hover:bg-surface/60',
                    disabled && !bound ? 'cursor-not-allowed opacity-60' : '',
                )}
            >
                <Gamepad2 size={15} className={bound ? 'text-amber' : 'text-muted'} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-parchment">{run.name}</span>
                    <span className="block truncate text-caption text-muted">
                        {run.pack ? run.pack.name : t('game.binding.packGone')}
                    </span>
                </span>
                {bound ? <Check size={15} className="shrink-0 text-amber" aria-hidden="true" /> : null}
            </button>
        </li>
    );
}
