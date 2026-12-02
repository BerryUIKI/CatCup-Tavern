export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * A sentence about what went wrong, including what a failed `fetch` hid.
 *
 * Undici reports every network failure as `TypeError: fetch failed` and puts the
 * real reason — `connect ECONNREFUSED 127.0.0.1:11434`, a DNS failure, a bad
 * URL — in `cause`. A person reading "fetch failed" in a run record has been
 * told nothing they can act on, so the cause is appended when it says something
 * the message does not already.
 */
export function errorMessage(error: unknown): string {
    if (typeof error === 'string') {
        return error;
    }
    if (!(error instanceof Error)) {
        return 'Unknown error';
    }

    const cause = error.cause instanceof Error ? error.cause.message.trim() : '';
    if (!cause || error.message.includes(cause)) {
        return error.message;
    }
    return `${error.message}: ${cause}`;
}

export function formatTimestamp(value: number | string | Date = Date.now()): string {
    const date = value instanceof Date ? value : new Date(value);
    return date.toLocaleString('en-US', { hour12: false });
}

export function uniqueName(base: string, exists: (candidate: string) => boolean): string {
    if (!exists(base)) {
        return base;
    }
    for (let index = 2; index < 10000; index += 1) {
        const candidate = `${base} (${index})`;
        if (!exists(candidate)) {
            return candidate;
        }
    }
    return `${base} (${Date.now()})`;
}
