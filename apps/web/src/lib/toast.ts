import { useCallback } from 'react';

import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { useAppStore } from '../store/app';

/**
 * Report a failed action in the interface's own language.
 *
 * The server's errors are English prose — `Character not found`, `Invalid
 * message index` — and it is the server that knows what went wrong, so dropping
 * its message would trade one problem for another. Instead the toast carries
 * both: the caller's translated sentence as the title ("Could not delete the
 * character."), and the server's line beneath it as the detail. A person reading
 * Chinese learns what they were doing, and keeps the specific reason to quote.
 *
 * The alternative — translating by error `code` — is the follow-up. The codes
 * are already on the wire (`app.ts` sends `code`), so it is a matter of giving
 * every route a code and every code a message; until then this is honest about
 * the seam rather than papering over it.
 *
 * A fallback that the server did not contradict shows alone: two identical lines
 * in one toast is noise, and that is what happens when the request failed for no
 * reason the server named.
 */
export function useErrorToast() {
    const pushToast = useAppStore((state) => state.pushToast);
    const { t } = useI18n();

    // Stable across renders so a caller can put it in a dependency array
    // without re-creating a callback on every draw. It only changes when the
    // language does, which is exactly when the message it produces changes.
    return useCallback(
        (fallback: PathNames<Messages>, error?: unknown, values?: Record<string, string | number>) => {
            const summary = t(fallback, values);
            const detail = error instanceof Error ? error.message.trim() : '';
            if (detail && detail !== summary) {
                pushToast(detail, 'error', summary);
            } else {
                pushToast(summary, 'error');
            }
        },
        [pushToast, t],
    );
}
