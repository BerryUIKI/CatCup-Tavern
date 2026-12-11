import type { GameTaskDefinition, GameTaskProgress } from './schemas/game.js';

/**
 * How much of a running task is behind the player, measured from the server's
 * own timestamp.
 *
 * One function because two places need the same answer and must not disagree:
 * the runner, to draw what is left, and the completion route, to refuse a claim
 * that the clock has not covered. The browser is where the person is, so it is
 * still where the tick paints — but `startedAt` is written by the server, so a
 * reload, a reopened tab or a hand-edited clock cannot skip the waiting.
 *
 * `now` is injectable so a test can pin it; production passes nothing.
 */

/** The task kinds that hold a clock. `timed` is a deadline and runs one too. */
export function runsTimer(task: Pick<GameTaskDefinition, 'kind'>): boolean {
    return task.kind === 'duration' || task.kind === 'timed';
}

/** The task kinds that keep progress other than a clock. */
export function holdsProgress(task: Pick<GameTaskDefinition, 'kind'>): boolean {
    return runsTimer(task) || task.kind === 'counter' || task.kind === 'sequence';
}

/**
 * Seconds a task has been running, from its saved `startedAt`.
 *
 * Never negative: a machine whose clock moved backwards after the begin request
 * would otherwise subtract time the person did spend. When `startedAt` cannot
 * be read at all — a save edited by hand — the answer is zero, which is the
 * safe direction for both callers: the runner shows the task unstarted and the
 * completion route applies its usual floor.
 */
export function elapsedSeconds(progress: Pick<GameTaskProgress, 'startedAt'>, now: number = Date.now()): number {
    const started = Date.parse(progress.startedAt);
    if (!Number.isFinite(started)) {
        return 0;
    }
    return Math.max(0, (now - started) / 1000);
}

/** Whether a saved record is one this task can resume: same id, same kind of progress. */
export function resumes(
    progress: GameTaskProgress | null | undefined,
    task: Pick<GameTaskDefinition, 'id' | 'kind'>,
): progress is GameTaskProgress {
    return Boolean(progress && progress.taskId === task.id && holdsProgress(task));
}

/**
 * What a runner should show for a resumed task.
 *
 * `elapsed` is a clock's position, `count` a counter's tally and `step` a
 * sequence's place; a kind that has none of them gets the field left off rather
 * than a zero it would have to ignore. Clamped against the task's own declared
 * numbers so a record for a task whose `count` was lowered in a pack update
 * does not leave a finish button disabled forever.
 */
export function resumedProgress(
    progress: GameTaskProgress,
    task: GameTaskDefinition,
    now: number = Date.now(),
): { elapsed: number; count: number; step: number } {
    const elapsed = runsTimer(task) ? Math.min(task.seconds ?? 0, elapsedSeconds(progress, now)) : 0;
    const count = Math.min(task.count ?? 1, Math.max(0, progress.count ?? 0));
    const step = Math.min(Math.max(0, (task.steps?.length ?? 1) - 1), Math.max(0, progress.step ?? 0));
    return { elapsed, count, step };
}
