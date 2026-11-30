"""QuickReplySettings: the bar's set list and one set's buttons."""

PATH = 'apps/web/src/components/QuickReplySettings.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    quickReplySettings: {
        created: 'Created “{name}”.',
        createFailed: 'Could not create the quick reply set.',
        needName: 'The set needs a name.',
        saved: 'Quick reply set saved.',
        saveFailed: 'Could not save the quick reply set.',
        shareFailed: 'Could not change where this set lives.',
        nowShared: '“{name}” is now shared.',
        nowProfile: '“{name}” belongs to this profile again.',
        deleted: 'Quick reply set deleted.',
        deleteFailed: 'Could not delete the quick reply set.',
        imported: 'Imported “{name}”.',
        importFailed: 'Could not import the quick reply set.',
        displaySaved: 'Quick reply display settings saved.',
        displaySaveFailed: 'Could not save the quick reply display settings.',
        discardTitle: 'Discard the changes to this set?',
        discardBody: 'The buttons you edited are not saved; the set goes back to its stored version.',
        discardConfirm: 'Discard changes',
        deleteTitle: 'Delete the quick reply set “{name}”?',
        deleteBody: 'Its buttons are removed. A chat that linked the set simply stops showing it.',
        deleteConfirm: 'Delete set',
        barHeading: 'Quick reply bar',
        barIntro:
            'Buttons appear above the message box in every chat. A set can be shown or hidden without deleting it, and the order here is the order of the groups in the bar.',
        showButtons: 'Show quick reply buttons',
        noSetsShown: 'No sets are shown yet. Add one below.',
        visible: 'Visible',
        moveSetUp: 'Move set up',
        moveSetDown: 'Move set down',
        removeSet: 'Remove set from the bar',
        addSetToBar: 'Set to add to the bar',
        addASet: 'Add a set…',
        add: 'Add',
        saveDisplay: 'Save display settings',
        setsHeading: 'Quick reply sets',
        newSetName: 'New set name',
        create: 'Create',
        import: 'Import',
        noSets: 'No sets yet.',
        setName: 'Set name',
        renameHint: 'Renaming moves the set’s file, because the file is named after the set.',
        export: 'Export',
        delete: 'Delete',
        buttonColor: 'Button color',
        colorPlaceholder: 'transparent',
        colorHint: 'Any CSS color, or {transparent} for none.',
        borderOnly: 'Color the border only',
        disableSend: 'Paste into the message box instead of running',
        injectInput: 'Append to the typed message instead of replacing it',
        placeBefore: 'Put the reply before the typed text',
        buttons: 'Buttons',
        buttonHint:
            'Plain text goes into the message box. Start with /send, /sys (/nar), /echo, /trigger, /continue, /regenerate or /run to run commands; separate commands with |.',
        noButtons: 'This set has no buttons yet.',
        labelPlaceholder: 'Label shown on the button',
        hidden: 'Hidden',
        moveUp: 'Move up',
        moveDown: 'Move down',
        remove: 'Remove',
        moveButtonUp: 'Move quick reply up',
        moveButtonDown: 'Move quick reply down',
        removeButton: 'Remove quick reply',
        titlePlaceholder: 'Tooltip (optional)',
        messagePlaceholder: 'Message, or /command | /command',
        saveSet: 'Save set',
        empty: 'Create a set or import one to start adding buttons.',
    },
"""

zh_ns = """    quickReplySettings: {
        created: '已创建「{name}」。',
        createFailed: '无法创建快捷回复集。',
        needName: '这个集需要一个名字。',
        saved: '快捷回复集已保存。',
        saveFailed: '无法保存快捷回复集。',
        shareFailed: '无法更改这个集所在的位置。',
        nowShared: '「{name}」现在是共享的。',
        nowProfile: '「{name}」重新归属本档案。',
        deleted: '快捷回复集已删除。',
        deleteFailed: '无法删除快捷回复集。',
        imported: '已导入「{name}」。',
        importFailed: '无法导入快捷回复集。',
        displaySaved: '快捷回复显示设置已保存。',
        displaySaveFailed: '无法保存快捷回复显示设置。',
        discardTitle: '放弃对这个集的改动？',
        discardBody: '你编辑过的按钮没有保存；这个集会回到它已存储的版本。',
        discardConfirm: '放弃改动',
        deleteTitle: '删除快捷回复集「{name}」？',
        deleteBody: '它的按钮会被删除。关联过这个集的聊天只是不再显示它。',
        deleteConfirm: '删除集',
        barHeading: '快捷回复栏',
        barIntro:
            '按钮会显示在每个聊天的输入框上方。一个集可以只隐藏而不删除，这里的顺序就是栏里各组显示的顺序。',
        showButtons: '显示快捷回复按钮',
        noSetsShown: '还没有显示任何集。在下面添加一个。',
        visible: '显示',
        moveSetUp: '把集上移',
        moveSetDown: '把集下移',
        removeSet: '从栏里移除这个集',
        addSetToBar: '要加入栏的集',
        addASet: '添加一个集…',
        add: '添加',
        saveDisplay: '保存显示设置',
        setsHeading: '快捷回复集',
        newSetName: '新集名称',
        create: '创建',
        import: '导入',
        noSets: '还没有集。',
        setName: '集名称',
        renameHint: '重命名会移动这个集的文件，因为文件名就是集名。',
        export: '导出',
        delete: '删除',
        buttonColor: '按钮颜色',
        colorPlaceholder: 'transparent',
        colorHint: '任意 CSS 颜色；填 {transparent} 表示不设颜色。',
        borderOnly: '只给边框上色',
        disableSend: '粘贴到输入框，而不是直接发送',
        injectInput: '追加到已输入的内容，而不是替换它',
        placeBefore: '把回复放在已输入内容之前',
        buttons: '按钮',
        buttonHint:
            '纯文本会放进输入框。以 /send、/sys（/nar）、/echo、/trigger、/continue、/regenerate 或 /run 开头则执行命令；用 | 分隔多条命令。',
        noButtons: '这个集还没有按钮。',
        labelPlaceholder: '按钮上显示的文字',
        hidden: '隐藏',
        moveUp: '上移',
        moveDown: '下移',
        remove: '移除',
        moveButtonUp: '把快捷回复上移',
        moveButtonDown: '把快捷回复下移',
        removeButton: '移除快捷回复',
        titlePlaceholder: '提示文字（可选）',
        messagePlaceholder: '消息，或 /command | /command',
        saveSet: '保存集',
        empty: '新建或导入一个集，就能开始添加按钮。',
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
        """function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

""",
        '',
    ),
    (
        """            pushToast(`Created "${set.name}".`, 'success');""",
        """            pushToast(t('quickReplySettings.created', { name: set.name }), 'success');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not create the quick reply set.'), 'error');""",
        """            pushErrorToast('quickReplySettings.createFailed', error);""",
    ),
    (
        """            pushToast('The set needs a name.', 'error');""",
        """            pushToast(t('quickReplySettings.needName'), 'error');""",
    ),
    (
        """            pushToast('Quick reply set saved.', 'success');""",
        """            pushToast(t('quickReplySettings.saved'), 'success');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not save the quick reply set.'), 'error');""",
        """            pushErrorToast('quickReplySettings.saveFailed', error);""",
    ),
    (
        """            pushToast(
                target === 'shared'
                    ? `"${stored.name}" is now shared.`
                    : `"${stored.name}" belongs to this profile again.`,
                'success',
            );""",
        """            pushToast(
                t(target === 'shared' ? 'quickReplySettings.nowShared' : 'quickReplySettings.nowProfile', {
                    name: stored.name,
                }),
                'success',
            );""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not change where this set lives.'), 'error');""",
        """            pushErrorToast('quickReplySettings.shareFailed', error);""",
    ),
    (
        """            pushToast('Quick reply set deleted.', 'success');""",
        """            pushToast(t('quickReplySettings.deleted'), 'success');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not delete the quick reply set.'), 'error');""",
        """            pushErrorToast('quickReplySettings.deleteFailed', error);""",
    ),
    (
        """            pushToast(`Imported "${set.name}".`, 'success');""",
        """            pushToast(t('quickReplySettings.imported', { name: set.name }), 'success');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not import the quick reply set.'), 'error');""",
        """            pushErrorToast('quickReplySettings.importFailed', error);""",
    ),
    (
        """                    pushToast('Quick reply display settings saved.', 'success');""",
        """                    pushToast(t('quickReplySettings.displaySaved'), 'success');""",
    ),
    (
        """                    pushToast(errorMessage(error, 'Could not save the quick reply display settings.'), 'error'),""",
        """                    pushErrorToast('quickReplySettings.displaySaveFailed', error),""",
    ),
    (
        """        return confirm({
            title: 'Discard the changes to this set?',
            description: 'The buttons you edited are not saved; the set goes back to its stored version.',
            confirmLabel: 'Discard changes',
            tone: 'danger',
        });""",
        """        return confirm({
            title: t('quickReplySettings.discardTitle'),
            description: t('quickReplySettings.discardBody'),
            confirmLabel: t('quickReplySettings.discardConfirm'),
            tone: 'danger',
        });""",
    ),
    (
        """        const confirmed = await confirm({
            title: `Delete the quick reply set "${draft.name}"?`,
            description: 'Its buttons are removed. A chat that linked the set simply stops showing it.',
            confirmLabel: 'Delete set',
            tone: 'danger',
        });""",
        """        const confirmed = await confirm({
            title: t('quickReplySettings.deleteTitle', { name: draft.name }),
            description: t('quickReplySettings.deleteBody'),
            confirmLabel: t('quickReplySettings.deleteConfirm'),
            tone: 'danger',
        });""",
    ),
    (
        """                <h3 className="font-display text-base text-parchment">Quick reply bar</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                    Buttons appear above the message box in every chat. A set can be shown or hidden without deleting
                    it, and the order here is the order of the groups in the bar.
                </p>""",
        """                <h3 className="font-display text-base text-parchment">{t('quickReplySettings.barHeading')}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{t('quickReplySettings.barIntro')}</p>""",
    ),
    (
        """                    Show quick reply buttons""",
        """                    {t('quickReplySettings.showButtons')}""",
    ),
    (
        """                        <p className="text-xs text-muted">No sets are shown yet. Add one below.</p>""",
        """                        <p className="text-xs text-muted">{t('quickReplySettings.noSetsShown')}</p>""",
    ),
    (
        """                                Visible
                            </label>""",
        """                                {t('quickReplySettings.visible')}
                            </label>""",
    ),
    (
        """                                title="Move up"
                                aria-label="Move set up\"""",
        """                                title={t('quickReplySettings.moveUp')}
                                aria-label={t('quickReplySettings.moveSetUp')}""",
    ),
    (
        """                                title="Move down"
                                aria-label="Move set down\"""",
        """                                title={t('quickReplySettings.moveDown')}
                                aria-label={t('quickReplySettings.moveSetDown')}""",
    ),
    (
        """                                title="Remove from the bar"
                                aria-label="Remove set from the bar\"""",
        """                                title={t('quickReplySettings.removeSet')}
                                aria-label={t('quickReplySettings.removeSet')}""",
    ),
    (
        """                        label="Set to add to the bar"
                        hideLabel
                        size="sm"
                        className="flex-1"
                        value={addSetName ? addSetName : ''}
                        onChange={setAddSetName}
                        options={[
                            { value: '', label: 'Add a set…' },""",
        """                        label={t('quickReplySettings.addSetToBar')}
                        hideLabel
                        size="sm"
                        className="flex-1"
                        value={addSetName ? addSetName : ''}
                        onChange={setAddSetName}
                        options={[
                            { value: '', label: t('quickReplySettings.addASet') },""",
    ),
    (
        """                        <Plus size={13} />
                        Add
                    </button>""",
        """                        <Plus size={13} />
                        {t('quickReplySettings.add')}
                    </button>""",
    ),
    (
        """                        {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                        Save display settings""",
        """                        {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                        {t('quickReplySettings.saveDisplay')}""",
    ),
    (
        """                    <h3 className="font-display text-base text-parchment">Quick reply sets</h3>""",
        """                    <h3 className="font-display text-base text-parchment">
                        {t('quickReplySettings.setsHeading')}
                    </h3>""",
    ),
    (
        """                            placeholder="New set name\"""",
        """                            placeholder={t('quickReplySettings.newSetName')}""",
    ),
    (
        """                            {createSet.isPending ? <Spinner size={13} /> : <Plus size={13} />}
                            Create""",
        """                            {createSet.isPending ? <Spinner size={13} /> : <Plus size={13} />}
                            {t('quickReplySettings.create')}""",
    ),
    (
        """                            {importSet.isPending ? <Spinner size={13} /> : <Upload size={13} />}
                            Import""",
        """                            {importSet.isPending ? <Spinner size={13} /> : <Upload size={13} />}
                            {t('quickReplySettings.import')}""",
    ),
    (
        """                        {sets.length === 0 ? <p className="p-2 text-xs text-muted">No sets yet.</p> : null}""",
        """                        {sets.length === 0 ? (
                            <p className="p-2 text-xs text-muted">{t('quickReplySettings.noSets')}</p>
                        ) : null}""",
    ),
    (
        """                                        Set name
                                    </label>""",
        """                                        {t('quickReplySettings.setName')}
                                    </label>""",
    ),
    (
        """                                    <p className="mt-1 text-footnote text-muted">
                                        Renaming moves the set's file, because the file is named after the set.
                                    </p>""",
        """                                    <p className="mt-1 text-footnote text-muted">
                                        {t('quickReplySettings.renameHint')}
                                    </p>""",
    ),
    (
        """                                    <Download size={13} />
                                    Export""",
        """                                    <Download size={13} />
                                    {t('quickReplySettings.export')}""",
    ),
    (
        """                                    {sets.find((set) => set.id === selectedId)?.scope === 'shared'
                                        ? 'Take into this profile'
                                        : 'Reusable in every profile'}""",
        """                                    {t(
                                        sets.find((set) => set.id === selectedId)?.scope === 'shared'
                                            ? 'shared.takeIntoThisProfile'
                                            : 'shared.reusableInEveryProfile',
                                    )}""",
    ),
    (
        """                                    {deleteSet.isPending ? <Spinner size={13} /> : <Trash2 size={13} />}
                                    Delete""",
        """                                    {deleteSet.isPending ? <Spinner size={13} /> : <Trash2 size={13} />}
                                    {t('quickReplySettings.delete')}""",
    ),
    (
        """                                        Button color
                                    </label>""",
        """                                        {t('quickReplySettings.buttonColor')}
                                    </label>""",
    ),
    (
        """                                        placeholder="transparent\"""",
        """                                        placeholder={t('quickReplySettings.colorPlaceholder')}""",
    ),
    (
        """                                    <p className="mt-1 text-footnote text-muted">
                                        Any CSS color, or <code>transparent</code> for none.
                                    </p>""",
        """                                    <p className="mt-1 text-footnote text-muted">
                                        <RichMessage
                                            message={t('quickReplySettings.colorHint')}
                                            slots={{ transparent: <code>transparent</code> }}
                                        />
                                    </p>""",
    ),
    (
        """                                        Color the border only""",
        """                                        {t('quickReplySettings.borderOnly')}""",
    ),
    (
        """                                        Paste into the message box instead of running""",
        """                                        {t('quickReplySettings.disableSend')}""",
    ),
    (
        """                                        Append to the typed message instead of replacing it""",
        """                                        {t('quickReplySettings.injectInput')}""",
    ),
    (
        """                                        Put the reply before the typed text""",
        """                                        {t('quickReplySettings.placeBefore')}""",
    ),
    (
        """                                        <h4 className="text-sm font-medium text-parchment">Buttons</h4>
                                        <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                            Plain text goes into the message box. Start with <code>/send</code>,{' '}
                                            <code>/sys</code> (<code>/nar</code>), <code>/echo</code>,{' '}
                                            <code>/trigger</code>, <code>/continue</code>, <code>/regenerate</code> or{' '}
                                            <code>/run</code> to run commands; separate commands with <code>|</code>.
                                        </p>""",
        """                                        <h4 className="text-sm font-medium text-parchment">
                                            {t('quickReplySettings.buttons')}
                                        </h4>
                                        <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                            {t('quickReplySettings.buttonHint')}
                                        </p>""",
    ),
    (
        """                                        <Plus size={13} />
                                        Add
                                    </button>""",
        """                                        <Plus size={13} />
                                        {t('quickReplySettings.add')}
                                    </button>""",
    ),
    (
        """                                        <p className="text-xs text-muted">This set has no buttons yet.</p>""",
        """                                        <p className="text-xs text-muted">
                                            {t('quickReplySettings.noButtons')}
                                        </p>""",
    ),
    (
        """                                                    placeholder="Label shown on the button\"""",
        """                                                    placeholder={t('quickReplySettings.labelPlaceholder')}""",
    ),
    (
        """                                                    Hidden
                                                </label>""",
        """                                                    {t('quickReplySettings.hidden')}
                                                </label>""",
    ),
    (
        """                                                    title="Move up"
                                                    aria-label="Move quick reply up\"""",
        """                                                    title={t('quickReplySettings.moveUp')}
                                                    aria-label={t('quickReplySettings.moveButtonUp')}""",
    ),
    (
        """                                                    title="Move down"
                                                    aria-label="Move quick reply down\"""",
        """                                                    title={t('quickReplySettings.moveDown')}
                                                    aria-label={t('quickReplySettings.moveButtonDown')}""",
    ),
    (
        """                                                    title="Remove"
                                                    aria-label="Remove quick reply\"""",
        """                                                    title={t('quickReplySettings.remove')}
                                                    aria-label={t('quickReplySettings.removeButton')}""",
    ),
    (
        """                                                placeholder="Tooltip (optional)\"""",
        """                                                placeholder={t('quickReplySettings.titlePlaceholder')}""",
    ),
    (
        """                                                placeholder="Message, or /command | /command\"""",
        """                                                placeholder={t('quickReplySettings.messagePlaceholder')}""",
    ),
    (
        """                                <p className="text-footnote text-muted">{dirty ? 'Unsaved changes.' : 'Saved.'}</p>""",
        """                                <p className="text-footnote text-muted">
                                    {t(dirty ? 'shared.unsaved' : 'shared.saved')}
                                </p>""",
    ),
    (
        """                                    {saveSet.isPending ? <Spinner size={15} /> : <Save size={15} />}
                                    Save set""",
        """                                    {saveSet.isPending ? <Spinner size={15} /> : <Save size={15} />}
                                    {t('quickReplySettings.saveSet')}""",
    ),
    (
        """                            Create a set or import one to start adding buttons.""",
        """                            {t('quickReplySettings.empty')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

source = source.replace(
    "    const pushToast = useAppStore((state) => state.pushToast);",
    "    const pushToast = useAppStore((state) => state.pushToast);\n"
    "    const { t } = useI18n();\n    const pushErrorToast = useErrorToast();",
    1,
)
source = source.replace(
    "import { api } from '../lib/api';",
    "import { useI18n } from '../i18n/I18nProvider';\n"
    "import { RichMessage } from '../i18n/parts';\n"
    "import { api } from '../lib/api';\nimport { useErrorToast } from '../lib/toast';",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
