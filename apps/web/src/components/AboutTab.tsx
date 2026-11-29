import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { queryKeys, useSetPassword } from '../hooks/data';
import { aboutText } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { zhAboutText } from '../i18n/zh-CN';
import { api } from '../lib/api';
import { Spinner } from './Spinner';


/**
 * What this build does and does not do.
 *
 * Kept short on purpose: the full list lives in `docs/LIMITATIONS.md`, and a
 * user-facing claim that drifts from the code is worse than a short one.
 */
export function AboutTab() {
    const { t, locale } = useI18n();
    // These are long prose statements about what the build does, and they are
    // the one place a deck is a list rather than a message. The English list is
    // the source; a translation carries its own, which may differ in length.
    const { works, fails } = locale === 'zh-CN' ? zhAboutText : aboutText;
    const health = useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: Number.POSITIVE_INFINITY });

    return (
        <div className="space-y-5 p-5">
            <div>
                <img src="/brand-banner.svg" alt="CatCup Tavern" className="h-auto w-full max-w-sm" />
                <p className="mt-3 text-sm leading-relaxed text-muted">
                    {t('about.intro')}
                </p>
                <p className="mt-2 text-xs text-muted">
                    {t('about.version')}{' '}
                    {health.isLoading ? (
                        <Spinner size={11} className="inline text-muted" />
                    ) : (
                        (health.data?.version ?? t('about.unknown'))
                    )}{' '}
                    · AGPL-3.0
                </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-sage/30 bg-sage/5 p-4">
                    <h4 className="mb-2 text-sm font-medium text-parchment">{t('about.works')}</h4>
                    <ul className="list-inside list-disc space-y-1.5 text-xs leading-relaxed text-parchment-dim">
                        {works.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                </div>

                <div className="rounded-xl border border-wine/30 bg-wine/5 p-4">
                    <h4 className="mb-2 text-sm font-medium text-parchment">{t('about.doesNotWork')}</h4>
                    <ul className="list-inside list-disc space-y-1.5 text-xs leading-relaxed text-parchment-dim">
                        {fails.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                </div>
            </div>

            <p className="text-footnote leading-relaxed text-muted">
                Your data stays in the server’s data folder: cards, chats, lorebooks, presets and regex scripts are
                plain JSON and JSONL files you can copy out at any time. API keys never leave the server.
            </p>

            <PasswordPanel />
        </div>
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
        <form className="rounded-xl border border-brass/25 bg-brass/5 p-4" onSubmit={submit}>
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
