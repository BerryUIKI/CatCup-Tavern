"""Composer."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

B = 'apps/web/src/components/'

add(
    'composer',
    [
        ('message', 'Message'),
        ('writingAsYou', 'Writing as you…'),
        ('impersonate', 'Write the next message as me'),
        ('stop', 'Stop'),
        ('send', 'Send'),
        ('enterToSend', 'Enter to send · Shift+Enter for a new line'),
        ('disclaimer', 'Model output can be inaccurate. Characters are fictional.'),
    ],
    [
        ('message', '消息'),
        ('writingAsYou', '正在以你的身份书写…'),
        ('impersonate', '以我的身份写下一句'),
        ('stop', '停止'),
        ('send', '发送'),
        ('enterToSend', 'Enter 发送 · Shift+Enter 换行'),
        ('disclaimer', '模型输出可能不准确。角色均为虚构。'),
    ],
)

patch(
    B + 'Composer.tsx',
    [
        ('                        aria-label="Message"', "                        aria-label={t('composer.message')}"),
        ("title={impersonating ? 'Writing as you…' : 'Write the next message as me'}",
         "title={impersonating ? t('composer.writingAsYou') : t('composer.impersonate')}"),
        ('                            aria-label="Write the next message as me"',
         "                            aria-label={t('composer.impersonate')}"),
        ('                            Stop\n', "                            {t('composer.stop')}\n"),
        ('                            Send\n', "                            {t('composer.send')}\n"),
        ('                    <span>Enter to send · Shift+Enter for a new line</span>',
         "                    <span>{t('composer.enterToSend')}</span>"),
        ('                    <span className="hidden sm:inline">Model output can be inaccurate. Characters are fictional.</span>',
         "                    <span className=\"hidden sm:inline\">{t('composer.disclaimer')}</span>"),
    ],
)
ensure_hook(B + 'Composer.tsx', '    const textareaRef = useRef<HTMLTextAreaElement>(null);')
print('done')
