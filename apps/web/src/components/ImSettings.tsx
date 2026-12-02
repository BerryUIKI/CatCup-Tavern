import type { ImStatusView } from '@catcup/shared';
import { MessageCircle, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { api } from '../lib/api';
import { type RegisterSettingsDraft, useSettingsDraft, useSettingsDraftHandle } from '../lib/settingsDraft';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { Spinner } from './Spinner';

/**
 * The bot's settings.
 *
 * Three things here and no more: the token, who may talk to it, and whether it
 * says anything when a reply finishes. Everything else about the bot is a
 * command sent inside Telegram, because that is where a person is when they
 * want to change what it is talking to.
 *
 * The token field is write-only. It is stored in `data/secrets.json` and no
 * endpoint returns it, so the form shows whether one exists rather than what it
 * is — which is the same contract the provider key field keeps.
 */
export function ImSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settings = useSettings().data;
    const pushToast = useAppStore((state) => state.pushToast);

    const [status, setStatus] = useState<ImStatusView | null>(null);
    const [token, setToken] = useState('');
    const [busy, setBusy] = useState(false);
    const {
        draft: form,
        dirty,
        update: set,
        discard,
        markSaved,
    } = useSettingsDraft(settings?.im ?? null, () => ({
        enabled: false,
        ownerId: '',
        notifyOnReply: false,
    }));

    useEffect(() => {
        void api
            .imStatus()
            .then((data) => setStatus(data.status))
            .catch(() => setStatus(null));
    }, []);

    const save = async (): Promise<boolean> => {
        setBusy(true);
        try {
            // The token first: turning the bot on with no token would start
            // nothing and look like a broken switch.
            if (token) {
                await api.setImToken(token);
                setToken('');
            }
            const result = await api.updateImSettings(form);
            setStatus(result.status);
            markSaved();
            pushToast(t('imSettings.saved'), 'success');
            return true;
        } catch (error) {
            pushErrorToast('imSettings.saveFailed', error);
            return false;
        } finally {
            setBusy(false);
        }
    };

    useSettingsDraftHandle(registerDraft, {
        isDirty: () => dirty || token.length > 0,
        save,
        discard: () => {
            discard();
            setToken('');
        },
    });

    const clearToken = async () => {
        setBusy(true);
        try {
            const result = await api.setImToken('');
            setStatus(result.status);
            pushToast(t('imSettings.tokenRemoved'), 'success');
        } catch (error) {
            pushErrorToast('imSettings.tokenRemoveFailed', error);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-5 p-5">
            <p className="flex items-center gap-2 text-sm text-parchment">
                <MessageCircle className="size-4 text-muted" />
                {t('imSettings.heading')}
            </p>
            <p className="text-footnote leading-relaxed text-muted">
                <RichMessage
                    message={t('imSettings.intro')}
                    slots={{
                        throughTelegram: (
                            <strong className="text-parchment-dim">{t('imSettings.throughTelegram')}</strong>
                        ),
                    }}
                />{' '}
                {t('imSettings.securityPage')}
            </p>
            <p className="text-footnote leading-relaxed text-muted">{t('imSettings.ownerNote')}</p>

            <div>
                <label className="label-text" htmlFor="im-token">
                    {t('imSettings.token')}
                </label>
                <div className="flex gap-2">
                    <input
                        id="im-token"
                        className="input-shell font-mono text-xs"
                        placeholder={status?.hasToken ? t('imSettings.tokenStored') : '123456:ABC-DEF…'}
                        type="password"
                        value={token}
                        onChange={(event) => setToken(event.target.value)}
                    />
                    {status?.hasToken ? (
                        <button
                            className="btn-ghost shrink-0"
                            disabled={busy}
                            onClick={() => void clearToken()}
                            type="button"
                        >
                            {t('imSettings.remove')}
                        </button>
                    ) : null}
                </div>
                <p className="field-hint">{t('imSettings.tokenHint')}</p>
            </div>

            <div>
                <label className="label-text" htmlFor="im-owner">
                    {t('imSettings.ownerId')}
                </label>
                <input
                    id="im-owner"
                    className="input-shell font-mono text-xs"
                    placeholder="99999999"
                    value={form.ownerId}
                    onChange={(event) => set('ownerId', event.target.value)}
                />
                <p className="field-hint">{t('imSettings.ownerIdHint')}</p>
            </div>

            <label className="flex items-start gap-2 text-sm text-parchment-dim">
                <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-amber"
                    checked={form.enabled}
                    onChange={(event) => set('enabled', event.target.checked)}
                />
                <span>
                    {t('imSettings.receive')}
                    <span className="mt-0.5 block text-footnote text-muted">{t('imSettings.receiveHint')}</span>
                </span>
            </label>

            <label className="flex items-start gap-2 text-sm text-parchment-dim">
                <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0 accent-amber"
                    checked={form.notifyOnReply}
                    onChange={(event) => set('notifyOnReply', event.target.checked)}
                />
                <span>
                    {t('imSettings.notify')}
                    <span className="mt-0.5 block text-footnote text-muted">{t('imSettings.notifyHint')}</span>
                </span>
            </label>

            {status ? (
                <div className="rounded-lg border border-line-soft bg-surface/60 px-3 py-2 text-xs">
                    <p className="text-parchment-dim">
                        {t(status.running ? 'imSettings.polling' : 'imSettings.notPolling')}
                        {status.bot ? t('imSettings.connected', { username: status.bot.username }) : ''}
                    </p>
                    {status.error ? <p className="mt-1 text-danger">{status.error}</p> : null}
                </div>
            ) : null}

            <div className="flex items-center justify-end gap-3">
                <p className="text-footnote text-muted">
                    {t(dirty || token.length > 0 ? 'shared.unsaved' : 'shared.saved')}
                </p>
                <button
                    type="button"
                    className="btn-primary"
                    disabled={busy || !(dirty || token.length > 0)}
                    onClick={() => void save()}
                >
                    {busy ? <Spinner size={15} /> : <Save size={15} />}
                    {t('common.save')}
                </button>
            </div>
        </div>
    );
}
