"""PortraitDialog: draft a portrait from a card and set it."""

PATH = 'apps/web/src/components/PortraitDialog.tsx'

pairs = [
    (
        """import { useSettings } from '../hooks/data';
import { useDraftPortraitPrompt, useGenerateImage, useSetPortrait } from '../hooks/useImages';
import { galleryImageUrl } from '../lib/api';""",
        """import { useI18n } from '../i18n/I18nProvider';
import { useSettings } from '../hooks/data';
import { useDraftPortraitPrompt, useGenerateImage, useSetPortrait } from '../hooks/useImages';
import { galleryImageUrl } from '../lib/api';
import { useErrorToast } from '../lib/toast';""",
    ),
    (
        """    const setPortrait = useSetPortrait();""",
        """    const setPortrait = useSetPortrait();
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();""",
    ),
    (
        """function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

""",
        '',
    ),
    (
        """            pushToast(errorMessage(error, 'Could not draft a portrait prompt.'), 'error');""",
        """            pushErrorToast('portrait.draftFailed', error);""",
    ),
    (
        """            pushToast('Draft or describe the portrait first.', 'info');""",
        """            pushToast(t('portrait.emptyPrompt'), 'info');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not generate the image.'), 'error');""",
        """            pushErrorToast('portrait.generateFailed', error);""",
    ),
    (
        """            pushToast('Prompt copied.', 'success');""",
        """            pushToast(t('portrait.copied'), 'success');""",
    ),
    (
        """            pushToast('Could not copy. Select the text and copy it yourself.', 'error');""",
        """            pushToast(t('portrait.copyFailed'), 'error');""",
    ),
    (
        """            pushToast(`${characterName} has a new portrait.`, 'success');""",
        """            pushToast(t('portrait.set', { name: characterName }), 'success');""",
    ),
    (
        """            pushToast(errorMessage(error, 'Could not set the portrait.'), 'error');""",
        """            pushErrorToast('portrait.setFailed', error);""",
    ),
    (
        """        <Modal open onClose={onClose} title={`Portrait of ${characterName}`} widthClassName="max-w-2xl">""",
        """        <Modal
            open
            onClose={onClose}
            title={t('portrait.title', { name: characterName })}
            widthClassName="max-w-2xl"
        >""",
    ),
    (
        """                    <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-sm text-parchment-dim">
                        No image backend is set up. The prompt below still works — copy it into your own image tool, or
                        enable one in Settings → Images.
                    </p>""",
        """                    <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-sm text-parchment-dim">
                        {t('portrait.noBackend')}
                    </p>""",
    ),
    (
        """                        <span className="label-text">Prompt</span>""",
        """                        <span className="label-text">{t('portrait.prompt')}</span>""",
    ),
    (
        """                                title="Describe this character's appearance from their card"
                            >
                                {draftPortrait.isPending ? <Spinner size={13} /> : <WandSparkles size={13} />}
                                Draft from card""",
        """                                title={t('portrait.draftHint')}
                            >
                                {draftPortrait.isPending ? <Spinner size={13} /> : <WandSparkles size={13} />}
                                {t('portrait.draftFromCard')}""",
    ),
    (
        """                                title="Copy the prompt to use in another image tool"
                            >
                                <Copy size={13} />
                                Copy""",
        """                                title={t('portrait.copyHint')}
                            >
                                <Copy size={13} />
                                {t('portrait.copy')}""",
    ),
    (
        """                        placeholder="Appearance, build, face, hair, clothing, expression…\"""",
        """                        placeholder={t('portrait.promptPlaceholder')}""",
    ),
    (
        """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        Built from the card's description and personality, not from a chat — so it works before the
                        character has said anything.
                    </p>""",
        """                    <p className="mt-1 text-footnote leading-relaxed text-muted">{t('portrait.promptHint')}</p>""",
    ),
    (
        """                                {generateImage.isPending ? <Spinner size={14} /> : <WandSparkles size={14} />}
                                Regenerate""",
        """                                {generateImage.isPending ? <Spinner size={14} /> : <WandSparkles size={14} />}
                                {t('imageGenerate.regenerate')}""",
    ),
    (
        """                                <UserRound size={14} />
                                Use as portrait
                            </button>""",
        """                                <UserRound size={14} />
                                {t('portrait.useAsPortrait')}
                            </button>""",
    ),
    (
        """                        {generateImage.isPending ? <Spinner size={15} /> : <ImagePlus size={15} />}
                        Generate portrait""",
        """                        {generateImage.isPending ? <Spinner size={15} /> : <ImagePlus size={15} />}
                        {t('portrait.generate')}""",
    ),
    (
        """                title={`Make this ${characterName}'s portrait?`}
                description={
                    <span>
                        It appears in the library and in every chat.
                        <strong className="mt-1 block text-parchment">The previous picture is not kept.</strong>A
                        card&apos;s picture and its data are one file, so this rewrites the card — the text fields are
                        untouched.
                    </span>
                }
                confirmLabel="Use as portrait\"""",
        """                title={t('portrait.confirmTitle', { name: characterName })}
                description={
                    <span>
                        {t('portrait.confirmBody')}
                        <strong className="mt-1 block text-parchment">{t('imageGenerate.portraitConfirmWarning')}</strong>
                        {t('imageGenerate.portraitConfirmRewrite')}
                    </span>
                }
                confirmLabel={t('portrait.useAsPortrait')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:70])
    source = source.replace(old, new, 1)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
