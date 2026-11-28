/**
 * The languages the interface ships in, and how one is chosen before a profile
 * exists.
 *
 * `code` is both the value saved in `ui.language` and the `lang` attribute the
 * document carries, so what a settings file says and what a screen reader is
 * told cannot drift. `name` is the endonym — a language menu lists a language in
 * that language, because someone who needs it cannot be expected to find it
 * under its English name.
 */

export interface LocaleMeta {
    /** BCP 47 tag, and the value of `ui.language`. */
    code: string;
    /** The language's own name for itself. */
    name: string;
    dir: 'ltr' | 'rtl';
    /**
     * A display stack for this script, prepended to `--font-display`.
     *
     * The bundled faces are Latin subsets by design (`styles.css`), and the
     * browser's own fallback for `serif` is not a decision anyone made: on
     * Windows it is SimSun, which reads like an old document rather than a
     * heading. Chinese needs a CJK serif named explicitly. These are system
     * faces rather than bundled files because a CJK subset worth shipping is a
     * separate piece of tooling, and every platform we support has one of these
     * installed — offline, which is what a local-first app promises.
     */
    fontDisplay?: string;
}

export const LOCALES: LocaleMeta[] = [
    {
        code: 'en',
        name: 'English',
        dir: 'ltr',
    },
    {
        code: 'zh-CN',
        name: '简体中文',
        dir: 'ltr',
        fontDisplay:
            '"Songti SC", "Noto Serif CJK SC", "Noto Serif SC", "Source Han Serif SC", "Source Han Serif CN", STSong, SimSun, serif',
    },
];

export const DEFAULT_LOCALE = 'en';

export function localeMeta(code: string): LocaleMeta | undefined {
    return LOCALES.find((locale) => locale.code === code);
}

/** Whether a code names a language this build carries a deck for. */
export function isSupportedLocale(code: string | undefined): boolean {
    return code !== undefined && LOCALES.some((locale) => locale.code === code);
}

/**
 * The best supported match for a browser's preference list.
 *
 * `navigator.languages` is ordered by preference and its tags may be more
 * specific (`zh-Hans-CN`) or less (`zh`) than ours, so each candidate is tried
 * in turn — exactly, then by its primary subtag — before moving to the next
 * one. Preference beats precision: a browser listing `en-GB` first and `zh-CN`
 * second wants English even though `zh-CN` is the one we ship verbatim, and a
 * two-pass loop that looked for an exact match everywhere first would hand it
 * Chinese.
 *
 * Nothing matches → English.
 *
 * This is used for the sign-in screen, which renders before a profile exists and
 * therefore before `ui.language` can be read. Once settings arrive, the saved
 * language takes over — including a saved `en` on a Chinese browser, which is
 * the point of saving it.
 */
export function matchLocale(preferred: readonly string[]): string {
    for (const candidate of preferred) {
        const tag = candidate.toLowerCase();
        const exact = LOCALES.find((locale) => locale.code.toLowerCase() === tag);
        if (exact) {
            return exact.code;
        }
        const primary = tag.split('-')[0];
        const byPrimary = LOCALES.find((locale) => locale.code.split('-')[0]?.toLowerCase() === primary);
        if (byPrimary) {
            return byPrimary.code;
        }
    }
    return DEFAULT_LOCALE;
}
