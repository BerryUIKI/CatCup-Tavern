/**
 * A message's time, in the interface's language.
 *
 * The locale is passed in rather than read from the DOM: this is called from a
 * component that already has the translator, and reaching for `document.lang`
 * would make the function untestable and quietly wrong during the one render
 * between a language switch and the attribute landing.
 *
 * `undefined` falls back to `en`, which is what a caller without a translator
 * gets today — the surfaces that have not been extracted keep their existing
 * output until their slice lands.
 */
export function formatMessageTime(value: string | undefined, locale = 'en'): string {
    if (!value) {
        return '';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return value;
    }
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
    return `${count} ${count === 1 ? singular : plural}`;
}

export function truncate(value: string, length = 60): string {
    return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
