import { GAME_WEEKDAYS, type GameWeekday } from './schemas/game.js';

/**
 * Which calendar day a completed task was completed on.
 *
 * A completion is an **instant** — the server's ISO stamp — and a schedule asks
 * a wall-clock question: which Monday was that, and is it this week's? The
 * answer depends on the zone the person is reading in, so every function here
 * takes one, defaulting to the runtime's own; the browser passes nothing and
 * gets the zone its clock is set to.
 *
 * The arithmetic is on `YYYY-MM-DD` keys rather than on `Date` offsets, because
 * a day is not always 24 hours: a key is already the zone's answer, and adding a
 * day to a key is the plain calendar step a week grid needs. Noon, midnight and
 * the hour that does not exist are all the same day here.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const formatters = new Map<string, Intl.DateTimeFormat>();

function dayFormatter(timeZone: string | undefined): Intl.DateTimeFormat {
    const key = timeZone ?? '';
    let format = formatters.get(key);
    if (!format) {
        format = new Intl.DateTimeFormat('en-CA', {
            ...(timeZone ? { timeZone } : {}),
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        });
        formatters.set(key, format);
    }
    return format;
}

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

/**
 * The `YYYY-MM-DD` day an instant fell on in a zone, or `null` when its time
 * cannot be read —
 *
 * `null` rather than an exception because the input is a file a person may edit:
 * a completion with a broken `at` is a row the schedule skips, not a screen that
 * fails to paint.
 */
export function dayKey(value: Date | string, timeZone?: string): string | null {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return null;
    }
    const parts = dayFormatter(timeZone).formatToParts(date);
    const get = (type: Intl.DateTimeFormatPartTypes): string => parts.find((part) => part.type === type)?.value ?? '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    return year && month && day ? `${year}-${month}-${day}` : null;
}

/** One column of a week: its weekday and the calendar day it names. */
export interface ScheduleDay {
    weekday: GameWeekday;
    /** `YYYY-MM-DD`, in the zone the week was asked for. */
    day: string;
}

/**
 * The weekday a day names.
 *
 * A weekday is a property of a calendar date rather than of a clock, so this is
 * plain `Date.UTC` arithmetic on the key: 1970-01-01 was a Thursday everywhere.
 */
export function weekdayOfDay(day: string): GameWeekday | null {
    const match = DAY.exec(day);
    if (!match) {
        return null;
    }
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return GAME_WEEKDAYS[date.getUTCDay()] ?? null;
}

/** A day key moved by whole days, which is what a week is made of. */
export function shiftDay(day: string, offset: number): string {
    const match = DAY.exec(day);
    if (!match) {
        return day;
    }
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + offset));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/**
 * A day key as a `Date` an interface can format in the reader's own zone.
 *
 * Noon, not midnight: `new Date('2026-12-12')` is midnight **UTC**, and the
 * deck's formatter paints in the runtime's own zone, so a reader west of UTC
 * sees the 11th in a column headed the 12th. A local noon is the same calendar
 * day in the zone the formatter reads it in, whatever that zone is.
 */
export function dayAsDate(day: string): Date {
    const match = DAY.exec(day);
    if (!match) {
        return new Date(Number.NaN);
    }
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

/**
 * The seven days of the week an instant is in, Sunday first.
 *
 * Sunday first matches the order `GAME_WEEKDAYS` declares, which is what a pack
 * writes its `days` against; which day a person's week *starts* on is a locale
 * habit, and a schedule that lists all seven in a fixed order loses nothing to
 * it. The week is the calendar week around the instant, not a rolling seven
 * days: "this Monday" means Monday, not eight days ago.
 */
export function weekOf(value: Date | string = new Date(), timeZone?: string): ScheduleDay[] {
    const day = dayKey(value, timeZone);
    if (!day) {
        return [];
    }
    const weekday = weekdayOfDay(day);
    if (!weekday) {
        return [];
    }
    const start = shiftDay(day, -GAME_WEEKDAYS.indexOf(weekday));
    return GAME_WEEKDAYS.map((name, offset) => ({ weekday: name, day: shiftDay(start, offset) }));
}
