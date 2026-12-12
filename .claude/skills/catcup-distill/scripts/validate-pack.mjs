#!/usr/bin/env node
// Validate a catcup-distill pack before the person tries to import anything.
//
//   node validate-pack.mjs <pack-dir> [--game-only] [--json]
//
// Three things are checked, in the order a failure matters:
//
//   1. Every card and the world book, the way `novel-to-catcup`'s validator
//      checks them. A pack whose cards do not import is not a pack.
//   2. A `game/` folder, when there is one: the manifest, the state
//      declarations, the tool effects and the view types.
//   3. Cross-references between them: an entity requiring a task that does not
//      exist, a tool writing a state key nobody declared, a view pointing at a
//      content file that is not in `manifest.content`, a media id with no entry
//      in the index.
//
// **The rule that keeps this honest: it refuses exactly what the host refuses,
// and no more.** A pack `apps/server` would accept exits 0. This script and the
// host are two readings of one format, and a validator that invented its own
// rules reported 369 problems on a pack that installs — #215 — so anything the
// format merely *prefers* is a note here, never a problem. Problems come in two
// kinds only: what the install refuses, and what the host refuses the first
// time it runs an effect (an op its kind cannot take, a `$name` in a task, a
// `requires` naming an entity instead of a task).
//
// The host is `packages/shared/src/schemas/game.ts` for shapes,
// `apps/server/src/game/resolve.ts` for references and
// `apps/server/src/game/engine.ts` for the version gate. This file may not
// import any of them — a skill runs in a checkout that may never have been
// built — so the agreement is held by a test in `apps/server` that runs this
// script over the app's own sample pack and requires zero problems. When a
// schema changes, that test is what says this file has drifted.
//
// Every message names the file, the row and the field. "Invalid pack" is not a
// thing this script ever says, because a person cannot act on it.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const PROBLEMS = [];
const NOTES = [];

function fail(file, message) {
    PROBLEMS.push(`${file}: ${message}`);
}

// Kept in sync with GAME_PACK_FIELD_KEYS by skillValidator.test.ts.
const GAME_FIELDS = {
    manifest:
        'format formatVersion id name version namespace engine state tools views content media skins defaultSkin description author license preview',
    entity: 'id name description tier requires when days media tags tasks',
    task: 'id kind label prompt seconds steps bpm beats audio count children when onComplete dismissCost',
    view: 'view title source detail groupBy media taskRunner grades keys seconds',
};

function fieldPath(parent, key) {
    return /^[A-Za-z_$][\w$]*$/.test(key) ? (parent ? `${parent}.${key}` : key) : `${parent}[${JSON.stringify(key)}]`;
}

function noteUnknownFields(file, parent, value, kind) {
    const known = GAME_FIELDS[kind].split(' ');
    for (const key of Object.keys(value)) {
        if (!known.includes(key)) note(file, `${fieldPath(parent, key)}: unknown field (kept but ignored)`);
    }
}

function note(file, message) {
    NOTES.push(`${file}: ${message}`);
}

function readJson(file) {
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
        fail(file, `not valid JSON — ${error.message}`);
        return null;
    }
}

function isDirectory(path) {
    try {
        return statSync(path).isDirectory();
    } catch {
        return false;
    }
}

function isFile(path) {
    try {
        return statSync(path).isFile();
    } catch {
        return false;
    }
}

function listFiles(dir, extension) {
    if (!isDirectory(dir)) {
        return [];
    }
    return readdirSync(dir)
        .filter((name) => name.toLowerCase().endsWith(extension))
        .sort();
}

function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

/** A string field, checked against the length the host's schema allows. */
function checkString(file, where, value, max, { required = true } = {}) {
    if (value === undefined) {
        if (required) {
            fail(file, `${where} is missing`);
        }
        return false;
    }
    if (typeof value !== 'string') {
        fail(file, `${where} must be a string`);
        return false;
    }
    if (max !== undefined && value.length > max) {
        fail(file, `${where} is ${value.length} characters; the host caps it at ${max}`);
        return false;
    }
    return true;
}

// --- cards -----------------------------------------------------------------

const REQUIRED_CARD_FIELDS = ['name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example'];

/**
 * Read the card JSON out of a PNG card.
 *
 * A PNG card carries its data in `tEXt` chunks, base64-encoded, exactly as
 * SillyTavern and CatCup write it: `ccv3` is preferred when present because it
 * is the newer spec, and `chara` is the V2 fallback.
 */
function readPngCardText(file) {
    let buffer;
    try {
        buffer = readFileSync(file);
    } catch (error) {
        fail(file, `cannot be read — ${error.message}`);
        return null;
    }

    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (buffer.length < 8 || !buffer.subarray(0, 8).equals(signature)) {
        fail(file, 'not a PNG — a card image has to start with the PNG signature');
        return null;
    }

    const texts = new Map();
    let offset = 8;
    while (offset + 8 <= buffer.length) {
        const length = buffer.readUInt32BE(offset);
        const name = buffer.subarray(offset + 4, offset + 8).toString('latin1');
        const data = buffer.subarray(offset + 8, offset + 8 + length);
        if (name === 'tEXt') {
            const separator = data.indexOf(0);
            if (separator > 0) {
                texts.set(
                    data.subarray(0, separator).toString('latin1').toLowerCase(),
                    data.subarray(separator + 1).toString('latin1'),
                );
            }
        }
        if (name === 'IEND') {
            break;
        }
        offset += 12 + length;
    }

    const payload = texts.get('ccv3') ?? texts.get('chara');
    if (!payload) {
        fail(file, 'PNG card has no chara or ccv3 text chunk — import it as a plain image instead');
        return null;
    }

    try {
        return JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
    } catch (error) {
        fail(file, `card chunk is not base64 JSON — ${error.message}`);
        return null;
    }
}

function readCard(file) {
    return file.toLowerCase().endsWith('.png') ? readPngCardText(file) : readJson(file);
}

/** Every card under characters/, checked, returning the names that were found. */
function checkCards(dir) {
    const names = new Set();
    const files = [...listFiles(dir, '.json'), ...listFiles(dir, '.png')];

    if (files.length === 0) {
        note(dir, 'no cards — a Chat or Story pack needs at least one');
    }

    for (const name of files) {
        const file = join(dir, name);
        const card = readCard(file);
        if (!card) {
            continue;
        }

        if (card.spec !== 'chara_card_v2' && card.spec !== 'chara_card_v3') {
            fail(file, `spec is ${JSON.stringify(card.spec)}, expected "chara_card_v2" or "chara_card_v3"`);
        }

        const data = card.data;
        if (!isRecord(data)) {
            fail(file, 'no data object — a flat legacy card imports, but not losslessly');
            continue;
        }

        for (const field of REQUIRED_CARD_FIELDS) {
            if (!nonEmptyString(data[field])) {
                fail(file, `data.${field} is missing or empty`);
            }
        }

        if (!Array.isArray(data.tags) || data.tags.length === 0) {
            fail(file, 'data.tags is empty — tags drive library sorting');
        }

        if (nonEmptyString(data.name)) {
            names.add(data.name.trim());
        }

        const model = data.extensions?.catcup_model;
        if (!isRecord(model)) {
            note(file, 'no data.extensions.catcup_model provenance block');
        } else if (!nonEmptyString(model.source)) {
            fail(file, 'data.extensions.catcup_model has no source');
        }
    }

    return names;
}

// --- the world book -------------------------------------------------------

/** The ST entry template every world book entry must carry in full. */
const REQUIRED_ENTRY_FIELDS = [
    'uid',
    'key',
    'keysecondary',
    'comment',
    'content',
    'constant',
    'selective',
    'selectiveLogic',
    'order',
    'position',
    'disable',
    'group',
    'groupWeight',
    'sticky',
    'cooldown',
    'delay',
    'probability',
    'depth',
    'useProbability',
    'vectorized',
];

function checkWorlds(dir) {
    const files = listFiles(dir, '.json');
    if (files.length === 0) {
        note(dir, 'no world book — a distilled pack usually has one');
    }

    for (const name of files) {
        const file = join(dir, name);
        const book = readJson(file);
        if (!book) {
            continue;
        }

        const entries = isRecord(book.entries) ? book.entries : isRecord(book) ? book : null;
        if (!entries) {
            fail(file, 'no entries map and not a bare uid -> entry map');
            continue;
        }

        const uids = new Set();
        let constants = 0;

        for (const [key, entry] of Object.entries(entries)) {
            if (!isRecord(entry)) {
                fail(file, `entry "${key}" is not an object`);
                continue;
            }

            for (const field of REQUIRED_ENTRY_FIELDS) {
                if (!(field in entry)) {
                    fail(file, `entry "${key}" is missing ${field} — a half-filled entry imports but scores badly`);
                }
            }

            const uid = entry.uid ?? Number(key);
            if (!Number.isInteger(uid)) {
                fail(file, `entry "${key}" has a non-numeric uid`);
            } else if (uids.has(uid)) {
                fail(file, `uid ${uid} appears twice`);
            } else {
                uids.add(uid);
            }

            if (!Array.isArray(entry.key) || entry.key.length === 0) {
                fail(file, `entry "${key}" has no keys — it will never fire`);
            }

            if (!nonEmptyString(entry.content)) {
                fail(file, `entry "${key}" has empty content`);
            }

            if (!nonEmptyString(entry.comment)) {
                note(file, `entry "${key}" has no comment — the editor lists comment and nothing else`);
            }

            if (entry.constant === true) {
                constants += 1;
            }
        }

        if (uids.size > 0 && uids.size < 5) {
            note(file, `only ${uids.size} entries — a book this small may be a card's lorebook instead`);
        }
        if (constants > 1) {
            note(file, `${constants} entries are constant — every one is sent on every turn`);
        }
    }
}

// --- the game pack --------------------------------------------------------
//
// Everything below mirrors `packages/shared/src/schemas/game.ts` term for term.
// The names it uses are the host's: `view` not `type`, `tasks` not `actions`,
// `asset` not `media` inside an effect, `mainView` not `main`, and a `requires`
// that names a **task** id. Each of those was a disagreement once.

/** `KNOWN_FORMATS` in `apps/server/src/packs/catcup.ts`. */
const KNOWN_FORMATS = ['catcup.game'];

/** `GAME_FORMAT_VERSION`: the compatibility contract, refused by name when it differs. */
const FORMAT_VERSION = 1;

/** `GAME_NAMESPACE_PATTERN` — a namespace becomes a key prefix, so the host is strict. */
const NAMESPACE_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;

/** The wrapped files, and the `format` each one's schema is pinned to. */
const FILE_FORMATS = {
    state: 'catcup.gameState',
    tools: 'catcup.gameTools',
    views: 'catcup.gameViews',
    content: 'catcup.gameContent',
};

const STATE_TYPES = ['integer', 'number', 'string', 'boolean', 'enum', 'set', 'record'];
const ELEMENT_TYPES = ['string', 'boolean'];
const EFFECT_KINDS = ['state', 'list', 'directive', 'random', 'dismiss'];
const STATE_OPS = ['add', 'set', 'toggle'];
const LIST_OPS = ['append', 'remove'];
const DIRECTIVES = ['timer', 'picture', 'audio', 'feed'];
const TASK_KINDS = ['instant', 'duration', 'timed', 'sequence', 'rhythm', 'counter', 'composite'];
const VIEW_TYPES = [
    'entity_list',
    'entity_detail',
    'task_runner',
    'schedule',
    'progress',
    'gallery',
    'wardrobe',
    'meter',
    'feed',
];
const PARAM_TYPES = ['integer', 'number', 'string', 'boolean'];
const MEDIA_TYPES = ['image', 'audio', 'font'];

/** The extensions `storage/packMedia.ts` can speak, and so the ones a pack may carry. */
const MEDIA_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg', 'ogg', 'mp3', 'wav', 'flac', 'woff2'];

/** `parseVersion` in `game/engine.ts` reads exactly this and nothing else. */
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/**
 * Unwrap one of the game's JSON files, which all share a header.
 *
 * `state.json`, `tools.json`, `views.json` and each content file are objects
 * with `format`, `formatVersion` and one payload key. Reading the file raw —
 * which this script used to do — makes the header look like data: `format` and
 * `formatVersion` became state keys, and `keys` became a key whose type was
 * undefined. That is the mistake #215 opens with, so the unwrap is in one place
 * and every reader goes through it.
 */
function unwrap(file, raw, kind, payloadKey) {
    if (!isRecord(raw)) {
        fail(file, 'must be a JSON object');
        return null;
    }
    const expected = FILE_FORMATS[kind];
    if (raw.format !== undefined && raw.format !== expected) {
        fail(file, `format is ${JSON.stringify(raw.format)}; ${expected} is what the host reads`);
    }
    if (raw.formatVersion !== undefined && raw.formatVersion !== FORMAT_VERSION) {
        fail(file, `formatVersion is ${JSON.stringify(raw.formatVersion)}; write ${FORMAT_VERSION}`);
    }
    const payload = raw[payloadKey];
    // `keys`, `tools` and `views` are objects; `entities` is an array.
    if (!isRecord(payload) && !Array.isArray(payload)) {
        fail(file, `has no "${payloadKey}" — that is where the host reads it from`);
        return null;
    }
    return payload;
}

/** The manifest's shared header, from RFC 0007, checked against `gameManifestSchema`. */
function checkManifest(file) {
    const manifest = readJson(file);
    if (!manifest) {
        return null;
    }
    if (!isRecord(manifest)) {
        fail(file, 'must be a JSON object');
        return null;
    }

    if (!KNOWN_FORMATS.includes(manifest.format)) {
        fail(file, `format is ${JSON.stringify(manifest.format)} — this skill writes ${KNOWN_FORMATS.join(', ')}`);
    }
    if (manifest.formatVersion !== FORMAT_VERSION) {
        fail(file, `formatVersion is ${JSON.stringify(manifest.formatVersion)} — write ${FORMAT_VERSION}`);
    }

    noteUnknownFields(file, '', manifest, 'manifest');
    checkString(file, 'id', manifest.id, 120);
    checkString(file, 'name', manifest.name, 200);
    // `version` has a default in the schema, so a pack without one installs.
    checkString(file, 'version', manifest.version, 60, { required: false });

    if (!checkString(file, 'namespace', manifest.namespace, 32)) {
        // Already reported as missing or malformed.
    } else if (!NAMESPACE_PATTERN.test(manifest.namespace)) {
        fail(file, 'namespace must be 1-32 lowercase letters, digits, _ or -, starting with a letter');
    }

    // `engine.min` is optional: `engineRefusal` reads no minimum as "runs
    // anywhere", because requiring it would refuse every pack an author forgot
    // to stamp. When it *is* written, the host parses it and refuses a pack it
    // cannot read, so a malformed one is a problem rather than a style choice.
    if (manifest.engine === undefined) {
        note(file, 'no engine.min — the pack runs on any host, including one older than the fields it uses');
    } else if (!isRecord(manifest.engine)) {
        fail(file, 'engine must be an object like { "min": "0.6.0" }');
    } else if (manifest.engine.min !== undefined) {
        if (checkString(file, 'engine.min', manifest.engine.min, 40)) {
            if (!VERSION_PATTERN.test(manifest.engine.min)) {
                fail(file, `engine.min is ${JSON.stringify(manifest.engine.min)} — the host reads only "x.y.z"`);
            }
        }
    }

    if (!checkString(file, 'state', manifest.state, 300)) {
        // A pack with no state file is not a game; the caller stops.
    }
    checkString(file, 'tools', manifest.tools, 300, { required: false });
    checkString(file, 'views', manifest.views, 300, { required: false });
    checkString(file, 'media', manifest.media, 300, { required: false });
    checkString(file, 'description', manifest.description, 500, { required: false });
    checkString(file, 'author', manifest.author, 200, { required: false });
    checkString(file, 'license', manifest.license, 500, { required: false });
    checkString(file, 'preview', manifest.preview, 300, { required: false });

    if (manifest.content === undefined) {
        note(file, 'no content list — a pack with no entities has nothing to play');
    } else if (!Array.isArray(manifest.content)) {
        fail(file, 'content must be an array of file paths');
    } else {
        for (const [index, path] of manifest.content.entries()) {
            checkString(file, `content[${index}]`, path, 300);
        }
    }

    return manifest;
}

/** state.json -> the declared keys and their types, after checking every declaration. */
function checkState(file) {
    const keys = new Map();
    const raw = readJson(file);
    if (!raw) {
        return keys;
    }
    const declarations = unwrap(file, raw, 'state', 'keys');
    if (!declarations) {
        return keys;
    }

    for (const [key, declaration] of Object.entries(declarations)) {
        if (!isRecord(declaration)) {
            fail(file, `"${key}" is not a declaration object`);
            continue;
        }

        const type = declaration.type;
        if (!STATE_TYPES.includes(type)) {
            fail(file, `"${key}" has type ${JSON.stringify(type)} — one of ${STATE_TYPES.join(', ')}`);
            continue;
        }
        keys.set(key, declaration);

        if (type === 'enum') {
            if (!Array.isArray(declaration.values) || declaration.values.length === 0) {
                // The host does not refuse this at install, and cannot: an
                // enum's default falls back to `values[0] ?? ''`, and `''` is
                // never one of the values, so the key can never hold anything.
                fail(file, `"${key}" is an enum with no values — nothing it could ever hold would be valid`);
            } else if (declaration.default !== undefined && !declaration.values.includes(declaration.default)) {
                note(file, `"${key}" has a default that is not one of its values`);
            }
        }

        if ((type === 'set' || type === 'record') && declaration.of !== undefined) {
            if (!ELEMENT_TYPES.includes(declaration.of)) {
                fail(file, `"${key}" has of ${JSON.stringify(declaration.of)} — one of ${ELEMENT_TYPES.join(', ')}`);
            }
        }

        for (const bound of ['min', 'max']) {
            if (declaration[bound] !== undefined && typeof declaration[bound] !== 'number') {
                fail(file, `"${key}".${bound} must be a number`);
            }
        }
        checkString(file, `"${key}".label`, declaration.label, 200, { required: false });

        // Optional in the schema: `defaultFor` supplies one per type. A key
        // with no default still works, which makes this advice rather than a
        // reason to refuse the pack.
        if (!('default' in declaration)) {
            note(file, `"${key}" names no default — a save starts at the type's zero value`);
        }
    }

    return keys;
}

/**
 * One effect, checked against the declared state, the media index and the parameters.
 *
 * `context` carries what the check needs from the rest of the pack. `params` is
 * `null` where a `$name` reference is not allowed at all — a task's effects
 * take literals, and the host refuses a `$name` there the first time the task
 * completes.
 */
function checkEffect(file, where, effect, context) {
    if (!isRecord(effect)) {
        fail(file, `${where} is not an effect object`);
        return;
    }

    if (!EFFECT_KINDS.includes(effect.kind)) {
        fail(file, `${where} has kind ${JSON.stringify(effect.kind)} — one of ${EFFECT_KINDS.join(', ')}`);
        return;
    }

    if (effect.kind === 'state' || effect.kind === 'list') {
        if (!nonEmptyString(effect.key)) {
            fail(file, `${where} has no state key`);
        } else if (!context.keys.has(bareKeyOf(effect.key, context.namespace))) {
            fail(
                file,
                `${where} writes "${effect.key}", which state.json does not declare. ` +
                    'A key is either bare or prefixed with the pack’s own namespace.',
            );
        } else {
            const declaration = context.keys.get(bareKeyOf(effect.key, context.namespace));
            const type = declaration?.type;
            if (effect.kind === 'list' && type !== 'set') {
                fail(file, `${where} appends to "${effect.key}", which is a ${type}, not a set`);
            }
            if (effect.kind === 'state') {
                if (!STATE_OPS.includes(effect.op)) {
                    fail(
                        file,
                        `${where} has op ${JSON.stringify(effect.op)} on a state effect — one of ${STATE_OPS.join(', ')}`,
                    );
                } else if (effect.op === 'add') {
                    if (effect.by === undefined) {
                        fail(file, `${where} adds but has no "by"`);
                    } else if (type !== 'integer' && type !== 'number') {
                        fail(file, `${where} adds a number to "${effect.key}", which is a ${type}`);
                    }
                } else if (effect.op === 'set' && effect.value === undefined && effect.by === undefined) {
                    fail(file, `${where} sets "${effect.key}" but names no value`);
                } else if (effect.op === 'toggle' && type !== 'boolean') {
                    fail(file, `${where} toggles "${effect.key}", which is a ${type}`);
                }
            } else if (!LIST_OPS.includes(effect.op)) {
                fail(file, `${where} has op ${JSON.stringify(effect.op)} — one of ${LIST_OPS.join(', ')}`);
            }
        }
    }

    if (effect.kind === 'directive') {
        if (!DIRECTIVES.includes(effect.directive)) {
            fail(
                file,
                `${where} shows ${JSON.stringify(effect.directive)} — a directive is one of ${DIRECTIVES.join(', ')}`,
            );
        }
        // A picture or a clip names a media id. The field is `asset`; `media`
        // is what the views use, and writing one in the other's place leaves an
        // effect that shows nothing.
        if (effect.media !== undefined && effect.asset === undefined) {
            fail(file, `${where} uses "media" on a directive; the field is "asset"`);
        }
        if (nonEmptyString(effect.asset) && context.mediaIds.size > 0 && !context.mediaIds.has(effect.asset)) {
            fail(file, `${where} shows media "${effect.asset}", which the index does not declare`);
        }
    }

    if (effect.kind === 'random' && !nonEmptyString(effect.from)) {
        fail(file, `${where} has no "from" — a random effect needs something to pick from`);
    }

    checkParamReferences(file, where, effect, context);

    for (const [index, cost] of (Array.isArray(effect.cost) ? effect.cost : []).entries()) {
        checkEffect(file, `${where}.cost[${index}]`, cost, context);
    }
}

/**
 * `$name` may only name one of the tool's parameters.
 *
 * A task's effects are literal — the host has no parameters to fill — so a
 * `$name` in `onComplete` is refused the first time that task completes, long
 * after the pack looked fine. `context.params === null` says "no parameters
 * exist here at all".
 */
function checkParamReferences(file, where, effect, context) {
    const raw = JSON.stringify(effect);
    for (const match of raw.matchAll(/"\$([A-Za-z0-9_]+)"/g)) {
        const name = match[1];
        if (context.params === null) {
            fail(file, `${where} refers to $${name}, but a task’s effects take literals and no parameters`);
        } else if (!context.params.has(name)) {
            fail(file, `${where} refers to $${name}, which is not one of this tool’s parameters`);
        }
    }
}

/** A key's bare form, or the key itself when it carries another namespace. */
function bareKeyOf(key, namespace) {
    const dot = key.indexOf('.');
    if (dot < 0) {
        return key;
    }
    return key.slice(0, dot) === namespace ? key.slice(dot + 1) : key;
}

/** tools.json -> the tool names, after checking every declaration. */
function checkTools(file, context) {
    const names = new Set();
    const raw = readJson(file);
    if (!raw) {
        return names;
    }
    const tools = unwrap(file, raw, 'tools', 'tools');
    if (!tools) {
        return names;
    }

    for (const [name, tool] of Object.entries(tools)) {
        names.add(name);

        if (!isRecord(tool)) {
            fail(file, `"${name}" is not a declaration object`);
            continue;
        }

        if (!nonEmptyString(tool.description)) {
            // Optional in `gameToolSchema`; the model chooses by reading it, so
            // a tool without one is hard to pick rather than unloadable.
            note(file, `"${name}" has no description — the model chooses by reading this`);
        }

        const params = isRecord(tool.params) ? tool.params : {};
        for (const [param, spec] of Object.entries(params)) {
            if (!isRecord(spec)) {
                fail(file, `"${name}".params.${param} is not an object`);
                continue;
            }
            if (!PARAM_TYPES.includes(spec.type)) {
                fail(
                    file,
                    `"${name}".params.${param} has type ${JSON.stringify(spec.type)} — one of ${PARAM_TYPES.join(', ')}`,
                );
                continue;
            }
            if (
                (spec.type === 'integer' || spec.type === 'number') &&
                typeof spec.min === 'number' &&
                typeof spec.max === 'number' &&
                spec.min > spec.max
            ) {
                note(file, `"${name}".params.${param} has min above max — no value can satisfy it`);
            }
        }

        for (const [index, required] of (Array.isArray(tool.required) ? tool.required : []).entries()) {
            if (!nonEmptyString(required)) {
                fail(file, `"${name}".required[${index}] is not a name`);
            } else if (!(required in params)) {
                fail(file, `"${name}" requires "${required}", which is not in params`);
            }
        }

        for (const [param, spec] of Object.entries(params)) {
            if (isRecord(spec) && spec.required === true && !tool.required?.includes(param)) {
                note(file, `"${name}".params.${param} says required: true, but the tool's "required" list omits it`);
            }
        }

        if (!isRecord(tool.effect)) {
            fail(file, `"${name}" has no effect object`);
        } else {
            checkEffect(file, `"${name}".effect`, tool.effect, { ...context, params: new Set(Object.keys(params)) });
        }

        if (tool.completes !== undefined) {
            if (!nonEmptyString(tool.completes)) {
                fail(file, `"${name}".completes must name a task`);
            } else if (context.taskIds && !context.taskIds.has(tool.completes)) {
                fail(file, `"${name}" completes "${tool.completes}", which is not a task in this pack`);
            }
        }
    }

    if (names.size > 10) {
        note(file, `${names.size} tools — a list this long is hard for a model to choose from`);
    }

    return names;
}

/**
 * media/index.json -> the media ids, after checking every path exists.
 *
 * A path is **archive-relative**: `manifest.json` names `media/index.json`, and
 * an asset inside it says `media/posture.png`. That is what the reader does —
 * `findEntry` looks the path up against the archive root — and a reader that
 * resolved paths against the index's own folder would disagree with it.
 */
function checkMedia(file, packDir) {
    const ids = new Set();
    if (!isFile(file)) {
        fail(file, 'the manifest names a media index the archive does not carry');
        return ids;
    }

    const index = readJson(file);
    if (!index) {
        return ids;
    }
    if (!isRecord(index) || !isRecord(index.media)) {
        fail(file, 'needs a "media" object, id -> { type, path }');
        return ids;
    }

    for (const [id, asset] of Object.entries(index.media)) {
        ids.add(id);
        if (!isRecord(asset)) {
            fail(file, `"${id}" is not an asset object`);
            continue;
        }
        if (!MEDIA_TYPES.includes(asset.type)) {
            fail(file, `"${id}" has type ${JSON.stringify(asset.type)} — one of ${MEDIA_TYPES.join(', ')}`);
        }
        if (!nonEmptyString(asset.path)) {
            fail(file, `"${id}" has no path`);
            continue;
        }
        if (asset.path.startsWith('/') || /^[A-Za-z]:/.test(asset.path) || asset.path.split('/').includes('..')) {
            fail(file, `"${id}" has a path outside the pack: ${asset.path}`);
            continue;
        }
        if (!isFile(join(packDir, ...asset.path.split('/')))) {
            fail(file, `"${id}" names ${asset.path}, which is not in the archive`);
            continue;
        }
        const extension = asset.path.slice(asset.path.lastIndexOf('.') + 1).toLowerCase();
        if (!MEDIA_EXTENSIONS.includes(extension)) {
            fail(
                file,
                `"${id}" is a .${extension} file, which the host cannot serve. Use one of: ${MEDIA_EXTENSIONS.join(', ')}`,
            );
        }
    }

    return ids;
}

/** Every task id a pack declares, including nested `composite` children. */
function collectTaskIds(task, into) {
    if (!isRecord(task) || !nonEmptyString(task.id)) {
        return;
    }
    into.add(task.id);
    for (const child of Array.isArray(task.children) ? task.children : []) {
        collectTaskIds(child, into);
    }
}

/**
 * One task definition, checked against `gameTaskSchema`.
 *
 * The field is `tasks` on an entity — an array of these — and every task's
 * effects are literals: `params` is null here, which is what makes a `$name`
 * in `onComplete` a problem rather than a style note.
 */
function checkWhen(file, where, conditions, keys) {
    if (conditions === undefined) return;
    if (!Array.isArray(conditions)) {
        fail(file, `${where} must be an array`);
        return;
    }
    for (const [index, condition] of conditions.entries()) {
        const path = `${where}[${index}]`;
        if (!isRecord(condition)) {
            fail(file, `${path} must be an object`);
            continue;
        }
        const { key, op, value } = condition;
        const declaration = keys.get(key);
        if (!declaration) {
            fail(file, `${path}.key must name a declared state key`);
            continue;
        }
        const { type } = declaration;
        const membership = op === 'has' || op === 'not has';
        const ordered = op === '>=' || op === '<=';
        if (
            (membership && type !== 'set') ||
            (ordered && type !== 'integer' && type !== 'number') ||
            ((op === '==' || op === '!=') && (type === 'set' || type === 'record')) ||
            (!membership && !ordered && op !== '==' && op !== '!=')
        ) {
            fail(file, `${path}.op is not valid for a ${type} key`);
            continue;
        }
        const valid = membership
            ? typeof value === 'string'
            : type === 'integer'
              ? Number.isInteger(value)
              : type === 'number'
                ? Number.isFinite(value)
                : type === 'enum'
                  ? typeof value === 'string' && Array.isArray(declaration.values) && declaration.values.includes(value)
                  : typeof value === type;
        if (!valid) fail(file, `${path}.value is not valid for a ${type} key`);
    }
}

function checkTask(file, where, task, context) {
    if (!isRecord(task)) {
        fail(file, `${where} is not a task object`);
        return;
    }

    noteUnknownFields(file, where, task, 'task');
    checkWhen(file, `${where}.when`, task.when, context.keys);
    checkString(file, `${where}.id`, task.id, 120);
    checkString(file, `${where}.label`, task.label, 300);
    if (!TASK_KINDS.includes(task.kind)) {
        fail(file, `${where}.kind is ${JSON.stringify(task.kind)} — one of ${TASK_KINDS.join(', ')}`);
    }

    const ranges = [
        ['seconds', 0, 86400],
        ['bpm', 20, 400],
        ['beats', 1, 2000],
        ['count', 1, 1000],
    ];
    for (const [field, min, max] of ranges) {
        const value = task[field];
        if (value === undefined) {
            continue;
        }
        if (!Number.isInteger(value) || value < min || value > max) {
            fail(file, `${where}.${field} must be a whole number from ${min} to ${max}`);
        }
    }

    if (task.steps !== undefined && !Array.isArray(task.steps)) {
        fail(file, `${where}.steps must be a list of strings`);
    }
    checkString(file, `${where}.prompt`, task.prompt, 2000, { required: false });
    checkString(file, `${where}.audio`, task.audio, 300, { required: false });

    const literal = { ...context, params: null };
    for (const [index, effect] of (Array.isArray(task.onComplete) ? task.onComplete : []).entries()) {
        checkEffect(file, `${where}.onComplete[${index}]`, effect, literal);
    }
    for (const [index, effect] of (Array.isArray(task.dismissCost) ? task.dismissCost : []).entries()) {
        checkEffect(file, `${where}.dismissCost[${index}]`, effect, literal);
    }

    for (const [index, child] of (Array.isArray(task.children) ? task.children : []).entries()) {
        checkTask(file, `${where}.children[${index}]`, child, context);
    }

    if ((task.kind === 'duration' || task.kind === 'timed') && task.seconds === undefined) {
        note(file, `${where} is a ${task.kind} with no seconds — the host cannot enforce a floor for it`);
    }
    if (task.kind === 'rhythm' && (task.bpm === undefined || task.beats === undefined)) {
        note(file, `${where} is a rhythm with no bpm or beats — the runner has nothing to keep time to`);
    }
    if (task.kind === 'sequence' && !Array.isArray(task.steps)) {
        note(file, `${where} is a sequence with no steps to confirm`);
    }
}

/** content/*.json -> every entity, checked; returns the ids and the task ids it found. */
function checkContent(gameDir, manifest, context) {
    const entityIds = new Set();
    const taskIds = new Set();
    const entities = [];

    const declared = Array.isArray(manifest.content) ? manifest.content : [];
    for (const [index, path] of declared.entries()) {
        if (!nonEmptyString(path) || !isFile(join(gameDir, ...path.split('/')))) {
            fail(
                join(gameDir, 'manifest.json'),
                `content[${index}] names ${JSON.stringify(path)}, which is not in the archive`,
            );
            continue;
        }
        const file = join(gameDir, ...path.split('/'));
        const raw = readJson(file);
        if (!raw) {
            continue;
        }
        const body = unwrap(file, raw, 'content', 'entities');
        if (!body) {
            continue;
        }
        if (!Array.isArray(body)) {
            fail(file, 'entities must be an array');
            continue;
        }

        for (const [index, entity] of body.entries()) {
            const where = `entities[${index}]`;
            if (!isRecord(entity)) {
                fail(file, `${where} is not an object`);
                continue;
            }

            entities.push({ file, where, entity });

            if (!nonEmptyString(entity.id)) {
                fail(file, `${where} has no id`);
            } else if (entityIds.has(entity.id)) {
                note(file, `${where} repeats id "${entity.id}" — two entities with one id are one row on screen`);
            } else {
                entityIds.add(entity.id);
            }
            noteUnknownFields(file, where, entity, 'entity');
            checkWhen(file, `${where}.when`, entity.when, context.keys);
            checkString(file, `${where}.id`, entity.id, 120, { required: false });
            checkString(file, `${where}.name`, entity.name, 300);
            checkString(file, `${where}.description`, entity.description, 4000, { required: false });
            if (!nonEmptyString(entity.description)) {
                note(file, `${where} has no description — the detail view will be a title and a picture`);
            }

            if (entity.tier !== undefined && typeof entity.tier !== 'number' && typeof entity.tier !== 'string') {
                fail(file, `${where}.tier must be a number or a string`);
            }

            if (!Array.isArray(entity.tasks)) {
                if (entity.tasks !== undefined) {
                    fail(file, `${where}.tasks must be an array`);
                }
            } else {
                for (const [taskIndex, task] of entity.tasks.entries()) {
                    checkTask(file, `${where}.tasks[${taskIndex}]`, task, context);
                    collectTaskIds(task, taskIds);
                }
            }

            if (nonEmptyString(entity.media) && context.mediaIds.size > 0 && !context.mediaIds.has(entity.media)) {
                fail(file, `${where} uses media "${entity.media}", which the index does not declare`);
            }
        }
    }

    // `requires` names **task** ids — `gameEntitySchema` says so, and
    // `game/resolve.ts` checks it against the task map, not the entity map. A
    // pack written the other way installs and then reports "X is not a task"
    // for every requirement, which is the worst row of #215's table.
    for (const { file, where, entity } of entities) {
        if (entity.requires === undefined) {
            continue;
        }
        if (!Array.isArray(entity.requires)) {
            fail(file, `${where}.requires must be an array of task ids`);
            continue;
        }
        for (const required of entity.requires) {
            if (!nonEmptyString(required)) {
                fail(file, `${where}.requires has an entry that is not a task id`);
            } else if (!taskIds.has(required)) {
                fail(file, `${where} requires "${required}", which is not a task in this pack`);
            }
        }
    }

    return { entityIds, taskIds };
}

/** views.json -> the view names, after checking every type and every reference. */
function checkViews(file, manifest, mediaIds) {
    const names = new Set();
    const raw = readJson(file);
    if (!raw) {
        return names;
    }
    const views = unwrap(file, raw, 'views', 'views');
    if (!views) {
        return names;
    }

    const contentFiles = new Set(Array.isArray(manifest.content) ? manifest.content : []);

    // `mainView` names the view the game opens on. The schema flattens it away
    // and `gameViewsOf` falls back to the first declared view, so a missing or
    // dangling one is a note rather than a refusal.
    if (raw.mainView !== undefined) {
        if (!nonEmptyString(raw.mainView)) {
            fail(file, 'mainView must be a view name');
        } else if (!(raw.mainView in views)) {
            note(file, `mainView is "${raw.mainView}", which is not a view here — the game opens on the first one`);
        }
    } else {
        note(file, 'no mainView — the game opens on the first view declared');
    }

    for (const [name, view] of Object.entries(views)) {
        names.add(name);
        if (!isRecord(view)) {
            fail(file, `"${name}" is not a view object`);
            continue;
        }
        noteUnknownFields(file, fieldPath('views', name), view, 'view');
        if (view.type !== undefined && view.view === undefined) {
            fail(file, `"${name}" uses "type"; the host reads "view"`);
            continue;
        }
        if (!VIEW_TYPES.includes(view.view)) {
            fail(file, `"${name}" has view ${JSON.stringify(view.view)} — one of ${VIEW_TYPES.join(', ')}`);
            continue;
        }

        if (view.source !== undefined) {
            if (!nonEmptyString(view.source)) {
                fail(file, `"${name}".source must be a content file path`);
            } else if (!contentFiles.has(view.source)) {
                fail(file, `"${name}" reads "${view.source}", which manifest.content does not list`);
            }
        } else if (view.view === 'entity_list') {
            note(file, `"${name}" is an entity_list with no source — it lists nothing`);
        }

        if (view.detail !== undefined && !(view.detail in views)) {
            fail(file, `"${name}" points at detail view "${view.detail}", which does not exist`);
        }
        // Not checked by the host, which only follows `detail`, so this is a note.
        if (view.taskRunner !== undefined && !(view.taskRunner in views)) {
            note(file, `"${name}" points at task runner "${view.taskRunner}", which does not exist`);
        }

        checkString(file, `"${name}".title`, view.title, 200, { required: false });
        checkString(file, `"${name}".groupBy`, view.groupBy, 80, { required: false });

        if (Array.isArray(view.media)) {
            for (const [index, id] of view.media.entries()) {
                if (!nonEmptyString(id)) {
                    fail(file, `"${name}".media[${index}] is not a media id`);
                } else if (!mediaIds.has(id)) {
                    fail(file, `"${name}".media[${index}] is "${id}", which the index does not declare`);
                }
            }
        } else if (view.media !== undefined && view.media !== 'image' && view.media !== 'none') {
            fail(file, `"${name}".media is ${JSON.stringify(view.media)} — "image", "none" or a list of ids`);
        }
    }

    return names;
}

/** The whole `game/` folder. */
function checkGame(gameDir) {
    const manifestFile = join(gameDir, 'manifest.json');
    if (!isFile(manifestFile)) {
        fail(gameDir, 'no manifest.json — a game pack is not a folder of JSON');
        return;
    }

    const manifest = checkManifest(manifestFile);
    if (!manifest) {
        return;
    }

    const inside = (path) => join(gameDir, ...path.split('/'));

    // Media first: an id that does not resolve is what an author needs to hear
    // about, and every other check compares against this set.
    let mediaIds = new Set();
    if (nonEmptyString(manifest.media)) {
        mediaIds = checkMedia(inside(manifest.media), gameDir);
    } else if (isFile(join(gameDir, 'media', 'index.json'))) {
        note(manifestFile, 'media/index.json is present but the manifest does not name it — it is not served');
    }

    let keys = new Map();
    if (!nonEmptyString(manifest.state)) {
        fail(manifestFile, 'no state — a game with no declared state is a chat');
    } else if (!isFile(inside(manifest.state))) {
        fail(manifestFile, `state names ${manifest.state}, which is not in the archive`);
    } else {
        keys = checkState(inside(manifest.state));
        if (keys.size === 0) {
            fail(inside(manifest.state), 'no state keys declared — a game with no state is a chat');
        }
    }

    // Task ids are collected before the tools are checked, because a tool's
    // `completes` names one. The content is checked in full afterwards.
    const taskIds = collectAllTaskIds(gameDir, manifest);
    const context = { namespace: manifest.namespace, keys, mediaIds, taskIds };

    if (!nonEmptyString(manifest.tools)) {
        note(manifestFile, 'no tools — a game whose model can do nothing is a set of views');
    } else if (!isFile(inside(manifest.tools))) {
        fail(manifestFile, `tools names ${manifest.tools}, which is not in the archive`);
    } else {
        checkTools(inside(manifest.tools), context);
    }

    if (!nonEmptyString(manifest.views)) {
        note(manifestFile, 'no views — the host falls back to a list over the first content file');
    } else if (!isFile(inside(manifest.views))) {
        fail(manifestFile, `views names ${manifest.views}, which is not in the archive`);
    }

    checkContent(gameDir, manifest, context);

    if (nonEmptyString(manifest.views) && isFile(inside(manifest.views))) {
        checkViews(inside(manifest.views), manifest, mediaIds);
    }

    if (Array.isArray(manifest.content) && manifest.content.length === 0) {
        fail(manifestFile, 'content lists no files — a pack with no entities has nothing to play');
    }

    if (isDirectory(join(gameDir, 'media')) && mediaIds.size === 0) {
        note(join(gameDir, 'media'), 'media folder present but nothing declared — the index is the served set');
    }
}

/** Every task id the manifest's content files declare, for the tool `completes` check. */
function collectAllTaskIds(gameDir, manifest) {
    const taskIds = new Set();
    for (const path of Array.isArray(manifest.content) ? manifest.content : []) {
        if (!nonEmptyString(path)) {
            continue;
        }
        const file = join(gameDir, ...path.split('/'));
        if (!isFile(file)) {
            continue;
        }
        let raw;
        try {
            raw = JSON.parse(readFileSync(file, 'utf8'));
        } catch {
            continue;
        }
        const entities = isRecord(raw) && Array.isArray(raw.entities) ? raw.entities : [];
        for (const entity of entities) {
            if (!isRecord(entity) || !Array.isArray(entity.tasks)) {
                continue;
            }
            for (const task of entity.tasks) {
                collectTaskIds(task, taskIds);
            }
        }
    }
    return taskIds;
}

// --- main -----------------------------------------------------------------

function main() {
    const args = process.argv.slice(2);
    const json = args.includes('--json');
    const gameOnly = args.includes('--game-only');
    const packDir = args.find((arg) => !arg.startsWith('--'));

    if (!packDir) {
        process.stderr.write('Usage: node validate-pack.mjs <pack-dir> [--game-only] [--json]\n');
        process.exit(2);
    }

    if (!isDirectory(packDir)) {
        process.stderr.write(`Not a directory: ${packDir}\n`);
        process.exit(2);
    }

    const cardNames = gameOnly ? new Set() : checkCards(join(packDir, 'characters'));
    if (!gameOnly) {
        checkWorlds(join(packDir, 'worlds'));
    }

    const gameDir = join(packDir, 'game');
    const hasGame = isDirectory(gameDir);
    if (hasGame) {
        checkGame(gameDir);
    } else if (gameOnly) {
        fail(packDir, 'no game/ folder, and --game-only was passed');
    }

    if (json) {
        process.stdout.write(
            `${JSON.stringify({ ok: PROBLEMS.length === 0, problems: PROBLEMS, notes: NOTES }, null, 2)}\n`,
        );
    } else {
        for (const line of NOTES) {
            process.stdout.write(`note    ${line}\n`);
        }
        for (const line of PROBLEMS) {
            process.stdout.write(`problem ${line}\n`);
        }
        const ran = [
            gameOnly ? null : `${cardNames.size} card(s)`,
            gameOnly ? null : 'worlds',
            hasGame ? 'game pack' : null,
        ].filter(Boolean);
        process.stdout.write(
            `\n${relative(process.cwd(), packDir) || '.'}: checked ${ran.join(', ')} — ` +
                `${PROBLEMS.length} problem(s), ${NOTES.length} note(s)\n`,
        );
    }

    process.exit(PROBLEMS.length === 0 ? 0 : 1);
}

main();
