"""CharacterEditor: the card editor dialog."""

PATH = 'apps/web/src/components/CharacterEditor.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    characterEditor: {
        saved: 'Character saved.',
        saveFailed: 'Could not save the character.',
        deleted: 'Character deleted.',
        deleteFailed: 'Could not delete the character.',
        loreFailed: 'Could not import the lorebook.',
        saveFirst: 'Save the card before doing that.',
        title: 'Edit character',
        portraitHint: 'Draft a portrait prompt from this card and make the result its picture',
        portrait: 'Portrait',
        noImage: 'This card has no image',
        loreLinked: 'Linked to the “{name}” lorebook',
        loreImportHint: 'Import the card’s embedded lorebook',
        loreLinkedShort: 'Lore linked',
        loreImport: 'Import lore',
        name: 'Name',
        creator: 'Creator',
        version: 'Version',
        tags: 'Tags',
        tagsHint: 'Comma separated.',
        model: 'Model',
        modelDefault: 'Default ({model})',
        modelDefaultPlain: 'Default',
        modelDefaultHint: 'Follow the provider default.',
        modelNotServed: '{model} — not on this provider',
        modelHint: 'From {name}. A model this provider does not serve falls back to its default, and the chat header says so.',
        modelNoProvider: 'No active provider yet; the model choice applies once one is set.',
        description: 'Description',
        personality: 'Personality',
        scenario: 'Scenario',
        firstMessage: 'First message',
        alternateGreetings: 'Alternate greetings',
        alternateGreetingsHint:
            'Each one is offered when starting a chat. They are separate entries, so a greeting that spans paragraphs stays one greeting.',
        removeGreeting: 'Remove greeting {number}',
        addGreeting: 'Add greeting',
        exampleMessages: 'Example messages',
        systemPrompt: 'System prompt',
        systemPromptHint: 'Overrides the preset’s main prompt when set.',
        postHistory: 'Post-history instructions',
        creatorNotes: 'Creator notes',
        save: 'Save character',
    },
"""

zh_ns = """    characterEditor: {
        saved: '角色已保存。',
        saveFailed: '无法保存角色。',
        deleted: '角色已删除。',
        deleteFailed: '无法删除角色。',
        loreFailed: '无法导入世界书。',
        saveFirst: '请先保存角色卡再执行这个操作。',
        title: '编辑角色',
        portraitHint: '根据这张卡起草头像提示词，并把结果设为它的头像',
        portrait: '头像',
        noImage: '这张卡没有图片',
        loreLinked: '已关联世界书「{name}」',
        loreImportHint: '导入角色卡内嵌的世界书',
        loreLinkedShort: '世界书已关联',
        loreImport: '导入世界书',
        name: '名字',
        creator: '作者',
        version: '版本',
        tags: '标签',
        tagsHint: '用逗号分隔。',
        model: '模型',
        modelDefault: '默认（{model}）',
        modelDefaultPlain: '默认',
        modelDefaultHint: '跟随服务商的默认模型。',
        modelNotServed: '{model} —— 当前服务商没有这个模型',
        modelHint: '来自 {name}。这个服务商不提供的模型会回退到它的默认模型，聊天标题处会说明。',
        modelNoProvider: '还没有可用的服务商；设置好之后，模型选择才会生效。',
        description: '描述',
        personality: '性格',
        scenario: '场景',
        firstMessage: '开场白',
        alternateGreetings: '备用开场白',
        alternateGreetingsHint:
            '开始聊天时每一段都会被提供。它们是各自独立的条目，所以跨越多段的开场白仍然是一段。',
        removeGreeting: '删除第 {number} 段开场白',
        addGreeting: '添加开场白',
        exampleMessages: '示例对话',
        systemPrompt: '系统提示词',
        systemPromptHint: '设置后会覆盖预设中的主提示词。',
        postHistory: '历史之后的指令',
        creatorNotes: '作者备注',
        save: '保存角色',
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
        """            pushToast(error instanceof Error ? error.message : 'Could not import the lorebook.', 'error');""",
        """            pushErrorToast('characterEditor.loreFailed', error);""",
    ),
    (
        """        <Modal open={characterId !== null} onClose={onClose} title="Edit character" widthClassName="max-w-3xl">""",
        """        <Modal open={characterId !== null} onClose={onClose} title={t('characterEditor.title')} widthClassName="max-w-3xl">""",
    ),
    (
        """                            title="Draft a portrait prompt from this card and make the result its picture"
                        >
                            <ImagePlus size={15} />
                            Portrait""",
        """                            title={t('characterEditor.portraitHint')}
                        >
                            <ImagePlus size={15} />
                            {t('characterEditor.portrait')}""",
    ),
    (
        """                            <span className="btn-ghost cursor-not-allowed opacity-50" title="This card has no image">""",
        """                            <span
                                className="btn-ghost cursor-not-allowed opacity-50"
                                title={t('characterEditor.noImage')}
                            >""",
    ),
    (
        """                                title={
                                    linkedWorld
                                        ? `Linked to the "${linkedWorld}" lorebook`
                                        : "Import the card's embedded lorebook"
                                }
                            >
                                {importBook.isPending ? <Spinner size={15} /> : <BookOpen size={15} />}
                                {linkedWorld ? 'Lore linked' : 'Import lore'}""",
        """                                title={t(
                                    linkedWorld
                                        ? 'characterEditor.loreLinked'
                                        : 'characterEditor.loreImportHint',
                                    { name: linkedWorld ?? '' },
                                )}
                            >
                                {importBook.isPending ? <Spinner size={15} /> : <BookOpen size={15} />}
                                {t(
                                    linkedWorld
                                        ? 'characterEditor.loreLinkedShort'
                                        : 'characterEditor.loreImport',
                                )}""",
    ),
    (
        """                            {deleteCharacterMutation.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                            Delete
                        </button>""",
        """                            {deleteCharacterMutation.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                            {t('common.delete')}
                        </button>""",
    ),
    (
        """                        <Field label="Name" value={draft.name} onChange={(value) => update('name', value)} />
                        <Field label="Creator" value={draft.creator} onChange={(value) => update('creator', value)} />
                        <Field
                            label="Version"
                            value={draft.character_version}
                            onChange={(value) => update('character_version', value)}
                        />""",
        """                        <Field
                            label={t('characterEditor.name')}
                            value={draft.name}
                            onChange={(value) => update('name', value)}
                        />
                        <Field
                            label={t('characterEditor.creator')}
                            value={draft.creator}
                            onChange={(value) => update('creator', value)}
                        />
                        <Field
                            label={t('characterEditor.version')}
                            value={draft.character_version}
                            onChange={(value) => update('character_version', value)}
                        />""",
    ),
    (
        """                    <Field
                        label="Tags"
                        hint="Comma separated."
                        value={draft.tags}
                        onChange={(value) => update('tags', value)}
                    />""",
        """                    <Field
                        label={t('characterEditor.tags')}
                        hint={t('characterEditor.tagsHint')}
                        value={draft.tags}
                        onChange={(value) => update('tags', value)}
                    />""",
    ),
    (
        """                            label="Model"
                            value={draft.model}
                            options={[
                                {
                                    value: '',
                                    label: `Default${activeProvider?.defaultModel ? ` (${activeProvider.defaultModel})` : ''}`,
                                    description: 'Follow the provider default.',
                                },
                                ...providerModels.map((model) => ({ value: model, label: model })),
                                ...(draft.model && !providerModels.includes(draft.model)
                                    ? [{ value: draft.model, label: `${draft.model} — not on this provider` }]
                                    : []),
                            ]}""",
        """                            label={t('characterEditor.model')}
                            value={draft.model}
                            options={[
                                {
                                    value: '',
                                    label: activeProvider?.defaultModel
                                        ? t('characterEditor.modelDefault', {
                                              model: activeProvider.defaultModel,
                                          })
                                        : t('characterEditor.modelDefaultPlain'),
                                    description: t('characterEditor.modelDefaultHint'),
                                },
                                ...providerModels.map((model) => ({ value: model, label: model })),
                                ...(draft.model && !providerModels.includes(draft.model)
                                    ? [
                                          {
                                              value: draft.model,
                                              label: t('characterEditor.modelNotServed', { model: draft.model }),
                                          },
                                      ]
                                    : []),
                            ]}""",
    ),
    (
        """                            {activeProvider
                                ? `From ${activeProvider.name}. A model this provider does not serve falls back to its default, and the chat header says so.`
                                : 'No active provider yet; the model choice applies once one is set.'}""",
        """                            {activeProvider
                                ? t('characterEditor.modelHint', { name: activeProvider.name })
                                : t('characterEditor.modelNoProvider')}""",
    ),
    (
        """                    <Field
                        label="Description"
                        rows={5}
                        value={draft.description}
                        onChange={(value) => update('description', value)}
                    />
                    <Field
                        label="Personality"
                        rows={3}
                        value={draft.personality}
                        onChange={(value) => update('personality', value)}
                    />
                    <Field
                        label="Scenario"
                        rows={3}
                        value={draft.scenario}
                        onChange={(value) => update('scenario', value)}
                    />
                    <Field
                        label="First message"
                        rows={5}
                        value={draft.first_mes}
                        onChange={(value) => update('first_mes', value)}
                    />""",
        """                    <Field
                        label={t('characterEditor.description')}
                        rows={5}
                        value={draft.description}
                        onChange={(value) => update('description', value)}
                    />
                    <Field
                        label={t('characterEditor.personality')}
                        rows={3}
                        value={draft.personality}
                        onChange={(value) => update('personality', value)}
                    />
                    <Field
                        label={t('characterEditor.scenario')}
                        rows={3}
                        value={draft.scenario}
                        onChange={(value) => update('scenario', value)}
                    />
                    <Field
                        label={t('characterEditor.firstMessage')}
                        rows={5}
                        value={draft.first_mes}
                        onChange={(value) => update('first_mes', value)}
                    />""",
    ),
    (
        """                        <span className="label-text">Alternate greetings</span>
                        <p className="mb-1 text-footnote leading-relaxed text-muted">
                            Each one is offered when starting a chat. They are separate entries, so a greeting that
                            spans paragraphs stays one greeting.
                        </p>""",
        """                        <span className="label-text">{t('characterEditor.alternateGreetings')}</span>
                        <p className="mb-1 text-footnote leading-relaxed text-muted">
                            {t('characterEditor.alternateGreetingsHint')}
                        </p>""",
    ),
    (
        """                                        aria-label={`Remove greeting ${index + 1}`}""",
        """                                        aria-label={t('characterEditor.removeGreeting', {
                                            number: index + 1,
                                        })}""",
    ),
    (
        """                            <Plus size={15} />
                            Add greeting""",
        """                            <Plus size={15} />
                            {t('characterEditor.addGreeting')}""",
    ),
    (
        """                    <Field
                        label="Example messages"
                        rows={5}
                        value={draft.mes_example}
                        onChange={(value) => update('mes_example', value)}
                    />
                    <Field
                        label="System prompt"
                        hint="Overrides the preset's main prompt when set."
                        rows={3}
                        value={draft.system_prompt}
                        onChange={(value) => update('system_prompt', value)}
                    />
                    <Field
                        label="Post-history instructions"
                        rows={3}
                        value={draft.post_history_instructions}
                        onChange={(value) => update('post_history_instructions', value)}
                    />
                    <Field
                        label="Creator notes"
                        rows={3}
                        value={draft.creator_notes}
                        onChange={(value) => update('creator_notes', value)}
                    />""",
        """                    <Field
                        label={t('characterEditor.exampleMessages')}
                        rows={5}
                        value={draft.mes_example}
                        onChange={(value) => update('mes_example', value)}
                    />
                    <Field
                        label={t('characterEditor.systemPrompt')}
                        hint={t('characterEditor.systemPromptHint')}
                        rows={3}
                        value={draft.system_prompt}
                        onChange={(value) => update('system_prompt', value)}
                    />
                    <Field
                        label={t('characterEditor.postHistory')}
                        rows={3}
                        value={draft.post_history_instructions}
                        onChange={(value) => update('post_history_instructions', value)}
                    />
                    <Field
                        label={t('characterEditor.creatorNotes')}
                        rows={3}
                        value={draft.creator_notes}
                        onChange={(value) => update('creator_notes', value)}
                    />""",
    ),
    (
        """                            {updateCharacter.isPending ? <Spinner size={15} /> : <Save size={15} />}
                            Save character
                        </button>
                        <button type="button" className="btn-ghost" onClick={onClose}>
                            Cancel
                        </button>""",
        """                            {updateCharacter.isPending ? <Spinner size={15} /> : <Save size={15} />}
                            {t('characterEditor.save')}
                        </button>
                        <button type="button" className="btn-ghost" onClick={onClose}>
                            {t('common.cancel')}
                        </button>""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

toasts = [
    ("pushToast('Character saved.', 'success');", "pushToast(t('characterEditor.saved'), 'success');"),
    (
        "pushToast(error instanceof Error ? error.message : 'Could not save the character.', 'error');",
        "pushErrorToast('characterEditor.saveFailed', error);",
    ),
    ("pushToast('Character deleted.', 'success');", "pushToast(t('characterEditor.deleted'), 'success');"),
    (
        "pushToast(error instanceof Error ? error.message : 'Could not delete the character.', 'error');",
        "pushErrorToast('characterEditor.deleteFailed', error);",
    ),
]
for old, new in toasts:
    if old not in source:
        raise SystemExit('toast not found: ' + old[:70])
    source = source.replace(old, new, 1)

source = source.replace(
    "    const pushToast = useAppStore((state) => state.pushToast);",
    "    const pushToast = useAppStore((state) => state.pushToast);\n"
    "    const { t } = useI18n();\n    const pushErrorToast = useErrorToast();",
    1,
)
if 'const { t } = useI18n();' not in source:
    raise SystemExit('hook anchor not found')
source = source.replace(
    "import { cn } from '../lib/cn';",
    "import { useI18n } from '../i18n/I18nProvider';\nimport { cn } from '../lib/cn';\nimport { useErrorToast } from '../lib/toast';",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
