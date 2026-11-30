"""Replace the ternaries' English with deck keys, one component at a time."""

PAIRS = {
    'apps/web/src/components/MainApp.tsx': [
        (
            """                result.created ? 'Added the sample character.' : 'The sample character is already in your library.',""",
            """                t(result.created ? 'app.sampleAdded' : 'app.sampleAlready'),""",
        ),
        (
            """                        pushToast(
                            `${favorite ? 'Added' : 'Removed'} ${pluralize(result.characters.length, 'character')} ${favorite ? 'to' : 'from'} favorites.`,
                            'success',
                        );""",
            """                        pushToast(
                            t(favorite ? 'app.bulkFavorited' : 'app.bulkUnfavorited') +
                                ` (${tp('libraryCharacters', result.characters.length)})`,
                            'success',
                        );""",
        ),
        (
            """                        pushToast(
                            `${mode === 'add' ? 'Added' : 'Removed'} the tag "${tag}" ${mode === 'add' ? 'to' : 'from'} ${pluralize(result.characters.length, 'character')}.`,
                            'success',
                        );""",
            """                        pushToast(
                            t(mode === 'add' ? 'app.bulkTagged' : 'app.bulkUntagged', { tag }) +
                                ` (${tp('libraryCharacters', result.characters.length)})`,
                            'success',
                        );""",
        ),
        (
            """                title={greetingMode === 'switch' ? 'Switch greeting' : 'Start a new chat'}""",
            """                title={t(greetingMode === 'switch' ? 'app.switchGreeting' : 'app.startNewChat')}""",
        ),
        (
            """                        {greetingMode === 'switch'
                            ? 'Replace the opening message. The rest of the conversation is kept.'
                            : 'Choose the greeting this chat opens with. Alternate greetings come from the character card.'}""",
            """                        {t(
                            greetingMode === 'switch'
                                ? 'app.switchGreetingBody'
                                : 'app.chooseGreeting',
                        )}""",
        ),
        (
            """                                {greeting.index === 0 ? 'First message' : `Alternate greeting ${greeting.index}`}""",
            """                                {greeting.index === 0
                                    ? t('app.firstMessage')
                                    : t('app.alternateGreeting', { index: greeting.index })}""",
        ),
    ],
    'apps/web/src/components/ChatView.tsx': [
        (
            """                title={pendingDelete?.kind === 'chat' ? 'Delete this chat?' : 'Delete this message?'}
                description={
                    pendingDelete?.kind === 'chat'
                        ? 'The chat file is removed from disk. The character and every other chat are kept.'
                        : 'The message is removed from the chat file. Messages after it move up one place, and swipes and branches that pointed at it are unchanged.'
                }
                confirmLabel={pendingDelete?.kind === 'chat' ? 'Delete chat' : 'Delete message'}""",
            """                title={t(
                    pendingDelete?.kind === 'chat'
                        ? 'chatActions.deleteChatTitle'
                        : 'chatActions.deleteMessageTitle',
                )}
                description={t(
                    pendingDelete?.kind === 'chat'
                        ? 'chatActions.deleteChatBody'
                        : 'chatActions.deleteMessageBody',
                )}
                confirmLabel={t(
                    pendingDelete?.kind === 'chat' ? 'chatActions.deleteChat' : 'chatActions.deleteMessage',
                )}""",
        ),
    ],
}

import re

for path, pairs in PAIRS.items():
    source = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in source:
            raise SystemExit(f'{path}: not found: {old[:70]}')
        source = source.replace(old, new, 1)
    open(path, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
