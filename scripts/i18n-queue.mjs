// Prints, per file, the user-facing strings still to move into the message deck.
// The working queue for the i18n extraction; `scripts/check-i18n.mjs` is the gate.
//
//     node scripts/i18n-queue.mjs             # every pending file
//     node scripts/i18n-queue.mjs Character   # only files whose path matches
//
// Same detection rules as the gate, imported from it so the two cannot disagree.

import { existsSync, readFileSync } from 'node:fs';

import { PENDING, scan } from './check-i18n.mjs';

const filter = process.argv[2] ?? '';
let total = 0;
let files = 0;

for (const file of [...PENDING].sort()) {
    if (filter && !file.includes(filter)) {
        continue;
    }
    if (!existsSync(file)) {
        console.log(`${file}: no such file — remove it from PENDING`);
        continue;
    }
    const hits = scan(readFileSync(file, 'utf8'));
    if (hits.length === 0) {
        console.log(`${file}: CLEAR — remove it from PENDING`);
        continue;
    }
    files += 1;
    total += hits.length;
    console.log(`\n${file.replace('apps/web/src/components/', '')}  (${hits.length})`);
    for (const hit of hits) {
        console.log(`  ${String(hit.line).padStart(4)}  ${hit.text}`);
    }
}

console.log(`\n${files} files, ${total} strings`);
