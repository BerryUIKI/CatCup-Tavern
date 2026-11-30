"""The literals held in ternaries and fallbacks, which the scanner cannot see.

Each one is a user-facing string that only appears in one branch of an
expression, so `check-i18n.mjs` never matched it: its rules read JSX text nodes
and literal attributes, not `cond ? 'A' : 'B'`.
"""

EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

new_en = {
    'app': """        sampleAdded: 'Added the sample character.',
        sampleAlready: 'The sample character is already in your library.',
        bulkFavorited: 'Added to favorites.',
        bulkUnfavorited: 'Removed from favorites.',
        bulkTagged: 'Added the tag “{tag}”.',
        bulkUntagged: 'Removed the tag “{tag}”.',
        switchGreeting: 'Switch greeting',
        startNewChat: 'Start a new chat',
        switchGreetingBody: 'Replace the opening message. The rest of the conversation is kept.',
        chooseGreeting: 'Choose the greeting this chat opens with. Alternate greetings come from the character card.',
        firstMessage: 'First message',
        alternateGreeting: 'Alternate greeting {index}',
""",
    'chatActions': """        deleteChatTitle: 'Delete this chat?',
        deleteMessageTitle: 'Delete this message?',
        deleteChatBody: 'The chat file is removed from disk. The character and every other chat are kept.',
        deleteMessageBody:
            'The message is removed from the chat file. Messages after it move up one place, and swipes and branches that pointed at it are unchanged.',
        deleteChat: 'Delete chat',
        deleteMessage: 'Delete message',
""",
    'library': """        enterSelection: 'Select characters',
        exitSelection: 'Exit selection mode',
""",
    'skinEditor': """        clearToken: 'Clear, and inherit the built-in value',
        inheritedToken: 'Inheriting the built-in value',
        clearNamed: 'Clear {name}',
        defaultName: 'My skin',
""",
    'aliases': """        noRoom: 'No room for another alias',
        addHint: 'Add a name or title this entry answers to',
""",
    'messageActions': """        writing: 'writing…',
        justNow: 'just now',
""",
    'memory': """        removed: 'Summary removed.',
""",
    'shared': """        hideDetails: 'Hide details',
        showDetails: 'Show details',
""",
}

new_zh = {
    'app': """        sampleAdded: '已添加示例角色。',
        sampleAlready: '示例角色已经在你的角色库里了。',
        bulkFavorited: '已加入收藏。',
        bulkUnfavorited: '已移出收藏。',
        bulkTagged: '已添加标签「{tag}」。',
        bulkUntagged: '已移除标签「{tag}」。',
        switchGreeting: '更换开场白',
        startNewChat: '开始新聊天',
        switchGreetingBody: '替换开场消息。对话的其余部分会保留。',
        chooseGreeting: '选择这段聊天以哪段开场白开始。备用开场白来自角色卡。',
        firstMessage: '开场白',
        alternateGreeting: '备用开场白 {index}',
""",
    'chatActions': """        deleteChatTitle: '删除这段聊天？',
        deleteMessageTitle: '删除这条消息？',
        deleteChatBody: '聊天文件会从磁盘上删除。角色和这个角色的其他聊天都会保留。',
        deleteMessageBody:
            '这条消息会从聊天文件中删除。它之后的消息会上移一位，指向它的候选和分支不受影响。',
        deleteChat: '删除聊天',
        deleteMessage: '删除消息',
""",
    'library': """        enterSelection: '选择角色',
        exitSelection: '退出多选',
""",
    'skinEditor': """        clearToken: '清除，并继承内置值',
        inheritedToken: '正在继承内置值',
        clearNamed: '清除 {name}',
        defaultName: '我的皮肤',
""",
    'aliases': """        noRoom: '没有位置再加一个别名了',
        addHint: '添加一个这条词条会响应的名字或头衔',
""",
    'messageActions': """        writing: '正在输入…',
        justNow: '刚刚',
""",
    'memory': """        removed: '摘要已删除。',
""",
    'shared': """        hideDetails: '收起详情',
        showDetails: '展开详情',
""",
}


def add_to_namespace(path, namespace, block):
    source = open(path, encoding='utf-8').read()
    marker = f'\n    {namespace}: {{'
    start = source.index(marker)
    close = source.index('\n    },', start)
    source = source[:close] + '\n' + block.rstrip('\n') + source[close:]
    open(path, 'w', encoding='utf-8', newline='\n').write(source)


for namespace, block in new_en.items():
    add_to_namespace(EN, namespace, block)
for namespace, block in new_zh.items():
    add_to_namespace(ZH, namespace, block)
print('ok')
