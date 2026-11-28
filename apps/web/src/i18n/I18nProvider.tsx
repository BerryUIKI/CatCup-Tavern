import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { I18n } from './core';
import type { Messages, Plurals } from './en';
import { localeMeta } from './locales';
import { i18nFor } from './registry';

export type Translator = I18n<Messages, Plurals>;

interface I18nContextValue {
    i18n: Translator;
    /** The code in use, which `ui.language` is set to once settings resolve. */
    locale: string;
    /**
     * Switch languages now.
     *
     * This is what the Appearance panel calls after saving `ui.language`, and
     * what `LocaleSync` calls when a profile switch replaces the saved value.
     * It is deliberately not a React Query mutation anywhere: the server owns
     * the preference, and the interface repaints from this state the moment the
     * save resolves.
     */
    setLocale: (code: string) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/**
 * Keep the document wearing the language it is written in.
 *
 * `lang` is not decoration: it is what tells a screen reader which voice to use
 * and what lets the browser pick a font for characters the bundled Latin faces
 * do not carry. `dir` is the same fact for direction, and no shipped locale is
 * RTL yet — the attribute is set so the first one that is needs no new code.
 *
 * The display face is the one place a locale has to say something about type:
 * `--font-display` is Latin-only, and the browser's fallback for `serif` is
 * whatever the operating system happens to pick. `--catcup-locale-display` is
 * what `styles.css` reads ahead of the built-in stack, so a Chinese heading is a
 * CJK serif rather than SimSun. A skin that sets `--font-display` itself still
 * wins, because a skin is the person's own choice.
 */
function applyToDocument(code: string) {
    const meta = localeMeta(code);
    const root = document.documentElement;
    root.lang = meta?.code ?? code;
    root.dir = meta?.dir ?? 'ltr';
    if (meta?.fontDisplay) {
        root.style.setProperty('--catcup-locale-display', meta.fontDisplay);
    } else {
        root.style.removeProperty('--catcup-locale-display');
    }
}

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale: string }) {
    const [locale, setLocaleState] = useState(initialLocale);

    const setLocale = useCallback((code: string) => {
        setLocaleState((current) => (current === code ? current : code));
    }, []);

    const i18n = useMemo(() => i18nFor(locale), [locale]);

    // Runs for the first locale too, so `index.html`'s `lang="en"` is corrected
    // on the very first paint when the browser asked for another language.
    useEffect(() => {
        applyToDocument(locale);
    }, [locale]);

    const value = useMemo(() => ({ i18n, locale, setLocale }), [i18n, locale, setLocale]);

    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The translator. Throws outside a provider, which is a mount mistake, not a runtime condition. */
export function useI18n(): Translator {
    const value = useContext(I18nContext);
    if (!value) {
        throw new Error('useI18n must be used inside I18nProvider');
    }
    return value.i18n;
}

/** The translator plus the current code and its setter, for the language control. */
export function useLocale(): I18nContextValue {
    const value = useContext(I18nContext);
    if (!value) {
        throw new Error('useLocale must be used inside I18nProvider');
    }
    return value;
}
