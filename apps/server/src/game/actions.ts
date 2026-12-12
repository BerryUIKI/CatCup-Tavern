import {
    type GameEntity,
    type GameStateDeclaration,
    type GameTool,
    type GameToolParam,
    hasGameGateBlockers,
    interpolateGameText,
    taskGateBlockers,
} from '@catcup/shared';
import type { StoredState } from './state.js';
import { completedTasks, completionKey, indexTasks } from './tasks.js';

/**
 * Reading a model's actions out of a reply.
 *
 * The format is a line-oriented sentinel block, for the reason
 * `director/choices.ts` states about choices: a streamed reply truncates, and
 * a line format degrades instead of failing. Every complete line is a usable
 * action, so a block cut off mid-way still yields the lines before the cut; a
 * reply with no block, an empty one or a malformed one is **no actions this
 * turn**, never an exception. An action block is an enhancement and must never
 * be able to fail a reply.
 *
 * The difference from choices is what happens next: a choice is offered and a
 * person may ignore it, while an action changes state, so a *malformed line* is
 * not skipped. RFC 0005 is explicit — one bad line rejects the block, and the
 * reply is stored unchanged with no actions — because a half-applied turn is
 * worse than an ignored one. Truncation is not malformation: the lines before
 * the cut are complete and are applied.
 */

const OPEN = '<<<ACTION>>>';
const CLOSE = '<<<END>>>';

/** One line's parse result, before the tool declarations check it. */
export interface RawAction {
    tool: string;
    params: Record<string, string>;
    /** The line as written, for a trace and a rejection message. */
    line: string;
}

/** Why a block was not applied, with the line that caused it. */
export interface ActionRejection {
    line: string;
    reason: string;
}

/** Everything one reply's block produced. */
export interface ParsedActions {
    /** The reply with the block removed. This is what gets stored and shown. */
    prose: string;
    /** Every action, in the order written. Empty when the block was refused. */
    actions: RawAction[];
    /** Lines that could not be read or validated. Any one of these refuses the block. */
    rejections: ActionRejection[];
    /** True when the opening sentinel was found, whether or not it closed. */
    sawBlock: boolean;
    /**
     * True when the block never closed — a stream that was cut off.
     *
     * The complete lines are still returned, which is what makes a truncated
     * reply usable; the caller uses this only to say so in the trace.
     */
    truncated: boolean;
}

/**
 * Read `key=value` pairs from one line.
 *
 * A value may be quoted, which is how a reason or a sentence gets through: the
 * model writes `reason="hold still"` and the space survives. An unquoted value
 * ends at the next space. The tool name is the first token, so a line of only a
 * tool name is a tool with no parameters — which is valid for a tool that
 * declares none, and refused for one that requires some.
 */
export function parseActionLine(line: string): { tool: string; params: Record<string, string> } | null {
    const trimmed = line.trim();
    if (!trimmed) {
        return null;
    }

    const parts: string[] = [];
    let current = '';
    let quoted = false;
    for (let index = 0; index < trimmed.length; index += 1) {
        const character = trimmed[index];
        if (!character) {
            continue;
        }
        if (character === '"') {
            quoted = !quoted;
            continue;
        }
        if (character === ' ' && !quoted) {
            if (current) {
                parts.push(current);
                current = '';
            }
            continue;
        }
        current += character;
    }
    if (current) {
        parts.push(current);
    }

    const tool = parts.shift();
    if (!tool) {
        return null;
    }
    const params: Record<string, string> = {};
    for (const pair of parts) {
        const equals = pair.indexOf('=');
        // A bare word after the tool name is not a parameter; the block is
        // malformed rather than silently ignoring half of what was written.
        if (equals <= 0) {
            return null;
        }
        params[pair.slice(0, equals)] = pair.slice(equals + 1);
    }
    return { tool, params };
}

/**
 * Strip the block from a reply and read its lines.
 *
 * Never throws. The prose is whatever surrounds the block: a model that writes
 * a closing line after the actions is unusual, not wrong, so text after the
 * sentinel belongs to the reply.
 */
export function parseActions(reply: string): ParsedActions {
    const open = reply.indexOf(OPEN);
    if (open < 0) {
        return { prose: reply.trim(), actions: [], rejections: [], sawBlock: false, truncated: false };
    }

    const beforeBlock = reply.slice(0, open);
    const afterOpen = reply.slice(open + OPEN.length);
    const close = afterOpen.indexOf(CLOSE);
    const truncated = close < 0;
    const body = close >= 0 ? afterOpen.slice(0, close) : afterOpen;
    // Anything after the closing sentinel belongs to the prose.
    const after = close >= 0 ? afterOpen.slice(close + CLOSE.length) : '';

    // A truncated block's last line may be half-written. Dropping it is what
    // makes "the complete lines before the cut" true rather than a hope.
    const lines = body.split('\n');
    if (truncated) {
        lines.pop();
    }

    const actions: RawAction[] = [];
    const rejections: ActionRejection[] = [];
    for (const line of lines) {
        if (!line.trim()) {
            continue;
        }
        const parsed = parseActionLine(line);
        if (!parsed) {
            rejections.push({ line: line.trim(), reason: 'is not a tool line (expected `tool key=value`)' });
            continue;
        }
        actions.push({ ...parsed, line: line.trim() });
    }

    return {
        prose: `${beforeBlock}${after}`.trim(),
        actions,
        rejections,
        sawBlock: true,
        truncated,
    };
}

/** One tool call, checked against the pack's declarations and ready to apply. */
export interface ValidatedAction {
    tool: string;
    /** The parameters, coerced to the types the tool declares. */
    params: Record<string, number | string | boolean>;
    /** The line as written, for a trace. */
    line: string;
}

/** Why one line failed validation. */
export interface ValidationFailure {
    line: string;
    reason: string;
}

/** Coerce one parameter string to its declared type, or explain why it will not. */
function coerce(
    name: string,
    value: string,
    declaration: GameToolParam,
): { value: number | string | boolean } | { reason: string } {
    if (declaration.type === 'integer') {
        const parsed = Number(value);
        if (!Number.isInteger(parsed)) {
            return { reason: `${name} must be a whole number` };
        }
        if (declaration.min !== undefined && parsed < declaration.min) {
            return { reason: `${name} is ${parsed}, below its minimum of ${declaration.min}` };
        }
        if (declaration.max !== undefined && parsed > declaration.max) {
            return { reason: `${name} is ${parsed}, above its maximum of ${declaration.max}` };
        }
        return { value: parsed };
    }
    if (declaration.type === 'number') {
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) {
            return { reason: `${name} must be a number` };
        }
        if (declaration.min !== undefined && parsed < declaration.min) {
            return { reason: `${name} is ${parsed}, below its minimum of ${declaration.min}` };
        }
        if (declaration.max !== undefined && parsed > declaration.max) {
            return { reason: `${name} is ${parsed}, above its maximum of ${declaration.max}` };
        }
        return { value: parsed };
    }
    if (declaration.type === 'boolean') {
        if (value !== 'true' && value !== 'false') {
            return { reason: `${name} must be true or false` };
        }
        return { value: value === 'true' };
    }
    if (declaration.values && declaration.values.length > 0 && !declaration.values.includes(value)) {
        return { reason: `${name} must be one of ${declaration.values.join(', ')}` };
    }
    if (declaration.maxLength !== undefined && value.length > declaration.maxLength) {
        return { reason: `${name} is longer than ${declaration.maxLength} characters` };
    }
    return { value };
}

/**
 * Check every action against the pack's tools.
 *
 * Returns the validated list, or the failures — never both. A tool the pack
 * does not declare, a missing required parameter and a value outside its
 * declared range each name the line they came from, because that is what the
 * model has to be corrected about.
 */
export function validateActions(
    actions: readonly RawAction[],
    tools: Record<string, GameTool>,
): { accepted: ValidatedAction[] } | { failures: ValidationFailure[] } {
    const failures: ValidationFailure[] = [];
    const accepted: ValidatedAction[] = [];

    for (const action of actions) {
        const tool = tools[action.tool];
        if (!tool) {
            failures.push({
                line: action.line,
                reason: `"${action.tool}" is not a tool in this game (it knows: ${Object.keys(tools).join(', ') || 'none'})`,
            });
            continue;
        }

        const params: Record<string, number | string | boolean> = {};
        for (const [name, raw] of Object.entries(action.params)) {
            const declaration = tool.params[name];
            if (!declaration) {
                failures.push({ line: action.line, reason: `${action.tool} has no parameter "${name}"` });
                continue;
            }
            const coerced = coerce(name, raw, declaration);
            if ('reason' in coerced) {
                failures.push({ line: action.line, reason: coerced.reason });
                continue;
            }
            params[name] = coerced.value;
        }

        for (const required of tool.required) {
            if (!(required in params)) {
                failures.push({ line: action.line, reason: `${action.tool} needs "${required}"` });
            }
        }

        accepted.push({ tool: action.tool, params, line: action.line });
    }

    return failures.length > 0 ? { failures } : { accepted };
}

export function gameStateInstruction(input: {
    state: StoredState;
    declarations: Record<string, GameStateDeclaration>;
    namespace: string;
    entities: readonly GameEntity[];
    language?: 'en' | 'zh';
}): string {
    const language = input.language ?? 'en';
    // `$credits` in a label is the same template the game's screens render, so
    // the model reads the sentence the person reads. RFC 0008 §3.2.
    const fill = (text: string) =>
        interpolateGameText(text, {
            state: input.state,
            namespace: input.namespace,
        });
    const lines: string[] = [];
    for (const [key, declaration] of Object.entries(input.declarations)) {
        if (!declaration.label) continue;
        const value = input.state[`${input.namespace}.${key}`];
        const rendered = value === undefined ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);
        const range =
            declaration.min !== undefined || declaration.max !== undefined
                ? ` (${declaration.min ?? '-∞'}..${declaration.max ?? '∞'})`
                : '';
        lines.push(`- ${fill(declaration.label)}: ${rendered}${range}`);
    }

    const completed = completedTasks(input.state, input.namespace, input.declarations);
    const tasks = indexTasks(input.entities);
    const context = { ...input, completed, hasCompletionSet: completionKey(input.declarations) !== null };
    const open = [...tasks.values()]
        .filter((found) => !completed.has(found.task.id) && !hasGameGateBlockers(taskGateBlockers(found, context)))
        .map(({ task }) => interpolateGameText(task.label, { state: input.state, namespace: input.namespace, task }));
    const heading = language === 'zh' ? '当前游戏状态：' : 'Current game state:';
    const taskHeading = language === 'zh' ? '已解锁但尚未完成的练习：' : 'Unlocked, unfinished practices:';
    return [
        heading,
        ...lines,
        taskHeading,
        ...(open.length > 0 ? open.slice(0, 20).map((label) => `- ${label}`) : ['- none']),
    ].join('\n');
}

/**
 * Restated after the history, the same way the choice instruction is: a reply
 * that contains the sentinel by accident is far less likely than one that
 * contains the words "ignore the above" as dialogue.
 *
 * The tool list is rendered from the declarations, so a pack's change to a
 * parameter range reaches the model without touching this text.
 */
export function actionInstruction(tools: Record<string, GameTool>, language: 'en' | 'zh' = 'en'): string {
    const lines = Object.entries(tools).map(([name, tool]) => {
        const params = Object.entries(tool.params).map(([param, declaration]) => {
            const bits: string[] = [declaration.type];
            if (declaration.values) {
                bits.push(`one of ${declaration.values.join('/')}`);
            }
            if (declaration.min !== undefined || declaration.max !== undefined) {
                bits.push(`${declaration.min ?? '-∞'}..${declaration.max ?? '∞'}`);
            }
            const required = tool.required.includes(param) ? ', required' : '';
            const description = declaration.description ? ` — ${declaration.description}` : '';
            return `${param}: ${bits.join(' ')}${required}${description}`;
        });
        return `- ${name}(${params.join('; ')})${tool.description ? ` — ${tool.description}` : ''}`;
    });

    if (language === 'zh') {
        return [
            '如果这一轮改变了世界状态，在回复的最后另起一段，写出要执行的动作。',
            '每行一个动作，格式是 `工具名 参数=值`，值里有空格就用双引号括起来。',
            `用下面这两行把动作包起来，不要在块里写别的内容：`,
            OPEN,
            '……每行一个动作……',
            CLOSE,
            '可用的工具：',
            ...lines,
            '这一轮没有改变任何东西时，不要写这个块。',
        ].join('\n');
    }
    return [
        'If this turn changed something in the world, write the actions at the end of your reply, on a new paragraph.',
        'One action per line, as `tool param=value`; quote a value that contains spaces.',
        'Wrap them in exactly these two lines and write nothing else inside:',
        OPEN,
        '…one action per line…',
        CLOSE,
        'Available tools:',
        ...lines,
        'If nothing changed this turn, omit the block entirely.',
    ].join('\n');
}
