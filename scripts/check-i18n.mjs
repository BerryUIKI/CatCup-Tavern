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
const PENDING = new Set([
    'apps/web/src/components/AboutTab.tsx',
    'apps/web/src/components/AliasChips.tsx',
    'apps/web/src/components/AliasGenerateDialog.tsx',
    'apps/web/src/components/AliasReview.tsx',
    'apps/web/src/components/AppearanceSettings.tsx',
    'apps/web/src/components/BookDistillDialog.tsx',
    'apps/web/src/components/CharacterEditor.tsx',
    'apps/web/src/components/CharacterLibrary.tsx',
    'apps/web/src/components/ChatView.tsx',
    'apps/web/src/components/Combobox.tsx',
    'apps/web/src/components/Composer.tsx',
    'apps/web/src/components/ContextInspector.tsx',
    'apps/web/src/components/DirectorPanel.tsx',
    'apps/web/src/components/DistillReview.tsx',
    'apps/web/src/components/GalleryDialog.tsx',
    'apps/web/src/components/GroupChatView.tsx',
    'apps/web/src/components/GroupEditor.tsx',
    'apps/web/src/components/ImageGalleryDialog.tsx',
    'apps/web/src/components/ImageGenerationDialog.tsx',
    'apps/web/src/components/ImageLightbox.tsx',
    'apps/web/src/components/ImageSettings.tsx',
    'apps/web/src/components/ImSettings.tsx',
    'apps/web/src/components/ImportFromInstall.tsx',
    'apps/web/src/components/MainApp.tsx',
    'apps/web/src/components/MemoryDialog.tsx',
    'apps/web/src/components/MemorySettings.tsx',
    'apps/web/src/components/MessageBubble.tsx',
    'apps/web/src/components/Modal.tsx',
    'apps/web/src/components/NewCharacterDialog.tsx',
    'apps/web/src/components/PersonaSettings.tsx',
    'apps/web/src/components/PortraitDialog.tsx',
    'apps/web/src/components/ProfileSettings.tsx',
    'apps/web/src/components/PromptOrderEditor.tsx',
    'apps/web/src/components/ProviderSettings.tsx',
    'apps/web/src/components/QuickReplyBar.tsx',
    'apps/web/src/components/QuickReplySettings.tsx',
    'apps/web/src/components/RegexSettings.tsx',
    'apps/web/src/components/RenameChatDialog.tsx',
    'apps/web/src/components/RetrievalSettings.tsx',
    'apps/web/src/components/ScopeFilter.tsx',
    'apps/web/src/components/SettingsDialog.tsx',
    'apps/web/src/components/SharedBadge.tsx',
    'apps/web/src/components/SkinEditor.tsx',
    'apps/web/src/components/TelegramImport.tsx',
    'apps/web/src/components/TtsSettings.tsx',
    'apps/web/src/components/WorldInfoEditor.tsx',
]);

/** Brand names and product terms that are the same in every language. */
const BRAND = new Set(['CatCup Tavern', 'CatCup', 'Telegram', 'OpenAI', 'ComfyUI', 'Automatic1111', 'CharX']);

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
    // A bare identifier, constant or path — `data/worlds`, `Temperature` as a
    // field name — is one word and no punctuation. Everything a person reads as
    // a sentence has a space or a full stop in it, and a label that is a single
    // word is exempt on purpose: it is usually a key, a variable or a proper
    // noun, and the cost of missing one is a review comment rather than a
    // regression. The count this prints is therefore a floor, not a total.
    return /\s/.test(text) || /[^A-Za-z0-9_\-./]/.test(text);
}

/** The English-looking strings in one file, with their line numbers. */
function scan(source) {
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

        // JSX text: `>` … `<` with no braces or tags between, on the same line.
        for (const match of line.matchAll(/>([^<>{}]+)</g)) {
            const value = match[1].trim();
            if (looksEnglish(value)) {
                hits.push({ line: index + 1, text: value });
            }
        }
    });

    return hits;
}

const listAll = process.argv.includes('--list');
const files = walk(SRC).map((full) => ({ full, path: relative(ROOT, full).split(sep).join('/') }));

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
