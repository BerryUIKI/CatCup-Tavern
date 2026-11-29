import type { ItemScope } from '@catcup/shared';
import { Globe } from 'lucide-react';

import { cn } from '../lib/cn';
import { useI18n } from '../i18n/I18nProvider';

/**
 * The one word that says an item is not this profile's alone.
 *
 * A word plus an icon, never colour alone: the meaning survives a monochrome
 * screen and a colour-blind reader, and the eye learns it once. See
 * `docs/DESIGN.md`.
 */
export function SharedBadge({ className }: { className?: string }) {
    const { t } = useI18n();
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full border border-sage/40 bg-sage/10 px-2 py-0.5 text-caption text-sage',
                className,
            )}
            title={t('shared.reusableInEveryProfile')}
        >
            <Globe size={10} />
            {t('shared.shared')}
        </span>
    );
}

/**
 * The quiet line under a row whose shared original is behind it.
 *
 * A profile item and a shared item can share an id; the profile's wins, and
 * saying so is cheaper than a person wondering where the shared one went.
 */
export function ShadowedNote({ className }: { className?: string }) {
    const { t } = useI18n();
    return (
        <span
            className={cn('text-caption text-muted', className)}
            title={t('shared.shadowedByThisOne')}
        >
            {t('shared.hidesSharedOne')}
        </span>
    );
}

/** Show the badge for a shared row and the note for a shadowing one. */
export function ScopeMarks({ item }: { item: { scope: ItemScope; shadowed?: boolean } }) {
    if (item.scope === 'shared') {
        return <SharedBadge />;
    }
    return item.shadowed ? <ShadowedNote /> : null;
}
