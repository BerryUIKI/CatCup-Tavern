/**
 * The desktop shell's update check, as the page sees it.
 *
 * Settings → About used to point at the tray menu, which reported in a native
 * message box: reachable, but the answer appeared over the app rather than in
 * it, in English, and with nothing to look at afterwards. The shell now exposes
 * the check as commands, and this is the page's side of that: one lookup for
 * whether the shell is there at all, then the calls.
 *
 * The automatic check lives in the shell (`updates.rs`): it looks on launch and
 * daily, downloads the release when its mode says to, and announces it on
 * `updates://available`. `getUpdateStatus` reads what it found, `setUpdateMode`
 * changes what it may do, and `onUpdateReady` is how a download that finished
 * while About was closed still reaches the person. Nothing is scheduled here,
 * because only the desktop app can act on the answer.
 *
 * Looked up on `window.__TAURI_INTERNALS__` rather than imported, for the same
 * reason `TitleBar` does it: the page is served by the sidecar over loopback and
 * is the same bundle a browser gets, so `@tauri-apps/api` would be a dependency
 * of the web build for a value that exists in one of its two shapes.
 */
interface TauriInvokeApi {
    invoke(command: string, args?: Record<string, unknown>): Promise<unknown>;
    transformCallback?: (callback: (payload: unknown) => void, once?: boolean) => number;
    unregisterCallback?: (id: number) => void;
}

function tauriInvoke(): TauriInvokeApi | null {
    const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInvokeApi }).__TAURI_INTERNALS__;
    return internals && typeof internals.invoke === 'function' ? internals : null;
}

/** Whether this page is running inside the desktop shell. */
export function canCheckForUpdates(): boolean {
    return tauriInvoke() !== null;
}

/**
 * How the shell checks on its own.
 *
 * - `off` — only when someone asks, from About or the tray.
 * - `check` — look on launch and daily, but download only when an install is
 *   asked for.
 * - `download` — the same checks, and the release is downloaded in the
 *   background so installing is a click rather than a wait. The default.
 */
export type UpdateMode = 'off' | 'check' | 'download';

/** What the shell knows, whether or not a check has run in this session. */
export interface UpdateStatus {
    /** The shell's own version, which is the one an update replaces. */
    current: string;
    /** The automatic check's mode. */
    mode: UpdateMode;
    /** Unix seconds of the last look, or 0 for never. */
    lastCheck: number;
    /** The newer release waiting, or null when this build is the newest. */
    version: string | null;
    /** That release's notes, as the manifest carries them, or null. */
    notes: string | null;
    /** Whether the installer is downloaded, so installing needs no download. */
    downloaded: boolean;
}

/** What the shell announced when a background download finished. */
export interface UpdateReady {
    version: string;
    notes: string | null;
}

const MODES: readonly UpdateMode[] = ['off', 'check', 'download'];

function asStatus(value: unknown): UpdateStatus {
    if (typeof value !== 'object' || value === null) {
        throw new Error('The shell returned no update status.');
    }
    const record = value as Record<string, unknown>;
    const current = typeof record.current === 'string' ? record.current : '';
    const version = typeof record.version === 'string' && record.version !== '' ? record.version : null;
    const notes = typeof record.notes === 'string' && record.notes !== '' ? record.notes : null;
    const mode = MODES.find((candidate) => candidate === record.mode) ?? 'off';
    const lastCheck = typeof record.lastCheck === 'number' && record.lastCheck > 0 ? record.lastCheck : 0;
    return { current, version, notes, mode, lastCheck, downloaded: record.downloaded === true };
}

function requireApi(): TauriInvokeApi {
    const api = tauriInvoke();
    if (!api) {
        throw new Error('Updates are only available in the desktop app.');
    }
    return api;
}

/** Read what the shell knows without asking the network anything. */
export async function getUpdateStatus(): Promise<UpdateStatus> {
    return asStatus(await requireApi().invoke('update_status'));
}

/** Ask the shell whether a newer release exists, downloading it if its mode says so. */
export async function checkForUpdates(): Promise<UpdateStatus> {
    return asStatus(await requireApi().invoke('update_check'));
}

/** Choose how the shell checks on its own. Returns the state afterwards. */
export async function setUpdateMode(mode: UpdateMode): Promise<UpdateStatus> {
    return asStatus(await requireApi().invoke('update_set_mode', { mode }));
}

/**
 * Download and install the release the shell found.
 *
 * A rejection is a download or a signature failure; the shell's own text is the
 * reason. On Windows it does not return: the installer exits the app and starts
 * the new one, so there is no post-install state for the page to draw.
 */
export async function installUpdate(): Promise<string> {
    const version = await requireApi().invoke('update_install');
    return typeof version === 'string' ? version : '';
}

/**
 * Call `handler` when the shell finishes downloading a release in the
 * background. Returns a function that stops listening.
 *
 * This is the core event plumbing rather than `@tauri-apps/api`'s `listen`, for
 * the same reason the rest of this file looks `invoke` up by hand: the page is
 * served over loopback and is the same bundle a browser gets. The shape is the
 * one the shell's injected `listen` uses — a persistent callback handed to
 * `plugin:event|listen`, which answers with the id that `plugin:event|unlisten`
 * takes. A persistent callback, not a one-shot: a release is announced once, but
 * a listener that died after any single event would be a trap for a caller that
 * listens across a session.
 */
export async function onUpdateReady(handler: (ready: UpdateReady) => void): Promise<() => void> {
    const api = tauriInvoke();
    if (!api || typeof api.transformCallback !== 'function' || typeof api.unregisterCallback !== 'function') {
        return () => {};
    }

    let stopped = false;
    let subscribed: number | null = null;

    const id = api.transformCallback((payload) => {
        if (stopped || typeof payload !== 'object' || payload === null) {
            return;
        }
        const record = payload as Record<string, unknown>;
        const version = typeof record.version === 'string' ? record.version : '';
        if (!version) {
            return;
        }
        handler({ version, notes: typeof record.notes === 'string' && record.notes !== '' ? record.notes : null });
    }, false);

    const stop = () => {
        if (stopped) {
            return;
        }
        stopped = true;
        if (subscribed !== null) {
            const eventId = subscribed;
            subscribed = null;
            void api.invoke('plugin:event|unlisten', { event: 'updates://available', eventId }).catch(() => {});
        }
        api.unregisterCallback?.(id);
    };

    try {
        subscribed = (await api.invoke('plugin:event|listen', {
            event: 'updates://available',
            target: { kind: 'Any' },
            handler: id,
        })) as number;
    } catch {
        // The capability refused the subscription. Nothing to report: About
        // still reads the status when it opens, so only the live notice is lost.
        stop();
        return () => {};
    }

    // A caller may have stopped listening while the subscription was in flight.
    // `stop` returns early once it has run, so this has to unlisten by hand.
    if (stopped && subscribed !== null) {
        const eventId = subscribed;
        subscribed = null;
        void api.invoke('plugin:event|unlisten', { event: 'updates://available', eventId }).catch(() => {});
    }

    return stop;
}
