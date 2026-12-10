import type {
    GameContentFile,
    GameEffect,
    GameEntity,
    GameManifest,
    GameStateDeclaration,
    GameTaskDefinition,
    GameToolsFile,
    GameView,
    GameViewsFile,
} from '@catcup/shared';
import { conditionProblem, type GameCondition } from '@catcup/shared';

/**
 * What a pack declares, checked against itself before it is installed.
 *
 * `packs/catcup.ts` answers "does every file the manifest names exist, and does
 * each one have the shape the format declares". This module answers the
 * questions that need the *whole* pack in hand: a tool whose effect names a
 * state key nobody declared, a task an entity requires that no content file
 * contains, a view whose source is not in the manifest's content list. Each of
 * those loads cleanly file by file and then does nothing at all on screen,
 * which is the failure that costs an author an evening.
 *
 * Nothing here is fatal for an unknown *field* — RFC 0007 promises a newer
 * pack is readable by an older host. What is fatal is a reference that cannot
 * resolve, because that is a pack that cannot work.
 *
 * Media is one of those references. Every `entity.media`, every entry of a
 * view's `media` array and every `directive` effect's `asset` names an **id in
 * `media/index.json`**, not a path — the index is the pack's declaration of what
 * it carries, and a path is an implementation detail the client must not have to
 * know. A pack that names an id the index does not declare loads cleanly, installs,
 * and then asks the server for a file that answers 404 for the life of the save,
 * which is exactly the failure this module exists to refuse.
 */

/** One problem, with the file and field that cause it. */
export interface PackProblem {
    /** Where the author has to look, e.g. `content/classes.json` or `tools.json`. */
    file: string;
    /** The dotted path inside it, e.g. `entities[2].requires`. */
    path: string;
    message: string;
}

/** A pack that has passed every check, flattened into what the host needs. */
export interface ResolvedGame {
    manifest: GameManifest;
    /** Every entity, in manifest order, with the file it came from. */
    entities: Array<{ entity: GameEntity; file: string }>;
    /** Every task by id, wherever it was declared. */
    tasks: Map<string, GameTaskDefinition>;
    /** The content file each task came from, for a message. */
    taskFiles: Map<string, string>;
    /** Every state declaration, by its **bare** key. */
    declarations: Record<string, GameStateDeclaration>;
    /** The tools a model may name, by name. Empty when the pack declares none. */
    tools: GameToolsFile['tools'];
    /** The views to render, and which one the game opens on. */
    views: { main: string; views: Record<string, GameView> };
    viewsFile: GameViewsFile | null;
    /** Every media id the pack declares, so a client can resolve one to a URL. */
    mediaIds: string[];
}

/**
 * Check one effect's references.
 *
 * `keys` is the set of bare state keys the pack declares. A namespaced key is
 * accepted only when its namespace is this pack's own — a pack reaching into
 * another pack's state is the one thing the namespace exists to stop.
 */
function checkEffect(
    effect: GameEffect,
    where: { file: string; path: string; namespace: string; keys: ReadonlySet<string>; media: ReadonlySet<string> },
    problems: PackProblem[],
): void {
    const fail = (path: string, message: string) => problems.push({ file: where.file, path, message });

    if (effect.kind === 'state' || effect.kind === 'list') {
        if (!effect.key) {
            fail(`${where.path}.key`, `a "${effect.kind}" effect needs a key`);
        } else {
            const bare = bareKey(effect.key, where.namespace);
            if (bare === null) {
                fail(
                    `${where.path}.key`,
                    `"${effect.key}" is outside this pack's namespace "${where.namespace}". Every state key is either ` +
                        `bare or prefixed with the pack's own namespace.`,
                );
            } else if (!where.keys.has(bare)) {
                fail(`${where.path}.key`, `"${effect.key}" is not declared in state.json`);
            }
        }
        if (effect.kind === 'state' && !effect.op) {
            fail(`${where.path}.op`, 'a "state" effect needs an op (add, set or toggle)');
        }
        if (effect.kind === 'list' && effect.op !== 'append' && effect.op !== 'remove') {
            fail(`${where.path}.op`, 'a "list" effect needs op "append" or "remove"');
        }
    }

    if (effect.kind === 'directive') {
        if (!effect.directive) {
            fail(`${where.path}.directive`, 'a "directive" effect needs to say what to show');
        }
        // A picture or a clip names a media id. A timer needs no asset, so the
        // check is on what the effect carries rather than on its kind.
        if (effect.asset !== undefined && !where.media.has(effect.asset)) {
            fail(`${where.path}.asset`, `"${effect.asset}" is not declared in the media index`);
        }
    }

    if (effect.kind === 'random' && !effect.from) {
        fail(`${where.path}.from`, 'a "random" effect needs a list to pick from');
    }

    for (const [index, cost] of (effect.cost ?? []).entries()) {
        checkEffect(cost, { ...where, path: `${where.path}.cost[${index}]` }, problems);
    }
}

/**
 * A key's bare form, or `null` when it belongs to another pack.
 *
 * `ex.credits` and `credits` are the same key to this pack. `other.credits` is
 * a different pack's data and is refused rather than silently namespaced.
 *
 * The namespace itself may contain `-` and the key may too, so the split is on
 * the **first** dot only: a namespace never contains one (`GAME_NAMESPACE_PATTERN`
 * forbids it), which is what makes the first dot the boundary.
 */
export function bareKey(key: string, namespace: string): string | null {
    const dot = key.indexOf('.');
    if (dot < 0) {
        return key;
    }
    return key.slice(0, dot) === namespace ? key.slice(dot + 1) : null;
}

/** The key an effect writes, with the pack's namespace always applied. */
export function namespacedKey(bare: string, namespace: string): string {
    return `${namespace}.${bare}`;
}

/**
 * A parameter reference inside an effect, or `null` when the value is literal.
 *
 * `$amount` in an effect is the tool parameter called `amount`. A value that
 * starts with `$` is always a reference — there is no escaping, because a pack
 * wanting a literal dollar sign is writing a string parameter, and that string
 * arrives as a value rather than as the effect's own text.
 */
export function parameterName(value: unknown): string | null {
    return typeof value === 'string' && value.startsWith('$') ? value.slice(1) : null;
}

/**
 * Every way a pack can load cleanly and then do nothing.
 *
 * Returns the problems rather than throwing, so the install review sheet can
 * show all of them at once — an author fixing one reference at a time through
 * six attempts is the review sheet failing at its job.
 */
export function resolveGame(input: {
    manifest: GameManifest;
    state: Record<string, GameStateDeclaration>;
    tools: GameToolsFile['tools'] | null;
    content: Array<{ file: string; body: GameContentFile }>;
    viewsFile: GameViewsFile | null;
    views: { main: string; views: Record<string, GameView> };
    /** The ids `media/index.json` declares. Empty when the pack carries no media. */
    mediaIds?: readonly string[];
}): { resolved: ResolvedGame | null; problems: PackProblem[] } {
    const { manifest } = input;
    const namespace = manifest.namespace;
    const problems: PackProblem[] = [];
    const keys = new Set(Object.keys(input.state));
    const media = new Set(input.mediaIds ?? []);

    const tasks = new Map<string, GameTaskDefinition>();
    const taskFiles = new Map<string, string>();
    const entities: ResolvedGame['entities'] = [];

    const checkWhen = (conditions: GameCondition[] | undefined, file: string, path: string): void => {
        for (const [index, condition] of (conditions ?? []).entries()) {
            const problem = conditionProblem(condition, input.state);
            if (problem) {
                problems.push({ file, path: `${path}.when[${index}].${problem.field}`, message: problem.message });
            }
        }
    };

    const walkTask = (task: GameTaskDefinition, file: string, path: string): void => {
        checkWhen(task.when, file, path);
        const existing = tasks.get(task.id);
        if (existing && taskFiles.get(task.id) !== file) {
            // Two files naming one task id would make `requires` ambiguous, and
            // the second one would silently win every time.
            problems.push({
                file,
                path: `${path}.id`,
                message: `task id "${task.id}" is also declared in ${taskFiles.get(task.id)}`,
            });
        }
        tasks.set(task.id, task);
        taskFiles.set(task.id, file);
        for (const [index, effect] of task.onComplete.entries()) {
            checkEffect(effect, { file, path: `${path}.onComplete[${index}]`, namespace, keys, media }, problems);
        }
        for (const [index, effect] of task.dismissCost.entries()) {
            checkEffect(effect, { file, path: `${path}.dismissCost[${index}]`, namespace, keys, media }, problems);
        }
        for (const [index, child] of (task.children ?? []).entries()) {
            walkTask(child, file, `${path}.children[${index}]`);
        }
    };

    for (const { file, body } of input.content) {
        for (const [index, entity] of body.entities.entries()) {
            entities.push({ entity, file });
            const path = `entities[${index}]`;
            checkWhen(entity.when, file, path);
            for (const [taskIndex, task] of entity.tasks.entries()) {
                walkTask(task, file, `${path}.tasks[${taskIndex}]`);
            }
        }
    }

    // `requires` is resolved after every task is known, so an entity may require
    // a task declared in a file that comes later in the manifest.
    for (const [index, { entity, file }] of entities.entries()) {
        for (const required of entity.requires) {
            if (!tasks.has(required)) {
                problems.push({
                    file,
                    path: `entities[${index}].requires`,
                    message: `"${required}" is not a task in this pack`,
                });
            }
        }
    }

    // An entity's picture is a media id. A path here is the mistake an author
    // makes when they copy `media/index.json`'s `path` instead of its key, and
    // it is indistinguishable from a working pack until the picture is asked
    // for, so it is refused here where the file and the field can be named.
    // The media id set being empty is not itself a problem: `media` is optional,
    // so a pack that carries no pictures declares nothing and names nothing, and
    // then the loop below finds nothing to complain about.
    for (const [index, { entity, file }] of entities.entries()) {
        if (entity.media !== undefined && !media.has(entity.media)) {
            problems.push({
                file,
                path: `entities[${index}].media`,
                message: `"${entity.media}" is not an id the media index declares`,
            });
        }
    }

    const tools = input.tools ?? {};
    for (const [name, tool] of Object.entries(tools)) {
        checkEffect(
            tool.effect,
            { file: manifest.tools ?? 'tools.json', path: `tools.${name}.effect`, namespace, keys, media },
            problems,
        );
        // A parameter a tool requires but its effect never reads is almost
        // always a typo in the effect, not a parameter the model passes for
        // nothing; refusing it here is cheaper than a mystified author.
        for (const required of tool.required) {
            if (!Object.hasOwn(tool.params, required)) {
                problems.push({
                    file: manifest.tools ?? 'tools.json',
                    path: `tools.${name}.required`,
                    message: `"${required}" is required but not declared in params`,
                });
            }
        }
        if (tool.completes && !tasks.has(tool.completes)) {
            problems.push({
                file: manifest.tools ?? 'tools.json',
                path: `tools.${name}.completes`,
                message: `"${tool.completes}" is not a task in this pack`,
            });
        }
    }

    const contentFiles = new Set(manifest.content);
    for (const [id, view] of Object.entries(input.views.views)) {
        const source = view.source;
        if (typeof source === 'string' && !contentFiles.has(source)) {
            problems.push({
                file: manifest.views ?? 'views.json',
                path: `views.${id}.source`,
                message: `"${source}" is not one of the manifest's content files`,
            });
        }
        if (Array.isArray(view.media)) {
            for (const [index, mediaId] of view.media.entries()) {
                if (!media.has(mediaId)) {
                    problems.push({
                        file: manifest.views ?? 'views.json',
                        path: `views.${id}.media`,
                        message: `entry ${index} ("${mediaId}") is not an id in the media index`,
                    });
                }
            }
        }
        const detail = view.detail;
        if (typeof detail === 'string' && !Object.hasOwn(input.views.views, detail)) {
            problems.push({
                file: manifest.views ?? 'views.json',
                path: `views.${id}.detail`,
                message: `"${detail}" is not a view in this file`,
            });
        }
    }
    if (!Object.hasOwn(input.views.views, input.views.main)) {
        problems.push({
            file: manifest.views ?? 'views.json',
            path: 'main',
            message: `"${input.views.main}" is not a view in this file`,
        });
    }

    if (problems.length > 0) {
        return { resolved: null, problems };
    }

    return {
        resolved: {
            manifest,
            entities,
            tasks,
            taskFiles,
            declarations: input.state,
            tools,
            views: input.views,
            viewsFile: input.viewsFile,
            mediaIds: [...media],
        },
        problems: [],
    };
}

/** A one-line summary of a problem, as a toast or the bottom of a review sheet shows it. */
export function formatProblem(problem: PackProblem): string {
    return problem.path ? `${problem.file} ${problem.path}: ${problem.message}` : `${problem.file}: ${problem.message}`;
}
