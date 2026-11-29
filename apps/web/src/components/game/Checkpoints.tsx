import type { GameSaveBundle } from '@catcup/shared';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useGameCheckpoints, useSaveGameNow, useSetGameAutoSaveLimit } from '../../hooks/data';
import { useI18n } from '../../i18n/I18nProvider';
import { useErrorToast } from '../../lib/toast';
import { Spinner } from '../Spinner';

/**
 * The saves drawer: what a run can be returned to.
 *
 * A checkpoint is a full state copy, so the only thing this panel needs to
 * decide is which ones to keep — and the ring already keeps the newest
 * automatic ones. What is here is the manual save, the list, and the one number
 * a person might want to change.
 */
export function CheckpointPanel({
    saveId,
    bundle,
    onClose,
}: {
    saveId: string;
    bundle: GameSaveBundle;
    onClose: () => void;
}) {
    const { t } = useI18n();
    const pushError = useErrorToast();
    const checkpoints = useGameCheckpoints(saveId);
    const saveNow = useSaveGameNow(saveId);
    const setLimit = useSetGameAutoSaveLimit(saveId);
    const [label, setLabel] = useState('');

    const limit = bundle.save.autoSaveLimit;

    return (
        <aside
            aria-labelledby="game-checkpoints"
            className="absolute inset-y-0 right-0 z-20 flex w-80 max-w-[85vw] flex-col border-l border-line-soft bg-ink-soft/95 backdrop-blur-xl"
        >
            <header className="flex items-center justify-between border-b border-line-soft px-3 py-2">
                <h2 id="game-checkpoints" className="text-sm font-medium text-parchment">
                    {t('game.checkpoints')}
                </h2>
                <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.cancel')}>
                    <X size={16} />
                </button>
            </header>

            <div className="space-y-2 border-b border-line-soft p-3">
                <label className="block text-caption text-muted" htmlFor="game-save-label">
                    {t('game.saveLabel')}
                </label>
                <input
                    id="game-save-label"
                    className="input-shell py-1.5 text-sm"
                    value={label}
                    maxLength={300}
                    onChange={(event) => setLabel(event.target.value)}
                />
                <button
                    type="button"
                    className="btn-primary w-full py-1.5 text-sm"
                    disabled={saveNow.isPending}
                    onClick={() =>
                        saveNow.mutate(label.trim() || undefined, {
                            onSuccess: () => setLabel(''),
                            onError: (error) => pushError('game.saveFailed', error),
                        })
                    }
                >
                    {saveNow.isPending ? <Spinner size={13} /> : null}
                    {t('game.saveNow')}
                </button>
                <label className="block text-caption text-muted" htmlFor="game-autosave-limit">
                    {t('game.autoSaveLimit')}
                </label>
                <input
                    id="game-autosave-limit"
                    type="number"
                    min={1}
                    max={200}
                    className="input-shell py-1.5 text-sm"
                    defaultValue={limit}
                    onBlur={(event) => {
                        const next = Number.parseInt(event.target.value, 10);
                        if (Number.isFinite(next) && next !== limit) {
                            setLimit.mutate(Math.min(200, Math.max(1, next)), {
                                onError: (error) => pushError('game.saveFailed', error),
                            });
                        }
                    }}
                />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {checkpoints.isLoading ? (
                    <Spinner size={16} />
                ) : (checkpoints.data?.checkpoints.length ?? 0) === 0 ? (
                    <p className="p-2 text-caption text-muted">{t('game.noCheckpoints')}</p>
                ) : (
                    <ul className="space-y-1">
                        {[...(checkpoints.data?.checkpoints ?? [])].reverse().map((checkpoint) => (
                            <li
                                key={checkpoint.id}
                                className="rounded-lg border border-line-soft bg-surface/40 px-2.5 py-1.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="truncate text-xs text-parchment-dim">
                                        {checkpoint.label ??
                                            (checkpoint.kind === 'manual'
                                                ? t('game.checkpointManual')
                                                : t('game.checkpointAuto'))}
                                    </span>
                                    <span className="shrink-0 text-caption text-muted">{checkpoint.id}</span>
                                </div>
                                <span className="text-caption text-muted">
                                    {checkpoint.kind === 'manual'
                                        ? t('game.checkpointManual')
                                        : t('game.checkpointAuto')}
                                    {' · '}
                                    {new Date(checkpoint.at).toLocaleString()}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </aside>
    );
}
