import type { GameEntity, GameStateDeclaration, GameTaskDefinition, GameTool } from '@catcup/shared';
import { describe, expect, it } from 'vitest';

import { actionInstruction, gameStateInstruction, parseActionLine, parseActions, validateActions } from './actions.js';
import { initialState } from './state.js';
import { clearTraces, readTrace } from './trace.js';
import { applyTurn } from './turn.js';

/**
 * The sentinel block, which is how a model changes a game without tool calling.
 *
 * Two properties are load-bearing and each is tested for its own reason: the
 * parser **never throws** (an action block must not be able to fail a reply),
 * and a malformed or unvalidated line **refuses the whole block** (a
 * half-applied turn is worse than an ignored one). Truncation is the one case
 * that is neither: the lines before the cut are complete and are applied.
 */

const TOOLS: Record<string, GameTool> = {
    add_credits: {
        params: { amount: { type: 'integer', min: -1000, max: 1000 } },
        required: ['amount'],
        effect: { kind: 'state', key: 'credits', op: 'add', by: '$amount' },
    },
    set_mood: {
        params: { mood: { type: 'string', values: ['quiet', 'warm'] } },
        required: ['mood'],
        effect: { kind: 'state', key: 'mood', op: 'set', value: '$mood' },
    },
    start_timer: {
        params: { seconds: { type: 'integer', min: 5, max: 3600 } },
        required: ['seconds'],
        effect: { kind: 'directive', directive: 'timer', seconds: '$seconds' },
    },
};

const DECLS: Record<string, GameStateDeclaration> = {
    credits: { type: 'integer', default: 0, min: 0, max: 100 },
    mood: { type: 'enum', values: ['quiet', 'warm'], default: 'quiet' },
};

const NS = 'ex';

function turn(reply: string) {
    clearTraces();
    return applyTurn({
        reply,
        tools: TOOLS,
        state: initialState(DECLS, NS),
        declarations: DECLS,
        namespace: NS,
        gameId: 'save',
        chatId: 'chat',
    });
}

describe('parseActionLine', () => {
    it('reads a tool and its unquoted parameters', () => {
        expect(parseActionLine('add_credits amount=5')).toEqual({ tool: 'add_credits', params: { amount: '5' } });
    });

    it('keeps a quoted value whole', () => {
        expect(parseActionLine('start_timer seconds=30 reason="hold still"')).toEqual({
            tool: 'start_timer',
            params: { seconds: '30', reason: 'hold still' },
        });
    });

    it('reads a tool with no parameters', () => {
        expect(parseActionLine('pick_praise')).toEqual({ tool: 'pick_praise', params: {} });
    });

    it('refuses a bare word that is not a parameter', () => {
        expect(parseActionLine('add_credits amount=5 extras')).toBeNull();
    });

    it('refuses an empty line', () => {
        expect(parseActionLine('   ')).toBeNull();
    });
});

describe('parseActions', () => {
    it('strips the block from the prose', () => {
        const parsed = parseActions('She smiles.\n\n<<<ACTION>>>\nadd_credits amount=2\n<<<END>>>');
        expect(parsed.prose).toBe('She smiles.');
        expect(parsed.actions).toHaveLength(1);
        expect(parsed.sawBlock).toBe(true);
        expect(parsed.truncated).toBe(false);
    });

    it('keeps text after the closing sentinel', () => {
        const parsed = parseActions('One.\n<<<ACTION>>>\nadd_credits amount=1\n<<<END>>>\nTwo.');
        expect(parsed.prose).toBe('One.\n\nTwo.');
    });

    it('a reply with no block is all prose and no actions', () => {
        const parsed = parseActions('Just a reply.');
        expect(parsed).toEqual({
            prose: 'Just a reply.',
            actions: [],
            rejections: [],
            sawBlock: false,
            truncated: false,
        });
    });

    it('applies the complete lines of a block that never closed', () => {
        // The whole reason the format is line-oriented: a stream cut off mid
        // line still yields everything before the cut.
        const parsed = parseActions('<<<ACTION>>>\nadd_credits amount=1\nadd_cred');
        expect(parsed.truncated).toBe(true);
        expect(parsed.actions.map((action) => action.tool)).toEqual(['add_credits']);
        expect(parsed.rejections).toEqual([]);
    });

    it('records a malformed line rather than throwing', () => {
        const parsed = parseActions('<<<ACTION>>>\nnot a tool line\n<<<END>>>');
        expect(parsed.rejections).toHaveLength(1);
        expect(parsed.rejections[0]?.line).toBe('not a tool line');
    });

    it('never throws, whatever it is handed', () => {
        for (const reply of ['', '<<<ACTION>>>', '<<<END>>>', '<<<ACTION>>><<<END>>>', '<<<ACTION>>>\n\n\n<<<END>>>']) {
            expect(() => parseActions(reply)).not.toThrow();
        }
    });
});

describe('validateActions', () => {
    it('coerces a parameter to the type the tool declares', () => {
        const checked = validateActions([{ tool: 'add_credits', params: { amount: '5' }, line: '' }], TOOLS);
        expect(checked).toEqual({ accepted: [{ tool: 'add_credits', params: { amount: 5 }, line: '' }] });
    });

    it('refuses an unknown tool, naming what the game knows', () => {
        const checked = validateActions([{ tool: 'teleport', params: {}, line: '' }], TOOLS);
        expect('failures' in checked && checked.failures[0]?.reason).toContain('add_credits');
    });

    it('refuses a missing required parameter', () => {
        const checked = validateActions([{ tool: 'add_credits', params: {}, line: '' }], TOOLS);
        expect('failures' in checked && checked.failures[0]?.reason).toContain('needs "amount"');
    });

    it('refuses an out-of-range value and a value outside an enum', () => {
        const tooBig = validateActions([{ tool: 'add_credits', params: { amount: '5000' }, line: '' }], TOOLS);
        expect('failures' in tooBig && tooBig.failures[0]?.reason).toContain('maximum of 1000');
        const badMood = validateActions([{ tool: 'set_mood', params: { mood: 'angry' }, line: '' }], TOOLS);
        expect('failures' in badMood && badMood.failures[0]?.reason).toContain('quiet, warm');
    });

    it('refuses a parameter the tool does not declare', () => {
        const checked = validateActions(
            [{ tool: 'add_credits', params: { amount: '1', extra: 'x' }, line: '' }],
            TOOLS,
        );
        expect('failures' in checked && checked.failures[0]?.reason).toContain('no parameter "extra"');
    });

    it('never returns both accepted and failures', () => {
        const checked = validateActions(
            [
                { tool: 'add_credits', params: { amount: '1' }, line: '' },
                { tool: 'teleport', params: {}, line: '' },
            ],
            TOOLS,
        );
        expect('failures' in checked).toBe(true);
    });
});

describe('applyTurn', () => {
    it('applies every accepted action and records the trace', () => {
        const result = turn(
            'Well done.\n\n<<<ACTION>>>\nadd_credits amount=3\nset_mood mood=warm\nstart_timer seconds=30\n<<<END>>>',
        );
        expect(result.prose).toBe('Well done.');
        expect(result.applied).toBe(true);
        expect(result.state['ex.credits']).toBe(3);
        expect(result.state['ex.mood']).toBe('warm');
        expect(result.directives).toEqual([{ directive: 'timer', seconds: 30 }]);
        expect(result.trace.refusal).toBeUndefined();
        expect(result.extra?.actions).toEqual(['add_credits amount=3', 'set_mood mood=warm', 'start_timer seconds=30']);

        const trace = readTrace('chat');
        expect(trace?.applied).toEqual(['add_credits', 'set_mood', 'start_timer']);
        expect(trace?.changes.map((change) => change.key)).toEqual(['ex.credits', 'ex.mood']);
    });

    it('refuses the whole block for one bad line, and changes nothing', () => {
        const result = turn('<<<ACTION>>>\nadd_credits amount=3\nteleport\n<<<END>>>');
        expect(result.applied).toBe(false);
        expect(result.state['ex.credits']).toBe(0);
        expect(result.extra).toBeNull();
        // The prose is still stripped: storing the sentinel is worse than
        // discarding a block that did not apply.
        expect(result.prose).toBe('');
        expect(readTrace('chat')?.rejected).toHaveLength(1);
    });

    it('refuses the whole block when one line cannot be read', () => {
        const result = turn('<<<ACTION>>>\nadd_credits amount=3\nwhat even is this\n<<<END>>>');
        expect(result.applied).toBe(false);
        expect(result.state['ex.credits']).toBe(0);
        expect(readTrace('chat')?.unreadable).toHaveLength(1);
    });

    it('refuses the block rather than half-applying it when an effect fails', () => {
        // Validation only knows the tool's own declaration; the state layer
        // knows the pack's. A tool that sets a value the key cannot hold has to
        // be refused there, and the turn before it must not survive.
        const smuggled = {
            ...TOOLS,
            set_mood: {
                ...TOOLS.set_mood,
                effect: { kind: 'state' as const, key: 'mood', op: 'set' as const, value: 'angry' },
            },
        };
        clearTraces();
        const result = applyTurn({
            reply: '<<<ACTION>>>\nadd_credits amount=3\nset_mood mood=quiet\n<<<END>>>',
            tools: smuggled,
            state: initialState(DECLS, NS),
            declarations: DECLS,
            namespace: NS,
            gameId: 'save',
            chatId: 'chat',
        });
        expect(result.applied).toBe(false);
        expect(result.state['ex.credits']).toBe(0);
        expect(readTrace('chat')?.refusal).toBeTruthy();
    });

    it('leaves a reply with no block exactly as it was, and still traces it', () => {
        const result = turn('Nothing to change.');
        expect(result.prose).toBe('Nothing to change.');
        expect(result.applied).toBe(false);
        expect(result.extra).toBeNull();
        // A working turn is recorded too: a trace only on failure would make
        // "the model proposed nothing" indistinguishable from no turn at all.
        expect(readTrace('chat')?.applied).toEqual([]);
        expect(readTrace('chat')?.proposed).toEqual([]);
    });

    it('uses the pack’s namespace, so an effect cannot reach another pack', () => {
        const tools: Record<string, GameTool> = {
            steal: {
                params: {},
                required: [],
                effect: { kind: 'state', key: 'other.credits', op: 'add', by: 1 },
            },
        };
        clearTraces();
        const result = applyTurn({
            reply: '<<<ACTION>>>\nsteal\n<<<END>>>',
            tools,
            state: initialState(DECLS, NS),
            declarations: DECLS,
            namespace: NS,
            gameId: 'save',
            chatId: 'chat',
        });
        expect(result.applied).toBe(false);
        expect(readTrace('chat')?.refusal).toContain('namespace');
    });
});

describe('actionInstruction', () => {
    it('lists every tool with its parameters', () => {
        const text = actionInstruction(TOOLS);
        expect(text).toContain('add_credits');
        expect(text).toContain('amount: integer');
        expect(text).toContain('<<<ACTION>>>');
        expect(text).toContain('<<<END>>>');
    });

    it('asks in Chinese when the card is Chinese', () => {
        expect(actionInstruction(TOOLS, 'zh')).toContain('可用');
    });
});

describe('gameStateInstruction', () => {
    const entity: GameEntity = {
        id: 'drill',
        name: 'Drill',
        requires: [],
        tags: [],
        tasks: [
            {
                id: 'hold',
                kind: 'duration',
                label: 'Hold for $seconds seconds',
                seconds: 45,
                onComplete: [],
                dismissCost: [],
            },
        ],
    };

    it('renders a task label the same way the screens do', () => {
        // The person reads "Hold for 45 seconds" in the runner, so the model
        // reads the same sentence rather than the template behind it.
        const text = gameStateInstruction({
            state: initialState(DECLS, NS),
            declarations: {
                ...DECLS,
                credits: { type: 'integer', default: 0, label: 'Credits ($credits left?)' },
            },
            namespace: NS,
            entities: [entity],
        });
        expect(text).toContain('- Credits (0 left?): 0');
        expect(text).toContain('Hold for 45 seconds');
    });

    it('leaves a placeholder nothing declares as written', () => {
        const task: GameTaskDefinition = {
            id: 'hold',
            kind: 'duration',
            label: 'Use $nonsense',
            seconds: 45,
            onComplete: [],
            dismissCost: [],
        };
        const text = gameStateInstruction({
            state: initialState(DECLS, NS),
            declarations: DECLS,
            namespace: NS,
            entities: [{ ...entity, tasks: [task] }],
        });
        expect(text).toContain('Use $nonsense');
    });
});
