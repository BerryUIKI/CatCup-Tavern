import { useEffect } from 'react';

import { useSettings } from '../hooks/data';
import { useLocale } from '../i18n/I18nProvider';
import { isSupportedLocale } from '../i18n/locales';

/**
 * Keep the interface in the language the profile saved.
 *
 * This lives at the app root beside `SkinApplier`, and for the same reason: a
 * language control inside the Appearance panel would only run while Settings is
 * open, so a language saved and then left would come back English on the next
 * load. The server is the source of truth — `ui.language` — and this reads it.
 *
 * A code this build does not carry is left alone rather than forced back into
 * the provider: `i18nFor` already opens in English for it, and writing the
 * fallback to settings would quietly erase a choice made in a build that knew
 * the language. The same rule applies to a profile switch, which replaces
 * `ui.language` with the new profile's own value.
 */
export function LocaleSync() {
    const settings = useSettings();
    const { setLocale } = useLocale();
    const saved = settings.data?.ui.language;

    useEffect(() => {
        if (!saved) {
            return;
        }
        // `i18nFor` handles an unsupported code; skipping it here keeps the
        // stored value untouched, so a build that carries the language later
        // shows it without the person having to choose again.
        if (!isSupportedLocale(saved)) {
            return;
        }
        setLocale(saved);
    }, [saved, setLocale]);

    return null;
}
