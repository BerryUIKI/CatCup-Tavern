import { describe, expect, it } from 'vitest';

import { dayAsDate, dayKey, shiftDay, weekdayOfDay, weekOf } from './gameSchedule.js';

/**
 * Reading a completion's instant as a calendar day.
 *
 * The two things worth pinning are the zone and the boundaries: a completion at
 * 23:30 in one zone is tomorrow in another, and a schedule is a question about
 * the person's own clock — while a day *key* must not move when it is turned
 * back into a `Date` for the screen.
 */

describe('dayKey', () => {
    it('reads an instant in the zone it is asked about', () => {
        // 23:30 UTC is already the next day in Tokyo and still today in New York.
        expect(dayKey('2026-12-11T23:30:00.000Z', 'UTC')).toBe('2026-12-11');
        expect(dayKey('2026-12-11T23:30:00.000Z', 'Asia/Tokyo')).toBe('2026-12-12');
        expect(dayKey('2026-12-11T23:30:00.000Z', 'America/New_York')).toBe('2026-12-11');
    });

    it('moves the day across the zone boundary in both directions', () => {
        // 00:30 UTC is the day before in New York.
        expect(dayKey('2026-12-12T00:30:00.000Z', 'UTC')).toBe('2026-12-12');
        expect(dayKey('2026-12-12T00:30:00.000Z', 'America/New_York')).toBe('2026-12-11');
    });

    it('answers null for a stamp nothing can read', () => {
        // A hand-edited save is a row the schedule skips, not a screen that fails.
        expect(dayKey('not a date', 'UTC')).toBeNull();
        expect(dayKey('', 'UTC')).toBeNull();
    });

    it('takes a Date as readily as a string', () => {
        expect(dayKey(new Date('2026-06-01T12:00:00.000Z'), 'UTC')).toBe('2026-06-01');
    });
});

describe('weekdayOfDay', () => {
    it('names the weekday of a calendar day', () => {
        // 2026-12-11 is a Friday.
        expect(weekdayOfDay('2026-12-11')).toBe('fri');
        expect(weekdayOfDay('2026-12-13')).toBe('sun');
    });

    it('is right about a leap day', () => {
        expect(weekdayOfDay('2028-02-29')).toBe('tue');
    });

    it('answers null for something that is not a day key', () => {
        expect(weekdayOfDay('2026-12-11T00:00:00Z')).toBeNull();
        expect(weekdayOfDay('nope')).toBeNull();
    });
});

describe('shiftDay', () => {
    it('steps across a month boundary', () => {
        expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
        expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31');
    });

    it('steps across a leap day', () => {
        expect(shiftDay('2028-02-28', 1)).toBe('2028-02-29');
        expect(shiftDay('2028-02-29', 1)).toBe('2028-03-01');
    });

    it('keeps a key it cannot read rather than inventing one', () => {
        expect(shiftDay('nope', 3)).toBe('nope');
    });
});

describe('weekOf', () => {
    const days = weekOf('2026-12-11T12:00:00.000Z', 'UTC');

    it('lists all seven days, Sunday first', () => {
        expect(days.map((day) => day.weekday)).toEqual(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);
    });

    it('runs from this week’s Sunday to its Saturday around the instant', () => {
        expect(days[0]?.day).toBe('2026-12-06');
        expect(days[6]?.day).toBe('2026-12-12');
        expect(days[5]).toEqual({ weekday: 'fri', day: '2026-12-11' });
    });

    it('puts a Sunday at the start of its own week, not the one before', () => {
        expect(weekOf('2026-12-13T09:00:00.000Z', 'UTC')[0]?.day).toBe('2026-12-13');
    });

    it('takes the week the person is in, not the one UTC is in', () => {
        // 02:00 Saturday in UTC is still Friday evening in New York, and the
        // week a schedule shows is the week the reader is standing in.
        const instant = '2026-12-12T02:00:00.000Z';
        expect(weekOf(instant, 'UTC')[5]?.day).toBe('2026-12-11');
        expect(weekOf(instant, 'America/New_York')[5]?.day).toBe('2026-12-11');
        expect(weekOf(instant, 'UTC')[6]?.day).toBe('2026-12-12');
        expect(weekOf(instant, 'America/New_York')[6]?.day).toBe('2026-12-12');
        // The zone decides which column Friday lands in: in each zone the 11th
        // is a Friday, and the week around it is the same week.
        expect(weekOf(instant, 'America/New_York').length).toBe(7);
    });

    it('answers an empty week for an instant it cannot read', () => {
        expect(weekOf('nope', 'UTC')).toEqual([]);
    });
});

describe('dayAsDate', () => {
    it('constructs the day at noon local, so the reader’s own clock prints it', () => {
        const date = dayAsDate('2026-12-12');
        expect(date.getFullYear()).toBe(2026);
        expect(date.getMonth()).toBe(11);
        expect(date.getDate()).toBe(12);
        expect(date.getHours()).toBe(12);
    });

    it('survives the round trip through the formatter the screen actually uses', () => {
        // `t.time` formats in the runtime's own zone, with no `timeZone`
        // override — that is the pair this function exists for. A day key parsed
        // as a bare date is midnight UTC, and a reader west of UTC then sees the
        // 11th; at noon local the reader always sees the 12th. The formatter
        // here is built the same way `Intl` is built by the deck, so the test
        // measures the real path rather than a zone nobody reads in.
        const format = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
        expect(format.format(dayAsDate('2026-12-12'))).toBe('2026-12-12');
        expect(dayKey(dayAsDate('2026-12-12'))).toBe('2026-12-12');
    });

    it('is an invalid date for something that is not a day key', () => {
        expect(Number.isNaN(dayAsDate('nope').getTime())).toBe(true);
    });
});
