import type { GameEffect, GameStateDeclaration, GameStateValue } from '@catcup/shared';

import { bareKey, namespacedKey, parameterName } from './resolve.js';

/**
 * The state layer: declared values, and the only code that writes one.
 *
 * Everything that changes a game — a completed task, a dismissed one, an
 * action block from a model — produces a `GameEffect[]` and hands it here. That
 * is deliberate: one writer means one place where a value is checked against
 * its declaration, one place that clamps, and one place that can return a diff
 * for the debugger. A second writer is a second set of rules.
 *
 * **A write is atomic.** `applyEffects` computes the whole new state and either
 * returns it or throws; a caller never sees a half-applied turn. RFC 0005 is
 * explicit that this matters for a model's actions — one bad line rejects the
 * block — and the same rule is right for a task: a completion that awards
 * credits and then fails to record it is worse than one that did nothing.
 */

/** A state value, keyed by its **namespaced** name (`ex.credits`). */
export type StoredState = Record<string, GameStateValue>;

/** One key's change in one write, for the debugger and the tests. */
export interface StateChange {
    key: string;
    before: GameStateValue | undefined;
    after: GameStateValue | undefined;
}

/** Something an effect asks the interface to show, rather than to store. */
export interface Directive {
    directive: 'timer' | 'picture' | 'audio' | 'feed';
    seconds?: number;
    text?: string;
    asset?: string;
}

/** Everything one write produced. */
export interface ApplyResult {
    state: StoredState;
    changes: StateChange[];
    directives: Directive[];
    /** What a `random` effect picked, in order, so it can be shown as final. */
    picks: string[];
}

/** A write that cannot be applied, naming the effect and the reason. */
export class EffectRejectedError extends Error {
    constructor(
        readonly effectIndex: number,
        readonly reason: string,
    ) {
        super(`Effect ${effectIndex + 1}: ${reason}`);
        this.name = 'EffectRejectedError';
    }
}

/**
 * Whether a value has the shape its declaration says.
 *
 * Written by hand rather than through Zod because the message is the point: a
 * pack author gets "credits must be an integer" rather than "invalid input",
 * and the message names the key the way `state.json` declares it.
 */
export function describeType(declaration: GameStateDeclaration): string {
    if (declaration.type === 'enum' && declaration.values) {
        return `one of ${declaration.values.join(', ')}`;
    }
    const element = declaration.of ? ` of ${declaration.of}` : '';
    return declaration.type === 'set' || declaration.type === 'record'
        ? `${declaration.type}${element}`
        : declaration.type;
}

/** The default a key starts at, when the declaration names none. */
export function defaultFor(declaration: GameStateDeclaration): GameStateValue {
    switch (declaration.type) {
        case 'integer':
        case 'number':
            return declaration.default !== undefined ? Number(declaration.default) : 0;
        case 'string':
            return typeof declaration.default === 'string' ? declaration.default : '';
        case 'boolean':
            return typeof declaration.default === 'boolean' ? declaration.default : false;
        case 'enum':
            return typeof declaration.default === 'string' ? declaration.default : (declaration.values?.[0] ?? '');
        case 'set':
            return Array.isArray(declaration.default)
                ? declaration.default.filter((entry): entry is string => typeof entry === 'string')
                : [];
        case 'record':
            return declaration.default && typeof declaration.default === 'object' && !Array.isArray(declaration.default)
                ? { ...(declaration.default as Record<string, boolean>) }
                : {};
    }
}

/** Check one value against its declaration; `null` when it is valid. */
export function checkValue(key: string, declaration: GameStateDeclaration, value: unknown): string | null {
    switch (declaration.type) {
        case 'integer':
            if (typeof value !== 'number' || !Number.isInteger(value)) {
                return `${key} must be an integer`;
            }
            break;
        case 'number':
            if (typeof value !== 'number' || !Number.isFinite(value)) {
                return `${key} must be a number`;
            }
            break;
        case 'string':
            if (typeof value !== 'string') {
                return `${key} must be a string`;
            }
            break;
        case 'boolean':
            if (typeof value !== 'boolean') {
                return `${key} must be true or false`;
            }
            break;
        case 'enum':
            if (typeof value !== 'string' || !(declaration.values ?? []).includes(value)) {
                return `${key} must be ${describeType(declaration)}`;
            }
            break;
        case 'set':
            if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) {
                return `${key} must be a list of strings`;
            }
            break;
        case 'record':
            if (typeof value !== 'object' || value === null || Array.isArray(value)) {
                return `${key} must be an object`;
            }
            if (Object.values(value).some((entry) => typeof entry !== 'boolean')) {
                return `${key} must hold true or false values`;
            }
            break;
    }

    // Bounds apply to the numbers. A set has no order to be within, and a
    // record's size is not a quantity a pack declares.
    if ((declaration.type === 'integer' || declaration.type === 'number') && typeof value === 'number') {
        if (declaration.min !== undefined && value < declaration.min) {
            return `${key} is ${value}, below its minimum of ${declaration.min}`;
        }
        if (declaration.max !== undefined && value > declaration.max) {
            return `${key} is ${value}, above its maximum of ${declaration.max}`;
        }
    }
    return null;
}

/** The state a new save starts at, keyed by namespaced name. */
export function initialState(declarations: Record<string, GameStateDeclaration>, namespace: string): StoredState {
    const state: StoredState = {};
    for (const [key, declaration] of Object.entries(declarations)) {
        state[namespacedKey(key, namespace)] = defaultFor(declaration);
    }
    return state;
}

/**
 * Read a stored state, filling anything the declaration has and the file does
 * not, and reporting a value that no longer has the declared shape.
 *
 * A save is a file a person may edit, so a broken one is *reported*: the caller
 * says what is wrong rather than silently resetting, because a reset loses a
 * run and a message loses nothing.
 */
export function readState(
    stored: unknown,
    declarations: Record<string, GameStateDeclaration>,
    namespace: string,
): { state: StoredState; problems: string[] } {
    const state = initialState(declarations, namespace);
    const problems: string[] = [];
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) {
        return { state, problems: ['The save’s state is not an object.'] };
    }
    const record = stored as Record<string, unknown>;

    for (const key of Object.keys(declarations)) {
        const name = namespacedKey(key, namespace);
        if (!(name in record)) {
            continue;
        }
        const problem = checkValue(name, declarations[key]!, record[name]);
        if (problem) {
            problems.push(problem);
        } else {
            state[name] = record[name] as GameStateValue;
        }
    }

    // A key in the file that the pack no longer declares is kept: a downgrade
    // of the pack, or a hand edit, must not silently lose someone's progress.
    for (const [name, value] of Object.entries(record)) {
        if (name in state) {
            continue;
        }
        if (typeof value === 'number' && !Number.isFinite(value)) {
            continue;
        }
        if (
            typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean' ||
            Array.isArray(value) ||
            (value !== null && typeof value === 'object')
        ) {
            state[name] = value as GameStateValue;
        }
    }

    return { state, problems };
}

/** A value added to, clamped to the declaration's bounds. */
function addTo(
    key: string,
    declaration: GameStateDeclaration,
    current: GameStateValue | undefined,
    by: number,
): number {
    const base = typeof current === 'number' ? current : Number(defaultFor(declaration));
    let next = base + by;
    // `add` clamps rather than refuses: a reward past the cap is a design
    // choice the pack declared with `max`, and a currency that goes negative
    // because a cost exceeded it is a worse outcome than stopping at zero.
    if (declaration.min !== undefined) {
        next = Math.max(declaration.min, next);
    }
    if (declaration.max !== undefined) {
        next = Math.min(declaration.max, next);
    }
    if (declaration.type === 'integer') {
        next = Math.round(next);
    }
    if (!Number.isFinite(next)) {
        throw new EffectRejectedError(0, `${key} cannot be added to`);
    }
    return next;
}

/** A literal's numeric value, refusing anything that is not a number. */
function numeric(key: string, value: unknown, what: string): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
        return Number(value);
    }
    throw new EffectRejectedError(0, `${key}: ${what} must be a number`);
}

interface WriteContext {
    namespace: string;
    declarations: Record<string, GameStateDeclaration>;
    state: StoredState;
    /** Fill `$name` from a tool's parameters. */
    substitute: (value: unknown) => unknown;
    set: (key: string, value: GameStateValue | undefined) => void;
    directives: Directive[];
    picks: string[];
    rng: () => number;
    /**
     * Run a nested list's effects.
     *
     * `parent` is the index of the effect that contains them, or `null` at the
     * top level. Every failure inside reports at the parent's position: a
     * person reading "effect 2" means the dismiss, not the second line of its
     * cost, because the cost is not something they wrote on its own line.
     */
    run: (effects: readonly GameEffect[], parent: number | null) => void;
}

/**
 * Apply effects in order, producing a new state or refusing altogether.
 *
 * `params` fills `$name` references, which only a tool has: a task's effects
 * are literal, and a pack that wrote `$amount` in `onComplete` made a mistake
 * the resolver could not see, so it is refused here by name rather than written
 * as the string `"$amount"`.
 *
 * `rng` is injectable so a test can pin what `random` picks; production passes
 * `Math.random`.
 */
export function applyEffects(
    input: {
        state: StoredState;
        declarations: Record<string, GameStateDeclaration>;
        namespace: string;
        effects: readonly GameEffect[];
        /** Tool parameters, by name, already type-checked against the declaration. */
        params?: Record<string, unknown>;
    },
    rng: () => number = Math.random,
): ApplyResult {
    // A copy, so a refusal can leave the caller's state exactly as it was.
    const state: StoredState = { ...input.state };
    const changes: StateChange[] = [];
    const directives: Directive[] = [];
    const picks: string[] = [];

    const substitute = (value: unknown): unknown => {
        const name = parameterName(value);
        if (name === null) {
            return value;
        }
        if (!input.params || !(name in input.params)) {
            throw new EffectRejectedError(0, `"$${name}" is not a parameter of this tool`);
        }
        return input.params[name];
    };

    const set = (key: string, next: GameStateValue | undefined): void => {
        const before = state[key];
        if (next === undefined) {
            delete state[key];
        } else {
            state[key] = next;
        }
        // A key written twice in one block shows one row with the value it had
        // and the value it ended with; two rows for one key is noise.
        const existing = changes.find((change) => change.key === key);
        if (existing) {
            existing.after = next;
        } else {
            changes.push({ key, before, after: next });
        }
    };

    const ctx: WriteContext = {
        namespace: input.namespace,
        declarations: input.declarations,
        state,
        substitute,
        set,
        directives,
        picks,
        rng,
        // The cost of a `dismiss` runs against the same collectors, which is
        // what makes it part of the same atomic write as the effects around it.
        run: (effects, parent) => runEffects(effects, parent, ctx),
    };

    runEffects(input.effects, null, ctx);
    return { state, changes, directives, picks };
}

function runEffects(effects: readonly GameEffect[], parent: number | null, ctx: WriteContext): void {
    for (const [offset, effect] of effects.entries()) {
        const index = parent ?? offset;
        try {
            applyOne(effect, index, ctx);
        } catch (error) {
            if (error instanceof EffectRejectedError) {
                throw new EffectRejectedError(index, error.reason);
            }
            throw error;
        }
    }
}

function applyOne(effect: GameEffect, index: number, ctx: WriteContext): void {
    const { declarations, namespace, substitute, set } = ctx;

    if (effect.kind === 'directive') {
        if (!effect.directive) {
            throw new EffectRejectedError(index, 'a directive effect needs to say what to show');
        }
        // A directive's fields may name a parameter too: the tool that says
        // how long a countdown is has nowhere else to put the number.
        const seconds =
            effect.seconds === undefined ? undefined : numeric('seconds', substitute(effect.seconds), 'seconds');
        ctx.directives.push({
            directive: effect.directive,
            ...(seconds !== undefined ? { seconds: Math.round(seconds) } : {}),
            ...(typeof effect.text === 'string' ? { text: String(substitute(effect.text)) } : {}),
            ...(typeof effect.asset === 'string' ? { asset: String(substitute(effect.asset)) } : {}),
        });
        return;
    }

    if (effect.kind === 'random') {
        const separator = effect.separator ?? ';';
        const options = (effect.from ?? '')
            .split(separator)
            .map((option) => option.trim())
            .filter(Boolean);
        if (options.length === 0) {
            throw new EffectRejectedError(index, 'a random effect needs something to pick from');
        }
        // Clamped rather than refused: an `rng` that returns exactly 1 (a test
        // stub, or a poor generator) should pick the last option, not throw.
        const pick = options[Math.min(options.length - 1, Math.max(0, Math.floor(ctx.rng() * options.length)))]!;
        ctx.picks.push(pick);
        return;
    }

    if (effect.kind === 'dismiss') {
        // The cost is applied here; the *task* ending is the caller's business,
        // because only a task has one to end.
        ctx.run(effect.cost ?? [], index);
        return;
    }

    const rawKey = effect.key;
    if (!rawKey) {
        throw new EffectRejectedError(index, `a ${effect.kind} effect needs a key`);
    }
    const bare = bareKey(rawKey, namespace);
    if (bare === null) {
        throw new EffectRejectedError(index, `"${rawKey}" is outside this pack's namespace "${namespace}"`);
    }
    const declaration = declarations[bare];
    if (!declaration) {
        throw new EffectRejectedError(index, `"${bare}" is not declared in state.json`);
    }
    const key = namespacedKey(bare, namespace);
    const current = ctx.state[key];

    if (effect.kind === 'list') {
        if (declaration.type !== 'set') {
            throw new EffectRejectedError(index, `${bare} is a ${declaration.type}, not a set`);
        }
        const value = substitute(effect.value);
        if (typeof value !== 'string') {
            throw new EffectRejectedError(index, `${bare} holds strings`);
        }
        const entries = Array.isArray(current) ? current : [];
        if (effect.op === 'append') {
            set(key, entries.includes(value) ? entries : [...entries, value]);
        } else if (effect.op === 'remove') {
            set(
                key,
                entries.filter((entry) => entry !== value),
            );
        } else {
            throw new EffectRejectedError(index, 'a list effect needs op "append" or "remove"');
        }
        return;
    }

    // `state`
    switch (effect.op) {
        case 'add': {
            if (declaration.type !== 'integer' && declaration.type !== 'number') {
                throw new EffectRejectedError(index, `${bare} is a ${declaration.type}, so it cannot be added to`);
            }
            const by = numeric(bare, substitute(effect.by), 'by');
            set(key, addTo(bare, declaration, current, by));
            return;
        }
        case 'set': {
            const value = substitute(effect.value ?? effect.by);
            const problem = checkValue(bare, declaration, value);
            if (problem) {
                throw new EffectRejectedError(index, problem);
            }
            set(key, value as GameStateValue);
            return;
        }
        case 'toggle': {
            if (declaration.type !== 'boolean') {
                throw new EffectRejectedError(index, `${bare} is a ${declaration.type}, so it cannot be toggled`);
            }
            set(key, current !== true);
            return;
        }
        default:
            throw new EffectRejectedError(index, 'a state effect needs op "add", "set" or "toggle"');
    }
}
