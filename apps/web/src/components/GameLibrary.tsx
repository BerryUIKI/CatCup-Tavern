import type { GamePackSummary, GameSaveSummary } from '@catcup/shared';
import { Download, Gamepad2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import { Spinner } from './Spinner';

/**
 * The Games tab: installed packs and the runs started from them.
 *
 * A pack and a run are shown together because that is how a person thinks
 * about them — "the game, and where I am in it". A pack with no run offers
 * **Start**, and a run offers **Open**; a run whose pack is gone says so rather
 * than disappearing, because the run still exists and can be re-opened once the
 * pack is reinstalled.
 */
export function GameLibrary({
    packs,
    saves,
    loading,
    query,
    selectedSaveId,
    onSelectSave,
    onStart,
    onRemovePack,
    onRemoveSave,
    onInstall,
    onAddSample,
    installing,
    addingSample,
    startingPackId,
}: {
    packs: GamePackSummary[];
    saves: GameSaveSummary[];
    loading: boolean;
    query: string;
    selectedSaveId: string | null;
    onSelectSave: (id: string) => void;
    onStart: (packId: string) => void;
    onRemovePack: (pack: GamePackSummary) => void;
    onRemoveSave: (save: GameSaveSummary) => void;
    onInstall: (files: File[]) => void;
    onAddSample: () => void;
    installing: boolean;
    addingSample: boolean;
    startingPackId: string | null;
}) {
    const { t } = useI18n();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [confirming, setConfirming] = useState<string | null>(null);

    const normalized = query.trim().toLowerCase();
    const matches = (text: string) => !normalized || text.toLowerCase().includes(normalized);
    const shownPacks = packs.filter((pack) => matches(pack.name));
    const shownSaves = saves.filter((save) => matches(save.name));

    if (loading) {
        return (
            <div className="flex justify-center p-6">
                <Spinner size={18} />
            </div>
        );
    }

    if (packs.length === 0 && saves.length === 0) {
        return (
            <div className="space-y-2 px-1 py-4 text-center">
                <Gamepad2 size={22} className="mx-auto text-muted" aria-hidden="true" />
                <p className="text-sm text-muted">{t('game.noGames')}</p>
                <div className="flex flex-col gap-1.5 pt-1">
                    <button
                        type="button"
                        className="btn-primary py-1.5 text-sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={installing}
                    >
                        {installing ? <Spinner size={13} /> : <Download size={14} />}
                        {t('game.importPack')}
                    </button>
                    <button
                        type="button"
                        className="btn-ghost py-1.5 text-sm"
                        onClick={onAddSample}
                        disabled={addingSample}
                    >
                        {addingSample ? <Spinner size={13} /> : <Sparkles size={14} />}
                        {t('game.addSample')}
                    </button>
                </div>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".catcup"
                    className="hidden"
                    onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = '';
                        if (files.length > 0) {
                            onInstall(files);
                        }
                    }}
                />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <section aria-labelledby="game-runs">
                <h3 id="game-runs" className="px-1 pb-1 text-caption font-medium uppercase tracking-wide text-muted">
                    {t('game.resume')}
                </h3>
                {shownSaves.length === 0 ? (
                    <p className="px-1 py-2 text-caption text-muted">{t('game.noSaveYet')}</p>
                ) : (
                    <ul className="space-y-1">
                        {shownSaves.map((save) => (
                            <li key={save.id}>
                                <div
                                    className={cn(
                                        'flex items-center gap-1 rounded-xl border pr-1 transition',
                                        save.id === selectedSaveId
                                            ? 'border-amber/40 bg-surface-2'
                                            : 'border-transparent hover:border-line-soft hover:bg-surface/60',
                                    )}
                                >
                                    <button
                                        type="button"
                                        onClick={() => onSelectSave(save.id)}
                                        aria-current={save.id === selectedSaveId ? 'true' : undefined}
                                        className="min-w-0 flex-1 rounded-xl px-3 py-2 text-left"
                                    >
                                        <span className="block truncate text-sm text-parchment">{save.name}</span>
                                        <span className="block truncate text-caption text-muted">
                                            {save.pack ? save.pack.name : t('game.packMissing')}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onRemoveSave(save)}
                                        aria-label={t('game.removeRun', { name: save.name })}
                                        title={t('game.removeRun', { name: save.name })}
                                        className="icon-btn size-7 shrink-0 text-muted hover:text-danger"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section aria-labelledby="game-packs">
                <h3 id="game-packs" className="px-1 pb-1 text-caption font-medium uppercase tracking-wide text-muted">
                    {t('game.installedPacks')}
                </h3>
                {shownPacks.length === 0 ? (
                    <p className="px-1 py-2 text-caption text-muted">{t('game.noGamesMatch')}</p>
                ) : (
                    <ul className="space-y-1">
                        {shownPacks.map((pack) => (
                            <li key={pack.id} className="rounded-xl border border-line-soft bg-surface/40 px-3 py-2">
                                <div className="flex items-start gap-2">
                                    <div className="min-w-0 flex-1">
                                        <span className="block truncate text-sm text-parchment">{pack.name}</span>
                                        <span className="block truncate text-caption text-muted">
                                            {t('game.packVersion', { version: pack.version })} ·{' '}
                                            {t('game.packCounts', {
                                                entities: pack.entityCount,
                                                media: pack.assetCount,
                                            })}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        className="icon-btn shrink-0"
                                        aria-label={t('game.removePack')}
                                        onClick={() => setConfirming(pack.id)}
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                                {confirming === pack.id ? (
                                    <div className="mt-2 rounded-lg border border-danger/40 bg-danger/10 p-2">
                                        <p className="text-caption text-parchment">
                                            {t('game.removePackTitle', { name: pack.name })}
                                        </p>
                                        <p className="mt-1 text-caption text-muted">{t('game.removePackBody')}</p>
                                        <div className="mt-2 flex justify-end gap-1.5">
                                            <button
                                                type="button"
                                                className="btn-ghost px-2 py-1 text-xs"
                                                onClick={() => setConfirming(null)}
                                            >
                                                {t('common.cancel')}
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-ghost px-2 py-1 text-xs text-danger"
                                                onClick={() => {
                                                    setConfirming(null);
                                                    onRemovePack(pack);
                                                }}
                                            >
                                                {t('game.removePack')}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-line-soft py-1 text-xs text-parchment-dim transition hover:border-amber/40 hover:text-parchment"
                                        onClick={() => onStart(pack.id)}
                                        disabled={startingPackId === pack.id}
                                    >
                                        {startingPackId === pack.id ? <Spinner size={12} /> : <Plus size={12} />}
                                        {t('game.start')}
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                <div className="mt-2 flex flex-col gap-1">
                    <button
                        type="button"
                        className="flex w-full items-center justify-center gap-1.5 text-xs text-muted transition hover:text-parchment"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={installing}
                    >
                        {installing ? <Spinner size={12} /> : <Download size={13} />}
                        {t('game.importPack')}
                    </button>
                    <button
                        type="button"
                        className="flex w-full items-center justify-center gap-1.5 text-xs text-muted transition hover:text-parchment"
                        onClick={onAddSample}
                        disabled={addingSample}
                    >
                        {addingSample ? <Spinner size={12} /> : <Sparkles size={13} />}
                        {t('game.addSample')}
                    </button>
                </div>
            </section>

            <input
                ref={fileInputRef}
                type="file"
                accept=".catcup"
                className="hidden"
                onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = '';
                    if (files.length > 0) {
                        onInstall(files);
                    }
                }}
            />
        </div>
    );
}
