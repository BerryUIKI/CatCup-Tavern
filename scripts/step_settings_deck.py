"""SettingsDialog: the deck entries, the plurals and the hook."""

PATH = 'apps/web/src/components/SettingsDialog.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    settingsPanels: {
        generationSaved: 'Generation settings saved.',
        generationSaveFailed: 'Could not save generation settings.',
        generationIntro: 'Defaults for every chat. Per-character presets will layer on top of these later.',
        temperature: 'Temperature',
        temperatureHint: 'Higher values are more creative and unpredictable.',
        topP: 'Top P',
        topPHint: 'Limits sampling to the most likely tokens.',
        maxTokens: 'Max tokens',
        maxTokensHint: 'Upper bound for each reply.',
        contextSize: 'Context size',
        contextSizeHint: 'Token budget used when trimming chat history.',
        saveGeneration: 'Save generation settings',
        promptsIntro:
            'An imported OpenAI preset supplies the prompt list, its order, the assembly formats and the sampling parameters. With no preset selected, the built-in defaults are used.',
        activePreset: 'Active preset',
        builtInDefaults: 'Built-in defaults',
        presetOption: '{id} ({prompts}){shared}',
        presetSharedSuffix: ' — Shared',
        activePresetLine: 'Active: {id}',
        noPresetSelected: 'No preset selected. Preset files in data/presets take effect once activated.',
        export: 'Export',
        exportNamed: 'Export {name}',
        worldsIntro:
            'Books stored in {folder}. Enabled books are scanned for every chat; a character’s own book, from its card, is added automatically.',
        importJson: 'Import JSON',
        noBooks: 'No books yet. Import a world info JSON file to get started.',
        editEntries: 'Edit entries',
        editNamed: 'Edit {name}',
        deleteNamed: 'Delete {name}',
        takeIntoProfile: 'Take {name} into this profile',
        makeReusable: 'Make {name} reusable in every profile',
        loadFailed: 'Settings could not be loaded',
        noSettingsReturned: 'The server did not return the settings.',
    },
"""

zh_ns = """    settingsPanels: {
        generationSaved: '生成设置已保存。',
        generationSaveFailed: '无法保存生成设置。',
        generationIntro: '每个聊天的默认值。按角色的预设之后会叠加在这些之上。',
        temperature: '温度',
        temperatureHint: '数值越高，回复越有创意、越难预测。',
        topP: 'Top P',
        topPHint: '把采样限制在最可能的那些 token 上。',
        maxTokens: '最大 token 数',
        maxTokensHint: '每条回复的上限。',
        contextSize: '上下文大小',
        contextSizeHint: '裁剪聊天记录时使用的 token 预算。',
        saveGeneration: '保存生成设置',
        promptsIntro:
            '导入的 OpenAI 预设提供提示词列表、它们的顺序、组装格式和采样参数。没有选中预设时，使用内置默认值。',
        activePreset: '当前预设',
        builtInDefaults: '内置默认值',
        presetOption: '{id}（{prompts}）{shared}',
        presetSharedSuffix: ' —— 共享',
        activePresetLine: '使用中：{id}',
        noPresetSelected: '没有选中预设。data/presets 中的预设文件在启用后才会生效。',
        export: '导出',
        exportNamed: '导出 {name}',
        worldsIntro: '书保存在 {folder} 中。已启用的书会为每个聊天扫描；角色卡自带的书会自动加入。',
        importJson: '导入 JSON',
        noBooks: '还没有书。导入一个世界信息 JSON 文件即可开始。',
        editEntries: '编辑词条',
        editNamed: '编辑 {name}',
        deleteNamed: '删除 {name}',
        takeIntoProfile: '把 {name} 收进本档案',
        makeReusable: '让 {name} 可在所有档案中复用',
        loadFailed: '设置无法加载',
        noSettingsReturned: '服务器没有返回设置。',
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
    "    /** `settingsPanels.presetOption`: how many prompts an imported preset carries. */\n"
    "    presetPrompts: {\n        one: '{count} prompt',\n        other: '{count} prompts',\n    },\n"
    "    /** A world info book's row: how many entries it holds. */\n"
    "    worldEntries: {\n        one: '{count} entry',\n        other: '{count} entries',\n    },"
)
plural_zh = (
    "    presetPrompts: {\n        other: '{count} 条提示词',\n    },\n"
    "    worldEntries: {\n        other: '{count} 条词条',\n    },"
)
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

print('ok')
