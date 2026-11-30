"""GroupChatView: the group transcript, its header, the auto-mode strip."""

PATH = 'apps/web/src/components/GroupChatView.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    groupChatView: {
        nothingToSpeak: 'This message has nothing to speak.',
        copied: 'Copied to clipboard.',
        copyFailed: 'Could not copy the message.',
        openLibrary: 'Open library',
        selectChat: 'Select group chat',
        noChats: 'No chats',
        personaForChat: 'Persona for this chat',
        personaDefault: 'Default ({name})',
        newChat: 'New group chat',
        membersOf: '{enabled} of {total} members',
        members: '{count} members',
        activationNatural: 'Natural order',
        activationList: 'List order',
        activationManual: 'Manual',
        activationPooled: 'Pooled order',
        providerReady: '{name} is ready',
        providerNeedsKey: '{name} may need an API key. Open Settings → Providers.',
        providerReadySr: 'Active provider is ready',
        providerNeedsKeySr: 'Active provider may need a key',
        tableTitle: 'The table is set',
        lookingForChats: 'Looking for your group chats…',
        tableBody: 'Start a group chat and every member introduces themselves before you speak.',
        startChat: 'Start a group chat',
        openFailed: 'This group chat could not be opened',
        unknownError: 'Unknown error',
        tryAgain: 'Try again',
        firstWordTitle: 'Nobody has spoken yet',
        firstWordBody: 'Say something, and the group will answer in turn.',
        continueHint: 'Continue the last reply',
        continue: 'Continue',
        dismissError: 'Dismiss error',
        replyAs: 'Reply as',
        whoReplies: 'Who replies next',
        manualHint: 'Manual group: you choose who answers.',
        autoMode: 'Auto mode',
        autoModeHint: "Ask for the next member's reply a few seconds after each one finishes.",
        autoStopped: 'Auto mode stopped when the reply was interrupted.',
        allMuted: 'All members are muted or missing their cards',
        messageGroup: 'Message {name}…',
    },
"""

zh_ns = """    groupChatView: {
        nothingToSpeak: '这条消息里没有可以朗读的内容。',
        copied: '已复制到剪贴板。',
        copyFailed: '无法复制这条消息。',
        openLibrary: '打开角色库',
        selectChat: '选择群聊',
        noChats: '没有聊天',
        personaForChat: '这个聊天使用的身份',
        personaDefault: '默认（{name}）',
        newChat: '新建群聊',
        membersOf: '{total} 位成员中的 {enabled} 位',
        members: '{count} 位成员',
        activationNatural: '自然顺序',
        activationList: '列表顺序',
        activationManual: '手动',
        activationPooled: '混合顺序',
        providerReady: '{name} 已就绪',
        providerNeedsKey: '{name} 可能需要 API 密钥。打开「设置 → 服务商」。',
        providerReadySr: '当前服务商已就绪',
        providerNeedsKeySr: '当前服务商可能需要密钥',
        tableTitle: '餐桌已经摆好',
        lookingForChats: '正在找你的群聊…',
        tableBody: '开一个群聊，在你说话之前，每位成员都会先自我介绍。',
        startChat: '开始群聊',
        openFailed: '这个群聊打不开',
        unknownError: '未知错误',
        tryAgain: '重试',
        firstWordTitle: '还没有人开口',
        firstWordBody: '说点什么，群里的成员会依次回应。',
        continueHint: '续写最后一段回复',
        continue: '续写',
        dismissError: '关闭错误提示',
        replyAs: '以谁的身份回复',
        whoReplies: '下一个回复的是谁',
        manualHint: '手动群聊：由你决定谁来回答。',
        autoMode: '自动模式',
        autoModeHint: '每段回复结束后，过几秒再请下一位成员回复。',
        autoStopped: '回复被中断，自动模式已停止。',
        allMuted: '所有成员都已静音，或者缺少角色卡',
        messageGroup: '给 {name} 发消息…',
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

plural_en = "    /** A group's header: how many of its members can speak. */\n    groupMembersEnabled: {\n        one: '{count} member',\n        other: '{count} members',\n    },"
plural_zh = "    groupMembersEnabled: {\n        other: '{count} 位成员',\n    },"
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

pairs = [
    (
        """const ACTIVATION_LABELS = ['Natural order', 'List order', 'Manual', 'Pooled order'];""",
        """const ACTIVATION_LABELS: PathNames<Messages>[] = [
    'groupChatView.activationNatural',
    'groupChatView.activationList',
    'groupChatView.activationManual',
    'groupChatView.activationPooled',
];""",
    ),
    (
        """            pushToast('This message has nothing to speak.', 'info');""",
        """            pushToast(t('groupChatView.nothingToSpeak'), 'info');""",
    ),
    (
        """            .then(() => pushToast('Copied to clipboard.', 'success'))
            .catch(() => pushToast('Could not copy the message.', 'error'));""",
        """            .then(() => pushToast(t('groupChatView.copied'), 'success'))
            .catch(() => pushToast(t('groupChatView.copyFailed'), 'error'));""",
    ),
    (
        """            setAutoStopReason('Auto mode stopped when the reply was interrupted.');""",
        """            setAutoStopReason(t('groupChatView.autoStopped'));""",
    ),
    (
        """            <button type="button" className="icon-btn md:hidden" onClick={onOpenSidebar} aria-label="Open library">""",
        """            <button
                type="button"
                className="icon-btn md:hidden"
                onClick={onOpenSidebar}
                aria-label={t('groupChatView.openLibrary')}
            >""",
    ),
    (
        """                    {enabledMembers.length === group.memberDetails.length
                        ? `${group.memberDetails.length} members`
                        : `${enabledMembers.length} of ${group.memberDetails.length} members`}
                    {' · '}
                    {ACTIVATION_LABELS[group.activation_strategy] ?? 'Natural order'}""",
        """                    {enabledMembers.length === group.memberDetails.length
                        ? tp('groupMembersEnabled', group.memberDetails.length)
                        : t('groupChatView.membersOf', {
                              enabled: enabledMembers.length,
                              total: group.memberDetails.length,
                          })}
                    {' · '}
                    {t(
                        ACTIVATION_LABELS[group.activation_strategy] ??
                            'groupChatView.activationNatural',
                    )}""",
    ),
    (
        """                    label="Select group chat"
                    hideLabel
                    size="xs"
                    className="max-w-[150px] sm:max-w-[190px]"
                    value={selectedChatId ?? ''}
                    onChange={handleSelectChat}
                    disabled={chats.length === 0 || chatsLoading}
                    options={chats.map((chat) => ({ value: chat.id, label: chat.title }))}
                    emptyLabel="No chats\"""",
        """                    label={t('groupChatView.selectChat')}
                    hideLabel
                    size="xs"
                    className="max-w-[150px] sm:max-w-[190px]"
                    value={selectedChatId ?? ''}
                    onChange={handleSelectChat}
                    disabled={chats.length === 0 || chatsLoading}
                    options={chats.map((chat) => ({ value: chat.id, label: chat.title }))}
                    emptyLabel={t('groupChatView.noChats')}""",
    ),
    (
        """                        label="Persona for this chat"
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
        """                        label={t('groupChatView.personaForChat')}
                        hideLabel
                        size="xs"
                        className="hidden max-w-[140px] sm:block"
                        value={pinnedPersonaId ?? ''}
                        onChange={(id) => handlePersonaChange(id || null)}
                        disabled={!selectedChatId || setPersona.isPending}
                        options={[
                            {
                                value: '',
                                label: t('groupChatView.personaDefault', {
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
        """                    title="New group chat"
                    aria-label="New group chat\"""",
        """                    title={t('groupChatView.newChat')}
                    aria-label={t('groupChatView.newChat')}""",
    ),
    (
        """                        title={
                            providerReady
                                ? `${provider.name} is ready`
                                : `${provider.name} may need an API key. Open Settings → Providers.`
                        }""",
        """                        title={t(
                            providerReady ? 'groupChatView.providerReady' : 'groupChatView.providerNeedsKey',
                            { name: provider.name },
                        )}""",
    ),
    (
        """                            {providerReady ? 'Active provider is ready' : 'Active provider may need a key'}""",
        """                            {t(
                                providerReady
                                    ? 'groupChatView.providerReadySr'
                                    : 'groupChatView.providerNeedsKeySr',
                            )}""",
    ),
    (
        """                            title="The table is set"
                            description={
                                chatsLoading
                                    ? 'Looking for your group chats…'
                                    : 'Start a group chat and every member introduces themselves before you speak.'
                            }""",
        """                            title={t('groupChatView.tableTitle')}
                            description={
                                chatsLoading
                                    ? t('groupChatView.lookingForChats')
                                    : t('groupChatView.tableBody')
                            }""",
    ),
    (
        """                                    {creatingChat ? <Spinner size={16} /> : <MessageSquarePlus size={17} />}
                                    Start a group chat""",
        """                                    {creatingChat ? <Spinner size={16} /> : <MessageSquarePlus size={17} />}
                                    {t('groupChatView.startChat')}""",
    ),
    (
        """                            title="This group chat could not be opened"
                            description={chatQuery.error instanceof Error ? chatQuery.error.message : 'Unknown error'}
                            action={
                                <button type="button" className="btn-ghost" onClick={() => void chatQuery.refetch()}>
                                    Try again
                                </button>
                            }""",
        """                            title={t('groupChatView.openFailed')}
                            description={
                                chatQuery.error instanceof Error
                                    ? chatQuery.error.message
                                    : t('groupChatView.unknownError')
                            }
                            action={
                                <button type="button" className="btn-ghost" onClick={() => void chatQuery.refetch()}>
                                    {t('groupChatView.tryAgain')}
                                </button>
                            }""",
    ),
    (
        """                                    title="Nobody has spoken yet"
                                    description="Say something, and the group will answer in turn.\"""",
        """                                    title={t('groupChatView.firstWordTitle')}
                                    description={t('groupChatView.firstWordBody')}""",
    ),
    (
        """                                        title="Continue the last reply"
                                    >
                                        <Play size={15} />
                                        Continue""",
        """                                        title={t('groupChatView.continueHint')}
                                    >
                                        <Play size={15} />
                                        {t('groupChatView.continue')}""",
    ),
    (
        """                            aria-label="Dismiss error\"""",
        """                            aria-label={t('groupChatView.dismissError')}""",
    ),
    (
        """                                <span>Reply as</span>
                                <Select<string>
                                    label="Who replies next\"""",
        """                                {t('groupChatView.replyAs')}
                                <Select<string>
                                    label={t('groupChatView.whoReplies')}""",
    ),
    (
        """                                <span className="hidden text-muted sm:inline">
                                    Manual group: you choose who answers.
                                </span>""",
        """                                <span className="hidden text-muted sm:inline">
                                    {t('groupChatView.manualHint')}
                                </span>""",
    ),
    (
        """                                title="Ask for the next member's reply a few seconds after each one finishes.\"""",
        """                                title={t('groupChatView.autoModeHint')}""",
    ),
    (
        """                                <span>Auto mode</span>""",
        """                                {t('groupChatView.autoMode')}""",
    ),
    (
        """                placeholder={
                    enabledMembers.length === 0 && group.memberDetails.length > 0
                        ? 'All members are muted or missing their cards'
                        : `Message ${group.name}…`
                }""",
        """                placeholder={
                    enabledMembers.length === 0 && group.memberDetails.length > 0
                        ? t('groupChatView.allMuted')
                        : t('groupChatView.messageGroup', { name: group.name })
                }""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

source = source.replace(
    "    const { t } = useI18n();",
    "    const { t, tp } = useI18n();",
    1,
)
if 'const { t, tp } = useI18n();' not in source:
    raise SystemExit('hook anchor not found')
source = source.replace(
    "import { useI18n } from '../i18n/I18nProvider';",
    "import type { PathNames } from '../i18n/core';\n"
    "import type { Messages } from '../i18n/en';\n"
    "import { useI18n } from '../i18n/I18nProvider';",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
