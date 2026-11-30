// Fails when a component holds a user-facing English string that has not been
// moved into the message deck.
//
//     node scripts/check-i18n.mjs
//     node scripts/check-i18n.mjs --list   # print every hit, with file and line
//
// i18n is being landed one surface at a time (see docs/DEVELOPMENT.md), so the
// tree is partly English on purpose for now. A checker that simply failed would
// be red until the last file moved, which is a checker nobody runs. This one is
// a ratchet: `PENDING` names the files that still hold English, and a string in
// a file that is not on it fails the build. Every merged slice deletes a name
// from that list, and the count printed at the end is the progress bar.
//
// What counts as a string:
//   - a JSX text node with at least two letters (`>Rename<`, but not `>` or `>·<`)
//   - a literal `placeholder`, `title`, `aria-label`, `alt`, `label`,
//     `description`, `emptyLabel`, `confirmLabel`, `cancelLabel` or
//     `alternateLabel` — CatCup's own components take the last six as props
//   - a literal first argument to `pushToast(`, which is the same text on screen
//
// Deliberately not counted: `className`, `id`, `href`, `accept`, `role`, `type`
// and the rest — none of them are read by a person. A string that is a brand
// name is listed in `BRAND` below rather than exempted at the call site, so the
// exemption is visible in one place.
//
// It is a scanner, not a parser. That is the right trade here: a false negative
// just means one string is caught by review instead, and a false positive costs
// a line in `BRAND` or a character in `CODE` with a reason beside it.

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SRC = join(ROOT, 'apps', 'web', 'src');

/**
 * Files that may still hold English, one per surface not yet extracted.
 *
 * Only ever shortened. A file taken off this list that gains an English string
 * later fails again, which is the point.
 */
export const PENDING = new Set(['apps/web/src/components/QuickReplySettings.tsx']);

/** Brand names and product terms that are the same in every language. */
const BRAND = new Set([
    'CatCup Tavern',
    'CatCup',
    'Telegram',
    'OpenAI',
    'ComfyUI',
    'Automatic1111',
    'CharX',
    // An HTTP header name, shown in `<code>` as the header it is. A translated
    // header name would not be a header.
    'HTTP-Referer',
    // File formats on an export button. The button says what file you get.
    'JSON',
    'PNG',
]);

/** Attributes and props whose literal value a person reads. */
const ATTRIBUTES = [
    'placeholder',
    'title',
    'aria-label',
    'alt',
    'label',
    'description',
    'emptyLabel',
    'confirmLabel',
    'cancelLabel',
    'alternateLabel',
];

const ATTRIBUTE = new RegExp(`\\b(?:${ATTRIBUTES.join('|')})="([^"]+)"`, 'g');
const TOAST = /pushToast\('([^']+)'/g;

/**
 * A string chosen by a condition rather than written in the JSX text.
 *
 * `>Cancel<` is easy to see. `cond ? 'Delete chat' : 'Delete message'` is not,
 * and neither is `?? 'unknown error'` — and both reach the screen. The first
 * version of this check missed every one of them, which is how sixteen
 * components could pass while still holding English in a ternary.
 *
 * `deckKey` tells a message path (`chatActions.deleteChat`) from a phrase: a
 * deck key is dotted with lowercase segments, and a phrase is not.
 */
const LITERAL_CONDITIONAL = /\?\s*'([^'\\]{3,})'\s*:\s*'([^'\\]{3,})'/g;
const LITERAL_FALLBACK = /\?\?\s*'([^'\\]{3,})'/g;

function deckKey(value) {
    return /^[a-z][A-Za-z0-9]*(\.[a-zA-Z][A-Za-z0-9]*)+$/.test(value.trim());
}

/**
 * Whether a conditional's literal is a set of class names.
 *
 * `cond ? 'border-amber/40 bg-amber/5' : 'border-line bg-surface/50'` is a
 * ternary too, and there are hundreds of them. A phrase a person reads has a
 * capital or a mark of punctuation; a class list is all lowercase words joined
 * by dashes, slashes and colons.
 */
function looksLikeClasses(value) {
    const tokens = value.trim().split(/\s+/);
    return tokens.every((token) => /^[a-z0-9][a-z0-9:/[\]().%-]*$/.test(token));
}

function walk(dir, out = []) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full, out);
        } else if (entry.name.endsWith('.tsx') && !/\.test\./.test(entry.name)) {
            out.push(full);
        }
    }
    return out;
}

/**
 * Whether a captured run of characters reads as prose rather than as code.
 *
 * The scanner sees `>` and `<` in a `.tsx` file and cannot tell a tag boundary
 * from a type argument, so a capture holding any of these characters is code:
 * `=` and `:` from a type annotation or an arrow, `(` and `)` from a call or a
 * signature, `|` and `&` from a union, `?` from an optional, `[` and `]` from
 * an index. Prose in this interface does contain commas and full stops, which is
 * why those are allowed.
 */
function looksEnglish(value) {
    const text = value.trim();
    if (text.length < 2 || BRAND.has(text)) {
        return false;
    }
    if (/[=:;()|&?[\]{}]/.test(text)) {
        return false;
    }
    if (!/[A-Za-z]{2}/.test(text)) {
        return false;
    }
    // A bare identifier, constant or path — `data/worlds`, a model id, a file
    // name — is lowercase, has no spaces and is not a sentence. Those are not
    // translated. Everything else is: a single capitalised word (`Retry`,
    // `Temperature`) is a label a person reads and belongs in the deck just as
    // much as a sentence does.
    if (!/\s/.test(text) && !/[^A-Za-z0-9_\-./]/.test(text)) {
        return /[A-Z]/.test(text);
    }
    return true;
}

/** The English-looking strings in one file, with their line numbers. */
export function scan(source) {
    const hits = [];

    source.split('\n').forEach((line, index) => {
        // A whole-line comment is not rendered either.
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) {
            return;
        }

        for (const match of [...line.matchAll(ATTRIBUTE), ...line.matchAll(TOAST)]) {
            if (looksEnglish(match[1])) {
                hits.push({ line: index + 1, text: match[1] });
            }
        }
    });

    // Strings chosen by a condition. These are read on the same line only, so a
    // `?` from one statement and a `:` from the next cannot pair up, and a
    // capture that is a deck path is a message the component already looked up.
    source.split('\n').forEach((line, index) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) {
            return;
        }

        for (const match of line.matchAll(LITERAL_CONDITIONAL)) {
            for (const candidate of [match[1], match[2]]) {
                if (looksEnglish(candidate) && !deckKey(candidate) && !looksLikeClasses(candidate)) {
                    hits.push({ line: index + 1, text: candidate });
                }
            }
        }
        for (const match of line.matchAll(LITERAL_FALLBACK)) {
            if (looksEnglish(match[1]) && !deckKey(match[1]) && !looksLikeClasses(match[1])) {
                hits.push({ line: index + 1, text: match[1] });
            }
        }
    });

    // JSX text nodes. These are matched across the whole file rather than line
    // by line, because text is usually written on its own line inside its tag:
    //
    //     <p>
    //         No characters yet.
    //     </p>
    //
    // A line-based rule sees `>` at the end of one line and `<` at the start of
    // another and finds nothing — which is why the first version of this check
    // under-counted every paragraph in the app. `(?<!=)` skips an arrow's `=>`,
    // and a capture holding braces is an expression, not text.
    for (const match of source.matchAll(/(?<!=)>([^<>{}]+)</g)) {
        const text = match[1].trim();
        if (!text) {
            continue;
        }
        // A JSX text node never begins with an operator or ends with one; this
        // drops the type annotations and comparisons a `.tsx` file also holds.
        if (/^[=:|&]/.test(text) || /[=:|&]$/.test(text)) {
            continue;
        }
        // A capture holding a backtick is a template literal or a sentence that
        // quotes code — `` `${name}` with a ` `` is prose about code, not a text
        // node — and a capture holding a brace is an expression.
        if (text.includes('`') || !looksEnglish(text)) {
            continue;
        }
        const line = source.slice(0, match.index).split('\n').length;
        hits.push({ line, text });
    }

    return hits.sort((left, right) => left.line - right.line);
}

// Imported by `scripts/i18n-queue.mjs`, which needs the same rules; only run
// the gate when this file is the entry point.
const invokedDirectly = Boolean(process.argv[1]?.endsWith('check-i18n.mjs'));
const listAll = process.argv.includes('--list');
const files = walk(SRC).map((full) => ({ full, path: relative(ROOT, full).split(sep).join('/') }));

if (invokedDirectly) {
    let pendingStrings = 0;
    let pendingFiles = 0;
    let failures = 0;
    let cleared = 0;

    for (const file of files) {
        const hits = scan(readFileSync(file.full, 'utf8'));
        if (PENDING.has(file.path)) {
            if (hits.length > 0) {
                pendingFiles += 1;
                pendingStrings += hits.length;
                if (listAll) {
                    console.log(`${file.path} (pending, ${hits.length})`);
                    for (const hit of hits) {
                        console.log(`  ${String(hit.line).padStart(5)}  ${hit.text}`);
                    }
                }
            } else if (listAll) {
                console.log(`${file.path} is on PENDING but has no English left — remove it from the list.`);
            }
            continue;
        }
        if (hits.length === 0) {
            cleared += 1;
            continue;
        }
        failures += hits.length;
        console.error(`${file.path}: user-facing English outside the message deck`);
        for (const hit of hits) {
            console.error(`  ${String(hit.line).padStart(5)}  ${hit.text}`);
        }
        console.error('');
    }

    if (failures > 0) {
        console.error(
            `\n${failures} string${failures === 1 ? '' : 's'} are not in the message deck.\n` +
                'Move them into apps/web/src/i18n/en.ts and zh-CN.ts — see docs/DEVELOPMENT.md#interface-strings.',
        );
        process.exit(1);
    }

    console.log(
        `i18n: ${cleared} files free of English literals, ${pendingFiles} still pending with ` +
            `${pendingStrings} strings.`,
    );
}
