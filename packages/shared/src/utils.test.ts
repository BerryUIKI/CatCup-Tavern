import { describe, expect, it } from 'vitest';

import { errorMessage } from './utils.js';

/**
 * A failed request has to say something a person can act on.
 *
 * Undici reports every network failure as `TypeError: fetch failed` and keeps
 * the reason in `cause`, so a run record that stored `error.message` alone read
 * "fetch failed" beside every chapter — true, and useless. These pin the
 * unwrapping, and the cases where there is nothing to unwrap.
 */
describe('errorMessage', () => {
    it('appends the cause a failed fetch hid', () => {
        const error = new TypeError('fetch failed', {
            cause: Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:11434'), { code: 'ECONNREFUSED' }),
        });
        expect(errorMessage(error)).toBe('fetch failed: connect ECONNREFUSED 127.0.0.1:11434');
    });

    it('leaves a plain error alone', () => {
        expect(errorMessage(new Error('HTTP 500 from Ollama'))).toBe('HTTP 500 from Ollama');
    });

    it('does not repeat a cause the message already carries', () => {
        const error = new Error('connect ECONNREFUSED 127.0.0.1:11434', {
            cause: new Error('connect ECONNREFUSED 127.0.0.1:11434'),
        });
        expect(errorMessage(error)).toBe('connect ECONNREFUSED 127.0.0.1:11434');
    });

    it('ignores a cause that is not an error', () => {
        const error = new TypeError('fetch failed', { cause: 'socket closed' });
        expect(errorMessage(error)).toBe('fetch failed');
    });

    it('takes a string as it is, and names the rest', () => {
        expect(errorMessage('the run failed')).toBe('the run failed');
        expect(errorMessage(42)).toBe('Unknown error');
    });
});
