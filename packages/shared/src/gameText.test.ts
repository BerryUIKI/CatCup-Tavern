import { describe, expect, it } from 'vitest';

import { type GameTextContext, interpolateGameText } from './gameText.js';

/**
 * `$name` in rendered text (RFC 0008 §3.2). Two properties matter and each has
 * its own reason: a declared value **replaces** its placeholder, and anything
 * undeclared **stays as written** — text that vanishes because a key was
 * removed is worse than text that shows a stub.
 */

const state = {
    'ex.credits': 120,
    'ex.mood': 'warm',
    'ex.owned': ['cage-s', 'leash'],
    'ex.flags': { quiet: true },
    'ex.empty': '',
};

const context: GameTextContext = { state, namespace: 'ex' };
const task = { seconds: 30, count: 4, bpm: 90, beats: 16 };

describe('interpolateGameText', () => {
    it('reads a state key by its bare name', () => {
        expect(interpolateGameText('You have $credits credits.', context)).toBe('You have 120 credits.');
    });

    it('writes a set as a list and a record as JSON', () => {
        expect(interpolateGameText('Owned: $owned.', context)).toBe('Owned: cage-s, leash.');
        expect(interpolateGameText('Flags: $flags', context)).toBe('Flags: {"quiet":true}');
    });

    it('reads a task number, including the prose aliases', () => {
        expect(interpolateGameText('Hold for $seconds seconds.', { ...context, task })).toBe('Hold for 30 seconds.');
        expect(interpolateGameText('Hold for $duration seconds.', { ...context, task })).toBe('Hold for 30 seconds.');
        expect(interpolateGameText('Do it $times times.', { ...context, task })).toBe('Do it 4 times.');
        expect(interpolateGameText('$bpm bpm, $beats beats.', { ...context, task })).toBe('90 bpm, 16 beats.');
    });

    it('resolves less inside another entity’s text', () => {
        // `$seconds` is a state key or nothing here: the task whose field it
        // would be is not in scope.
        expect(interpolateGameText('Hold for $seconds seconds.', context)).toBe('Hold for $seconds seconds.');
        expect(interpolateGameText('$credits', context)).toBe('120');
    });

    it('leaves an unknown placeholder exactly as written', () => {
        expect(interpolateGameText('Give me $nonsense now.', context)).toBe('Give me $nonsense now.');
        expect(interpolateGameText('Hold for $seconds seconds.', context)).toBe('Hold for $seconds seconds.');
    });

    it('leaves ordinary money alone', () => {
        expect(interpolateGameText('It costs $5 or $USD, not $credits.', context)).toBe(
            'It costs $5 or $USD, not 120.',
        );
    });

    it('does not treat a key, a declaration or a task field as a template in itself', () => {
        // A value that happens to contain `$` is not re-expanded: one pass, no recursion.
        expect(interpolateGameText('$empty!', context)).toBe('!');
        expect(interpolateGameText('$credits', { state: { 'ex.credits': '$other' }, namespace: 'ex' })).toBe('$other');
    });

    it('returns text with no placeholder untouched', () => {
        const text = 'Nothing to fill here.';
        expect(interpolateGameText(text, context)).toBe(text);
    });
});
