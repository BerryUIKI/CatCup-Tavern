import { useQuery } from '@tanstack/react-query';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { queryKeys, useSetPassword } from '../hooks/data';
import { aboutText } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { zhAboutText } from '../i18n/zh-CN';
import { api } from '../lib/api';
import { canCheckForUpdates, checkForUpdates, installUpdate } from '../lib/updates';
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
 * The version this install is, and the update check.
 *
 * Two shapes, one panel. The desktop shell can look for a release and install
 * it, so it gets a button; a browser is served by whatever server it is talking
 * to, so it gets the version and a line saying where updates come from. The
 * check reports in the panel rather than a native dialog, because it is a
 * low-stakes question asked inside the interface and its answer should stay
 * where it was asked.
 */
function UpdatePanel({ serverVersion }: { serverVersion: string }) {
    const { t } = useI18n();
    const desktop = canCheckForUpdates();
    const [checking, setChecking] = useState(false);
    const [installing, setInstalling] = useState(false);
    // `found` is the shell's answer. `version` is what the shell says it runs,
    // which differs from the server's only if the two halves were mixed.
    const [found, setFound] = useState<{ version: string | null; notes: string | null } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [installed, setInstalled] = useState<string | null>(null);

    const check = async () => {
        setChecking(true);
        setError(null);
        setInstalled(null);
        try {
            const result = await checkForUpdates();
            setFound({ version: result.version, notes: result.notes });
        } catch (caught) {
            setFound(null);
            setError(caught instanceof Error ? caught.message : t('about.updateFailed'));
        } finally {
            setChecking(false);
        }
    };

    const install = async () => {
        setInstalling(true);
        setError(null);
        try {
            const version = await installUpdate();
            // Windows does not come back from this: the installer exits the app.
            setInstalled(version || (found?.version ?? ''));
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : t('about.installFailed'));
        } finally {
            setInstalling(false);
        }
    };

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

            {found ? (
                <div className="mt-3 border-t border-line-soft pt-3">
                    {found.version ? (
                        <>
                            <p className="text-sm text-parchment">
                                {t('about.updateAvailable', { version: found.version })}
                            </p>
                            {found.notes ? (
                                <details className="mt-2">
                                    <summary className="cursor-pointer text-xs text-parchment-dim">
                                        {t('about.updateNotes')}
                                    </summary>
                                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted">
                                        {found.notes}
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
                                    {installing ? t('about.installing') : t('about.installUpdate')}
                                </button>
                                <span className="text-footnote text-muted">
                                    {installed
                                        ? t('about.installedRestart', { version: installed })
                                        : t('about.restartHint')}
                                </span>
                            </div>
                        </>
                    ) : (
                        <p className="text-sm text-sage">{t('about.upToDate')}</p>
                    )}
                </div>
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
