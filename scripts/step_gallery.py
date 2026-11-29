"""Image gallery dialog and memory dialog."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

B = 'apps/web/src/components/'

add(
    'gallery',
    [
        ('added', 'The image was added to the chat.'),
        ('addFailed', 'Could not add the image to the chat.'),
        ('deleteTitle', 'Delete this image?'),
        (
            'deleteBody',
            'It is removed from the gallery. A message that already shows it keeps the reference and will '
            'render a gap.',
        ),
        ('deleted', 'Image deleted.'),
        ('deleteFailed', 'Could not delete the image.'),
        ('loadFailed', 'The gallery could not be loaded.'),
        ('empty', 'No images yet. Generate one from the chat header or a message.'),
        ('openImage', 'Open image'),
        ('generatedImage', 'Generated image'),
        ('noPrompt', 'No prompt recorded'),
        ('download', 'Download'),
        ('downloadImage', 'Download image'),
        ('insert', 'Insert into chat'),
        ('delete', 'Delete'),
        ('deleteImage', 'Delete image'),
    ],
    [
        ('added', '图片已加入聊天。'),
        ('addFailed', '无法把图片加入聊天。'),
        ('deleteTitle', '删除这张图片？'),
        ('deleteBody', '它会从画廊中移除。已经显示它的消息会保留引用，并显示为空白。'),
        ('deleted', '图片已删除。'),
        ('deleteFailed', '无法删除图片。'),
        ('loadFailed', '无法载入画廊。'),
        ('empty', '还没有图片。可以从聊天标题栏或某条消息生成一张。'),
        ('openImage', '打开图片'),
        ('generatedImage', '生成的图片'),
        ('noPrompt', '没有记录的提示词'),
        ('download', '下载'),
        ('downloadImage', '下载图片'),
        ('insert', '插入聊天'),
        ('delete', '删除'),
        ('deleteImage', '删除图片'),
    ],
)

add(
    'memory',
    [
        ('updated', 'Summary updated.'),
        ('saved', 'Summary saved.'),
        ('title', 'Memory'),
        (
            'explain',
            'A rolling summary of this chat, injected into the prompt and stored in the chat file on the message '
            'it covers.',
        ),
        ('summary', 'Summary'),
        ('empty', 'Summarize the chat to create the first memory, or write one by hand.'),
        ('noMessages', 'This chat has no messages yet. Start the conversation before creating a summary.'),
        ('summarizeNow', 'Summarize the conversation now'),
    ],
    [
        ('updated', '摘要已更新。'),
        ('saved', '摘要已保存。'),
        ('title', '记忆'),
        (
            'explain',
            '这个聊天的滚动摘要，会注入提示词，并保存在聊天文件里它所覆盖的那条消息上。',
        ),
        ('summary', '摘要'),
        ('empty', '先总结这个聊天来生成第一条记忆，或者直接手写一条。'),
        ('noMessages', '这个聊天还没有消息。先开始对话，再生成摘要。'),
        ('summarizeNow', '立即总结这段对话'),
    ],
)

patch(
    B + 'ImageGalleryDialog.tsx',
    [
        ("pushToast('The image was added to the chat.', 'success')", "pushToast(t('gallery.added'), 'success')"),
        ("pushToast(errorMessage(error, 'Could not add the image to the chat.'), 'error')",
         "pushToast(errorMessage(error, t('gallery.addFailed')), 'error')"),
        ("            title: 'Delete this image?',", "            title: t('gallery.deleteTitle'),"),
        (
            "                'It is removed from the gallery. A message that already shows it keeps the reference and will render a gap.',",
            "                t('gallery.deleteBody'),",
        ),
        ("            confirmLabel: 'Delete image',", "            confirmLabel: t('gallery.deleteImage'),"),
        ("pushToast('Image deleted.', 'success')", "pushToast(t('gallery.deleted'), 'success')"),
        ("pushToast(errorMessage(error, 'Could not delete the image.'), 'error')",
         "pushToast(errorMessage(error, t('gallery.deleteFailed')), 'error')"),
        ("{errorMessage(gallery.error, 'The gallery could not be loaded.')}",
         "{errorMessage(gallery.error, t('gallery.loadFailed'))}"),
        ('                        No images yet. Generate one from the chat header or a message.\n',
         "                        {t('gallery.empty')}\n"),
        ("aria-label={image.prompt || 'Open image'}", "aria-label={image.prompt || t('gallery.openImage')}"),
        ("alt={image.prompt || 'Generated image'}", "alt={image.prompt || t('gallery.generatedImage')}"),
        ("{image.prompt || 'No prompt recorded'}", "{image.prompt || t('gallery.noPrompt')}"),
        ('                                            title="Download"', "                                            title={t('gallery.download')}"),
        ('                                            aria-label="Download image"', "                                            aria-label={t('gallery.downloadImage')}"),
        ('                                            title="Insert into chat"', "                                            title={t('gallery.insert')}"),
        ('                                            aria-label="Insert into chat"', "                                            aria-label={t('gallery.insert')}"),
        ('                                            title="Delete"', "                                            title={t('gallery.delete')}"),
        ('                                            aria-label="Delete image"', "                                            aria-label={t('gallery.deleteImage')}"),
        ("                prompt: image.prompt || 'Generated image',", "                prompt: image.prompt || t('gallery.generatedImage'),"),
    ],
)
ensure_hook(B + 'ImageGalleryDialog.tsx', '    const pushToast = useAppStore((state) => state.pushToast);')
print('done')
