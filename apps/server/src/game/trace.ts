import type { GameStateValue } from '@catcup/shared';

import type { ActionRejection, ValidationFailure } from './actions.js';
import type { StateChange } from './state.js';

/**
 * The debugger's record of one turn, kept in memory only.
 *
 * RFC 0006 §`The developer panel` is the shape: what the model proposed, what
 * was rejected and why, and what the state did. Holding it here rather than on
 * disk is that document's retention rule — a trace contains the model's reading
 * of the player's state, and storing it would create a second, unmanaged copy of
 * the conversation.
 *
 * One entry per chat, replaced each turn: the question the panel answers is
 * "what happened just now", not "what happened at 4pm".
 */

export interface TurnTrace {
    /** When the turn finished, ISO. */
    at: string;
    /** The chat this turn belongs to. */
    chatId: string;
    /** The save the chat is playing, when it is playing one. */
    gameId: string | null;
    /** Every line the block proposed, accepted or not. */
    proposed: string[];
    /** Lines the block parser could not read. */
    unreadable: ActionRejection[];
    /** Lines the pack's declarations refused. */
    rejected: ValidationFailure[];
    /** The tools that were applied, in order. */
    applied: string[];
    /** What each one changed. */
    changes: StateChange[];
    /** What a `random` effect picked, so a roll can be checked. */
    picks: string[];
    /** True when the block never closed. */
    truncated: boolean;
    /** A whole-block refusal that was not a line's fault. */
    refusal?: string;
}

/**
 * One trace per chat.
 *
 * A `Map` is enough: the process is single-user, the entries are small, and a
 * profile switch replaces the scope rather than the process — so the map is
 * cleared on a switch by the caller that knows one happened.
 */
const traces = new Map<string, TurnTrace>();

/** The key a trace is stored under: a chat is the unit a person is looking at. */
function traceKey(chatId: string): string {
    return chatId;
}

export function recordTrace(trace: TurnTrace): void {
    traces.set(traceKey(trace.chatId), trace);
}

export function readTrace(chatId: string): TurnTrace | null {
    return traces.get(traceKey(chatId)) ?? null;
}

/** Drop one chat's trace, and everything when a profile changes underneath. */
export function clearTraces(chatId?: string): void {
    if (chatId === undefined) {
        traces.clear();
        return;
    }
    traces.delete(traceKey(chatId));
}

/** A state value rendered for a trace line, so a diff reads in a toast or a panel. */
export function traceValue(value: GameStateValue | undefined): string {
    if (value === undefined) {
        return '—';
    }
    return Array.isArray(value) || typeof value === 'object' ? JSON.stringify(value) : String(value);
}
