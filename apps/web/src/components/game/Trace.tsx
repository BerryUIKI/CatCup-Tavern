import type { GameTurnTrace } from '@catcup/shared';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { useI18n } from '../../i18n/I18nProvider';
import { cn } from '../../lib/cn';
import { Spinner } from '../Spinner';

/**
 * Lines with a key that is their own content plus their occurrence.
 *
 * The index is deliberately *not* the key: two identical lines are ordinary in
 * a proposed block ("add_credits 1" twice), so the count disambiguates them and
 * nothing in the key is positional.
 */
function keyed<T>(values: readonly T[], identity: (value: T) => string): Array<{ key: string; value: T }> {
    const seen = new Map<string, number>();
    return values.map((value) => {
        const id = identity(value);
        const count = (seen.get(id) ?? 0) + 1;
        seen.set(id, count);
        return { key: `${id}#${count}`, value };
    });
}

/**
 * The debugger's view of the last turn in this conversation.
 *
 * RFC 0006 describes a developer panel with three tabs; this is the second one.
 * It opens from a chat rather than from the game pane because a trace belongs
 * to a *conversation*: the server keys it by chat id, and the Games pane cannot
 * be open at the same time as the chat it would have to ask about — the store
 * keeps one of a character, a group and a game selected.
 *
 * The trace is in memory and dies with the server, which is why the panel says
 * "no game turn yet" rather than pretending the turn never happened.
 */
export function GameTracePanel({
    open,
    onClose,
    trace,
    loading,
}: {
    open: boolean;
    onClose: () => void;
    trace: GameTurnTrace | null;
    loading: boolean;
}) {
    const { t } = useI18n();
    if (!open) {
        return null;
    }

    return (
        <aside
            aria-labelledby="game-trace"
            className="absolute inset-y-0 right-0 z-20 flex w-96 max-w-[90vw] flex-col border-l border-line-soft bg-ink-soft/95 backdrop-blur-xl"
        >
            <header className="flex items-center justify-between border-b border-line-soft px-3 py-2">
                <h2 id="game-trace" className="text-sm font-medium text-parchment">
                    {t('game.trace.title')}
                </h2>
                <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.cancel')}>
                    <X size={16} />
                </button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 text-sm">
                {loading ? (
                    <div className="flex justify-center py-6">
                        <Spinner size={18} />
                    </div>
                ) : !trace ? (
                    <p className="text-caption text-muted">{t('game.trace.empty')}</p>
                ) : (
                    <>
                        {trace.refusal ? (
                            <p className="rounded-lg border border-danger/40 bg-danger/10 px-2.5 py-2 text-caption text-danger">
                                {t('game.trace.refusal')}: {trace.refusal}
                            </p>
                        ) : null}
                        {trace.truncated ? (
                            <p className="rounded-lg border border-amber/30 bg-amber/5 px-2.5 py-2 text-caption text-parchment-dim">
                                {t('game.trace.truncated')}
                            </p>
                        ) : null}

                        <Section title={t('game.trace.proposed')} count={trace.proposed.length}>
                            {trace.proposed.length === 0 ? (
                                <Empty />
                            ) : (
                                <ul className="space-y-1">
                                    {keyed(trace.proposed, (line) => line).map(({ key, value }) => (
                                        <li
                                            key={key}
                                            className="rounded bg-surface/50 px-2 py-1 font-mono text-caption text-parchment-dim"
                                        >
                                            {value}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Section>

                        <Section title={t('game.trace.applied')} count={trace.applied.length}>
                            {trace.applied.length === 0 ? (
                                <Empty />
                            ) : (
                                <ul className="space-y-1">
                                    {keyed(trace.applied, (tool) => tool).map(({ key, value }) => (
                                        <li key={key} className="rounded bg-sage/10 px-2 py-1 text-caption text-sage">
                                            {value}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Section>

                        {trace.rejected.length > 0 ? (
                            <Section title={t('game.trace.rejected')} count={trace.rejected.length}>
                                <ul className="space-y-1">
                                    {keyed(trace.rejected, (entry) => `${entry.line}:${entry.reason}`).map(
                                        ({ key, value: entry }) => (
                                            <li key={key} className="rounded bg-danger/10 px-2 py-1 text-caption">
                                                <span className="block font-mono text-parchment-dim">{entry.line}</span>
                                                <span className="block text-danger">{entry.reason}</span>
                                            </li>
                                        ),
                                    )}
                                </ul>
                            </Section>
                        ) : null}

                        {trace.unreadable.length > 0 ? (
                            <Section title={t('game.trace.unreadable')} count={trace.unreadable.length}>
                                <ul className="space-y-1">
                                    {keyed(trace.unreadable, (entry) => `${entry.line}:${entry.reason}`).map(
                                        ({ key, value: entry }) => (
                                            <li key={key} className="rounded bg-danger/10 px-2 py-1 text-caption">
                                                <span className="block font-mono text-parchment-dim">{entry.line}</span>
                                                <span className="block text-danger">{entry.reason}</span>
                                            </li>
                                        ),
                                    )}
                                </ul>
                            </Section>
                        ) : null}

                        <Section title={t('game.trace.changes')} count={trace.changes.length}>
                            {trace.changes.length === 0 ? (
                                <Empty />
                            ) : (
                                <ul className="space-y-1">
                                    {trace.changes.map((change) => (
                                        <li
                                            key={change.key}
                                            className="flex items-baseline justify-between gap-2 rounded bg-surface/50 px-2 py-1 text-caption"
                                        >
                                            <span className="truncate font-mono text-parchment-dim">{change.key}</span>
                                            <span className="shrink-0 tabular-nums text-muted">
                                                {render(change.before, t('game.trace.noValue'))} →{' '}
                                                <span className="text-parchment">
                                                    {render(change.after, t('game.trace.noValue'))}
                                                </span>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Section>

                        {trace.picks.length > 0 ? (
                            <Section title={t('game.trace.picks')} count={trace.picks.length}>
                                <ul className="space-y-1">
                                    {keyed(trace.picks, (pick) => pick).map(({ key, value }) => (
                                        <li
                                            key={key}
                                            className="rounded bg-surface/50 px-2 py-1 text-caption text-parchment-dim"
                                        >
                                            {value}
                                        </li>
                                    ))}
                                </ul>
                            </Section>
                        ) : null}
                    </>
                )}
            </div>
        </aside>
    );
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
    return (
        <section>
            <h3
                className={cn(
                    'mb-1 text-caption font-medium uppercase tracking-wide',
                    count === 0 ? 'text-muted' : 'text-parchment-dim',
                )}
            >
                {title} · {count}
            </h3>
            {children}
        </section>
    );
}

function Empty() {
    const { t } = useI18n();
    return <p className="text-caption text-muted">{t('game.trace.noValue')}</p>;
}

/** A state value as a diff line shows it: a list as JSON, an absent value as a dash. */
function render(value: unknown, none: string): string {
    if (value === undefined || value === null) {
        return none;
    }
    if (typeof value === 'object') {
        return JSON.stringify(value);
    }
    return String(value);
}
