import { describe, expect, it } from 'vitest';

import { compareVersions, engineRefusal, parseVersion } from './engine.js';

/**
 * `engine.min`, which is the one place a pack can refuse to install because the
 * host is too old. RFC 0007 asks for both versions in the message, so the
 * message is what these hold.
 */
describe('parseVersion', () => {
    it('reads three dotted numbers', () => {
        expect(parseVersion('0.5.1')).toEqual([0, 5, 1]);
        expect(parseVersion('12.0.34')).toEqual([12, 0, 34]);
    });

    it('refuses anything it would have to guess at', () => {
        for (const version of ['0.5', 'v0.5.1', '0.6.0-rc1', '0.6.0+build', '', 'newest']) {
            expect(parseVersion(version), version).toBeNull();
        }
    });
});

describe('compareVersions', () => {
    it('orders by each part in turn', () => {
        expect(compareVersions([0, 5, 1], [0, 5, 2])).toBeLessThan(0);
        expect(compareVersions([0, 6, 0], [0, 5, 9])).toBeGreaterThan(0);
        expect(compareVersions([1, 0, 0], [0, 9, 9])).toBeGreaterThan(0);
        expect(compareVersions([0, 5, 1], [0, 5, 1])).toBe(0);
    });
});

describe('engineRefusal', () => {
    it('allows a pack that names no minimum', () => {
        expect(engineRefusal(undefined, '0.5.1')).toBeNull();
        expect(engineRefusal({}, '0.5.1')).toBeNull();
    });

    it('allows a pack this build meets or beats', () => {
        expect(engineRefusal({ min: '0.5.1' }, '0.5.1')).toBeNull();
        expect(engineRefusal({ min: '0.4.0' }, '0.5.1')).toBeNull();
    });

    it('refuses one that needs a newer host, naming both versions', () => {
        const refusal = engineRefusal({ min: '0.7.0' }, '0.5.1');
        expect(refusal).toContain('0.7.0');
        expect(refusal).toContain('0.5.1');
    });

    it('refuses a version it cannot compare rather than assuming it is fine', () => {
        const refusal = engineRefusal({ min: '0.6.0-rc1' }, '0.5.1');
        expect(refusal).toContain('0.6.0-rc1');
    });
});
