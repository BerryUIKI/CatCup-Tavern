/**
 * The release body a version carries, from a `## Summary` block in `CHANGELOG.md`.
 *
 *     node scripts/release-notes.mjs 0.6.0            # the short body
 *     node scripts/release-notes.mjs 0.6.0 --check    # is there one, and is it short?
 *     node scripts/release-notes.mjs 0.6.0 --full     # the whole changelog section
 *
 * A release page is read on a phone by someone deciding whether to update, so
 * it carries a paragraph and a handful of one-line bullets. The full section is
 * still written — it is the record of what changed, and it is what a
 * contributor reads when bisecting a regression — but pasting it onto the
 * release page made the page unreadable and buried the two or three things that
 * actually changed.
 *
 * So a version section may open with:
 *
 *     ## 0.6.0 — 2026-11-30
 *
 *     ### Summary
 *
 *     One paragraph, then a few bullets. Nothing else.
 *
 *     ### Added
 *     …
 *
 * `### Summary` is the release body verbatim. A section without one falls back
 * to the paragraph that opens it — everything before the first `###` — which is
 * what every release before this script has, and which is already a decent
 * short body.
 *
 * This is a plain script with no dependencies because the release workflow runs
 * it on a bare runner, and `--check` is what a lint or a test can call.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHANGELOG = path.join(ROOT, 'CHANGELOG.md');

/** The longest a summary block may be, in characters. */
const MAX_SUMMARY_CHARS = 1200;

/**
 * One version's section, split into its summary and its headings.
 *
 * Returns `null` when the version has no section at all, which is the case the
 * release workflow has to fail on — a version without notes is a release with
 * nothing to say.
 */
export function readSection(text, version) {
    const lines = text.split(/\r?\n/);
    // The heading carries a date after an em dash, so the version is matched as
    // a prefix and the separator tolerated either way.
    const start = lines.findIndex((line) => line.startsWith(`## ${version} `) || line === `## ${version}`);
    if (start < 0) {
        return null;
    }

    let end = lines.length;
    for (let index = start + 1; index < lines.length; index += 1) {
        if (lines[index].startsWith('## ')) {
            end = index;
            break;
        }
    }

    const body = lines.slice(start + 1, end);
    const summaryStart = body.findIndex((line) => line.trim() === '### Summary');
    let summary;
    if (summaryStart >= 0) {
        let summaryEnd = body.length;
        for (let index = summaryStart + 1; index < body.length; index += 1) {
            if (body[index].startsWith('### ') || body[index].startsWith('## ')) {
                summaryEnd = index;
                break;
            }
        }
        summary = body.slice(summaryStart + 1, summaryEnd);
    } else {
        // No summary block: the opening paragraph is the body, up to the first
        // `###`. Every release before this convention has exactly that shape.
        const firstHeading = body.findIndex((line) => line.startsWith('### '));
        summary = body.slice(0, firstHeading < 0 ? body.length : firstHeading);
    }

    return {
        section: body.join('\n').trim(),
        summary: summary.join('\n').trim(),
        hasSummaryBlock: summaryStart >= 0,
        headings: body.filter((line) => line.startsWith('### ')).map((line) => line.slice(4).trim()),
    };
}

/** Everything the release workflow needs to know about one version. */
export function releaseNotes(text, version) {
    const found = readSection(text, version);
    if (!found) {
        return { ok: false, reason: `CHANGELOG.md has no "## ${version}" section`, notes: '', length: 0 };
    }
    if (!found.summary) {
        return {
            ok: false,
            reason: `The ${version} section has no summary — add a paragraph, or a "### Summary" block`,
            notes: '',
            length: 0,
        };
    }
    return {
        ok: true,
        reason: found.hasSummaryBlock ? 'summary block' : 'opening paragraph',
        notes: found.summary,
        length: found.summary.length,
    };
}

function main() {
    const args = process.argv.slice(2);
    const version = args.find((arg) => !arg.startsWith('--'));
    if (!version) {
        process.stderr.write('Usage: node scripts/release-notes.mjs <version> [--check] [--full]\n');
        process.exit(2);
    }

    const text = readFileSync(CHANGELOG, 'utf8');
    const found = readSection(text, version);
    if (!found) {
        process.stderr.write(`CHANGELOG.md has no "## ${version}" section. Add one before tagging.\n`);
        process.exit(1);
    }

    if (args.includes('--full')) {
        process.stdout.write(`${found.section}\n`);
        return;
    }

    const result = releaseNotes(text, version);
    if (!result.ok) {
        process.stderr.write(`${result.reason}.\n`);
        process.exit(1);
    }

    if (args.includes('--check')) {
        const over = result.length > MAX_SUMMARY_CHARS;
        process.stdout.write(
            `${version}: ${result.reason}, ${result.length} characters` +
                `${over ? ` — over the ${MAX_SUMMARY_CHARS} this should stay under` : ''}\n`,
        );
        // A summary is a judgement call, so an overlong one is reported rather
        // than failed: the gate is "there is one", not "it is short enough".
        process.exit(0);
    }

    process.stdout.write(`${result.notes}\n`);
}

// Only when run as a program: the test imports `readSection` and
// `releaseNotes`, and a bare `main()` would run — and exit — on import.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main();
}
