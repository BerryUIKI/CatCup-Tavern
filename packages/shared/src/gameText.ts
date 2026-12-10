import type { GameTaskDefinition } from './schemas/game.js';

/**
 * `$name` placeholders in the text a pack writes for the screen.
 *
 * A task's `label`, `prompt` and `steps`, and an entity's `description`, are
 * templates: "hold it for $seconds seconds", "you have $credits credits". The
 * substitution happens **when the text is rendered**, never in the file, so one
 * declaration serves every save and a value that changes mid-run changes the
 * sentence with it (RFC 0008 §3.2).
 *
 * Two sources, nearest first:
 *
 * 1. **The task's own numbers.** Inside a task's text, `$seconds`, `$count`,
 *    `$bpm` and `$beats` are the fields of that task, with `$duration` and
 *    `$times` as the prose names for the same two. This is what lets one
 *    template serve forty practices of different lengths, and it is the only
 *    source that can shadow a state key — the field belongs to the very task
 *    whose sentence it is.
 * 2. **The save's state.** `$credits` is the key `credits` as `state.json`
 *    declares it, stored under `<namespace>.credits`. A pack's constants are
 *    state keys with a `default` that nothing writes, so a fixed string needs
 *    no third source.
 *
 * **An unknown `$name` renders literally.** There is no refusal and no escaping:
 * text never disappears because a key was removed, and prose that happens to
 * carry a dollar figure — "$5", "$USD" — stays prose. A name starts with a
 * letter or an underscore and carries only letters, digits and `_`, so a hyphen
 * after a placeholder is punctuation rather than part of its name: "$credits-credit"
 * is `credits` followed by "-credit". A state key with a hyphen in it therefore
 * cannot be written inline; use `_` in key names, which is the convention the
 * files already follow.
 *
 * This module holds no declarations and no schema: interpolation reads values,
 * so a caller that has the state (the browser's bundle, the server's prompt)
 * can render the same text without a second copy of the rules.
 */

/** What a rendered string may read from. */
export interface GameTextContext {
    /** The save's state, keyed by its **namespaced** name (`ex.credits`). */
    state: Readonly<Record<string, unknown>>;
    /** The pack's namespace, which prefixes every key in `state`. */
    namespace: string;
    /**
     * The task whose text this is, when it is a task's. Omitted for an entity's
     * description, where only the save's state resolves.
     */
    task?: Pick<GameTaskDefinition, 'seconds' | 'count' | 'bpm' | 'beats'> | undefined;
}

/** `$name`: a letter or underscore, then letters, digits or `_`. No hyphen. */
const PLACEHOLDER = /\$([A-Za-z_][A-Za-z0-9_]*)/g;

/**
 * The task field a prose name reads, when it reads one.
 *
 * `duration` and `times` are the words a sentence actually uses; `seconds` and
 * `count` are what the file calls the same numbers. Both work, because an
 * author writing a template should not have to know which one the schema
 * chose — and both are aliases of one value, never two.
 */
const TASK_NUMBERS: Record<string, 'seconds' | 'count' | 'bpm' | 'beats'> = {
    seconds: 'seconds',
    duration: 'seconds',
    count: 'count',
    times: 'count',
    bpm: 'bpm',
    beats: 'beats',
};

/**
 * How a stored value is written into a sentence; `null` when there is nothing
 * to write, which is what keeps an unknown placeholder literal.
 *
 * A set joins with ", " because that is how a list reads inside prose; a record
 * has no sentence form and is written as JSON, which is at least the truth.
 */
export function renderStateValue(value: unknown): string | null {
    if (value === undefined || value === null) {
        return null;
    }
    if (Array.isArray(value)) {
        return value.map((entry) => String(entry)).join(', ');
    }
    if (typeof value === 'object') {
        return JSON.stringify(value);
    }
    return String(value);
}

/** Fill every `$name` in `text`, leaving the ones nothing declares as written. */
export function interpolateGameText(text: string, context: GameTextContext): string {
    if (!text.includes('$')) {
        return text;
    }
    return text.replace(PLACEHOLDER, (match, name: string) => {
        const field = TASK_NUMBERS[name];
        const fromTask = field && context.task ? renderStateValue(context.task[field]) : null;
        if (fromTask !== null) {
            return fromTask;
        }
        return renderStateValue(context.state[`${context.namespace}.${name}`]) ?? match;
    });
}
