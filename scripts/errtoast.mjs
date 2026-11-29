// Converts `pushToast(error instanceof Error ? error.message : 'X.', 'error')`
// into `pushErrorToast('<namespace>.<key>', error)` and inserts the hook.
//
//     node scripts/errtoast.mjs <file> <namespace> <key1> <key2> ...
//
// The keys line up with the call sites in file order. Keys are added to a
// scratch list so they can be pasted into the decks with their English text.
import { readFileSync, writeFileSync } from 'node:fs';

const [file, ns, ...keys] = process.argv.slice(2);
let source = readFileSync(file, 'utf8');

let index = 0;
source = source.replace(
    /pushToast\(error instanceof Error \? error\.message : ('[^']*'|"[^"]*"), 'error'\)/g,
    (whole, literal) => {
        const key = keys[index++];
        if (!key) {
            throw new Error(`more call sites than keys in ${file}: ${literal}`);
        }
        console.log(`${key}=${literal.slice(1, -1)}`);
        return `pushErrorToast('${ns}.${key}', error)`;
    },
);

if (index !== keys.length) {
    throw new Error(`expected ${keys.length} call sites, found ${index}`);
}

if (!source.includes('const pushErrorToast = useErrorToast();')) {
    source = source.replace(
        /(    const pushToast = useAppStore\(\(state\) => state\.pushToast\);\n)/,
        '$1    const pushErrorToast = useErrorToast();\n',
    );
    if (!source.includes('const pushErrorToast')) {
        throw new Error(`could not find where to insert the hook in ${file}`);
    }
}

if (!source.includes("from '../lib/toast'")) {
    const lines = source.split('\n');
    const last = Math.max(...lines.map((line, i) => (line.startsWith('import ') ? i : -1)));
    lines.splice(last + 1, 0, "import { useErrorToast } from '../lib/toast';");
    source = lines.join('\n');
}

writeFileSync(file, source);
console.log(`rewrote ${index} call sites in ${file}`);
