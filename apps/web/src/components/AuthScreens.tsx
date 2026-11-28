// biome-ignore-all lint/a11y/noAutofocus: the auth forms intentionally focus their single primary field
import { Eye, EyeOff, KeyRound, LogIn, ShieldCheck } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';

import { useLogin, useSetup } from '../hooks/data';
import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import { Logo } from './Logo';
import { Spinner } from './Spinner';

interface PasswordFieldProps {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: string;
    autoFocus?: boolean;
    placeholder?: string;
}

function PasswordField({ id, label, value, onChange, autoComplete, autoFocus, placeholder }: PasswordFieldProps) {
    const [visible, setVisible] = useState(false);
    const { t } = useI18n();

    return (
        <div>
            <label htmlFor={id} className="label-text">
                {label}
            </label>
            <div className="relative">
                <KeyRound
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    autoComplete={autoComplete}
                    autoFocus={autoFocus}
                    placeholder={placeholder}
                    className="input-shell pl-9 pr-11"
                />
                <button
                    type="button"
                    className="icon-btn absolute right-1.5 top-1/2 size-8 -translate-y-1/2"
                    onClick={() => setVisible((current) => !current)}
                    aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
                >
                    {visible ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
            </div>
        </div>
    );
}

function FormError({ message }: { message: string | null }) {
    if (!message) {
        return null;
    }
    return (
        <div
            className="rounded-lg border border-wine/50 bg-wine/15 px-3.5 py-2.5 text-sm leading-relaxed text-parchment"
            role="alert"
        >
            {message}
        </div>
    );
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
    const { t } = useI18n();
    return (
        <div className="relative flex min-h-dvh items-center justify-center px-5 py-10">
            <div className="w-full max-w-md">
                <div className="mb-8 flex flex-col items-center text-center">
                    <Logo size={58} className="logo-glow text-amber" />
                    <h1 className="mt-4 font-display text-3xl tracking-wide text-parchment">CatCup Tavern</h1>
                    <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{t('auth.subtitle')}</p>
                </div>

                <div className="tavern-panel p-6 sm:p-7">
                    <h2 className="font-display text-xl text-parchment">{title}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{subtitle}</p>
                    {children}
                </div>

                <p className="mt-5 text-center text-xs text-muted">{t('auth.localFirst')}</p>
            </div>
        </div>
    );
}

export function SplashScreen() {
    return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-5">
            <Logo size={64} className="logo-glow logo-glow-lg text-amber" />
            <Spinner size={20} className="text-muted" />
        </div>
    );
}

export function SetupScreen() {
    const setup = useSetup();
    const { t } = useI18n();
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState<string | null>(null);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);

        if (password.length < 8) {
            setError(t('auth.passwordTooShort'));
            return;
        }
        if (password !== confirm) {
            setError(t('auth.passwordMismatch'));
            return;
        }

        try {
            await setup.mutateAsync(password);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : t('auth.setupFailed'));
        }
    };

    return (
        <AuthShell title={t('auth.setupTitle')} subtitle={t('auth.setupSubtitle')}>
            <form className="mt-5 space-y-4" onSubmit={submit}>
                <PasswordField
                    id="new-password"
                    label={t('auth.accessPassword')}
                    value={password}
                    onChange={setPassword}
                    autoComplete="new-password"
                    autoFocus
                    placeholder={t('auth.placeholderTooShort')}
                />
                <PasswordField
                    id="confirm-password"
                    label={t('auth.confirmPassword')}
                    value={confirm}
                    onChange={setConfirm}
                    autoComplete="new-password"
                    placeholder={t('auth.placeholderRepeat')}
                />
                <FormError message={error} />
                <button type="submit" className="btn-primary w-full" disabled={setup.isPending}>
                    {setup.isPending ? <Spinner size={16} /> : <ShieldCheck size={17} />}
                    {setup.isPending ? t('auth.creating') : t('auth.createPassword')}
                </button>
            </form>

            <p className="mt-4 text-xs leading-relaxed text-muted">{t('auth.setupNote')}</p>
        </AuthShell>
    );
}

/**
 * The login form.
 *
 * `openSession` is only true in a desktop install that has no password but
 * still reached this screen — the server answered 401 for an API call, which
 * means a password was set while the window was open. The form then explains
 * where the password came from instead of asking for one that was never needed.
 */
export function LoginScreen({ openSession = false }: { openSession?: boolean }) {
    const login = useLogin();
    const { t } = useI18n();
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);

        if (!password) {
            setError(t('auth.passwordRequired'));
            return;
        }

        try {
            await login.mutateAsync(password);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : t('auth.loginFailed'));
        }
    };

    return (
        <AuthShell title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
            <form className="mt-5 space-y-4" onSubmit={submit}>
                <PasswordField
                    id="password"
                    label={t('auth.accessPassword')}
                    value={password}
                    onChange={setPassword}
                    autoComplete="current-password"
                    autoFocus
                    placeholder={t('auth.placeholderPassword')}
                />
                <FormError message={error} />
                <button type="submit" className={cn('btn-primary w-full')} disabled={login.isPending}>
                    {login.isPending ? <Spinner size={16} /> : <LogIn size={17} />}
                    {login.isPending ? t('auth.opening') : t('auth.enterTavern')}
                </button>
            </form>
            {openSession ? (
                <p className="mt-4 text-xs leading-relaxed text-muted">{t('auth.openSessionNote')}</p>
            ) : null}
        </AuthShell>
    );
}
