"""GroupEditor: the group's name, members, reply order and card handling."""

PATH = 'apps/web/src/components/GroupEditor.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    groupEditor: {
        updated: 'Group updated.',
        created: 'Group created.',
        deleted: 'Group deleted.',
        deleteFailed: 'Could not delete the group.',
        saveFailed: 'Could not save the group.',
        titleEdit: 'Edit group',
        titleNew: 'New group',
        name: 'Group name',
        namePlaceholderWith: 'Group: {names}',
        namePlaceholderEmpty: 'The Cup',
        nameHint: 'Leave it empty to name the group after its members.',
        members: 'Members ({count})',
        noMembers: 'Add at least one character. Groups usually have two or three.',
        mute: 'Mute {name}',
        muted: 'Muted',
        cardMissing: 'Card missing',
        moveUp: 'Move {name} up',
        moveDown: 'Move {name} down',
        remove: 'Remove {name}',
        orderHint: 'Order matters for list mode. Muted members stay in the group but do not reply.',
        addCharacter: 'Add a character',
        searchPlaceholder: 'Search the library',
        searchLabel: 'Search characters to add',
        libraryEmpty: 'No characters in the library yet.',
        allAdded: 'Every character is already in the group.',
        noTags: 'No tags',
        replyOrder: 'Reply order',
        activationNatural: 'Natural — a mentioned member replies, otherwise turns rotate',
        activationList: 'List — members reply in turn',
        activationManual: 'Manual — you pick who replies when you send',
        activationPooled: 'Pooled — a random member who has not spoken yet',
        allowSelf: 'Allow a member to reply to itself',
        allowSelfHint: 'Off by default: the member who spoke last waits for someone else.',
        cardHandling: 'Card handling',
        modeSwap: 'Swap character cards',
        modeSwapHint: 'Each reply uses the speaking member’s own card.',
        modeJoinExclude: 'Join character cards (exclude muted)',
        modeJoinExcludeHint:
            'Every unmuted member’s description, personality, scenario and examples are merged into one prompt.',
        modeJoinInclude: 'Join character cards (include muted)',
        modeJoinIncludeHint: 'As above, and muted members’ cards are merged too.',
        joinPrefix: 'Join prefix',
        joinPrefixHint:
            'Placed before each member’s field. {char} is the member’s name and {field} the field, such as Description.',
        joinSuffix: 'Join suffix',
        joinSuffixHint: 'Placed after each member’s field.',
        swapExplain: 'CatCup generates one reply per turn. Each reply uses the speaking member’s own card.',
        deleteGroup: 'Delete group',
        saveChanges: 'Save changes',
        createGroup: 'Create group',
        deleteTitle: 'Delete this group?',
        deleteBody:
            'Every chat in the group is removed with it, and they cannot be recovered. The character cards themselves are not touched.',
        deleteConfirmLabel: 'Delete group',
    },
"""

zh_ns = """    groupEditor: {
        updated: '群组已更新。',
        created: '群组已创建。',
        deleted: '群组已删除。',
        deleteFailed: '无法删除群组。',
        saveFailed: '无法保存群组。',
        titleEdit: '编辑群组',
        titleNew: '新建群组',
        name: '群组名称',
        namePlaceholderWith: '群组：{names}',
        namePlaceholderEmpty: '杯中酒馆',
        nameHint: '留空时，用成员的名字作为群组名称。',
        members: '成员（{count}）',
        noMembers: '至少添加一个角色。群组通常有两三个。',
        mute: '静音 {name}',
        muted: '已静音',
        cardMissing: '缺少角色卡',
        moveUp: '把 {name} 上移',
        moveDown: '把 {name} 下移',
        remove: '移除 {name}',
        orderHint: '列表模式下顺序很重要。已静音的成员仍留在群组里，但不参与回复。',
        addCharacter: '添加角色',
        searchPlaceholder: '搜索角色库',
        searchLabel: '搜索要添加的角色',
        libraryEmpty: '角色库里还没有角色。',
        allAdded: '所有角色都已经在群组里了。',
        noTags: '没有标签',
        replyOrder: '回复顺序',
        activationNatural: '自然 —— 被提到的成员回复，否则按顺序轮换',
        activationList: '列表 —— 成员按顺序依次回复',
        activationManual: '手动 —— 发送时由你选择谁回复',
        activationPooled: '混合 —— 从还没发过言的成员里随机选一位',
        allowSelf: '允许成员回复自己',
        allowSelfHint: '默认关闭：最后发言的成员会等别人先说。',
        cardHandling: '角色卡处理',
        modeSwap: '切换角色卡',
        modeSwapHint: '每段回复使用发言成员自己的角色卡。',
        modeJoinExclude: '合并角色卡（不含已静音）',
        modeJoinExcludeHint: '把所有未静音成员的描述、性格、场景和示例合并进同一段提示词。',
        modeJoinInclude: '合并角色卡（含已静音）',
        modeJoinIncludeHint: '同上，已静音成员的卡也会合并进来。',
        joinPrefix: '合并前缀',
        joinPrefixHint: '放在每位成员字段之前。{char} 是成员的名字，{field} 是字段名，例如 Description。',
        joinSuffix: '合并后缀',
        joinSuffixHint: '放在每位成员的字段之后。',
        swapExplain: 'CatCup 每回合生成一段回复。每段回复都使用发言成员自己的角色卡。',
        deleteGroup: '删除群组',
        saveChanges: '保存改动',
        createGroup: '创建群组',
        deleteTitle: '删除这个群组？',
        deleteBody: '群组里的每个聊天都会一起被删除，而且无法恢复。角色卡本身不受影响。',
        deleteConfirmLabel: '删除群组',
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
        """const ACTIVATION_OPTIONS = [
    { value: 0, label: 'Natural — a mentioned member replies, otherwise turns rotate' },
    { value: 1, label: 'List — members reply in turn' },
    { value: 2, label: 'Manual — you pick who replies when you send' },
    { value: 3, label: 'Pooled — a random member who has not spoken yet' },
];

/** SillyTavern's `group_generation_mode`, with its own option labels. */
const GENERATION_MODE_OPTIONS = [
    { value: 0, label: 'Swap character cards', hint: 'Each reply uses the speaking member’s own card.' },
    {
        value: 1,
        label: 'Join character cards (exclude muted)',
        hint: 'Every unmuted member’s description, personality, scenario and examples are merged into one prompt.',
    },
    {
        value: 2,
        label: 'Join character cards (include muted)',
        hint: 'As above, and muted members’ cards are merged too.',
    },
];""",
        """const ACTIVATION_OPTIONS: { value: number; label: PathNames<Messages> }[] = [
    { value: 0, label: 'groupEditor.activationNatural' },
    { value: 1, label: 'groupEditor.activationList' },
    { value: 2, label: 'groupEditor.activationManual' },
    { value: 3, label: 'groupEditor.activationPooled' },
];

/** SillyTavern's `group_generation_mode`, with its own option labels. */
const GENERATION_MODE_OPTIONS: { value: number; label: PathNames<Messages>; hint: PathNames<Messages> }[] = [
    { value: 0, label: 'groupEditor.modeSwap', hint: 'groupEditor.modeSwapHint' },
    { value: 1, label: 'groupEditor.modeJoinExclude', hint: 'groupEditor.modeJoinExcludeHint' },
    { value: 2, label: 'groupEditor.modeJoinInclude', hint: 'groupEditor.modeJoinIncludeHint' },
];""",
    ),
    (
        """        const confirmed = await confirm({
            title: 'Delete this group?',
            description:
                'Every chat in the group is removed with it, and they cannot be recovered. The character cards themselves are not touched.',
            confirmLabel: 'Delete group',
            tone: 'danger',
        });""",
        """        const confirmed = await confirm({
            title: t('groupEditor.deleteTitle'),
            description: t('groupEditor.deleteBody'),
            confirmLabel: t('groupEditor.deleteConfirmLabel'),
            tone: 'danger',
        });""",
    ),
    (
        """                    pushToast('Group updated.', 'success');""",
        """                    pushToast(t('groupEditor.updated'), 'success');""",
    ),
    (
        """                    pushToast('Group created.', 'success');""",
        """                    pushToast(t('groupEditor.created'), 'success');""",
    ),
    (
        """                pushToast('Group deleted.', 'success');""",
        """                pushToast(t('groupEditor.deleted'), 'success');""",
    ),
    (
        """        <Modal open={open} onClose={onClose} title={group ? 'Edit group' : 'New group'} widthClassName="max-w-3xl">""",
        """        <Modal
            open={open}
            onClose={onClose}
            title={t(group ? 'groupEditor.titleEdit' : 'groupEditor.titleNew')}
            widthClassName="max-w-3xl"
        >""",
    ),
    (
        """                        Group name
                    </label>""",
        """                        {t('groupEditor.name')}
                    </label>""",
    ),
    (
        """                        placeholder={members.length > 0 ? `Group: ${members.map((m) => m.name).join(', ')}` : 'The Cup'}
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        Leave it empty to name the group after its members.
                    </p>""",
        """                        placeholder={
                            members.length > 0
                                ? t('groupEditor.namePlaceholderWith', {
                                      names: members.map((item) => item.name).join(', '),
                                  })
                                : t('groupEditor.namePlaceholderEmpty')
                        }
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">{t('groupEditor.nameHint')}</p>""",
    ),
    (
        """                        <span className="label-text">Members ({members.length})</span>""",
        """                        <span className="label-text">
                            {t('groupEditor.members', { count: members.length })}
                        </span>""",
    ),
    (
        """                                <p className="px-3 py-6 text-center text-xs leading-relaxed text-muted">
                                    Add at least one character. Groups usually have two or three.
                                </p>""",
        """                                <p className="px-3 py-6 text-center text-xs leading-relaxed text-muted">
                                    {t('groupEditor.noMembers')}
                                </p>""",
    ),
    (
        """                                                            aria-label={`Mute ${member.name}`}""",
        """                                                            aria-label={t('groupEditor.mute', {
                                                                name: member.name,
                                                            })}""",
    ),
    (
        """                                                        Muted
                                                    </label>""",
        """                                                        {t('groupEditor.muted')}
                                                    </label>""",
    ),
    (
        """                                                    <p className="text-footnote text-danger">Card missing</p>""",
        """                                                    <p className="text-footnote text-danger">
                                                        {t('groupEditor.cardMissing')}
                                                    </p>""",
    ),
    (
        """                                                    aria-label={`Move ${member.name} up`}""",
        """                                                    aria-label={t('groupEditor.moveUp', {
                                                        name: member.name,
                                                    })}""",
    ),
    (
        """                                                    aria-label={`Move ${member.name} down`}""",
        """                                                    aria-label={t('groupEditor.moveDown', {
                                                        name: member.name,
                                                    })}""",
    ),
    (
        """                                                aria-label={`Remove ${member.name}`}""",
        """                                                aria-label={t('groupEditor.remove', {
                                                    name: member.name,
                                                })}""",
    ),
    (
        """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            Order matters for list mode. Muted members stay in the group but do not reply.
                        </p>""",
        """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            {t('groupEditor.orderHint')}
                        </p>""",
    ),
    (
        """                        <span className="label-text">Add a character</span>""",
        """                        <span className="label-text">{t('groupEditor.addCharacter')}</span>""",
    ),
    (
        """                                placeholder="Search the library"
                                className="input-shell py-2 pl-9 text-sm"
                                aria-label="Search characters to add\"""",
        """                                placeholder={t('groupEditor.searchPlaceholder')}
                                className="input-shell py-2 pl-9 text-sm"
                                aria-label={t('groupEditor.searchLabel')}""",
    ),
    (
        """                                    {characters.length === 0
                                        ? 'No characters in the library yet.'
                                        : 'Every character is already in the group.'}""",
        """                                    {t(
                                        characters.length === 0
                                            ? 'groupEditor.libraryEmpty'
                                            : 'groupEditor.allAdded',
                                    )}""",
    ),
    (
        """                                                        {character.tags.slice(0, 3).join(' · ') ||
                                                            character.creator ||
                                                            'No tags'}""",
        """                                                        {character.tags.slice(0, 3).join(' · ') ||
                                                            character.creator ||
                                                            t('groupEditor.noTags')}""",
    ),
    (
        """                            label="Reply order"
                            value={String(activationStrategy)}
                            onChange={(value) => setActivationStrategy(Number(value))}
                            options={ACTIVATION_OPTIONS.map((option) => ({
                                value: String(option.value),
                                label: option.label,
                            }))}""",
        """                            label={t('groupEditor.replyOrder')}
                            value={String(activationStrategy)}
                            onChange={(value) => setActivationStrategy(Number(value))}
                            options={ACTIVATION_OPTIONS.map((option) => ({
                                value: String(option.value),
                                label: t(option.label),
                            }))}""",
    ),
    (
        """                            Allow a member to reply to itself
                        </label>
                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            Off by default: the member who spoke last waits for someone else.
                        </p>""",
        """                            {t('groupEditor.allowSelf')}
                        </label>
                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            {t('groupEditor.allowSelfHint')}
                        </p>""",
    ),
    (
        """                        label="Card handling"
                        value={String(generationMode)}
                        onChange={(value) => setGenerationMode(Number(value))}
                        options={GENERATION_MODE_OPTIONS.map((option) => ({
                            value: String(option.value),
                            label: option.label,
                            description: option.hint,
                        }))}
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {GENERATION_MODE_OPTIONS.find((option) => option.value === generationMode)?.hint}
                    </p>""",
        """                        label={t('groupEditor.cardHandling')}
                        value={String(generationMode)}
                        onChange={(value) => setGenerationMode(Number(value))}
                        options={GENERATION_MODE_OPTIONS.map((option) => ({
                            value: String(option.value),
                            label: t(option.label),
                            description: t(option.hint),
                        }))}
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {(() => {
                            const current = GENERATION_MODE_OPTIONS.find(
                                (option) => option.value === generationMode,
                            );
                            return current ? t(current.hint) : null;
                        })()}
                    </p>""",
    ),
    (
        """                                Join prefix
                            </label>""",
        """                                {t('groupEditor.joinPrefix')}
                            </label>""",
    ),
    (
        """                            <p className="field-hint">
                                Placed before each member’s field. <code>{'{{char}}'}</code> is the member’s name and{' '}
                                <code>{'<FIELDNAME>'}</code> the field, such as Description.
                            </p>""",
        """                            <p className="field-hint">
                                <RichMessage
                                    message={t('groupEditor.joinPrefixHint')}
                                    slots={{
                                        char: <code>{'{{char}}'}</code>,
                                        field: <code>{'<FIELDNAME>'}</code>,
                                    }}
                                />
                            </p>""",
    ),
    (
        """                                Join suffix
                            </label>""",
        """                                {t('groupEditor.joinSuffix')}
                            </label>""",
    ),
    (
        """                            <p className="field-hint">Placed after each member’s field.</p>""",
        """                            <p className="field-hint">{t('groupEditor.joinSuffixHint')}</p>""",
    ),
    (
        """                    <p className="text-footnote leading-relaxed text-muted">
                        CatCup generates one reply per turn. Each reply uses the speaking member’s own card.
                    </p>""",
        """                    <p className="text-footnote leading-relaxed text-muted">
                        {t('groupEditor.swapExplain')}
                    </p>""",
    ),
    (
        """                            {deleteMutation.isPending ? <Spinner size={14} /> : <Trash2 size={14} />}
                            Delete group""",
        """                            {deleteMutation.isPending ? <Spinner size={14} /> : <Trash2 size={14} />}
                            {t('groupEditor.deleteGroup')}""",
    ),
    (
        """                        <button type="button" className="btn-ghost" onClick={onClose}>
                            Cancel
                        </button>""",
        """                        <button type="button" className="btn-ghost" onClick={onClose}>
                            {t('common.cancel')}
                        </button>""",
    ),
    (
        """                            {group ? 'Save changes' : 'Create group'}""",
        """                            {t(group ? 'groupEditor.saveChanges' : 'groupEditor.createGroup')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

source = source.replace(
    "import { useCreateGroup, useDeleteGroup, useUpdateGroup } from '../hooks/data';",
    "import type { PathNames } from '../i18n/core';\n"
    "import type { Messages } from '../i18n/en';\n"
    "import { useI18n } from '../i18n/I18nProvider';\n"
    "import { RichMessage } from '../i18n/parts';\n"
    "import { useCreateGroup, useDeleteGroup, useUpdateGroup } from '../hooks/data';",
    1,
)
source = source.replace(
    "    const pushToast = useAppStore((state) => state.pushToast);",
    "    const pushToast = useAppStore((state) => state.pushToast);\n    const { t } = useI18n();",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
