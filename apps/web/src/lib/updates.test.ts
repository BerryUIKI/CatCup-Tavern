import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    canCheckForUpdates,
    checkForUpdates,
    getUpdateStatus,
    installUpdate,
    onUpdateReady,
    setUpdateMode,
} from './updates';

/**
 * The page's side of the desktop shell's update commands.
 *
 * There is no DOM here — `updates.ts` only ever touches `window.__TAURI_INTERNALS__`
 * — so a stub of that one object is the whole fixture. The point of these tests
 * is the shape of the calls the shell is given and the shape of the answers the
 * page accepts, which are the two places a rename on either side would go
 * unnoticed until an install failed.
 */
type Invoke = (command: string, args?: Record<string, unknown>) => Promise<unknown>;

interface Shell {
    invoke: ReturnType<typeof vi.fn<Invoke>>;
    transformCallback: ReturnType<typeof vi.fn>;
    unregisterCallback: ReturnType<typeof vi.fn>;
}

function shell(answers: Record<string, unknown> = {}): Shell {
    const invoke = vi.fn<Invoke>(async (command: string) => answers[command] ?? null);
    const stub: Shell = {
        invoke,
        transformCallback: vi.fn(() => 42),
        unregisterCallback: vi.fn(),
    };
    (globalThis as unknown as { window: unknown }).window = { __TAURI_INTERNALS__: stub };
    return stub;
}

const STATUS = {
    current: '0.6.6',
    mode: 'download',
    lastCheck: 1_796_500_000,
    version: '0.7.0',
    notes: 'Faster chats.',
    downloaded: true,
};

afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
    vi.restoreAllMocks();
});

describe('the update client', () => {
    it('is only available inside the shell', () => {
        (globalThis as unknown as { window: unknown }).window = {};
        expect(canCheckForUpdates()).toBe(false);
        shell();
        expect(canCheckForUpdates()).toBe(true);
    });

    it('reads the status without asking the network', async () => {
        const stub = shell({ update_status: STATUS });
        expect(await getUpdateStatus()).toEqual({
            current: '0.6.6',
            mode: 'download',
            lastCheck: 1_796_500_000,
            version: '0.7.0',
            notes: 'Faster chats.',
            downloaded: true,
        });
        expect(stub.invoke).toHaveBeenCalledWith('update_status');
    });

    it('reads a status with nothing waiting', async () => {
        shell({ update_status: { ...STATUS, version: null, notes: null, downloaded: false } });
        const status = await getUpdateStatus();
        expect(status.version).toBeNull();
        expect(status.notes).toBeNull();
        expect(status.downloaded).toBe(false);
    });

    it('falls back to off for a mode it does not know', async () => {
        shell({ update_status: { ...STATUS, mode: 'sometimes' } });
        expect((await getUpdateStatus()).mode).toBe('off');
    });

    it('checks through update_check', async () => {
        const stub = shell({ update_check: STATUS });
        expect((await checkForUpdates()).version).toBe('0.7.0');
        expect(stub.invoke).toHaveBeenCalledWith('update_check');
    });

    it('sets the mode by name', async () => {
        const stub = shell({ update_set_mode: { ...STATUS, mode: 'check' } });
        expect((await setUpdateMode('check')).mode).toBe('check');
        expect(stub.invoke).toHaveBeenCalledWith('update_set_mode', { mode: 'check' });
    });

    it('installs and returns the version', async () => {
        shell({ update_install: '0.7.0' });
        expect(await installUpdate()).toBe('0.7.0');
    });

    it('reports a shell refusal as the error the page shows', async () => {
        shell();
        const invoke = vi.fn<Invoke>(async () => {
            throw new Error('CatCup Tavern is already on the newest release.');
        });
        (globalThis as unknown as { window: { __TAURI_INTERNALS__: unknown } }).window.__TAURI_INTERNALS__ = { invoke };
        await expect(installUpdate()).rejects.toThrow('already on the newest release');
    });
});

describe('the download announcement', () => {
    it('subscribes, hands over the event, and unlistens', async () => {
        const stub = shell({ 'plugin:event|listen': 9 });
        const seen: string[] = [];
        const stop = await onUpdateReady((ready) => seen.push(ready.version));

        // The subscription names the event and passes the callback's id.
        expect(stub.invoke).toHaveBeenCalledWith('plugin:event|listen', {
            event: 'updates://available',
            target: { kind: 'Any' },
            handler: 42,
        });
        expect(stub.transformCallback).toHaveBeenCalledWith(expect.any(Function), false);

        // The shell delivers the event by calling the callback it was given.
        const callback = stub.transformCallback.mock.calls[0]?.[0] as (payload: unknown) => void;
        callback({ version: '0.7.0', notes: 'Faster chats.' });
        expect(seen).toEqual(['0.7.0']);

        stop();
        expect(stub.invoke).toHaveBeenCalledWith('plugin:event|unlisten', {
            event: 'updates://available',
            eventId: 9,
        });
        expect(stub.unregisterCallback).toHaveBeenCalledWith(42);
    });

    it('drops a payload with no version', async () => {
        const stub = shell({ 'plugin:event|listen': 9 });
        const seen: string[] = [];
        await onUpdateReady((ready) => seen.push(ready.version));
        const callback = stub.transformCallback.mock.calls[0]?.[0] as (payload: unknown) => void;
        callback({ notes: 'no version here' });
        callback(null);
        expect(seen).toEqual([]);
    });

    it('is silent after the caller stops', async () => {
        const stub = shell({ 'plugin:event|listen': 9 });
        const seen: string[] = [];
        const stop = await onUpdateReady((ready) => seen.push(ready.version));
        stop();
        const callback = stub.transformCallback.mock.calls[0]?.[0] as (payload: unknown) => void;
        callback({ version: '0.7.0' });
        expect(seen).toEqual([]);
        // Stopping twice does not unlisten twice.
        stop();
        expect(stub.invoke.mock.calls.filter(([command]) => command === 'plugin:event|unlisten')).toHaveLength(1);
    });

    it('gives a no-op stop when the capability refuses the subscription', async () => {
        const stub = shell();
        stub.invoke.mockRejectedValueOnce(new Error('not allowed'));
        const stop = await onUpdateReady(() => {});
        expect(typeof stop).toBe('function');
        expect(() => stop()).not.toThrow();
        expect(stub.unregisterCallback).toHaveBeenCalledWith(42);
    });

    it('does nothing outside the shell', async () => {
        (globalThis as unknown as { window: unknown }).window = {};
        const stop = await onUpdateReady(() => {});
        expect(() => stop()).not.toThrow();
    });
});
