"""The alias-audit dialogs: generate and review."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

BASE = 'apps/web/src/components/'

add(
    'aliases',
    [
        ('generateTitle', 'Generate aliases'),
        ('refreshTitle', 'Refresh this entry’s aliases'),
        ('everyEntry', 'Every entry in this book'),
        ('onlyEntry', 'Only the entry you opened'),
        (
            'explain',
            'One request per entry. The model sees the entry’s keywords, title and content, and proposes the '
            'other names it should answer to. Nothing is written until you review it, and the changes go in a '
            'file beside the book rather than into it.',
        ),
        ('providerDefault', 'Provider default'),
        (
            'needsProvider',
            'Generating aliases needs an enabled provider with at least one model. Configure one in Settings → '
            'Providers.',
        ),
        ('runOnly', 'The choice applies to this run only; it is not saved.'),
        ('includeExisting', 'Include entries that already have aliases'),
        (
            'includeExistingHint',
            'Off means only entries with none are asked about, which is what a second pass over a partly '
            'finished book wants.',
        ),
        ('stop', 'Stop'),
        ('joinRun', 'Join the run in progress'),
        ('resume', 'Resume'),
        ('startOver', 'Start over'),
        ('start', 'Start'),
        (
            'resumeHint',
            'Resume keeps every entry that already has an answer; only the rest is asked again.',
        ),
        ('writeKept', 'Write kept names'),
        ('back', 'Back'),
        ('savedBeside', 'Saved beside the book; the book file is not touched.'),
        ('writeFailed', 'The aliases could not be written.'),
        ('wrote', 'Wrote aliases for {count} {entries}.'),
        ('dropHint', 'Click a name to drop it. Unticking the row keeps the old list only.'),
        ('keepAll', 'Keep all'),
        ('keepNone', 'Keep none'),
        ('keptOnly', 'Kept only'),
        ('noAnswer', 'The run finished without a usable answer for any entry.'),
    ],
    [
        ('generateTitle', '生成别名'),
        ('refreshTitle', '重新生成这条的别名'),
        ('everyEntry', '这本书里的每一条'),
        ('onlyEntry', '只处理你打开的那一条'),
        (
            'explain',
            '每条词条发一次请求。模型会读到词条的关键词、标题和内容，提出它还应响应的其他名字。'
            '在你确认之前不会写入任何东西，改动会写进书旁边的文件，而不是书本身。',
        ),
        ('providerDefault', '提供方默认'),
        ('needsProvider', '生成别名需要一个已启用且至少有一个模型的提供方。请在「设置 → 提供方」里配置。'),
        ('runOnly', '这个选择只对本次运行有效，不会被保存。'),
        ('includeExisting', '包含已经有别名的词条'),
        ('includeExistingHint', '不勾选时只处理还没有别名的词条——对一本写到一半的书做第二轮时，这正是想要的。'),
        ('stop', '停止'),
        ('joinRun', '加入正在进行的运行'),
        ('resume', '继续'),
        ('startOver', '重新开始'),
        ('start', '开始'),
        ('resumeHint', '继续会保留每个已经有结果的位置，只重新询问剩下的。'),
        ('writeKept', '写入保留的名字'),
        ('back', '返回'),
        ('savedBeside', '保存在书旁边；书本身不会被改动。'),
        ('writeFailed', '别名无法写入。'),
        ('wrote', '已为 {count} 条{entries}写入别名。'),
        ('dropHint', '点一个名字可以去掉它。取消勾选这一行则只保留原来的列表。'),
        ('keepAll', '全部保留'),
        ('keepNone', '全部不要'),
        ('keptOnly', '只看保留的'),
        ('noAnswer', '这次运行结束时，没有任何一条得到可用的结果。'),
    ],
)

patch(
    BASE + 'AliasGenerateDialog.tsx',
    [
        (
            "            title={onlyUid === undefined ? 'Generate aliases' : 'Refresh this entry’s aliases'}",
            "            title={onlyUid === undefined ? t('aliases.generateTitle') : t('aliases.refreshTitle')}",
        ),
        (
            "                                {onlyUid === undefined ? 'Every entry in this book' : 'Only the entry you opened'}",
            "                                {onlyUid === undefined ? t('aliases.everyEntry') : t('aliases.onlyEntry')}",
        ),
        (
            '                                One request per entry. The model sees the entry’s keywords, title and content, and\n'
            '                                proposes the other names it should answer to. Nothing is written until you review it,\n'
            '                                and the changes go in a file beside the book rather than into it.\n',
            "                                {t('aliases.explain')}\n",
        ),
        ("                                    { value: '', label: 'Provider default' },",
         "                                    { value: '', label: t('aliases.providerDefault') },"),
        (
            '                                    Generating aliases needs an enabled provider with at least one model. Configure one\n'
            '                                    in Settings → Providers.\n',
            "                                    {t('aliases.needsProvider')}\n",
        ),
        ('<p className="field-hint">The choice applies to this run only; it is not saved.</p>',
         "<p className=\"field-hint\">{t('aliases.runOnly')}</p>"),
        ('                                Include entries that already have aliases\n',
         "                                {t('aliases.includeExisting')}\n"),
        (
            '                                    Off means only entries with none are asked about, which is what a second pass over a\n'
            '                                    partly finished book wants.\n',
            "                                    {t('aliases.includeExistingHint')}\n",
        ),
        ('                                    Stop\n', "                                    {t('aliases.stop')}\n"),
        ('                                    Join the run in progress\n', "                                    {t('aliases.joinRun')}\n"),
        ('                                        Resume\n', "                                        {t('aliases.resume')}\n"),
        ('                                        Start over\n', "                                        {t('aliases.startOver')}\n"),
        ('                                    Start\n', "                                    {t('aliases.start')}\n"),
        (
            '                                    Resume keeps every entry that already has an answer; only the rest is asked again.\n',
            "                                    {t('aliases.resumeHint')}\n",
        ),
        ('                                Write kept names\n', "                                {t('aliases.writeKept')}\n"),
        ('                                Back\n', "                                {t('aliases.back')}\n"),
        ('                                Saved beside the book; the book file is not touched.\n',
         "                                {t('aliases.savedBeside')}\n"),
        (
            "            pushToast(`Wrote aliases for ${result.updated} ${result.updated === 1 ? 'entry' : 'entries'}.`, 'success');",
            "            pushToast(\n"
            "                t('aliases.wrote', {\n"
            "                    count: result.updated,\n"
            "                    entries: tp('aliasEntries', result.updated),\n"
            "                }),\n"
            "                'success',\n"
            "            );",
        ),
        (
            "            pushToast(error instanceof Error ? error.message : 'The aliases could not be written', 'error');",
            "            pushErrorToast('aliases.writeFailed', error);",
        ),
        ('    const { t } = useI18n();', '    const { t, tp } = useI18n();\n    const pushErrorToast = useErrorToast();'),
    ],
)

patch(
    BASE + 'AliasReview.tsx',
    [
        (
            '                                Click a name to drop it. Unticking the row keeps the old list only.\n',
            "                                {t('aliases.dropHint')}\n",
        ),
        ('                        Keep all\n', "                        {t('aliases.keepAll')}\n"),
        ('                        Keep none\n', "                        {t('aliases.keepNone')}\n"),
        ('                        Kept only\n', "                        {t('aliases.keptOnly')}\n"),
        (
            '                    The run finished without a usable answer for any entry.\n',
            "                    {t('aliases.noAnswer')}\n",
        ),
    ],
)

ensure_hook(BASE + 'AliasGenerateDialog.tsx', '    const pushToast = useAppStore((state) => state.pushToast);')
ensure_hook(BASE + 'AliasReview.tsx', 'function Row({')
print('done')
