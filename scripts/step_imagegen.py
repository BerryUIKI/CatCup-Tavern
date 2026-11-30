"""ImageGenerationDialog: draft a prompt, generate, and post it to the chat."""

import deck

PATH = 'apps/web/src/components/ImageGenerationDialog.tsx'

deck.add(
    'imageGenerate',
    [
        ('title', 'Illustrate {name}'),
        ('emptyPrompt', 'Describe the image first, or draft a prompt from the chat.'),
        ('draftFailed', 'Could not draft an image prompt.'),
        ('generateFailed', 'Could not generate the image.'),
        ('attached', 'The image was added to the chat.'),
        ('attachFailed', 'Could not add the image to the chat.'),
        ('copied', 'Prompt copied.'),
        ('copyFailed', 'Could not copy. Select the text and copy it yourself.'),
        ('portraitSet', '{name} has a new portrait.'),
        ('portraitFailed', 'Could not set the portrait.'),
        (
            'noBackend',
            'No image backend is set up. Drafting a prompt still works — copy it into your own image tool, or enable one in Settings → Images to generate here.',
        ),
        ('prompt', 'Prompt'),
        ('draftFromChat', 'Draft from chat'),
        ('draftHint', 'Ask the active chat model for a prompt from the recent messages'),
        ('copy', 'Copy'),
        ('copyHint', 'Copy the prompt to use in another image tool'),
        ('promptPlaceholder', 'A knight in a candle-lit tavern, rain at the window…'),
        ('prefixHint', 'The configured prompt prefix is added automatically. Editing the prompt after a draft is encouraged.'),
        ('download', 'Download'),
        ('regenerate', 'Regenerate'),
        ('useAsPortrait', 'Use as portrait'),
        ('useAsPortraitHint', 'Make this image {name}’s portrait'),
        ('insertIntoChat', 'Insert into chat'),
        ('generateImage', 'Generate image'),
        ('galleryHint', 'Generated images stay in the gallery even when you close this window without inserting them.'),
        ('portraitConfirmTitle', 'Make this {name}’s portrait?'),
        (
            'portraitConfirmBody',
            'The image becomes the character’s picture, so it appears in the library and every chat.',
        ),
        ('portraitConfirmWarning', 'The previous picture is not kept.'),
        (
            'portraitConfirmRewrite',
            'A card’s picture and its data are one file, so this rewrites the card — the text fields are untouched.',
        ),
    ],
    [
        ('title', '为 {name} 配图'),
        ('emptyPrompt', '先描述这张图，或者从聊天里起草一段提示词。'),
        ('draftFailed', '无法起草图像提示词。'),
        ('generateFailed', '无法生成图片。'),
        ('attached', '图片已加入聊天。'),
        ('attachFailed', '无法把图片加入聊天。'),
        ('copied', '提示词已复制。'),
        ('copyFailed', '无法复制。请选中文字自己复制。'),
        ('portraitSet', '{name} 换上了新的头像。'),
        ('portraitFailed', '无法设置头像。'),
        (
            'noBackend',
            '还没有配置图像后端。起草提示词仍然可用——把它复制到你自己的绘图工具里，或者在「设置 → 图像」中启用一个后端，就能在这里直接生成。',
        ),
        ('prompt', '提示词'),
        ('draftFromChat', '从聊天起草'),
        ('draftHint', '让当前聊天模型根据最近的消息起草一段提示词'),
        ('copy', '复制'),
        ('copyHint', '复制提示词，拿到其他绘图工具里使用'),
        ('promptPlaceholder', '一位骑士坐在烛光下的酒馆里，窗外下着雨…'),
        ('prefixHint', '配置好的提示词前缀会自动加上。起草之后再改动提示词是鼓励的做法。'),
        ('download', '下载'),
        ('regenerate', '重新生成'),
        ('useAsPortrait', '设为头像'),
        ('useAsPortraitHint', '把这幅图设为 {name} 的头像'),
        ('insertIntoChat', '插入聊天'),
        ('generateImage', '生成图片'),
        ('galleryHint', '即使你关闭这个窗口而没有插入，生成的图片也会留在画廊里。'),
        ('portraitConfirmTitle', '把这张图设为 {name} 的头像？'),
        ('portraitConfirmBody', '这张图会成为角色的图片，出现在角色库和每一个聊天里。'),
        ('portraitConfirmWarning', '上一张图片不会被保留。'),
        (
            'portraitConfirmRewrite',
            '角色卡的图片和数据在同一个文件里，所以这会重写整张卡——其中的文字字段不受影响。',
        ),
    ],
)

deck.patch(
    PATH,
    [
        (
            """import { useSettings } from '../hooks/data';""",
            """import { useI18n } from '../i18n/I18nProvider';
import { useSettings } from '../hooks/data';""",
        ),
        (
            """    const settings = useSettings().data;
    const pushToast = useAppStore((state) => state.pushToast);""",
            """    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settings = useSettings().data;
    const pushToast = useAppStore((state) => state.pushToast);""",
        ),
        (
            """import { galleryImageUrl } from '../lib/api';
import { useAppStore } from '../store/app';""",
            """import { galleryImageUrl } from '../lib/api';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';""",
        ),
        (
            """            pushToast(errorMessage(error, 'Could not draft an image prompt.'), 'error');""",
            """            pushErrorToast('imageGenerate.draftFailed', error);""",
        ),
        (
            """            pushToast('Describe the image first, or draft a prompt from the chat.', 'info');""",
            """            pushToast(t('imageGenerate.emptyPrompt'), 'info');""",
        ),
        (
            """            pushToast(errorMessage(error, 'Could not generate the image.'), 'error');""",
            """            pushErrorToast('imageGenerate.generateFailed', error);""",
        ),
        (
            """            pushToast('The image was added to the chat.', 'success');""",
            """            pushToast(t('imageGenerate.attached'), 'success');""",
        ),
        (
            """            pushToast(errorMessage(error, 'Could not add the image to the chat.'), 'error');""",
            """            pushErrorToast('imageGenerate.attachFailed', error);""",
        ),
        (
            """            pushToast('Prompt copied.', 'success');""",
            """            pushToast(t('imageGenerate.copied'), 'success');""",
        ),
        (
            """            pushToast('Could not copy. Select the text and copy it yourself.', 'error');""",
            """            pushToast(t('imageGenerate.copyFailed'), 'error');""",
        ),
        (
            """            pushToast(`${target.name} has a new portrait.`, 'success');""",
            """            pushToast(t('imageGenerate.portraitSet', { name: target.name }), 'success');""",
        ),
        (
            """            pushToast(errorMessage(error, 'Could not set the portrait.'), 'error');""",
            """            pushErrorToast('imageGenerate.portraitFailed', error);""",
        ),
        (
            """        <Modal open onClose={onClose} title={`Illustrate ${target.name}`} widthClassName="max-w-2xl">""",
            """        <Modal
            open
            onClose={onClose}
            title={t('imageGenerate.title', { name: target.name })}
            widthClassName="max-w-2xl"
        >""",
        ),
        (
            """                    <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-sm text-parchment-dim">
                        No image backend is set up. Drafting a prompt still works — copy it into your own image tool, or
                        enable one in Settings → Images to generate here.
                    </p>""",
            """                    <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-sm text-parchment-dim">
                        {t('imageGenerate.noBackend')}
                    </p>""",
        ),
        (
            """                            Prompt
                        </label>""",
            """                            {t('imageGenerate.prompt')}
                        </label>""",
        ),
        (
            """                                title="Ask the active chat model for a prompt from the recent messages"
                            >
                                {draftPrompt.isPending ? <Spinner size={13} /> : <Sparkles size={13} />}
                                Draft from chat""",
            """                                title={t('imageGenerate.draftHint')}
                            >
                                {draftPrompt.isPending ? <Spinner size={13} /> : <Sparkles size={13} />}
                                {t('imageGenerate.draftFromChat')}""",
        ),
        (
            """                                title="Copy the prompt to use in another image tool"
                            >
                                <Copy size={13} />
                                Copy""",
            """                                title={t('imageGenerate.copyHint')}
                            >
                                <Copy size={13} />
                                {t('imageGenerate.copy')}""",
        ),
        (
            """                        placeholder="A knight in a candle-lit tavern, rain at the window…\"""",
            """                        placeholder={t('imageGenerate.promptPlaceholder')}""",
        ),
        (
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        The configured prompt prefix is added automatically. Editing the prompt after a draft is
                        encouraged.
                    </p>""",
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {t('imageGenerate.prefixHint')}
                    </p>""",
        ),
        (
            """                                <Download size={14} />
                                Download""",
            """                                <Download size={14} />
                                {t('imageGenerate.download')}""",
        ),
        (
            """                                Regenerate""",
            """                                {t('imageGenerate.regenerate')}""",
        ),
        (
            """                                    title={`Make this image ${target.name}'s portrait`}
                                >
                                    <UserRound size={14} />
                                    Use as portrait""",
            """                                    title={t('imageGenerate.useAsPortraitHint', { name: target.name })}
                                >
                                    <UserRound size={14} />
                                    {t('imageGenerate.useAsPortrait')}""",
        ),
        (
            """                                Insert into chat""",
            """                                {t('imageGenerate.insertIntoChat')}""",
        ),
        (
            """                        Generate image""",
            """                        {t('imageGenerate.generateImage')}""",
        ),
        (
            """                <p className="text-footnote leading-relaxed text-muted">
                    Generated images stay in the gallery even when you close this window without inserting them.
                </p>""",
            """                <p className="text-footnote leading-relaxed text-muted">{t('imageGenerate.galleryHint')}</p>""",
        ),
        (
            """                title={`Make this ${target.name}'s portrait?`}
                description={
                    <span>
                        The image becomes the character&apos;s picture, so it appears in the library and every chat.
                        <strong className="mt-1 block text-parchment">The previous picture is not kept.</strong>A card's
                        picture and its data are one file, so this rewrites the card — the text fields are untouched.
                    </span>
                }
                confirmLabel="Use as portrait\"""",
            """                title={t('imageGenerate.portraitConfirmTitle', { name: target.name })}
                description={
                    <span>
                        {t('imageGenerate.portraitConfirmBody')}
                        <strong className="mt-1 block text-parchment">{t('imageGenerate.portraitConfirmWarning')}</strong>
                        {t('imageGenerate.portraitConfirmRewrite')}
                    </span>
                }
                confirmLabel={t('imageGenerate.useAsPortrait')}""",
        ),
        (
            """function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

""",
            '',
        ),
    ],
)
