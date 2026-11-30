import type { AliasEstimate, ExistingInstallPlan, ExistingInstallResult } from '@catcup/shared';
import { useQueryClient } from '@tanstack/react-query';
import { FolderInput, Import, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { Translate } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { AliasGenerateDialog } from './AliasGenerateDialog';
import { Modal } from './Modal';
import { Spinner } from './Spinner';
import { TelegramImport } from './TelegramImport';

function Counts({
    counts,
    t,
}: {
    counts: { characters: number; chats: number; worlds: number; presets: number };
    t: Translate<Messages>;
}) {
    return (
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {(
                [
                    [t('importFromInstall.countCharacters'), counts.characters],
                    [t('importFromInstall.countChats'), counts.chats],
                    [t('importFromInstall.countWorlds'), counts.worlds],
                    [t('importFromInstall.countPresets'), counts.presets],
                ] as const
            ).map(([label, value]) => (
                <div key={label} className="rounded-lg border border-line-soft bg-surface/60 px-3 py-2">
                    <dt className="text-caption uppercase tracking-[0.14em] text-muted">{label}</dt>
                    <dd className="tabular-nums text-parchment">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

/**
 * Copy an existing installation in one go.
 *
 * The server does the reading, so the path is a path on the machine running
 * CatCup. A scan comes first: nothing is written until the user has seen what
 * was found.
 *
 * Books get one extra step. An alias set is worth most the moment a book
 * arrives — that is when the person is thinking about it — and least three
 * weeks later, when they would have to remember that a button exists. So the
 * finished state offers to generate them, with the per-book request count shown
 * before anything is spent.
 */
export function ImportFromInstall({ open, onClose }: { open: boolean; onClose: () => void }) {
    const [path, setPath] = useState('');
    const [plan, setPlan] = useState<ExistingInstallPlan | null>(null);
    const [result, setResult] = useState<ExistingInstallResult | null>(null);
    const [busy, setBusy] = useState(false);
    const [estimates, setEstimates] = useState<AliasEstimate[] | null>(null);
    const [estimating, setEstimating] = useState(false);
    const [generating, setGenerating] = useState<string | null>(null);
    const queryClient = useQueryClient();
    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();
    const pushErrorToast = useErrorToast();

    useEffect(() => {
        if (!open) {
            setPath('');
            setPlan(null);
            setResult(null);
            setBusy(false);
            setEstimates(null);
            setEstimating(false);
            setGenerating(null);
        }
    }, [open]);

    const scan = async () => {
        if (!path.trim()) {
            return;
        }
        setBusy(true);
        try {
            const data = await api.importFromInstall(path.trim(), true);
            if ('plan' in data) {
                setPlan(data.plan);
                setResult(null);
            }
        } catch (error) {
            pushErrorToast('importFromInstall.failed', error);
        } finally {
            setBusy(false);
        }
    };

    const run = async () => {
        setBusy(true);
        try {
            const data = await api.importFromInstall(path.trim(), false);
            if ('result' in data) {
                setResult(data.result);
                setPlan(null);
                void queryClient.invalidateQueries({ queryKey: ['characters'] });
                void queryClient.invalidateQueries({ queryKey: ['groups'] });
                void queryClient.invalidateQueries({ queryKey: ['worlds'] });
                void queryClient.invalidateQueries({ queryKey: ['presets'] });
                pushToast(
                    t('importFromInstall.imported', {
                        characters: data.result.imported.characters,
                        chats: data.result.imported.chats,
                    }),
                    'success',
                );

                // The counts are what turn the offer into a decision rather
                // than a guess, so they are fetched before it is shown.
                if (data.result.worldIds.length > 0) {
                    setEstimating(true);
                    void Promise.all(
                        data.result.worldIds.map((id) =>
                            api.worlds
                                .estimateAliases(id, { includeExisting: true })
                                .then((entry) => entry.estimate)
                                .catch(() => null),
                        ),
                    )
                        .then((list) => setEstimates(list.filter((entry): entry is AliasEstimate => entry !== null)))
                        .finally(() => setEstimating(false));
                }
            }
        } catch (error) {
            pushErrorToast('importFromInstall.failed', error);
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Modal open={open} onClose={onClose} title={t('importFromInstall.title')} widthClassName="max-w-2xl">
                <div className="space-y-4 p-5">
                    <TelegramImport />

                    <p className="text-sm leading-relaxed text-muted">
                        {t('importFromInstall.intro')
                            .split(/(\{(?:characters|chats|worlds)\})/)
                            .map((part) =>
                                part.startsWith('{') ? (
                                    <code key={part} className="text-parchment-dim">
                                        {part.slice(1, -1)}
                                    </code>
                                ) : (
                                    part
                                ),
                            )}
                    </p>

                    <div>
                        <label className="label-text" htmlFor="import-path">
                            {t('importFromInstall.dataFolder')}
                        </label>
                        <div className="flex gap-2">
                            <input
                                id="import-path"
                                className="input-shell font-mono text-xs"
                                placeholder="C:\roleplay\data\default-user"
                                value={path}
                                onChange={(event) => setPath(event.target.value)}
                            />
                            <button
                                type="button"
                                className="btn-ghost shrink-0"
                                onClick={() => void scan()}
                                disabled={busy || !path.trim()}
                            >
                                {busy && !plan ? <Spinner size={15} /> : <FolderInput size={15} />}
                                {t('importFromInstall.scan')}
                            </button>
                        </div>
                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            {t('importFromInstall.notImported')}
                        </p>
                    </div>

                    {plan ? (
                        <div className="space-y-3 rounded-xl border border-line bg-surface/40 p-4">
                            <Counts counts={plan} t={t} />
                            <p className="text-footnote leading-relaxed text-muted">
                                {tp('importFolders', plan.sources.length)}
                                {plan.sources.length > 0 ? `: ${plan.sources.join(', ')}` : ''}
                            </p>
                            {plan.errors.length > 0 ? (
                                <ul className="list-inside list-disc text-xs text-danger">
                                    {plan.errors.slice(0, 5).map((error) => (
                                        <li key={error}>{error}</li>
                                    ))}
                                </ul>
                            ) : null}
                            <button type="button" className="btn-primary" onClick={() => void run()} disabled={busy}>
                                {busy ? <Spinner size={15} /> : <Import size={15} />}
                                {t('importFromInstall.importThese')}
                            </button>
                        </div>
                    ) : null}

                    {result ? (
                        <div className="space-y-3 rounded-xl border border-sage/40 bg-sage/10 p-4">
                            <p className="text-sm text-parchment">{t('importFromInstall.finished')}</p>
                            <Counts counts={result.imported} t={t} />
                            {result.skippedChats.length > 0 ? (
                                <p className="text-xs leading-relaxed text-parchment-dim">
                                    {tp('importSkippedChats', result.skippedChats.length)}
                                </p>
                            ) : null}
                            {result.errors.length > 0 ? (
                                <ul className="list-inside list-disc text-xs text-danger">
                                    {result.errors.slice(0, 5).map((error) => (
                                        <li key={error}>{error}</li>
                                    ))}
                                </ul>
                            ) : null}

                            {result.worldIds.length > 0 ? (
                                <div className="border-t border-sage/30 pt-3">
                                    <p className="text-xs font-medium text-parchment-dim">
                                        {t('importFromInstall.aliasOffer')}
                                    </p>
                                    <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                        {t('importFromInstall.aliasWhy')}
                                    </p>

                                    {estimating ? (
                                        <p className="mt-2 flex items-center gap-2 text-footnote text-muted">
                                            <Spinner size={12} />
                                            {t('importFromInstall.counting')}
                                        </p>
                                    ) : null}

                                    {estimates && estimates.length > 0 ? (
                                        <ul className="mt-2 space-y-1">
                                            {result.worldIds.map((id, index) => {
                                                const estimate = estimates[index];
                                                return (
                                                    <li
                                                        className="flex items-center gap-2 rounded-lg border border-line-soft bg-surface/60 px-3 py-1.5"
                                                        key={id}
                                                    >
                                                        <span className="min-w-0 flex-1 truncate font-mono text-xs text-parchment-dim">
                                                            {id}
                                                        </span>
                                                        {estimate ? (
                                                            <span className="shrink-0 text-footnote text-muted">
                                                                {tp('importRequests', estimate.requests, {
                                                                    tokens: estimate.promptTokens.toLocaleString(),
                                                                })}
                                                            </span>
                                                        ) : null}
                                                        <button
                                                            className="btn-ghost shrink-0 px-2 py-0.5 text-footnote"
                                                            onClick={() => setGenerating(id)}
                                                            type="button"
                                                        >
                                                            <Sparkles size={11} />
                                                            {t('importFromInstall.generate')}
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    ) : null}

                                    <p className="mt-1 text-footnote text-muted">{t('importFromInstall.aliasCost')}</p>
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            </Modal>

            {generating ? (
                <AliasGenerateDialog
                    bookId={generating}
                    open
                    onClose={() => {
                        setGenerating(null);
                        void queryClient.invalidateQueries({ queryKey: ['worldAliases'] });
                    }}
                />
            ) : null}
        </>
    );
}
