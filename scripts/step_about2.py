"""About tab: wiring the strings already added to the deck."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

B = 'apps/web/src/components/'

add(
    'about',
    [
        ('opensWithout', 'This desktop app opens without a password, because only you can reach it on this machine. Setting one brings back the sign-in screen.'),
        ('changingSignsOut', 'Changing the password signs out every other browser and device. This one stays signed in.'),
        ('setPassword', 'Set password'),
        ('changePassword', 'Change password'),
        ('mismatch', 'The two passwords do not match.'),
        ('set', 'Password set. The app now asks for it when it starts.'),
        ('changed', 'Password changed. Other browsers and devices are signed out.'),
        ('saveFailed', 'Could not save the password.'),
    ],
    [
        ('opensWithout', '这个桌面版无需密码即可打开，因为在这台机器上只有你能访问它。设置了密码之后，登录界面会回来。'),
        ('changingSignsOut', '修改密码会让其他所有浏览器和设备退出登录。当前这一个会保持登录。'),
        ('setPassword', '设置密码'),
        ('changePassword', '修改密码'),
        ('mismatch', '两次输入的密码不一致。'),
        ('set', '密码已设置。下次启动应用时会要求输入。'),
        ('changed', '密码已修改。其他浏览器和设备已被退出登录。'),
        ('saveFailed', '无法保存密码。'),
    ],
)

patch(
    B + 'AboutTab.tsx',
    [
        (
            '                    A local-first roleplay client that reads and writes the formats the rest of the ecosystem uses. This\n'
            '                    is early-access software: it does what is listed on the left well, and it does not pretend to do the\n'
            '                    rest.\n',
            "                    {t('about.intro')}\n",
        ),
        ('                    Version{\' \'}', "                    {t('about.version')}{' '}"),
        ("(health.data?.version ?? 'unknown')", "(health.data?.version ?? t('about.unknown'))"),
        ('<h4 className="mb-2 text-sm font-medium text-parchment">What works</h4>',
         "<h4 className=\"mb-2 text-sm font-medium text-parchment\">{t('about.works')}</h4>"),
        ('<h4 className="mb-2 text-sm font-medium text-parchment">What does not work yet</h4>',
         "<h4 className=\"mb-2 text-sm font-medium text-parchment\">{t('about.doesNotWork')}</h4>"),
        ("{WORKS.map((item) => (", "{works.map((item) => ("),
        ("{DOES_NOT_WORK.map((item) => (", "{fails.map((item) => ("),
        ('<h4 className="text-sm font-medium text-parchment">Access password</h4>',
         "<h4 className=\"text-sm font-medium text-parchment\">{t('about.passwordHeading')}</h4>"),
        (
            "                {openSession\n"
            "                    ? 'This desktop app opens without a password, because only you can reach it on this machine. Setting one brings back the sign-in screen.'\n"
            "                    : 'Changing the password signs out every other browser and device. This one stays signed in.'}\n",
            "                {openSession ? t('about.opensWithout') : t('about.changingSignsOut')}\n",
        ),
        ('<span className="label-text">Current password</span>', "<span className=\"label-text\">{t('about.current')}</span>"),
        ('<span className="label-text">New password</span>', "<span className=\"label-text\">{t('about.newPassword')}</span>"),
        ('placeholder="At least 8 characters"', "placeholder={t('about.tooShort')}"),
        ('<span className="label-text">Repeat the new password</span>',
         "<span className=\"label-text\">{t('about.repeatPassword')}</span>"),
        ("{openSession ? 'Set password' : 'Change password'}", "{openSession ? t('about.setPassword') : t('about.changePassword')}"),
        ("setMessage({ kind: 'error', text: 'The two passwords do not match.' });",
         "setMessage({ kind: 'error', text: t('about.mismatch') });"),
        (
            "                text: openSession\n"
            "                    ? 'Password set. The app now asks for it when it starts.'\n"
            "                    : 'Password changed. Other browsers and devices are signed out.',\n",
            "                text: openSession ? t('about.set') : t('about.changed'),\n",
        ),
        ("text: caught instanceof Error ? caught.message : 'Could not save the password.',",
         "text: caught instanceof Error ? caught.message : t('about.saveFailed'),"),
    ],
)

patch(
    B + 'AboutTab.tsx',
    [
        ('const WORKS = [', 'const WORKS_UNUSED = ['),
    ],
)
print('patched')
