import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { readSection, releaseNotes } from '../../../../scripts/release-notes.mjs';

/**
 * The release body, kept short by construction.
 *
 * A release page is read on a phone by someone deciding whether to update, so
 * it carries a paragraph and a handful of one-line bullets — not the changelog
 * section, which is the full record and belongs in the file. `release-notes.mjs`
 * is what the release workflow runs; these cases are the shapes it has to
 * handle, including the one that must fail loudly: a version with no section at
 * all is a release with nothing to say.
 */

const CHANGELOG = readFileSync(path.resolve(import.meta.dirname, '../../../../CHANGELOG.md'), 'utf8');

const SAMPLE = `# Changelog

## 9.9.9 — 2027-01-01

### Summary

One short paragraph.

- A bullet.
- Another bullet.

### Added

- A very long entry that is part of the record and not part of the release page.

## 9.9.8 — 2026-12-31

Just an opening paragraph, the way every release before the convention has one.

### Added

- Something.
`;

describe('readSection', () => {
    it('takes the summary block, and leaves the section intact', () => {
        const found = readSection(SAMPLE, '9.9.9');
        expect(found?.hasSummaryBlock).toBe(true);
        expect(found?.summary).toBe('One short paragraph.\n\n- A bullet.\n- Another bullet.');
        // The full section still carries the detail, for `--full` and a reader
        // bisecting a regression.
        expect(found?.section).toContain('A very long entry');
        expect(found?.headings).toEqual(['Summary', 'Added']);
    });

    it('falls back to the opening paragraph when there is no summary block', () => {
        const found = readSection(SAMPLE, '9.9.8');
        expect(found?.hasSummaryBlock).toBe(false);
        expect(found?.summary).toBe('Just an opening paragraph, the way every release before the convention has one.');
        expect(found?.summary).not.toContain('Something.');
    });

    it('returns null for a version the file does not carry', () => {
        expect(readSection(SAMPLE, '1.0.0')).toBeNull();
    });

    it('reads a heading with no date after it', () => {
        const text = '## 9.9.7\n\nAn unversioned body.\n';
        expect(readSection(text, '9.9.7')?.summary).toBe('An unversioned body.');
    });
});

describe('releaseNotes', () => {
    it('reports the summary it would publish', () => {
        const result = releaseNotes(SAMPLE, '9.9.9');
        expect(result.ok).toBe(true);
        expect(result.reason).toBe('summary block');
        expect(result.notes).toContain('One short paragraph.');
        expect(result.notes).not.toContain('A very long entry');
    });

    it('fails a version with no section, naming the version', () => {
        const result = releaseNotes(SAMPLE, '1.0.0');
        expect(result.ok).toBe(false);
        expect(result.reason).toContain('1.0.0');
    });

    it('fails a section with nothing to publish', () => {
        const result = releaseNotes('## 9.9.6\n\n### Added\n\n- Something.\n', '9.9.6');
        expect(result.ok).toBe(false);
        expect(result.reason).toContain('no summary');
    });

    it('publishes the shipped 0.6.0 summary, and it is short', () => {
        // The release this convention was written for, against the real file.
        const result = releaseNotes(CHANGELOG, '0.6.0');
        expect(result.ok).toBe(true);
        expect(result.reason).toBe('summary block');
        expect(result.length).toBeLessThan(1200);
    });

    it('publishes an earlier release from its opening paragraph', () => {
        // Every release before this one takes the fallback path, so it has to work.
        const result = releaseNotes(CHANGELOG, '0.5.0');
        expect(result.ok).toBe(true);
        expect(result.reason).toBe('opening paragraph');
    });
});
