import { createI18n, type Decks, type I18n } from './core';
import { en, enPlurals, type Messages, type Plurals } from './en';
import { isSupportedLocale, localeMeta } from './locales';
import { zhCNMessages, zhCNPlurals } from './zh-CN';

/**
 * Every deck the app carries, keyed by the code in `ui.language`.
 *
 * The decks are imported statically. Two languages are about 12 KB gzipped, and a
 * lazy `import()` for that would cost an async bootstrap and a loading state in
 * the one place that must never flash — the first frame of the window. When a
 * third and a fourth language arrive this becomes a `Record<string, () =>
 * Promise<Decks>>` and the change is confined to this file.
 */
const DECKS: Record<string, Decks<Messages, Plurals>> = {
    en: { messages: en, plurals: enPlurals },
    'zh-CN': { messages: zhCNMessages, plurals: zhCNPlurals },
};

const english: Decks<Messages, Plurals> = DECKS.en as Decks<Messages, Plurals>;

/** Warnings are a development aid; a production fallback is silent by design. */
const WARN = import.meta.env.DEV;

/**
 * Build the translator for a locale, falling back to English for a code this
 * build does not carry.
 *
 * A settings file naming a language an older build knew, or one a newer build
 * will add, must not leave the interface blank — it opens in English, the same
 * way an unknown `ui.skinId` opens in the built-in theme.
 */
export function i18nFor(code: string): I18n<Messages, Plurals> {
    const resolved = isSupportedLocale(code) ? code : 'en';
    const deck = DECKS[resolved] ?? english;
    return createI18n(english, deck, resolved, {
        dir: localeMeta(resolved)?.dir ?? 'ltr',
        warn: WARN,
    });
}
