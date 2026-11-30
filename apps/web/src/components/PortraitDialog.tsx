import type { GeneratedImage } from '@catcup/shared';
import { Copy, ImagePlus, UserRound, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../hooks/data';
import { useDraftPortraitPrompt, useGenerateImage, useSetPortrait } from '../hooks/useImages';
import { useI18n } from '../i18n/I18nProvider';
import { galleryImageUrl } from '../lib/api';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
import { Spinner } from './Spinner';

interface PortraitDialogProps {
    characterId: string;
    characterName: string;
    onClose: () => void;
}

/**
 * Give a character a picture, starting from the card rather than from a chat.
 *
 * This is deliberately separate from `ImageGenerationDialog`: that one illustrates
 * a moment in a conversation, while a portrait is a property of the character and
 * must work for a card that has never been spoken to — a distilled cast member is
 * exactly that.
 *
 * With no image backend the dialog still does its most useful half. Drafting is a
 * chat-model call, so the prompt appears and can be copied into any image tool;
 * only the generate and use buttons need a backend.
 */
export function PortraitDialog({ characterId, characterName, onClose }: PortraitDialogProps) {
    const settings = useSettings().data;
    const pushToast = useAppStore((state) => state.pushToast);
    const draftPortrait = useDraftPortraitPrompt();
    const generateImage = useGenerateImage();
    const setPortrait = useSetPortrait();
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();

    const [prompt, setPrompt] = useState('');
    const [image, setImage] = useState<GeneratedImage | null>(null);
    const [confirm, setConfirm] = useState(false);

    const enabled = settings?.imageGeneration.enabled ?? false;
    const busy = draftPortrait.isPending || generateImage.isPending || setPortrait.isPending;

    const handleDraft = async () => {
        try {
            setPrompt(await draftPortrait.mutateAsync(characterId));
        } catch (error) {
            pushErrorToast('portrait.draftFailed', error);
        }
    };

    const handleGenerate = async () => {
        const trimmed = prompt.trim();
        if (!trimmed) {
            pushToast(t('portrait.emptyPrompt'), 'info');
            return;
        }
        try {
            setImage(await generateImage.mutateAsync({ characterId, prompt: trimmed }));
        } catch (error) {
            pushErrorToast('portrait.generateFailed', error);
        }
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(prompt.trim());
            pushToast(t('portrait.copied'), 'success');
        } catch {
            pushToast(t('portrait.copyFailed'), 'error');
        }
    };

    const handleApply = async () => {
        if (!image) {
            return;
        }
        try {
            await setPortrait.mutateAsync({ characterId, file: image.file });
            pushToast(t('portrait.set', { name: characterName }), 'success');
            setConfirm(false);
            onClose();
        } catch (error) {
            pushErrorToast('portrait.setFailed', error);
        }
    };

    return (
        <Modal open onClose={onClose} title={t('portrait.title', { name: characterName })} widthClassName="max-w-2xl">
            <div className="space-y-4 p-5">
                {!enabled ? (
                    <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-sm text-parchment-dim">
                        {t('portrait.noBackend')}
                    </p>
                ) : null}

                <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="label-text">{t('portrait.prompt')}</span>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => void handleDraft()}
                                disabled={busy}
                                title={t('portrait.draftHint')}
                            >
                                {draftPortrait.isPending ? <Spinner size={13} /> : <WandSparkles size={13} />}
                                {t('portrait.draftFromCard')}
                            </button>
                            <button
                                type="button"
                                className="btn-ghost px-2 py-1 text-xs"
                                onClick={() => void handleCopy()}
                                disabled={!prompt.trim()}
                                title={t('portrait.copyHint')}
                            >
                                <Copy size={13} />
                                {t('portrait.copy')}
                            </button>
                        </div>
                    </div>
                    <textarea
                        className="input-shell min-h-28 w-full resize-y"
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        placeholder={t('portrait.promptPlaceholder')}
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">{t('portrait.promptHint')}</p>
                </div>

                {image ? (
                    <div className="space-y-3 rounded-xl border border-line-soft bg-ink-soft/50 p-3">
                        <img
                            src={galleryImageUrl(image.url)}
                            alt={image.prompt}
                            className="mx-auto max-h-[45dvh] w-auto rounded-lg object-contain"
                        />
                        <div className="flex flex-wrap justify-end gap-2">
                            <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => void handleGenerate()}
                                disabled={busy}
                            >
                                {generateImage.isPending ? <Spinner size={14} /> : <WandSparkles size={14} />}
                                {t('imageGenerate.regenerate')}
                            </button>
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={() => setConfirm(true)}
                                disabled={busy}
                            >
                                <UserRound size={14} />
                                {t('portrait.useAsPortrait')}
                            </button>
                        </div>
                    </div>
                ) : (
                    <button
                        type="button"
                        className="btn-primary w-full"
                        onClick={() => void handleGenerate()}
                        disabled={!enabled || busy || !prompt.trim()}
                    >
                        {generateImage.isPending ? <Spinner size={15} /> : <ImagePlus size={15} />}
                        {t('portrait.generate')}
                    </button>
                )}
            </div>

            <ConfirmDialog
                open={confirm}
                title={t('portrait.confirmTitle', { name: characterName })}
                description={
                    <span>
                        {t('portrait.confirmBody')}
                        <strong className="mt-1 block text-parchment">
                            {t('imageGenerate.portraitConfirmWarning')}
                        </strong>
                        {t('imageGenerate.portraitConfirmRewrite')}
                    </span>
                }
                confirmLabel={t('portrait.useAsPortrait')}
                tone="danger"
                busy={setPortrait.isPending}
                onConfirm={() => void handleApply()}
                onCancel={() => setConfirm(false)}
            />
        </Modal>
    );
}
