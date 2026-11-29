import { APP_VERSION } from '../version.js';

/**
 * `engine.min`: the host version a pack says it needs.
 *
 * RFC 0007 makes this an install check on purpose. A pack written against a
 * newer host may use a field or an effect this build does not have, and the
 * failure that produces later — a view that does not render, a tool that does
 * nothing — is far harder to explain than "this needs 0.7.0 and you have
 * 0.5.1". So the check is here, at the door, with both numbers in the message.
 *
 * Versions are compared as three numbers, nothing more. A `-pre` or `+build`
 * suffix is refused rather than guessed at: the app has never shipped one, and
 * silently reading `0.6.0-rc1` as `0.6.0` would let a pack through on a build
 * whose behaviour it was never tested against.
 */

/** Three dotted numbers, or `null` for anything else. */
export function parseVersion(version: string): [number, number, number] | null {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
    if (!match) {
        return null;
    }
    return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Negative when `left` is older, zero when equal, positive when newer. */
export function compareVersions(left: [number, number, number], right: [number, number, number]): number {
    for (let index = 0; index < 3; index += 1) {
        const difference = (left[index] ?? 0) - (right[index] ?? 0);
        if (difference !== 0) {
            return difference;
        }
    }
    return 0;
}

/**
 * Why this build cannot run a pack, or `null` when it can.
 *
 * A pack that names no `engine.min` runs anywhere: the field is optional, and
 * requiring it would refuse every pack an author forgot to stamp.
 */
export function engineRefusal(engine: { min?: string } | undefined, hostVersion = APP_VERSION): string | null {
    const minimum = engine?.min;
    if (!minimum) {
        return null;
    }
    const wanted = parseVersion(minimum);
    const host = parseVersion(hostVersion);
    if (!wanted) {
        return `This pack needs CatCup ${minimum}, which is not a version this build can read (it is ${hostVersion}).`;
    }
    if (!host) {
        return `CatCup ${hostVersion} cannot compare against the ${minimum} this pack needs.`;
    }
    if (compareVersions(host, wanted) < 0) {
        return `This pack needs CatCup ${minimum} or newer; this build is ${hostVersion}.`;
    }
    return null;
}
