"""ImSettings: the Telegram bot panel."""

import deck

PATH = 'apps/web/src/components/ImSettings.tsx'

deck.add(
    'imSettings',
    [
        ('saved', 'Bot settings saved.'),
        ('saveFailed', 'Could not save the bot settings.'),
        ('tokenRemoved', 'Bot token removed.'),
        ('tokenRemoveFailed', 'Could not remove the token.'),
        ('heading', 'Talk to a character from Telegram'),
        (
            'intro',
            'The bot polls Telegram directly — no public address, no webhook, nothing exposed to the network. Only the one user id below can reach it; every other message is ignored without a reply. Message text and replies {throughTelegram} when this is on.',
        ),
        ('throughTelegram', 'do travel through Telegram'),
        ('securityPage', 'See the security page.'),
        (
            'ownerNote',
            'The owner id is also where notifications go — a private chat with the bot, which works before you have ever messaged it. Leave it empty and there is nowhere to send them.',
        ),
        ('token', 'Bot token'),
        ('tokenStored', 'A token is stored — type to replace it'),
        ('remove', 'Remove'),
        ('tokenHint', 'From @BotFather in Telegram. Stored on the server, never shown again.'),
        ('ownerId', 'Your Telegram user id'),
        (
            'ownerIdHint',
            'The only account allowed to talk to the bot. Leave it empty to allow nobody — which is not the same as allowing everyone.',
        ),
        ('receive', 'Receive messages'),
        ('receiveHint', 'Starts polling when saved, and again on the next start.'),
        ('notify', 'Tell me when a reply finishes'),
        (
            'notifyHint',
            'Only for a reply you were not watching. Works with receiving off above — a notification needs the token, not the poll loop.',
        ),
        ('polling', 'Polling now.'),
        ('notPolling', 'Not polling.'),
        ('connected', ' Connected to @{username}.'),
    ],
    [
        ('saved', '机器人设置已保存。'),
        ('saveFailed', '无法保存机器人设置。'),
        ('tokenRemoved', '机器人 token 已删除。'),
        ('tokenRemoveFailed', '无法删除 token。'),
        ('heading', '在 Telegram 上和角色聊天'),
        (
            'intro',
            '机器人直接向 Telegram 轮询——不需要公网地址，不用 webhook，也没有任何东西暴露在网络上。只有下面这唯一一个用户 id 能用它，其他消息一律忽略、不作回复。开启后，消息内容和回复{throughTelegram}。',
        ),
        ('throughTelegram', '确实会经过 Telegram'),
        ('securityPage', '详见安全说明页。'),
        (
            'ownerNote',
            '这条用户 id 同时也是通知的去处——与机器人的私聊，即使你从未主动发过消息也能收到。留空就没有地方可发。',
        ),
        ('token', '机器人 token'),
        ('tokenStored', '已存有 token——输入即可替换'),
        ('remove', '移除'),
        ('tokenHint', '在 Telegram 里向 @BotFather 获取。保存在服务器上，之后不会再显示。'),
        ('ownerId', '你的 Telegram 用户 id'),
        (
            'ownerIdHint',
            '唯一允许和机器人对话的账号。留空表示谁都不允许——这和允许所有人并不是一回事。',
        ),
        ('receive', '接收消息'),
        ('receiveHint', '保存后开始轮询，下次启动时也会继续。'),
        ('notify', '回复完成时通知我'),
        (
            'notifyHint',
            '只针对你没有在看的回复。上面关掉接收也能用——通知靠的是 token，不是轮询循环。',
        ),
        ('polling', '正在轮询。'),
        ('notPolling', '未在轮询。'),
        ('connected', ' 已连接到 @{username}。'),
    ],
)

deck.patch(
    PATH,
    [
        (
            """import { useSettings } from '../hooks/data';""",
            """import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { useSettings } from '../hooks/data';""",
        ),
        (
            """import { api } from '../lib/api';""",
            """import { api } from '../lib/api';
import { useErrorToast } from '../lib/toast';""",
        ),
        (
            """            pushToast('Bot settings saved.', 'success');""",
            """            pushToast(t('imSettings.saved'), 'success');""",
        ),
        (
            """            pushToast(error instanceof Error ? error.message : 'Could not save the bot settings.', 'error');""",
            """            pushErrorToast('imSettings.saveFailed', error);""",
        ),
        (
            """            pushToast('Bot token removed.', 'success');""",
            """            pushToast(t('imSettings.tokenRemoved'), 'success');""",
        ),
        (
            """            pushToast(error instanceof Error ? error.message : 'Could not remove the token.', 'error');""",
            """            pushErrorToast('imSettings.tokenRemoveFailed', error);""",
        ),
        (
            """                <MessageCircle className="size-4 text-muted" />
                Talk to a character from Telegram
            </p>
            <p className="text-footnote leading-relaxed text-muted">
                The bot polls Telegram directly — no public address, no webhook, nothing exposed to the network. Only
                the one user id below can reach it; every other message is ignored without a reply. Message text and
                replies <strong className="text-parchment-dim">do travel through Telegram</strong> when this is on. See
                the security page.
            </p>
            <p className="text-footnote leading-relaxed text-muted">
                The owner id is also where notifications go — a private chat with the bot, which works before you have
                ever messaged it. Leave it empty and there is nowhere to send them.
            </p>""",
            """                <MessageCircle className="size-4 text-muted" />
                {t('imSettings.heading')}
            </p>
            <p className="text-footnote leading-relaxed text-muted">
                <RichMessage
                    message={t('imSettings.intro')}
                    slots={{
                        throughTelegram: (
                            <strong className="text-parchment-dim">{t('imSettings.throughTelegram')}</strong>
                        ),
                    }}
                />{' '}
                {t('imSettings.securityPage')}
            </p>
            <p className="text-footnote leading-relaxed text-muted">{t('imSettings.ownerNote')}</p>""",
        ),
        (
            """                    Bot token
                </label>""",
            """                    {t('imSettings.token')}
                </label>""",
        ),
        (
            """                        placeholder={status?.hasToken ? 'A token is stored — type to replace it' : '123456:ABC-DEF…'}""",
            """                        placeholder={
                            status?.hasToken ? t('imSettings.tokenStored') : '123456:ABC-DEF…'
                        }""",
        ),
        (
            """                            Remove
                        </button>""",
            """                            {t('imSettings.remove')}
                        </button>""",
        ),
        (
            """                <p className="field-hint">From @BotFather in Telegram. Stored on the server, never shown again.</p>""",
            """                <p className="field-hint">{t('imSettings.tokenHint')}</p>""",
        ),
        (
            """                    Your Telegram user id
                </label>""",
            """                    {t('imSettings.ownerId')}
                </label>""",
        ),
        (
            """                <p className="field-hint">
                    The only account allowed to talk to the bot. Leave it empty to allow nobody — which is not the same
                    as allowing everyone.
                </p>""",
            """                <p className="field-hint">{t('imSettings.ownerIdHint')}</p>""",
        ),
        (
            """                    Receive messages
                    <span className="mt-0.5 block text-footnote text-muted">
                        Starts polling when saved, and again on the next start.
                    </span>""",
            """                    {t('imSettings.receive')}
                    <span className="mt-0.5 block text-footnote text-muted">{t('imSettings.receiveHint')}</span>""",
        ),
        (
            """                    Tell me when a reply finishes
                    <span className="mt-0.5 block text-footnote text-muted">
                        Only for a reply you were not watching. Works with receiving off above — a notification needs
                        the token, not the poll loop.
                    </span>""",
            """                    {t('imSettings.notify')}
                    <span className="mt-0.5 block text-footnote text-muted">{t('imSettings.notifyHint')}</span>""",
        ),
        (
            """                        {status.running ? 'Polling now.' : 'Not polling.'}
                        {status.bot ? ` Connected to @${status.bot.username}.` : ''}""",
            """                        {t(status.running ? 'imSettings.polling' : 'imSettings.notPolling')}
                        {status.bot ? t('imSettings.connected', { username: status.bot.username }) : ''}""",
        ),
        (
            """                <p className="text-footnote text-muted">{dirty || token.length > 0 ? 'Unsaved changes.' : 'Saved.'}</p>""",
            """                <p className="text-footnote text-muted">{t(dirty || token.length > 0 ? 'shared.unsaved' : 'shared.saved')}</p>""",
        ),
        (
            """                    {busy ? <Spinner size={15} /> : <Save size={15} />}
                    Save""",
            """                    {busy ? <Spinner size={15} /> : <Save size={15} />}
                    {t('common.save')}""",
        ),
        (
            """export function ImSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {""",
            """export function ImSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();""",
        ),
    ],
)
