import type { DistillBookEstimate, DistilledBook, DistillMode, DistillRun, ItemScope } from '@catcup/shared';
import { BookOpen, Download, FileText, Play, RotateCw, Square, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    useAcceptDistill,
    useDeleteBook,
    useDistillBooks,
    useDistillRuns,
    useSettings,
    useUploadBook,
} from '../hooks/data';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import { cn } from '../lib/cn';
import { streamDistill } from '../lib/sse';
import { useAppStore } from '../store/app';
import { ReviewSheet, type ReviewState } from './DistillReview';
import { Modal } from './Modal';
import { Select } from './Select';
import { Spinner } from './Spinner';

/**
 * Turn a book into a world info book.
 *
 * Three steps in one dialog, because the work between them is one continuous
 * action rather than three decisions. Choose, run, review.
 *
 * The run is server-side and is deliberately **not** tied to this dialog: a
 * book takes minutes, and closing the tab must not throw it away. Reopening
 * looks for a run still in flight and offers to reattach — that is the only
 * history the dialog shows, because a finished run has already been reviewed or
 * discarded.
 */

type Step = 'choose' | 'run' | 'review';

const SOURCE_EXTENSIONS = /\.(txt|md|epub)$/i;

function Stepper({ step }: { step: Step }) {
    const { t } = useI18n();
    const steps: Array<[Step, string]> = [
        ['choose', 'bookDistill.stepChoose'],
        ['run', 'bookDistill.stepRun'],
        ['review', 'bookDistill.stepReview'],
    ];
    const active = steps.findIndex(([value]) => value === step);

    return (
        <ol aria-label={t('bookDistill.steps')} className="flex items-center gap-2 text-xs">
            {steps.map(([value, label], index) => (
                <li className="flex items-center gap-2" key={value}>
                    <span
                        className={cn(
                            'flex size-5 items-center justify-center rounded-full text-caption tabular-nums',
                            index === active
                                ? 'bg-amber text-ink'
                                : index < active
                                  ? 'bg-sage/25 text-sage'
                                  : 'bg-surface-3 text-muted',
                        )}
                    >
                        {index + 1}
                    </span>
                    <span className={index === active ? 'text-parchment' : 'text-muted'}>
                        {t(label as PathNames<Messages>)}
                    </span>
                    {index < steps.length - 1 ? <span className="text-line">·</span> : null}
                </li>
            ))}
        </ol>
    );
}

export function BookDistillDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const [step, setStep] = useState<Step>('choose');
    const [book, setBook] = useState<DistilledBook | null>(null);
    const [estimate, setEstimate] = useState<DistillBookEstimate | null>(null);
    const [run, setRun] = useState<DistillRun | null>(null);
    const [draft, setDraft] = useState<ReviewState | null>(null);
    const [worldName, setWorldName] = useState('');
    const [scope, setScope] = useState<ItemScope>('profile');
    const [mode, setMode] = useState<DistillMode>('sections');
    const [model, setModel] = useState('');
    const [busy, setBusy] = useState(false);
    const [runningId, setRunningId] = useState<string | null>(null);
    const [dropping, setDropping] = useState(false);
    const streamRef = useRef<AbortController | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    const { data: books = [] } = useDistillBooks();
    const { data: runs = [] } = useDistillRuns();
    const { data: settings } = useSettings();
    const upload = useUploadBook();
    const removeBook = useDeleteBook();
    const accept = useAcceptDistill(run?.id ?? null);
    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();

    const liveRun = runs.find((candidate) => candidate.status === 'running') ?? null;

    /** The models the active provider serves, which is what `resolveModel` picks from. */
    const provider =
        settings?.providers.find((item) => item.id === settings.activeProviderId) ?? settings?.providers[0];
    const models = provider?.models ?? [];
    const ready = provider?.enabled ?? false;

    const reset = useCallback(() => {
        streamRef.current?.abort();
        streamRef.current = null;
        setStep('choose');
        setBook(null);
        setEstimate(null);
        setRun(null);
        setDraft(null);
        setBusy(false);
        setRunningId(null);
    }, []);

    useEffect(() => {
        if (!open) {
            streamRef.current?.abort();
            streamRef.current = null;
            reset();
        }
    }, [open, reset]);

    /** Follow a run's events until it finishes. */
    const follow = useCallback(
        async (path: string, body: Record<string, unknown>) => {
            const controller = new AbortController();
            streamRef.current = controller;
            setBusy(true);

            try {
                await streamDistill(
                    path,
                    body,
                    {
                        start: (event) => {
                            setRunningId(event.runId);
                            setRun((current) =>
                                current
                                    ? { ...current, chunks: event.chunks }
                                    : {
                                          id: event.runId,
                                          bookId: book?.id ?? '',
                                          bookName: book?.name ?? '',
                                          mode,
                                          model: event.model,
                                          status: 'running',
                                          startedAt: Date.now(),
                                          finishedAt: null,
                                          chunks: event.chunks,
                                          draft: null,
                                      },
                            );
                        },
                        chunk: (event) => {
                            setRun((current) => {
                                if (!current) {
                                    return current;
                                }
                                return {
                                    ...current,
                                    chunks: current.chunks.map((chunk) =>
                                        chunk.index === event.chunk.index ? event.chunk : chunk,
                                    ),
                                };
                            });
                        },
                        done: (event) => {
                            setRun(event.run);
                            setRunningId(null);
                            // A run that read nothing comes back with an empty
                            // draft and `failed`. Sending that to the review
                            // sheet would offer Accept for nothing, so the run
                            // stays on this step and the reason is on screen.
                            if (event.run.status === 'failed') {
                                pushToast(event.run.message ?? t('bookDistill.runFailed'), 'error');
                                return;
                            }
                            if (event.run.draft) {
                                setDraft({ entries: event.run.draft.entries, characters: event.run.draft.characters });
                                setWorldName(book?.name ?? event.run.bookName);
                                setStep('review');
                            }
                            if (event.run.status === 'stopped') {
                                pushToast(t('bookDistill.stopped'), 'info');
                            }
                        },
                        error: (event) => pushToast(event.message, 'error'),
                    },
                    controller.signal,
                );
            } catch (error) {
                if (!controller.signal.aborted) {
                    pushToast(error instanceof Error ? error.message : t('bookDistill.runFailed'), 'error');
                }
            } finally {
                setBusy(false);
                setRunningId(null);
            }
        },
        [book?.id, book?.name, mode, pushToast, t],
    );

    const start = () => {
        if (!book) {
            return;
        }
        void follow('/api/distill/runs', {
            bookId: book.id,
            mode,
            ...(mode === 'model' && model ? { model } : {}),
        });
    };

    const reattach = () => {
        if (!liveRun) {
            return;
        }
        setRun(liveRun);
        setStep('run');
        void follow(`/api/distill/runs/${encodeURIComponent(liveRun.id)}/attach`, {});
    };

    const stop = async () => {
        if (!runningId) {
            return;
        }
        await fetch(`/api/distill/runs/${encodeURIComponent(runningId)}/stop`, {
            method: 'POST',
            credentials: 'same-origin',
        }).catch(() => undefined);
    };

    const pick = async (file: File | undefined) => {
        if (!file) {
            return;
        }
        if (!SOURCE_EXTENSIONS.test(file.name)) {
            pushToast(t('bookDistill.badExtension'), 'info');
            return;
        }
        try {
            const data = await upload.mutateAsync(file);
            setBook(data.book);
            setEstimate(data.estimate);
            setStep('run');
        } catch (error) {
            pushToast(error instanceof Error ? error.message : t('bookDistill.readFailed'), 'error');
        }
    };

    const chunkSummary = run
        ? t('bookDistill.chaptersProgress', {
              done: run.chunks.filter((chunk) => chunk.state === 'done').length,
              total: run.chunks.length,
          })
        : '';

    /**
     * There is nothing to accept when every row is unticked.
     *
     * Accepting that writes an empty world info book — a real file, in the
     * library, with no entries — and the dialog then says it wrote nothing.
     * The review sheet exists to choose; a choice of nothing is Back or close.
     */
    const nothingTicked = draft !== null && [...draft.entries, ...draft.characters].every((row) => !row.accepted);

    const acceptDraft = async () => {
        if (!draft || nothingTicked) {
            return;
        }
        try {
            const result = await accept.mutateAsync({
                entries: draft.entries,
                characters: draft.characters,
                world: { id: worldName.trim() || 'book', scope },
                characterScope: scope,
                linkWorld: true,
            });
            pushToast(
                t('bookDistill.wrote', {
                    entries: tp('distillEntries', draft.entries.filter((entry) => entry.accepted).length),
                    characters: tp('distillCharacters', result.characterIds.length),
                }),
                'success',
            );
            onClose();
        } catch (error) {
            pushToast(error instanceof Error ? error.message : t('bookDistill.writeFailed'), 'error');
        }
    };

    return (
        <Modal open={open} onClose={onClose} title={t('bookDistill.title')} widthClassName="max-w-4xl">
            <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-3">
                    <Stepper step={step} />
                    {liveRun ? (
                        <button className="btn-ghost py-1.5 text-xs" onClick={reattach} type="button">
                            <RotateCw className="size-3.5" />
                            {t('bookDistill.reattach')}
                        </button>
                    ) : null}
                </div>

                {step === 'choose' ? (
                    <div className="space-y-4">
                        <section
                            aria-label={t('bookDistill.uploadSection')}
                            className={cn(
                                'rounded-2xl border-2 border-dashed px-6 py-10 text-center transition',
                                dropping ? 'border-amber/60 bg-amber/5' : 'border-line',
                            )}
                            onDragLeave={() => setDropping(false)}
                            onDragOver={(event) => {
                                event.preventDefault();
                                setDropping(true);
                            }}
                            onDrop={(event) => {
                                event.preventDefault();
                                setDropping(false);
                                void pick(event.dataTransfer.files[0]);
                            }}
                        >
                            <BookOpen className="mx-auto mb-3 size-8 text-muted" />
                            <p className="text-sm text-parchment">{t('bookDistill.dropHere')}</p>
                            <p className="field-hint">{t('bookDistill.dropHint')}</p>
                            <button
                                className="btn-primary mt-4"
                                disabled={upload.isPending}
                                onClick={() => fileRef.current?.click()}
                                type="button"
                            >
                                {upload.isPending ? <Spinner size={15} /> : <Upload className="size-4" />}
                                {t(upload.isPending ? 'bookDistill.reading' : 'bookDistill.chooseFile')}
                            </button>
                            <input
                                accept=".txt,.md,.epub"
                                className="hidden"
                                onChange={(event) => void pick(event.target.files?.[0])}
                                ref={fileRef}
                                type="file"
                            />
                        </section>

                        {books.length > 0 ? (
                            <section className="space-y-2">
                                <h3 className="text-footnote uppercase tracking-[0.14em] text-muted">
                                    {t('bookDistill.alreadyUploaded')}
                                </h3>
                                <ul className="space-y-1">
                                    {books.map((item) => (
                                        <li
                                            className="flex items-center gap-2 rounded-lg border border-line-soft bg-surface/40 px-3 py-2"
                                            key={item.id}
                                        >
                                            <FileText className="size-4 shrink-0 text-muted" />
                                            <button
                                                className="min-w-0 flex-1 text-left text-sm text-parchment hover:text-amber"
                                                onClick={() => {
                                                    setBook(item);
                                                    setEstimate(null);
                                                    setStep('run');
                                                }}
                                                type="button"
                                            >
                                                <span className="truncate">{item.name}</span>
                                                <span className="ml-2 text-footnote text-muted">
                                                    {tp('bookChapters', item.sections.length)}
                                                </span>
                                            </button>
                                            <button
                                                aria-label={t('bookDistill.deleteBook', { name: item.name })}
                                                className="icon-btn size-7 text-muted hover:text-danger"
                                                onClick={() => removeBook.mutate(item.id)}
                                                type="button"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ) : null}

                        <section className="rounded-xl border border-line-soft bg-surface/40 px-3 py-2.5">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-medium text-parchment-dim">
                                        {t('bookDistill.elsewhere')}
                                    </p>
                                    <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                        {t('bookDistill.elsewhereHint')}
                                    </p>
                                </div>
                                <a
                                    className="btn-ghost shrink-0 px-2 py-1 text-xs"
                                    download="book-distill.zip"
                                    href={api.distill.skillUrl()}
                                    title={t('bookDistill.skillHint')}
                                >
                                    <Download size={13} />
                                    {t('bookDistill.skill')}
                                </a>
                            </div>
                        </section>
                    </div>
                ) : null}

                {step === 'run' && book ? (
                    <div className="space-y-4">
                        <div className="rounded-xl border border-line bg-surface/40 p-4">
                            <p className="text-sm text-parchment">{book.name}</p>
                            <p className="mt-1 text-xs text-muted">
                                {tp('bookChapters', book.sections.length)}
                                {estimate
                                    ? t('bookDistill.about', {
                                          requests: tp('distillRequests', estimate.chunks),
                                          tokens: estimate.promptTokens.toLocaleString(),
                                      })
                                    : ''}
                            </p>
                            <p className="mt-2 text-xs leading-relaxed text-muted">
                                {t(mode === 'sections' ? 'bookDistill.sectionsExplain' : 'bookDistill.modelExplain')}
                            </p>
                        </div>

                        <fieldset className="space-y-2">
                            <legend className="label-text">{t('bookDistill.mode')}</legend>
                            {(
                                [
                                    ['sections', 'bookDistill.modeSections', 'bookDistill.modeSectionsHint'],
                                    ['model', 'bookDistill.modeModel', 'bookDistill.modeModelHint'],
                                ] as const
                            ).map(([value, label, hint]) => (
                                <label
                                    className={cn(
                                        'flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 transition',
                                        mode === value
                                            ? 'border-amber/50 bg-amber/10'
                                            : 'border-line-soft hover:border-line',
                                    )}
                                    key={value}
                                >
                                    <input
                                        checked={mode === value}
                                        className="mt-0.5 size-3.5 accent-amber"
                                        name="distill-mode"
                                        onChange={() => setMode(value)}
                                        type="radio"
                                        value={value}
                                    />
                                    <span className="min-w-0">
                                        <span className="block text-sm text-parchment">{t(label)}</span>
                                        <span className="block text-footnote text-muted">{t(hint)}</span>
                                    </span>
                                </label>
                            ))}
                        </fieldset>

                        {mode === 'model' ? (
                            <div>
                                <Select<string>
                                    id="distill-model"
                                    label={t('bookDistill.model')}
                                    disabled={!ready || models.length === 0}
                                    value={model}
                                    onChange={setModel}
                                    options={[
                                        { value: '', label: t('bookDistill.providerDefault') },
                                        ...models.map((item) => ({ value: item, label: item })),
                                    ]}
                                />
                                {!ready || models.length === 0 ? (
                                    <p className="field-hint text-danger">{t('bookDistill.noProvider')}</p>
                                ) : (
                                    <p className="field-hint">{t('bookDistill.modelOnce')}</p>
                                )}
                            </div>
                        ) : null}

                        {run ? (
                            <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-line-soft p-3">
                                <ul className="space-y-1">
                                    {run.chunks.map((chunk) => (
                                        <li
                                            className="flex items-start gap-2 text-xs"
                                            key={`${chunk.stage}-${chunk.index}`}
                                        >
                                            <span
                                                className={cn(
                                                    'mt-1 size-1.5 shrink-0 rounded-full',
                                                    chunk.state === 'done'
                                                        ? 'bg-sage'
                                                        : chunk.state === 'running'
                                                          ? 'bg-amber'
                                                          : chunk.state === 'incomplete'
                                                            ? 'bg-wine'
                                                            : 'bg-line',
                                                )}
                                            />
                                            <span className="min-w-0">
                                                <span className="block truncate text-parchment-dim">{chunk.label}</span>
                                                {chunk.message ? (
                                                    <span className="block text-footnote leading-relaxed text-danger">
                                                        {chunk.message}
                                                    </span>
                                                ) : null}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <p className="pt-1 text-footnote text-muted">{chunkSummary}</p>
                                {run.status === 'failed' && run.message ? (
                                    <p className="text-footnote leading-relaxed text-danger">{run.message}</p>
                                ) : null}
                            </div>
                        ) : null}

                        <div className="flex items-center gap-2">
                            {runningId ? (
                                <button className="btn-ghost" onClick={() => void stop()} type="button">
                                    <Square className="size-3.5" />
                                    {t('bookDistill.stop')}
                                </button>
                            ) : (
                                <button
                                    className="btn-primary"
                                    disabled={busy || (mode === 'model' && (!ready || models.length === 0))}
                                    onClick={start}
                                    type="button"
                                >
                                    <Play className="size-4" />
                                    {t('bookDistill.start')}
                                </button>
                            )}
                            <button className="btn-ghost" onClick={() => setStep('choose')} type="button">
                                {t('bookDistill.chooseAnother')}
                            </button>
                        </div>
                    </div>
                ) : null}

                {step === 'review' && draft ? (
                    <div className="space-y-4">
                        <ReviewSheet
                            draft={draft}
                            onChange={setDraft}
                            onScopeChange={setScope}
                            onWorldNameChange={setWorldName}
                            scope={scope}
                            worldName={worldName}
                        />
                        <div className="flex items-center gap-2">
                            <button
                                className="btn-primary"
                                disabled={accept.isPending || nothingTicked}
                                onClick={() => void acceptDraft()}
                                type="button"
                            >
                                {accept.isPending ? <Spinner size={15} /> : null}
                                {t('bookDistill.acceptSelected')}
                            </button>
                            <button className="btn-ghost" onClick={() => setStep('run')} type="button">
                                {t('bookDistill.back')}
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>
        </Modal>
    );
}
