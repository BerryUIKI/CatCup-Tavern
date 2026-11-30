"""MemorySettings: the rolling-summary panel."""

import deck

PATH = 'apps/web/src/components/MemorySettings.tsx'

deck.add(
    'memorySettings',
    [
        ('saved', 'Memory settings saved.'),
        ('saveFailed', 'Could not save memory settings.'),
        (
            'intro',
            'The summary is stored in the chat file on the message it covers, so it travels with the chat. Automatic updates run after a reply when the update interval is reached; you can always summarize or edit the summary from the Memory button in a chat.',
        ),
        ('autoUpdate', 'Update the summary automatically after replies'),
        ('triggersZero', 'Both update triggers are 0, so automatic updates will not run until one is raised.'),
        ('appendOnly', 'Keep every summary, and never rewrite an older one'),
        (
            'appendOnlyHint',
            'Off (the default) is what the other client does: each summary replaces the last, so detail that does not fit the word limit is lost for good. On, each summary covers a settled range and is kept, and the prompt carries the newest plus the opening — a long chat forgets its middle rather than its beginning.',
        ),
        (
            'appendOnlyPromptNote',
            'The stock prompt asks the model to build on the previous summary, which append-only mode does not send. It is swapped for a version that does not; write your own prompt above to override that.',
        ),
        ('summaryPrompt', 'Summary prompt'),
        ('promptHint', 'Sent to the model. {macro} becomes the target length; other macros expand as usual.'),
        ('default', 'Default'),
        ('targetLength', 'Target summary length (words)'),
        ('updateEveryMessages', 'Update every N messages'),
        ('messagesZero', '0 disables the message interval.'),
        ('updateEveryWords', 'Update every N words'),
        ('wordsZero', '0 disables the word trigger. Both triggers may be active.'),
        ('messagesPerRequest', 'Messages per summary request'),
        ('messagesPerRequestZero', '0 sends as much as the context budget allows.'),
        ('template', 'Injection template'),
        ('templateHint', '{macro} is replaced with the stored summary.'),
        ('position', 'Injection position'),
        ('positionNone', 'None (not injected)'),
        ('positionBeforeMain', 'Before the main prompt'),
        ('positionAfterMain', 'After the main prompt'),
        ('positionInChat', 'In chat at depth'),
        ('role', 'Role'),
        ('roleSystem', 'System'),
        ('roleUser', 'User'),
        ('roleAssistant', 'Assistant'),
        ('depth', 'Depth'),
        ('scan', 'Include the summary in World Info scanning'),
        ('save', 'Save memory settings'),
    ],
    [
        ('saved', '记忆设置已保存。'),
        ('saveFailed', '无法保存记忆设置。'),
        (
            'intro',
            '摘要保存在聊天文件里、它所概括的那条消息上，因此会跟着聊天一起走。达到更新间隔后，每次回复之后都会自动更新；你也可以随时从聊天里的「记忆」按钮总结或编辑摘要。',
        ),
        ('autoUpdate', '回复后自动更新摘要'),
        ('triggersZero', '两个更新触发条件都是 0，在把其中一个调高之前，自动更新不会运行。'),
        ('appendOnly', '保留每一份摘要，永不改写旧的'),
        (
            'appendOnlyHint',
            '关闭（默认）是另一个客户端的做法：每份摘要替换上一份，超出字数限制的细节就永久丢失了。开启后，每份摘要覆盖一段已经稳定的区间并保留下来，提示词里会带上最新的和开头的——长聊会忘掉中段，而不是开头。',
        ),
        (
            'appendOnlyPromptNote',
            '默认提示词要求模型在上一份摘要的基础上续写，而追加模式不会发送上一份。这里会换成一个不这样要求的版本；如果你自己在上方写了提示词，则以你的为准。',
        ),
        ('summaryPrompt', '摘要提示词'),
        ('promptHint', '发送给模型。{macro} 会替换为目标字数；其他宏照常展开。'),
        ('default', '恢复默认'),
        ('targetLength', '摘要目标字数'),
        ('updateEveryMessages', '每 N 条消息更新'),
        ('messagesZero', '0 表示关闭按消息数触发。'),
        ('updateEveryWords', '每 N 个字更新'),
        ('wordsZero', '0 表示关闭按字数触发。两个触发条件可以同时生效。'),
        ('messagesPerRequest', '每次摘要请求的消息数'),
        ('messagesPerRequestZero', '0 表示在上下文预算允许的范围内尽量多送。'),
        ('template', '注入模板'),
        ('templateHint', '{macro} 会被替换成已保存的摘要。'),
        ('position', '注入位置'),
        ('positionNone', '不注入'),
        ('positionBeforeMain', '主提示词之前'),
        ('positionAfterMain', '主提示词之后'),
        ('positionInChat', '聊天中指定深度处'),
        ('role', '角色'),
        ('roleSystem', '系统'),
        ('roleUser', '用户'),
        ('roleAssistant', '助手'),
        ('depth', '深度'),
        ('scan', '让摘要参与世界书扫描'),
        ('save', '保存记忆设置'),
    ],
)

deck.patch(
    PATH,
    [
        (
            """import { useSettings, useUpdateSettings } from '../hooks/data';""",
            """import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { useSettings, useUpdateSettings } from '../hooks/data';""",
        ),
        (
            """import { useAppStore } from '../store/app';""",
            """import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';""",
        ),
        (
            """const POSITIONS = [
    { value: -1, label: 'None (not injected)' },
    { value: 2, label: 'Before the main prompt' },
    { value: 0, label: 'After the main prompt' },
    { value: 1, label: 'In chat at depth' },
];

const ROLES = [
    { value: 0, label: 'System' },
    { value: 1, label: 'User' },
    { value: 2, label: 'Assistant' },
];""",
            """const POSITIONS = [
    { value: -1, label: 'memorySettings.positionNone' },
    { value: 2, label: 'memorySettings.positionBeforeMain' },
    { value: 0, label: 'memorySettings.positionAfterMain' },
    { value: 1, label: 'memorySettings.positionInChat' },
] as const;

const ROLES = [
    { value: 0, label: 'memorySettings.roleSystem' },
    { value: 1, label: 'memorySettings.roleUser' },
    { value: 2, label: 'memorySettings.roleAssistant' },
] as const;""",
        ),
        (
            """export function MemorySettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const settings = useSettings().data;""",
            """export function MemorySettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settings = useSettings().data;""",
        ),
        (
            """            pushToast('Memory settings saved.', 'success');""",
            """            pushToast(t('memorySettings.saved'), 'success');""",
        ),
        (
            """            pushToast(error instanceof Error ? error.message : 'Could not save memory settings.', 'error');""",
            """            pushErrorToast('memorySettings.saveFailed', error);""",
        ),
        (
            """            <p className="text-sm leading-relaxed text-muted">
                The summary is stored in the chat file on the message it covers, so it travels with the chat. Automatic
                updates run after a reply when the update interval is reached; you can always summarize or edit the
                summary from the Memory button in a chat.
            </p>""",
            """            <p className="text-sm leading-relaxed text-muted">{t('memorySettings.intro')}</p>""",
        ),
        (
            """                Update the summary automatically after replies""",
            """                {t('memorySettings.autoUpdate')}""",
        ),
        (
            """                <p className="text-footnote text-amber">
                    Both update triggers are 0, so automatic updates will not run until one is raised.
                </p>""",
            """                <p className="text-footnote text-amber">{t('memorySettings.triggersZero')}</p>""",
        ),
        (
            """                        Keep every summary, and never rewrite an older one
                        <span className="mt-0.5 block text-footnote leading-relaxed text-muted">
                            Off (the default) is what the other client does: each summary replaces the last, so detail
                            that does not fit the word limit is lost for good. On, each summary covers a settled range
                            and is kept, and the prompt carries the newest plus the opening — a long chat forgets its
                            middle rather than its beginning.
                        </span>""",
            """                        {t('memorySettings.appendOnly')}
                        <span className="mt-0.5 block text-footnote leading-relaxed text-muted">
                            {t('memorySettings.appendOnlyHint')}
                        </span>""",
        ),
        (
            """                    <p className="mt-2 text-footnote leading-relaxed text-muted">
                        The stock prompt asks the model to build on the previous summary, which append-only mode does
                        not send. It is swapped for a version that does not; write your own prompt above to override
                        that.
                    </p>""",
            """                    <p className="mt-2 text-footnote leading-relaxed text-muted">
                        {t('memorySettings.appendOnlyPromptNote')}
                    </p>""",
        ),
        (
            """                    Summary prompt
                </label>""",
            """                    {t('memorySettings.summaryPrompt')}
                </label>""",
        ),
        (
            """                    <span>
                        Sent to the model. <code>{'{{words}}'}</code> becomes the target length; other macros expand as
                        usual.
                    </span>""",
            """                    <span>
                        <RichMessage
                            message={t('memorySettings.promptHint')}
                            slots={{ macro: <code>{'{{words}}'}</code> }}
                        />
                    </span>""",
        ),
        (
            """                        <RotateCcw size={12} />
                        Default""",
            """                        <RotateCcw size={12} />
                        {t('memorySettings.default')}""",
        ),
        (
            """                        Target summary length (words)""",
            """                        {t('memorySettings.targetLength')}""",
        ),
        (
            """                        Update every N messages""",
            """                        {t('memorySettings.updateEveryMessages')}""",
        ),
        (
            """                    <p className="mt-1 text-footnote text-muted">0 disables the message interval.</p>""",
            """                    <p className="mt-1 text-footnote text-muted">{t('memorySettings.messagesZero')}</p>""",
        ),
        (
            """                        Update every N words""",
            """                        {t('memorySettings.updateEveryWords')}""",
        ),
        (
            """                    <p className="mt-1 text-footnote text-muted">
                        0 disables the word trigger. Both triggers may be active.
                    </p>""",
            """                    <p className="mt-1 text-footnote text-muted">{t('memorySettings.wordsZero')}</p>""",
        ),
        (
            """                        Messages per summary request""",
            """                        {t('memorySettings.messagesPerRequest')}""",
        ),
        (
            """                    <p className="mt-1 text-footnote text-muted">0 sends as much as the context budget allows.</p>""",
            """                    <p className="mt-1 text-footnote text-muted">{t('memorySettings.messagesPerRequestZero')}</p>""",
        ),
        (
            """                        Injection template
                    </label>""",
            """                        {t('memorySettings.template')}
                    </label>""",
        ),
        (
            """                    <p className="mt-1 text-footnote text-muted">
                        <code>{'{{summary}}'}</code> is replaced with the stored summary.
                    </p>""",
            """                    <p className="mt-1 text-footnote text-muted">
                        <RichMessage
                            message={t('memorySettings.templateHint')}
                            slots={{ macro: <code>{'{{summary}}'}</code> }}
                        />
                    </p>""",
        ),
        (
            """                            label="Injection position"
                            value={String(form.position)}
                            onChange={(value) => set('position', Number(value))}
                            options={POSITIONS.map((position) => ({
                                value: String(position.value),
                                label: position.label,
                            }))}""",
            """                            label={t('memorySettings.position')}
                            value={String(form.position)}
                            onChange={(value) => set('position', Number(value))}
                            options={POSITIONS.map((position) => ({
                                value: String(position.value),
                                label: t(position.label),
                            }))}""",
        ),
        (
            """                                    Depth
                                </label>""",
            """                                    {t('memorySettings.depth')}
                                </label>""",
        ),
        (
            """                                label="Role"
                                value={String(form.role)}
                                onChange={(value) => set('role', Number(value))}
                                options={ROLES.map((role) => ({
                                    value: String(role.value),
                                    label: role.label,
                                }))}""",
            """                                label={t('memorySettings.role')}
                                value={String(form.role)}
                                onChange={(value) => set('role', Number(value))}
                                options={ROLES.map((role) => ({
                                    value: String(role.value),
                                    label: t(role.label),
                                }))}""",
        ),
        (
            """                    Include the summary in World Info scanning""",
            """                    {t('memorySettings.scan')}""",
        ),
        (
            """                <p className="text-footnote text-muted">{dirty ? 'Unsaved changes.' : 'Saved.'}</p>""",
            """                <p className="text-footnote text-muted">{t(dirty ? 'shared.unsaved' : 'shared.saved')}</p>""",
        ),
        (
            """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    Save memory settings""",
            """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    {t('memorySettings.save')}""",
        ),
    ],
)
