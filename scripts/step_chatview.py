"""ChatView: the single-character transcript, its header and its empty states."""

PATH = 'apps/web/src/components/ChatView.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    chatView: {
        nothingToSpeak: 'This message has nothing to speak.',
        copied: 'Copied to clipboard.',
        copyFailed: 'Could not copy the message.',
        branchCreated: 'Branch created.',
        openLibrary: 'Open library',
        selectChat: 'Select chat',
        noChats: 'No chats',
        personaForChat: 'Persona for this chat',
        personaDefault: 'Default ({name})',
        newChat: 'New chat',
        providerReady: '{name} is ready',
        providerNeedsKey: '{name} may need an API key. Open Settings → Providers.',
        providerReadySr: 'Active provider is ready',
        providerNeedsKeySr: 'Active provider may need a key',
        chairTitle: 'Pull up a chair',
        chairBody: 'Choose a character from the library, or import a PNG or JSON card to open the first door.',
        openLibraryAction: 'Open the library',
        quietTitle: 'The room is quiet',
        lookingForChats: 'Looking for your conversations…',
        startWith: 'Start a new chat with {name}.',
        startChat: 'Start a new chat',
        openFailed: 'This chat could not be opened',
        unknownError: 'Unknown error',
        tryAgain: 'Try again',
        firstWordTitle: 'The first word is yours',
        firstWordBody: 'Say hello to {name}. The story starts here.',
        continueHint: 'Continue the last reply',
        continue: 'Continue',
        dismissError: 'Dismiss error',
        chooseCharacter: 'Choose a character to begin',
        byCreator: 'by {creator}',
        cardV3: 'Character card v3',
        cardV2: 'Character card v2',
        cardPlain: 'Character card',
    },
"""

zh_ns = """    chatView: {
        nothingToSpeak: '这条消息里没有可以朗读的内容。',
        copied: '已复制到剪贴板。',
        copyFailed: '无法复制这条消息。',
        branchCreated: '分支已创建。',
        openLibrary: '打开角色库',
        selectChat: '选择聊天',
        noChats: '没有聊天',
        personaForChat: '这个聊天使用的身份',
        personaDefault: '默认（{name}）',
        newChat: '新建聊天',
        providerReady: '{name} 已就绪',
        providerNeedsKey: '{name} 可能需要 API 密钥。打开「设置 → 服务商」。',
        providerReadySr: '当前服务商已就绪',
        providerNeedsKeySr: '当前服务商可能需要密钥',
        chairTitle: '拉把椅子坐下',
        chairBody: '从角色库里选一个角色，或者导入一张 PNG 或 JSON 角色卡，推开第一扇门。',
        openLibraryAction: '打开角色库',
        quietTitle: '房间里很安静',
        lookingForChats: '正在找你的对话…',
        startWith: '和 {name} 开始一段新聊天。',
        startChat: '开始新聊天',
        openFailed: '这个聊天打不开',
        unknownError: '未知错误',
        tryAgain: '重试',
        firstWordTitle: '第一句话由你来说',
        firstWordBody: '和 {name} 打个招呼吧。故事从这里开始。',
        continueHint: '续写最后一段回复',
        continue: '续写',
        dismissError: '关闭错误提示',
        chooseCharacter: '选一个角色开始',
        byCreator: '作者：{creator}',
        cardV3: '角色卡 v3',
        cardV2: '角色卡 v2',
        cardPlain: '角色卡',
    },
"""


def insert(src, head, block):
    start = src.index(head)
    depth = 0
    opened = False
    for index in range(start, len(src)):
        character = src[index]
        if not opened:
            if character == '{':
                depth = 1
                opened = True
            continue
        if character == '{':
            depth += 1
        elif character == '}':
            depth -= 1
            if depth == 0:
                return src[:index] + block + src[index:]
    raise SystemExit('no closing brace')


for path, head, block in ((EN, 'export const en = {', en_ns), (ZH, 'export const zhCNMessages:', zh_ns)):
    text = open(path, encoding='utf-8').read()
    open(path, 'w', encoding='utf-8', newline='\n').write(insert(text, head, block))

pairs = [
    (
        """function subtitleFor(character: CharacterSummary): string {
    if (character.tags.length > 0) {
        return character.tags.slice(0, 3).join(' · ');
    }
    if (character.creator) {
        return `by ${character.creator}`;
    }
    if (character.spec === 'v3') {
        return 'Character card v3';
    }
    if (character.spec === 'v2') {
        return 'Character card v2';
    }
    return 'Character card';
}""",
        """function subtitleFor(character: CharacterSummary, t: Translator['t']): string {
    if (character.tags.length > 0) {
        return character.tags.slice(0, 3).join(' · ');
    }
    if (character.creator) {
        return t('chatView.byCreator', { creator: character.creator });
    }
    if (character.spec === 'v3') {
        return t('chatView.cardV3');
    }
    if (character.spec === 'v2') {
        return t('chatView.cardV2');
    }
    return t('chatView.cardPlain');
}""",
    ),
    (
        """            pushToast('This message has nothing to speak.', 'info');""",
        """            pushToast(t('chatView.nothingToSpeak'), 'info');""",
    ),
    (
        """            .then(() => pushToast('Copied to clipboard.', 'success'))
            .catch(() => pushToast('Could not copy the message.', 'error'));""",
        """            .then(() => pushToast(t('chatView.copied'), 'success'))
            .catch(() => pushToast(t('chatView.copyFailed'), 'error'));""",
    ),
    (
        """                    pushToast('Branch created.', 'success');""",
        """                    pushToast(t('chatView.branchCreated'), 'success');""",
    ),
    (
        """            <button type="button" className="icon-btn md:hidden" onClick={onOpenSidebar} aria-label="Open library">""",
        """            <button
                type="button"
                className="icon-btn md:hidden"
                onClick={onOpenSidebar}
                aria-label={t('chatView.openLibrary')}
            >""",
    ),
    (
        """                    {character ? subtitleFor(character) : 'Choose a character to begin'}""",
        """                    {character ? subtitleFor(character, t) : t('chatView.chooseCharacter')}""",
    ),
    (
        """                            label="Select chat"
                            hideLabel
                            size="xs"
                            className="max-w-[190px]"
                            value={selectedChatId ?? ''}
                            onChange={onSelectChat}
                            disabled={chats.length === 0 || chatsLoading}
                            options={chats.map((chat) => ({ value: chat.id, label: chat.title }))}
                            emptyLabel="No chats\"""",
        """                            label={t('chatView.selectChat')}
                            hideLabel
                            size="xs"
                            className="max-w-[190px]"
                            value={selectedChatId ?? ''}
                            onChange={onSelectChat}
                            disabled={chats.length === 0 || chatsLoading}
                            options={chats.map((chat) => ({ value: chat.id, label: chat.title }))}
                            emptyLabel={t('chatView.noChats')}""",
    ),
    (
        """                            label="Persona for this chat"
                            hideLabel
                            size="xs"
                            className="hidden max-w-[140px] sm:block"
                            value={pinnedPersonaId ?? ''}
                            onChange={(id) => handlePersonaChange(id || null)}
                            disabled={!selectedChatId || setPersona.isPending}
                            options={[
                                {
                                    value: '',
                                    label: `Default (${personas.find((item) => item.id === activePersonaId)?.name ?? personas[0]?.name})`,
                                },
                                ...personas.map((item) => ({ value: item.id, label: item.name })),
                            ]}""",
        """                            label={t('chatView.personaForChat')}
                            hideLabel
                            size="xs"
                            className="hidden max-w-[140px] sm:block"
                            value={pinnedPersonaId ?? ''}
                            onChange={(id) => handlePersonaChange(id || null)}
                            disabled={!selectedChatId || setPersona.isPending}
                            options={[
                                {
                                    value: '',
                                    label: t('chatView.personaDefault', {
                                        name:
                                            personas.find((item) => item.id === activePersonaId)?.name ??
                                            personas[0]?.name ??
                                            '',
                                    }),
                                },
                                ...personas.map((item) => ({ value: item.id, label: item.name })),
                            ]}""",
    ),
    (
        """                        title="New chat"
                        aria-label="New chat\"""",
        """                        title={t('chatView.newChat')}
                        aria-label={t('chatView.newChat')}""",
    ),
    (
        """                            title={
                                providerReady
                                    ? `${provider.name} is ready`
                                    : `${provider.name} may need an API key. Open Settings → Providers.`
                            }""",
        """                            title={t(
                                providerReady
                                    ? 'chatView.providerReady'
                                    : 'chatView.providerNeedsKey',
                                { name: provider.name },
                            )}""",
    ),
    (
        """                                {providerReady ? 'Active provider is ready' : 'Active provider may need a key'}""",
        """                                {t(
                                    providerReady
                                        ? 'chatView.providerReadySr'
                                        : 'chatView.providerNeedsKeySr',
                                )}""",
    ),
    (
        """                            title="Pull up a chair"
                            description="Choose a character from the library, or import a PNG or JSON card to open the first door."
                            action={
                                <button type="button" className="btn-ghost" onClick={onOpenLibrary}>
                                    Open the library
                                </button>
                            }""",
        """                            title={t('chatView.chairTitle')}
                            description={t('chatView.chairBody')}
                            action={
                                <button type="button" className="btn-ghost" onClick={onOpenLibrary}>
                                    {t('chatView.openLibraryAction')}
                                </button>
                            }""",
    ),
    (
        """                            title="The room is quiet"
                            description={
                                chatsLoading
                                    ? 'Looking for your conversations…'
                                    : `Start a new chat with ${character.name}.`
                            }""",
        """                            title={t('chatView.quietTitle')}
                            description={
                                chatsLoading
                                    ? t('chatView.lookingForChats')
                                    : t('chatView.startWith', { name: character.name })
                            }""",
    ),
    (
        """                                    {creatingChat ? <Spinner size={16} /> : <MessageSquarePlus size={17} />}
                                    Start a new chat""",
        """                                    {creatingChat ? <Spinner size={16} /> : <MessageSquarePlus size={17} />}
                                    {t('chatView.startChat')}""",
    ),
    (
        """                            title="This chat could not be opened"
                            description={chatQuery.error instanceof Error ? chatQuery.error.message : 'Unknown error'}
                            action={
                                <button type="button" className="btn-ghost" onClick={() => void chatQuery.refetch()}>
                                    Try again
                                </button>
                            }""",
        """                            title={t('chatView.openFailed')}
                            description={
                                chatQuery.error instanceof Error
                                    ? chatQuery.error.message
                                    : t('chatView.unknownError')
                            }
                            action={
                                <button type="button" className="btn-ghost" onClick={() => void chatQuery.refetch()}>
                                    {t('chatView.tryAgain')}
                                </button>
                            }""",
    ),
    (
        """                                    title="The first word is yours"
                                    description={`Say hello to ${character.name}. The story starts here.`}""",
        """                                    title={t('chatView.firstWordTitle')}
                                    description={t('chatView.firstWordBody', { name: character.name })}""",
    ),
    (
        """                                        title="Continue the last reply"
                                    >
                                        <Play size={15} />
                                        Continue""",
        """                                        title={t('chatView.continueHint')}
                                    >
                                        <Play size={15} />
                                        {t('chatView.continue')}""",
    ),
    (
        """                            aria-label="Dismiss error\"""",
        """                            aria-label={t('chatView.dismissError')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

source = source.replace(
    "import { useI18n } from '../i18n/I18nProvider';",
    "import type { Translator } from '../i18n/I18nProvider';\nimport { useI18n } from '../i18n/I18nProvider';",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
