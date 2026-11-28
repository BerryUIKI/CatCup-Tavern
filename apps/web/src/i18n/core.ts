/**
 * The message system: nested decks, dotted paths, plural forms and locale-aware
 * formatting — with no dependency.
 *
 * This is deliberately small. The whole requirement is four things the browser
 * already implements: `Intl.PluralRules` for a language's plural categories,
 * `Intl.NumberFormat` and `Intl.DateTimeFormat` for its numbers and dates, and
 * a lookup over a nested object. A message-parsing framework would add a
 * compiler, a bundler plugin and an API of its own to reproduce those, and it
 * would not answer the harder questions — where a translation lives, what
 * happens when one is missing, and how a half-finished deck is refused. Those
 * are answered here, in the types.
 *
 * The deck shape deliberately matches `site/content/<code>.json`: nested
 * objects, strings at the leaves. The landing page already ships nine locales
 * and fails its build on a missing or extra key; the app's decks are the same
 * idea in TypeScript, so the project has one notion of what a locale is.
 */

/** A deck: nested groups, a string at every leaf. */
export interface Deck {
    readonly [key: string]: string | Deck;
}

/**
 * The same shape as `T`, with every message replaced by `string`.
 *
 * A translation is declared `satisfies DeepMirror<typeof en>` (or with the
 * `defineMessages` helper, which applies it), so a missing key, a renamed key or
 * a key that moved to another group is a compile error rather than a blank space
 * someone notices in another language. This is the check the landing page does
 * at build time; here it happens in the editor.
 */
export type DeepMirror<T> = {
    readonly [K in keyof T]: T[K] extends string ? string : DeepMirror<T[K]>;
};

/**
 * Every dotted path in a deck that ends at a message.
 *
 * `t()` takes one of these rather than a plain string, so a mistyped path is a
 * type error rather than the path itself appearing in the interface.
 */
export type PathNames<T> = {
    [K in keyof T & string]: T[K] extends string ? K : T[K] extends object ? `${K}.${PathNames<T[K]>}` : never;
}[keyof T & string];

/**
 * One message with its plural forms, keyed by CLDR plural category.
 *
 * `other` is required and every other category is optional, because whether a
 * language has a `one` or a `few` is a property of the language: English has
 * `one` and `other`, Chinese has `other` alone, and a translation must not have
 * to invent a category its language never uses. That is also why plurals live in
 * their own namespace instead of inside the message deck — the two have different
 * mirrors, and pretending otherwise would force a shape on a translation that its
 * grammar does not have.
 */
export type PluralGroup = { readonly other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

/** Plurals by name: `tp('groupMembers', n)` reads `plural.groupMembers`. */
export type PluralDeck = Readonly<Record<string, PluralGroup>>;

/** Every English plural group must exist in a translation, with its own categories. */
export type PluralMirror<T> = { readonly [K in keyof T]: PluralGroup };

/** Values a message may interpolate. */
export type MessageValues = Record<string, string | number>;

/** The function `t()` is, so a component can take it as a prop. */
export type Translate<T> = (path: PathNames<T>, values?: MessageValues) => string;

export interface I18n<T, P extends PluralDeck> {
    /** The BCP 47 tag in use, e.g. `zh-CN`. */
    readonly locale: string;
    readonly dir: 'ltr' | 'rtl';
    /** A message by dotted path, with `{placeholder}` values filled in. */
    readonly t: Translate<T>;
    /**
     * A plural message chosen by the count's category in this locale. The count
     * is available to the message as `{count}`.
     */
    readonly tp: (path: keyof P & string, count: number, values?: MessageValues) => string;
    /** A number in the locale's grouping and digits. */
    readonly number: (value: number, options?: Intl.NumberFormatOptions) => string;
    /** A time in the locale's clock convention. */
    readonly time: (value: Date | string, options?: Intl.DateTimeFormatOptions) => string;
}

/** Read a message out of a deck, or `undefined` if the path is not a string. */
export function lookup(deck: Deck, path: string): string | undefined {
    let node: string | Deck | undefined = deck;
    for (const segment of path.split('.')) {
        if (typeof node !== 'object' || node === null) {
            return undefined;
        }
        node = node[segment];
    }
    return typeof node === 'string' ? node : undefined;
}

/** Every dotted path in a deck that ends at a string, for tests and tooling. */
export function messagePaths(deck: Deck, prefix = ''): string[] {
    const out: string[] = [];
    for (const [key, child] of Object.entries(deck)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof child === 'string') {
            out.push(path);
        } else {
            out.push(...messagePaths(child, path));
        }
    }
    return out;
}

/**
 * Fill `{name}` placeholders.
 *
 * A placeholder with no value is left as written rather than replaced by
 * `undefined` or an empty string: a visible `{name}` in the interface is a bug
 * someone can report, and silently dropping the value reads as correct prose
 * that says the wrong thing.
 */
export function interpolate(message: string, values?: MessageValues): string {
    if (!values) {
        return message;
    }
    return message.replace(/\{(\w+)\}/g, (whole, name: string) => {
        const value = values[name];
        return value === undefined ? whole : String(value);
    });
}

/** The plural category a count falls into, as CLDR names them. */
export function pluralCategory(locale: string, count: number): Intl.LDMLPluralRule {
    return new Intl.PluralRules(locale).select(count);
}

/** The `{placeholder}` names a message asks for, in order. */
export function placeholders(message: string): string[] {
    return [...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
}

export interface Decks<T extends Deck, P extends PluralDeck> {
    messages: T;
    plurals: P;
}

/**
 * Build the translator for one locale.
 *
 * `source` is English, which is what a missing message falls back to — a stale
 * deck shows an English sentence rather than a key or a blank, and outside a
 * production build it also says so in the console, once per key. The path is the
 * last resort, because an untranslated key is a defect to report rather than a
 * phrase to read.
 *
 * `warn` is off in production: a fallback there is the designed behaviour, and a
 * console full of warnings is a console nobody reads.
 */
export function createI18n<T extends Deck, P extends PluralDeck>(
    source: Decks<T, P>,
    target: Decks<T, P>,
    locale: string,
    options: { dir?: 'ltr' | 'rtl'; warn?: boolean } = {},
): I18n<T, P> {
    const plural = new Intl.PluralRules(locale);
    const warned = new Set<string>();
    const warn = options.warn ?? false;

    const report = (path: string, message: string) => {
        if (warn && !warned.has(path)) {
            warned.add(path);
            console.warn(message);
        }
    };

    const readMessage = (path: string): string => {
        const translated = lookup(target.messages as Deck, path);
        if (translated !== undefined) {
            return translated;
        }
        const original = lookup(source.messages as Deck, path);
        if (original !== undefined) {
            report(path, `[i18n] ${locale} has no message for "${path}"; showing English.`);
            return original;
        }
        report(path, `[i18n] no message at "${path}" in any deck.`);
        return path;
    };

    const readPlural = (name: string, count: number): string => {
        const key = `plural.${name}`;
        const category = plural.select(count);
        for (const deck of [target.plurals, source.plurals]) {
            const group = deck[name];
            const chosen = group?.[category] ?? group?.other;
            if (chosen !== undefined) {
                return chosen;
            }
        }
        report(key, `[i18n] no plural group "${name}" in any deck.`);
        return key;
    };

    const numberFormat = new Map<string, Intl.NumberFormat>();
    const timeFormat = new Map<string, Intl.DateTimeFormat>();
    const keyOf = (formatOptions: object) => JSON.stringify(formatOptions);

    return {
        locale,
        dir: options.dir ?? 'ltr',
        t: (path, values) => interpolate(readMessage(path), values),
        tp: (path, count, values) => interpolate(readPlural(path, count), { count, ...values }),
        number: (value, formatOptions = {}) => {
            const key = keyOf(formatOptions);
            let format = numberFormat.get(key);
            if (!format) {
                format = new Intl.NumberFormat(locale, formatOptions);
                numberFormat.set(key, format);
            }
            return format.format(value);
        },
        time: (value, formatOptions = { hour: '2-digit', minute: '2-digit' }) => {
            const key = keyOf(formatOptions);
            let format = timeFormat.get(key);
            if (!format) {
                format = new Intl.DateTimeFormat(locale, formatOptions);
                timeFormat.set(key, format);
            }
            return format.format(typeof value === 'string' ? new Date(value) : value);
        },
    };
}
