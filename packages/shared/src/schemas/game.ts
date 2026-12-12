import { z } from 'zod';

/**
 * The game format: `catcup.game` inside a `.catcup` container.
 *
 * See `docs/RFC/0005-game-mode.md` for what a game *is* and
 * `docs/RFC/0007-skins-and-packs.md` §`Format 3` for the file. The split
 * between this file and the server is deliberate: this is the shape, so the
 * browser can render a review sheet from a manifest without the server, and
 * `apps/server/src/game/` is the behaviour — state, effects, tasks, actions —
 * which has to run where the files are.
 *
 * Three rules hold everywhere below, and each of them is a way the format could
 * stop being safe to promise compatibility for:
 *
 * 1. **`formatVersion` is the contract.** A host reads every version it has
 *    published; a new optional field is minor, a change in meaning is a new
 *    version. So every object here is loose — an unknown field is preserved
 *    rather than stripped, which is the same promise cards and presets carry.
 * 2. **Everything is namespaced.** A state key is declared bare in `state.json`
 *    and stored as `<namespace>.<key>`, so two packs cannot collide and one
 *    pack's effect cannot reach another's data.
 * 3. **There is no code.** Tools are declarations, views are host components.
 *    A pack that wants behaviour the five effect kinds cannot express is
 *    missing an effect, not a reason to add an interpreter.
 */

/** The id shape a pack's namespace may take, because it becomes a key prefix. */
export const GAME_NAMESPACE_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;

/** Where a pack lives once installed, relative to the profile. */
export const GAME_FORMAT = 'catcup.game' as const;
export const GAME_FORMAT_VERSION = 1;

/**
 * A pack's `manifest.json`.
 *
 * The header fields are repeated from the container's own validation for the
 * reason the skin schema repeats them: a manifest read on its own — by the
 * review sheet, by a test — has to be checkable without an archive around it.
 */
export const gameManifestSchema = z.looseObject({
    format: z.literal(GAME_FORMAT),
    formatVersion: z.literal(GAME_FORMAT_VERSION),
    id: z.string().min(1).max(120),
    name: z.string().min(1).max(200),
    version: z.string().max(60).default('1.0.0'),
    /**
     * The prefix every state key and content id in this pack carries.
     *
     * Required rather than defaulted from `id`: a namespace is a compatibility
     * promise about the save file, and deriving it from an id the author may
     * change would move every key the day they renamed the pack.
     */
    namespace: z.string().regex(GAME_NAMESPACE_PATTERN, 'A namespace starts with a letter and holds a-z, 0-9, _ or -'),
    engine: z
        .object({ min: z.string().max(40).optional() })
        .loose()
        .optional(),
    /** `state.json` — the declarations every write is validated against. */
    state: z.string().min(1).max(300),
    /** `tools.json` — the effect declarations the model may name. */
    tools: z.string().min(1).max(300).optional(),
    /** `views.json` — which host views to render, with what content. */
    views: z.string().min(1).max(300).optional(),
    /** The entity files, in the order the host lists them. */
    content: z.array(z.string().min(1).max(300)).default([]),
    /** `media/index.json`, when the pack carries pictures or audio. */
    media: z.string().min(1).max(300).optional(),
    /** Embedded skins, each a `catcup.skin` archive. */
    skins: z.array(z.string().min(1).max(300)).default([]),
    defaultSkin: z.string().min(1).max(300).optional(),
    description: z.string().max(500).optional(),
    author: z.string().max(200).optional(),
    license: z.string().max(500).optional(),
    preview: z.string().max(300).optional(),
});
export type GameManifest = z.infer<typeof gameManifestSchema>;

export interface GamePackFieldNote {
    file: string;
    path: string;
}

// --- state.json ------------------------------------------------------------

/**
 * The value types a declared key may carry.
 *
 * Deliberately the set a save file can be read and diffed by hand in: no
 * nested object without a `record` of scalars, no null, no union. A state that
 * needs a shape beyond these is a state that wanted a `set` and an id.
 */
export const GAME_STATE_TYPES = ['integer', 'number', 'string', 'boolean', 'enum', 'set', 'record'] as const;
export type GameStateType = (typeof GAME_STATE_TYPES)[number];

/**
 * One key's declaration.
 *
 * `min`/`max` apply to `integer` and `number` and clamp an `add`, which is what
 * keeps a reward from going negative on a currency. An effect that *sets* out of
 * range is refused rather than clamped, because a clamp on a set would hide a
 * bug in the pack.
 */
export const gameStateDeclarationSchema = z.looseObject({
    type: z.enum(GAME_STATE_TYPES),
    /**
     * The value a key starts at.
     *
     * One union covering every type above rather than a per-type field: the
     * `type` is what decides how this is read, and a `default` that disagrees
     * with its `type` is refused at the point of use with both named, which is
     * a better message than a shape error here could give.
     */
    default: z
        .union([z.number(), z.string(), z.boolean(), z.array(z.string()), z.record(z.string(), z.boolean())])
        .optional(),
    /** `enum` only: the values it may hold. */
    values: z.array(z.string().max(200)).optional(),
    /** `set` and `record` only: the element type. Only `string` and `boolean` today. */
    of: z.enum(['string', 'boolean']).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    /** Shown by a `meter` view; a key without one is not a gauge. */
    label: z.string().max(200).optional(),
});
export type GameStateDeclaration = z.infer<typeof gameStateDeclarationSchema>;

export const gameStateFileSchema = z.looseObject({
    format: z.literal('catcup.gameState').default('catcup.gameState'),
    formatVersion: z.literal(1).default(1),
    keys: z.record(z.string(), gameStateDeclarationSchema),
});
export type GameStateFile = z.infer<typeof gameStateFileSchema>;

export const gameConditionSchema = z.looseObject({
    key: z.string().min(1),
    op: z.enum(['==', '!=', '>=', '<=', 'has', 'not has']),
    value: z.union([z.number(), z.string(), z.boolean()]),
});
export type GameCondition = z.infer<typeof gameConditionSchema>;

// --- tools.json ------------------------------------------------------------

/** The five effect kinds. RFC 0005 §`Tools` is the argument for exactly these. */
export const GAME_EFFECT_KINDS = ['state', 'list', 'directive', 'random', 'dismiss'] as const;
export type GameEffectKind = (typeof GAME_EFFECT_KINDS)[number];

/** The parameters a tool declares for the model to fill. */
export const gameToolParamSchema = z.looseObject({
    type: z.enum(['integer', 'number', 'string', 'boolean']),
    required: z.boolean().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    maxLength: z.number().int().positive().optional(),
    /** `enum` shorthand for a string parameter: the only values the model may send. */
    values: z.array(z.string().max(200)).optional(),
    description: z.string().max(500).optional(),
});
export type GameToolParam = z.infer<typeof gameToolParamSchema>;

/**
 * An effect, as a tool or a task declares it.
 *
 * `$name` anywhere a value is expected substitutes the tool's parameter of that
 * name; the substitution is typed against the parameter's declaration before it
 * is applied, so a string never reaches an integer key.
 *
 * `dismiss` nests, which is the only recursion in the format: dismissing a task
 * costs something, and the cost is effects. The type is written out rather than
 * inferred because TypeScript cannot infer a schema that references itself;
 * the interface is the contract and the schema is held to it.
 */
export interface GameEffect {
    kind: GameEffectKind;
    /** `state`, `list`: the key, bare or namespaced. `directive`: what to show. */
    key?: string | undefined;
    directive?: 'timer' | 'picture' | 'audio' | 'feed' | undefined;
    asset?: string | undefined;
    text?: string | undefined;
    op?: 'add' | 'set' | 'toggle' | 'append' | 'remove' | undefined;
    by?: number | string | undefined;
    value?: number | string | boolean | undefined;
    /** A literal, or `$name` to take it from the tool's parameter. */
    seconds?: number | string | undefined;
    /** `random`: a `;`-separated (or `separator`-separated) list to pick from. */
    from?: string | undefined;
    separator?: string | undefined;
    /** `dismiss`: what it costs. */
    cost?: GameEffect[] | undefined;
    /** Unknown fields a newer format adds, preserved on read. */
    [key: string]: unknown;
}

export const gameEffectSchema: z.ZodType<GameEffect> = z.looseObject({
    kind: z.enum(GAME_EFFECT_KINDS),
    key: z.string().max(200).optional(),
    directive: z.enum(['timer', 'picture', 'audio', 'feed']).optional(),
    asset: z.string().max(300).optional(),
    text: z.string().max(1000).optional(),
    op: z.enum(['add', 'set', 'toggle', 'append', 'remove']).optional(),
    by: z.union([z.number(), z.string()]).optional(),
    value: z.union([z.number(), z.string(), z.boolean()]).optional(),
    seconds: z.union([z.number().int().min(0).max(86400), z.string().max(40)]).optional(),
    from: z.string().max(2000).optional(),
    separator: z.string().max(8).optional(),
    cost: z.array(z.lazy(() => gameEffectSchema)).optional(),
});

export const gameToolSchema = z.looseObject({
    description: z.string().max(1000).optional(),
    params: z.record(z.string(), gameToolParamSchema).default({}),
    required: z.array(z.string()).default([]),
    effect: gameEffectSchema,
    /** A task this tool completes, when a tool is how a rule is satisfied. */
    completes: z.string().max(200).optional(),
});
export type GameTool = z.infer<typeof gameToolSchema>;

export const gameToolsFileSchema = z.looseObject({
    format: z.literal('catcup.gameTools').default('catcup.gameTools'),
    formatVersion: z.literal(1).default(1),
    tools: z.record(z.string(), gameToolSchema),
});
export type GameToolsFile = z.infer<typeof gameToolsFileSchema>;

// --- tasks and content -----------------------------------------------------

/**
 * The task kinds the host runner implements.
 *
 * `rhythm` is the hard one — audio that stays in sync with highlights — and it
 * is last on purpose: the other five prove the runner before the one that needs
 * a clock. A `composite` is a list of children and needs no renderer of its own.
 */
export const GAME_TASK_KINDS = ['instant', 'duration', 'timed', 'sequence', 'rhythm', 'counter', 'composite'] as const;
export type GameTaskKind = (typeof GAME_TASK_KINDS)[number];

/**
 * One task definition, as a pack writes it.
 *
 * `composite` nests, so this type is written out for the same reason
 * `GameEffect` is: TypeScript cannot infer a schema that references itself.
 */
export interface GameTaskDefinition {
    id: string;
    kind: GameTaskKind;
    label: string;
    prompt?: string | undefined;
    /** `duration`: how long the person must stay with it. `timed`: a deadline. */
    seconds?: number | undefined;
    /** `sequence`: the steps, confirmed one at a time. */
    steps?: string[] | undefined;
    /** `rhythm`: beats per minute, how many beats, and the audio to play. */
    bpm?: number | undefined;
    beats?: number | undefined;
    audio?: string | undefined;
    /** `counter`: how many times it must be repeated. */
    count?: number | undefined;
    /** `composite`: the children, run in order. */
    children?: GameTaskDefinition[] | undefined;
    /** All conditions must hold before this task or its children can run. */
    when?: GameCondition[] | undefined;
    /** Applied when the task completes, in order, in the same state write. */
    onComplete: GameEffect[];
    /** Applied when the person dismisses it instead of doing it. */
    dismissCost: GameEffect[];
    /** Unknown fields a newer format adds, preserved on read. */
    [key: string]: unknown;
}

const gameTaskShape = {
    id: z.string().min(1).max(120),
    kind: z.enum(GAME_TASK_KINDS),
    label: z.string().min(1).max(300),
    prompt: z.string().max(2000).optional(),
    seconds: z.number().int().min(0).max(86400).optional(),
    steps: z.array(z.string().max(500)).optional(),
    bpm: z.number().int().min(20).max(400).optional(),
    beats: z.number().int().min(1).max(2000).optional(),
    audio: z.string().max(300).optional(),
    count: z.number().int().min(1).max(1000).optional(),
    children: z.array(z.lazy(() => gameTaskSchema)).optional(),
    when: z.array(gameConditionSchema).optional(),
    onComplete: z.array(gameEffectSchema).default([]),
    dismissCost: z.array(gameEffectSchema).default([]),
};
export const gameTaskSchema: z.ZodType<GameTaskDefinition> = z.looseObject(gameTaskShape);

/**
 * The weekdays a `schedule` view can lay out, Sunday first.
 *
 * Three letters and no locale: this is a **declaration** an author writes in a
 * pack and the host stores, not something the interface prints. The screen
 * reads it through the message deck and `Intl`, so a Chinese weekday grid says
 * 周一 without the pack knowing what language it is read in.
 */
export const GAME_WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export type GameWeekday = (typeof GAME_WEEKDAYS)[number];

export const gameWeekdaySchema = z.enum(GAME_WEEKDAYS);

/**
 * One entity: a course, a class, an item, an achievement.
 *
 * `requires` names task ids, not entity ids: an entity is unlocked when every
 * task it requires has been completed and every state condition holds.
 */
export const gameEntitySchema = z.looseObject({
    id: z.string().min(1).max(120),
    name: z.string().min(1).max(300),
    description: z.string().max(4000).optional(),
    /** Grouping key for an `entity_list` with `groupBy: 'tier'`. */
    tier: z.union([z.number(), z.string()]).optional(),
    requires: z.array(z.string().max(120)).default([]),
    when: z.array(gameConditionSchema).optional(),
    /**
     * The weekday(s) a `schedule` view places this entity on.
     *
     * Optional and unused by every other view: an entity with no `days` is not
     * a class, so a pack that never had a timetable gains nothing it must
     * answer. A schedules view reads this and each entity's own completions to
     * draw a week, which is what makes attendance a fact rather than a badge.
     */
    days: z.array(gameWeekdaySchema).optional(),
    media: z.string().max(300).optional(),
    tags: z.array(z.string().max(80)).default([]),
    tasks: z.array(gameTaskSchema).default([]),
});
export type GameEntity = z.infer<typeof gameEntitySchema>;

export const gameContentFileSchema = z.looseObject({
    format: z.literal('catcup.gameContent').default('catcup.gameContent'),
    formatVersion: z.literal(1).default(1),
    /** A name for the kind of entity this file holds; shown as a view's group title. */
    kind: z.string().max(120).optional(),
    entities: z.array(gameEntitySchema).default([]),
});
export type GameContentFile = z.infer<typeof gameContentFileSchema>;

// --- views.json ------------------------------------------------------------

/**
 * The nine view types. The host owns their rendering; a pack says which one and
 * where its content comes from. There is no tenth without a host change, and
 * that is the answer to "how does a plugin get a view the host does not have".
 */
export const GAME_VIEW_TYPES = [
    'entity_list',
    'entity_detail',
    'task_runner',
    'schedule',
    'progress',
    'gallery',
    'wardrobe',
    'meter',
    'feed',
] as const;
export type GameViewType = (typeof GAME_VIEW_TYPES)[number];

export const gameViewSchema = z.looseObject({
    /**
     * Which host component draws this view.
     *
     * Named `view` rather than `type` so the manifest's own `format`/`type`
     * vocabulary does not collide with it inside one JSON document: a reader
     * scanning a file for "what kind of thing is this" finds exactly one answer
     * per file.
     */
    view: z.enum(GAME_VIEW_TYPES),
    title: z.string().max(200).optional(),
    /** A `content/*.json` path this view reads. */
    source: z.string().max(300).optional(),
    /** The id of another view in this file, for a list that opens a detail. */
    detail: z.string().max(120).optional(),
    /** An `entity_list` grouping: `tier`, `kind` or a tag. */
    groupBy: z.string().max(80).optional(),
    /**
     * How media is used, which depends on the view.
     *
     * `entity_detail` takes `image` (show the entity's own media) or `none`;
     * `gallery` and `wardrobe` take the media ids to lay out, in order. One
     * field rather than three because a view type reads exactly one meaning of
     * it, and three fields would let a pack set two that disagree.
     */
    media: z.union([z.enum(['image', 'none']), z.array(z.string().max(200))]).optional(),
    /** `entity_detail`: the view that runs this entity's tasks. */
    taskRunner: z.string().max(120).optional(),
    /** `progress`: which levels get a grade row. */
    grades: z.array(z.string().max(80)).optional(),
    /** `meter`: the state keys to show as gauges. Omitted means every labelled key. */
    keys: z.array(z.string().max(200)).optional(),
    /** `feed`: how long one item stays on screen. */
    seconds: z.number().int().min(1).max(3600).optional(),
});
export type GameView = z.infer<typeof gameViewSchema>;

/** Schema keys for non-blocking import notes. Loose parsing still preserves other keys. */
export const GAME_PACK_FIELD_KEYS = {
    manifest: Object.keys(gameManifestSchema.shape),
    entity: Object.keys(gameEntitySchema.shape),
    task: Object.keys(gameTaskShape),
    view: Object.keys(gameViewSchema.shape),
};

export const gameViewsFileSchema = z.looseObject({
    format: z.literal('catcup.gameViews').default('catcup.gameViews'),
    formatVersion: z.literal(1).default(1),
    /**
     * The view the game opens on. The first declared one when omitted.
     *
     * Named `main` inside `views.json` because that is what it means to an
     * author reading the file, but flattened away by `gameViewsOf`: a caller
     * wants "which one" and "all of them", not a third name for the same thing.
     */
    mainView: z.string().max(120).optional(),
    views: z.record(z.string(), gameViewSchema),
});
export type GameViewsFile = z.infer<typeof gameViewsFileSchema>;

/**
 * The views a pack actually has, with the fallback a minimal pack gets.
 *
 * A pack may ship no `views.json` at all, and one that does may still be
 * missing `main`; either way the game has to open on something. The default is
 * an `entity_list` over the first content file, because "which entity" is the
 * question every pack can answer.
 */
export function gameViewsOf(
    views: GameViewsFile | null,
    content: readonly string[],
): { main: string; views: Record<string, GameView> } {
    if (views && Object.keys(views.views).length > 0) {
        const declared = views.mainView && views.views[views.mainView] ? views.mainView : undefined;
        const main = declared ?? Object.keys(views.views)[0] ?? 'entities';
        return { main, views: views.views };
    }
    return {
        main: 'entities',
        views: {
            entities: {
                view: 'entity_list',
                title: 'Content',
                ...(content[0] ? { source: content[0] } : {}),
            },
        },
    };
}

// --- a save ----------------------------------------------------------------

/**
 * A task the player started and has not finished.
 *
 * The clock, a counter's tally and a sequence's place live on the **save**, not
 * in the browser, because a pack that asks a person to hold for thirty minutes
 * cannot lose that half hour to a page reload (RFC 0008 §3.3). One record per
 * save rather than a map: a person runs one practice at a time, and a map
 * invites two clocks that both claim to be running.
 *
 * `startedAt` is the **server's** time, written here on the begin request and
 * never taken from the client, so the duration floor `durationRefusal` enforces
 * is measured against a clock the person's browser cannot move.
 */
export const gameTaskProgressSchema = z.looseObject({
    taskId: z.string().min(1).max(120),
    /** ISO time the clock began, or the count's first tap was written. */
    startedAt: z.string(),
    /** `counter`: how many repeats are done. Absent for every other kind. */
    count: z.number().int().min(0).max(1000).optional(),
    /** `sequence`: which step is showing, zero-based. Absent for every other kind. */
    step: z.number().int().min(0).max(500).optional(),
});
export type GameTaskProgress = z.infer<typeof gameTaskProgressSchema>;

/**
 * One task's completion, with the server's time.
 *
 * Recorded on the save rather than in state, because a save's state is written
 * by effects a pack declares and a timestamp is not one of them: a school pack
 * that schedules a class on Monday needs to know the class was *done* on Monday,
 * and a state key would have to hold the time as a string a `set` effect could
 * invent (RFC 0008 §3.4). A schedule, a streak and a fatigue rule read this one
 * list; nothing writes it but the completion route.
 */
export const gameCompletionSchema = z.looseObject({
    taskId: z.string().min(1).max(120),
    /** ISO time the completion was recorded, from the server's clock. */
    at: z.string(),
});
export type GameCompletion = z.infer<typeof gameCompletionSchema>;

/** The save's own bookkeeping file, `games/<gameId>/game.json`. */
export const gameSaveFileSchema = z.looseObject({
    format: z.literal('catcup.gameSave').default('catcup.gameSave'),
    formatVersion: z.literal(1).default(1),
    /** The pack this save was started from. */
    packId: z.string().min(1).max(120),
    /** The pack version at the time, so an upgrade is visible rather than guessed. */
    packVersion: z.string().max(60),
    name: z.string().min(1).max(200),
    created: z.string(),
    /** How many automatic checkpoints to keep. Manual saves are never evicted. */
    autoSaveLimit: z.number().int().min(1).max(200).default(10),
    /** The one task left running, if any. Removed when it finishes or is dismissed. */
    inProgress: gameTaskProgressSchema.nullable().optional(),
    /**
     * When each finished task was finished, one entry per task id.
     *
     * Append-only in the ordinary run: a task that is done cannot be completed
     * again, so its entry only changes if a pack moves it back out of its
     * `completed` set. A repeated id replaces the earlier entry and moves it to
     * the end, which keeps "one entry per task" true without ever rewriting the
     * list's meaning: the newest completion is last.
     */
    completions: z.array(gameCompletionSchema).optional(),
});
export type GameSaveFile = z.infer<typeof gameSaveFileSchema>;

/**
 * One checkpoint: a **full** state copy rather than a diff.
 *
 * State is kilobytes, and a copy is simpler to write, simpler to read by hand
 * and immune to a corrupted chain — which is the difference between rolling
 * back and losing the run.
 */
export const gameCheckpointSchema = z.looseObject({
    id: z.string().min(1).max(80),
    kind: z.enum(['manual', 'auto']),
    reason: z.string().max(200).optional(),
    at: z.string(),
    label: z.string().max(300).optional(),
    state: z.record(z.string(), z.unknown()),
    /**
     * Where the chat was when this was taken, so "state and chat" rollback has
     * something to branch from. Absent for a save taken with no chat open.
     */
    anchor: z.object({ chatId: z.string().max(300), messageIndex: z.number().int().min(0) }).optional(),
});
export type GameCheckpoint = z.infer<typeof gameCheckpointSchema>;

/** The reasons a checkpoint is written automatically. */
export const GAME_CHECKPOINT_REASONS = ['task-completed', 'task-dismissed', 'state-changed', 'manual'] as const;
export type GameCheckpointReason = (typeof GAME_CHECKPOINT_REASONS)[number];

/** A state value as a save holds it. */
export type GameStateValue = number | string | boolean | string[] | Record<string, boolean>;
export type GameState = Record<string, GameStateValue>;

// --- what the API sends -----------------------------------------------------

/** A pack as a library row lists it. */
export interface GamePackSummary {
    id: string;
    name: string;
    version: string;
    namespace: string;
    description?: string;
    installedAt: string;
    entityCount: number;
    assetCount: number;
}

/** An installed pack, with everything a render needs. */
export interface InstalledGamePack {
    id: string;
    name: string;
    version: string;
    namespace: string;
    description?: string;
    installedAt: string;
    state: Record<string, GameStateDeclaration>;
    tools: Record<string, GameTool>;
    views: { main: string; views: Record<string, GameView> };
    content: Array<{ path: string; body: GameContentFile }>;
    mediaIndex: string | null;
    assetCount: number;
    entityCount: number;
}

/** A save as a list row shows it. */
export interface GameSaveSummary {
    id: string;
    name: string;
    packId: string;
    packVersion: string;
    created: string;
    autoSaveLimit: number;
    checkpointCount: number;
    /** The one task left running, so a runner can resume it after a reload. */
    inProgress: GameTaskProgress | null;
    /**
     * When each finished task was finished, oldest first. A schedule view reads
     * this; a run that predates the field has an empty list, which reads as
     * "nothing is known about when" rather than "nothing is done" — the
     * completion set in state is still what says what is done.
     */
    completions: GameCompletion[];
    /** `null` when the pack it was started from is no longer installed. */
    pack: { id: string; name: string; version: string } | null;
}

/** An entity as a save sends it: the content, plus where it came from. */
export interface GameEntityView extends GameEntity {
    /** The content file it was declared in. */
    source: string;
    /** `content/*.json`'s `kind`, when it names one. */
    kind: string | null;
}

/** Everything one paint of a game needs. */
export interface GameSaveBundle {
    save: GameSaveSummary;
    state: Record<string, GameStateValue>;
    /** Anything wrong with the save's state file, so a person can fix it. */
    problems: string[];
    pack: { id: string; name: string; version: string; namespace: string; description?: string };
    views: { main: string; views: Record<string, GameView> };
    declarations: Record<string, GameStateDeclaration>;
    /** A media id to the archive path it resolves to, so a view can build a URL. */
    media: Record<string, string>;
    entities: GameEntityView[];
}

/** What a state-changing route answers with. */
export interface GameWriteResult {
    state: Record<string, GameStateValue>;
    changes: Array<{ key: string; before?: GameStateValue; after?: GameStateValue }>;
    directives: Array<{
        directive: 'timer' | 'picture' | 'audio' | 'feed';
        seconds?: number;
        text?: string;
        asset?: string;
    }>;
    picks: string[];
}

/**
 * The switch that makes a chat part of a game.
 *
 * One key in `chat_metadata`, beside the director's — the two compose, and a
 * chat with neither produces the same prompt and the same file it always did.
 * `gameId` is the **save's** id (`games/<gameId>/`), which is where the run's
 * state lives; a chat only points at it.
 */
export const chatGameSchema = z.looseObject({
    gameId: z.string().min(1).max(200),
});
export type ChatGame = z.infer<typeof chatGameSchema>;

/** Read a chat's game binding, or `null` when it is not part of a game. */
export function gameOf(metadata: Record<string, unknown> | null | undefined): ChatGame | null {
    const raw = metadata?.game;
    if (!raw || typeof raw !== 'object') {
        return null;
    }
    const parsed = chatGameSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
}

/** What a conversation is bound to, as both chat kinds report it. */
export interface ChatGameView {
    gameId: string | null;
}

/** One turn's record, as the debugger shows it. */
export interface GameTurnTrace {
    at: string;
    chatId: string;
    gameId: string | null;
    /** Every line the block proposed, accepted or not. */
    proposed: string[];
    /** Lines the parser could not read. */
    unreadable: Array<{ line: string; reason: string }>;
    /** Lines the pack's declarations refused. */
    rejected: Array<{ line: string; reason: string }>;
    /** The tools that were applied, in order. */
    applied: string[];
    changes: Array<{ key: string; before?: GameStateValue; after?: GameStateValue }>;
    picks: string[];
    truncated: boolean;
    /** A whole-block refusal that was not a line's fault. */
    refusal?: string;
}
