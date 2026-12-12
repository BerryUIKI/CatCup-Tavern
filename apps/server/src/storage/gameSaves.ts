import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

import {
    type GameCheckpoint,
    type GameCheckpointReason,
    type GameCompletion,
    type GameSaveFile,
    type GameTaskProgress,
    gameCheckpointSchema,
    gameSaveFileSchema,
    uniqueName,
} from '@catcup/shared';
import { initialState, readState, type StoredState } from '../game/state.js';
import { getPack, type InstalledPack } from './gamePacks.js';
import { readJsonFile, writeJsonFile } from './jsonFile.js';
import { withFileLock } from './mutex.js';
import { assertSimpleName, paths, resolveInside } from './paths.js';

/**
 * Game saves: one folder per save, a full state copy per checkpoint.
 *
 * RFC 0005 §`State and saves` is the shape and the reason for a copy rather
 * than a diff: state is kilobytes, a copy is simpler to write, simpler to read
 * by hand, and immune to a corrupted chain — which is the difference between
 * rolling back and losing the run.
 *
 * The save's id **is** the `gameId` a chat carries in `chat_metadata.game`, so
 * a chat is bound to a run by naming its folder. Two saves of one pack are two
 * ids, and the second gets a free name rather than overwriting the first.
 */

/** The state a save starts at, read from the pack it belongs to. */
export function savedState(pack: InstalledPack, stored: unknown): { state: StoredState; problems: string[] } {
    return readState(stored, pack.state, pack.namespace);
}

function saveDirectory(id: string): string {
    assertSimpleName(id);
    return resolveInside(paths.games, id);
}

/** Whether a folder name is a save this build will read. */
const SAVE_ID = /^[^/]{1,120}$/;

function saveRecordFile(id: string): string {
    return resolveInside(saveDirectory(id), 'game.json');
}

function stateFile(id: string): string {
    return resolveInside(saveDirectory(id), 'state.json');
}

function savesDirectory(id: string): string {
    return resolveInside(saveDirectory(id), 'saves');
}

/** A save as the client needs it: what it is, and where it stands. */
export interface GameSaveSummary {
    id: string;
    name: string;
    packId: string;
    packVersion: string;
    created: string;
    /** How many automatic checkpoints it keeps. */
    autoSaveLimit: number;
    /** The checkpoint the state was last written from, if any. */
    checkpointCount: number;
    /** The task left running, if any — the runner restores it from this. */
    inProgress: GameTaskProgress | null;
    /** When each finished task was finished, oldest first. */
    completions: GameCompletion[];
    /** `null` when the pack it was started from is gone. */
    pack: { id: string; name: string; version: string } | null;
}

/** The record file, or `null` when the folder is not a save. */
export async function readSaveRecord(id: string): Promise<GameSaveFile | null> {
    let file: string;
    try {
        file = saveRecordFile(id);
    } catch {
        return null;
    }
    const raw = await readJsonFile<unknown>(file, null).catch(() => null);
    const parsed = raw === null ? null : gameSaveFileSchema.safeParse(raw);
    return parsed?.success ? parsed.data : null;
}

/** One save's summary, or `null`. */
export async function getSave(id: string): Promise<GameSaveSummary | null> {
    const record = await readSaveRecord(id);
    if (!record) {
        return null;
    }
    const pack = await getPack(record.packId).catch(() => null);
    return {
        id,
        name: record.name,
        packId: record.packId,
        packVersion: record.packVersion,
        created: record.created,
        autoSaveLimit: record.autoSaveLimit,
        checkpointCount: (await listCheckpoints(id)).length,
        inProgress: record.inProgress ?? null,
        completions: record.completions ?? [],
        pack: pack ? { id: pack.id, name: pack.name, version: pack.version } : null,
    };
}

/** Every save under the profile, newest first, skipping a folder that will not read. */
export async function listSaves(): Promise<GameSaveSummary[]> {
    let names: string[];
    try {
        names = await readdir(paths.games);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return [];
        }
        throw error;
    }
    const saves: GameSaveSummary[] = [];
    for (const name of names) {
        if (name.startsWith('.') || !SAVE_ID.test(name)) {
            continue;
        }
        const save = await getSave(name).catch(() => null);
        if (save) {
            saves.push(save);
        }
    }
    return saves.sort((left, right) => right.created.localeCompare(left.created));
}

/**
 * Start a save from a pack.
 *
 * The name is free rather than taken: two runs of the same pack are normal, and
 * `uniqueName` is the same rule chats and groups follow.
 */
export async function createSave(pack: InstalledPack, options: { name?: string } = {}): Promise<GameSaveSummary> {
    const existing = new Set((await listSaves()).map((save) => save.id));
    const base = (options.name ?? pack.name).trim() || pack.name;
    const id = uniqueName(base, (candidate) => existing.has(candidate));

    const directory = saveDirectory(id);
    const record: GameSaveFile = {
        format: 'catcup.gameSave',
        formatVersion: 1,
        packId: pack.id,
        packVersion: pack.version,
        name: id,
        created: new Date().toISOString(),
        autoSaveLimit: 10,
    };

    await withFileLock(directory, async () => {
        await mkdir(directory, { recursive: true });
        await writeJsonFile(saveRecordFile(id), record);
        await writeJsonFile(stateFile(id), initialState(pack.state, pack.namespace));
    });

    const save = await getSave(id);
    if (!save) {
        throw new Error('The save could not be read back after it was written');
    }
    return save;
}

/** A save's current state, and anything wrong with the file. */
export async function readSaveState(
    id: string,
): Promise<{ state: StoredState; problems: string[]; pack: InstalledPack } | null> {
    const record = await readSaveRecord(id);
    if (!record) {
        return null;
    }
    const pack = await getPack(record.packId);
    if (!pack) {
        return null;
    }
    const stored = await readJsonFile<unknown>(stateFile(id), null).catch(() => null);
    const { state, problems } = readState(stored, pack.state, pack.namespace);
    return { state, problems, pack };
}

/** How many checkpoints one save holds, and how many of them are automatic. */
type CheckpointRing = { checkpoints: GameCheckpoint[]; autoLimit: number };

async function readCheckpoints(id: string): Promise<CheckpointRing> {
    const record = await readSaveRecord(id);
    const autoLimit = record?.autoSaveLimit ?? 10;
    const directory = savesDirectory(id);
    let names: string[];
    try {
        names = await readdir(directory);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return { checkpoints: [], autoLimit };
        }
        throw error;
    }

    const checkpoints: GameCheckpoint[] = [];
    // The file name's ordinal is the write order: two checkpoints written in
    // one millisecond tie on their timestamp, which is exactly when a test or a
    // fast task produces them, and the ring's "oldest" has to stay meaningful.
    const ordinal = (name: string): number => Number.parseInt(name.split('-')[0] ?? '', 10) || 0;
    for (const name of names) {
        if (!name.endsWith('.json')) {
            continue;
        }
        const raw = await readJsonFile<unknown>(path.join(directory, name), null).catch(() => null);
        const parsed = raw === null ? null : gameCheckpointSchema.safeParse(raw);
        if (parsed?.success) {
            const id = String(ordinal(name) || parsed.data.id).padStart(4, '0');
            checkpoints.push({ ...parsed.data, id });
        }
    }
    // Oldest first, so "newest N" is a slice at the end.
    checkpoints.sort((left, right) => left.id.localeCompare(right.id) || left.at.localeCompare(right.at));
    return { checkpoints, autoLimit };
}

/** Every checkpoint, oldest first. */
export async function listCheckpoints(id: string): Promise<GameCheckpoint[]> {
    return (await readCheckpoints(id)).checkpoints;
}

function checkpointSlug(checkpoint: GameCheckpoint): string {
    const label = (checkpoint.label ?? checkpoint.reason ?? checkpoint.kind).toLowerCase();
    const cleaned = label
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    return cleaned || checkpoint.kind;
}

/** The file name a checkpoint gets: `0007-auto-task-completed.json`. */
function checkpointFileName(index: number, checkpoint: GameCheckpoint): string {
    const ordinal = String(index).padStart(4, '0');
    return `${ordinal}-${checkpoint.kind}-${checkpointSlug(checkpoint)}.json`;
}

/**
 * Apply one state write and, when it changed anything, checkpoint it.
 *
 * The two happen under the save's lock, in that order, so a checkpoint is
 * always a state that was actually written and two concurrent writers cannot
 * interleave a write with the wrong checkpoint. `reason` names why the
 * checkpoint exists, so a person scrolling the saves list reads their run in
 * the order it happened rather than a wall of timestamps.
 */
export async function commitState(
    id: string,
    state: StoredState,
    options: {
        reason: GameCheckpointReason;
        label?: string;
        anchor?: { chatId: string; messageIndex: number };
        /** Skip the checkpoint for a write nobody would want to return to. */
        checkpoint?: boolean;
    },
): Promise<GameCheckpoint | null> {
    await writeSaveState(id, state);
    if (options.checkpoint === false) {
        return null;
    }
    return writeCheckpoint(id, state, {
        kind: 'auto',
        reason: options.reason,
        ...(options.label ? { label: options.label } : {}),
        ...(options.anchor ? { anchor: options.anchor } : {}),
    });
}

/**
 * Read, resolve and record a task against the latest state under the save's lock.
 *
 * Whatever else the callback returns rides along in the answer, which is how a
 * route reports what the write recorded without a second read of the state.
 */
export async function commitTaskCompletion<T extends { state: StoredState }, M extends object>(
    id: string,
    complete: () => Promise<{ result: T; label: string } & M>,
): Promise<(T & M & { checkpoint: GameCheckpoint }) | null> {
    let directory: string;
    try {
        directory = saveDirectory(id);
    } catch {
        return null;
    }
    return withFileLock(directory, async () => {
        const { result, label, ...rest } = await complete();
        await writeJsonFile(stateFile(id), result.state);
        const checkpoint = await writeCheckpoint(id, result.state, { kind: 'auto', reason: 'task-completed', label });
        return { ...result, ...(rest as M), checkpoint };
    });
}

/**
 * Write a checkpoint and evict what the ring no longer keeps.
 *
 * Automatic checkpoints keep the newest `autoSaveLimit`; a manual one is never
 * evicted, however many automatic ones pass it. The eviction runs inside the
 * same lock as the write, so two checkpoints landing together cannot both
 * think the ring has room.
 */
export async function writeCheckpoint(
    id: string,
    state: StoredState,
    options: {
        kind: GameCheckpoint['kind'];
        reason?: GameCheckpointReason;
        label?: string;
        anchor?: { chatId: string; messageIndex: number };
    },
): Promise<GameCheckpoint> {
    const directory = savesDirectory(id);
    return withFileLock(directory, async () => {
        const { checkpoints, autoLimit } = await readCheckpoints(id);
        // The next ordinal is past every file already there, not the count: a
        // deletion leaves a gap, and reusing an ordinal would collide with a
        // surviving file's name — and overwrite it, because the file name is
        // built from the same ordinal.
        const highest = checkpoints.reduce((max, entry) => Math.max(max, Number(entry.id) || 0), 0);
        const ordinal = highest + 1;
        const checkpoint: GameCheckpoint = {
            id: String(ordinal).padStart(4, '0'),
            kind: options.kind,
            ...(options.reason ? { reason: options.reason } : {}),
            at: new Date().toISOString(),
            ...(options.label ? { label: options.label } : {}),
            state: { ...state },
            ...(options.anchor ? { anchor: options.anchor } : {}),
        };
        const fileName = checkpointFileName(ordinal, checkpoint);
        const target = resolveInside(directory, fileName);

        await mkdir(directory, { recursive: true });
        await writeJsonFile(target, checkpoint);

        // The ring: automatic checkpoints keep the newest `autoLimit`, and a
        // manual one is never a candidate however many automatic ones pass it.
        // The list is sorted oldest-first already, so the excess is at the front.
        const automatic = [...checkpoints, checkpoint].filter((entry) => entry.kind === 'auto');
        const excess = automatic.length - autoLimit;
        if (excess > 0) {
            const names = await readdir(directory);
            for (const old of automatic.slice(0, excess)) {
                const name = names.find((entry) => entry.startsWith(`${old.id}-`));
                if (name) {
                    await rm(path.join(directory, name), { force: true });
                }
            }
        }

        return checkpoint;
    });
}

/** Write the current state, and optionally a checkpoint of it. */
export async function writeSaveState(id: string, state: StoredState): Promise<void> {
    const directory = saveDirectory(id);
    await withFileLock(directory, () => writeJsonFile(stateFile(id), state));
}

/** A user's manual checkpoint, taken from the state on disk. */
export async function saveNow(
    id: string,
    options: { label?: string; anchor?: { chatId: string; messageIndex: number } } = {},
): Promise<GameCheckpoint | null> {
    const current = await readSaveState(id);
    if (!current) {
        return null;
    }
    return writeCheckpoint(id, current.state, {
        kind: 'manual',
        reason: 'manual',
        ...(options.label ? { label: options.label } : {}),
        ...(options.anchor ? { anchor: options.anchor } : {}),
    });
}

/** Remove one checkpoint file. Returns whether there was one. */
export async function removeCheckpoint(id: string, checkpointId: string): Promise<boolean> {
    const directory = savesDirectory(id);
    return withFileLock(directory, async () => {
        const { checkpoints } = await readCheckpoints(id);
        const match = checkpoints.find((entry) => entry.id === checkpointId);
        if (!match) {
            return false;
        }
        const name = (await readdir(directory)).find((entry) => entry.startsWith(`${match.id}-`));
        if (!name) {
            return false;
        }
        await rm(path.join(directory, name), { force: true });
        return true;
    });
}

/** Change how many automatic checkpoints a save keeps. */
export async function setAutoSaveLimit(id: string, limit: number): Promise<GameSaveFile | null> {
    return updateRecord(id, (record) => ({ ...record, autoSaveLimit: limit }));
}

/**
 * Record the task a player has started, or update how far it has got.
 *
 * One record per save (RFC 0008 §3.3), under the save's own lock so two requests
 * cannot leave the file half-written. `startedAt` is **passed in by the route**,
 * which takes it from its own clock: the client says begin and the server says
 * when, which is what keeps a reload from resetting a thirty-minute timer.
 *
 * Starting a second task replaces the first rather than adding to a map. A
 * person runs one practice at a time, and a replaced record is visible — the
 * earlier task reads as unstarted, which is what it now is.
 */
export async function setTaskProgress(
    id: string,
    progress: { taskId: string; startedAt: string; count?: number; step?: number },
): Promise<GameSaveFile | null> {
    return updateRecord(id, (record) => ({
        ...record,
        inProgress: {
            taskId: progress.taskId,
            startedAt: progress.startedAt,
            ...(progress.count !== undefined ? { count: progress.count } : {}),
            ...(progress.step !== undefined ? { step: progress.step } : {}),
        },
    }));
}

/**
 * Drop the in-progress record.
 *
 * Called when a task finishes — the runner has recorded what the clock reached —
 * and when one is dismissed, because "not now" is not "partway". A missing
 * record is not an error: a completion that raced its own removal, or a pack
 * where the player finished from a second tab, is a state to clear twice.
 */
export async function clearTaskProgress(id: string): Promise<GameSaveFile | null> {
    return updateRecord(id, ({ inProgress: _removed, ...rest }) => rest);
}

/**
 * Record that a task finished, with the server's own time.
 *
 * `at` is **passed in by the route**, taken from its clock for the same reason
 * the progress stamp is: a completion time is what a schedule and a streak are
 * measured against, and a browser that can set it can move a Monday to a Sunday.
 *
 * One entry per task id (RFC 0008 §3.4). A task that is done cannot be finished
 * again, so the ordinary run only ever appends; a save whose pack moved a task
 * back out of `completed` completes it a second time, and the newer entry
 * replaces the older and moves to the end. That keeps the list's last entry the
 * most recent completion, which is what "when was this done" means.
 */
export async function recordCompletion(id: string, taskId: string, at: string): Promise<GameSaveFile | null> {
    return updateRecord(id, (record) => {
        const others = (record.completions ?? []).filter((entry) => entry.taskId !== taskId);
        return { ...record, completions: [...others, { taskId, at }] };
    });
}

/**
 * Read the record, change it, write it back — under the record file's lock.
 *
 * The lock key is the record file rather than the save's directory, because
 * `setAutoSaveLimit` already writes it that way and a state write locking the
 * same directory is a different concern. A save whose record will not read is
 * `null`, which every caller answers as a 404.
 */
async function updateRecord(id: string, change: (record: GameSaveFile) => GameSaveFile): Promise<GameSaveFile | null> {
    let file: string;
    try {
        file = saveRecordFile(id);
    } catch {
        return null;
    }
    return withFileLock(file, async () => {
        const record = await readSaveRecord(id);
        if (!record) {
            return null;
        }
        const next = change(record);
        await writeJsonFile(file, next);
        return next;
    });
}

/** Delete a save and everything in it. Returns whether there was one. */
export async function removeSave(id: string): Promise<boolean> {
    const directory = saveDirectory(id);
    return withFileLock(directory, async () => {
        const existed = (await readSaveRecord(id)) !== null;
        await rm(directory, { recursive: true, force: true });
        return existed;
    });
}
