import { version } from '../package.json';

/**
 * The version this build reports.
 *
 * Read from `apps/server/package.json` rather than written down a second time,
 * because a number that exists twice drifts: `config.ts` carried `'0.4.0'`
 * through three releases while the packages were on `0.5.1`. The release
 * checklist already bumps every `package.json`, so this is the one place that
 * cannot disagree with them — `tsup` inlines the JSON at build time and Vite
 * resolves it in tests, so it is a literal in both.
 *
 * `engine.min` is compared against this, which is why it has to be right: a
 * pack that needs a newer host must be refused with both numbers named, and a
 * host that reports the wrong one refuses packs it can run.
 */
export const APP_VERSION = version;
