import { type GameTaskKind, type GameTaskProgress, gameTaskProgressSchema } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { elapsedSeconds, holdsProgress, resumedProgress, resumes, runsTimer } from './gameProgress.js';

/**
 * The one rule a resumed task has: the server's timestamp is the clock.
 *
 * Every case here is a way a save could otherwise lose a half-read counter or a
 * half-run timer — a reload, a hand-edited start time, a pack that renamed the
 * task — and what the runner and the completion route must agree on.
 */

const START = '2026-12-11T10:00:00.000Z';
const at = (seconds: number) => Date.parse(START) + seconds * 1000;

const task = (kind: GameTaskKind, fields: Record<string, unknown> = {}) => ({
    id: 'hold',
    kind,
    label: 'Hold',
    onComplete: [],
    dismissCost: [],
    ...fields,
});

describe('which kinds keep progress', () => {
    it('gives a clock to the two timed kinds only', () => {
        expect(runsTimer(task('duration'))).toBe(true);
        expect(runsTimer(task('timed'))).toBe(true);
        expect(runsTimer(task('counter'))).toBe(false);
    });

    it('resumes everything but instant, including a rhythm still to land', () => {
        expect(holdsProgress(task('counter'))).toBe(true);
        expect(holdsProgress(task('sequence'))).toBe(true);
        // `instant` has nothing to keep, so a record for one is a stale file.
        expect(holdsProgress(task('instant'))).toBe(false);
    });
});

describe('elapsedSeconds', () => {
    it('measures from the saved start, not from a client claim', () => {
        expect(elapsedSeconds({ startedAt: START }, at(90))).toBe(90);
    });

    it('never goes negative when the machine clock moved backwards', () => {
        expect(elapsedSeconds({ startedAt: START }, at(-30))).toBe(0);
    });

    it('reads an unreadable timestamp as nothing has happened', () => {
        expect(elapsedSeconds({ startedAt: 'yesterday-ish' }, at(10))).toBe(0);
    });
});

describe('resumes', () => {
    const record: GameTaskProgress = { taskId: 'hold', startedAt: START };

    it('matches the task the record names', () => {
        expect(resumes(record, task('duration'))).toBe(true);
        expect(resumes(record, { id: 'other', kind: 'duration' })).toBe(false);
    });

    it('leaves an instant task with nothing to restore', () => {
        expect(resumes(record, task('instant'))).toBe(false);
    });

    it('treats an absent record as no progress', () => {
        expect(resumes(null, task('duration'))).toBe(false);
        expect(resumes(undefined, task('counter'))).toBe(false);
    });
});

describe('resumedProgress', () => {
    it('clamps a running clock to the declared duration', () => {
        const hold = task('duration', { seconds: 30 });
        expect(resumedProgress({ taskId: 'hold', startedAt: START }, hold, at(12))).toEqual({
            elapsed: 12,
            count: 0,
            step: 0,
        });
        // A reload an hour later shows a finished timer, not one past its end.
        expect(resumedProgress({ taskId: 'hold', startedAt: START }, hold, at(3600)).elapsed).toBe(30);
    });

    it('restores a counter tally and a sequence place', () => {
        expect(
            resumedProgress({ taskId: 'hold', startedAt: START, count: 4 }, task('counter', { count: 10 }), at(0))
                .count,
        ).toBe(4);
        expect(
            resumedProgress(
                { taskId: 'hold', startedAt: START, step: 2 },
                task('sequence', { steps: ['a', 'b', 'c'] }),
                at(0),
            ).step,
        ).toBe(2);
    });

    it('clamps a record the pack has since shrunk', () => {
        const smaller = task('counter', { count: 3 });
        expect(resumedProgress({ taskId: 'hold', startedAt: START, count: 9 }, smaller, at(0)).count).toBe(3);
        const twoSteps = task('sequence', { steps: ['a', 'b'] });
        expect(resumedProgress({ taskId: 'hold', startedAt: START, step: 5 }, twoSteps, at(0)).step).toBe(1);
    });
});

describe('gameTaskProgressSchema', () => {
    it('accepts a record with only what a timer needs', () => {
        const parsed = gameTaskProgressSchema.parse({ taskId: 'hold', startedAt: START });
        expect(parsed).toEqual({ taskId: 'hold', startedAt: START });
    });

    it('refuses a record with no task', () => {
        expect(gameTaskProgressSchema.safeParse({ startedAt: START }).success).toBe(false);
    });
});
