import type { ContextPreview } from '@catcup/shared';
import { useState } from 'react';

import { useContextPreview } from '../hooks/data';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import { Modal } from './Modal';
import { Spinner } from './Spinner';

type InspectorTab = 'prompt' | 'worldinfo' | 'memory' | 'budget';

const TABS: { id: InspectorTab; label: PathNames<Messages> }[] = [
    { id: 'prompt', label: 'inspector.tabPrompt' },
    { id: 'worldinfo', label: 'inspector.tabWorldInfo' },
    { id: 'memory', label: 'inspector.tabMemory' },
    { id: 'budget', label: 'inspector.tabBudget' },
];

interface ContextInspectorProps {
    open: boolean;
    onClose: () => void;
    characterId: string | null;
    chatId: string | null;
}

export function ContextInspector({ open, onClose, characterId, chatId }: ContextInspectorProps) {
    const { t } = useI18n();
    const [tab, setTab] = useState<InspectorTab>('prompt');
    const query = useContextPreview(characterId, chatId, open);
    const context = query.data;

    return (
        <Modal open={open} onClose={onClose} title={t('inspector.title')} widthClassName="max-w-5xl">
            <div className="flex gap-1 border-b border-line-soft px-4 pt-3">
                {TABS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={cn(
                            'rounded-t-lg px-3 py-2 text-sm transition',
                            tab === item.id ? 'bg-surface text-parchment' : 'text-muted hover:text-parchment-dim',
                        )}
                    >
                        {t(item.label)}
                    </button>
                ))}
            </div>

            <div className="p-5">
                {query.isLoading ? (
                    <div className="flex justify-center py-16">
                        <Spinner size={22} className="text-muted" />
                    </div>
                ) : query.isError ? (
                    <p className="py-10 text-center text-sm text-danger">
                        {query.error instanceof Error ? query.error.message : t('inspector.buildFailed')}
                    </p>
                ) : context ? (
                    <>
                        {tab === 'prompt' ? <PromptTab context={context} /> : null}
                        {tab === 'worldinfo' ? <WorldInfoTab context={context} /> : null}
                        {tab === 'memory' ? <MemoryTab context={context} /> : null}
                        {tab === 'budget' ? <BudgetTab context={context} /> : null}
                    </>
                ) : null}
            </div>
        </Modal>
    );
}

function PromptTab({ context }: { context: ContextPreview }) {
    const { t } = useI18n();
    return (
        <div className="space-y-2">
            <p className="text-sm text-muted">
                {t('inspector.messages', { count: context.messages.length })} ·{' '}
                {t('inspector.tokensSuffix', { count: context.budget.total, counter: context.budget.counter })}
                {context.budget.exceeded ? ` · ${t('inspector.overBudget')}` : ''}
            </p>

            {context.messages.map((message, index) => (
                <article
                    // biome-ignore lint/suspicious/noArrayIndexKey: assembled messages carry no stable id
                    key={`${index}-${message.role}`}
                    className="rounded-xl border border-line-soft bg-ink-soft/60"
                >
                    <header className="flex items-center justify-between gap-2 px-3 py-1.5 text-footnote uppercase tracking-wider text-muted">
                        <span>
                            #{index + 1} · {message.role}
                            {message.name ? ` · ${message.name}` : ''}
                        </span>
                        <span>{t('inspector.chars', { count: message.content.length })}</span>
                    </header>
                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap px-3 pb-3 font-sans text-code leading-relaxed text-parchment-dim">
                        {message.content}
                    </pre>
                </article>
            ))}
        </div>
    );
}

function MemoryTab({ context }: { context: ContextPreview }) {
    const { t } = useI18n();
    const memory = context.memory;
    if (!memory) {
        return <p className="py-6 text-sm leading-relaxed text-muted">{t('inspector.noSummary')}</p>;
    }

    const positions: Record<number, string> = {
        [-1]: t('inspector.notInjected'),
        0: t('inspector.afterMain'),
        1: t('inspector.inChatAtDepth', { depth: memory.depth }),
        2: t('inspector.beforeMain'),
    };
    const roles = ['system', 'user', 'assistant'];

    return (
        <div className="space-y-4">
            <p className="text-sm text-muted">
                {t('inspector.storedOn', {
                    index: memory.index + 1,
                    tokens: memory.tokens,
                    position: positions[memory.position] ?? t('inspector.unknownPosition'),
                    role: roles[memory.role] ?? 'system',
                })}
            </p>

            <section>
                <h3 className="mb-2 text-footnote uppercase tracking-wider text-muted">{t('inspector.summary')}</h3>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-line-soft bg-ink-soft/60 p-3 font-sans text-code leading-relaxed text-parchment-dim">
                    {memory.value}
                </pre>
            </section>

            <section>
                <h3 className="mb-2 text-footnote uppercase tracking-wider text-muted">
                    {t('inspector.injectedText')}
                </h3>
                {memory.injection ? (
                    <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-sage/30 bg-sage/5 p-3 font-sans text-code leading-relaxed text-parchment-dim">
                        {memory.injection}
                    </pre>
                ) : (
                    <p className="rounded-xl border border-line-soft bg-ink-soft/50 p-3 text-sm leading-relaxed text-muted">
                        {t('inspector.macroOnly')}
                    </p>
                )}
            </section>
        </div>
    );
}

function WorldInfoTab({ context }: { context: ContextPreview }) {
    const { t } = useI18n();
    const info = context.worldInfo;
    const activated = info.trace.filter((line) => line.activated);
    const skipped = info.trace.length - activated.length;

    return (
        <div className="space-y-5">
            <p className="text-sm leading-relaxed text-muted">
                {t('inspector.books', {
                    books: info.books.length > 0 ? info.books.join(', ') : t('inspector.none'),
                    passes: info.loops,
                    used: info.budget.used,
                    limit: info.budget.limit,
                })}
                {info.budget.overflowed ? ` · ${t('inspector.overflowed')}` : ''}
            </p>

            <section>
                <h3 className="mb-2 text-footnote uppercase tracking-wider text-muted">
                    {t('inspector.activated', { count: activated.length })}
                </h3>
                {activated.length === 0 ? (
                    <p className="text-sm text-muted">{t('inspector.noEntryFired')}</p>
                ) : (
                    <ul className="space-y-1">
                        {activated.map((line) => (
                            <li
                                key={`${line.world}.${line.uid}`}
                                className="flex flex-wrap items-center gap-2 rounded-lg border border-sage/30 bg-sage/5 px-3 py-1.5 text-sm"
                            >
                                <span className="font-medium text-parchment">
                                    {line.comment || `${line.world}.${line.uid}`}
                                </span>
                                <span className="text-xs text-muted">{line.reason}</span>
                                {line.loop > 1 ? (
                                    <span className="text-xs text-muted">
                                        {t('inspector.pass', { count: line.loop })}
                                    </span>
                                ) : null}
                                {line.detail ? <span className="text-xs text-parchment-dim">{line.detail}</span> : null}
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
                <Bucket title={t('inspector.beforeCharacter')} entries={info.before} />
                <Bucket title={t('inspector.afterCharacter')} entries={info.after} />
                <Bucket title={t('inspector.authorNoteTop')} entries={info.authorNoteTop} />
                <Bucket title={t('inspector.authorNoteBottom')} entries={info.authorNoteBottom} />
                <Bucket
                    title={t('inspector.atDepth')}
                    entries={info.atDepth.map(
                        (bucket) => `[d${bucket.depth} r${bucket.role}] ${bucket.entries.join(' / ')}`,
                    )}
                />
                <Bucket
                    title={t('inspector.examples')}
                    entries={info.examples.map(
                        (example) => `[${example.position === 0 ? 'top' : 'bottom'}] ${example.content}`,
                    )}
                />
            </section>

            <section>
                <h3 className="mb-2 text-footnote uppercase tracking-wider text-muted">
                    Trace ({info.trace.length}, {skipped} skipped)
                </h3>
                <div className="overflow-x-auto rounded-xl border border-line-soft">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-surface/60 text-caption uppercase tracking-wider text-muted">
                            <tr>
                                <th className="px-3 py-2">{t('inspector.entry')}</th>
                                <th className="px-3 py-2">{t('inspector.result')}</th>
                                <th className="px-3 py-2">{t('inspector.reason')}</th>
                                <th className="px-3 py-2">{t('inspector.passColumn')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {info.trace.map((line) => (
                                <tr key={`${line.world}.${line.uid}`} className="border-t border-line-soft/60">
                                    <td className="px-3 py-1.5 text-parchment-dim">
                                        {line.comment || `${line.world}.${line.uid}`}
                                    </td>
                                    <td className={cn('px-3 py-1.5', line.activated ? 'text-sage' : 'text-muted')}>
                                        {line.activated ? t('inspector.active') : t('inspector.skipped')}
                                    </td>
                                    <td className="px-3 py-1.5 text-muted">
                                        {line.reason}
                                        {line.detail ? (
                                            <span className="text-parchment-dim"> · {line.detail}</span>
                                        ) : null}
                                    </td>
                                    <td className="px-3 py-1.5 tabular-nums text-muted">{line.loop}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

function Bucket({ title, entries }: { title: string; entries: string[] }) {
    if (entries.length === 0) {
        return null;
    }
    return (
        <div className="rounded-xl border border-line-soft bg-ink-soft/50 p-3">
            <h4 className="mb-1 text-footnote uppercase tracking-wider text-muted">{title}</h4>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-parchment-dim">
                {entries.join('\n')}
            </pre>
        </div>
    );
}

function BudgetTab({ context }: { context: ContextPreview }) {
    const { t } = useI18n();
    const rows = Object.entries(context.budget.tokenCounts).sort((a, b) => b[1] - a[1]);

    return (
        <div className="space-y-4">
            <p className="text-sm text-muted">
                {t('inspector.tokensInPrompt', {
                    count: context.budget.total,
                    counter: context.budget.counter,
                    exceeded: context.budget.exceeded ? t('inspector.exceededSuffix') : '',
                })}
            </p>
            <div className="overflow-x-auto rounded-xl border border-line-soft">
                <table className="w-full text-left text-xs">
                    <thead className="bg-surface/60 text-caption uppercase tracking-wider text-muted">
                        <tr>
                            <th className="px-3 py-2">{t('inspector.slot')}</th>
                            <th className="px-3 py-2 text-right">{t('inspector.tokensColumn')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(([identifier, tokens]) => (
                            <tr key={identifier} className="border-t border-line-soft/60">
                                <td className="px-3 py-1.5 text-parchment-dim">{identifier}</td>
                                <td className="px-3 py-1.5 text-right tabular-nums text-muted">{tokens}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="text-xs leading-relaxed text-parchment-dim">
                {context.budget.counterSource === 'estimate'
                    ? t('inspector.counterEstimate')
                    : context.budget.counterSource === 'claude'
                      ? t('inspector.counterClaude')
                      : t('inspector.counterExact')}
            </p>
        </div>
    );
}
