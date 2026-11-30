import {
    applyRegexScripts,
    type CharacterDetail,
    type CharacterSummary,
    type ChatMessage,
    type ChatSummary,
    chatPersonaId,
    expectsKey,
    getLatestSummary,
    type Persona,
    prepareSpeechText,
    type QuickReplyAction,
    REGEX_PLACEMENT,
    regexPlacementForMessage,
    resolveModel,
    resolvePersona,
    substituteMacros,
} from '@catcup/shared';
import {
    Brain,
    ChevronDown,
    Clapperboard,
    Eye,
    Gamepad2,
    ImagePlus,
    Images,
    Menu,
    MessageSquarePlus,
    Pencil,
    Play,
    Plus,
    ScrollText,
    Sparkles,
    Trash2,
    TriangleAlert,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    useBranchChat,
    useChat,
    useChatGame,
    useDeleteChat,
    useDeleteMessage,
    useGameSaves,
    useGameTrace,
    useRegexScripts,
    useRenameChat,
    useSetChatPersona,
    useSettings,
    useUpdateMessage,
} from '../hooks/data';
import { useChatActions } from '../hooks/useChatActions';
import { useGeneration } from '../hooks/useGeneration';
import type { ImageChatTarget } from '../hooks/useImages';
import { useImpersonation } from '../hooks/useImpersonation';
import { useFollowTranscript, useStopSpeechOnChatChange, useTranscriptScroll } from '../hooks/useTranscript';
import { useTts } from '../hooks/useTts';
import type { Translator } from '../i18n/I18nProvider';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import { useAppStore } from '../store/app';
import { CharacterAvatar } from './CharacterAvatar';
import { Composer } from './Composer';
import { ConfirmDialog } from './ConfirmDialog';
import { ContextInspector } from './ContextInspector';
import { DirectorPanel } from './DirectorPanel';
import { EmptyState } from './EmptyState';
import { GameBindingDialog } from './GameBindingDialog';
import { GameTracePanel } from './game/Trace';
import { ImageGalleryDialog } from './ImageGalleryDialog';
import { ImageGenerationDialog } from './ImageGenerationDialog';
import { ImageLightbox, type LightboxImage } from './ImageLightbox';
import { MemoryDialog } from './MemoryDialog';
import { MessageBubble, StreamingBubble } from './MessageBubble';
import { QuickReplyBar } from './QuickReplyBar';
import { RenameChatDialog } from './RenameChatDialog';
import { Select } from './Select';
import { Spinner } from './Spinner';
import { ToolsMenu, type ToolsMenuItem } from './ToolsMenu';

interface ChatViewProps {
    character: CharacterSummary | null;
    /** Full card, for macros that refer to fields other than the name. */
    characterDetail: CharacterDetail | null;
    personas: Persona[];
    activePersonaId: string | null;
    chats: ChatSummary[];
    chatsLoading: boolean;
    selectedChatId: string | null;
    onSelectChat: (id: string) => void;
    onNewChat: () => void;
    onSwitchGreeting: () => void;
    creatingChat: boolean;
    /** Opens Settings; `providers` deep-links to the panel the header's pill names. */
    onOpenSettings: (section?: 'providers') => void;
    onOpenSidebar: () => void;
    onOpenLibrary: () => void;
    /** Height of the desktop shell's title bar, which floats over this header. */
    titleBarHeight: number;
}

function findLastAssistantIndex(messages: ChatMessage[]): number {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
        const message = messages[index];
        if (message && !message.is_user && !message.is_system && message.extra?.type !== 'narrator') {
            return index;
        }
    }
    return -1;
}

/** A cheap identity for "did the newest message change?" after a generation. */
function messageSignature(message: ChatMessage | undefined): string {
    return message ? `${message.send_date ?? ''}|${message.mes.length}|${message.mes.slice(-24)}` : '';
}

function subtitleFor(character: CharacterSummary, t: Translator['t']): string {
    if (character.tags.length > 0) {
        return character.tags.slice(0, 3).join(' · ');
    }
    if (character.creator) {
        return t('chatView.byCreator', { creator: character.creator });
    }
    if (character.spec === 'v3') {
        return t('chatView.cardV3');
    }
    if (character.spec === 'v2') {
        return t('chatView.cardV2');
    }
    return t('chatView.cardPlain');
}

export function ChatView({
    character,
    characterDetail,
    personas,
    activePersonaId,
    chats,
    chatsLoading,
    selectedChatId,
    onSelectChat,
    onNewChat,
    onSwitchGreeting,
    creatingChat,
    onOpenSettings,
    onOpenSidebar,
    onOpenLibrary,
    titleBarHeight,
}: ChatViewProps) {
    const { t } = useI18n();
    const pushToast = useAppStore((state) => state.pushToast);
    const chatQuery = useChat(character?.id ?? null, selectedChatId);
    const updateMessageMutation = useUpdateMessage(character?.id ?? null, selectedChatId);
    const deleteMessageMutation = useDeleteMessage(character?.id ?? null, selectedChatId);
    const renameChatMutation = useRenameChat(character?.id ?? null);
    const branchChatMutation = useBranchChat(character?.id ?? null);
    const deleteChatMutation = useDeleteChat(character?.id ?? null);
    // Render-time scripts (`markdownOnly`) transform the display only; the
    // stored message keeps its text, which is what editing edits.
    const regexScripts = useRegexScripts().data?.scripts ?? [];

    // A chat may pin its own persona; otherwise the account default applies.
    const pinnedPersonaId = chatPersonaId(chatQuery.data?.header.chat_metadata);
    const persona = resolvePersona({ personas, activePersonaId }, pinnedPersonaId);

    // Stored messages keep their raw macros, as SillyTavern does; the same
    // expansion the server applies to the prompt is applied here for display.
    const card = characterDetail?.card;
    const chatSummary = getLatestSummary(chatQuery.data?.messages ?? []);
    const macroContext = {
        char: card?.name || character?.name || '',
        user: persona.name,
        description: card?.description ?? '',
        personality: card?.personality ?? '',
        scenario: card?.scenario ?? '',
        ...(chatSummary ? { summary: chatSummary.value } : {}),
    };
    const display = (text: string, isUser: boolean, depth: number, isReasoning = false) =>
        substituteMacros(
            applyRegexScripts(
                regexScripts,
                text,
                isReasoning ? REGEX_PLACEMENT.REASONING : regexPlacementForMessage(isUser),
                { isMarkdown: true, depth },
            ),
            macroContext,
        );
    const setPersona = useSetChatPersona(character?.id ?? null);

    const handlePersonaChange = (personaId: string | null) => {
        if (!selectedChatId) {
            return;
        }
        setPersona.mutate(
            { chatId: selectedChatId, personaId },
            {
                onError: (error) => {
                    pushToast(error instanceof Error ? error.message : 'Could not change the persona.', 'error');
                },
            },
        );
    };

    const [inspectorOpen, setInspectorOpen] = useState(false);
    const [memoryOpen, setMemoryOpen] = useState(false);
    const [directorOpen, setDirectorOpen] = useState(false);
    const [gameOpen, setGameOpen] = useState(false);
    const [traceOpen, setTraceOpen] = useState(false);
    // The header shows which run this chat belongs to, so the binding is
    // visible without opening a menu — but it is only fetched for a chat that
    // exists, and a chat with no game costs one small request.
    const chatGame = useChatGame(character ? { kind: 'character', characterId: character.id } : null, selectedChatId);
    // The run list is only needed to put a name on the header pill; the query is
    // shared with the Games tab, so this costs one request across both.
    const gameSaves = useGameSaves();
    const trace = useGameTrace({ kind: 'character', characterId: character?.id ?? '' }, selectedChatId, traceOpen);
    const boundGameId = chatGame.data?.game?.gameId ?? null;
    const [imageDialog, setImageDialog] = useState<{ messageIndex?: number } | null>(null);
    const [galleryOpen, setGalleryOpen] = useState(false);
    const [lightbox, setLightbox] = useState<LightboxImage | null>(null);
    const [draft, setDraft] = useState('');
    const [focusRequest, setFocusRequest] = useState(0);
    // A quick reply result arrives after a round trip; read the latest draft
    // instead of the one captured when the button was clicked.
    const draftRef = useRef(draft);
    useEffect(() => {
        draftRef.current = draft;
    }, [draft]);

    // A quick reply can leave text in the box; switching chats starts fresh.
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a different chat should clear the draft
    useEffect(() => {
        setDraft('');
        setImageDialog(null);
        setGalleryOpen(false);
    }, [selectedChatId]);

    const { ref: scrollRef, scrollToBottom } = useTranscriptScroll();

    const generation = useGeneration(
        character?.id ? { kind: 'character', characterId: character.id } : null,
        selectedChatId,
        () => scrollToBottom(true),
    );
    const tts = useTts();
    useStopSpeechOnChatChange(selectedChatId, tts.stop);

    const chatActions = useChatActions({
        chatId: selectedChatId,
        // `useRenameChat` resolves to the chat; the hook wants only its id.
        renameChat: async (variables) => ({ chatId: (await renameChatMutation.mutateAsync(variables)).chatId }),
        deleteChat: (chatId) => deleteChatMutation.mutateAsync(chatId),
        // A rename moves the file, so the id changes and the view has to follow it.
        onRenamed: (chatId) => onSelectChat(chatId),
        busy: renameChatMutation.isPending || deleteChatMutation.isPending,
    });
    const impersonation = useImpersonation({
        characterId: character?.id ?? null,
        chatId: selectedChatId,
        onDraft: setDraft,
    });
    // One strip for both kinds of generation failure, so a failed impersonation
    // is not silent.
    const composerError = impersonation.error ?? generation.error;
    const dismissComposerError = impersonation.error ? impersonation.clearError : generation.clearError;
    const settingsData = useSettings().data;
    const imageEnabled = settingsData?.imageGeneration.enabled ?? false;
    const imageTarget: ImageChatTarget | null =
        character && selectedChatId
            ? { kind: 'character', id: character.id, chatId: selectedChatId, name: character.name }
            : null;

    const messages = chatQuery.data?.messages ?? [];
    const lastAssistantIndex = findLastAssistantIndex(messages);
    const lastMessage = messages[messages.length - 1];
    const hideLastAssistant =
        generation.streaming &&
        generation.action === 'regenerate' &&
        lastMessage !== undefined &&
        !lastMessage.is_user &&
        !lastMessage.is_system &&
        lastMessage.extra?.type !== 'narrator';
    const visibleMessages = hideLastAssistant ? messages.slice(0, -1) : messages;

    const optimisticMessage: ChatMessage | null = generation.optimisticUser
        ? {
              name: persona.name,
              is_user: true,
              mes: generation.optimisticUser,
              extra: {},
          }
        : null;

    useFollowTranscript(scrollToBottom, {
        chatId: selectedChatId,
        messageCount: messages.length,
        optimisticUser: generation.optimisticUser,
        assistantText: generation.assistantText,
        reasoningText: generation.reasoningText,
        streaming: generation.streaming,
    });

    // biome-ignore lint/correctness/useExhaustiveDependencies: speak once per completed reply
    useEffect(() => {
        const reply = generation.lastReply;
        if (!reply || generation.replySequence === 0) {
            return;
        }
        if (!tts.enabled || !tts.autoplay) {
            return;
        }
        if (reply.extra?.stopped || reply.is_user || reply.is_system || reply.extra?.type === 'narrator') {
            return;
        }
        const text = prepareSpeechText(display(reply.mes, false, 0), {
            skipCodeBlocks: tts.settings?.skipCodeBlocks,
            stripTags: tts.settings?.stripTags,
            stripAsterisks: tts.settings?.stripAsterisks,
        });
        if (text) {
            void tts.speak(messageSignature(reply), text, tts.voiceFor(character?.id));
        }
    }, [generation.replySequence]);

    // The greeting picker replaces the first message in place, without a chat
    // switch; silence the old opening when that happens.
    // biome-ignore lint/correctness/useExhaustiveDependencies: only the first message's text matters here
    useEffect(() => {
        tts.stop();
    }, [messages[0]?.mes]);

    const handleSend = (text: string) => {
        if (!selectedChatId) {
            return;
        }
        tts.stop();
        void generation.start('send', text);
    };

    const handleQuickReplyInput = (action: Extract<QuickReplyAction, { type: 'input' }>) => {
        const current = draftRef.current;
        let text = action.text;
        if (action.inject) {
            text = action.placeBefore
                ? [action.text, current].filter(Boolean).join(' ')
                : [current, action.text].filter(Boolean).join(' ');
        }
        if (!action.submit) {
            setDraft(text);
            setFocusRequest((current) => current + 1);
            return;
        }
        const outgoing = text.trim();
        setDraft('');
        if (outgoing) {
            tts.stop();
            void generation.start('send', outgoing);
        }
    };

    const handleQuickReplyGenerate = (action: Extract<QuickReplyAction, { type: 'generate' }>) => {
        if (!selectedChatId) {
            return;
        }
        tts.stop();
        void generation.start(action.mode);
    };

    const handleSpeak = (index: number, message: ChatMessage) => {
        const key = messageSignature(message);
        if (tts.speakingKey === key) {
            tts.stop();
            return;
        }
        if (!tts.enabled || !character) {
            return;
        }
        const text = prepareSpeechText(display(message.mes, false, visibleMessages.length - index - 1), {
            skipCodeBlocks: tts.settings?.skipCodeBlocks,
            stripTags: tts.settings?.stripTags,
            stripAsterisks: tts.settings?.stripAsterisks,
        });
        if (!text) {
            pushToast(t('chatView.nothingToSpeak'), 'info');
            return;
        }
        void tts.speak(key, text, tts.voiceFor(character.id, message.extra?.type === 'narrator'));
    };

    const handleRegenerate = () => {
        if (!selectedChatId) {
            return;
        }
        tts.stop();
        void generation.start('regenerate');
    };

    const handleSwipe = (index: number, delta: number) => {
        const message = messages[index];
        if (!message) {
            return;
        }
        const swipes = Array.isArray(message.extra?.swipes)
            ? message.extra.swipes.filter((swipe): swipe is string => typeof swipe === 'string')
            : [];
        const current = typeof message.extra?.swipe_id === 'number' ? message.extra.swipe_id : 0;
        const next = current + delta;
        if (next < 0 || next >= swipes.length) {
            return;
        }
        tts.stop();
        updateMessageMutation.mutate(
            { index, swipeId: next },
            { onError: (error) => pushToast(error.message, 'error') },
        );
    };

    const handleDelete = (index: number) => {
        tts.stop();
        deleteMessageMutation.mutate(index, {
            onSuccess: () => setPendingDelete(null),
            onError: (error) => {
                setPendingDelete(null);
                pushToast(error.message, 'error');
            },
        });
    };

    const handleCopy = (text: string) => {
        void navigator.clipboard
            .writeText(text)
            .then(() => pushToast(t('chatView.copied'), 'success'))
            .catch(() => pushToast(t('chatView.copyFailed'), 'error'));
    };

    const handleContinue = () => {
        if (!selectedChatId) {
            return;
        }
        tts.stop();
        void generation.start('continue');
    };

    const handleEditMessage = (index: number, text: string) => {
        tts.stop();
        updateMessageMutation.mutate(
            { index, message: text },
            { onError: (error) => pushToast(error.message, 'error') },
        );
    };

    const handleBranch = (index: number) => {
        if (!selectedChatId) {
            return;
        }
        branchChatMutation.mutate(
            { chatId: selectedChatId, index },
            {
                onSuccess: (chat) => {
                    onSelectChat(chat.chatId);
                    pushToast(t('chatView.branchCreated'), 'success');
                },
                onError: (error) => pushToast(error.message, 'error'),
            },
        );
    };

    const {
        openRename,
        rename,
        renameOpen,
        renameValue,
        setRenameValue,
        closeRename,
        pendingDelete,
        setPendingDelete,
        deleteCurrentChat,
        disabledReason,
    } = chatActions;
    const actionsDisabled = generation.streaming || updateMessageMutation.isPending || deleteMessageMutation.isPending;

    const provider = settingsData?.providers.find((item) => item.id === settingsData.activeProviderId) ?? null;
    const providerReady = provider ? !expectsKey(provider.kind) || provider.hasKey : false;
    // The model this chat will use: the character's own choice when the
    // provider serves it, otherwise the provider default. The streaming start
    // event reports the same value once a request is under way.
    const characterModel = characterDetail?.model ?? character?.model ?? '';
    const resolvedModel = provider ? resolveModel(provider, characterModel) : null;
    const shownModel = generation.model ?? resolvedModel?.model ?? '';
    // A character pinned to a model this provider does not serve still speaks;
    // saying so is the difference between a substitution and a silent change.
    const modelFallback =
        resolvedModel?.source === 'fallback' && resolvedModel.requested
            ? `${resolvedModel.requested} is not on this provider; using ${resolvedModel.model}.`
            : null;

    const tools: ToolsMenuItem[] = character
        ? [
              {
                  id: 'greeting',
                  label: 'Switch greeting',
                  icon: Sparkles,
                  onSelect: onSwitchGreeting,
                  disabled: !selectedChatId,
                  ...(disabledReason ? { hint: disabledReason } : {}),
              },
              {
                  id: 'rename',
                  label: 'Rename chat',
                  icon: Pencil,
                  onSelect: openRename,
                  disabled: !selectedChatId,
                  ...(disabledReason ? { hint: disabledReason } : {}),
              },
              {
                  id: 'director',
                  label: 'Director',
                  icon: Clapperboard,
                  onSelect: () => setDirectorOpen(true),
                  disabled: !selectedChatId,
                  hint: !selectedChatId ? disabledReason : undefined,
              },
              {
                  id: 'game',
                  label: t('game.binding.title'),
                  icon: Gamepad2,
                  onSelect: () => setGameOpen(true),
                  disabled: !selectedChatId,
                  ...(disabledReason ? { hint: disabledReason } : {}),
              },
              {
                  id: 'game-trace',
                  label: t('game.trace.show'),
                  icon: ScrollText,
                  onSelect: () => setTraceOpen(true),
                  disabled: !selectedChatId,
                  ...(disabledReason ? { hint: disabledReason } : {}),
              },
              {
                  id: 'memory',
                  label: 'Memory',
                  icon: Brain,
                  onSelect: () => setMemoryOpen(true),
                  disabled: !selectedChatId || messages.length === 0,
                  hint: !selectedChatId ? disabledReason : 'This chat has no messages to summarize yet.',
              },
              {
                  id: 'inspect',
                  label: 'Inspect context',
                  icon: Eye,
                  onSelect: () => setInspectorOpen(true),
                  disabled: !selectedChatId,
                  ...(disabledReason ? { hint: disabledReason } : {}),
              },
              {
                  id: 'generate-image',
                  label: 'Generate image',
                  icon: ImagePlus,
                  onSelect: () => setImageDialog({}),
                  disabled: !selectedChatId || !imageEnabled,
                  hint: 'Enable image generation in Settings → Images.',
              },
              {
                  id: 'gallery',
                  label: 'Image gallery',
                  icon: Images,
                  onSelect: () => setGalleryOpen(true),
                  disabled: !imageEnabled,
                  hint: 'Enable image generation in Settings → Images.',
              },
              {
                  id: 'delete-chat',
                  label: 'Delete chat',
                  icon: Trash2,
                  onSelect: () => setPendingDelete({ kind: 'chat' }),
                  disabled: !selectedChatId || deleteChatMutation.isPending,
                  ...(disabledReason ? { hint: disabledReason } : {}),
                  danger: true,
                  separate: true,
              },
          ]
        : [];

    const header = (
        <header
            className="relative z-20 flex shrink-0 items-center gap-3 border-b border-line-soft bg-ink/60 px-3 py-3 backdrop-blur md:px-6"
            style={titleBarHeight > 0 ? { paddingTop: titleBarHeight + 12 } : undefined}
        >
            <button
                type="button"
                className="icon-btn md:hidden"
                onClick={onOpenSidebar}
                aria-label={t('chatView.openLibrary')}
            >
                <Menu size={19} />
            </button>

            {character ? <CharacterAvatar name={character.name} src={character.avatarUrl} size={40} /> : null}

            <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-lg leading-tight text-parchment">
                    {character?.name ?? 'CatCup Tavern'}
                </h2>
                <p className="truncate text-xs text-muted">
                    {character ? subtitleFor(character, t) : t('chatView.chooseCharacter')}
                </p>
            </div>

            {character ? (
                <div className="flex items-center gap-1.5">
                    <div className="hidden sm:block">
                        <Select<string>
                            label={t('chatView.selectChat')}
                            hideLabel
                            size="xs"
                            className="max-w-[190px]"
                            value={selectedChatId ?? ''}
                            onChange={onSelectChat}
                            disabled={chats.length === 0 || chatsLoading}
                            options={chats.map((chat) => ({ value: chat.id, label: chat.title }))}
                            emptyLabel={t('chatView.noChats')}
                            trailingSlot={
                                chatsLoading ? (
                                    <Spinner size={12} className="shrink-0 text-muted" />
                                ) : (
                                    <ChevronDown size={12} className="shrink-0 text-muted" aria-hidden="true" />
                                )
                            }
                        />
                    </div>
                    {personas.length > 1 ? (
                        <Select<string>
                            label={t('chatView.personaForChat')}
                            hideLabel
                            size="xs"
                            className="hidden max-w-[140px] sm:block"
                            value={pinnedPersonaId ?? ''}
                            onChange={(id) => handlePersonaChange(id || null)}
                            disabled={!selectedChatId || setPersona.isPending}
                            options={[
                                {
                                    value: '',
                                    label: t('chatView.personaDefault', {
                                        name:
                                            personas.find((item) => item.id === activePersonaId)?.name ??
                                            personas[0]?.name ??
                                            '',
                                    }),
                                },
                                ...personas.map((item) => ({ value: item.id, label: item.name })),
                            ]}
                        />
                    ) : null}
                    <button
                        type="button"
                        className="icon-btn"
                        onClick={onNewChat}
                        disabled={creatingChat}
                        title={t('chatView.newChat')}
                        aria-label={t('chatView.newChat')}
                    >
                        {creatingChat ? <Spinner size={16} /> : <Plus size={18} />}
                    </button>
                    {provider ? (
                        <button
                            type="button"
                            className="hidden max-w-[170px] items-center gap-1.5 rounded-lg border border-line/70 px-2.5 py-1.5 text-xs transition hover:border-amber/40 hover:text-parchment lg:flex"
                            onClick={() => onOpenSettings('providers')}
                            title={t(providerReady ? 'chatView.providerReady' : 'chatView.providerNeedsKey', {
                                name: provider.name,
                            })}
                        >
                            <span
                                className={
                                    providerReady
                                        ? 'size-1.5 shrink-0 rounded-full bg-sage'
                                        : 'size-1.5 shrink-0 rounded-full bg-amber/80'
                                }
                                aria-hidden="true"
                            />
                            <span className="truncate text-parchment-dim">
                                {provider.name}
                                {shownModel ? ` · ${shownModel}` : ''}
                            </span>
                            {modelFallback ? (
                                <span className="shrink-0 text-amber" title={modelFallback}>
                                    <TriangleAlert size={12} aria-hidden="true" />
                                </span>
                            ) : null}
                            <span className="sr-only">
                                {t(providerReady ? 'chatView.providerReadySr' : 'chatView.providerNeedsKeySr')}
                                {modelFallback ? ` ${modelFallback}` : ''}
                            </span>
                        </button>
                    ) : null}
                    {/* A bound chat says so in the header: the binding is a
                        low-frequency action but a constant fact, and a person
                        should not have to open a menu to know which run their
                        replies are changing. */}
                    {boundGameId ? (
                        <button
                            type="button"
                            className="hidden items-center gap-1 rounded-full border border-amber/30 bg-amber/10 px-2 py-1 text-caption text-amber transition hover:bg-amber/15 sm:flex"
                            onClick={() => setGameOpen(true)}
                            title={t('game.binding.current', {
                                name: gameSaves.data?.saves.find((run) => run.id === boundGameId)?.name ?? boundGameId,
                            })}
                        >
                            <Gamepad2 size={12} aria-hidden="true" />
                            {gameSaves.data?.saves.find((run) => run.id === boundGameId)?.name ??
                                t('game.binding.title')}
                        </button>
                    ) : null}
                    <ToolsMenu items={tools} />
                </div>
            ) : null}
        </header>
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {header}

            <div ref={scrollRef} className="chat-scroll min-h-0 flex-1 overflow-y-auto px-3 py-5 md:px-6">
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
                    {!character ? (
                        <EmptyState
                            image={
                                <img
                                    src="/illustrations/empty-book.png"
                                    alt=""
                                    aria-hidden="true"
                                    draggable={false}
                                    className="w-56"
                                />
                            }
                            title={t('chatView.chairTitle')}
                            description={t('chatView.chairBody')}
                            action={
                                <button type="button" className="btn-ghost" onClick={onOpenLibrary}>
                                    {t('chatView.openLibraryAction')}
                                </button>
                            }
                        />
                    ) : !selectedChatId ? (
                        <EmptyState
                            icon={<Sparkles size={34} className="text-amber/80" />}
                            title={t('chatView.quietTitle')}
                            description={
                                chatsLoading
                                    ? t('chatView.lookingForChats')
                                    : t('chatView.startWith', { name: character.name })
                            }
                            action={
                                <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={onNewChat}
                                    disabled={creatingChat || chatsLoading}
                                >
                                    {creatingChat ? <Spinner size={16} /> : <MessageSquarePlus size={17} />}
                                    {t('chatView.startChat')}
                                </button>
                            }
                        />
                    ) : chatQuery.isLoading ? (
                        <div className="flex justify-center py-20">
                            <Spinner size={22} className="text-muted" />
                        </div>
                    ) : chatQuery.isError ? (
                        <EmptyState
                            icon={<X size={30} className="text-danger" />}
                            title={t('chatView.openFailed')}
                            description={
                                chatQuery.error instanceof Error ? chatQuery.error.message : t('chatView.unknownError')
                            }
                            action={
                                <button type="button" className="btn-ghost" onClick={() => void chatQuery.refetch()}>
                                    {t('chatView.tryAgain')}
                                </button>
                            }
                        />
                    ) : (
                        <>
                            {visibleMessages.length === 0 && !generation.streaming && !optimisticMessage ? (
                                <EmptyState
                                    icon={<Sparkles size={30} className="text-amber/70" />}
                                    title={t('chatView.firstWordTitle')}
                                    description={t('chatView.firstWordBody', { name: character.name })}
                                />
                            ) : null}

                            {visibleMessages.map((message, index) => {
                                const depth = visibleMessages.length - index - 1;
                                return (
                                    <MessageBubble
                                        key={`${message.send_date ?? 'message'}-${message.name}-${message.mes.length}-${message.mes.slice(0, 48)}`}
                                        message={message}
                                        index={index}
                                        characterName={character.name}
                                        avatarUrl={character.avatarUrl}
                                        isLastAssistant={index === lastAssistantIndex}
                                        displayText={display(message.mes, Boolean(message.is_user), depth)}
                                        displayReasoning={
                                            typeof message.extra?.reasoning === 'string'
                                                ? display(message.extra.reasoning, false, depth, true)
                                                : ''
                                        }
                                        disabled={actionsDisabled}
                                        onRegenerate={handleRegenerate}
                                        onDelete={() => setPendingDelete({ kind: 'message', index })}
                                        onCopy={() => handleCopy(message.mes)}
                                        onSwipe={(delta) => handleSwipe(index, delta)}
                                        onEdit={(text) => handleEditMessage(index, text)}
                                        onEditStart={tts.stop}
                                        onBranch={() => handleBranch(index)}
                                        onOpenImage={(url, title) => setLightbox({ url, title })}
                                        // A director option is a shortcut for a line the
                                        // person could have typed, so it goes through the
                                        // same send path rather than a special one.
                                        onChoose={
                                            !message.is_user && !message.is_system
                                                ? (label) => handleSend(label)
                                                : undefined
                                        }
                                        onIllustrate={
                                            imageEnabled &&
                                            !message.is_user &&
                                            !message.is_system &&
                                            message.extra?.type !== 'narrator'
                                                ? () => setImageDialog({ messageIndex: index })
                                                : undefined
                                        }
                                        onSpeak={
                                            tts.enabled && !message.is_user && !message.is_system
                                                ? () => handleSpeak(index, message)
                                                : undefined
                                        }
                                        speaking={tts.speakingKey === messageSignature(message)}
                                    />
                                );
                            })}

                            {optimisticMessage ? (
                                <MessageBubble
                                    message={optimisticMessage}
                                    index={messages.length}
                                    characterName={character.name}
                                    avatarUrl={character.avatarUrl}
                                    isLastAssistant={false}
                                    displayText={display(optimisticMessage.mes, true, 0)}
                                    disabled
                                    onCopy={() => handleCopy(optimisticMessage.mes)}
                                />
                            ) : null}

                            {generation.streaming || generation.assistantText ? (
                                <StreamingBubble
                                    name={character.name}
                                    avatarUrl={character.avatarUrl}
                                    text={generation.assistantText}
                                    reasoning={generation.reasoningText}
                                    streaming={generation.streaming}
                                />
                            ) : null}

                            {lastMessage &&
                            !lastMessage.is_user &&
                            !lastMessage.is_system &&
                            lastMessage.extra?.type !== 'narrator' &&
                            !generation.streaming ? (
                                <div className="flex justify-center pt-1">
                                    <button
                                        type="button"
                                        className="btn-ghost"
                                        onClick={handleContinue}
                                        disabled={actionsDisabled}
                                        title={t('chatView.continueHint')}
                                    >
                                        <Play size={15} />
                                        {t('chatView.continue')}
                                    </button>
                                </div>
                            ) : null}
                        </>
                    )}

                    <div className="h-1" />
                </div>
            </div>

            {composerError ? (
                <div role="alert" className="border-t border-wine/30 bg-wine/10 px-3 py-2 md:px-6">
                    <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 text-sm text-parchment">
                        <span className="min-w-0 flex-1 leading-relaxed">{composerError}</span>
                        <button
                            type="button"
                            className="icon-btn size-7 shrink-0"
                            onClick={dismissComposerError}
                            aria-label={t('chatView.dismissError')}
                        >
                            <X size={14} />
                        </button>
                    </div>
                </div>
            ) : null}

            <QuickReplyBar
                target={
                    character && selectedChatId ? { kind: 'character', id: character.id, chatId: selectedChatId } : null
                }
                metadata={chatQuery.data?.header.chat_metadata}
                disabled={!selectedChatId || !character || generation.streaming}
                onInput={handleQuickReplyInput}
                onGenerate={handleQuickReplyGenerate}
            />

            <Composer
                placeholder={character ? `Message ${character.name}…` : 'Choose a character to begin'}
                disabled={!selectedChatId || !character || impersonation.streaming}
                streaming={generation.streaming || impersonation.streaming}
                value={draft}
                onChange={setDraft}
                focusRequest={focusRequest}
                onSend={handleSend}
                onStop={() => {
                    if (impersonation.streaming) {
                        impersonation.stop();
                    } else {
                        void generation.stop();
                    }
                }}
                onImpersonate={() => void impersonation.start()}
                impersonating={impersonation.streaming}
            />

            <ContextInspector
                open={inspectorOpen}
                onClose={() => setInspectorOpen(false)}
                characterId={character?.id ?? null}
                chatId={selectedChatId}
            />

            <GameTracePanel
                open={traceOpen}
                onClose={() => setTraceOpen(false)}
                trace={trace.data?.trace ?? null}
                loading={trace.isFetching}
            />

            <GameBindingDialog
                open={gameOpen}
                onClose={() => setGameOpen(false)}
                target={character ? { kind: 'character', characterId: character.id } : null}
                chatId={selectedChatId}
            />

            <DirectorPanel
                open={directorOpen}
                onClose={() => setDirectorOpen(false)}
                ownCharacterId={character?.id ?? ''}
                load={async () => {
                    const [view, cast] = await Promise.all([
                        api.chats.director.get(character?.id ?? '', selectedChatId ?? ''),
                        api.chats.director.cast(character?.id ?? '', selectedChatId ?? ''),
                    ]);
                    return { director: view.director, cast: cast.cast, isGroup: cast.isGroup };
                }}
                save={(patch) => api.chats.director.save(character?.id ?? '', selectedChatId ?? '', patch)}
            />

            <MemoryDialog
                open={memoryOpen}
                onClose={() => setMemoryOpen(false)}
                target={
                    character && selectedChatId ? { kind: 'character', id: character.id, chatId: selectedChatId } : null
                }
                messages={messages}
                title={character?.name ?? 'Memory'}
            />

            {imageDialog && imageTarget ? (
                <ImageGenerationDialog
                    target={imageTarget}
                    messageIndex={imageDialog.messageIndex}
                    onClose={() => setImageDialog(null)}
                />
            ) : null}

            {imageTarget ? (
                <ImageGalleryDialog open={galleryOpen} onClose={() => setGalleryOpen(false)} target={imageTarget} />
            ) : null}

            <ImageLightbox image={lightbox} onClose={() => setLightbox(null)} />

            <ConfirmDialog
                open={pendingDelete !== null}
                tone="danger"
                title={pendingDelete?.kind === 'chat' ? 'Delete this chat?' : 'Delete this message?'}
                description={
                    pendingDelete?.kind === 'chat'
                        ? 'The chat file is removed from disk. The character and every other chat are kept.'
                        : 'The message is removed from the chat file. Messages after it move up one place, and swipes and branches that pointed at it are unchanged.'
                }
                confirmLabel={pendingDelete?.kind === 'chat' ? 'Delete chat' : 'Delete message'}
                onCancel={() => setPendingDelete(null)}
                onConfirm={() => {
                    if (pendingDelete?.kind === 'chat') {
                        deleteCurrentChat();
                    } else if (pendingDelete?.kind === 'message') {
                        handleDelete(pendingDelete.index);
                    }
                }}
                busy={deleteMessageMutation.isPending || deleteChatMutation.isPending}
            />

            <RenameChatDialog
                open={renameOpen}
                id="chat-name"
                value={renameValue}
                onChange={setRenameValue}
                onCancel={closeRename}
                onConfirm={rename}
                pending={renameChatMutation.isPending}
            />
        </div>
    );
}
