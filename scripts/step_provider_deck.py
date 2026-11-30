"""ProviderSettings: the deck entries, the plurals and the hook."""

PATH = 'apps/web/src/components/ProviderSettings.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    providerSettings: {
        saved: 'Provider saved.',
        saveFailed: 'Could not save the provider.',
        deleted: 'Provider deleted.',
        deleteFailed: 'Could not delete the provider.',
        addProvider: 'Add provider',
        addProviderHint: 'Start from nothing, or from a service that fills in its endpoint.',
        startFromScratch: 'Start from scratch',
        customProvider: 'Custom provider',
        customProviderHint:
            'Choose its protocol, enter the request URL and API key yourself. A private gateway, a self-hosted server, or a reseller.',
        orStartFromService: 'Or start from a service',
        noneEnabled: 'No provider is enabled. Chats will not generate until one is enabled and saved.',
        noProviders: 'No providers yet.',
        noKeySaved: 'No API key saved',
        keyStoredBadge: 'API key stored',
        off: 'Off',
        finishNewFirst: 'Finish or cancel the new provider first',
        provider: 'Provider',
        newProviderOption: 'New provider…',
        add: 'Add',
        noProviderSelected: 'No provider selected.',
        newProvider: 'New provider',
        disabledSuffix: ' · Disabled',
        activeSuffix: ' · Active',
        activeProvider: 'Active provider',
        enableToUse: 'Enable this provider to use it.',
        saveToActivate: 'Save changes to activate.',
        useProvider: 'Use provider',
        sectionConnection: 'Connection',
        sectionConnectionHint: 'Where CatCup sends chat requests and which model it asks for.',
        name: 'Name',
        protocol: 'Request protocol',
        baseUrl: 'Base URL',
        defaultUrl: 'Default: {url}',
        customUrlRequired: 'Required for a custom endpoint.',
        useDefault: 'Use default',
        models: 'Models',
        fetchModels: 'Fetch models',
        fetchModelsHint: 'Ask the provider for its model list; this also tests the connection',
        noModels: 'No models yet. Fetch them from the endpoint, or add one below.',
        defaultModel: 'Default',
        setDefault: 'Set default',
        defaultModelHint: 'The default model for chats with no character choice',
        makeDefaultModel: 'Make this the default model',
        removeModel: 'Remove {model}',
        modelPlaceholder: 'Add a model id, e.g. gpt-5',
        modelEmptyHint: 'No suggestion matches. Press Enter or Add to use this id as typed.',
        modelsHint:
            'A character may ask for any listed model; one it asks for that is not listed falls back to the default.',
        sectionAuthentication: 'Authentication',
        sectionAuthenticationHint:
            'The key is write-only: the browser only learns whether one is stored.',
        apiKey: 'API key',
        removalPending: 'Removal pending',
        newKey: 'New key',
        keyStored: 'Key stored',
        keyReplacePlaceholder: 'Saved — enter a new key to replace it',
        keyPlaceholder: 'API key (if required)',
        hideKey: 'Hide API key',
        showKey: 'Show API key',
        clearSavedKey: 'Clear saved key',
        willRemoveKey: 'The saved key will be removed when you save.',
        undo: 'Undo',
        secretsHint: 'Stored in {file} on the server. The browser only receives a “has key” flag.',
        ollamaNoKey: 'Ollama usually needs no key; leave this blank.',
        advanced: 'Advanced',
        noHeaders: 'No custom headers.',
        headerName: 'Header name',
        headerValue: 'Header value',
        removeHeader: 'Remove header',
        addHeader: 'Add header',
        headersHint: 'Sent with every request. Some providers need headers such as {header}.',
        sectionState: 'Provider state',
        sectionStateHint: 'Disabled providers are skipped when CatCup picks a model.',
        enabled: 'Enabled',
        enabledActiveHint:
            'The active provider stays enabled. Choose another provider first if you want to disable it.',
        enabledHint: 'Enabled providers can be selected for chats and fallback.',
        sectionActions: 'Provider actions',
        sectionActionsHint: 'Duplicate this configuration, or remove it and its saved key.',
        duplicate: 'Duplicate provider',
        delete: 'Delete provider',
        deleteHint: 'Delete this provider and its saved key',
        keepOne: 'Keep at least one provider',
        keepProvider: 'Keep provider',
        connectionOk: 'Connection OK',
        connectionFailed: 'Connection failed',
        dismissResult: 'Dismiss connection result',
        notSavedYet: 'Not saved yet',
        unsavedChanges: 'Unsaved changes',
        discard: 'Discard',
        savedBadge: 'Saved',
        testConnection: 'Test connection',
        createProvider: 'Create provider',
        saveChanges: 'Save changes',
        leaveTitle: 'Save changes first?',
        leaveBody:
            'Your provider changes have not been saved. Save them before continuing, or discard the edits.',
        saveAndContinue: 'Save and continue',
        discardChanges: 'Discard changes',
        keepEditing: 'Keep editing',
        deleteTitle: 'Delete {name}?',
        deleteBody:
            'Its configuration and saved API key are removed. Chats that use it will fail until another provider is active.',
        thisProvider: 'this provider',
        useDisabledDirty: 'Save your changes before switching the active provider.',
        useDisabledOff: 'Enable this provider before using it.',
        useDisabledReady: 'Make this the provider new messages use.',
        templateLabel: {
            openai: 'OpenAI',
            anthropic: 'Anthropic',
            openrouter: 'OpenRouter',
            ollama: 'Ollama',
            gemini: 'Google Gemini',
        },
        templateHint: {
            openai: 'OpenAI, Azure OpenAI and compatible gateways.',
            anthropic: 'Anthropic’s Messages API.',
            openrouter: 'One key for many hosted models.',
            ollama: 'A local Ollama server; usually no key.',
            gemini: 'Google’s Gemini API, through its own generateContent protocol.',
        },
        protocolLabel: {
            openai: 'OpenAI Chat Completions',
            'openai-responses': 'OpenAI Responses',
            anthropic: 'Anthropic Messages',
            gemini: 'Gemini native',
            ollama: 'Ollama native',
        },
        protocolHint: {
            openai: 'POST /chat/completions, streamed as SSE. OpenAI, OpenRouter, DeepSeek, LM Studio, vLLM and most gateways speak it.',
            'openai-responses':
                'POST /responses, streamed as SSE. OpenAI’s newer API: server-side state, reasoning summaries and hosted tools. Not every OpenAI-compatible gateway implements it.',
            anthropic: 'POST /messages with x-api-key and anthropic-version, streamed as SSE. Anthropic’s own API.',
            gemini: 'POST /models/{model}:streamGenerateContent, streamed as SSE. Google’s own API, with the key as a query parameter.',
            ollama: 'POST /api/chat, streamed as NDJSON. A local Ollama server; usually no key.',
        },
    },
"""

zh_ns = """    providerSettings: {
        saved: '服务商已保存。',
        saveFailed: '无法保存服务商。',
        deleted: '服务商已删除。',
        deleteFailed: '无法删除服务商。',
        addProvider: '添加服务商',
        addProviderHint: '从空白开始，或者选一个自动填好接口地址的服务。',
        startFromScratch: '从空白开始',
        customProvider: '自定义服务商',
        customProviderHint: '自己选择请求协议，填写请求地址和 API 密钥。私有网关、自建服务或中转商都可以。',
        orStartFromService: '或者从现成的服务开始',
        noneEnabled: '没有启用任何服务商。启用并保存一个之前，聊天不会生成回复。',
        noProviders: '还没有服务商。',
        noKeySaved: '未保存 API 密钥',
        keyStoredBadge: '已保存 API 密钥',
        off: '已关闭',
        finishNewFirst: '请先完成或取消当前正在新建的服务商',
        provider: '服务商',
        newProviderOption: '新服务商…',
        add: '添加',
        noProviderSelected: '没有选中服务商。',
        newProvider: '新服务商',
        disabledSuffix: ' · 已关闭',
        activeSuffix: ' · 使用中',
        activeProvider: '当前服务商',
        enableToUse: '启用这个服务商后才能使用。',
        saveToActivate: '保存改动后即可启用。',
        useProvider: '使用此服务商',
        sectionConnection: '连接',
        sectionConnectionHint: 'CatCup 把聊天请求发到哪里，以及请求哪个模型。',
        name: '名称',
        protocol: '请求协议',
        baseUrl: '基础 URL',
        defaultUrl: '默认：{url}',
        customUrlRequired: '自定义接口必须填写。',
        useDefault: '使用默认值',
        models: '模型',
        fetchModels: '获取模型列表',
        fetchModelsHint: '向服务商索要模型列表；同时也会测试连接',
        noModels: '还没有模型。从接口获取，或者在下面添加一个。',
        defaultModel: '默认',
        setDefault: '设为默认',
        defaultModelHint: '角色没有指定模型时使用的默认模型',
        makeDefaultModel: '把这个设为默认模型',
        removeModel: '移除 {model}',
        modelPlaceholder: '添加模型 id，例如 gpt-5',
        modelEmptyHint: '没有匹配的建议。按 Enter 或点「添加」，就按你输入的 id 使用。',
        modelsHint: '角色可以要求列表里的任何模型；如果要求的模型不在列表里，就会回退到默认模型。',
        sectionAuthentication: '身份验证',
        sectionAuthenticationHint: '密钥是只写的：浏览器只知道有没有存过。',
        apiKey: 'API 密钥',
        removalPending: '待删除',
        newKey: '新密钥',
        keyStored: '密钥已保存',
        keyReplacePlaceholder: '已保存——输入新密钥即可替换',
        keyPlaceholder: 'API 密钥（如需要）',
        hideKey: '隐藏 API 密钥',
        showKey: '显示 API 密钥',
        clearSavedKey: '清除已保存的密钥',
        willRemoveKey: '保存时，已保存的密钥会被删除。',
        undo: '撤销',
        secretsHint: '保存在服务器的 {file} 中。浏览器只会收到一个「是否已保存密钥」的标记。',
        ollamaNoKey: 'Ollama 通常不需要密钥，这一项留空即可。',
        advanced: '高级',
        noHeaders: '没有自定义请求头。',
        headerName: '请求头名称',
        headerValue: '请求头值',
        removeHeader: '移除请求头',
        addHeader: '添加请求头',
        headersHint: '每个请求都会带上。有些服务商需要 {header} 这样的请求头。',
        sectionState: '服务商状态',
        sectionStateHint: 'CatCup 选择模型时会跳过已关闭的服务商。',
        enabled: '启用',
        enabledActiveHint: '当前服务商始终处于启用状态。想关掉它，请先切换到另一个服务商。',
        enabledHint: '启用的服务商可以被聊天选用，也可以作为回退。',
        sectionActions: '服务商操作',
        sectionActionsHint: '复制这套配置，或者连同已保存的密钥一起删除。',
        duplicate: '复制服务商',
        delete: '删除服务商',
        deleteHint: '删除这个服务商及其已保存的密钥',
        keepOne: '至少保留一个服务商',
        keepProvider: '保留服务商',
        connectionOk: '连接正常',
        connectionFailed: '连接失败',
        dismissResult: '关闭连接结果',
        notSavedYet: '尚未保存',
        unsavedChanges: '有未保存的改动',
        discard: '放弃',
        savedBadge: '已保存',
        testConnection: '测试连接',
        createProvider: '创建服务商',
        saveChanges: '保存改动',
        leaveTitle: '先保存改动？',
        leaveBody: '你的服务商改动还没有保存。继续之前请先保存，或者放弃这些改动。',
        saveAndContinue: '保存并继续',
        discardChanges: '放弃改动',
        keepEditing: '继续编辑',
        deleteTitle: '删除 {name}？',
        deleteBody: '它的配置和已保存的 API 密钥都会被删除。在切换到其他服务商之前，使用它的聊天都会失败。',
        thisProvider: '这个服务商',
        useDisabledDirty: '切换当前服务商之前，请先保存改动。',
        useDisabledOff: '启用这个服务商后才能使用。',
        useDisabledReady: '让之后的新消息都用这个服务商。',
        templateLabel: {
            openai: 'OpenAI',
            anthropic: 'Anthropic',
            openrouter: 'OpenRouter',
            ollama: 'Ollama',
            gemini: 'Google Gemini',
        },
        templateHint: {
            openai: 'OpenAI、Azure OpenAI 以及兼容的网关。',
            anthropic: 'Anthropic 的 Messages 接口。',
            openrouter: '一把密钥用遍众多托管模型。',
            ollama: '本地的 Ollama 服务，通常不需要密钥。',
            gemini: 'Google 的 Gemini 接口，走它自己的 generateContent 协议。',
        },
        protocolLabel: {
            openai: 'OpenAI Chat Completions',
            'openai-responses': 'OpenAI Responses',
            anthropic: 'Anthropic Messages',
            gemini: 'Gemini 原生',
            ollama: 'Ollama 原生',
        },
        protocolHint: {
            openai: 'POST /chat/completions，以 SSE 流式返回。OpenAI、OpenRouter、DeepSeek、LM Studio、vLLM 以及大多数网关都说这个协议。',
            'openai-responses':
                'POST /responses，以 SSE 流式返回。OpenAI 较新的接口：服务端状态、推理摘要和托管工具。并非每个兼容 OpenAI 的网关都实现了它。',
            anthropic: 'POST /messages，带上 x-api-key 和 anthropic-version，以 SSE 流式返回。Anthropic 自家的接口。',
            gemini: 'POST /models/{model}:streamGenerateContent，以 SSE 流式返回。Google 自家的接口，密钥放在查询参数里。',
            ollama: 'POST /api/chat，以 NDJSON 流式返回。本地 Ollama 服务，通常不需要密钥。',
        },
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
    "    /** `providerSettings.modelsHint`: how many model ids the endpoint suggested. */\n"
    "    providerSuggestions: {\n        one: '{count} suggestion loaded',\n"
    "        other: '{count} suggestions loaded',\n    },\n"
    "    /** The Advanced disclosure: how many custom request headers are set. */\n"
    "    customHeaders: {\n        one: '{count} custom header',\n"
    "        other: '{count} custom headers',\n    },"
)
plural_zh = (
    "    providerSuggestions: {\n        other: '已载入 {count} 个建议',\n    },\n"
    "    customHeaders: {\n        other: '{count} 个自定义请求头',\n    },"
)
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

source = open(PATH, encoding='utf-8').read()
source = source.replace(
    "import { cn } from '../lib/cn';\nimport { useAppStore } from '../store/app';",
    "import type { Translator } from '../i18n/I18nProvider';\nimport { useI18n } from '../i18n/I18nProvider';\n"
    "import { RichMessage } from '../i18n/parts';\nimport { cn } from '../lib/cn';\nimport { useAppStore } from '../store/app';",
    1,
)
source = source.replace(
    "export interface ProviderSettingsHandle {",
    "/** The deck's own types, under a short name — this file names them often. */\ntype Translations = Translator;\n\nexport interface ProviderSettingsHandle {",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
