"""Telegram import."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

B = 'apps/web/src/components/'

add(
    'telegramImport',
    [
        ('fromChat', 'From a Telegram chat'),
        (
            'exportHint',
            'Export the conversation in Telegram Desktop — Settings → Advanced → Export chat history, and choose '
            'JSON — then choose that file. Nothing is sent to Telegram; this reads a file you already have.',
        ),
        (
            'pickSelf',
            'Every other participant becomes the character. This decides which messages are yours, so a wrong '
            'pick reverses the whole conversation.',
        ),
        ('importAs', 'Import as a chat with'),
        ('writtenTo', "The chat is written to this character's chat list."),
        ('chooseCharacter', 'Choose a character'),
        ('import', 'Import'),
        ('chooseAnother', 'Choose another file'),
        ('imported', 'Imported {count} {messages} into “{chat}”.'),
        ('importAnother', 'Import another'),
    ],
    [
        ('fromChat', '来自 Telegram 聊天'),
        (
            'exportHint',
            '在 Telegram Desktop 中导出这段对话——设置 → 高级 → 导出聊天记录，选择 JSON——然后选中那个文件。'
            '不会有任何内容发送给 Telegram；这里只是读取你已有的文件。',
        ),
        (
            'pickSelf',
            '其他所有参与者都会成为角色。这一步决定了哪些消息属于你，选错会让整段对话反过来。',
        ),
        ('importAs', '导入为与以下角色的聊天'),
        ('writtenTo', '这个聊天会写进该角色的聊天列表。'),
        ('chooseCharacter', '选择一个角色'),
        ('import', '导入'),
        ('chooseAnother', '选择其他文件'),
        ('imported', '已将 {count} {messages}导入「{chat}」。'),
        ('importAnother', '再导入一个'),
    ],
)

patch(
    B + 'TelegramImport.tsx',
    [
        ('                    From a Telegram chat\n', "                    {t('telegramImport.fromChat')}\n"),
        (
            "                    Export the conversation in Telegram Desktop — Settings → Advanced → Export chat history, and choose{' '}\n"
            '                    <span className="font-mono">JSON</span> — then choose that file. Nothing is sent to Telegram; this\n'
            '                    reads a file you already have.\n',
            "                    {t('telegramImport.exportHint')}\n",
        ),
        (
            '                                Every other participant becomes the character. This decides which messages are yours, so\n'
            '                                a wrong pick reverses the whole conversation.\n',
            "                                {t('telegramImport.pickSelf')}\n",
        ),
        ('                                label="Import as a chat with"', "                                label={t('telegramImport.importAs')}"),
        ("{ value: '', label: 'Choose a character' },", "{ value: '', label: t('telegramImport.chooseCharacter') },"),
        ("<p className=\"field-hint\">The chat is written to this character's chat list.</p>",
         "<p className=\"field-hint\">{t('telegramImport.writtenTo')}</p>"),
        ('                            Import\n', "                            {t('telegramImport.import')}\n"),
        ('                            Choose another file\n', "                            {t('telegramImport.chooseAnother')}\n"),
        (
            '                        Imported {done.imported} messages into “{done.chatId}”.\n',
            "                        {t('telegramImport.imported', {\n"
            "                            count: done.imported,\n"
            "                            messages: tp('telegramMessages', done.imported),\n"
            "                            chat: done.chatId,\n"
            "                        })}\n",
        ),
        ('                        Import another\n', "                        {t('telegramImport.importAnother')}\n"),
    ],
)
ensure_hook(B + 'TelegramImport.tsx', 'const fileRef = useRef<HTMLInputElement>(null);')
print('done')
