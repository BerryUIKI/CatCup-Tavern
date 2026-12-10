import { type GameEntity, type GameStateDeclaration, type GameTool, gameOf } from '@catcup/shared';
import { getPack } from '../storage/gamePacks.js';
import { readSaveRecord, readSaveState } from '../storage/gameSaves.js';
import type { StoredState } from './state.js';

/**
 * A chat's game, as one generation needs it.
 *
 * A chat is part of a game by one key in its header — `game.gameId` — and the
 * run that key names holds the state the turn will change. Reading it here,
 * once per request, is deliberate: the prompt needs the tools, the reply needs
 * the state, and both have to be the same read or a turn could be built from
 * one state and applied to another.
 *
 * An absent key, a save that no longer exists and a pack that is not installed
 * all answer `null`. A chat that lost its game is an ordinary chat again, which
 * is the least surprising thing to do with it — and the alternative, refusing
 * the reply because a pack was uninstalled, punishes the conversation for a
 * decision the person made about a game.
 */
export interface GameTurnContext {
    gameId: string;
    tools: Record<string, GameTool>;
    declarations: Record<string, GameStateDeclaration>;
    namespace: string;
    state: StoredState;
    entities: GameEntity[];
}

export async function readGameTurn(
    metadata: Record<string, unknown> | null | undefined,
): Promise<GameTurnContext | null> {
    const binding = gameOf(metadata);
    if (!binding) {
        return null;
    }

    const record = await readSaveRecord(binding.gameId);
    if (!record) {
        return null;
    }

    const pack = await getPack(record.packId);
    if (!pack) {
        return null;
    }

    // `readSaveState` reads the file through the pack's declarations, so a
    // save edited by hand is reported rather than trusted; the turn applies to
    // the values that were read and nothing else.
    const current = await readSaveState(binding.gameId);
    if (!current) {
        return null;
    }
    const { state } = current;

    return {
        gameId: binding.gameId,
        tools: pack.tools,
        declarations: pack.state,
        namespace: pack.namespace,
        state,
        entities: pack.content.flatMap((file) => file.body.entities),
    };
}
