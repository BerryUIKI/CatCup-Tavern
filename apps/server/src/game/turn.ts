import type { GameTool } from '@catcup/shared';

import { parseActions, validateActions } from './actions.js';
import { applyEffects, type StateChange, type StoredState } from './state.js';
import { recordTrace, type TurnTrace } from './trace.js';

/**
 * One turn's action block, from reply text to applied state.
 *
 * The order is fixed by RFC 0005 and every step matters:
 *
 * 1. the block is stripped from the text that gets stored and shown;
 * 2. each line is checked against the pack's declarations;
 * 3. only then are effects applied, in order, **in one state write**;
 * 4. one rejected line rejects the whole block — the reply is stored unchanged
 *    with no actions, because a half-applied turn is worse than an ignored one;
 * 5. a rejection is recorded for the debugger and never reaches the chat.
 *
 * Nothing here throws for a bad reply. A model that ignores the format, writes
 * half a block or names a tool that does not exist is a quality problem, not a
 * server fault, and the reply is still the reply.
 */

export interface ApplyTurnInput {
    reply: string;
    tools: Record<string, GameTool>;
    state: StoredState;
    declarations: Parameters<typeof applyEffects>[0]['declarations'];
    namespace: string;
    /** The save whose state this turn changes; `null` when the chat is not a game. */
    gameId: string;
    chatId: string;
}

export interface ApplyTurnResult {
    /** The reply with the block removed. This is what gets stored. */
    prose: string;
    /** Whether any state changed. */
    applied: boolean;
    /** The new state, or the input state when nothing applied. */
    state: StoredState;
    /** The diff of what one write changed. */
    changes: StateChange[];
    /** Directives the applied effects asked for. */
    directives: ReturnType<typeof applyEffects>['directives'];
    /** What a `random` effect picked. */
    picks: string[];
    /** What the message stores under `extra.game`, or `null` when there is none. */
    extra: { actions: string[]; changes: StateChange[] } | null;
    /** What the player should see when the block was refused. */
    refusal: { reason: string } | null;
    trace: TurnTrace;
}

/**
 * Read, check and apply one reply's block.
 *
 * A chat that is not playing a game still has its block stripped and its trace
 * recorded — the model was given the instruction only when the chat had a game,
 * but a reply can carry a block anyway, and storing sentinels in a log is worse
 * than discarding them.
 */
export function applyTurn(input: ApplyTurnInput): ApplyTurnResult {
    const parsed = parseActions(input.reply);
    const at = new Date().toISOString();

    const baseTrace: TurnTrace = {
        at,
        chatId: input.chatId,
        gameId: input.gameId,
        proposed: parsed.actions.map((action) => action.line),
        unreadable: parsed.rejections,
        rejected: [],
        applied: [],
        changes: [],
        picks: [],
        truncated: parsed.truncated,
    };

    if (!parsed.sawBlock || parsed.actions.length === 0) {
        // No usable block: the prose is the reply, and nothing changes. The
        // turn is still recorded, because "the model wrote to the player and
        // proposed nothing" is half of what the debugger is for — a trace that
        // appears only on a failure makes a working turn look like no turn.
        recordTrace(
            parsed.rejections.length > 0
                ? { ...baseTrace, refusal: 'The block had no readable action lines.' }
                : baseTrace,
        );
        return {
            prose: parsed.prose,
            applied: false,
            state: input.state,
            changes: [],
            directives: [],
            picks: [],
            extra: null,
            refusal: parsed.rejections.length > 0 ? { reason: 'The block had no readable action lines.' } : null,
            trace: baseTrace,
        };
    }

    // An unreadable line already refuses the block; checking the rest would
    // only produce a list nobody acts on.
    if (parsed.rejections.length > 0) {
        const trace = { ...baseTrace, refusal: 'A line in the block could not be read.' };
        recordTrace(trace);
        return {
            prose: parsed.prose,
            applied: false,
            state: input.state,
            changes: [],
            directives: [],
            picks: [],
            extra: null,
            refusal: { reason: trace.refusal },
            trace,
        };
    }

    const checked = validateActions(parsed.actions, input.tools);
    if ('failures' in checked) {
        const trace = { ...baseTrace, rejected: checked.failures, refusal: 'An action did not match its tool.' };
        recordTrace(trace);
        return {
            prose: parsed.prose,
            applied: false,
            state: input.state,
            changes: [],
            directives: [],
            picks: [],
            extra: null,
            refusal: { reason: trace.refusal },
            trace,
        };
    }

    const effects = checked.accepted.map((action) => {
        const tool = input.tools[action.tool];
        if (!tool) {
            throw new Error(`Tool ${action.tool} disappeared during validation`);
        }
        return {
            effect: tool.effect,
            params: action.params,
        };
    });

    // Each action's effect goes through `applyEffects` — the one writer — and
    // they chain: every call takes the state the previous one returned. A
    // failure at any of them returns the input state, so the caller writes
    // nothing and no turn is ever half-applied.
    let state = input.state;
    const changes: StateChange[] = [];
    const directives: ReturnType<typeof applyEffects>['directives'] = [];
    const picks: string[] = [];
    try {
        for (const entry of effects) {
            const result = applyEffects({
                state,
                declarations: input.declarations,
                namespace: input.namespace,
                effects: [entry.effect],
                params: entry.params,
            });
            state = result.state;
            changes.push(...result.changes);
            directives.push(...result.directives);
            picks.push(...result.picks);
        }
    } catch (error) {
        const trace = {
            ...baseTrace,
            refusal: error instanceof Error ? error.message : 'The actions could not be applied.',
        };
        recordTrace(trace);
        return {
            prose: parsed.prose,
            applied: false,
            state: input.state,
            changes: [],
            directives: [],
            picks: [],
            extra: null,
            refusal: { reason: trace.refusal },
            trace,
        };
    }

    const applied = changes.length > 0 || directives.length > 0 || picks.length > 0;
    const trace: TurnTrace = {
        ...baseTrace,
        applied: checked.accepted.map((action) => action.tool),
        changes,
        picks,
    };
    recordTrace(trace);

    return {
        prose: parsed.prose,
        applied,
        state,
        changes,
        directives,
        picks,
        extra: applied ? { actions: checked.accepted.map((action) => action.line), changes } : null,
        refusal: null,
        trace,
    };
}
