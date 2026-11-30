import type { GeneratedImage } from '@catcup/shared';
import { Copy, Download, ImagePlus, Send, Sparkles, UserRound, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../hooks/data';
import {
    type ImageChatTarget,
    imageScope,
    useAttachImage,
    useDraftImagePrompt,
    useGenerateImage,
    useSetPortrait,
} from '../hooks/useImages';
import { useI18n } from '../i18n/I18nProvider';
import { galleryImageUrl } from '../lib/api';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
import { Spinner } from './Spinner';

interface ImageGenerationDialogProps {
    target: ImageChatTarget;
    /** When opened from a message's "Illustrate" action, draft up to it. */
    messageIndex?: number;
    onClose: () => void;
}

/**
 * Generate one illustration, preview it, and optionally post it to the chat.
 *
 * Generation and attachment are separate server calls so a discarded preview
 * still stays in the gallery instead of creating a chat message nobody wants.
 */
export function ImageGenerationDialog({ target, messageIndex, onClose }: ImageGenerationDialogProps) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settings = useSettings().data;
    const pushToast = useAppStore((state) => state.pushToast);
    const draftPrompt = useDraftImagePrompt();
    const generateImage = useGenerateImage();
    const attachImage = useAttachImage(target);
    const setPortrait = useSetPortrait();

    const [prompt, setPrompt] = useState('');
    const [image, setImage] = useState<GeneratedImage | null>(null);
    const [confirmPortrait, setConfirmPortrait] = useState(false);

    const enabled = settings?.imageGeneration.enabled ?? false;
    const busy = draftPrompt.isPending || generateImage.isPending || attachImage.isPending || setPortrait.isPending;

    // A portrait is a property of the character, not of a group chat.
    const canSetPortrait = target.kind === 'character';

    const scope = imageScope(target);

    const handleDraft = async () => {
        try {
            const text = await draftPrompt.mutateAsync({
                ...scope,
                chatId: target.chatId,
                ...(messageIndex === undefined ? {} : { messageIndex }),
            });
            setPrompt(text);
        } catch (error) {
            pushErrorToast('imageGenerate.draftFailed', error);
        }
    };

    const handleGenerate = async () => {
        const trimmed = prompt.trim();
        if (!trimmed) {
            pushToast(t('imageGenerate.emptyPrompt'), 'info');
            return;
        }
        try {
            setImage(await generateImage.mutateAsync({ ...scope, prompt: trimmed }));
        } catch (error) {
            pushErrorToast('imageGenerate.generateFailed', error);
        }
    };

    const handleAttach = async () => {
        if (!image) {
            return;
        }
        try {
            await attachImage.mutateAsync({
                ...scope,
                chatId: target.chatId,
                file: image.file,
                prompt: prompt.trim() || image.prompt,
            });
            pushToast(t('imageGenerate.attached'), 'success');
            onClose();
        } catch (error) {
            pushErrorToast('imageGenerate.attachFailed', error);
        }
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(prompt.trim());
            pushToast(t('imageGenerate.copied'), 'success');
        } catch {
            // Clipboard access is denied over plain-HTTP LAN, which is not a
            // reason to lose the prompt: it is selected and visible already.
            pushToast(t('imageGenerate.copyFailed'), 'error');
        }
    };

    const handlePortrait = async () => {
        if (!image || target.kind !== 'character') {
            return;
        }
        try {
            await setPortrait.mutateAsync({ characterId: target.id, file: image.file });
            pushToast(t('imageGenerate.portraitSet', { name: target.name }), 'success');
            setConfirmPortrait(false);
            onClose();
        } catch (error) {
            pushErrorToast('imageGenerate.portraitFailed', error);
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title={t('imageGenerate.title', { name: target.name })}
            widthClassName="max-w-2xl"
        >
            <div className="space-y-5 p-5">
                {!enabled ? (
                    <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-sm text-parchment-dim">
                        {t('imageGenerate.noBackend')}
                    </p>
                ) : null}

                <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="label-text" htmlFor="image-prompt">
                            {t('imageGenerate.prompt')}
                        </label>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => void handleDraft()}
                                // Drafting is a chat-model call, so it does not
                                // depend on the image backend.
                                disabled={busy}
                                title={t('imageGenerate.draftHint')}
                            >
                                {draftPrompt.isPending ? <Spinner size={13} /> : <Sparkles size={13} />}
                                {t('imageGenerate.draftFromChat')}
                            </button>
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => void handleCopy()}
                                disabled={!prompt.trim()}
                                title={t('imageGenerate.copyHint')}
                            >
                                <Copy size={13} />
                                {t('imageGenerate.copy')}
                            </button>
                        </div>
                    </div>
                    <textarea
                        id="image-prompt"
                        className="input-shell min-h-28 w-full resize-y"
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        placeholder={t('imageGenerate.promptPlaceholder')}
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">{t('imageGenerate.prefixHint')}</p>
                </div>

                {image ? (
                    <div className="space-y-3 rounded-xl border border-line-soft bg-ink-soft/50 p-3">
                        <img
                            src={galleryImageUrl(image.url)}
                            alt={image.prompt}
                            className="mx-auto max-h-[45dvh] w-auto rounded-lg object-contain"
                        />
                        <p className="text-xs leading-relaxed text-muted">{image.prompt}</p>
                        <div className="flex flex-wrap justify-end gap-2">
                            <a
                                className="btn-ghost"
                                href={galleryImageUrl(image.url)}
                                download={image.file}
                                target="_blank"
                                rel="noreferrer"
                            >
                                <Download size={14} />
                                {t('imageGenerate.download')}
                            </a>
                            <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => void handleGenerate()}
                                disabled={busy}
                            >
                                {generateImage.isPending ? <Spinner size={14} /> : <WandSparkles size={14} />}
                                {t('imageGenerate.regenerate')}
                            </button>
                            {canSetPortrait ? (
                                <button
                                    type="button"
                                    className="btn-ghost"
                                    onClick={() => setConfirmPortrait(true)}
                                    disabled={busy}
                                    title={t('imageGenerate.useAsPortraitHint', { name: target.name })}
                                >
                                    <UserRound size={14} />
                                    {t('imageGenerate.useAsPortrait')}
                                </button>
                            ) : null}
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={() => void handleAttach()}
                                disabled={busy}
                            >
                                {attachImage.isPending ? <Spinner size={14} /> : <Send size={14} />}
                                {t('imageGenerate.insertIntoChat')}
                            </button>
                        </div>
                    </div>
                ) : (
                    <button
                        type="button"
                        className="btn-primary w-full"
                        onClick={() => void handleGenerate()}
                        disabled={!enabled || busy}
                    >
                        {generateImage.isPending ? <Spinner size={15} /> : <ImagePlus size={15} />}
                        {t('imageGenerate.generateImage')}
                    </button>
                )}

                <p className="text-footnote leading-relaxed text-muted">{t('imageGenerate.galleryHint')}</p>
            </div>

            <ConfirmDialog
                open={confirmPortrait}
                title={t('imageGenerate.portraitConfirmTitle', { name: target.name })}
                description={
                    <span>
                        {t('imageGenerate.portraitConfirmBody')}
                        <strong className="mt-1 block text-parchment">
                            {t('imageGenerate.portraitConfirmWarning')}
                        </strong>
                        {t('imageGenerate.portraitConfirmRewrite')}
                    </span>
                }
                confirmLabel={t('imageGenerate.useAsPortrait')}
                tone="danger"
                busy={setPortrait.isPending}
                onConfirm={() => void handlePortrait()}
                onCancel={() => setConfirmPortrait(false)}
            />
        </Modal>
    );
}
