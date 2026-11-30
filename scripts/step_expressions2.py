"""The remaining expression-held strings, per component."""

PAIRS = {
    'apps/web/src/components/GroupChatView.tsx': [
        (
            """                title={pendingDelete?.kind === 'chat' ? 'Delete this group chat?' : 'Delete this message?'}
                description={
                    pendingDelete?.kind === 'chat'
                        ? 'The group chat file is removed from disk. The group and its other chats are kept.'
                        : 'The message is removed from the group chat file. Messages after it move up one place.'
                }
                confirmLabel={pendingDelete?.kind === 'chat' ? 'Delete chat' : 'Delete message'}""",
            """                title={t(
                    pendingDelete?.kind === 'chat'
                        ? 'chatActions.deleteGroupChatTitle'
                        : 'chatActions.deleteMessageTitle',
                )}
                description={t(
                    pendingDelete?.kind === 'chat'
                        ? 'chatActions.deleteGroupChatBody'
                        : 'chatActions.deleteGroupMessageBody',
                )}
                confirmLabel={t(
                    pendingDelete?.kind === 'chat'
                        ? 'chatActions.deleteChat'
                        : 'chatActions.deleteMessage',
                )}""",
        ),
    ],
    'apps/web/src/components/CharacterLibrary.tsx': [
        (
            """                        aria-label={selecting ? 'Exit selection mode' : 'Select characters'}
                        title={selecting ? 'Exit selection mode' : 'Select characters'}""",
            """                        aria-label={t(selecting ? 'library.exitSelection' : 'library.enterSelection')}
                        title={t(selecting ? 'library.exitSelection' : 'library.enterSelection')}""",
        ),
    ],
    'apps/web/src/components/SkinEditor.tsx': [
        (
            """                    title={isSet ? 'Clear, and inherit the built-in value' : 'Inheriting the built-in value'}
                    aria-label={`Clear ${field.label}`}""",
            """                    title={t(
                        isSet ? 'skinEditor.clearToken' : 'skinEditor.inheritedToken',
                    )}
                    aria-label={t('skinEditor.clearNamed', { name: field.label })}""",
        ),
    ],
    'apps/web/src/components/Select.tsx': [
        (
            """                    {selected?.label ?? emptyLabel ?? 'Choose…'}""",
            """                    {selected?.label ?? emptyLabel ?? t('select.choose')}""",
        ),
    ],
    'apps/web/src/components/Combobox.tsx': [
        (
            """                                  {emptyHint ?? 'No match. Press Enter or Add to use this id as typed.'}""",
            """                                  {emptyHint ?? t('combobox.noMatch')}""",
        ),
    ],
    'apps/web/src/components/AliasChips.tsx': [
        (
            """                if (aliases.length >= MAX) {
                    pushToast('No room for another alias', 'info');""",
            """                if (aliases.length >= MAX) {
                    pushToast(t('aliases.noRoom'), 'info');""",
        ),
    ],
    'apps/web/src/components/AliasReview.tsx': [
        (
            """                        {open ? 'Hide details' : 'Show details'}""",
            """                        {t(open ? 'shared.hideDetails' : 'shared.showDetails')}""",
        ),
    ],
    'apps/web/src/components/MemoryDialog.tsx': [
        (
            """            pushToast('Summary removed.', 'success');""",
            """            pushToast(t('memory.removed'), 'success');""",
        ),
    ],
}

for path, pairs in PAIRS.items():
    source = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in source:
            raise SystemExit(f'{path}: not found: {old[:70]}')
        source = source.replace(old, new, 1)
    open(path, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
