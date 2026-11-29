import path from 'node:path';

import dotenv from 'dotenv';

import { APP_VERSION } from './version.js';

/**
 * Repository root. Works from both `apps/server/src` (dev) and
 * `apps/server/dist` (build), because both are three levels below the root.
 */
export const repoRoot = path.resolve(import.meta.dirname, '../../..');

// Root .env first, then a package-local .env for overrides. dotenv does not
// overwrite variables that are already present.
dotenv.config({ path: path.join(repoRoot, '.env') });
dotenv.config({ path: path.join(process.cwd(), '.env') });

function parsePort(value: string | undefined): number {
    const parsed = Number.parseInt(value ?? '', 10);
    // 0 asks the OS for a free port; the desktop shell relies on it and reads
    // the real port from the `CATCUP_READY` line.
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 65535) {
        return 8000;
    }
    return parsed;
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
    if (value === undefined) {
        return fallback;
    }
    return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

/// A positive finite number, or the fallback. Used for pixel geometry the page
/// lays itself out from, so a malformed value must not become NaN there.
function parseNumber(value: string | undefined, fallback: number): number {
    const parsed = Number.parseFloat(value ?? '');
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

const dataDirValue = process.env.CATCUP_DATA_DIR?.trim();

export const config = {
    repoRoot,
    /** The build's own version, read from the package rather than repeated here. */
    version: APP_VERSION,
    host: process.env.CATCUP_HOST?.trim() || '127.0.0.1',
    port: parsePort(process.env.CATCUP_PORT),
    /**
     * Relative CATCUP_DATA_DIR values resolve from the process cwd. The default
     * is the repository-level ./data directory.
     */
    dataDir: dataDirValue ? path.resolve(process.cwd(), dataDirValue) : path.join(repoRoot, 'data'),
    logLevel: process.env.CATCUP_LOG_LEVEL?.trim() || 'info',
    allowRemoteSetup: parseBoolean(process.env.CATCUP_ALLOW_REMOTE_SETUP, false),
    /**
     * Set by the desktop shell. In this mode an install with no password opens
     * straight into the app, because the OS session plus the loopback bind is
     * the boundary. A configured password still applies, and the server refuses
     * to start with a non-loopback host while no password exists.
     */
    desktop: parseBoolean(process.env.CATCUP_DESKTOP, false),
    /**
     * The title bar the desktop shell hit-tests, handed on to the page so it
     * draws the same strip. The shell passes these; a web install has none.
     */
    titleBar: {
        height: parseNumber(process.env.CATCUP_TITLE_BAR_HEIGHT, 0),
        buttonWidth: parseNumber(process.env.CATCUP_TITLE_BAR_BUTTON_WIDTH, 0),
        buttonOrder: (process.env.CATCUP_TITLE_BAR_BUTTON_ORDER ?? '')
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean),
    },
    isProduction: process.env.NODE_ENV === 'production',
} as const;

export type AppConfig = typeof config;
