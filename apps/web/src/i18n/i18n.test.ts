import { describe, expect, it, vi } from 'vitest';

import {
    createI18n,
    type Deck,
    type Decks,
    interpolate,
    lookup,
    type MessageValues,
    messagePaths,
    placeholders,
    pluralCategory,
} from './core';
import { en, enPlurals, type Messages, type Plurals } from './en';
import { matchLocale } from './locales';
import { i18nFor } from './registry';
import { zhCNMessages, zhCNPlurals } from './zh-CN';

/**
 * A deck and its mirror need the same keys.
 *
 * `DeepMirror` already refuses a translation missing a key at compile time, so
 * this test is the second lock on the same door — and the one that also covers
 * what the type cannot see: a placeholder renamed in one language but not the
 * other, which compiles fine and reads as `{nmae}` on screen.
 */
const sourcePaths = messagePaths(en as Deck);
const targetPaths = messagePaths(zhCNMessages as Deck);

describe('decks', () => {
    it('carry the same keys in every language', () => {
        expect([...targetPaths].sort()).toEqual([...sourcePaths].sort());
    });

    it('ask for the same placeholders in every language', () => {
        const mismatched = sourcePaths.filter((path) => {
            const source = [...placeholders(lookup(en as never, path) ?? '')].sort();
            const target = [...placeholders(lookup(zhCNMessages as never, path) ?? '')].sort();
            return JSON.stringify(source) !== JSON.stringify(target);
        });
        expect(mismatched).toEqual([]);
    });

    it('carry the same plural groups', () => {
        expect(Object.keys(zhCNPlurals).sort()).toEqual(Object.keys(enPlurals).sort());
    });

    it('has an English plural for every group a target might need', () => {
        // A group with no `other` would fall through to another language's
        // wording for a count English handles with `one` or `other`.
        for (const [name, group] of Object.entries(enPlurals)) {
            expect(group.other, name).toBeTruthy();
        }
    });
});

describe('interpolate', () => {
    it('fills named placeholders', () => {
        expect(interpolate('Edit {name}', { name: 'Mira' })).toBe('Edit Mira');
    });

    it('fills the same placeholder twice', () => {
        expect(interpolate('{a} and {a}', { a: 'x' })).toBe('x and x');
    });

    it('leaves a placeholder with no value visible', () => {
        // A visible `{name}` is a bug someone reports; an empty string reads as
        // correct prose that says the wrong thing.
        expect(interpolate('Edit {name}', {})).toBe('Edit {name}');
    });

    it('does not touch text that has no placeholders', () => {
        expect(interpolate('Cancel', { name: 'x' })).toBe('Cancel');
    });

    it('coerces numbers', () => {
        expect(interpolate('{count} members', { count: 3 })).toBe('3 members');
    });
});

describe('lookup', () => {
    it('reads a nested message', () => {
        expect(lookup(en as never, 'settings.sections.tts.label')).toBe('TTS');
    });

    it('returns undefined for a group rather than a string', () => {
        expect(lookup(en as never, 'settings.sections')).toBeUndefined();
    });

    it('returns undefined for a path that does not exist', () => {
        expect(lookup(en as never, 'nope.nothing.here')).toBeUndefined();
    });
});

describe('plural selection', () => {
    it('names the categories a language actually uses', () => {
        expect(pluralCategory('en', 1)).toBe('one');
        expect(pluralCategory('en', 2)).toBe('other');
        // Chinese has one form; the category is `other` for every count.
        expect(pluralCategory('zh-CN', 1)).toBe('other');
        expect(pluralCategory('zh-CN', 5)).toBe('other');
    });

    it('picks the English form by count', () => {
        const { tp } = i18nFor('en');
        expect(tp('groupMembers', 1)).toBe('1 member');
        expect(tp('groupMembers', 2)).toBe('2 members');
    });

    it('uses a single form in Chinese', () => {
        const { tp } = i18nFor('zh-CN');
        expect(tp('groupMembers', 1)).toBe('1 位成员');
        expect(tp('groupMembers', 9)).toBe('9 位成员');
    });

    it('falls back to `other` when a language has no form for the category', () => {
        // English asks for `one` at 1; a Chinese-only group has no `one`, so the
        // reader gets `other` rather than a key.
        const decks: Decks<Messages, Plurals> = {
            messages: zhCNMessages as unknown as Messages,
            plurals: { groupMembers: { other: '{count} 位成员' } } as unknown as Plurals,
        };
        const { tp } = createI18n(
            { messages: en as unknown as Messages, plurals: enPlurals as unknown as Plurals },
            decks,
            'en',
        );
        expect(tp('groupMembers', 1)).toBe('1 位成员');
    });
});

describe('fallback', () => {
    it('shows English when a translation is missing', () => {
        const sparse = { messages: { common: { cancel: 'Annuler' } }, plurals: {} };
        const { t } = createI18n(
            { messages: en as unknown as Messages, plurals: enPlurals as unknown as Plurals },
            sparse as unknown as Decks<Messages, Plurals>,
            'fr',
        );
        expect(t('common.cancel')).toBe('Annuler');
        expect(t('common.retry')).toBe('Retry');
    });

    it('warns once per missing key when warnings are on', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const sparse = { messages: {}, plurals: {} };
        const { t } = createI18n(
            { messages: en as unknown as Messages, plurals: enPlurals as unknown as Plurals },
            sparse as unknown as Decks<Messages, Plurals>,
            'fr',
            { warn: true },
        );
        t('common.cancel');
        t('common.cancel');
        t('common.retry');
        expect(warn).toHaveBeenCalledTimes(2);
        warn.mockRestore();
    });

    it('returns the path when no deck has the message', () => {
        const { t } = createI18n(
            { messages: en as unknown as Messages, plurals: enPlurals as unknown as Plurals },
            { messages: en as unknown as Messages, plurals: enPlurals as unknown as Plurals },
            'en',
        );
        expect(t('common.neverWritten' as never)).toBe('common.neverWritten');
    });

    it('opens in English for a language this build does not carry', () => {
        expect(i18nFor('de').locale).toBe('en');
        expect(i18nFor('de').t('common.cancel')).toBe('Cancel');
    });
});

describe('formatting follows the locale', () => {
    it('groups numbers the way the language does', () => {
        expect(i18nFor('en').number(1234567)).toBe('1,234,567');
        // Chinese groups by 万, but `Intl` for zh-CN still writes 1,234,567 —
        // what matters is that the formatter is asked for the locale at all.
        expect(i18nFor('zh-CN').number(1234567)).toBe(new Intl.NumberFormat('zh-CN').format(1234567));
    });

    it('formats times through the locale', () => {
        const value = new Date(2026, 10, 29, 14, 5);
        expect(i18nFor('en').time(value)).toBe(
            new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' }).format(value),
        );
        expect(i18nFor('zh-CN').time(value)).toBe(
            new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(value),
        );
    });

    it('formats an ISO string as well as a Date', () => {
        const iso = new Date(2026, 10, 29, 14, 5).toISOString();
        expect(i18nFor('en').time(iso)).toBe(i18nFor('en').time(new Date(iso)));
    });
});

describe('the language a browser asks for', () => {
    it('matches an exact tag first', () => {
        expect(matchLocale(['zh-CN', 'en'])).toBe('zh-CN');
    });

    it('matches on the primary subtag', () => {
        expect(matchLocale(['zh-Hans-CN'])).toBe('zh-CN');
        expect(matchLocale(['zh'])).toBe('zh-CN');
    });

    it('respects the preference order', () => {
        expect(matchLocale(['en-GB', 'zh-CN'])).toBe('en');
    });

    it('falls back to English', () => {
        expect(matchLocale(['fr-FR', 'de'])).toBe('en');
        expect(matchLocale([])).toBe('en');
    });
});

describe('interpolation values', () => {
    it('accepts a value map with numbers', () => {
        const values: MessageValues = { count: 2, name: 'x' };
        expect(interpolate('{name}: {count}', values)).toBe('x: 2');
    });
});

describe('a message with interface elements inside it', () => {
    it('names every placeholder in the order the sentence does', () => {
        const message = 'The one that holds {characters}, {chats} and {worlds}. Nothing is copied.';
        expect(placeholders(message)).toEqual(['characters', 'chats', 'worlds']);
    });

    it('lets a name be a prefix of another without colliding', () => {
        // `RichMessage` orders its alternation longest first for exactly this.
        expect(placeholders('{books} and {book}')).toEqual(['books', 'book']);
    });

    it('keeps a placeholder the caller gave no element for', () => {
        expect(interpolate('{known} and {unknown}', { known: 'yes' })).toBe('yes and {unknown}');
    });
});
