"""MessageBubble: the message's action bar and its edit box."""

import deck

PATH = 'apps/web/src/components/MessageBubble.tsx'

deck.add(
    'messageActions',
    [
        ('edit', 'Edit message'),
        ('empty', 'Empty message'),
        ('previousImage', 'Previous image'),
        ('nextImage', 'Next image'),
        ('previousSwipe', 'Previous swipe'),
        ('nextSwipe', 'Next swipe'),
        ('playVoice', 'Play voice'),
        ('stopVoice', 'Stop voice'),
        ('illustrate', 'Illustrate this message'),
        ('copy', 'Copy message'),
        ('branch', 'Branch from here'),
        ('regenerate', 'Regenerate'),
        ('regenerateHint', 'Regenerate reply'),
        ('delete', 'Delete message'),
    ],
    [
        ('edit', '编辑消息'),
        ('empty', '空白消息'),
        ('previousImage', '上一张图片'),
        ('nextImage', '下一张图片'),
        ('previousSwipe', '上一个候选'),
        ('nextSwipe', '下一个候选'),
        ('playVoice', '播放语音'),
        ('stopVoice', '停止播放'),
        ('illustrate', '为这条消息配图'),
        ('copy', '复制消息'),
        ('branch', '从这里分支'),
        ('regenerate', '重新生成'),
        ('regenerateHint', '重新生成回复'),
        ('delete', '删除消息'),
    ],
)

deck.patch(
    PATH,
    [
        (
            """                            aria-label="Edit message"
                        />""",
            """                            aria-label={t('messageActions.edit')}
                        />""",
        ),
        (
            """                            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
                                <X size={14} />
                                Cancel
                            </button>""",
            """                            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
                                <X size={14} />
                                {t('common.cancel')}
                            </button>""",
        ),
        (
            """                                <Check size={14} />
                                Save
                            </button>""",
            """                                <Check size={14} />
                                {t('common.save')}
                            </button>""",
        ),
        (
            """                            <span className="text-sm italic text-muted">Empty message</span>""",
            """                            <span className="text-sm italic text-muted">{t('messageActions.empty')}</span>""",
        ),
        (
            """                                            aria-label="Previous image\"""",
            """                                            aria-label={t('messageActions.previousImage')}""",
        ),
        (
            """                                            aria-label="Next image\"""",
            """                                            aria-label={t('messageActions.nextImage')}""",
        ),
        (
            """                                    aria-label="Previous swipe\"""",
            """                                    aria-label={t('messageActions.previousSwipe')}""",
        ),
        (
            """                                    aria-label="Next swipe\"""",
            """                                    aria-label={t('messageActions.nextSwipe')}""",
        ),
        (
            """                                title={speaking ? 'Stop voice' : 'Play voice'}
                                aria-label={speaking ? 'Stop voice' : 'Play voice'}""",
            """                                title={t(speaking ? 'messageActions.stopVoice' : 'messageActions.playVoice')}
                                aria-label={t(speaking ? 'messageActions.stopVoice' : 'messageActions.playVoice')}""",
        ),
        (
            """                                title="Illustrate this message"
                                aria-label="Illustrate this message\"""",
            """                                title={t('messageActions.illustrate')}
                                aria-label={t('messageActions.illustrate')}""",
        ),
        (
            """                            title="Copy message"
                            aria-label="Copy message\"""",
            """                            title={t('messageActions.copy')}
                            aria-label={t('messageActions.copy')}""",
        ),
        (
            """                                title="Edit message"
                                aria-label="Edit message\"""",
            """                                title={t('messageActions.edit')}
                                aria-label={t('messageActions.edit')}""",
        ),
        (
            """                                title="Branch from here"
                                aria-label="Branch from here\"""",
            """                                title={t('messageActions.branch')}
                                aria-label={t('messageActions.branch')}""",
        ),
        (
            """                                title="Regenerate"
                                aria-label="Regenerate reply\"""",
            """                                title={t('messageActions.regenerate')}
                                aria-label={t('messageActions.regenerateHint')}""",
        ),
        (
            """                                title="Delete message"
                                aria-label="Delete message\"""",
            """                                title={t('messageActions.delete')}
                                aria-label={t('messageActions.delete')}""",
        ),
    ],
)
