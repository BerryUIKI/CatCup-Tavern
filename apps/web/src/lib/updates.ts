/**
 * The desktop shell's update check, as the page sees it.
 *
 * Settings → About used to point at the tray menu, which reported in a native
 * message box: reachable, but the answer appeared over the app rather than in
 * it, in English, and with nothing to look at afterwards. The shell now exposes
 * the same check as two commands, and this is the page's side of that: one
 * lookup for whether the shell is there at all, then the two calls.
 *
 * Looked up on `window.__TAURI_INTERNALS__` rather than imported, for the same
 * reason `TitleBar` does it: the page is served by the sidecar over loopback and
 * is the same bundle a browser gets, so `@tauri-apps/api` would be a dependency
 * of the web build for a value that exists in one of its two shapes.
 */
interface TauriInvokeApi {
    invoke(command: string, args?: Record<string, unknown>): Promise<unknown>;
}

function tauriInvoke(): TauriInvokeApi | null {
    const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInvokeApi }).__TAURI_INTERNALS__;
    return internals && typeof internals.invoke === 'function' ? internals : null;
}

/** Whether this page is running inside the desktop shell. */
export function canCheckForUpdates(): boolean {
    return tauriInvoke() !== null;
}

/** What the shell found. `version` is null when this build is the newest release. */
export interface UpdateCheck {
    /** The shell's own version, which is the one an update replaces. */
    current: string;
    /** The newer release waiting to be installed, or null. */
    version: string | null;
    /** That release's notes, as the manifest carries them, or null. */
    notes: string | null;
}

function asCheck(value: unknown): UpdateCheck {
    if (typeof value !== 'object' || value === null) {
        throw new Error('The shell returned no update status.');
    }
    const record = value as Record<string, unknown>;
    const current = typeof record.current === 'string' ? record.current : '';
    const version = typeof record.version === 'string' && record.version !== '' ? record.version : null;
    const notes = typeof record.notes === 'string' && record.notes !== '' ? record.notes : null;
    return { current, version, notes };
}

/** Ask the shell whether a newer release exists. */
export async function checkForUpdates(): Promise<UpdateCheck> {
    const api = tauriInvoke();
    if (!api) {
        throw new Error('Update checks are only available in the desktop app.');
    }
    return asCheck(await api.invoke('update_check'));
}

/**
 * Download and install the release the last check found.
 *
 * A rejection is a download or a signature failure; the shell's own text is the
 * reason. On Windows it does not return: the installer exits the app and starts
 * the new one, so there is no post-install state for the page to draw.
 */
export async function installUpdate(): Promise<string> {
    const api = tauriInvoke();
    if (!api) {
        throw new Error('Updates are only available in the desktop app.');
    }
    const version = await api.invoke('update_install');
    return typeof version === 'string' ? version : '';
}
