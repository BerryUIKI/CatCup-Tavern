import { useEffect, useRef } from 'react';

import { useI18n } from '../i18n/I18nProvider';
import { canCheckForUpdates, getUpdateStatus, onUpdateReady } from '../lib/updates';
import { useAppStore } from '../store/app';

/**
 * Say so, once, when the desktop shell has downloaded a release in the
 * background.
 *
 * The automatic check is the shell's, and its result is otherwise visible only
 * in Settings → About, which nobody has open while they are in a chat. This is
 * the notice that makes the download worth doing: a release downloaded on the
 * day it shipped should not sit unseen until someone happens to look.
 *
 * It reads the status on mount as well as listening for the announcement,
 * because the two are not the same question — a download that finished before
 * this page loaded was announced to nobody. Both go through the same claim
 * below, so one release is announced once however it was discovered.
 *
 * Nothing here installs. On Windows the installer exits the app, so that stays a
 * click in About.
 */
export function useUpdateNotice(): void {
    const { t } = useI18n();
    const pushToast = useAppStore((state) => state.pushToast);
    /** The last release announced, so a re-render or a second answer is silent. */
    const announced = useRef<string | null>(null);

    useEffect(() => {
        if (!canCheckForUpdates()) {
            return;
        }

        let live = true;
        // The text is resolved when the toast is shown, not when the listener is
        // attached: a download can finish minutes after launch, and the notice
        // has to be in whatever language the interface is by then.
        const announce = (version: string) => {
            if (!live || !version || announced.current === version) {
                return;
            }
            announced.current = version;
            pushToast(t('app.updateReady', { version }), 'info');
        };

        void getUpdateStatus()
            .then((status) => {
                if (status.downloaded && status.version) {
                    announce(status.version);
                }
            })
            .catch(() => {});

        let stop: (() => void) | null = null;
        void onUpdateReady((ready) => {
            // Re-read rather than trusting the event's fields on their own: the
            // shell knows whether the bytes are actually here, and a notice for
            // a download that failed halfway would be a lie.
            void getUpdateStatus()
                .then((status) => {
                    if (status.downloaded && status.version) {
                        announce(status.version);
                    }
                })
                .catch(() => announce(ready.version));
        }).then((off) => {
            stop = off;
            if (!live) {
                off();
            }
        });

        return () => {
            live = false;
            stop?.();
        };
    }, [pushToast, t]);
}
