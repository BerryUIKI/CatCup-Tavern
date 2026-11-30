"""DirectorPanel: the two-tab director form."""

import deck

PATH = 'apps/web/src/components/DirectorPanel.tsx'

deck.add(
    'director',
    [
        ('title', 'Director'),
        ('runAsScene', 'Run this chat as a scene'),
        (
            'offHint',
            'Off by default. A chat with the director off behaves exactly as it always did — the settings below are kept but not used.',
        ),
        ('reading', 'Reading this chat…'),
        ('tabRules', 'Rules'),
        ('tabCast', 'Who you play'),
        ('tabCastCount', 'Who you play ({count})'),
        ('standingInstructions', 'Standing instructions'),
        ('rulesPlaceholder', 'Keep the pace slow. Never resolve a threat the player has not faced.'),
        (
            'rulesHint',
            'Sent to the model with every reply in this chat, in its own system block. Leave it empty and the cast block below is still sent — that is the part that stops the model writing your character.',
        ),
        ('whoSpeaksNext', 'Who speaks next'),
        ('optionsPerReply', 'Options per reply'),
        ('offerOptions', 'Offer options after each reply'),
        (
            'offerHint',
            'Two to four buttons under the reply. Clicking one sends it as your message; ignoring them leaves the composer fully usable. A reply with no options is a normal outcome, not a failure.',
        ),
        (
            'castHint',
            'The characters you play. They stay in the prompt so the model knows who they are, and the model is told never to write their dialogue or decisions.',
        ),
        ('noCast', 'This chat has no characters to play.'),
        ('ownCard', 'this chat’s own card'),
        (
            'ownCardWhy',
            'A single chat cannot play its own character: the prompt tells the model to be that character, so also forbidding it would contradict itself. Put the cast in a group chat, or keep this card as the narrator and play someone the world book describes.',
        ),
        ('discardTitle', 'Discard the changes to this scene?'),
        ('discardBody', 'The director settings you have edited are not saved.'),
        ('discard', 'Discard changes'),
        ('loadFailed', 'Could not load the director.'),
        ('saveFailed', 'Could not save the director.'),
        ('speakerAuto', 'Group decides'),
        ('speakerAutoHint', 'Today’s activation strategy, unchanged. Played members are skipped.'),
        ('speakerRotate', 'Take turns'),
        ('speakerRotateHint', 'List order, skipping anyone you play.'),
        ('speakerDirector', 'Director picks'),
        ('speakerDirectorHint', 'The model names the next speaker; an unknown name falls back to the group rule.'),
    ],
    [
        ('title', '导演'),
        ('runAsScene', '把这个聊天当作一场戏来运行'),
        (
            'offHint',
            '默认关闭。关闭导演的聊天与以往完全一样——下面的设置仍会保留，但不会使用。',
        ),
        ('reading', '正在读取这个聊天…'),
        ('tabRules', '规则'),
        ('tabCast', '你扮演谁'),
        ('tabCastCount', '你扮演谁（{count}）'),
        ('standingInstructions', '常驻指令'),
        ('rulesPlaceholder', '放慢节奏。不要解决玩家还没有面对的威胁。'),
        (
            'rulesHint',
            '每次回复都会连同这段指令一起发给模型，单独占一个系统块。留空也没关系，下面的角色块仍然会发送——正是它阻止模型替你写你的角色。',
        ),
        ('whoSpeaksNext', '下一个发言的是谁'),
        ('optionsPerReply', '每次回复的选项数'),
        ('offerOptions', '每段回复后给出选项'),
        (
            'offerHint',
            '回复下方会有两到四个按钮。点一个就作为你的消息发出；不去点也不影响使用输入框。回复没有选项是正常情况，不是出错。',
        ),
        (
            'castHint',
            '你扮演的角色。它们会一直留在提示词里，让模型知道他们是谁，同时被告知绝不替他们写台词或做决定。',
        ),
        ('noCast', '这个聊天里没有可以扮演的角色。'),
        ('ownCard', '这个聊天自己的角色卡'),
        (
            'ownCardWhy',
            '单聊不能扮演它自己的角色：提示词已经让模型成为这个角色，再禁止一次就自相矛盾了。把角色放进群聊，或者让这张卡继续做叙述者、你扮演世界书里描述的某个人。',
        ),
        ('discardTitle', '放弃这场戏的改动？'),
        ('discardBody', '你编辑过的导演设置没有保存。'),
        ('discard', '放弃改动'),
        ('loadFailed', '无法加载导演设置。'),
        ('saveFailed', '无法保存导演设置。'),
        ('speakerAuto', '由群组决定'),
        ('speakerAutoHint', '沿用今天的发言策略，不做改变。你扮演的成员会被跳过。'),
        ('speakerRotate', '轮流发言'),
        ('speakerRotateHint', '按列表顺序，跳过你扮演的角色。'),
        ('speakerDirector', '由导演挑选'),
        ('speakerDirectorHint', '由模型指定下一个发言者；名字对不上时回退到群组规则。'),
    ],
)

deck.patch(
    PATH,
    [
        (
            """const SPEAKER_MODES: { value: DirectorSpeakerMode; label: string; hint: string }[] = [
    {
        value: 'auto',
        label: 'Group decides',
        hint: 'Today’s activation strategy, unchanged. Played members are skipped.',
    },
    {
        value: 'rotate',
        label: 'Take turns',
        hint: 'List order, skipping anyone you play.',
    },
    {
        value: 'director',
        label: 'Director picks',
        hint: 'The model names the next speaker; an unknown name falls back to the group rule.',
    },
];""",
            """const SPEAKER_MODES: DirectorSpeakerMode[] = ['auto', 'rotate', 'director'];""",
        ),
        (
            """import { cn } from '../lib/cn';
import { confirm } from '../store/confirm';""",
            """import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import { confirm } from '../store/confirm';""",
        ),
        (
            """type Tab = 'rules' | 'cast';""",
            """type Tab = 'rules' | 'cast';

const SPEAKER_LABELS: Record<DirectorSpeakerMode, PathNames<Messages>> = {
    auto: 'director.speakerAuto',
    rotate: 'director.speakerRotate',
    director: 'director.speakerDirector',
};

const SPEAKER_HINTS: Record<DirectorSpeakerMode, PathNames<Messages>> = {
    auto: 'director.speakerAutoHint',
    rotate: 'director.speakerRotateHint',
    director: 'director.speakerDirectorHint',
};""",
        ),
        (
            """export function DirectorPanel({ open, onClose, load, save, ownCharacterId }: DirectorPanelProps) {
    const [tab, setTab] = useState<Tab>('rules');""",
            """export function DirectorPanel({ open, onClose, load, save, ownCharacterId }: DirectorPanelProps) {
    const { t } = useI18n();
    const [tab, setTab] = useState<Tab>('rules');""",
        ),
        (
            """                    setError(reason instanceof Error ? reason.message : 'Could not load the director.');""",
            """                    setError(reason instanceof Error ? reason.message : t('director.loadFailed'));""",
        ),
        (
            """    }, [open, load]);""",
            """    }, [open, load, t]);""",
        ),
        (
            """            const confirmed = await confirm({
                title: 'Discard the changes to this scene?',
                description: 'The director settings you have edited are not saved.',
                confirmLabel: 'Discard changes',
                tone: 'danger',
            });""",
            """            const confirmed = await confirm({
                title: t('director.discardTitle'),
                description: t('director.discardBody'),
                confirmLabel: t('director.discard'),
                tone: 'danger',
            });""",
        ),
        (
            """            setError(reason instanceof Error ? reason.message : 'Could not save the director.');""",
            """            setError(reason instanceof Error ? reason.message : t('director.saveFailed'));""",
        ),
        (
            """        <Modal open={open} onClose={() => void close()} title="Director" widthClassName="max-w-2xl">""",
            """        <Modal open={open} onClose={() => void close()} title={t('director.title')} widthClassName="max-w-2xl">""",
        ),
        (
            """                    <span>
                        Run this chat as a scene
                        <span className="mt-0.5 block text-footnote leading-relaxed text-muted">
                            Off by default. A chat with the director off behaves exactly as it always did — the settings
                            below are kept but not used.
                        </span>
                    </span>""",
            """                    <span>
                        {t('director.runAsScene')}
                        <span className="mt-0.5 block text-footnote leading-relaxed text-muted">
                            {t('director.offHint')}
                        </span>
                    </span>""",
        ),
        (
            """                        <Loader2 className="size-3.5 animate-spin" />
                        Reading this chat…""",
            """                        <Loader2 className="size-3.5 animate-spin" />
                        {t('director.reading')}""",
        ),
        (
            """                            ['rules', 'Rules'],
                            [
                                'cast',
                                `Who you play${form.playedMembers.length > 0 ? ` (${form.playedMembers.length})` : ''}`,
                            ],""",
            """                            ['rules', t('director.tabRules')],
                            [
                                'cast',
                                form.playedMembers.length > 0
                                    ? t('director.tabCastCount', { count: form.playedMembers.length })
                                    : t('director.tabCast'),
                            ],""",
        ),
        (
            """                                Standing instructions""",
            """                                {t('director.standingInstructions')}""",
        ),
        (
            """                                placeholder="Keep the pace slow. Never resolve a threat the player has not faced.\"""",
            """                                placeholder={t('director.rulesPlaceholder')}""",
        ),
        (
            """                            <p className="field-hint">
                                Sent to the model with every reply in this chat, in its own system block. Leave it empty
                                and the cast block below is still sent — that is the part that stops the model writing
                                your character.
                            </p>""",
            """                            <p className="field-hint">{t('director.rulesHint')}</p>""",
        ),
        (
            """                                label="Who speaks next"
                                value={form.speakerMode}
                                onChange={(value) => set('speakerMode', value)}
                                options={SPEAKER_MODES.map((mode) => ({ value: mode.value, label: mode.label }))}""",
            """                                label={t('director.whoSpeaksNext')}
                                value={form.speakerMode}
                                onChange={(value) => set('speakerMode', value)}
                                options={SPEAKER_MODES.map((mode) => ({ value: mode, label: t(SPEAKER_LABELS[mode]) }))}""",
        ),
        (
            """                                    Options per reply""",
            """                                    {t('director.optionsPerReply')}""",
        ),
        (
            """                            {SPEAKER_MODES.find((mode) => mode.value === form.speakerMode)?.hint}""",
            """                            {t(SPEAKER_HINTS[form.speakerMode])}""",
        ),
        (
            """                            <span>
                                Offer options after each reply
                                <span className="mt-0.5 block text-footnote leading-relaxed text-muted">
                                    Two to four buttons under the reply. Clicking one sends it as your message; ignoring
                                    them leaves the composer fully usable. A reply with no options is a normal outcome,
                                    not a failure.
                                </span>
                            </span>""",
            """                            <span>
                                {t('director.offerOptions')}
                                <span className="mt-0.5 block text-footnote leading-relaxed text-muted">
                                    {t('director.offerHint')}
                                </span>
                            </span>""",
        ),
        (
            """                        <p className="text-footnote leading-relaxed text-muted">
                            The characters you play. They stay in the prompt so the model knows who they are, and the
                            model is told never to write their dialogue or decisions.
                        </p>""",
            """                        <p className="text-footnote leading-relaxed text-muted">{t('director.castHint')}</p>""",
        ),
        (
            """                            <p className="rounded-lg border border-line-soft bg-surface/50 px-3 py-4 text-center text-xs text-muted">
                                This chat has no characters to play.
                            </p>""",
            """                            <p className="rounded-lg border border-line-soft bg-surface/50 px-3 py-4 text-center text-xs text-muted">
                                {t('director.noCast')}
                            </p>""",
        ),
        (
            """                                                    <span className="ml-auto shrink-0 text-caption text-muted">
                                                        this chat’s own card
                                                    </span>""",
            """                                                    <span className="ml-auto shrink-0 text-caption text-muted">
                                                        {t('director.ownCard')}
                                                    </span>""",
        ),
        (
            """                            <p className="text-footnote leading-relaxed text-amber/90">
                                A single chat cannot play its own character: the prompt tells the model to be that
                                character, so also forbidding it would contradict itself. Put the cast in a group chat,
                                or keep this card as the narrator and play someone the world book describes.
                            </p>""",
            """                            <p className="text-footnote leading-relaxed text-amber/90">{t('director.ownCardWhy')}</p>""",
        ),
        (
            """                        {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                        Save
                    </button>
                    <button type="button" className="btn-ghost" onClick={close}>
                        Cancel
                    </button>""",
            """                        {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                        {t('common.save')}
                    </button>
                    <button type="button" className="btn-ghost" onClick={close}>
                        {t('common.cancel')}
                    </button>""",
        ),
    ],
)
