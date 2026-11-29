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
//   3. Cross-references between them: an entity naming a requirement that does
//      not exist, a tool writing a state key nobody declared, a view pointing
//      at a content file that is not in `manifest.content`, a media id with no
//      entry in the index.
//
// Every message names the file, the row and the field. "Invalid pack" is not a
// thing this script ever says, because a person cannot act on it.
//
// No dependencies: it runs from a skill folder, in a checkout that may never
// have been built. The only app behaviour it mirrors is the archive reader's
// limits, which are copied here with the reason.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const PROBLEMS = [];
const NOTES = [];

function fail(file, message) {
    PROBLEMS.push(`${file}: ${message}`);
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

const KNOWN_FORMATS = ['catcup.game'];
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
const TASK_KINDS = ['instant', 'duration', 'timed', 'sequence', 'rhythm', 'counter', 'composite'];
const EFFECT_KINDS = ['state', 'directive', 'list', 'random', 'dismiss'];
const STATE_TYPES = ['integer', 'number', 'string', 'boolean', 'enum', 'set', 'record'];
const MEDIA_TYPES = ['image', 'audio', 'font'];
const STATE_OPS = ['add', 'set', 'toggle'];
const LIST_OPS = ['append', 'remove'];

/** The manifest's shared header, from RFC 0007. */
function checkManifest(file) {
    const manifest = readJson(file);
    if (!manifest) {
        return null;
    }

    if (!KNOWN_FORMATS.includes(manifest.format)) {
        fail(
            file,
            `format is ${JSON.stringify(manifest.format)} — this skill writes ${KNOWN_FORMATS.join(', ')}. ` +
                'A catcup.skin is not a distillation output.',
        );
    }

    if (manifest.formatVersion !== 1) {
        fail(file, `formatVersion is ${JSON.stringify(manifest.formatVersion)} — write 1`);
    }

    for (const field of ['id', 'name', 'version']) {
        if (!nonEmptyString(manifest[field])) {
            fail(file, `${field} is missing`);
        }
    }

    if (!nonEmptyString(manifest.namespace) || !/^[a-z][a-z0-9]{0,15}$/.test(manifest.namespace)) {
        fail(file, 'namespace must be 1-16 lowercase letters or digits, starting with a letter');
    }

    if (!isRecord(manifest.engine) || !nonEmptyString(manifest.engine.min)) {
        fail(file, 'engine.min is missing — the host checks it at install');
    }

    return manifest;
}

/** state.json -> the set of declared keys, after checking every declaration. */
function checkState(file) {
    const keys = new Set();
    const declarations = readJson(file);
    if (!declarations) {
        return keys;
    }

    if (!isRecord(declarations)) {
        fail(file, 'state declarations must be an object of key -> declaration');
        return keys;
    }

    for (const [key, declaration] of Object.entries(declarations)) {
        if (!isRecord(declaration)) {
            fail(file, `"${key}" is not a declaration object`);
            continue;
        }
        keys.add(key);

        const type = declaration.type;
        if (!STATE_TYPES.includes(type)) {
            fail(file, `"${key}" has type ${JSON.stringify(type)} — one of ${STATE_TYPES.join(', ')}`);
            continue;
        }

        if (type === 'enum' && !Array.isArray(declaration.values)) {
            fail(file, `"${key}" is an enum with no values array`);
        }
        if (type === 'enum' && Array.isArray(declaration.values) && !declaration.values.includes(declaration.default)) {
            fail(file, `"${key}" has a default that is not one of its values`);
        }
        if ((type === 'set' || type === 'record') && !nonEmptyString(declaration.of)) {
            fail(file, `"${key}" is a ${type} with no "of"`);
        }
        if (!('default' in declaration)) {
            fail(file, `"${key}" has no default — a save would start with a missing key`);
        }
    }

    if (keys.size === 0 && PROBLEMS.length === 0) {
        fail(file, 'no state keys declared — a game with no state is a chat');
    }

    return keys;
}

/** An effect, checked against the declared state and the media index. */
function checkEffect(file, where, effect, context) {
    if (!isRecord(effect)) {
        fail(file, `${where} is not an effect object`);
        return;
    }

    if (!EFFECT_KINDS.includes(effect.kind)) {
        fail(file, `${where} has kind ${JSON.stringify(effect.kind)} — one of ${EFFECT_KINDS.join(', ')}`);
        return;
    }

    if (effect.kind === 'state') {
        if (!nonEmptyString(effect.key)) {
            fail(file, `${where} has no state key`);
        } else if (!context.stateKeys.has(effect.key)) {
            fail(file, `${where} writes "${effect.key}", which state.json does not declare`);
            return;
        }
        if (effect.op !== undefined && !STATE_OPS.includes(effect.op)) {
            fail(file, `${where} has op ${JSON.stringify(effect.op)} — one of ${STATE_OPS.join(', ')}`);
        }
        if (effect.op === 'add' && effect.by === undefined) {
            fail(file, `${where} adds but has no "by"`);
        }
        const declared = context.stateDeclarations[effect.key];
        if (declared && effect.by !== undefined && typeof effect.by !== 'string') {
            const type = declared.type;
            if ((type === 'integer' || type === 'number') === false) {
                fail(file, `${where} adds a number to "${effect.key}", which is a ${type}`);
            }
        }
    }

    if (effect.kind === 'list') {
        if (!nonEmptyString(effect.key)) {
            fail(file, `${where} has no state key`);
        } else if (!context.stateKeys.has(effect.key)) {
            fail(file, `${where} writes "${effect.key}", which state.json does not declare`);
        }
        if (!LIST_OPS.includes(effect.op)) {
            fail(file, `${where} has op ${JSON.stringify(effect.op)} — one of ${LIST_OPS.join(', ')}`);
        }
    }

    if (effect.kind === 'directive') {
        if (!nonEmptyString(effect.directive)) {
            fail(file, `${where} names no directive`);
        }
        if (nonEmptyString(effect.media) && context.mediaIds.size > 0 && !context.mediaIds.has(effect.media)) {
            fail(file, `${where} shows media "${effect.media}", which the index does not declare`);
        }
    }
}

/** tools.json -> the tool names, after checking every declaration. */
function checkTools(file, context) {
    const names = new Set();
    const tools = readJson(file);
    if (!tools) {
        return names;
    }

    if (!isRecord(tools)) {
        fail(file, 'tools must be an object of name -> declaration');
        return names;
    }

    for (const [name, tool] of Object.entries(tools)) {
        names.add(name);

        if (!isRecord(tool)) {
            fail(file, `"${name}" is not a declaration object`);
            continue;
        }

        if (!nonEmptyString(tool.description)) {
            fail(file, `"${name}" has no description — the model chooses by reading this`);
        }

        const params = isRecord(tool.params) ? tool.params : {};
        for (const [param, spec] of Object.entries(params)) {
            if (!isRecord(spec) || !nonEmptyString(spec.type)) {
                fail(file, `"${name}".params.${param} has no type`);
                continue;
            }
            if (
                (spec.type === 'integer' || spec.type === 'number') &&
                spec.min !== undefined &&
                spec.max !== undefined
            ) {
                if (spec.min > spec.max) {
                    fail(file, `"${name}".params.${param} has min above max`);
                }
            }
        }

        for (const required of Array.isArray(tool.required) ? tool.required : []) {
            if (!(required in params)) {
                fail(file, `"${name}" requires "${required}", which is not in params`);
            }
        }

        checkEffect(file, `"${name}".effect`, tool.effect, context);

        // `$param` references must name a declared parameter.
        const raw = JSON.stringify(tool.effect ?? {});
        for (const match of raw.matchAll(/"\$([A-Za-z0-9_]+)"/g)) {
            if (!(match[1] in params)) {
                fail(file, `"${name}".effect refers to $${match[1]}, which is not a parameter`);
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
 * A path is **archive-relative**: `game/manifest.json` names `media/index.json`,
 * and an asset inside it says `media/images/x.webp`. That is what
 * `manifest.assets` means in the app's own skin reader, and a reader that
 * resolved paths against the manifest's own folder would disagree with it.
 */
function checkMedia(file, packDir) {
    const ids = new Set();
    if (!isFile(file)) {
        return ids;
    }

    const index = readJson(file);
    if (!index || !isRecord(index.media)) {
        fail(file, 'no media map');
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
        if (asset.path.startsWith('/') || asset.path.split('/').includes('..')) {
            fail(file, `"${id}" has a path outside the pack: ${asset.path}`);
            continue;
        }
        if (!isFile(join(packDir, asset.path))) {
            fail(file, `"${id}" names ${asset.path}, which is not in the archive`);
        }
    }

    return ids;
}

/** content/*.json -> every entity id, after checking each entity and its references. */
function checkContent(gameDir, manifest, context) {
    const entityIds = new Set();
    const missingFiles = [];

    for (const declared of Array.isArray(manifest.content) ? manifest.content : []) {
        if (!isFile(join(gameDir, declared))) {
            missingFiles.push(declared);
        }
    }
    if (missingFiles.length > 0) {
        fail(
            join(gameDir, 'manifest.json'),
            `content names files that are not in the archive: ${missingFiles.join(', ')}`,
        );
    }

    const declaredPaths = new Set(Array.isArray(manifest.content) ? manifest.content : []);
    for (const path of declaredPaths) {
        const file = join(gameDir, path);
        if (!isFile(file)) {
            continue;
        }
        const body = readJson(file);
        if (!body) {
            continue;
        }
        const entities = Array.isArray(body.entities) ? body.entities : null;
        if (!entities) {
            fail(file, 'no entities array — a content file holds { "entities": [ … ] }');
            continue;
        }

        entities.forEach((entity, index) => {
            const where = `entities[${index}]`;
            if (!isRecord(entity)) {
                fail(file, `${where} is not an object`);
                return;
            }
            if (!nonEmptyString(entity.id)) {
                fail(file, `${where} has no id`);
            } else if (entityIds.has(entity.id)) {
                fail(file, `${where} repeats id "${entity.id}"`);
            } else {
                entityIds.add(entity.id);
            }
            if (!nonEmptyString(entity.name)) {
                fail(file, `${where} has no name`);
            }
            if (!nonEmptyString(entity.description)) {
                fail(file, `${where} has no description`);
            }
            if (nonEmptyString(entity.media) && context.mediaIds.size > 0 && !context.mediaIds.has(entity.media)) {
                fail(file, `${where} uses media "${entity.media}", which the index does not declare`);
            }
            for (const action of Array.isArray(entity.actions) ? entity.actions : []) {
                if (!isRecord(action) || !nonEmptyString(action.label)) {
                    fail(file, `${where}.actions has an entry with no label`);
                    continue;
                }
                if (action.task !== undefined) {
                    const kind = isRecord(action.task) ? action.task.kind : undefined;
                    if (!TASK_KINDS.includes(kind)) {
                        fail(
                            file,
                            `${where}.actions task kind ${JSON.stringify(kind)} — one of ${TASK_KINDS.join(', ')}`,
                        );
                    }
                }
                for (const effect of Array.isArray(action.onComplete) ? action.onComplete : []) {
                    checkEffect(file, `${where}.actions.onComplete`, effect, context);
                }
            }
        });
    }

    // Second pass: `requires` can only be checked once every id is known.
    for (const path of declaredPaths) {
        const file = join(gameDir, path);
        if (!isFile(file)) {
            continue;
        }
        const body = readJson(file);
        if (!body || !Array.isArray(body.entities)) {
            continue;
        }
        body.entities.forEach((entity, index) => {
            for (const requirement of Array.isArray(entity?.requires) ? entity.requires : []) {
                if (!entityIds.has(requirement)) {
                    fail(file, `entities[${index}] requires "${requirement}", which no content file declares`);
                }
            }
        });
    }

    return entityIds;
}

/** views.json -> the view names, after checking every type and every reference. */
function checkViews(file) {
    const names = new Set();
    const views = readJson(file);
    if (!views) {
        return names;
    }

    if (!isRecord(views)) {
        fail(file, 'views must be an object of name -> declaration');
        return names;
    }

    for (const [name, view] of Object.entries(views)) {
        names.add(name);
        if (!isRecord(view)) {
            fail(file, `"${name}" is not a view object`);
            continue;
        }
        if (!VIEW_TYPES.includes(view.type)) {
            fail(file, `"${name}" has type ${JSON.stringify(view.type)} — one of ${VIEW_TYPES.join(', ')}`);
            continue;
        }
        if (view.type === 'entity_list' && !nonEmptyString(view.source)) {
            fail(file, `"${name}" is an entity_list with no source`);
        }
        if (nonEmptyString(view.detail) && !(view.detail in views)) {
            fail(file, `"${name}" points at detail view "${view.detail}", which does not exist`);
        }
        if (nonEmptyString(view.taskRunner) && !(view.taskRunner in views)) {
            fail(file, `"${name}" points at task runner "${view.taskRunner}", which does not exist`);
        }
    }

    if (!('main' in views)) {
        note(file, 'no "main" view — a host has nothing obvious to open first');
    }

    return names;
}

function checkGame(gameDir) {
    const manifestFile = join(gameDir, 'manifest.json');
    if (!isFile(manifestFile)) {
        fail(join(gameDir), 'no manifest.json — a game pack is not a folder of JSON');
        return;
    }

    const manifest = checkManifest(manifestFile);
    if (!manifest) {
        return;
    }

    const mediaFile = nonEmptyString(manifest.media)
        ? join(gameDir, manifest.media)
        : join(gameDir, 'media/index.json');
    const mediaIds = checkMedia(mediaFile, gameDir);

    const stateFile = nonEmptyString(manifest.state) ? join(gameDir, manifest.state) : join(gameDir, 'state.json');
    const stateKeys = checkState(stateFile);

    // A second read: `checkEffect` needs the declarations, not only the names.
    const stateDeclarations = readJson(stateFile) ?? {};
    const context = { stateKeys, stateDeclarations, mediaIds };

    if (nonEmptyString(manifest.tools)) {
        const toolsFile = join(gameDir, manifest.tools);
        if (!isFile(toolsFile)) {
            fail(manifestFile, `tools names ${manifest.tools}, which is not in the archive`);
        } else {
            checkTools(toolsFile, context);
        }
    } else {
        note(manifestFile, 'no tools — a game whose model can do nothing is a set of views');
    }

    if (nonEmptyString(manifest.views)) {
        const viewsFile = join(gameDir, manifest.views);
        if (!isFile(viewsFile)) {
            fail(manifestFile, `views names ${manifest.views}, which is not in the archive`);
        } else {
            checkViews(viewsFile);
        }
    } else {
        fail(manifestFile, 'no views — a pack with nothing to render has nothing to show');
    }

    const entityIds = checkContent(gameDir, manifest, context);

    if (entityIds.size === 0) {
        fail(manifestFile, 'no entities — a pack with no content has nothing to play');
    }

    if (isDirectory(join(gameDir, 'media')) && mediaIds.size === 0) {
        note(join(gameDir, 'media'), 'media folder present but nothing declared — the index is the served set');
    }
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
