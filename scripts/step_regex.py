"""RegexSettings: the regex script list and its editor."""

PATH = 'apps/web/src/components/RegexSettings.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    regexSettings: {
        needPlacement: 'Pick at least one place this script should apply.',
        saved: 'Regex script saved.',
        saveFailed: 'Could not save the script.',
        shareFailed: 'Could not change where this rule lives.',
        nowShared: '“{name}” is now shared.',
        nowProfile: '“{name}” belongs to this profile again.',
        deleted: 'Script deleted.',
        deleteFailed: 'Could not delete the script.',
        reorderFailed: 'Could not reorder the scripts.',
        updateFailed: 'Could not update the script.',
        imported: 'Imported {count} {scripts}.',
        importUnreadable: ' {count} could not be read.',
        importFailed: 'Could not import the scripts.',
        deleteTitle: 'Delete the script “{name}”?',
        deleteBody:
            'It stops applying the next time a message is displayed. Messages already rewritten by it keep the stored text.',
        deleteConfirm: 'Delete script',
        untitled: 'Untitled',
        intro:
            'Scripts run top to bottom over the text they target. A script with neither “display only” nor “prompt only” rewrites the stored message, so the prompt and the chat view both see the result.',
        newScript: 'New script',
        editScript: 'Edit script',
        importJson: 'Import JSON',
        export: 'Export',
        noScripts: 'No scripts yet. Import a regex script JSON file or create one here.',
        closeEditor: 'Close editor',
        name: 'Name',
        macros: 'Macros in the pattern',
        macroNone: 'Leave them alone',
        macroRaw: 'Substitute as pattern',
        macroEscaped: 'Substitute and escape',
        findRegex: 'Find regex',
        regexPlaceholder: '/pattern/flags',
        replaceWith: 'Replace with',
        replacePlaceholder: 'Use $1, $<name> or {{match}} for the match',
        trim: 'Trim from the match',
        trimPlaceholder: 'One string per line',
        applyTo: 'Apply to',
        displayOnly: 'Display only (leave the prompt alone)',
        promptOnly: 'Prompt only (leave the stored text alone)',
        runOnEdit: 'Run when a message is edited',
        disabled: 'Disabled',
        newestDepth: 'Newest message depth (min)',
        oldestDepth: 'Oldest message depth (max)',
        noLimit: 'No limit',
        test: 'Test',
        testPlaceholder: 'Type text to run the script over',
        noChange: '(no change)',
        saveScript: 'Save script',
        scopeDisplay: 'display only',
        scopePrompt: 'prompt only',
        scopeStored: 'stored text',
        rowMeta: '{scope} · {places} · {pattern}',
        noPattern: 'no pattern',
        moveUp: 'Move {name} up',
        moveDown: 'Move {name} down',
        enable: 'Enable {name}',
        edit: 'Edit {name}',
        takeIntoProfile: 'Take {name} into this profile',
        makeReusable: 'Make {name} reusable in every profile',
        delete: 'Delete {name}',
        placementUserInput: 'User input',
        placementAiOutput: 'AI output',
        placementSlashCommand: 'Slash commands',
        placementWorldInfo: 'World info',
        placementReasoning: 'Reasoning',
    },
"""

zh_ns = """    regexSettings: {
        needPlacement: '请至少选择一处这条脚本生效的位置。',
        saved: '正则脚本已保存。',
        saveFailed: '无法保存脚本。',
        shareFailed: '无法更改这条规则所在的位置。',
        nowShared: '「{name}」现在是共享的。',
        nowProfile: '「{name}」重新归属本档案。',
        deleted: '脚本已删除。',
        deleteFailed: '无法删除脚本。',
        reorderFailed: '无法调整脚本顺序。',
        updateFailed: '无法更新脚本。',
        imported: '已导入 {count} {scripts}。',
        importUnreadable: ' 有 {count} 个读不出来。',
        importFailed: '无法导入这些脚本。',
        deleteTitle: '删除脚本「{name}」？',
        deleteBody: '下次显示消息时它就不再生效。已经被它改写过的消息会保留存储的文本。',
        deleteConfirm: '删除脚本',
        untitled: '无标题',
        intro:
            '脚本按从上到下的顺序作用于它们针对的文本。既没有勾选「仅显示」也没有勾选「仅提示词」的脚本会改写存储的消息，因此提示词和聊天视图看到的都是改写后的结果。',
        newScript: '新建脚本',
        editScript: '编辑脚本',
        importJson: '导入 JSON',
        export: '导出',
        noScripts: '还没有脚本。导入一个正则脚本 JSON 文件，或者在这里新建一个。',
        closeEditor: '关闭编辑',
        name: '名称',
        macros: '模式中的宏',
        macroNone: '保持原样',
        macroRaw: '作为模式替换',
        macroEscaped: '替换并转义',
        findRegex: '查找正则',
        regexPlaceholder: '/pattern/flags',
        replaceWith: '替换为',
        replacePlaceholder: '用 $1、$<name> 或 {{match}} 表示匹配到的内容',
        trim: '从匹配中裁掉',
        trimPlaceholder: '每行一个字符串',
        applyTo: '作用于',
        displayOnly: '仅显示（不动提示词）',
        promptOnly: '仅提示词（不动存储的文本）',
        runOnEdit: '编辑消息时运行',
        disabled: '已停用',
        newestDepth: '最新消息深度（最小）',
        oldestDepth: '最旧消息深度（最大）',
        noLimit: '不限',
        test: '测试',
        testPlaceholder: '输入文本，试试脚本的效果',
        noChange: '（无变化）',
        saveScript: '保存脚本',
        scopeDisplay: '仅显示',
        scopePrompt: '仅提示词',
        scopeStored: '存储文本',
        rowMeta: '{scope} · {places} · {pattern}',
        noPattern: '没有模式',
        moveUp: '把 {name} 上移',
        moveDown: '把 {name} 下移',
        enable: '启用 {name}',
        edit: '编辑 {name}',
        takeIntoProfile: '把 {name} 收进本档案',
        makeReusable: '让 {name} 可在所有档案中复用',
        delete: '删除 {name}',
        placementUserInput: '用户输入',
        placementAiOutput: 'AI 输出',
        placementSlashCommand: '斜杠命令',
        placementWorldInfo: '世界书',
        placementReasoning: '推理',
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

plural_en = (
    "    /** A regex script's row: how many targets it applies to. */\n"
    "    regexPlaces: {\n        one: '{count} place',\n        other: '{count} places',\n    },\n"
    "    /** An import's report: how many scripts a file carried. */\n"
    "    regexScripts: {\n        one: 'script',\n        other: 'scripts',\n    },\n"
    "    /** The same report: how many of them could not be read. */\n"
    "    regexUnreadable: {\n        one: '{count} could not be read',\n"
    "        other: '{count} could not be read',\n    },"
)
plural_zh = (
    "    regexPlaces: {\n        other: '{count} 处',\n    },\n"
    "    regexScripts: {\n        other: '个脚本',\n    },\n"
    "    regexUnreadable: {\n        other: '{count} 个读不出来',\n    },"
)
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

pairs = [
    (
        """const PLACEMENTS: { value: number; label: string }[] = [
    { value: REGEX_PLACEMENT.USER_INPUT, label: 'User input' },
    { value: REGEX_PLACEMENT.AI_OUTPUT, label: 'AI output' },
    { value: REGEX_PLACEMENT.SLASH_COMMAND, label: 'Slash commands' },
    { value: REGEX_PLACEMENT.WORLD_INFO, label: 'World info' },
    { value: REGEX_PLACEMENT.REASONING, label: 'Reasoning' },
];""",
        """const PLACEMENTS: { value: number; label: PathNames<Messages> }[] = [
    { value: REGEX_PLACEMENT.USER_INPUT, label: 'regexSettings.placementUserInput' },
    { value: REGEX_PLACEMENT.AI_OUTPUT, label: 'regexSettings.placementAiOutput' },
    { value: REGEX_PLACEMENT.SLASH_COMMAND, label: 'regexSettings.placementSlashCommand' },
    { value: REGEX_PLACEMENT.WORLD_INFO, label: 'regexSettings.placementWorldInfo' },
    { value: REGEX_PLACEMENT.REASONING, label: 'regexSettings.placementReasoning' },
];""",
    ),
    (
        """function scopeLabel(script: RegexScript): string {
    if (script.markdownOnly) {
        return 'display only';
    }
    if (script.promptOnly) {
        return 'prompt only';
    }
    return 'stored text';
}""",
        """function scopeKey(script: RegexScript): PathNames<Messages> {
    if (script.markdownOnly) {
        return 'regexSettings.scopeDisplay';
    }
    if (script.promptOnly) {
        return 'regexSettings.scopePrompt';
    }
    return 'regexSettings.scopeStored';
}""",
    ),
    (
        """            pushToast('Pick at least one place this script should apply.', 'error');""",
        """            pushToast(t('regexSettings.needPlacement'), 'error');""",
    ),
    (
        """            pushToast('Regex script saved.', 'success');""",
        """            pushToast(t('regexSettings.saved'), 'success');""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'Could not save the script.', 'error');""",
        """            pushErrorToast('regexSettings.saveFailed', error);""",
    ),
    (
        """            pushToast(
                target === 'shared'
                    ? `"${script.scriptName || 'Untitled'}" is now shared.`
                    : `"${script.scriptName || 'Untitled'}" belongs to this profile again.`,
                'success',
            );""",
        """            pushToast(
                t(target === 'shared' ? 'regexSettings.nowShared' : 'regexSettings.nowProfile', {
                    name: script.scriptName || t('regexSettings.untitled'),
                }),
                'success',
            );""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'Could not change where this rule lives.', 'error');""",
        """            pushErrorToast('regexSettings.shareFailed', error);""",
    ),
    (
        """        const confirmed = await confirm({
            title: `Delete the script "${script.scriptName || 'Untitled'}"?`,
            description:
                'It stops applying the next time a message is displayed. Messages already rewritten by it keep the stored text.',
            confirmLabel: 'Delete script',
            tone: 'danger',
        });""",
        """        const confirmed = await confirm({
            title: t('regexSettings.deleteTitle', { name: script.scriptName || t('regexSettings.untitled') }),
            description: t('regexSettings.deleteBody'),
            confirmLabel: t('regexSettings.deleteConfirm'),
            tone: 'danger',
        });""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'Could not delete the script.', 'error');""",
        """            pushErrorToast('regexSettings.deleteFailed', error);""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'Could not reorder the scripts.', 'error');""",
        """            pushErrorToast('regexSettings.reorderFailed', error);""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'Could not update the script.', 'error');""",
        """            pushErrorToast('regexSettings.updateFailed', error);""",
    ),
    (
        """            pushToast(
                `Imported ${result.scripts.length - scripts.length} script(s).` +
                    (result.errors.length > 0 ? ` ${result.errors.length} could not be read.` : ''),
                result.errors.length > 0 ? 'error' : 'success',
            );""",
        """            const imported = result.scripts.length - scripts.length;
            pushToast(
                t('regexSettings.imported', {
                    count: imported,
                    scripts: tp('regexScripts', imported),
                }) +
                    (result.errors.length > 0
                        ? `. ${tp('regexUnreadable', result.errors.length)}.`
                        : ''),
                result.errors.length > 0 ? 'error' : 'success',
            );""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'Could not import the scripts.', 'error');""",
        """            pushErrorToast('regexSettings.importFailed', error);""",
    ),
    (
        """            <p className="text-sm leading-relaxed text-muted">
                Scripts run top to bottom over the text they target. A script with neither “display only” nor “prompt
                only” rewrites the stored message, so the prompt and the chat view both see the result.
            </p>""",
        """            <p className="text-sm leading-relaxed text-muted">{t('regexSettings.intro')}</p>""",
    ),
    (
        """                    <Plus size={15} />
                    New script""",
        """                    <Plus size={15} />
                    {t('regexSettings.newScript')}""",
    ),
    (
        """                    Import JSON
                    <input""",
        """                    {t('regexSettings.importJson')}
                    <input""",
    ),
    (
        """                    <Download size={15} />
                    Export
                </a>""",
        """                    <Download size={15} />
                    {t('regexSettings.export')}
                </a>""",
    ),
    (
        """                <p className="text-sm text-muted">
                    No scripts yet. Import a regex script JSON file or create one here.
                </p>""",
        """                <p className="text-sm text-muted">{t('regexSettings.noScripts')}</p>""",
    ),
    (
        """                            {editingId ? 'Edit script' : 'New script'}""",
        """                            {t(editingId ? 'regexSettings.editScript' : 'regexSettings.newScript')}""",
    ),
    (
        """                        <button type="button" className="icon-btn size-7" onClick={cancel} aria-label="Close editor">""",
        """                        <button
                            type="button"
                            className="icon-btn size-7"
                            onClick={cancel}
                            aria-label={t('regexSettings.closeEditor')}
                        >""",
    ),
    (
        """                            <span className="label-text">Name</span>""",
        """                            <span className="label-text">{t('regexSettings.name')}</span>""",
    ),
    (
        """                                label="Macros in the pattern"
                                value={String(draft.substituteRegex)}
                                onChange={(value) =>
                                    setDraft((current) => ({
                                        ...current,
                                        substituteRegex: Number(value),
                                    }))
                                }
                                options={[
                                    { value: String(SUBSTITUTE_REGEX.NONE), label: 'Leave them alone' },
                                    { value: String(SUBSTITUTE_REGEX.RAW), label: 'Substitute as pattern' },
                                    { value: String(SUBSTITUTE_REGEX.ESCAPED), label: 'Substitute and escape' },
                                ]}""",
        """                                label={t('regexSettings.macros')}
                                value={String(draft.substituteRegex)}
                                onChange={(value) =>
                                    setDraft((current) => ({
                                        ...current,
                                        substituteRegex: Number(value),
                                    }))
                                }
                                options={[
                                    { value: String(SUBSTITUTE_REGEX.NONE), label: t('regexSettings.macroNone') },
                                    { value: String(SUBSTITUTE_REGEX.RAW), label: t('regexSettings.macroRaw') },
                                    {
                                        value: String(SUBSTITUTE_REGEX.ESCAPED),
                                        label: t('regexSettings.macroEscaped'),
                                    },
                                ]}""",
    ),
    (
        """                        <span className="label-text">Find regex</span>""",
        """                        <span className="label-text">{t('regexSettings.findRegex')}</span>""",
    ),
    (
        """                            placeholder="/pattern/flags\"""",
        """                            placeholder={t('regexSettings.regexPlaceholder')}""",
    ),
    (
        """                        <span className="label-text">Replace with</span>""",
        """                        <span className="label-text">{t('regexSettings.replaceWith')}</span>""",
    ),
    (
        """                            placeholder="Use $1, $<name> or {{match}} for the match\"""",
        """                            placeholder={t('regexSettings.replacePlaceholder')}""",
    ),
    (
        """                        <span className="label-text">Trim from the match</span>""",
        """                        <span className="label-text">{t('regexSettings.trim')}</span>""",
    ),
    (
        """                            placeholder="One string per line\"""",
        """                            placeholder={t('regexSettings.trimPlaceholder')}""",
    ),
    (
        """                        <span className="label-text">Apply to</span>""",
        """                        <span className="label-text">{t('regexSettings.applyTo')}</span>""",
    ),
    (
        """                                    {placement.label}
                                </label>""",
        """                                    {t(placement.label)}
                                </label>""",
    ),
    (
        """                            Display only (leave the prompt alone)
                        </label>""",
        """                            {t('regexSettings.displayOnly')}
                        </label>""",
    ),
    (
        """                            Prompt only (leave the stored text alone)
                        </label>""",
        """                            {t('regexSettings.promptOnly')}
                        </label>""",
    ),
    (
        """                            Run when a message is edited
                        </label>""",
        """                            {t('regexSettings.runOnEdit')}
                        </label>""",
    ),
    (
        """                            Disabled
                        </label>""",
        """                            {t('regexSettings.disabled')}
                        </label>""",
    ),
    (
        """                            <span className="label-text">Newest message depth (min)</span>""",
        """                            <span className="label-text">{t('regexSettings.newestDepth')}</span>""",
    ),
    (
        """                            <span className="label-text">Oldest message depth (max)</span>""",
        """                            <span className="label-text">{t('regexSettings.oldestDepth')}</span>""",
    ),
    (
        """                        <span className="label-text">Test</span>""",
        """                        <span className="label-text">{t('regexSettings.test')}</span>""",
    ),
    (
        """                            placeholder="Type text to run the script over\"""",
        """                            placeholder={t('regexSettings.testPlaceholder')}""",
    ),
    (
        """                                {preview || '(no change)'}""",
        """                                {preview || t('regexSettings.noChange')}""",
    ),
    (
        """                        <p className="mr-auto text-footnote text-muted">{draftDirty ? 'Unsaved changes.' : 'Saved.'}</p>""",
        """                        <p className="mr-auto text-footnote text-muted">
                            {t(draftDirty ? 'shared.unsaved' : 'shared.saved')}
                        </p>""",
    ),
    (
        """                                    aria-label={`Move ${script.scriptName} up`}""",
        """                                    aria-label={t('regexSettings.moveUp', { name: script.scriptName })}""",
    ),
    (
        """                                    aria-label={`Move ${script.scriptName} down`}""",
        """                                    aria-label={t('regexSettings.moveDown', { name: script.scriptName })}""",
    ),
    (
        """                                aria-label={`Enable ${script.scriptName}`}""",
        """                                aria-label={t('regexSettings.enable', { name: script.scriptName })}""",
    ),
    (
        """                                    <span className="truncate">{script.scriptName || '(untitled)'}</span>""",
        """                                    <span className="truncate">
                                        {script.scriptName || t('regexSettings.untitled')}
                                    </span>""",
    ),
    (
        """                                <p className="truncate text-footnote text-muted">
                                    {scopeLabel(script)} · {script.placement.length} place
                                    {script.placement.length === 1 ? '' : 's'} · {script.findRegex || 'no pattern'}
                                </p>""",
        """                                <p className="truncate text-footnote text-muted">
                                    {t('regexSettings.rowMeta', {
                                        scope: t(scopeKey(script)),
                                        places: tp('regexPlaces', script.placement.length),
                                        pattern: script.findRegex || t('regexSettings.noPattern'),
                                    })}
                                </p>""",
    ),
    (
        """                                aria-label={`Edit ${script.scriptName}`}""",
        """                                aria-label={t('regexSettings.edit', { name: script.scriptName })}""",
    ),
    (
        """                                aria-label={
                                    script.scope === 'shared'
                                        ? `Take ${script.scriptName} into this profile`
                                        : `Make ${script.scriptName} reusable in every profile`
                                }
                                title={
                                    script.scope === 'shared' ? 'Take into this profile' : 'Reusable in every profile'
                                }""",
        """                                aria-label={t(
                                    script.scope === 'shared'
                                        ? 'regexSettings.takeIntoProfile'
                                        : 'regexSettings.makeReusable',
                                    { name: script.scriptName },
                                )}
                                title={t(
                                    script.scope === 'shared'
                                        ? 'shared.takeIntoThisProfile'
                                        : 'shared.reusableInEveryProfile',
                                )}""",
    ),
    (
        """                                aria-label={`Delete ${script.scriptName}`}""",
        """                                aria-label={t('regexSettings.delete', { name: script.scriptName })}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if isinstance(new, tuple):
        continue
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

# The two "No limit" placeholders are identical; replace both.
source = source.replace('placeholder="No limit"', "placeholder={t('regexSettings.noLimit')}")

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
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
