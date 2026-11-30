/**
 * Types for `release-notes.mjs`, which the API test imports.
 *
 * The script is plain ESM run by the release workflow on a bare runner, so it
 * has no build step and no adjacent `ts`; this file is what lets a typed test
 * import it without `allowJs` reaching into `scripts/`.
 */

/** One version's section, split into its summary and its headings. */
export interface ChangelogSection {
    /** The whole section, for `--full`. */
    section: string;
    /** What the release page carries. */
    summary: string;
    /** Whether the section has an explicit `### Summary` block. */
    hasSummaryBlock: boolean;
    /** Every `###` heading in order. */
    headings: string[];
}

/** What the workflow publishes, and why it is that. */
export interface ReleaseNotes {
    ok: boolean;
    reason: string;
    notes: string;
    length: number;
}

export function readSection(text: string, version: string): ChangelogSection | null;
export function releaseNotes(text: string, version: string): ReleaseNotes;
