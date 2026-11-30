"""WorldInfoEditor: the book's entry list and its four-section entry form."""

PATH = 'apps/web/src/components/WorldInfoEditor.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    worldEditor: {
        saved: 'Entry saved.',
        saveFailed: 'Could not save the entry.',
        createFailed: 'Could not create the entry.',
        duplicated: 'Entry duplicated.',
        duplicateFailed: 'Could not duplicate the entry.',
        deleteFailed: 'Could not delete the entry.',
        reorderFailed: 'Could not reorder the entries.',
        aliasSaveFailed: 'Could not save the aliases.',
        loadFailed: 'Could not load the book.',
        backToBooks: 'Back to the book list',
        books: 'Books',
        generateAliases: 'Generate aliases',
        generateHint: 'Have the model propose extra names for every entry',
        newEntry: 'New entry',
        searchPlaceholder: 'Search entries',
        noEntries: 'This book has no entries yet.',
        noMatch: 'No entry matches the search.',
        selectEntry: 'Select an entry to edit it, or create a new one.',
        constant: 'constant · ',
        positionFallback: 'position {value}',
        order: ' · order {value}',
        moveUp: 'Move {name} up',
        moveDown: 'Move {name} down',
        sectionContent: 'Content',
        sectionMatching: 'Matching',
        sectionPlacement: 'Placement',
        sectionEffects: 'Effects',
        title: 'Title',
        titleHint: 'Shown in the entry list. Falls back to the keywords.',
        keywords: 'Keywords',
        keywordsHint:
            'Comma separated. A /pattern/flags keyword is a regular expression, and commas inside one are part of it.',
        secondaryKeywords: 'Secondary keywords',
        secondaryKeywordsHint: 'Applied with the logic below once a primary keyword matches.',
        content: 'Content',
        alwaysActive: 'Always active',
        disabled: 'Disabled',
        secondaryLogic: 'Secondary key logic',
        scanDepth: 'Scan depth',
        scanDepthHint: 'Empty uses the global setting. A number overrides it for this entry.',
        caseSensitive: 'Case sensitive',
        wholeWords: 'Match whole words',
        groupScoring: 'Use group scoring',
        inclusionGroup: 'Inclusion group',
        inclusionGroupHint: 'Comma separated. Only one entry in a group fires.',
        groupWeight: 'Group weight',
        winGroup: 'Always win the group',
        matchAgainst: 'Match against',
        matchPersona: 'Persona description',
        matchCharacterDescription: 'Character description',
        matchCharacterPersonality: 'Character personality',
        matchCharacterDepthPrompt: 'Character depth prompt',
        matchScenario: 'Scenario',
        matchCreatorNotes: 'Creator notes',
        triggers: 'Generation triggers',
        triggersHint:
            'Empty means every generation type. Values: normal, continue, impersonate, swipe, regenerate, quiet.',
        position: 'Position',
        insertionOrder: 'Insertion order',
        insertionOrderHint: 'Higher values are inserted closer to the prompt.',
        depth: 'Depth',
        depthHint: 'Messages from the end of the chat.',
        role: 'Role',
        roleSystem: 'System',
        roleUser: 'User',
        roleAssistant: 'Assistant',
        outletName: 'Outlet name',
        probability: 'Probability',
        probabilityHint: 'Chance to activate once the keys match.',
        useProbability: 'Use probability',
        sticky: 'Sticky',
        stickyHint: 'Stays active for this many messages.',
        cooldown: 'Cooldown',
        cooldownHint: 'Cannot activate again for this many messages.',
        delay: 'Delay',
        delayHint: 'Cannot activate until the chat is this many messages long.',
        delayRecursion: 'Delay until recursion',
        delayRecursionHint: '0 disables it. A level delays the entry until that recursion pass.',
        excludeRecursion: 'Exclude from recursion',
        preventRecursion: 'Prevent further recursion',
        ignoreBudget: 'Ignore token budget',
        saveEntry: 'Save entry',
        duplicate: 'Duplicate',
        deleteEntry: 'Delete entry',
        useGlobal: 'Use global setting',
        triOn: 'On',
        triOff: 'Off',
        global: 'Global',
        positionBeforeChar: 'Before character',
        positionAfterChar: 'After character',
        positionAnTop: 'Author’s note top',
        positionAnBottom: 'Author’s note bottom',
        positionAtDepth: 'At chat depth',
        positionEmTop: 'Example messages top',
        positionEmBottom: 'Example messages bottom',
        positionOutlet: 'Outlet',
        logicAndAny: 'AND ANY — all keys are optional',
        logicNotAll: 'NOT ALL — activate unless all keys match',
        logicNotAny: 'NOT ANY — activate unless one key matches',
        logicAndAll: 'AND ALL — every key must match',
    },
"""

zh_ns = """    worldEditor: {
        saved: '词条已保存。',
        saveFailed: '无法保存词条。',
        createFailed: '无法创建词条。',
        duplicated: '词条已复制。',
        duplicateFailed: '无法复制词条。',
        deleteFailed: '无法删除词条。',
        reorderFailed: '无法调整词条顺序。',
        aliasSaveFailed: '无法保存别名。',
        loadFailed: '无法加载这本书。',
        backToBooks: '返回书列表',
        books: '书',
        generateAliases: '生成别名',
        generateHint: '让模型为每条词条补充其他叫法',
        newEntry: '新建词条',
        searchPlaceholder: '搜索词条',
        noEntries: '这本书还没有任何词条。',
        noMatch: '没有词条匹配这个搜索。',
        selectEntry: '选择一个词条进行编辑，或者新建一条。',
        constant: '常驻 · ',
        positionFallback: '位置 {value}',
        order: ' · 顺序 {value}',
        moveUp: '把 {name} 上移',
        moveDown: '把 {name} 下移',
        sectionContent: '内容',
        sectionMatching: '匹配',
        sectionPlacement: '放置',
        sectionEffects: '效果',
        title: '标题',
        titleHint: '显示在词条列表里。留空时改用关键词。',
        keywords: '关键词',
        keywordsHint: '用逗号分隔。/pattern/flags 形式的关键词是正则表达式，其中的逗号属于它本身。',
        secondaryKeywords: '次要关键词',
        secondaryKeywordsHint: '主要关键词命中后，再按下面的逻辑判断。',
        content: '内容',
        alwaysActive: '常驻激活',
        disabled: '已停用',
        secondaryLogic: '次要关键词逻辑',
        scanDepth: '扫描深度',
        scanDepthHint: '留空则使用全局设置。填数字则只覆盖这一条。',
        caseSensitive: '区分大小写',
        wholeWords: '匹配整词',
        groupScoring: '使用组内评分',
        inclusionGroup: '包含组',
        inclusionGroupHint: '用逗号分隔。同一组里只会触发一条。',
        groupWeight: '组权重',
        winGroup: '总是赢得该组',
        matchAgainst: '同时匹配',
        matchPersona: '身份描述',
        matchCharacterDescription: '角色描述',
        matchCharacterPersonality: '角色性格',
        matchCharacterDepthPrompt: '角色深度提示词',
        matchScenario: '场景',
        matchCreatorNotes: '作者备注',
        triggers: '生成触发条件',
        triggersHint: '留空表示所有生成类型。可选值：normal、continue、impersonate、swipe、regenerate、quiet。',
        position: '位置',
        insertionOrder: '插入顺序',
        insertionOrderHint: '数值越大，插入的位置越靠近提示词。',
        depth: '深度',
        depthHint: '从聊天末尾往前数几条。',
        role: '角色',
        roleSystem: '系统',
        roleUser: '用户',
        roleAssistant: '助手',
        outletName: '出口名称',
        probability: '概率',
        probabilityHint: '关键词匹配之后，有多大的概率被激活。',
        useProbability: '使用概率',
        sticky: '粘滞',
        stickyHint: '激活后保持这么多条消息。',
        cooldown: '冷却',
        cooldownHint: '这么多条消息之内不能再次激活。',
        delay: '延迟',
        delayHint: '聊天达到这么多条消息之前不会激活。',
        delayRecursion: '延迟到递归',
        delayRecursionHint: '0 表示关闭。填层级则推迟到那一轮递归才激活。',
        excludeRecursion: '排除递归',
        preventRecursion: '阻止进一步递归',
        ignoreBudget: '忽略 token 预算',
        saveEntry: '保存词条',
        duplicate: '复制',
        deleteEntry: '删除词条',
        useGlobal: '使用全局设置',
        triOn: '开',
        triOff: '关',
        global: '全局',
        positionBeforeChar: '角色之前',
        positionAfterChar: '角色之后',
        positionAnTop: '作者注（顶部）',
        positionAnBottom: '作者注（底部）',
        positionAtDepth: '聊天指定深度处',
        positionEmTop: '示例对话之前',
        positionEmBottom: '示例对话之后',
        positionOutlet: '出口',
        logicAndAny: 'AND ANY —— 所有关键词都可选',
        logicNotAll: 'NOT ALL —— 除非全部关键词都匹配才不激活',
        logicNotAny: 'NOT ANY —— 除非有一个关键词匹配才不激活',
        logicAndAll: 'AND ALL —— 每个关键词都必须匹配',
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

plural_en = "    /** A world info book's heading: how many entries it holds. */\n    bookEntries: {\n        one: '{count} entry',\n        other: '{count} entries',\n    },"
plural_zh = "    bookEntries: {\n        other: '{count} 条词条',\n    },"
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

pairs = [
    (
        """const POSITION_LABELS: Record<number, string> = {
    [WORLD_INFO_POSITION.BEFORE_CHAR]: 'Before character',
    [WORLD_INFO_POSITION.AFTER_CHAR]: 'After character',
    [WORLD_INFO_POSITION.AN_TOP]: "Author's note top",
    [WORLD_INFO_POSITION.AN_BOTTOM]: "Author's note bottom",
    [WORLD_INFO_POSITION.AT_DEPTH]: 'At chat depth',
    [WORLD_INFO_POSITION.EM_TOP]: 'Example messages top',
    [WORLD_INFO_POSITION.EM_BOTTOM]: 'Example messages bottom',
    [WORLD_INFO_POSITION.OUTLET]: 'Outlet',
};

const LOGIC_LABELS: Record<number, string> = {
    [WORLD_INFO_LOGIC.AND_ANY]: 'AND ANY — all keys are optional',
    [WORLD_INFO_LOGIC.NOT_ALL]: 'NOT ALL — activate unless all keys match',
    [WORLD_INFO_LOGIC.NOT_ANY]: 'NOT ANY — activate unless one key matches',
    [WORLD_INFO_LOGIC.AND_ALL]: 'AND ALL — every key must match',
};""",
        """const POSITION_LABELS: Record<number, PathNames<Messages>> = {
    [WORLD_INFO_POSITION.BEFORE_CHAR]: 'worldEditor.positionBeforeChar',
    [WORLD_INFO_POSITION.AFTER_CHAR]: 'worldEditor.positionAfterChar',
    [WORLD_INFO_POSITION.AN_TOP]: 'worldEditor.positionAnTop',
    [WORLD_INFO_POSITION.AN_BOTTOM]: 'worldEditor.positionAnBottom',
    [WORLD_INFO_POSITION.AT_DEPTH]: 'worldEditor.positionAtDepth',
    [WORLD_INFO_POSITION.EM_TOP]: 'worldEditor.positionEmTop',
    [WORLD_INFO_POSITION.EM_BOTTOM]: 'worldEditor.positionEmBottom',
    [WORLD_INFO_POSITION.OUTLET]: 'worldEditor.positionOutlet',
};

const LOGIC_LABELS: Record<number, PathNames<Messages>> = {
    [WORLD_INFO_LOGIC.AND_ANY]: 'worldEditor.logicAndAny',
    [WORLD_INFO_LOGIC.NOT_ALL]: 'worldEditor.logicNotAll',
    [WORLD_INFO_LOGIC.NOT_ANY]: 'worldEditor.logicNotAny',
    [WORLD_INFO_LOGIC.AND_ALL]: 'worldEditor.logicAndAll',
};""",
    ),
    (
        """const SECTIONS: { id: Section; label: string }[] = [
    { id: 'content', label: 'Content' },
    { id: 'matching', label: 'Matching' },
    { id: 'placement', label: 'Placement' },
    { id: 'effects', label: 'Effects' },
];""",
        """const SECTIONS: { id: Section; label: PathNames<Messages> }[] = [
    { id: 'content', label: 'worldEditor.sectionContent' },
    { id: 'matching', label: 'worldEditor.sectionMatching' },
    { id: 'placement', label: 'worldEditor.sectionPlacement' },
    { id: 'effects', label: 'worldEditor.sectionEffects' },
];""",
    ),
    (
        """                <p className="text-sm text-danger">Could not load the book.</p>
                <button type="button" className="btn-ghost" onClick={onClose}>
                    <ArrowLeft size={15} />
                    Back to the book list
                </button>""",
        """                <p className="text-sm text-danger">{t('worldEditor.loadFailed')}</p>
                <button type="button" className="btn-ghost" onClick={onClose}>
                    <ArrowLeft size={15} />
                    {t('worldEditor.backToBooks')}
                </button>""",
    ),
    (
        """                    <ArrowLeft size={15} />
                    Books
                </button>""",
        """                    <ArrowLeft size={15} />
                    {t('worldEditor.books')}
                </button>""",
    ),
    (
        """                <span className="text-xs text-muted">
                    {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
                </span>""",
        """                <span className="text-xs text-muted">{tp('bookEntries', entries.length)}</span>""",
    ),
    (
        """                    title="Have the model propose extra names for every entry"
                >
                    <Sparkles size={15} />
                    Generate aliases""",
        """                    title={t('worldEditor.generateHint')}
                >
                    <Sparkles size={15} />
                    {t('worldEditor.generateAliases')}""",
    ),
    (
        """                    {createEntry.isPending ? <Spinner size={15} /> : <Plus size={15} />}
                    New entry""",
        """                    {createEntry.isPending ? <Spinner size={15} /> : <Plus size={15} />}
                    {t('worldEditor.newEntry')}""",
    ),
    (
        """                            placeholder="Search entries\"""",
        """                            placeholder={t('worldEditor.searchPlaceholder')}""",
    ),
    (
        """                            {entries.length === 0 ? 'This book has no entries yet.' : 'No entry matches the search.'}""",
        """                            {t(entries.length === 0 ? 'worldEditor.noEntries' : 'worldEditor.noMatch')}""",
    ),
    (
        """                                                {entry.constant ? 'constant · ' : ''}
                                                {POSITION_LABELS[entry.position] ?? `position ${entry.position}`}
                                                {' · order '}
                                                {entry.order}""",
        """                                                {entry.constant ? t('worldEditor.constant') : ''}
                                                {POSITION_LABELS[entry.position]
                                                    ? t(POSITION_LABELS[entry.position])
                                                    : t('worldEditor.positionFallback', { value: entry.position })}
                                                {t('worldEditor.order', { value: entry.order })}""",
    ),
    (
        """                                                aria-label={`Move ${entryTitle(entry)} up`}""",
        """                                                aria-label={t('worldEditor.moveUp', { name: entryTitle(entry) })}""",
    ),
    (
        """                                                aria-label={`Move ${entryTitle(entry)} down`}""",
        """                                                aria-label={t('worldEditor.moveDown', { name: entryTitle(entry) })}""",
    ),
    (
        """                            Select an entry to edit it, or create a new one.""",
        """                            {t('worldEditor.selectEntry')}""",
    ),
    (
        """                                        {item.label}
                                    </button>""",
        """                                        {t(item.label)}
                                    </button>""",
    ),
    (
        """<Field label="Title" hint="Shown in the entry list. Falls back to the keywords.">""",
        """<Field
                                        label={t('worldEditor.title')}
                                        hint={t('worldEditor.titleHint')}
                                    >""",
    ),
    (
        """                                    <Field
                                        label="Keywords"
                                        hint="Comma separated. A /pattern/flags keyword is a regular expression, and commas inside one are part of it."
                                    >""",
        """                                    <Field
                                        label={t('worldEditor.keywords')}
                                        hint={t('worldEditor.keywordsHint')}
                                    >""",
    ),
    (
        """                                    <Field
                                        label="Secondary keywords"
                                        hint="Applied with the logic below once a primary keyword matches."
                                    >""",
        """                                    <Field
                                        label={t('worldEditor.secondaryKeywords')}
                                        hint={t('worldEditor.secondaryKeywordsHint')}
                                    >""",
    ),
    (
        """                                                            error instanceof Error
                                                                ? error.message
                                                                : 'Could not save the aliases.',""",
        """                                                            error instanceof Error
                                                                ? error.message
                                                                : t('worldEditor.aliasSaveFailed'),""",
    ),
    (
        """                                    <Field label="Content">""",
        """                                    <Field label={t('worldEditor.content')}>""",
    ),
    (
        """                                            Always active
                                        </label>""",
        """                                            {t('worldEditor.alwaysActive')}
                                        </label>""",
    ),
    (
        """                                            Disabled
                                        </label>""",
        """                                            {t('worldEditor.disabled')}
                                        </label>""",
    ),
    (
        """                                    <Field label="Secondary key logic">
                                        <Select<string>
                                            label="Secondary key logic"
                                            hideLabel
                                            value={String(draft.selectiveLogic)}
                                            onChange={(value) => update('selectiveLogic', Number(value))}
                                            options={Object.entries(LOGIC_LABELS).map(([value, label]) => ({
                                                value,
                                                label,
                                            }))}
                                        />""",
        """                                    <Field label={t('worldEditor.secondaryLogic')}>
                                        <Select<string>
                                            label={t('worldEditor.secondaryLogic')}
                                            hideLabel
                                            value={String(draft.selectiveLogic)}
                                            onChange={(value) => update('selectiveLogic', Number(value))}
                                            options={Object.entries(LOGIC_LABELS).map(([value, label]) => ({
                                                value,
                                                label: t(label),
                                            }))}
                                        />""",
    ),
    (
        """                                    <Field
                                        label="Scan depth"
                                        hint="Empty uses the global setting. A number overrides it for this entry."
                                    >""",
        """                                    <Field label={t('worldEditor.scanDepth')} hint={t('worldEditor.scanDepthHint')}>""",
    ),
    (
        """                                        label="Case sensitive\"""",
        """                                        label={t('worldEditor.caseSensitive')}""",
    ),
    (
        """                                        label="Match whole words\"""",
        """                                        label={t('worldEditor.wholeWords')}""",
    ),
    (
        """                                        label="Use group scoring\"""",
        """                                        label={t('worldEditor.groupScoring')}""",
    ),
    (
        """                                    <Field
                                        label="Inclusion group"
                                        hint="Comma separated. Only one entry in a group fires."
                                    >""",
        """                                    <Field
                                        label={t('worldEditor.inclusionGroup')}
                                        hint={t('worldEditor.inclusionGroupHint')}
                                    >""",
    ),
    (
        """                                    <Field label="Group weight">""",
        """                                    <Field label={t('worldEditor.groupWeight')}>""",
    ),
    (
        """                                        Always win the group
                                    </label>""",
        """                                        {t('worldEditor.winGroup')}
                                    </label>""",
    ),
    (
        """                                        <span className="label-text">Match against</span>""",
        """                                        <span className="label-text">{t('worldEditor.matchAgainst')}</span>""",
    ),
    (
        """                                                label="Persona description\"""",
        """                                                label={t('worldEditor.matchPersona')}""",
    ),
    (
        """                                                label="Character description\"""",
        """                                                label={t('worldEditor.matchCharacterDescription')}""",
    ),
    (
        """                                                label="Character personality\"""",
        """                                                label={t('worldEditor.matchCharacterPersonality')}""",
    ),
    (
        """                                                label="Character depth prompt\"""",
        """                                                label={t('worldEditor.matchCharacterDepthPrompt')}""",
    ),
    (
        """                                                label="Scenario\"""",
        """                                                label={t('worldEditor.matchScenario')}""",
    ),
    (
        """                                                label="Creator notes\"""",
        """                                                label={t('worldEditor.matchCreatorNotes')}""",
    ),
    (
        """                                    <Field
                                        label="Generation triggers"
                                        hint="Empty means every generation type. Values: normal, continue, impersonate, swipe, regenerate, quiet."
                                    >""",
        """                                    <Field label={t('worldEditor.triggers')} hint={t('worldEditor.triggersHint')}>""",
    ),
    (
        """                                    <Field label="Position">
                                        <Select<string>
                                            label="Position"
                                            hideLabel
                                            value={String(draft.position)}
                                            onChange={(value) => update('position', Number(value))}
                                            options={Object.entries(POSITION_LABELS).map(([value, label]) => ({
                                                value,
                                                label,
                                            }))}
                                        />""",
        """                                    <Field label={t('worldEditor.position')}>
                                        <Select<string>
                                            label={t('worldEditor.position')}
                                            hideLabel
                                            value={String(draft.position)}
                                            onChange={(value) => update('position', Number(value))}
                                            options={Object.entries(POSITION_LABELS).map(([value, label]) => ({
                                                value,
                                                label: t(label),
                                            }))}
                                        />""",
    ),
    (
        """                                    <Field
                                        label="Insertion order"
                                        hint="Higher values are inserted closer to the prompt."
                                    >""",
        """                                    <Field
                                        label={t('worldEditor.insertionOrder')}
                                        hint={t('worldEditor.insertionOrderHint')}
                                    >""",
    ),
    (
        """                                            <Field label="Depth" hint="Messages from the end of the chat.">""",
        """                                            <Field label={t('worldEditor.depth')} hint={t('worldEditor.depthHint')}>""",
    ),
    (
        """                                            <Field label="Role">
                                                <Select<string>
                                                    label="Role"
                                                    hideLabel
                                                    value={String(draft.role ?? PROMPT_ROLE.SYSTEM)}
                                                    onChange={(value) => update('role', Number(value))}
                                                    options={[
                                                        { value: String(PROMPT_ROLE.SYSTEM), label: 'System' },
                                                        { value: String(PROMPT_ROLE.USER), label: 'User' },
                                                        { value: String(PROMPT_ROLE.ASSISTANT), label: 'Assistant' },
                                                    ]}
                                                />""",
        """                                            <Field label={t('worldEditor.role')}>
                                                <Select<string>
                                                    label={t('worldEditor.role')}
                                                    hideLabel
                                                    value={String(draft.role ?? PROMPT_ROLE.SYSTEM)}
                                                    onChange={(value) => update('role', Number(value))}
                                                    options={[
                                                        {
                                                            value: String(PROMPT_ROLE.SYSTEM),
                                                            label: t('worldEditor.roleSystem'),
                                                        },
                                                        {
                                                            value: String(PROMPT_ROLE.USER),
                                                            label: t('worldEditor.roleUser'),
                                                        },
                                                        {
                                                            value: String(PROMPT_ROLE.ASSISTANT),
                                                            label: t('worldEditor.roleAssistant'),
                                                        },
                                                    ]}
                                                />""",
    ),
    (
        """                                        <Field label="Outlet name">""",
        """                                        <Field label={t('worldEditor.outletName')}>""",
    ),
    (
        """                                    <Field label="Probability" hint="Chance to activate once the keys match.">""",
        """                                    <Field label={t('worldEditor.probability')} hint={t('worldEditor.probabilityHint')}>""",
    ),
    (
        """                                        Use probability
                                    </label>""",
        """                                        {t('worldEditor.useProbability')}
                                    </label>""",
    ),
    (
        """                                    <Field label="Sticky" hint="Stays active for this many messages.">""",
        """                                    <Field label={t('worldEditor.sticky')} hint={t('worldEditor.stickyHint')}>""",
    ),
    (
        """                                    <Field label="Cooldown" hint="Cannot activate again for this many messages.">""",
        """                                    <Field label={t('worldEditor.cooldown')} hint={t('worldEditor.cooldownHint')}>""",
    ),
    (
        """                                    <Field
                                        label="Delay"
                                        hint="Cannot activate until the chat is this many messages long."
                                    >""",
        """                                    <Field label={t('worldEditor.delay')} hint={t('worldEditor.delayHint')}>""",
    ),
    (
        """                                    <Field
                                        label="Delay until recursion"
                                        hint="0 disables it. A level delays the entry until that recursion pass."
                                    >""",
        """                                    <Field
                                        label={t('worldEditor.delayRecursion')}
                                        hint={t('worldEditor.delayRecursionHint')}
                                    >""",
    ),
    (
        """                                        Exclude from recursion
                                    </label>""",
        """                                        {t('worldEditor.excludeRecursion')}
                                    </label>""",
    ),
    (
        """                                        Prevent further recursion
                                    </label>""",
        """                                        {t('worldEditor.preventRecursion')}
                                    </label>""",
    ),
    (
        """                                        Ignore token budget
                                    </label>""",
        """                                        {t('worldEditor.ignoreBudget')}
                                    </label>""",
    ),
    (
        """                                    {updateEntry.isPending ? <Spinner size={15} /> : <Save size={15} />}
                                    Save entry""",
        """                                    {updateEntry.isPending ? <Spinner size={15} /> : <Save size={15} />}
                                    {t('worldEditor.saveEntry')}""",
    ),
    (
        """                                    {duplicateEntry.isPending ? <Spinner size={15} /> : <Copy size={15} />}
                                    Duplicate""",
        """                                    {duplicateEntry.isPending ? <Spinner size={15} /> : <Copy size={15} />}
                                    {t('worldEditor.duplicate')}""",
    ),
    (
        """                                    {deleteEntry.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                                    Delete entry""",
        """                                    {deleteEntry.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                                    {t('worldEditor.deleteEntry')}""",
    ),
    (
        """    onChange: (value: boolean | null) => void;
}) {
    return (
        <Field label={label}>
            <Select<string>
                label={label}
                hideLabel
                value={value === null ? 'inherit' : value ? 'on' : 'off'}
                onChange={(next) => onChange(next === 'inherit' ? null : next === 'on')}
                options={[
                    { value: 'inherit', label: 'Use global setting' },
                    { value: 'on', label: 'On' },
                    { value: 'off', label: 'Off' },
                ]}
            />""",
        """    onChange: (value: boolean | null) => void;
}) {
    const { t } = useI18n();
    return (
        <Field label={label}>
            <Select<string>
                label={label}
                hideLabel
                value={value === null ? 'inherit' : value ? 'on' : 'off'}
                onChange={(next) => onChange(next === 'inherit' ? null : next === 'on')}
                options={[
                    { value: 'inherit', label: t('worldEditor.useGlobal') },
                    { value: 'on', label: t('worldEditor.triOn') },
                    { value: 'off', label: t('worldEditor.triOff') },
                ]}
            />""",
    ),
    (
        """    min: number;
    onChange: (value: number | null) => void;
}) {
    return (
        <input
            type="number"
            min={min}
            className="input-shell text-xs"
            value={value ?? ''}
            placeholder="Global\"""",
        """    min: number;
    onChange: (value: number | null) => void;
}) {
    const { t } = useI18n();
    return (
        <input
            type="number"
            min={min}
            className="input-shell text-xs"
            value={value ?? ''}
            placeholder={t('worldEditor.global')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

# The toasts and the hook.
toasts = [
    ("pushToast('Entry saved.', 'success');", "pushToast(t('worldEditor.saved'), 'success');"),
    (
        "pushToast(error instanceof Error ? error.message : 'Could not save the entry.', 'error');",
        "pushErrorToast('worldEditor.saveFailed', error);",
    ),
    (
        "pushToast(error instanceof Error ? error.message : 'Could not create the entry.', 'error');",
        "pushErrorToast('worldEditor.createFailed', error);",
    ),
    ("pushToast('Entry duplicated.', 'success');", "pushToast(t('worldEditor.duplicated'), 'success');"),
    (
        "pushToast(error instanceof Error ? error.message : 'Could not duplicate the entry.', 'error');",
        "pushErrorToast('worldEditor.duplicateFailed', error);",
    ),
    (
        "pushToast(error instanceof Error ? error.message : 'Could not delete the entry.', 'error');",
        "pushErrorToast('worldEditor.deleteFailed', error);",
    ),
    (
        "pushToast(error instanceof Error ? error.message : 'Could not reorder the entries.', 'error');",
        "pushErrorToast('worldEditor.reorderFailed', error);",
    ),
]
for old, new in toasts:
    if old not in source:
        raise SystemExit('toast not found: ' + old[:70])
    source = source.replace(old, new, 1)

source = source.replace(
    "    const pushToast = useAppStore((state) => state.pushToast);",
    "    const pushToast = useAppStore((state) => state.pushToast);\n"
    "    const { t, tp } = useI18n();\n    const pushErrorToast = useErrorToast();",
    1,
)
source = source.replace(
    "import { cn } from '../lib/cn';",
    "import type { PathNames } from '../i18n/core';\n"
    "import type { Messages } from '../i18n/en';\n"
    "import { useI18n } from '../i18n/I18nProvider';\n"
    "import { cn } from '../lib/cn';\nimport { useErrorToast } from '../lib/toast';",
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
