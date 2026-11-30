"""SkinEditor: the skin authoring dialog and its live preview."""

PATH = 'apps/web/src/components/SkinEditor.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    skinEditor: {
        titleEdit: 'Edit skin — {name}',
        titleNew: 'New skin',
        name: 'Name',
        id: 'Id',
        idHintInstalled: 'A skin keeps the id it was installed under.',
        idHintNew: 'The file name it is stored under. Follows the name until you type one.',
        description: 'Description',
        descriptionPlaceholder: 'One sentence, shown in the list',
        version: 'Version',
        appliesTo: 'Applies to',
        scopeApp: 'The whole window',
        scopeAppHint: 'Every view wears it, Settings included.',
        scopeSurface: 'Content the app scopes',
        scopeSurfaceHint: 'Shown in a preview box, and wherever a view asks for it.',
        colourScheme: 'Colour scheme',
        schemeDark: 'Dark',
        schemeLight: 'Light',
        schemeLightHint: 'Recorded for later; nothing reads it yet.',
        tokens: 'Tokens',
        nothingSet: 'Nothing set — this skin changes nothing yet',
        preview: 'Preview',
        sampleBody: 'Body text sits on the skin’s surface, in its own type scale.',
        sampleQuiet: 'A quiet line, for a hint or a timestamp.',
        sampleCaption: 'A caption, the smallest thing the app prints.',
        samplePrimary: 'A primary action',
        sampleSecondary: 'A secondary one',
        sampleRaisedBefore: 'A raised panel, with ',
        sampleRaisedEmphasis: 'emphasis',
        sampleRaisedAfter: ' in it.',
        previewHint:
            'This box wears the draft and nothing outside it changes. A token left unset inherits the built-in theme, which is why an empty skin looks exactly like the app does now.',
        contrast: 'Contrast',
        contrastPass: 'Every measured pair reaches {floor}:1.',
        contrastWarning:
            'A warning does not stop a save. It is here so a skin that is hard to read is a choice rather than a surprise.',
        unreadableSuffix: 'so they were not measured',
        exportSkin: 'Export .catcup',
        exportHint: 'Download this skin as a .catcup',
        saveFirst: 'Save the skin first',
        close: 'Close',
        save: 'Save skin',
    },
"""

zh_ns = """    skinEditor: {
        titleEdit: '编辑皮肤 — {name}',
        titleNew: '新建皮肤',
        name: '名称',
        id: '标识',
        idHintInstalled: '已安装的皮肤会保留安装时的标识。',
        idHintNew: '这是它保存时使用的文件名。在你手动输入之前，会跟着名称走。',
        description: '描述',
        descriptionPlaceholder: '一句话，显示在列表里',
        version: '版本',
        appliesTo: '作用范围',
        scopeApp: '整个窗口',
        scopeAppHint: '每个界面都会套用，包括设置。',
        scopeSurface: '应用指定的内容',
        scopeSurfaceHint: '在预览框里展示，也用在请求它的视图里。',
        colourScheme: '配色方案',
        schemeDark: '深色',
        schemeLight: '浅色',
        schemeLightHint: '仅作记录，目前还没有地方读取它。',
        tokens: '变量',
        nothingSet: '没有设置任何值——这套皮肤还不会改变什么',
        preview: '预览',
        sampleBody: '正文排在皮肤自己的底色上，使用它自己的字号体系。',
        sampleQuiet: '一行安静的小字，用于提示或时间戳。',
        sampleCaption: '说明文字，应用里最小的字。',
        samplePrimary: '一个主要操作',
        sampleSecondary: '一个次要操作',
        sampleRaisedBefore: '一块抬起的面板，里面有',
        sampleRaisedEmphasis: '强调',
        sampleRaisedAfter: '。',
        previewHint:
            '这个方框穿的是草稿，方框之外不会有任何变化。没有设置的变量会继承内置主题，所以一套空皮肤看上去和现在一模一样。',
        contrast: '对比度',
        contrastPass: '所有测量过的颜色对都达到 {floor}:1。',
        contrastWarning: '警告不会阻止保存。放在这里，是为了让「一套不容易读的皮肤」是一个选择，而不是一个意外。',
        unreadableSuffix: '因此没有测量',
        exportSkin: '导出 .catcup',
        exportHint: '把这套皮肤下载为 .catcup',
        saveFirst: '请先保存皮肤',
        close: '关闭',
        save: '保存皮肤',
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
    "    /** A skin draft's token count in the editor's heading. */\n"
    "    skinTokens: {\n        one: '{count} value set',\n        other: '{count} values set',\n    },\n"
    "    /** The editor's contrast panel, at its own floor. */\n"
    "    skinContrastFailing: {\n"
    "        one: 'One pair falls under {floor}:1',\n"
    "        other: '{count} pairs fall under {floor}:1',\n    },\n"
    "    skinUnreadablePairs: {\n"
    "        one: 'One pair uses a colour syntax the checker cannot read',\n"
    "        other: '{count} pairs use a colour syntax the checker cannot read',\n    },"
)
plural_zh = (
    "    skinTokens: {\n        other: '已设置 {count} 个值',\n    },\n"
    "    skinContrastFailing: {\n        other: '{count} 组低于 {floor}:1',\n    },\n"
    "    skinUnreadablePairs: {\n        other: '{count} 组颜色使用了检查器读不懂的写法',\n    },"
)
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

pairs = [
    (
        """import { useInstallSkin, useSkins } from '../hooks/data';""",
        """import { useI18n } from '../i18n/I18nProvider';
import { useInstallSkin, useSkins } from '../hooks/data';""",
    ),
    (
        """            title={skin || saved ? `Edit skin — ${draft.meta.name || draft.meta.id}` : 'New skin'}""",
        """            title={
                skin || saved
                    ? t('skinEditor.titleEdit', { name: draft.meta.name || draft.meta.id })
                    : t('skinEditor.titleNew')
            }""",
    ),
    (
        """                            <label className="label-text" htmlFor={`${idPrefix}-name`}>
                                Name
                            </label>""",
        """                            <label className="label-text" htmlFor={`${idPrefix}-name`}>
                                {t('skinEditor.name')}
                            </label>""",
    ),
    (
        """                            <label className="label-text" htmlFor={`${idPrefix}-id`}>
                                Id
                            </label>""",
        """                            <label className="label-text" htmlFor={`${idPrefix}-id`}>
                                {t('skinEditor.id')}
                            </label>""",
    ),
    (
        """                            <p className="field-hint">
                                {skin
                                    ? 'A skin keeps the id it was installed under.'
                                    : 'The file name it is stored under. Follows the name until you type one.'}
                            </p>""",
        """                            <p className="field-hint">
                                {t(skin ? 'skinEditor.idHintInstalled' : 'skinEditor.idHintNew')}
                            </p>""",
    ),
    (
        """                            <label className="label-text" htmlFor={`${idPrefix}-description`}>
                                Description
                            </label>""",
        """                            <label className="label-text" htmlFor={`${idPrefix}-description`}>
                                {t('skinEditor.description')}
                            </label>""",
    ),
    (
        """                                placeholder="One sentence, shown in the list\"""",
        """                                placeholder={t('skinEditor.descriptionPlaceholder')}""",
    ),
    (
        """                            <label className="label-text" htmlFor={`${idPrefix}-version`}>
                                Version
                            </label>""",
        """                            <label className="label-text" htmlFor={`${idPrefix}-version`}>
                                {t('skinEditor.version')}
                            </label>""",
    ),
    (
        """                                label="Applies to"
                                value={draft.meta.scope}
                                options={[
                                    {
                                        value: 'app',
                                        label: 'The whole window',
                                        description: 'Every view wears it, Settings included.',
                                    },
                                    {
                                        value: 'surface',
                                        label: 'Content the app scopes',
                                        description: 'Shown in a preview box, and wherever a view asks for it.',
                                    },
                                ]}""",
        """                                label={t('skinEditor.appliesTo')}
                                value={draft.meta.scope}
                                options={[
                                    {
                                        value: 'app',
                                        label: t('skinEditor.scopeApp'),
                                        description: t('skinEditor.scopeAppHint'),
                                    },
                                    {
                                        value: 'surface',
                                        label: t('skinEditor.scopeSurface'),
                                        description: t('skinEditor.scopeSurfaceHint'),
                                    },
                                ]}""",
    ),
    (
        """                                label="Colour scheme"
                                value={draft.meta.colorScheme}
                                options={[
                                    { value: 'dark', label: 'Dark' },
                                    {
                                        value: 'light',
                                        label: 'Light',
                                        description: 'Recorded for later; nothing reads it yet.',
                                    },
                                ]}""",
        """                                label={t('skinEditor.colourScheme')}
                                value={draft.meta.colorScheme}
                                options={[
                                    { value: 'dark', label: t('skinEditor.schemeDark') },
                                    {
                                        value: 'light',
                                        label: t('skinEditor.schemeLight'),
                                        description: t('skinEditor.schemeLightHint'),
                                    },
                                ]}""",
    ),
    (
        """                            <h3 className="text-sm font-medium text-parchment">Tokens</h3>
                            <span className="text-footnote text-muted">
                                {tokenCount === 0
                                    ? 'Nothing set — this skin changes nothing yet'
                                    : `${tokenCount} ${tokenCount === 1 ? 'value' : 'values'} set`}
                            </span>""",
        """                            <h3 className="text-sm font-medium text-parchment">{t('skinEditor.tokens')}</h3>
                            <span className="text-footnote text-muted">
                                {tokenCount === 0
                                    ? t('skinEditor.nothingSet')
                                    : tp('skinTokens', tokenCount)}
                            </span>""",
    ),
    (
        """                    <h3 className="text-sm font-medium text-parchment">Preview</h3>""",
        """                    <h3 className="text-sm font-medium text-parchment">{t('skinEditor.preview')}</h3>""",
    ),
    (
        """                        <p className="mt-1 text-sm text-parchment-dim">
                            Body text sits on the skin&rsquo;s surface, in its own type scale.
                        </p>
                        <p className="mt-1 text-footnote text-muted">A quiet line, for a hint or a timestamp.</p>
                        <p className="mt-1 text-caption text-muted">A caption, the smallest thing the app prints.</p>""",
        """                        <p className="mt-1 text-sm text-parchment-dim">{t('skinEditor.sampleBody')}</p>
                        <p className="mt-1 text-footnote text-muted">{t('skinEditor.sampleQuiet')}</p>
                        <p className="mt-1 text-caption text-muted">{t('skinEditor.sampleCaption')}</p>""",
    ),
    (
        """                                A primary action
                            </span>""",
        """                                {t('skinEditor.samplePrimary')}
                            </span>""",
    ),
    (
        """                                A secondary one
                            </span>""",
        """                                {t('skinEditor.sampleSecondary')}
                            </span>""",
    ),
    (
        """                            <p className="text-sm text-parchment-dim">
                                A raised panel, with <em className="text-parchment">emphasis</em> in it.
                            </p>""",
        """                            <p className="text-sm text-parchment-dim">
                                {t('skinEditor.sampleRaisedBefore')}
                                <em className="text-parchment">{t('skinEditor.sampleRaisedEmphasis')}</em>
                                {t('skinEditor.sampleRaisedAfter')}
                            </p>""",
    ),
    (
        """                    <p className="text-footnote leading-relaxed text-muted">
                        This box wears the draft and nothing outside it changes. A token left unset inherits the
                        built-in theme, which is why an empty skin looks exactly like the app does now.
                    </p>""",
        """                    <p className="text-footnote leading-relaxed text-muted">{t('skinEditor.previewHint')}</p>""",
    ),
    (
        """                        <h3 className="mb-1.5 text-sm font-medium text-parchment">Contrast</h3>""",
        """                        <h3 className="mb-1.5 text-sm font-medium text-parchment">{t('skinEditor.contrast')}</h3>""",
    ),
    (
        """                                Every measured pair reaches {SKIN_CONTRAST_FLOOR}:1.""",
        """                                {t('skinEditor.contrastPass', { floor: SKIN_CONTRAST_FLOOR })}""",
    ),
    (
        """                                    {contrast.findings.length === 1
                                        ? `One pair falls under ${SKIN_CONTRAST_FLOOR}:1`
                                        : `${contrast.findings.length} pairs fall under ${SKIN_CONTRAST_FLOOR}:1`}""",
        """                                    {tp('skinContrastFailing', contrast.findings.length, {
                                        floor: SKIN_CONTRAST_FLOOR,
                                    })}""",
    ),
    (
        """                                {contrast.unreadable.length === 1
                                    ? 'One pair uses a colour syntax the checker cannot read'
                                    : `${contrast.unreadable.length} pairs use a colour syntax the checker cannot read`}
                                , so they were not measured.""",
        """                                {tp('skinUnreadablePairs', contrast.unreadable.length)},{' '}
                                {t('skinEditor.unreadableSuffix')}""",
    ),
    (
        """                        <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                            A warning does not stop a save. It is here so a skin that is hard to read is a choice rather
                            than a surprise.
                        </p>""",
        """                        <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                            {t('skinEditor.contrastWarning')}
                        </p>""",
    ),
    (
        """                    {dirty ? 'Unsaved changes.' : 'Saved.'}""",
        """                    {t(dirty ? 'shared.unsaved' : 'shared.saved')}""",
    ),
    (
        """                        title={base ? 'Download this skin as a .catcup' : 'Save the skin first'}""",
        """                        title={t(base ? 'skinEditor.exportHint' : 'skinEditor.saveFirst')}""",
    ),
    (
        """                        <Download size={15} />
                        Export .catcup""",
        """                        <Download size={15} />
                        {t('skinEditor.exportSkin')}""",
    ),
    (
        """                    <button type="button" className="btn-ghost" onClick={onClose}>
                        Close
                    </button>""",
        """                    <button type="button" className="btn-ghost" onClick={onClose}>
                        {t('skinEditor.close')}
                    </button>""",
    ),
    (
        """                        {installSkin.isPending ? <Spinner size={15} /> : <Save size={15} />}
                        Save skin""",
        """                        {installSkin.isPending ? <Spinner size={15} /> : <Save size={15} />}
                        {t('skinEditor.save')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
