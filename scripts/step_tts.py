"""TtsSettings: the text-to-speech panel."""

PATH = 'apps/web/src/components/TtsSettings.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    ttsSettings: {
        saved: 'Text-to-speech settings saved.',
        saveFailed: 'Could not save the TTS settings.',
        enableFirst: 'Enable text to speech before testing a voice.',
        testFailed: 'Could not play the test voice.',
        intro:
            'Speak character replies with the browser’s own voices or an OpenAI-compatible {endpoint} endpoint. A play button appears on every reply, and autoplay follows new replies when it is enabled.',
        enable: 'Enable text to speech',
        backend: 'Backend',
        backendSystem: 'Browser voices (local)',
        backendOpenAi: 'OpenAI-compatible endpoint',
        autoplay: 'Autoplay',
        autoplayHint: 'Speak each new reply',
        noSpeech:
            'This browser does not support speech synthesis. Use the OpenAI-compatible backend or a browser that does.',
        defaultVoice: 'Default voice',
        browserDefault: 'Browser default',
        notInThisBrowser: '{voice} (not in this browser)',
        voiceWithLang: '{name} ({lang})',
        rate: 'Rate',
        pitch: 'Pitch',
        baseUrl: 'Base URL',
        baseUrlHint: 'OpenAI, or a local server exposing {endpoint}.',
        model: 'Model',
        voicePlaceholder: 'Default (alloy)',
        voiceEmptyHint: 'A voice name the list does not carry can still be typed.',
        audioFormat: 'Audio format',
        speed: 'Speed',
        apiKey: 'API key',
        keyStored: 'A key is saved; enter a new one to replace it',
        removeKey: 'Remove the saved key',
        secretsHint: 'Stored in {file}; the browser only learns whether one is set.',
        instructions: 'Voice instructions (optional)',
        instructionsPlaceholder: 'e.g. Speak with a warm, unhurried tone.',
        instructionsHint: 'Sent only to models that support it, such as {model}.',
        narratorVoice: 'Narrator voice',
        useDefaultVoice: 'Use the default voice',
        narratorHint: 'Used for narrator notes from a quick reply.',
        characterVoices: 'Character voices',
        emptyUsesDefault: 'Empty uses the default voice.',
        noCharacters: 'No characters in the library yet.',
        voiceFor: 'Voice for {name}',
        defaultVoiceOption: 'Default voice',
        textPreparation: 'Text preparation',
        skipCodeBlocks: 'Skip code blocks',
        stripTags: 'Strip formatting tags',
        stripAsterisks: 'Remove asterisks',
        saveAndTest: 'Save & test',
        save: 'Save TTS settings',
    },
"""

zh_ns = """    ttsSettings: {
        saved: '语音朗读设置已保存。',
        saveFailed: '无法保存语音朗读设置。',
        enableFirst: '测试语音之前，请先启用语音朗读。',
        testFailed: '无法播放测试语音。',
        intro:
            '用浏览器自带的语音，或者兼容 OpenAI 的 {endpoint} 接口朗读角色回复。每条回复上都会出现播放按钮；启用自动朗读后，新回复会直接读出来。',
        enable: '启用语音朗读',
        backend: '后端',
        backendSystem: '浏览器语音（本地）',
        backendOpenAi: '兼容 OpenAI 的接口',
        autoplay: '自动朗读',
        autoplayHint: '朗读每条新回复',
        noSpeech: '这个浏览器不支持语音合成。请改用兼容 OpenAI 的后端，或者换一个支持的浏览器。',
        defaultVoice: '默认语音',
        browserDefault: '浏览器默认',
        notInThisBrowser: '{voice}（这个浏览器里没有）',
        voiceWithLang: '{name}（{lang}）',
        rate: '语速',
        pitch: '音高',
        baseUrl: '基础 URL',
        baseUrlHint: 'OpenAI，或者提供 {endpoint} 的本地服务。',
        model: '模型',
        voicePlaceholder: '默认（alloy）',
        voiceEmptyHint: '列表里没有的语音名称也可以直接输入。',
        audioFormat: '音频格式',
        speed: '速度',
        apiKey: 'API 密钥',
        keyStored: '已保存密钥；输入新的即可替换',
        removeKey: '删除已保存的密钥',
        secretsHint: '保存在 {file} 中；浏览器只知道有没有设置过。',
        instructions: '语音指令（可选）',
        instructionsPlaceholder: '例如：语气温暖、从容不迫。',
        instructionsHint: '只会发送给支持它的模型，例如 {model}。',
        narratorVoice: '旁白语音',
        useDefaultVoice: '使用默认语音',
        narratorHint: '用于快捷回复产生的旁白注释。',
        characterVoices: '角色语音',
        emptyUsesDefault: '留空则使用默认语音。',
        noCharacters: '角色库里还没有角色。',
        voiceFor: '{name} 的语音',
        defaultVoiceOption: '默认语音',
        textPreparation: '文本处理',
        skipCodeBlocks: '跳过代码块',
        stripTags: '去掉格式标签',
        stripAsterisks: '去掉星号',
        saveAndTest: '保存并测试',
        save: '保存语音设置',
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


pairs = [
    (
        """import { api } from '../lib/api';""",
        """import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { api } from '../lib/api';
import { useErrorToast } from '../lib/toast';""",
    ),
    (
        """function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

""",
        '',
    ),
    (
        """            pushToast('Text-to-speech settings saved.', 'success');""",
        """            pushToast(t('ttsSettings.saved'), 'success');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not save the TTS settings.'), 'error');""",
        """            pushErrorToast('ttsSettings.saveFailed', error);""",
    ),
    (
        """            pushToast('Enable text to speech before testing a voice.', 'info');""",
        """            pushToast(t('ttsSettings.enableFirst'), 'info');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not play the test voice.'), 'error');""",
        """            pushErrorToast('ttsSettings.testFailed', error);""",
    ),
    (
        """    const voiceOptions = (value: string, emptyLabel: string) => [
        { value: '', label: emptyLabel },
        ...(value && !voices.some((voice) => voice.id === value)
            ? [{ value, label: `${value} (not in this browser)` }]
            : []),
        ...voices.map((voice) => ({ value: voice.id, label: `${voice.name} (${voice.lang})` })),
    ];""",
        """    const voiceOptions = (value: string, emptyLabel: string) => [
        { value: '', label: emptyLabel },
        ...(value && !voices.some((voice) => voice.id === value)
            ? [{ value, label: t('ttsSettings.notInThisBrowser', { voice: value }) }]
            : []),
        ...voices.map((voice) => ({
            value: voice.id,
            label: t('ttsSettings.voiceWithLang', { name: voice.name, lang: voice.lang }),
        })),
    ];""",
    ),
    (
        """            <p className="text-sm leading-relaxed text-muted">
                Speak character replies with the browser&apos;s own voices or an OpenAI-compatible{' '}
                <code>/audio/speech</code> endpoint. A play button appears on every reply, and autoplay follows new
                replies when it is enabled.
            </p>""",
        """            <p className="text-sm leading-relaxed text-muted">
                <RichMessage
                    message={t('ttsSettings.intro')}
                    slots={{ endpoint: <code>/audio/speech</code> }}
                />
            </p>""",
    ),
    (
        """                Enable text to speech""",
        """                {t('ttsSettings.enable')}""",
    ),
    (
        """                        label="Backend"
                        value={form.backend}
                        onChange={(value) => set('backend', value as TtsSettingsValue['backend'])}
                        options={[
                            { value: 'system', label: 'Browser voices (local)' },
                            { value: 'openai-compatible', label: 'OpenAI-compatible endpoint' },
                        ]}""",
        """                        label={t('ttsSettings.backend')}
                        value={form.backend}
                        onChange={(value) => set('backend', value as TtsSettingsValue['backend'])}
                        options={[
                            { value: 'system', label: t('ttsSettings.backendSystem') },
                            { value: 'openai-compatible', label: t('ttsSettings.backendOpenAi') },
                        ]}""",
    ),
    (
        """                        Autoplay
                    </label>""",
        """                        {t('ttsSettings.autoplay')}
                    </label>""",
    ),
    (
        """                        <span className="text-sm text-parchment-dim">Speak each new reply</span>""",
        """                        <span className="text-sm text-parchment-dim">{t('ttsSettings.autoplayHint')}</span>""",
    ),
    (
        """                <p className="text-xs text-amber">
                    This browser does not support speech synthesis. Use the OpenAI-compatible backend or a browser that
                    does.
                </p>""",
        """                <p className="text-xs text-amber">{t('ttsSettings.noSpeech')}</p>""",
    ),
    (
        """                        <label className="label-text" htmlFor="tts-system-voice">
                            Default voice
                        </label>
                        <Select<string>
                            id="tts-system-voice"
                            label="Default voice"
                            value={form.voice}
                            onChange={(value) => set('voice', value)}
                            options={voiceOptions(form.voice, 'Browser default')}
                        />""",
        """                        <label className="label-text" htmlFor="tts-system-voice">
                            {t('ttsSettings.defaultVoice')}
                        </label>
                        <Select<string>
                            id="tts-system-voice"
                            label={t('ttsSettings.defaultVoice')}
                            value={form.voice}
                            onChange={(value) => set('voice', value)}
                            options={voiceOptions(form.voice, t('ttsSettings.browserDefault'))}
                        />""",
    ),
    (
        """                                Rate
                            </label>""",
        """                                {t('ttsSettings.rate')}
                            </label>""",
    ),
    (
        """                                Pitch
                            </label>""",
        """                                {t('ttsSettings.pitch')}
                            </label>""",
    ),
    (
        """                            <label className="label-text" htmlFor="tts-base-url">
                                Base URL
                            </label>""",
        """                            <label className="label-text" htmlFor="tts-base-url">
                                {t('ttsSettings.baseUrl')}
                            </label>""",
    ),
    (
        """                            <p className="mt-1 text-footnote text-muted">
                                OpenAI, or a local server exposing <code>/audio/speech</code>.
                            </p>""",
        """                            <p className="mt-1 text-footnote text-muted">
                                <RichMessage
                                    message={t('ttsSettings.baseUrlHint')}
                                    slots={{ endpoint: <code>/audio/speech</code> }}
                                />
                            </p>""",
    ),
    (
        """                            <label className="label-text" htmlFor="tts-model">
                                Model
                            </label>""",
        """                            <label className="label-text" htmlFor="tts-model">
                                {t('ttsSettings.model')}
                            </label>""",
    ),
    (
        """                            <label className="label-text" htmlFor="tts-voice">
                                Default voice
                            </label>""",
        """                            <label className="label-text" htmlFor="tts-voice">
                                {t('ttsSettings.defaultVoice')}
                            </label>""",
    ),
    (
        """                                placeholder="Default (alloy)"
                                options={OPENAI_VOICES.map((voice) => ({ value: voice }))}
                                emptyHint="A voice name the list does not carry can still be typed."
                            />
                        </div>
                        <div>
                            <label className="label-text" htmlFor="tts-format">
                                Audio format
                            </label>
                            <Select<string>
                                id="tts-format"
                                label="Audio format\"""",
        """                                placeholder={t('ttsSettings.voicePlaceholder')}
                                options={OPENAI_VOICES.map((voice) => ({ value: voice }))}
                                emptyHint={t('ttsSettings.voiceEmptyHint')}
                            />
                        </div>
                        <div>
                            <label className="label-text" htmlFor="tts-format">
                                {t('ttsSettings.audioFormat')}
                            </label>
                            <Select<string>
                                id="tts-format"
                                label={t('ttsSettings.audioFormat')}""",
    ),
    (
        """                            <label className="label-text" htmlFor="tts-speed">
                                Speed
                            </label>""",
        """                            <label className="label-text" htmlFor="tts-speed">
                                {t('ttsSettings.speed')}
                            </label>""",
    ),
    (
        """                            <label className="label-text" htmlFor="tts-key">
                                API key
                            </label>""",
        """                            <label className="label-text" htmlFor="tts-key">
                                {t('ttsSettings.apiKey')}
                            </label>""",
    ),
    (
        """                                placeholder={hasKey ? 'A key is saved; enter a new one to replace it' : 'API key'}""",
        """                                placeholder={t(
                                    hasKey ? 'ttsSettings.keyStored' : 'ttsSettings.apiKey',
                                )}""",
    ),
    (
        """                                    Remove the saved key
                                </label>""",
        """                                    {t('ttsSettings.removeKey')}
                                </label>""",
    ),
    (
        """                                <p className="mt-1 text-footnote text-muted">
                                    Stored in <code>data/secrets.json</code>; the browser only learns whether one is
                                    set.
                                </p>""",
        """                                <p className="mt-1 text-footnote text-muted">
                                    <RichMessage
                                        message={t('ttsSettings.secretsHint')}
                                        slots={{ file: <code>data/secrets.json</code> }}
                                    />
                                </p>""",
    ),
    (
        """                        <label className="label-text" htmlFor="tts-instructions">
                            Voice instructions (optional)
                        </label>""",
        """                        <label className="label-text" htmlFor="tts-instructions">
                            {t('ttsSettings.instructions')}
                        </label>""",
    ),
    (
        """                            placeholder="e.g. Speak with a warm, unhurried tone.\"""",
        """                            placeholder={t('ttsSettings.instructionsPlaceholder')}""",
    ),
    (
        """                        <p className="mt-1 text-footnote text-muted">
                            Sent only to models that support it, such as <code>gpt-4o-mini-tts</code>.
                        </p>""",
        """                        <p className="mt-1 text-footnote text-muted">
                            <RichMessage
                                message={t('ttsSettings.instructionsHint')}
                                slots={{ model: <code>gpt-4o-mini-tts</code> }}
                            />
                        </p>""",
    ),
    (
        """                        label="Narrator voice"
                        value={form.narratorVoice}
                        onChange={(value) => set('narratorVoice', value)}
                        options={voiceOptions(form.narratorVoice, 'Use the default voice')}""",
        """                        label={t('ttsSettings.narratorVoice')}
                        value={form.narratorVoice}
                        onChange={(value) => set('narratorVoice', value)}
                        options={voiceOptions(form.narratorVoice, t('ttsSettings.useDefaultVoice'))}""",
    ),
    (
        """                        placeholder="Default voice"
                        options={OPENAI_VOICES.map((voice) => ({ value: voice }))}
                        emptyHint="A voice name the list does not carry can still be typed."
                    />
                )}
                <p className="mt-1 text-footnote text-muted">Used for narrator notes from a quick reply.</p>""",
        """                        placeholder={t('ttsSettings.defaultVoiceOption')}
                        options={OPENAI_VOICES.map((voice) => ({ value: voice }))}
                        emptyHint={t('ttsSettings.voiceEmptyHint')}
                    />
                )}
                <p className="mt-1 text-footnote text-muted">{t('ttsSettings.narratorHint')}</p>""",
    ),
    (
        """                    <span className="label-text mb-0">Character voices</span>
                    <span className="text-footnote text-muted">Empty uses the default voice.</span>""",
        """                    <span className="label-text mb-0">{t('ttsSettings.characterVoices')}</span>
                    <span className="text-footnote text-muted">{t('ttsSettings.emptyUsesDefault')}</span>""",
    ),
    (
        """                        <p className="p-2 text-xs text-muted">No characters in the library yet.</p>""",
        """                        <p className="p-2 text-xs text-muted">{t('ttsSettings.noCharacters')}</p>""",
    ),
    (
        """                                    label={`Voice for ${character.name}`}""",
        """                                    label={t('ttsSettings.voiceFor', { name: character.name })}""",
    ),
    (
        """                                    options={voiceOptions(form.characterVoices[character.id] ?? '', 'Default voice')}""",
        """                                    options={voiceOptions(
                                        form.characterVoices[character.id] ?? '',
                                        t('ttsSettings.defaultVoiceOption'),
                                    )}""",
    ),
    (
        """                                        placeholder={form.voice ? `Default (${form.voice})` : 'Default (alloy)'}
                                        options={OPENAI_VOICES.map((voice) => ({ value: voice }))}
                                        emptyHint="A voice name the list does not carry can still be typed.\"""",
        """                                        placeholder={
                                            form.voice
                                                ? t('ttsSettings.voicePlaceholderNamed', { voice: form.voice })
                                                : t('ttsSettings.voicePlaceholder')
                                        }
                                        options={OPENAI_VOICES.map((voice) => ({ value: voice }))}
                                        emptyHint={t('ttsSettings.voiceEmptyHint')}""",
    ),
    (
        """                <span className="label-text mb-0">Text preparation</span>""",
        """                <span className="label-text mb-0">{t('ttsSettings.textPreparation')}</span>""",
    ),
    (
        """                        Skip code blocks""",
        """                        {t('ttsSettings.skipCodeBlocks')}""",
    ),
    (
        """                        Strip formatting tags""",
        """                        {t('ttsSettings.stripTags')}""",
    ),
    (
        """                        Remove asterisks""",
        """                        {t('ttsSettings.stripAsterisks')}""",
    ),
    (
        """                <p className="mr-auto text-footnote text-muted">{dirty || keyDirty ? 'Unsaved changes.' : 'Saved.'}</p>""",
        """                <p className="mr-auto text-footnote text-muted">
                    {t(dirty || keyDirty ? 'shared.unsaved' : 'shared.saved')}
                </p>""",
    ),
    (
        """                    {previewing ? <Spinner size={15} /> : <Volume2 size={15} />}
                    Save &amp; test""",
        """                    {previewing ? <Spinner size={15} /> : <Volume2 size={15} />}
                    {t('ttsSettings.saveAndTest')}""",
    ),
    (
        """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    Save TTS settings""",
        """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    {t('ttsSettings.save')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
