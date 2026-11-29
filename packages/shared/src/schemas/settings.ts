import { z } from 'zod';

import { DEFAULT_MEMORY_PROMPT, DEFAULT_MEMORY_TEMPLATE } from '../memory.js';
import { DEFAULT_IM_SETTINGS, imSettingsPatchSchema, imSettingsSchema } from './im.js';
import {
    DEFAULT_IMAGE_GENERATION_SETTINGS,
    imageGenerationPatchSchema,
    imageGenerationSettingsSchema,
} from './images.js';
import { type ProviderPublic, providerConfigSchema } from './provider.js';
import {
    DEFAULT_QUICK_REPLY_SETTINGS,
    quickReplySettingsPatchSchema,
    quickReplySettingsSchema,
} from './quickreplies.js';
import { DEFAULT_TTS_SETTINGS, ttsSettingsPatchSchema, ttsSettingsSchema } from './tts.js';

export const generationSettingsSchema = z.object({
    temperature: z.number().min(0).max(2).default(1),
    topP: z.number().min(0).max(1).default(1),
    maxTokens: z.number().int().min(1).max(200000).default(2048),
    contextSize: z.number().int().min(512).max(2000000).default(32768),
    stream: z.boolean().default(true),
});
export type GenerationSettings = z.infer<typeof generationSettingsSchema>;

export const DEFAULT_GENERATION_SETTINGS: GenerationSettings = {
    temperature: 1,
    topP: 1,
    maxTokens: 2048,
    contextSize: 32768,
    stream: true,
};

/**
 * A persona: how the model addresses the person, and who they are playing.
 *
 * `name` and `description` are the original two fields and the common case. The
 * three optional fields let a persona carry a character card's voice, which is
 * what makes "play as this character" mean something — a distilled cast member
 * arrives with a personality and a way of speaking, and losing them on the way
 * into a persona would leave only a description.
 *
 * Every new field defaults to empty, so a `settings.json` written before they
 * existed reads back unchanged and produces the same prompt it always did.
 */
export const personaSchema = z.object({
    /**
     * What the model calls the person, and the word it sees in `{{user}}`.
     *
     * Not `You`: the Main Prompt reads "replying to {{user}}", and "You" next to
     * a character's name is the one second-person word in the system block. The
     * models this was tested against read it as the narrator addressing the
     * reader rather than as a name, and answered as if they were the user.
     * `User` is a neutral placeholder that reads as a seat, which is what the
     * field is — a real name typed in here replaces it.
     */
    name: z.string().trim().min(1).max(80).default('User'),
    description: z.string().max(10000).default(''),
    /** How they behave and speak, injected after the description when present. */
    personality: z.string().max(10000).optional(),
    /** Where the scene starts, injected after the description when present. */
    scenario: z.string().max(10000).optional(),
    /**
     * The persona's own voice, as `{{user}}: …` turns.
     *
     * Always the *user* side of the examples, never the assistant's: an example
     * where the persona speaks as the reply would teach the model to write the
     * persona's lines from the wrong seat.
     */
    mesExample: z.string().max(20000).optional(),
});
export type PersonaSettings = z.infer<typeof personaSchema>;

/** One of the personas a user can switch between. */
export const personaEntrySchema = personaSchema.extend({
    id: z.string().min(1),
});
export type Persona = z.infer<typeof personaEntrySchema>;

/**
 * A persona as a library row sees it.
 *
 * `scope` says which file holds it: this profile's `settings.json` or
 * `data/shared/personas.json`. `shadowed` marks a profile persona that hides a
 * shared one of the same id.
 */
export interface PersonaView extends Persona {
    scope: 'profile' | 'shared';
    shadowed?: boolean;
}

export const DEFAULT_PERSONA: PersonaSettings = {
    name: 'User',
    description: '',
};

/**
 * The name every build before this one wrote for the built-in persona.
 *
 * It is kept only so the settings loader can recognise and correct it: a
 * profile whose persona is still this name was never given one by the person,
 * and the word is the confusion this release removes. A name that is anything
 * else is a choice and is not touched.
 */
export const LEGACY_DEFAULT_PERSONA_NAME = 'You';

/**
 * Id given to the persona derived from the single-persona field that files
 * written before the persona list existed carry.
 */
export const LEGACY_PERSONA_ID = 'default';

export const uiSettingsSchema = z.object({
    /**
     * The interface language, as a BCP 47 tag — `en`, `zh-CN`.
     *
     * A code rather than a deck: the translation ships with the app, and a
     * settings file naming a language this build does not carry opens in English
     * rather than failing, which is the same rule `skinId` follows. Per profile,
     * like the skin: a profile is the unit that decides how the app presents
     * itself.
     */
    language: z.string().default('en'),
    /** The built-in theme's name — always `tavern-dark`; kept for round-tripping. */
    theme: z.string().default('tavern-dark'),
    /**
     * The id of the skin applied to the window, or empty for the built-in theme.
     *
     * An id rather than the skin itself: a skin is a file a person installs, and
     * copying its values into `settings.json` would mean an edit to the file no
     * longer reached the theme. An id that no longer resolves falls back to the
     * built-in palette and says so, which is the same rule every other broken
     * reference in this app follows.
     */
    skinId: z.string().default(''),
});
export type UiSettings = z.infer<typeof uiSettingsSchema>;

export const DEFAULT_UI_SETTINGS: UiSettings = {
    language: 'en',
    theme: 'tavern-dark',
    skinId: '',
};

/**
 * World info configuration. Field names follow SillyTavern's settings so the
 * values stay recognizable; `globalBooks` is ST's `world_info.globalSelect`.
 */
export const worldInfoConfigSchema = z.object({
    /** Book ids (file names without `.json`) applied to every chat. */
    globalBooks: z.array(z.string()).default([]),
    depth: z.number().int().min(0).max(1000).default(2),
    budgetPercent: z.number().min(0).max(100).default(25),
    budgetCap: z.number().int().min(0).default(0),
    caseSensitive: z.boolean().default(false),
    matchWholeWords: z.boolean().default(false),
    useGroupScoring: z.boolean().default(false),
    recursive: z.boolean().default(false),
    minActivations: z.number().int().min(0).max(100).default(0),
    minActivationsDepthMax: z.number().int().min(0).max(100).default(0),
    maxRecursionSteps: z.number().int().min(0).max(10).default(0),
    /**
     * Let a BM25 pass add entries the keyword keys missed.
     *
     * Off by default. It is a deliberate divergence from SillyTavern, which
     * matches on literal substrings only, so a book that behaves one way there
     * can surface more entries here. It only ever adds: nothing a keyword
     * matched is removed, which is the same contract ST's Vector Storage
     * extension keeps with `WORLDINFO_FORCE_ACTIVATE`.
     */
    lexicalMatch: z.boolean().default(false),
    /** Minimum BM25 score, as a fraction of this scan's best hit. */
    lexicalThreshold: z.number().min(0).max(1).default(0.35),
    /** Cap on entries one lexical pass may add. */
    lexicalLimit: z.number().int().min(1).max(50).default(10),
});
export type WorldInfoConfig = z.infer<typeof worldInfoConfigSchema>;

export const DEFAULT_WORLD_INFO_CONFIG: WorldInfoConfig = {
    globalBooks: [],
    depth: 2,
    budgetPercent: 25,
    budgetCap: 0,
    caseSensitive: false,
    matchWholeWords: false,
    useGroupScoring: false,
    recursive: false,
    minActivations: 0,
    minActivationsDepthMax: 0,
    maxRecursionSteps: 0,
    lexicalMatch: false,
    lexicalThreshold: 0.35,
    lexicalLimit: 10,
};

/**
 * A partial world info update for `PATCH /api/settings`.
 *
 * `worldInfoConfigSchema.partial()` still applies each field's default in Zod 4,
 * so a patch carrying only `globalBooks` — which is what the settings panel's
 * book checkbox sends — would reset every other scan parameter to its default.
 * This schema keeps unspecified fields absent, so the storage merge leaves them
 * alone. Same reason and same shape as `memorySettingsPatchSchema`.
 */
export const worldInfoConfigPatchSchema = z.object({
    globalBooks: z.array(z.string()).optional(),
    depth: z.number().int().min(0).max(1000).optional(),
    budgetPercent: z.number().min(0).max(100).optional(),
    budgetCap: z.number().int().min(0).optional(),
    caseSensitive: z.boolean().optional(),
    matchWholeWords: z.boolean().optional(),
    useGroupScoring: z.boolean().optional(),
    recursive: z.boolean().optional(),
    minActivations: z.number().int().min(0).max(100).optional(),
    minActivationsDepthMax: z.number().int().min(0).max(100).optional(),
    maxRecursionSteps: z.number().int().min(0).max(10).optional(),
    lexicalMatch: z.boolean().optional(),
    lexicalThreshold: z.number().min(0).max(1).optional(),
    lexicalLimit: z.number().int().min(1).max(50).optional(),
});
export type WorldInfoConfigPatch = z.infer<typeof worldInfoConfigPatchSchema>;

/** Author's Note settings, mirroring SillyTavern's note extension. */
export const authorNoteSchema = z.object({
    enabled: z.boolean().default(false),
    /** Injected text; empty disables the note even when `enabled` is true. */
    prompt: z.string().default(''),
    /** Insert the note every N user messages. */
    interval: z.number().int().min(1).max(100).default(1),
    /** `0` in prompt, `1` in chat, `2` before prompt. */
    position: z.number().int().min(0).max(2).default(1),
    depth: z.number().int().min(0).max(10000).default(4),
    /** `0` system, `1` user, `2` assistant. */
    role: z.number().int().min(0).max(2).default(0),
    /** Let world info scan the composed note. */
    scan: z.boolean().default(false),
});
export type AuthorNoteSettings = z.infer<typeof authorNoteSchema>;

export const DEFAULT_AUTHOR_NOTE: AuthorNoteSettings = {
    enabled: false,
    prompt: '',
    interval: 1,
    position: 1,
    depth: 4,
    role: 0,
    scan: false,
};

/**
 * Summary memory, mirroring SillyTavern's Memory extension.
 *
 * `enabled` is CatCup's opt-in for automatic updates; a summary that already
 * exists is still injected (unless `position` is -1) and can always be created
 * or edited by hand. SillyTavern instead has a `memoryFrozen` pause switch and
 * opt-in by enabling the extension.
 */
export const memorySettingsSchema = z.object({
    /** Update the summary automatically after replies. */
    enabled: z.boolean().default(false),
    /**
     * Never re-summarise: each summary covers a settled range and is final.
     *
     * Off by default, which keeps the SillyTavern behaviour exactly: every
     * summary is a rewrite of the one before, so detail that does not fit the
     * word limit is lost at each step and never comes back. On, the chain is
     * append-only and `summary_n` cannot destroy what `summary_{n-1}` held.
     *
     * The stored shape does not change either way — SillyTavern's format puts
     * one summary on each covered message, and older anchors are already
     * preserved in the file and ignored by the read path.
     */
    appendOnly: z.boolean().default(false),
    /** Prompt sent to the model to request a summary; `{{words}}` is expanded. */
    prompt: z.string().max(10000).default(DEFAULT_MEMORY_PROMPT),
    /** Template wrapped around the summary when it enters the prompt. */
    template: z.string().max(2000).default(DEFAULT_MEMORY_TEMPLATE),
    /** `-1` none, `0` after the main prompt, `1` in chat at `depth`, `2` before it. */
    position: z.number().int().min(-1).max(2).default(0),
    /** `0` system, `1` user, `2` assistant. */
    role: z.number().int().min(0).max(2).default(0),
    depth: z.number().int().min(0).max(10000).default(2),
    /** Let world info scan the summary. */
    scan: z.boolean().default(false),
    /** Target summary length, in words. */
    promptWords: z.number().int().min(25).max(1000).default(200),
    /** Update every N messages since the last summary; `0` disables. */
    promptInterval: z.number().int().min(0).max(250).default(10),
    /** Update every N words since the last summary; `0` disables. */
    promptForceWords: z.number().int().min(0).max(10000).default(0),
    /** Cap on messages sent in one summary request; `0` uses the context budget. */
    maxMessages: z.number().int().min(0).max(250).default(0),
    /** Summary response length; `0` uses the generation setting. */
    responseLength: z.number().int().min(0).max(4096).default(0),
});
export type MemorySettings = z.infer<typeof memorySettingsSchema>;

export const DEFAULT_MEMORY_SETTINGS: MemorySettings = {
    enabled: false,
    appendOnly: false,
    prompt: DEFAULT_MEMORY_PROMPT,
    template: DEFAULT_MEMORY_TEMPLATE,
    position: 0,
    role: 0,
    depth: 2,
    scan: false,
    promptWords: 200,
    promptInterval: 10,
    promptForceWords: 0,
    maxMessages: 0,
    responseLength: 0,
};

/**
 * A partial memory update for `PATCH /api/settings`.
 *
 * `memorySettingsSchema.partial()` still applies each field's default in Zod 4,
 * so a patch carrying only `enabled` would reset every other memory setting.
 * This schema keeps unspecified fields absent.
 */
export const memorySettingsPatchSchema = z.object({
    enabled: z.boolean().optional(),
    appendOnly: z.boolean().optional(),
    prompt: z.string().max(10000).optional(),
    template: z.string().max(2000).optional(),
    position: z.number().int().min(-1).max(2).optional(),
    role: z.number().int().min(0).max(2).optional(),
    depth: z.number().int().min(0).max(10000).optional(),
    scan: z.boolean().optional(),
    promptWords: z.number().int().min(25).max(1000).optional(),
    promptInterval: z.number().int().min(0).max(250).optional(),
    promptForceWords: z.number().int().min(0).max(10000).optional(),
    maxMessages: z.number().int().min(0).max(250).optional(),
    responseLength: z.number().int().min(0).max(4096).optional(),
});
export type MemorySettingsPatch = z.infer<typeof memorySettingsPatchSchema>;

export const appSettingsSchema = z.object({
    version: z.literal(1).default(1),
    activeProviderId: z.string().nullable().default(null),
    /**
     * A model this profile prefers, when the active provider serves it. Sits
     * between the character's own choice and the provider default; empty means
     * no preference.
     */
    profilePreferredModel: z.string().max(200).default(''),
    providers: z.array(providerConfigSchema).default([]),
    /** Active ST OpenAI preset id under `data/presets`, or `null`. */
    activePresetId: z.string().nullable().default(null),
    generation: generationSettingsSchema.default(DEFAULT_GENERATION_SETTINGS),
    /**
     * The personas a user can switch between. Empty only before migration.
     *
     * This is what a profile's file stores: its own personas, no scope. The
     * in-memory settings that `getSettings()` hands back carries
     * `AppSettingsWithPersonaScopes` instead — the same list with the shared
     * personas merged in and each entry stamped with the scope it came from.
     */
    personas: z.array(personaEntrySchema).default([]),
    /** Default persona for chats that do not pin one. */
    activePersonaId: z.string().nullable().default(null),
    ui: uiSettingsSchema.default(DEFAULT_UI_SETTINGS),
    worldInfo: worldInfoConfigSchema.default(DEFAULT_WORLD_INFO_CONFIG),
    authorNote: authorNoteSchema.default(DEFAULT_AUTHOR_NOTE),
    memory: memorySettingsSchema.default(DEFAULT_MEMORY_SETTINGS),
    quickReplies: quickReplySettingsSchema.default(DEFAULT_QUICK_REPLY_SETTINGS),
    tts: ttsSettingsSchema.default(DEFAULT_TTS_SETTINGS),
    imageGeneration: imageGenerationSettingsSchema.default(DEFAULT_IMAGE_GENERATION_SETTINGS),
    im: imSettingsSchema.default(DEFAULT_IM_SETTINGS),
});
export type AppSettings = z.infer<typeof appSettingsSchema>;

export interface SettingsResponse extends Omit<AppSettings, 'providers' | 'personas'> {
    providers: ProviderPublic[];
    /**
     * Every persona this profile can use — its own list merged with the shared
     * one — each carrying the scope it came from, so the editor can say which
     * file an edit belongs to.
     */
    personas: PersonaView[];
    /** Whether a TTS API key is stored; the key itself never leaves the server. */
    ttsHasKey: boolean;
    /** Whether an image generation API key is stored; the key never leaves the server. */
    imageHasKey: boolean;
}

export const settingsPatchSchema = z.object({
    activeProviderId: z.string().nullable().optional(),
    profilePreferredModel: z.string().max(200).optional(),
    activePresetId: z.string().nullable().optional(),
    generation: generationSettingsSchema.partial().optional(),
    personas: z.array(personaEntrySchema).optional(),
    activePersonaId: z.string().nullable().optional(),
    ui: uiSettingsSchema.partial().optional(),
    worldInfo: worldInfoConfigPatchSchema.optional(),
    authorNote: authorNoteSchema.partial().optional(),
    memory: memorySettingsPatchSchema.optional(),
    quickReplies: quickReplySettingsPatchSchema.optional(),
    tts: ttsSettingsPatchSchema.optional(),
    imageGeneration: imageGenerationPatchSchema.optional(),
    im: imSettingsPatchSchema.optional(),
    /** Write-only: stored in data/secrets.json, never returned. Empty clears. */
    ttsApiKey: z.string().max(2000).optional(),
    /** Write-only image generation key, stored beside the TTS key. */
    imageApiKey: z.string().max(2000).optional(),
});
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
