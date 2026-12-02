import {
    applyRegexScripts,
    type ChatMessage,
    type ChatSummary,
    chatPersonaId,
    expectsKey,
    type GroupMember,
    type GroupView,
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
    Gamepad2,
    ImagePlus,
    Images,
    Menu,
    MessageSquarePlus,
    Pencil,
    Play,
    Plus,
    ScrollText,
    Trash2,
    TriangleAlert,
    Users,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
    useChatGame,
    useDeleteGroupChat,
    useDeleteGroupMessage,
    useGameSaves,
    useGameTrace,
    useGroupChat,
    useRegexScripts,
    useRenameGroupChat,
    useSetCurrentGroupChat,
    useSetGroupChatPersona,
    useSettings,
    useUpdateGroupMessage,
} from '../hooks/data';
import { useChatActions } from '../hooks/useChatActions';
import { useGeneration } from '../hooks/useGeneration';
import type { ImageChatTarget } from '../hooks/useImages';
import { useFollowTranscript, useStopSpeechOnChatChange, useTranscriptScroll } from '../hooks/useTranscript';
import { useTts } from '../hooks/useTts';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import { useAppStore } from '../store/app';
import { CharacterAvatar } from './CharacterAvatar';
import { Composer } from './Composer';
import { ConfirmDialog } from './ConfirmDialog';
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

interface GroupChatViewProps {
    group: GroupView;
    personas: Persona[];
    activePersonaId: string | null;
    chats: ChatSummary[];
    chatsLoading: boolean;
    selectedChatId: string | null;
    creatingChat: boolean;
    onSelectChat: (id: string) => void;
    onNewChat: () => void;
    onOpenSidebar: () => void;
    /** Height of the desktop shell's title bar, which floats over this header. */
    titleBarHeight: number;
    /** Opens Settings; `providers` deep-links to the panel the header's pill names. */
    onOpenSettings: (section?: 'providers') => void;
    onEditGroup: () => void;
}

const ACTIVATION_LABELS: PathNames<Messages>[] = [
    'groupChatView.activationNatural',
    'groupChatView.activationList',
    'groupChatView.activationManual',
    'groupChatView.activationPooled',
];

/** SillyTavern narrator messages are `is_system: false` but carry this type. */
function isNarrator(message: ChatMessage): boolean {
    return message.extra?.type === 'narrator';
}

function findLastAssistantIndex(messages: ChatMessage[]): number {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
        const message = messages[index];
        if (message && !message.is_user && !message.is_system && !isNarrator(message)) {
            return index;
        }
    }
    return -1;
}

/** A cheap identity for "did the newest message change?" after a generation. */
function messageSignature(message: ChatMessage | undefined): string {
    return message ? `${message.send_date ?? ''}|${message.mes.length}|${message.mes.slice(-24)}` : '';
}

export function GroupChatView({
    group,
    personas,
    activePersonaId,
    chats,
    chatsLoading,
    selectedChatId,
    creatingChat,
    onSelectChat,
    onNewChat,
    onOpenSidebar,
    titleBarHeight,
    onOpenSettings,
    onEditGroup,
}: GroupChatViewProps) {
    const { t, tp } = useI18n();
    const pushToast = useAppStore((state) => state.pushToast);
    const chatQuery = useGroupChat(group.id, selectedChatId);
    const updateMessageMutation = useUpdateGroupMessage(group.id, selectedChatId);
    const deleteMessageMutation = useDeleteGroupMessage(group.id, selectedChatId);
    const renameChatMutation = useRenameGroupChat(group.id);
    const deleteChatMutation = useDeleteGroupChat(group.id);
    const setCurrentChatMutation = useSetCurrentGroupChat(group.id);
    const setPersona = useSetGroupChatPersona(group.id, selectedChatId);
    // Render-time scripts (`markdownOnly`) transform the display only.
    const regexScripts = useRegexScripts().data?.scripts ?? [];

    const memberByFile = useMemo(
        () => new Map<string, GroupMember>(group.memberDetails.map((member) => [member.fileName, member])),
        [group.memberDetails],
    );
    const enabledMembers = useMemo(
        () =>
            group.memberDetails.filter(
                (member) => member.id !== null && !group.disabled_members.includes(member.fileName),
            ),
        [group.memberDetails, group.disabled_members],
    );

    const pinnedPersonaId = chatPersonaId(chatQuery.data?.header.chat_metadata);
    const persona = resolvePersona({ personas, activePersonaId }, pinnedPersonaId);

    const [manualSpeaker, setManualSpeaker] = useState('');
    const [memoryOpen, setMemoryOpen] = useState(false);
    const [directorOpen, setDirectorOpen] = useState(false);
    const [gameOpen, setGameOpen] = useState(false);
    const [traceOpen, setTraceOpen] = useState(false);
    const chatGame = useChatGame({ kind: 'group', groupId: group.id }, selectedChatId);
    const gameSaves = useGameSaves();
    const trace = useGameTrace({ kind: 'group', groupId: group.id }, selectedChatId, traceOpen);
    const boundGameId = chatGame.data?.game?.gameId ?? null;
    const [imageDialog, setImageDialog] = useState<{ messageIndex?: number } | null>(null);
    const [galleryOpen, setGalleryOpen] = useState(false);
    const [lightbox, setLightbox] = useState<LightboxImage | null>(null);
    const [draft, setDraft] = useState('');
    const [focusRequest, setFocusRequest] = useState(0);
    /**
     * Auto mode: after a reply lands, wait `auto_mode_delay` seconds and ask
     * for the next member's reply, until it is switched off, the user types,
     * or the group runs out of members who may speak.
     */
    const [autoMode, setAutoMode] = useState(false);
    /** Why auto mode stopped itself, shown beside the toggle. */
    const [autoStopReason, setAutoStopReason] = useState<string | null>(null);
    // A quick reply result arrives after a round trip; read the latest draft
    // instead of the one captured when the button was clicked.
    const draftRef = useRef(draft);
    useEffect(() => {
        draftRef.current = draft;
    }, [draft]);
    const chatSummary = getLatestSummary(chatQuery.data?.messages ?? []);

    // A quick reply can leave text in the box; switching chats starts fresh.
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a different chat should clear the draft
    useEffect(() => {
        setDraft('');
        setImageDialog(null);
        setGalleryOpen(false);
        setAutoMode(false);
        setAutoStopReason(null);
    }, [selectedChatId]);

    useEffect(() => {
        if (!enabledMembers.some((member) => member.fileName === manualSpeaker)) {
            setManualSpeaker(enabledMembers[0]?.fileName ?? '');
        }
    }, [enabledMembers, manualSpeaker]);

    const { ref: scrollRef, scrollToBottom } = useTranscriptScroll();

    const generation = useGeneration({ kind: 'group', groupId: group.id }, selectedChatId, () => scrollToBottom(true));
    const tts = useTts();
    useStopSpeechOnChatChange(selectedChatId, tts.stop);
    const settingsData = useSettings().data;
    const imageEnabled = settingsData?.imageGeneration.enabled ?? false;
    const imageTarget: ImageChatTarget | null = selectedChatId
        ? { kind: 'group', id: group.id, chatId: selectedChatId, name: group.name }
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
        !isNarrator(lastMessage);
    const visibleMessages = hideLastAssistant ? messages.slice(0, -1) : messages;

    const speakerOf = useCallback(
        (message: ChatMessage): GroupMember | null => {
            if (message.is_user) {
                return null;
            }
            const byAvatar = message.original_avatar ? memberByFile.get(message.original_avatar) : undefined;
            if (byAvatar) {
                return byAvatar;
            }
            return group.memberDetails.find((member) => member.name === message.name) ?? null;
        },
        [memberByFile, group.memberDetails],
    );

    /** The member whose card supplies macros for a message. */
    const contextMember = useCallback(
        (message: ChatMessage, index: number): GroupMember | null => {
            const direct = speakerOf(message);
            if (direct) {
                return direct;
            }
            // A user message refers to whichever character last spoke.
            for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
                const previous = messages[cursor];
                if (!previous) {
                    continue;
                }
                const member = speakerOf(previous);
                if (member) {
                    return member;
                }
            }
            return enabledMembers[0] ?? group.memberDetails[0] ?? null;
        },
        [speakerOf, messages, enabledMembers, group.memberDetails],
    );

    const display = (message: ChatMessage, index: number, text: string, isReasoning = false) => {
        const member = contextMember(message, index);
        const macroContext = {
            char: member?.name ?? '',
            user: persona.name,
            description: member?.description ?? '',
            personality: member?.personality ?? '',
            scenario: member?.scenario ?? '',
            group: group.memberDetails.map((entry) => entry.name),
            groupNotMuted: enabledMembers.map((entry) => entry.name),
            ...(chatSummary ? { summary: chatSummary.value } : {}),
        };
        return substituteMacros(
            applyRegexScripts(
                regexScripts,
                text,
                isReasoning ? REGEX_PLACEMENT.REASONING : regexPlacementForMessage(Boolean(message.is_user)),
                { isMarkdown: true, depth: messages.length - index - 1 },
            ),
            macroContext,
        );
    };

    const optimisticMessage: ChatMessage | null = generation.optimisticUser
        ? {
              name: persona.name,
              is_user: true,
              mes: generation.optimisticUser,
              extra: {},
          }
        : null;

    const streamingMember = generation.speaker
        ? {
              name: generation.speaker.name,
              avatarUrl: generation.speaker.avatarUrl,
          }
        : lastMessage
          ? speakerOf(lastMessage)
          : (enabledMembers[0] ?? null);
    const streamingName = streamingMember?.name ?? t('groupChatView.theGroup');
    const streamingAvatar = streamingMember?.avatarUrl ?? null;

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
        if (reply.extra?.stopped || reply.is_user || reply.is_system || isNarrator(reply)) {
            return;
        }
        const text = prepareSpeechText(display(reply, Math.max(0, messages.length - 1), reply.mes), {
            skipCodeBlocks: tts.settings?.skipCodeBlocks,
            stripTags: tts.settings?.stripTags,
            stripAsterisks: tts.settings?.stripAsterisks,
        });
        if (text) {
            void tts.speak(messageSignature(reply), text, tts.voiceFor(speakerOf(reply)?.id));
        }
    }, [generation.replySequence]);

    const handleSend = (text: string) => {
        if (!selectedChatId) {
            return;
        }
        // Typing is a request to speak; auto mode hands the turn back, as
        // SillyTavern's composer does.
        if (autoMode) {
            setAutoMode(false);
            setAutoStopReason(null);
        }
        tts.stop();
        void generation.start('send', text, group.activation_strategy === 2 ? manualSpeaker || undefined : undefined);
    };

    /**
     * Auto mode's next turn. SillyTavern asks for the following member's reply
     * after `auto_mode_delay` seconds; the server's activation strategy picks
     * who that is, exactly as a `/trigger` does.
     */
    const requestAutoReply = useCallback(() => {
        if (!selectedChatId) {
            setAutoMode(false);
            return;
        }
        void generation.start(
            'trigger',
            undefined,
            group.activation_strategy === 2 ? manualSpeaker || undefined : undefined,
        );
    }, [selectedChatId, generation, group.activation_strategy, manualSpeaker]);

    // A reply landing is the moment to schedule the next one. The delay is the
    // group's own `auto_mode_delay`, so a group configured in SillyTavern keeps
    // its pace here.
    // biome-ignore lint/correctness/useExhaustiveDependencies: one tick per completed reply
    useEffect(() => {
        if (!autoMode || generation.replySequence === 0 || generation.streaming) {
            return;
        }
        const reply = generation.lastReply;
        if (reply?.extra?.stopped) {
            setAutoMode(false);
            setAutoStopReason(t('groupChatView.autoStopped'));
            return;
        }
        const delay = Math.max(0, group.auto_mode_delay ?? 5);
        const timer = window.setTimeout(() => requestAutoReply(), delay * 1000);
        return () => window.clearTimeout(timer);
    }, [autoMode, generation.replySequence, generation.streaming, group.auto_mode_delay]);

    // Nothing to say when fewer than two members can speak: a group of one
    // would otherwise answer itself forever.
    const canAutoMode = enabledMembers.length > 1;

    const toggleAutoMode = () => {
        setAutoStopReason(null);
        setAutoMode((current) => !current);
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
            void generation.start(
                'send',
                outgoing,
                group.activation_strategy === 2 ? manualSpeaker || undefined : undefined,
            );
        }
    };

    const handleQuickReplyGenerate = (action: Extract<QuickReplyAction, { type: 'generate' }>) => {
        if (!selectedChatId) {
            return;
        }
        // `/trigger <member>` names a speaker; a manual group otherwise uses the
        // member picked in the studio strip.
        const speaker =
            action.mode === 'trigger'
                ? (action.speaker ?? (group.activation_strategy === 2 ? manualSpeaker || undefined : undefined))
                : undefined;
        tts.stop();
        void generation.start(action.mode, undefined, speaker);
    };

    const handleSpeak = (index: number, message: ChatMessage) => {
        const key = messageSignature(message);
        if (tts.speakingKey === key) {
            tts.stop();
            return;
        }
        if (!tts.enabled) {
            return;
        }
        const narrator = isNarrator(message);
        const text = prepareSpeechText(display(message, index, message.mes), {
            skipCodeBlocks: tts.settings?.skipCodeBlocks,
            stripTags: tts.settings?.stripTags,
            stripAsterisks: tts.settings?.stripAsterisks,
        });
        if (!text) {
            pushToast(t('groupChatView.nothingToSpeak'), 'info');
            return;
        }
        void tts.speak(key, text, tts.voiceFor(narrator ? undefined : speakerOf(message)?.id, narrator));
    };

    const handleRegenerate = () => {
        if (!selectedChatId) {
            return;
        }
        tts.stop();
        void generation.start('regenerate');
    };

    const handleContinue = () => {
        if (!selectedChatId) {
            return;
        }
        tts.stop();
        void generation.start('continue');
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

    const handleEditMessage = (index: number, text: string) => {
        tts.stop();
        updateMessageMutation.mutate(
            { index, message: text },
            { onError: (error) => pushToast(error.message, 'error') },
        );
    };

    const handleCopy = (text: string) => {
        void navigator.clipboard
            .writeText(text)
            .then(() => pushToast(t('groupChatView.copied'), 'success'))
            .catch(() => pushToast(t('groupChatView.copyFailed'), 'error'));
    };

    const handlePersonaChange = (personaId: string | null) => {
        if (!selectedChatId) {
            return;
        }
        setPersona.mutate(personaId, {
            onError: (error) => pushToast(error.message, 'error'),
        });
    };

    /** Open a chat and remember it as the group's `chat_id`, as ST does. */
    const handleSelectChat = (chatId: string) => {
        if (!chatId) {
            return;
        }
        onSelectChat(chatId);
        setCurrentChatMutation.mutate(chatId, {
            onError: (error) => pushToast(error.message, 'error'),
        });
    };

    const chatActions = useChatActions({
        chatId: selectedChatId,
        // `useRenameGroupChat` resolves to `{ chat, group }`; the hook wants
        // only the id, so this adapter is where that shape difference stops.
        renameChat: async (variables) => ({ chatId: (await renameChatMutation.mutateAsync(variables)).chat.chatId }),
        deleteChat: (chatId) => deleteChatMutation.mutateAsync(chatId),
        // A rename moves the file, so the id changes and the view has to follow
        // it — through this view's own selector, which also records the group's
        // `chat_id` the way SillyTavern does.
        onRenamed: (chatId) => handleSelectChat(chatId),
        busy: renameChatMutation.isPending || deleteChatMutation.isPending,
    });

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
    const characterModel = generation.speaker?.model ?? '';
    const resolvedModel = provider ? resolveModel(provider, characterModel) : null;
    const shownModel = generation.model ?? resolvedModel?.model ?? '';
    const modelFallback =
        resolvedModel?.source === 'fallback' && resolvedModel.requested
            ? `${resolvedModel.requested} is not on this provider; using ${resolvedModel.model}.`
            : null;

    const tools: ToolsMenuItem[] = [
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
            ...(!selectedChatId && disabledReason ? { hint: disabledReason } : {}),
        },
        {
            id: 'game',
            label: t('game.binding.title'),
            icon: Gamepad2,
            onSelect: () => setGameOpen(true),
            disabled: !selectedChatId,
            ...(disabledReason && !selectedChatId ? { hint: disabledReason } : {}),
        },
        {
            id: 'game-trace',
            label: t('game.trace.show'),
            icon: ScrollText,
            onSelect: () => setTraceOpen(true),
            disabled: !selectedChatId,
            ...(!selectedChatId && disabledReason ? { hint: disabledReason } : {}),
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
            id: 'edit-group',
            label: 'Edit group',
            icon: Users,
            onSelect: onEditGroup,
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
    ];

    const header = (
        <header
            className="relative z-20 flex shrink-0 items-center gap-3 border-b border-line-soft bg-ink/60 px-3 py-3 backdrop-blur md:px-6"
            style={titleBarHeight > 0 ? { paddingTop: titleBarHeight + 12 } : undefined}
        >
            <button
                type="button"
                className="icon-btn md:hidden"
                onClick={onOpenSidebar}
                aria-label={t('groupChatView.openLibrary')}
            >
                <Menu size={19} />
            </button>

            <CharacterAvatar
                name={group.name}
                src={group.memberDetails.find((member) => member.avatarUrl)?.avatarUrl ?? null}
                size={40}
            />

            <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-lg leading-tight text-parchment">{group.name}</h2>
                <p className="truncate text-xs text-muted">
                    {enabledMembers.length === group.memberDetails.length
                        ? tp('groupMembersEnabled', group.memberDetails.length)
                        : t('groupChatView.membersOf', {
                              enabled: enabledMembers.length,
                              total: group.memberDetails.length,
                          })}
                    {' · '}
                    {t(ACTIVATION_LABELS[group.activation_strategy] ?? 'groupChatView.activationNatural')}
                </p>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-1.5">
                <Select<string>
                    label={t('groupChatView.selectChat')}
                    hideLabel
                    size="xs"
                    className="max-w-[150px] sm:max-w-[190px]"
                    value={selectedChatId ?? ''}
                    onChange={handleSelectChat}
                    disabled={chats.length === 0 || chatsLoading}
                    options={chats.map((chat) => ({ value: chat.id, label: chat.title }))}
                    emptyLabel={t('groupChatView.noChats')}
                    trailingSlot={
                        chatsLoading ? (
                            <Spinner size={12} className="shrink-0 text-muted" />
                        ) : (
                            <ChevronDown size={12} className="shrink-0 text-muted" aria-hidden="true" />
                        )
                    }
                />

                {personas.length > 1 ? (
                    <Select<string>
                        label={t('groupChatView.personaForChat')}
                        hideLabel
                        size="xs"
                        className="hidden max-w-[140px] sm:block"
                        value={pinnedPersonaId ?? ''}
                        onChange={(id) => handlePersonaChange(id || null)}
                        disabled={!selectedChatId || setPersona.isPending}
                        options={[
                            {
                                value: '',
                                label: t('groupChatView.personaDefault', {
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
                    title={t('groupChatView.newChat')}
                    aria-label={t('groupChatView.newChat')}
                >
                    {creatingChat ? <Spinner size={16} /> : <Plus size={18} />}
                </button>

                {provider ? (
                    <button
                        type="button"
                        className="hidden max-w-[170px] items-center gap-1.5 rounded-lg border border-line/70 px-2.5 py-1.5 text-xs transition hover:border-amber/40 hover:text-parchment lg:flex"
                        onClick={() => onOpenSettings('providers')}
                        title={t(providerReady ? 'groupChatView.providerReady' : 'groupChatView.providerNeedsKey', {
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
                            {t(providerReady ? 'groupChatView.providerReadySr' : 'groupChatView.providerNeedsKeySr')}
                            {modelFallback ? ` ${modelFallback}` : ''}
                        </span>
                    </button>
                ) : null}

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
                        {gameSaves.data?.saves.find((run) => run.id === boundGameId)?.name ?? t('game.binding.title')}
                    </button>
                ) : null}
                <ToolsMenu items={tools} />
            </div>
        </header>
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {header}

            <GameTracePanel
                open={traceOpen}
                onClose={() => setTraceOpen(false)}
                trace={trace.data?.trace ?? null}
                loading={trace.isFetching}
            />

            <GameBindingDialog
                open={gameOpen}
                onClose={() => setGameOpen(false)}
                target={{ kind: 'group', groupId: group.id }}
                chatId={selectedChatId}
            />

            <div ref={scrollRef} className="chat-scroll min-h-0 flex-1 overflow-y-auto px-3 py-5 md:px-6">
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
                    {!selectedChatId ? (
                        <EmptyState
                            icon={<Users size={34} className="text-amber/80" />}
                            title={t('groupChatView.tableTitle')}
                            description={
                                chatsLoading ? t('groupChatView.lookingForChats') : t('groupChatView.tableBody')
                            }
                            action={
                                <button
                                    type="button"
                                    className="btn-primary"
                                    onClick={onNewChat}
                                    disabled={creatingChat || chatsLoading}
                                >
                                    {creatingChat ? <Spinner size={16} /> : <MessageSquarePlus size={17} />}
                                    {t('groupChatView.startChat')}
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
                            title={t('groupChatView.openFailed')}
                            description={
                                chatQuery.error instanceof Error
                                    ? chatQuery.error.message
                                    : t('groupChatView.unknownError')
                            }
                            action={
                                <button type="button" className="btn-ghost" onClick={() => void chatQuery.refetch()}>
                                    {t('groupChatView.tryAgain')}
                                </button>
                            }
                        />
                    ) : (
                        <>
                            {visibleMessages.length === 0 && !generation.streaming && !optimisticMessage ? (
                                <EmptyState
                                    icon={<Users size={30} className="text-amber/70" />}
                                    title={t('groupChatView.firstWordTitle')}
                                    description={t('groupChatView.firstWordBody')}
                                />
                            ) : null}

                            {visibleMessages.map((message, index) => {
                                const member = speakerOf(message);
                                return (
                                    <MessageBubble
                                        key={`${message.send_date ?? 'message'}-${message.name}-${message.mes.length}-${message.mes.slice(0, 48)}`}
                                        message={message}
                                        index={index}
                                        characterName={member?.name ?? message.name}
                                        avatarUrl={member?.avatarUrl ?? null}
                                        isLastAssistant={index === lastAssistantIndex}
                                        displayText={display(message, index, message.mes)}
                                        displayReasoning={
                                            typeof message.extra?.reasoning === 'string'
                                                ? display(message, index, message.extra.reasoning, true)
                                                : ''
                                        }
                                        disabled={actionsDisabled}
                                        onRegenerate={enabledMembers.length > 0 ? handleRegenerate : undefined}
                                        onDelete={() => setPendingDelete({ kind: 'message', index })}
                                        onCopy={() => handleCopy(message.mes)}
                                        onSwipe={(delta) => handleSwipe(index, delta)}
                                        onEdit={(text) => handleEditMessage(index, text)}
                                        onEditStart={tts.stop}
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
                                            !isNarrator(message)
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
                                    characterName={persona.name}
                                    avatarUrl={null}
                                    isLastAssistant={false}
                                    displayText={display(optimisticMessage, messages.length, optimisticMessage.mes)}
                                    disabled
                                    onCopy={() => handleCopy(optimisticMessage.mes)}
                                />
                            ) : null}

                            {generation.speaker || generation.assistantText ? (
                                <StreamingBubble
                                    name={streamingName}
                                    avatarUrl={streamingAvatar}
                                    text={generation.assistantText}
                                    reasoning={generation.reasoningText}
                                    streaming={generation.streaming}
                                />
                            ) : null}

                            {lastMessage &&
                            !lastMessage.is_user &&
                            !lastMessage.is_system &&
                            !isNarrator(lastMessage) &&
                            !generation.streaming ? (
                                <div className="flex justify-center pt-1">
                                    <button
                                        type="button"
                                        className="btn-ghost"
                                        onClick={handleContinue}
                                        disabled={actionsDisabled || enabledMembers.length === 0}
                                        title={t('groupChatView.continueHint')}
                                    >
                                        <Play size={15} />
                                        {t('groupChatView.continue')}
                                    </button>
                                </div>
                            ) : null}
                        </>
                    )}

                    <div className="h-1" />
                </div>
            </div>

            {generation.error ? (
                <div className="border-t border-wine/30 bg-wine/10 px-3 py-2 md:px-6">
                    <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 text-sm text-parchment">
                        <span className="min-w-0 flex-1 leading-relaxed">{generation.error}</span>
                        <button
                            type="button"
                            className="icon-btn size-7 shrink-0"
                            onClick={generation.clearError}
                            aria-label={t('groupChatView.dismissError')}
                        >
                            <X size={14} />
                        </button>
                    </div>
                </div>
            ) : null}

            <QuickReplyBar
                target={selectedChatId ? { kind: 'group', id: group.id, chatId: selectedChatId } : null}
                metadata={chatQuery.data?.header.chat_metadata}
                disabled={!selectedChatId || enabledMembers.length === 0 || generation.streaming}
                onInput={handleQuickReplyInput}
                onGenerate={handleQuickReplyGenerate}
            />

            {group.activation_strategy === 2 || canAutoMode ? (
                <div className="bg-ink/70 px-3 pt-2 md:px-6">
                    <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-2 text-xs text-muted">
                        {group.activation_strategy === 2 ? (
                            <>
                                {t('groupChatView.replyAs')}
                                <Select<string>
                                    label={t('groupChatView.whoReplies')}
                                    hideLabel
                                    size="xs"
                                    value={manualSpeaker}
                                    onChange={setManualSpeaker}
                                    disabled={enabledMembers.length === 0}
                                    options={enabledMembers.map((member) => ({
                                        value: member.fileName,
                                        label: member.name,
                                    }))}
                                />
                                <span className="hidden text-muted sm:inline">{t('groupChatView.manualHint')}</span>
                            </>
                        ) : null}
                        {canAutoMode ? (
                            <label className="ml-auto flex items-center gap-2" title={t('groupChatView.autoModeHint')}>
                                <input
                                    type="checkbox"
                                    className="size-3.5 accent-amber"
                                    checked={autoMode}
                                    onChange={toggleAutoMode}
                                    disabled={!selectedChatId || generation.streaming}
                                />
                                {t('groupChatView.autoMode')}
                                <span className="text-muted">{group.auto_mode_delay ?? 5}s</span>
                            </label>
                        ) : null}
                        {autoStopReason ? <span className="text-amber/80">{autoStopReason}</span> : null}
                    </div>
                </div>
            ) : null}

            <Composer
                placeholder={
                    enabledMembers.length === 0 && group.memberDetails.length > 0
                        ? t('groupChatView.allMuted')
                        : t('groupChatView.messageGroup', { name: group.name })
                }
                disabled={!selectedChatId || enabledMembers.length === 0}
                streaming={generation.streaming}
                value={draft}
                onChange={setDraft}
                focusRequest={focusRequest}
                onSend={handleSend}
                onStop={() => void generation.stop()}
            />

            <DirectorPanel
                open={directorOpen}
                onClose={() => setDirectorOpen(false)}
                // A group has no self-play refusal, so nothing here is blocked.
                ownCharacterId=""
                load={async () => {
                    const [view, cast] = await Promise.all([
                        api.groups.chats.director.get(group.id, selectedChatId ?? ''),
                        api.groups.chats.director.cast(group.id, selectedChatId ?? ''),
                    ]);
                    return { director: view.director, cast: cast.cast, isGroup: cast.isGroup };
                }}
                save={(patch) => api.groups.chats.director.save(group.id, selectedChatId ?? '', patch)}
            />

            <MemoryDialog
                open={memoryOpen}
                onClose={() => setMemoryOpen(false)}
                target={selectedChatId ? { kind: 'group', id: group.id, chatId: selectedChatId } : null}
                messages={messages}
                title={group.name}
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
                title={t(
                    pendingDelete?.kind === 'chat'
                        ? 'chatActions.deleteGroupChatTitle'
                        : 'chatActions.deleteMessageTitle',
                )}
                description={t(
                    pendingDelete?.kind === 'chat'
                        ? 'chatActions.deleteGroupChatBody'
                        : 'chatActions.deleteGroupMessageBody',
                )}
                confirmLabel={t(
                    pendingDelete?.kind === 'chat' ? 'chatActions.deleteChat' : 'chatActions.deleteMessage',
                )}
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
                // This view used to label `chat-name` while its input was
                // `group-chat-name`, so the label reached nothing. The id is a
                // prop now, and it is the one the input gets.
                id="group-chat-name"
                value={renameValue}
                onChange={setRenameValue}
                onCancel={closeRename}
                onConfirm={rename}
                pending={renameChatMutation.isPending}
            />
        </div>
    );
}
