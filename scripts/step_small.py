"""Batch: lightbox, retrieval settings, prompt order editor, Telegram import."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

B = 'apps/web/src/components/'

add(
    'viewer',
    [
        ('closeImage', 'Close image'),
    ],
    [
        ('closeImage', '关闭图片'),
    ],
)

add(
    'retrieval',
    [
        ('heading', 'Retrieval'),
        ('enable', 'Match by meaning, not only keywords'),
        (
            'enableHint',
            'Adds entries whose keywords the chat never used but whose text is on the same subject. It only '
            'ever adds — nothing a keyword matched is removed.',
        ),
        ('perTurn', 'Entries per turn'),
        ('perTurnHint', 'How many extra entries one turn may add, on top of the ones the keywords found.'),
        ('trim', 'Trim weak matches'),
        (
            'trimHint',
            "Keeps matches scoring within this much of this turn's best hit. Higher is more selective, but even "
            'at 100% the best hit is still added — use the checkbox above to turn the pass off.',
        ),
    ],
    [
        ('heading', '检索'),
        ('enable', '按含义匹配，而不只是关键词'),
        ('enableHint', '加入那些聊天中从未出现过关键词、但内容属于同一主题的词条。它只会增加——被关键词匹配到的内容绝不会被移除。'),
        ('perTurn', '每轮词条数'),
        ('perTurnHint', '在一轮中，除了关键词找到的词条之外，最多还能加入多少条。'),
        ('trim', '去掉较弱的匹配'),
        ('trimHint', '保留得分接近本轮最佳命中的匹配。数值越高越严格，但即使调到 100%，最佳命中仍会被加入——要完全关闭请用上面的勾选框。'),
    ],
)

add(
    'promptOrder',
    [
        ('saved', 'Prompt order saved.'),
        ('saveFailed', 'Could not save the prompt order.'),
        ('empty', 'This preset has no prompt order. Export it and edit the JSON.'),
        (
            'intro',
            'Move entries with the arrows, turn them off with the checkbox, and switch a prompt between the '
            'ordered list and an in-chat injection.',
        ),
        ('depth', 'Depth'),
        ('order', 'Order'),
        ('role', 'Role'),
        ('roleFor', 'Role for {name}'),
        ('atDepth', 'At depth'),
    ],
    [
        ('saved', '提示词顺序已保存。'),
        ('saveFailed', '无法保存提示词顺序。'),
        ('empty', '这个预设没有提示词顺序。导出它并编辑 JSON。'),
        ('intro', '用箭头调整顺序，用勾选框启用或停用，并在顺序列表和聊天内注入之间切换每一条提示词。'),
        ('depth', '深度'),
        ('order', '顺序'),
        ('role', '角色'),
        ('roleFor', '{name} 的角色'),
        ('atDepth', '在深度处'),
    ],
)

add(
    'telegram',
    [
        ('fromChat', 'From a Telegram chat'),
        ('json', 'JSON'),
        (
            'pickSelf',
            'Every other participant becomes the character. This decides which messages are yours, so a wrong '
            'pick reverses the whole conversation.',
        ),
        ('importAs', 'Import as a chat with'),
        ('writtenTo', "The chat is written to this character's chat list."),
        ('chooseAnother', 'Choose another file'),
        ('importAnother', 'Import another'),
    ],
    [
        ('fromChat', '来自 Telegram 聊天'),
        ('json', 'JSON'),
        ('pickSelf', '其他所有参与者都会成为角色。这一步决定了哪些消息属于你，选错会让整段对话反过来。'),
        ('importAs', '导入为与以下角色的聊天'),
        ('writtenTo', '这个聊天会写进该角色的聊天列表。'),
        ('chooseAnother', '选择其他文件'),
        ('importAnother', '再导入一个'),
    ],
)

patch(
    B + 'ImageLightbox.tsx',
    [
        ('                aria-label="Close image"\n', "                aria-label={t('viewer.closeImage')}\n"),
        ('                aria-label="Close image"\n', "                aria-label={t('viewer.closeImage')}\n"),
    ],
)
ensure_hook(B + 'ImageLightbox.tsx', 'export function ImageLightbox({')

patch(
    B + 'RetrievalSettings.tsx',
    [
        ('<summary className="cursor-pointer select-none text-xs text-parchment-dim">Retrieval</summary>',
         "<summary className=\"cursor-pointer select-none text-xs text-parchment-dim\">{t('retrieval.heading')}</summary>"),
        ('<span className="text-sm leading-snug text-parchment">Match by meaning, not only keywords</span>',
         "<span className=\"text-sm leading-snug text-parchment\">{t('retrieval.enable')}</span>"),
        (
            '                        Adds entries whose keywords the chat never used but whose text is on the same subject. It only\n'
            '                        ever adds — nothing a keyword matched is removed.\n',
            "                        {t('retrieval.enableHint')}\n",
        ),
        ('                        label="Entries per turn"', "                        label={t('retrieval.perTurn')}"),
        ('                        hint="How many extra entries one turn may add, on top of the ones the keywords found."',
         "                        hint={t('retrieval.perTurnHint')}"),
        ('                        label="Trim weak matches"', "                        label={t('retrieval.trim')}"),
        (
            '                        hint="Keeps matches scoring within this much of this turn\'s best hit. Higher is more selective, but even at 100% the best hit is still added — use the checkbox above to turn the pass off."',
            "                        hint={t('retrieval.trimHint')}",
        ),
    ],
)
ensure_hook(B + 'RetrievalSettings.tsx', 'export function RetrievalSettings({ config, onChange, busy }: RetrievalSettingsProps) {')

patch(
    B + 'PromptOrderEditor.tsx',
    [
        ("pushToast('Prompt order saved.', 'success')", "pushToast(t('promptOrder.saved'), 'success')"),
        ("pushToast(error instanceof Error ? error.message : 'Could not save the prompt order.', 'error')",
         "pushErrorToast('promptOrder.saveFailed', error)"),
        ('<p className="text-sm text-muted">This preset has no prompt order. Export it and edit the JSON.</p>',
         "<p className=\"text-sm text-muted\">{t('promptOrder.empty')}</p>"),
        (
            '                Move entries with the arrows, turn them off with the checkbox, and switch a prompt between the ordered\n'
            '                list and an in-chat injection.\n',
            "                {t('promptOrder.intro')}\n",
        ),
        ('                                        Depth\n', "                                        {t('promptOrder.depth')}\n"),
        ('                                        Order\n', "                                        {t('promptOrder.order')}\n"),
        ('                                        Role\n', "                                        {t('promptOrder.role')}\n"),
        ('label={`Role for ${entry.identifier}`}', "label={t('promptOrder.roleFor', { name: entry.identifier })}"),
        ("{ value: '1', label: 'At depth' },", "{ value: '1', label: t('promptOrder.atDepth') },"),
    ],
)
print('done')
