"""AppearanceSettings: the skin list, the preview box and the install sheet."""

import deck

PATH = 'apps/web/src/components/AppearanceSettings.tsx'

deck.add(
    'appearance',
    [
        (
            'skinIntro',
            'A skin changes colours, type, spacing and elevation — everything the interface is painted with, and nothing about how it behaves.',
        ),
        ('skinMissing', 'The skin this profile selected is no longer installed, so the built-in theme is showing.'),
        ('installedSkins', 'Installed skins'),
        ('builtInTheme', 'Built-in theme'),
        ('builtInHint', 'The tavern ledger this app ships with.'),
        ('active', 'Active'),
        ('use', 'Use'),
        ('preview', 'Preview'),
        ('editSkin', 'Edit {name}'),
        ('exportSkin', 'Export {name} as a .catcup'),
        ('remove', 'Remove'),
        ('newSkin', 'New skin'),
        ('installSkin', 'Install a skin…'),
        ('chooseSkinFile', 'Choose a skin file'),
        ('clearPreview', 'Clear the skin from this window without changing what is saved'),
        ('showBuiltIn', 'Preview the built-in theme'),
        ('previewHeading', 'Preview — {name}'),
        ('closePreview', 'Close preview'),
        (
            'surfaceHint',
            'This skin is scoped to a surface rather than the window, so it is shown here and applied by whatever view asks for it. Nothing outside this box changes.',
        ),
        ('sampleBody', 'Body text sits on the skin’s own surface, inside its own type scale.'),
        ('samplePrimary', 'A primary action'),
        ('sampleSecondary', 'A secondary one'),
        ('installHeading', 'Install {name}?'),
        ('fieldFile', 'File'),
        ('fieldVersion', 'Version'),
        ('fieldAppliesTo', 'Applies to'),
        ('fieldTokens', 'Tokens'),
        ('fieldLicence', 'Licence'),
        ('scopeWindow', 'The whole window'),
        ('scopeSurfaces', 'Only content the app scopes'),
        (
            'contrastWarning',
            'This does not stop the install. It is here so a skin that is hard to read is a choice rather than a surprise.',
        ),
        (
            'unreadableColors',
            'Colour pairs use a syntax the checker cannot read, so they were not measured.',
        ),
        ('installAndUse', 'Install and use'),
        ('scopedToView', ' · scoped to a view'),
    ],
    [
        (
            'skinIntro',
            '皮肤会改变颜色、字体、间距和阴影——也就是界面被绘制出来的一切，但不改变它的行为。',
        ),
        ('skinMissing', '这个档案选择的皮肤已不再安装，因此显示的是内置主题。'),
        ('installedSkins', '已安装的皮肤'),
        ('builtInTheme', '内置主题'),
        ('builtInHint', '这个应用自带的酒馆账本外观。'),
        ('active', '使用中'),
        ('use', '使用'),
        ('preview', '预览'),
        ('editSkin', '编辑 {name}'),
        ('exportSkin', '将 {name} 导出为 .catcup'),
        ('remove', '移除'),
        ('newSkin', '新建皮肤'),
        ('installSkin', '安装皮肤…'),
        ('chooseSkinFile', '选择皮肤文件'),
        ('clearPreview', '只从这个窗口清掉皮肤，不改变已保存的选择'),
        ('showBuiltIn', '预览内置主题'),
        ('previewHeading', '预览 — {name}'),
        ('closePreview', '关闭预览'),
        (
            'surfaceHint',
            '这个皮肤作用于某个界面，而不是整个窗口，所以它在这里演示，由请求它的视图来应用。这个方框之外不会有任何变化。',
        ),
        ('sampleBody', '正文排在皮肤自己的底色上，使用它自己的字号体系。'),
        ('samplePrimary', '一个主要操作'),
        ('sampleSecondary', '一个次要操作'),
        ('installHeading', '安装 {name}？'),
        ('fieldFile', '文件'),
        ('fieldVersion', '版本'),
        ('fieldAppliesTo', '作用范围'),
        ('fieldTokens', '变量'),
        ('fieldLicence', '许可'),
        ('scopeWindow', '整个窗口'),
        ('scopeSurfaces', '只有应用指定的内容'),
        (
            'contrastWarning',
            '这不会阻止安装。放在这里，是为了让「一套不容易读的皮肤」是一个选择，而不是一个意外。',
        ),
        ('unreadableColors', '有颜色对使用了检查器读不懂的写法，因此没有测量。'),
        ('installAndUse', '安装并使用'),
        ('scopedToView', ' · 仅限某个视图'),
    ],
)

deck.plural(
    'contrastFailing',
    [
        ('one', 'One pair falls under 4.5:1'),
        ('other', '{count} pairs fall under 4.5:1'),
    ],
    [('other', '{count} 组低于 4.5:1')],
    '`appearance`: contrast pairs in an installing skin that miss AA.',
)
deck.plural(
    'unreadablePairs',
    [
        ('one', 'One colour pair uses a syntax the checker cannot read'),
        ('other', '{count} colour pairs use a syntax the checker cannot read'),
    ],
    [('other', '{count} 组颜色使用了检查器读不懂的写法')],
    '`appearance`: pairs whose colour syntax the checker skipped.',
)

deck.patch(
    PATH,
    [
        (
            """            <p className="text-sm leading-relaxed text-muted">
                A skin changes colours, type, spacing and elevation — everything the interface is painted with, and
                nothing about how it behaves.
            </p>""",
            """            <p className="text-sm leading-relaxed text-muted">{t('appearance.skinIntro')}</p>""",
        ),
        (
            """                    <span>
                        The skin this profile selected is no longer installed, so the built-in theme is showing.
                    </span>""",
            """                    <span>{t('appearance.skinMissing')}</span>""",
        ),
        (
            """                    Installed skins""",
            """                    {t('appearance.installedSkins')}""",
        ),
        (
            """                            <p className="truncate text-sm text-parchment">Built-in theme</p>
                            <p className="truncate text-footnote text-muted">The tavern ledger this app ships with.</p>""",
            """                            <p className="truncate text-sm text-parchment">{t('appearance.builtInTheme')}</p>
                            <p className="truncate text-footnote text-muted">{t('appearance.builtInHint')}</p>""",
        ),
        (
            """                                <Check size={13} aria-hidden="true" />
                                Active
                            </span>
                        ) : (
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => void choose(null)}
                                disabled={updateSettings.isPending}
                            >
                                Use
                            </button>""",
            """                                <Check size={13} aria-hidden="true" />
                                {t('appearance.active')}
                            </span>
                        ) : (
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => void choose(null)}
                                disabled={updateSettings.isPending}
                            >
                                {t('appearance.use')}
                            </button>""",
        ),
        (
            """                                    <p className="truncate text-footnote text-muted">
                                        {skin.description ?? `${skin.colorScheme} theme`}
                                        {skin.scope === 'surface' ? ' · scoped to a view' : ''}
                                    </p>""",
            """                                    <p className="truncate text-footnote text-muted">
                                        {skin.description ?? t('appearance.schemeTheme', { scheme: skin.colorScheme })}
                                        {skin.scope === 'surface' ? t('appearance.scopedToView') : ''}
                                    </p>""",
        ),
        (
            """                                        <Check size={13} aria-hidden="true" />
                                        Active
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn-ghost px-2 py-1 text-xs"
                                        onClick={() => void choose(skin)}
                                        disabled={updateSettings.isPending}
                                    >
                                        {skin.scope === 'surface' ? 'Preview' : 'Use'}
                                    </button>""",
            """                                        <Check size={13} aria-hidden="true" />
                                        {t('appearance.active')}
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        className="btn-ghost px-2 py-1 text-xs"
                                        onClick={() => void choose(skin)}
                                        disabled={updateSettings.isPending}
                                    >
                                        {t(skin.scope === 'surface' ? 'appearance.preview' : 'appearance.use')}
                                    </button>""",
        ),
        (
            """                                    title={`Edit ${skin.name}`}
                                    aria-label={`Edit ${skin.name}`}""",
            """                                    title={t('appearance.editSkin', { name: skin.name })}
                                    aria-label={t('appearance.editSkin', { name: skin.name })}""",
        ),
        (
            """                                    title={`Export ${skin.name} as a .catcup`}
                                    aria-label={`Export ${skin.name}`}""",
            """                                    title={t('appearance.exportSkin', { name: skin.name })}
                                    aria-label={t('appearance.exportSkin', { name: skin.name })}""",
        ),
        (
            """                                    Remove
                                </button>""",
            """                                    {t('appearance.remove')}
                                </button>""",
        ),
        (
            """                        <Plus size={15} />
                        New skin""",
            """                        <Plus size={15} />
                        {t('appearance.newSkin')}""",
        ),
        (
            """                        Install a skin…""",
            """                        {t('appearance.installSkin')}""",
        ),
        (
            """                        aria-label="Choose a skin file\"""",
            """                        aria-label={t('appearance.chooseSkinFile')}""",
        ),
        (
            """                            title="Clear the skin from this window without changing what is saved"
                        >
                            <RotateCcw size={15} />
                            Preview the built-in theme""",
            """                            title={t('appearance.clearPreview')}
                        >
                            <RotateCcw size={15} />
                            {t('appearance.showBuiltIn')}""",
        ),
        (
            """                            Preview — {preview.name}""",
            """                            {t('appearance.previewHeading', { name: preview.name })}""",
        ),
        (
            """                            Close preview""",
            """                            {t('appearance.closePreview')}""",
        ),
        (
            """                    <p className="mb-2 text-footnote leading-relaxed text-muted">
                        This skin is scoped to a surface rather than the window, so it is shown here and applied by
                        whatever view asks for it. Nothing outside this box changes.
                    </p>""",
            """                    <p className="mb-2 text-footnote leading-relaxed text-muted">{t('appearance.surfaceHint')}</p>""",
        ),
        (
            """                        <p className="mt-1 text-sm text-parchment-dim">
                            Body text sits on the skin&rsquo;s own surface, inside its own type scale.
                        </p>""",
            """                        <p className="mt-1 text-sm text-parchment-dim">{t('appearance.sampleBody')}</p>""",
        ),
        (
            """                                A primary action""",
            """                                {t('appearance.samplePrimary')}""",
        ),
        (
            """                                A secondary one""",
            """                                {t('appearance.sampleSecondary')}""",
        ),
        (
            """                        Install {pending.manifest.name}?""",
            """                        {t('appearance.installHeading', { name: pending.manifest.name })}""",
        ),
        (
            """                        <dt className="text-muted">File</dt>
                        <dd className="truncate text-parchment-dim">{pending.fileName}</dd>
                        <dt className="text-muted">Version</dt>
                        <dd className="text-parchment-dim">{pending.manifest.version}</dd>
                        <dt className="text-muted">Applies to</dt>
                        <dd className="text-parchment-dim">
                            {pending.manifest.scope === 'app' ? 'The whole window' : 'Only content the app scopes'}
                        </dd>
                        <dt className="text-muted">Tokens</dt>""",
            """                        <dt className="text-muted">{t('appearance.fieldFile')}</dt>
                        <dd className="truncate text-parchment-dim">{pending.fileName}</dd>
                        <dt className="text-muted">{t('appearance.fieldVersion')}</dt>
                        <dd className="text-parchment-dim">{pending.manifest.version}</dd>
                        <dt className="text-muted">{t('appearance.fieldAppliesTo')}</dt>
                        <dd className="text-parchment-dim">
                            {t(pending.manifest.scope === 'app' ? 'appearance.scopeWindow' : 'appearance.scopeSurfaces')}
                        </dd>
                        <dt className="text-muted">{t('appearance.fieldTokens')}</dt>""",
        ),
        (
            """                                <dt className="text-muted">Licence</dt>""",
            """                                <dt className="text-muted">{t('appearance.fieldLicence')}</dt>""",
        ),
        (
            """                                {pending.warnings.length === 1
                                    ? 'One pair falls under 4.5:1'
                                    : `${pending.warnings.length} pairs fall under 4.5:1`}""",
            """                                {tp('contrastFailing', pending.warnings.length)}""",
        ),
        (
            """                            <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                                This does not stop the install. It is here so a skin that is hard to read is a choice
                                rather than a surprise.
                            </p>""",
            """                            <p className="mt-1.5 text-footnote leading-relaxed text-muted">
                                {t('appearance.contrastWarning')}
                            </p>""",
        ),
        (
            """                            {pending.unreadable.length === 1
                                ? 'One pair uses a colour syntax the checker cannot read'
                                : `${pending.unreadable.length} pairs use a colour syntax the checker cannot read`}
                            , so they were not measured.""",
            """                            {tp('unreadablePairs', pending.unreadable.length)}, {t('appearance.unreadableSuffix')}""",
        ),
        (
            """                        <button type="button" className="btn-ghost" onClick={() => setPending(null)}>
                            Cancel
                        </button>
                        <button type="button" className="btn-primary" onClick={() => void accept()}>
                            Install and use
                        </button>""",
            """                        <button type="button" className="btn-ghost" onClick={() => setPending(null)}>
                            {t('common.cancel')}
                        </button>
                        <button type="button" className="btn-primary" onClick={() => void accept()}>
                            {t('appearance.installAndUse')}
                        </button>""",
        ),
        (
            """    const { t } = useI18n();
    const { setLocale } = useLocale();""",
            """    const { t, tp } = useI18n();
    const { setLocale } = useLocale();""",
        ),
    ],
)

deck.patch(
    deck.EN,
    [
        (
            "        scopedToView: ' · scoped to a view',",
            """        scopedToView: ' · scoped to a view',
        schemeTheme: '{scheme} theme',
        unreadableSuffix: 'so they were not measured',""",
        ),
    ],
)
deck.patch(
    deck.ZH,
    [
        (
            "        scopedToView: ' · 仅限某个视图',",
            """        scopedToView: ' · 仅限某个视图',
        schemeTheme: '{scheme} 主题',
        unreadableSuffix: '因此没有测量',""",
        ),
    ],
)
