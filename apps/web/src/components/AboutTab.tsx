import { useQuery } from '@tanstack/react-query';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';

import { queryKeys, useSetPassword } from '../hooks/data';
import { aboutText } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { zhAboutText } from '../i18n/zh-CN';
import { api } from '../lib/api';
import {
    canCheckForUpdates,
    checkForUpdates,
    getUpdateStatus,
    installUpdate,
    onUpdateReady,
    setUpdateMode,
    type UpdateMode,
    type UpdateStatus,
} from '../lib/updates';
import { Select, type SelectOption } from './Select';
import { Spinner } from './Spinner';

/**
 * What this build is, whether there is a newer one, and how to change the
 * password.
 *
 * The two long lists this page used to open with are still here, but behind a
 * disclosure: someone who opens About is usually asking "which version is this"
 * or "is there an update", and a wall of capabilities answers neither. The
 * heading above them is the count, so the panel reads as complete even closed.
 */
export function AboutTab() {
    const { t, locale } = useI18n();
    // These are long prose statements about what the build does, and they are
    // the one place a deck is a list rather than a message. The English list is
    // the source; a translation carries its own, which may differ in length.
    const { works, fails } = locale === 'zh-CN' ? zhAboutText : aboutText;
    const health = useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: Number.POSITIVE_INFINITY });
    const serverVersion = health.data?.version ?? t('about.unknown');

    return (
        <div className="space-y-4 p-5">
            <div>
                <img src="/brand-banner.svg" alt="CatCup Tavern" className="h-auto w-full max-w-xs" />
                <p className="mt-3 text-sm leading-relaxed text-muted">{t('about.intro')}</p>
            </div>

            <UpdatePanel serverVersion={serverVersion} />

            <details className="group rounded-xl border border-line-soft bg-ink-soft/40 px-4 py-3">
                <summary className="flex cursor-pointer select-none items-center gap-2 text-sm text-parchment-dim">
                    <ChevronDown size={15} className="transition group-open:rotate-180" aria-hidden="true" />
                    {t('about.capabilities')}
                    <span className="text-footnote text-muted">{works.length + fails.length}</span>
                </summary>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div>
                        <h4 className="mb-2 text-sm font-medium text-sage">{t('about.works')}</h4>
                        <ul className="list-inside list-disc space-y-1.5 text-xs leading-relaxed text-parchment-dim">
                            {works.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h4 className="mb-2 text-sm font-medium text-danger">{t('about.doesNotWork')}</h4>
                        <ul className="list-inside list-disc space-y-1.5 text-xs leading-relaxed text-parchment-dim">
                            {fails.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            </details>

            <p className="text-footnote leading-relaxed text-muted">{t('about.data')}</p>

            <PasswordPanel />
        </div>
    );
}

/**
 * The version this install is, whether a newer one exists, and how the shell
 * looks for it on its own.
 *
 * Two shapes, one panel. The desktop shell can look for a release, download it
 * and install it, so it gets a button and the automatic-check row; a browser is
 * served by whatever server it is talking to, so it gets the version and a line
 * saying where updates come from. The check reports in the panel rather than a
 * native dialog, because it is a low-stakes question asked inside the interface
 * and its answer should stay where it was asked.
 *
 * The panel opens on what the shell already knows, not on a fresh request: the
 * automatic check runs on launch and daily, so by the time anyone opens About a
 * download may already be waiting. Clicking **Check for updates** is the way to
 * ask again, and it shares its implementation with the automatic one.
 */
function UpdatePanel({ serverVersion }: { serverVersion: string }) {
    const { t } = useI18n();
    const desktop = canCheckForUpdates();
    const [status, setStatus] = useState<UpdateStatus | null>(null);
    const [checking, setChecking] = useState(false);
    const [savingMode, setSavingMode] = useState(false);
    const [installing, setInstalling] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [installed, setInstalled] = useState<string | null>(null);

    // The state the shell holds, read once when the panel appears and kept
    // current by the announcement a finished background download emits.
    useEffect(() => {
        if (!desktop) {
            return;
        }
        let live = true;
        void getUpdateStatus()
            .then((next) => {
                if (live) {
                    setStatus(next);
                }
            })
            .catch(() => {
                // A shell that cannot answer yet (the window is still loading)
                // is not an error worth showing; the button asks again.
            });

        let stop: (() => void) | null = null;
        void onUpdateReady(() => {
            // Re-read rather than building the status from the event: the
            // event carries the version and notes, and the shell is the only
            // place that knows whether the bytes are really there.
            void getUpdateStatus()
                .then((next) => {
                    if (live) {
                        setStatus(next);
                    }
                })
                .catch(() => {});
        }).then((off) => {
            stop = off;
            if (!live) {
                off();
            }
        });

        return () => {
            live = false;
            stop?.();
        };
    }, [desktop]);

    const check = async () => {
        setChecking(true);
        setError(null);
        setInstalled(null);
        try {
            setStatus(await checkForUpdates());
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : t('about.updateFailed'));
        } finally {
            setChecking(false);
        }
    };

    const changeMode = async (mode: UpdateMode) => {
        setSavingMode(true);
        setError(null);
        try {
            setStatus(await setUpdateMode(mode));
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : t('about.updateModeFailed'));
        } finally {
            setSavingMode(false);
        }
    };

    const install = async () => {
        setInstalling(true);
        setError(null);
        try {
            const version = await installUpdate();
            // Windows does not come back from this: the installer exits the app.
            setInstalled(version || (status?.version ?? ''));
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : t('about.installFailed'));
        } finally {
            setInstalling(false);
        }
    };

    const available = status?.version ?? null;
    const downloaded = status?.downloaded ?? false;
    const modes: SelectOption<UpdateMode>[] = [
        { value: 'download', label: t('about.modeDownload'), description: t('about.modeDownloadHint') },
        { value: 'check', label: t('about.modeCheck'), description: t('about.modeCheckHint') },
        { value: 'off', label: t('about.modeOff'), description: t('about.modeOffHint') },
    ];

    return (
        <section className="rounded-xl border border-brass/25 bg-brass/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-sm text-parchment">
                        {t('about.version')} <span className="font-mono text-parchment-dim">{serverVersion}</span>
                    </p>
                    <p className="text-footnote text-muted">{t('about.license')}</p>
                </div>
                {desktop ? (
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => void check()}
                        disabled={checking || installing}
                    >
                        {checking ? <Spinner size={14} /> : <RefreshCw size={14} />}
                        {checking ? t('about.checking') : t('about.checkForUpdates')}
                    </button>
                ) : null}
            </div>

            {desktop ? null : <p className="mt-2 text-footnote leading-relaxed text-muted">{t('about.desktopOnly')}</p>}

            {desktop ? (
                <div className="mt-3 border-t border-line-soft pt-3">
                    <Select
                        value={status?.mode ?? 'download'}
                        options={modes}
                        onChange={(mode) => void changeMode(mode)}
                        label={t('about.autoUpdate')}
                        description={t('about.autoUpdateHint')}
                        disabled={savingMode || status === null}
                        id="about-auto-update"
                    />
                </div>
            ) : null}

            {available ? (
                <div className="mt-3 border-t border-line-soft pt-3">
                    <p className="text-sm text-parchment">{t('about.updateAvailable', { version: available })}</p>
                    {status?.notes ? (
                        <details className="mt-2">
                            <summary className="cursor-pointer text-xs text-parchment-dim">
                                {t('about.updateNotes')}
                            </summary>
                            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted">
                                {status.notes}
                            </p>
                        </details>
                    ) : null}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void install()}
                            disabled={installing || installed !== null}
                        >
                            {installing ? <Spinner size={14} /> : null}
                            {installing ? t('about.installing') : t('about.installAndRestart')}
                        </button>
                        <span className="text-footnote text-muted">
                            {installed
                                ? t('about.installedRestart', { version: installed })
                                : downloaded
                                  ? t('about.updateDownloaded')
                                  : t('about.restartHint')}
                        </span>
                    </div>
                </div>
            ) : null}

            {desktop && !available && !checking && status && status.lastCheck === 0 ? (
                <p className="mt-3 border-t border-line-soft pt-3 text-footnote leading-relaxed text-muted">
                    {t('about.notCheckedYet')}
                </p>
            ) : null}

            {desktop && !available && !checking && status && status.lastCheck > 0 ? (
                <p className="mt-3 border-t border-line-soft pt-3 text-sm text-sage">{t('about.upToDate')}</p>
            ) : null}

            {error ? (
                <p className="mt-3 border-t border-line-soft pt-3 text-xs text-danger" role="alert">
                    {error}
                </p>
            ) : null}
        </section>
    );
}

/**
 * The access password panel.
 *
 * It has two shapes. In a desktop open session it sets a first password; on any
 * install that already has one — web, LAN, or a desktop that opted in — it
 * changes it. Only the desktop may remove a password, so there is no remove
 * button here: doing so on a LAN install would leave the server reachable and
 * signed out.
 */
function PasswordPanel() {
    const { t } = useI18n();
    const auth = useQuery({
        queryKey: queryKeys.auth,
        queryFn: api.auth.status,
        staleTime: Number.POSITIVE_INFINITY,
    });
    const passwordMutation = useSetPassword();
    const [current, setCurrent] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

    if (!auth.data) {
        return null;
    }

    const openSession = auth.data.openSession;

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setMessage(null);
        if (password !== confirm) {
            setMessage({ kind: 'error', text: t('about.mismatch') });
            return;
        }
        try {
            await passwordMutation.mutateAsync({ password, ...(openSession ? {} : { currentPassword: current }) });
            setCurrent('');
            setPassword('');
            setConfirm('');
            setMessage({
                kind: 'ok',
                text: openSession ? t('about.set') : t('about.changed'),
            });
        } catch (caught) {
            setMessage({
                kind: 'error',
                text: caught instanceof Error ? caught.message : t('about.saveFailed'),
            });
        }
    };

    const canSubmit =
        !passwordMutation.isPending && password !== '' && (openSession || current !== '') && password === confirm;

    return (
        <form className="rounded-xl border border-line-soft bg-surface/40 p-4" onSubmit={submit}>
            <h4 className="text-sm font-medium text-parchment">{t('about.passwordHeading')}</h4>
            <p className="mt-1 text-xs leading-relaxed text-muted">
                {openSession ? t('about.opensWithout') : t('about.changingSignsOut')}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {openSession ? null : (
                    <label className="block sm:col-span-2">
                        <span className="label-text">{t('about.current')}</span>
                        <input
                            type="password"
                            className="input-shell"
                            autoComplete="current-password"
                            value={current}
                            onChange={(event) => setCurrent(event.target.value)}
                        />
                    </label>
                )}
                <label className="block">
                    <span className="label-text">{t('about.newPassword')}</span>
                    <input
                        type="password"
                        className="input-shell"
                        placeholder={t('about.tooShort')}
                        autoComplete="new-password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />
                </label>
                <label className="block">
                    <span className="label-text">{t('about.repeatPassword')}</span>
                    <input
                        type="password"
                        className="input-shell"
                        autoComplete="new-password"
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                    />
                </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="submit" className="btn-ghost" disabled={!canSubmit}>
                    {passwordMutation.isPending ? <Spinner size={14} /> : null}
                    {openSession ? t('about.setPassword') : t('about.changePassword')}
                </button>
            </div>
            {message ? (
                <p
                    className={message.kind === 'ok' ? 'mt-2 text-xs text-sage' : 'mt-2 text-xs text-danger'}
                    role={message.kind === 'ok' ? 'status' : 'alert'}
                >
                    {message.text}
                </p>
            ) : null}
        </form>
    );
}
