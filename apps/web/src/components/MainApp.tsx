import {
    type CharacterSummary,
    type ChatSummary,
    expectsKey,
    type GamePackFieldNote,
    type GameSaveBundle,
    resolvePersona,
    substituteMacros,
} from '@catcup/shared';
import { useEffect, useRef, useState } from 'react';

import {
    useActivateProfile,
    useAddSampleCharacter,
    useAddSampleGamePack,
    useAuthStatus,
    useBulkCharacters,
    useCharacter,
    useCharacters,
    useChats,
    useClearGameTaskProgress,
    useCompleteGameTask,
    useCreateChat,
    useCreateGameSave,
    useCreateGroupChat,
    useDeleteGameSave,
    useDismissGameTask,
    useGamePacks,
    useGameSave,
    useGameSaves,
    useGroupChats,
    useGroups,
    useImportCharacters,
    useImportGamePack,
    useLogout,
    usePersonaFromCard,
    useProfiles,
    useRemoveGamePack,
    useSetCharacterFavorite,
    useSetChatGreeting,
    useSetGameTaskProgress,
    useSettings,
    useShareItem,
    useUpdateSettings,
} from '../hooks/data';
import { useUpdateNotice } from '../hooks/useUpdateNotice';
import { useI18n } from '../i18n/I18nProvider';
import { ApiError } from '../lib/api';
import { pluralize } from '../lib/format';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';
import { confirm } from '../store/confirm';
import { BookDistillDialog } from './BookDistillDialog';
import { CharacterEditor } from './CharacterEditor';
import { ChatView } from './ChatView';
import { ConfirmHost } from './ConfirmHost';
import { GameView } from './GameView';
import { GroupChatView } from './GroupChatView';
import { GroupEditor } from './GroupEditor';
import { ImportFromInstall } from './ImportFromInstall';
import { LocaleSync } from './LocaleSync';
import { Modal } from './Modal';
import { NewCharacterDialog } from './NewCharacterDialog';
import { SettingsDialog } from './SettingsDialog';
import { Sidebar } from './Sidebar';
import { SkinApplier } from './SkinApplier';
import { Spinner } from './Spinner';
import { TitleBar } from './TitleBar';
import { ToastViewport } from './Toast';

const EMPTY_CHARACTERS: CharacterSummary[] = [];
const EMPTY_CHATS: ChatSummary[] = [];

type GroupEditorState = { mode: 'create' } | { mode: 'edit'; id: string } | null;

/** The card formats the server imports; a drop of anything else is refused. */
const CARD_FILE = /\.(png|json|charx|catcup)$/i;

export function MainApp() {
    const selectedCharacterId = useAppStore((state) => state.selectedCharacterId);
    const selectedGroupId = useAppStore((state) => state.selectedGroupId);
    const selectedChatId = useAppStore((state) => state.selectedChatId);
    const selectedGameId = useAppStore((state) => state.selectedGameId);
    const selectGame = useAppStore((state) => state.selectGame);
    const libraryTab = useAppStore((state) => state.libraryTab);
    const selectCharacter = useAppStore((state) => state.selectCharacter);
    const selectGroup = useAppStore((state) => state.selectGroup);
    const selectChat = useAppStore((state) => state.selectChat);
    const setLibraryTab = useAppStore((state) => state.setLibraryTab);
    const settingsOpen = useAppStore((state) => state.settingsOpen);
    const setSettingsOpen = useAppStore((state) => state.setSettingsOpen);
    const openSettings = useAppStore((state) => state.openSettings);
    const resetSelection = useAppStore((state) => state.resetSelection);
    const sidebarOpen = useAppStore((state) => state.sidebarOpen);
    const setSidebarOpen = useAppStore((state) => state.setSidebarOpen);
    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();
    const pushErrorToast = useErrorToast();
    // The desktop shell's background download, announced once. A browser has no
    // shell to ask, so this is inert there.
    useUpdateNotice();

    const authStatus = useAuthStatus();
    // An open desktop session has no password, so there is nothing to sign out
    // of; the library footer hides the action rather than leading to a login
    // screen that cannot accept a password that does not exist.
    const openSession = authStatus.data?.openSession ?? false;
    // The shell's title bar floats over the rail and the chat header, so those
    // two reserve room for it instead of being covered by it. `0` in a browser.
    const titleBarHeight = authStatus.data?.titleBar?.height ?? 0;

    const charactersQuery = useCharacters();
    const groupsQuery = useGroups();
    const settingsQuery = useSettings();
    const chatsQuery = useChats(selectedCharacterId);
    const groupChatsQuery = useGroupChats(selectedGroupId);
    const characterQuery = useCharacter(selectedCharacterId);
    const importMutation = useImportCharacters();
    const addSampleMutation = useAddSampleCharacter();
    const shareItem = useShareItem();
    const favoriteMutation = useSetCharacterFavorite();
    const bulkMutation = useBulkCharacters();
    const updateSettingsMutation = useUpdateSettings();
    const profilesQuery = useProfiles();
    const activateProfile = useActivateProfile();

    // Games. The pack list and the run list are separate queries because a pack
    // is installed once and a save changes on every task.
    const gamePacksQuery = useGamePacks();
    const gameSavesQuery = useGameSaves();
    const gameQuery = useGameSave(selectedGameId);
    const createGameSave = useCreateGameSave();
    const removeGamePack = useRemoveGamePack();
    const deleteGameSave = useDeleteGameSave();
    const importGamePack = useImportGamePack();
    const addSampleGame = useAddSampleGamePack();
    const [packNotes, setPackNotes] = useState<{ id: string; name: string; notes: GamePackFieldNote[] }[]>([]);
    const [startingPackId, setStartingPackId] = useState<string | null>(null);

    // A character and a group are mutually exclusive; the store enforces it.
    const [groupEditor, setGroupEditor] = useState<GroupEditorState>(null);
    const [greetingMode, setGreetingMode] = useState<'new' | 'switch' | null>(null);
    const [editingCharacterId, setEditingCharacterId] = useState<string | null>(null);
    const [newCharacterOpen, setNewCharacterOpen] = useState(false);
    const [importFromInstallOpen, setImportFromInstallOpen] = useState(false);
    const [distillOpen, setDistillOpen] = useState(false);

    const characters = charactersQuery.data ?? EMPTY_CHARACTERS;
    const groups = groupsQuery.data ?? [];
    const chats = chatsQuery.data ?? EMPTY_CHATS;
    const groupChats = groupChatsQuery.data ?? EMPTY_CHATS;
    const settings = settingsQuery.data;
    const selectedCharacter = characters.find((character) => character.id === selectedCharacterId) ?? null;
    const selectedGroup = groups.find((group) => group.id === selectedGroupId) ?? null;
    const editingGroup =
        groupEditor?.mode === 'edit' ? (groups.find((group) => group.id === groupEditor.id) ?? null) : null;

    // The greeting picker has no chat yet, so it uses the account persona.
    const persona = resolvePersona({
        personas: settings?.personas ?? [],
        activePersonaId: settings?.activePersonaId ?? null,
    });
    const macroContext = characterQuery.data
        ? {
              char: characterQuery.data.card.name || characterQuery.data.name,
              user: persona.name,
              description: characterQuery.data.card.description,
              personality: characterQuery.data.card.personality,
              scenario: characterQuery.data.card.scenario,
          }
        : null;

    const activeProvider =
        settings?.providers.find((provider) => provider.id === settings.activeProviderId) ??
        settings?.providers.find((provider) => provider.enabled) ??
        null;
    const activeProviderReady = activeProvider ? !expectsKey(activeProvider.kind) || activeProvider.hasKey : false;

    const createChatMutation = useCreateChat(selectedCharacterId);
    const createGroupChatMutation = useCreateGroupChat(selectedGroupId);
    const setGreetingMutation = useSetChatGreeting(selectedCharacterId, selectedChatId);
    const personaFromCard = usePersonaFromCard();

    useEffect(() => {
        // A selected group owns the main pane; do not pull a character back in.
        if (selectedGroupId || !charactersQuery.isSuccess) {
            return;
        }
        if (characters.length === 0) {
            if (selectedCharacterId) {
                selectCharacter(null);
            }
            return;
        }
        if (!selectedCharacterId || !characters.some((character) => character.id === selectedCharacterId)) {
            selectCharacter(characters[0]?.id ?? null);
        }
    }, [characters, charactersQuery.isSuccess, selectedCharacterId, selectCharacter, selectedGroupId]);

    useEffect(() => {
        if (selectedGroupId || !selectedCharacterId || !chatsQuery.isSuccess) {
            return;
        }
        if (chats.length === 0) {
            if (selectedChatId) {
                selectChat(null);
            }
            return;
        }
        if (!selectedChatId || !chats.some((chat) => chat.id === selectedChatId)) {
            selectChat(chats[0]?.id ?? null);
        }
    }, [chats, chatsQuery.isSuccess, selectedCharacterId, selectedChatId, selectChat, selectedGroupId]);

    // Open the group's last chat (SillyTavern stores it in `chat_id`), or the
    // most recently modified one when that chat is gone.
    useEffect(() => {
        if (!selectedGroupId || !groupChatsQuery.isSuccess) {
            return;
        }
        if (groupChats.length === 0) {
            if (selectedChatId) {
                selectChat(null);
            }
            return;
        }
        if (!selectedChatId || !groupChats.some((chat) => chat.id === selectedChatId)) {
            const remembered = selectedGroup?.chat_id;
            const preferred =
                remembered && groupChats.some((chat) => chat.id === remembered) ? remembered : groupChats[0]?.id;
            selectChat(preferred ?? null);
        }
    }, [groupChats, groupChatsQuery.isSuccess, selectedGroupId, selectedGroup?.chat_id, selectedChatId, selectChat]);

    // A deleted group must not stay selected. Wait out a refetch so a group
    // that was just created cannot be mistaken for one that vanished.
    useEffect(() => {
        if (!selectedGroupId || !groupsQuery.isSuccess || groupsQuery.isFetching) {
            return;
        }
        if (!groups.some((group) => group.id === selectedGroupId)) {
            selectGroup(null);
        }
    }, [groups, groupsQuery.isSuccess, groupsQuery.isFetching, selectedGroupId, selectGroup]);

    /**
     * Start a run, and open it.
     *
     * A pack with a run already is opened rather than started again when the
     * person asks for it, because "start" on a pack they are in the middle of
     * is almost always "continue" — the second run is the explicit action.
     */
    const handleStartGame = async (packId: string) => {
        setStartingPackId(packId);
        try {
            const { save } = await createGameSave.mutateAsync({ packId });
            selectGame(save.id);
            pushToast(t('game.start'), 'success');
        } catch (error) {
            pushErrorToast('game.createFailed', error);
        } finally {
            setStartingPackId(null);
        }
    };

    const handleRemoveGamePack = async (pack: { id: string; name: string }) => {
        try {
            await removeGamePack.mutateAsync(pack.id);
            pushToast(t('game.packRemoved', { name: pack.name }), 'success');
        } catch (error) {
            pushErrorToast('game.removeFailed', error);
        }
    };

    const handleRemoveGameSave = async (save: { id: string; name: string }) => {
        if (
            deleteGameSave.isPending ||
            !(await confirm({
                title: t('game.removeRunTitle', { name: save.name }),
                description: t('game.removeRunBody'),
                confirmLabel: t('game.removeRunConfirm'),
                tone: 'danger',
            }))
        ) {
            return;
        }
        try {
            await deleteGameSave.mutateAsync(save.id);
            if (useAppStore.getState().selectedGameId === save.id) {
                selectGame(null);
            }
            pushToast(t('game.runRemoved', { name: save.name }), 'success');
        } catch (error) {
            pushErrorToast('game.runRemoveFailed', error);
        }
    };

    const handleInstallGamePacks = async (files: File[]) => {
        const reported: typeof packNotes = [];
        for (const file of files) {
            try {
                const { pack, notes } = await importGamePack.mutateAsync({ file });
                if (notes?.length) reported.push({ id: pack.id, name: pack.name, notes });
                pushToast(t('game.packInstalled', { name: pack.name }), 'success');
            } catch (error) {
                pushErrorToast('game.installFailed', error);
            }
        }
        if (reported.length)
            setPackNotes((previous) => [
                ...new Map([...previous, ...reported].map((entry) => [entry.id, entry])).values(),
            ]);
    };

    const handleAddSampleGame = async () => {
        try {
            const result = await addSampleGame.mutateAsync();
            pushToast(
                result.created ? t('game.packInstalled', { name: result.pack.name }) : t('game.sampleAlready'),
                'success',
            );
        } catch (error) {
            pushErrorToast('game.installFailed', error);
        }
    };

    const handleAddSample = async () => {
        try {
            const result = await addSampleMutation.mutateAsync();
            selectCharacter(result.character.id);
            pushToast(t(result.created ? 'app.sampleAdded' : 'app.sampleAlready'), 'success');
        } catch (error) {
            pushErrorToast('app.addSampleFailed', error);
        }
    };

    /**
     * Move a card between this profile and the shared scope.
     *
     * A move keeps the id, so chats and group memberships keep resolving; the
     * toast names where the card went, because the library row moves with it.
     */
    const handleShareCharacter = async (character: CharacterSummary, action: 'move' | 'copy') => {
        const target = character.scope === 'shared' ? 'profile' : 'shared';
        try {
            await shareItem.mutateAsync({ kind: 'characters', id: character.id, action, scope: target });
            pushToast(
                target === 'shared'
                    ? `"${character.name}" is now shared by every profile.`
                    : `"${character.name}" belongs to this profile again.`,
                'success',
            );
        } catch (error) {
            pushErrorToast('app.moveCardFailed', error);
        }
    };

    /** Switch the provider every chat uses, from the library footer. */
    const handleSwitchProvider = async (id: string) => {
        const provider = settings?.providers.find((item) => item.id === id);
        if (!provider) {
            pushToast(t('app.providerGone'), 'error');
            return;
        }
        if (!provider.enabled) {
            pushToast(t('app.providerDisabled'), 'error');
            return;
        }
        try {
            await updateSettingsMutation.mutateAsync({ activeProviderId: id });
            pushToast(t('app.providerActive', { name: provider.name }), 'success');
        } catch (error) {
            pushErrorToast('app.switchProviderFailed', error);
        }
    };
    const logoutMutation = useLogout();

    /**
     * Switch profiles. Every id on screen belongs to the old one, so the
     * selection is cleared before the refetch lands; the activate mutation
     * invalidates every query, which is what brings the new cast in.
     */
    const handleSwitchProfile = async (id: string) => {
        try {
            await activateProfile.mutateAsync(id);
            resetSelection();
            const name = profilesQuery.data?.profiles.find((profile) => profile.id === id)?.name ?? 'profile';
            pushToast(t('app.switchedProfile', { name }), 'success');
        } catch (error) {
            pushErrorToast('app.switchProfileFailed', error);
        }
    };

    const handleImport = async (files: File[]) => {
        if (files.length === 0) {
            return;
        }
        try {
            const result = await importMutation.mutateAsync({ files });
            if (result.imported.length > 0) {
                pushToast(t('app.imported', { cards: tp('libraryCharacters', result.imported.length) }), 'success');
                const first = result.imported[0];
                if (first && !selectedCharacterId && !selectedGroupId) {
                    selectCharacter(first.id);
                }
            }
            for (const error of result.errors) {
                pushToast(`${error.fileName}: ${error.message}`, 'error');
            }
            if (result.imported.length === 0 && result.errors.length === 0) {
                pushToast(t('app.noFilesFound'), 'info');
            }
        } catch (error) {
            pushErrorToast('app.importFailed', error);
        }
    };

    // Dropping a card anywhere in the app imports it, like the library button.
    // The depth counter keeps the overlay from flickering as the pointer moves
    // between child elements.
    const [dragging, setDragging] = useState(false);
    const importRef = useRef(handleImport);
    importRef.current = handleImport;

    useEffect(() => {
        let depth = 0;

        const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

        const onDragEnter = (event: DragEvent) => {
            if (!carriesFiles(event)) {
                return;
            }
            event.preventDefault();
            depth += 1;
            setDragging(true);
        };

        const onDragOver = (event: DragEvent) => {
            if (!carriesFiles(event)) {
                return;
            }
            // Without this the browser opens the file instead of firing `drop`.
            event.preventDefault();
        };

        const onDragLeave = (event: DragEvent) => {
            if (!carriesFiles(event)) {
                return;
            }
            depth = Math.max(0, depth - 1);
            if (depth === 0) {
                setDragging(false);
            }
        };

        const onDrop = (event: DragEvent) => {
            if (!carriesFiles(event)) {
                return;
            }
            event.preventDefault();
            depth = 0;
            setDragging(false);

            const cards = Array.from(event.dataTransfer?.files ?? []).filter((file) => CARD_FILE.test(file.name));
            if (cards.length === 0) {
                pushToast(t('app.dropRefused'), 'info');
                return;
            }
            void importRef.current(cards);
        };

        window.addEventListener('dragenter', onDragEnter);
        window.addEventListener('dragover', onDragOver);
        window.addEventListener('dragleave', onDragLeave);
        window.addEventListener('drop', onDrop);
        return () => {
            window.removeEventListener('dragenter', onDragEnter);
            window.removeEventListener('dragover', onDragOver);
            window.removeEventListener('dragleave', onDragLeave);
            window.removeEventListener('drop', onDrop);
        };
    }, [pushToast, t]);

    const handleBulkErrors = (errors: Array<{ message: string }>) => {
        if (errors.length === 0) {
            return;
        }
        pushToast(
            `${pluralize(errors.length, 'character')} could not be updated: ${errors[0]?.message ?? t('chatActions.unknownError')}`,
            'warning',
        );
    };

    /**
     * Make a persona out of a card, so the card can be played.
     *
     * The persona is a copy: the card keeps its own chats, and editing the
     * persona later never changes what other people see when they talk to it.
     */
    const handlePlayAs = (character: CharacterSummary) => {
        personaFromCard.mutate(
            { characterId: character.id, scope: 'profile' },
            {
                onSuccess: (result) =>
                    pushToast(
                        `${result.persona.name} is now a persona. Pick it from a chat header, or make it the default in Settings → Personas.`,
                        'success',
                    ),
                onError: (error) => pushToast(error.message, 'error'),
            },
        );
    };

    const handleToggleFavorite = (character: CharacterSummary) => {
        favoriteMutation.mutate(
            { id: character.id, favorite: !character.fav },
            {
                onSuccess: () =>
                    pushToast(
                        character.fav
                            ? `Removed "${character.name}" from favorites.`
                            : `Added "${character.name}" to favorites.`,
                        'success',
                    ),
                onError: (error) => pushToast(error.message, 'error'),
            },
        );
    };

    const handleBulkFavorite = (ids: string[], favorite: boolean) => {
        bulkMutation.mutate(
            { action: favorite ? 'favorite' : 'unfavorite', ids },
            {
                onSuccess: (result) => {
                    if (result.characters.length > 0) {
                        pushToast(
                            t(favorite ? 'app.bulkFavorited' : 'app.bulkUnfavorited') +
                                ` (${tp('libraryCharacters', result.characters.length)})`,
                            'success',
                        );
                    }
                    handleBulkErrors(result.errors);
                },
                onError: (error) => pushToast(error.message, 'error'),
            },
        );
    };

    const handleBulkTag = (ids: string[], mode: 'add' | 'remove', tag: string) => {
        bulkMutation.mutate(
            { action: mode === 'add' ? 'add-tags' : 'remove-tags', ids, tags: [tag] },
            {
                onSuccess: (result) => {
                    if (result.characters.length > 0) {
                        pushToast(
                            t(mode === 'add' ? 'app.bulkTagged' : 'app.bulkUntagged', { tag }) +
                                ` (${tp('libraryCharacters', result.characters.length)})`,
                            'success',
                        );
                    }
                    handleBulkErrors(result.errors);
                },
                onError: (error) => pushToast(error.message, 'error'),
            },
        );
    };

    const handleBulkDelete = (ids: string[]) => {
        bulkMutation.mutate(
            { action: 'delete', ids },
            {
                onSuccess: (result) => {
                    if (result.deleted.length > 0) {
                        pushToast(
                            t('app.deleted', { cards: tp('libraryCharacters', result.deleted.length) }),
                            'success',
                        );
                    }
                    handleBulkErrors(result.errors);
                },
                onError: (error) => pushToast(error.message, 'error'),
            },
        );
    };

    const handleCreateChat = async (greetingIndex?: number) => {
        if (!selectedCharacterId) {
            return;
        }
        try {
            const chat = await createChatMutation.mutateAsync(
                greetingIndex === undefined ? undefined : { greetingIndex },
            );
            selectChat(chat.chatId);
            setGreetingMode(null);
            pushToast(t('app.newChat'), 'success');
        } catch (error) {
            pushErrorToast('app.createChatFailed', error);
        }
    };

    const handleSwitchGreeting = async (greetingIndex: number) => {
        try {
            await setGreetingMutation.mutateAsync(greetingIndex);
            setGreetingMode(null);
            pushToast(t('app.greetingSwitched'), 'success');
        } catch (error) {
            pushErrorToast('app.switchGreetingFailed', error);
        }
    };

    const greetings = characterQuery.data
        ? [
              { index: 0, text: characterQuery.data.card.first_mes },
              ...characterQuery.data.card.alternate_greetings.map((text, index) => ({ index: index + 1, text })),
          ].filter((greeting) => greeting.text.trim().length > 0)
        : [];

    const handleNewChat = () => {
        if (!selectedCharacterId) {
            return;
        }
        // Only interrupt with a picker when there is something to choose.
        if (greetings.length > 1) {
            setGreetingMode('new');
            return;
        }
        void handleCreateChat();
    };

    const handleNewGroupChat = async () => {
        if (!selectedGroupId) {
            return;
        }
        const groupId = selectedGroupId;
        try {
            const { chat } = await createGroupChatMutation.mutateAsync(undefined);
            // The user may have switched away while the greetings were seeded.
            if (useAppStore.getState().selectedGroupId === groupId) {
                selectChat(chat.chatId);
            }
            pushToast(t('app.newGroupChat'), 'success');
        } catch (error) {
            pushErrorToast('app.createGroupChatFailed', error);
        }
    };

    /**
     * Creating a group also opens its first chat: the server seeds one greeting
     * from each member, so the group is ready to talk to immediately. Editing
     * the selected group keeps the chat the user is reading.
     */
    const handleGroupSaved = async (group: { id: string }, created: boolean) => {
        if (!created) {
            if (selectedGroupId !== group.id) {
                selectGroup(group.id);
            }
            return;
        }

        selectGroup(group.id);
        try {
            const { chat } = await createGroupChatMutation.mutateAsync({ groupId: group.id });
            // Do not move a different view onto the new group's chat.
            if (useAppStore.getState().selectedGroupId === group.id) {
                selectChat(chat.chatId);
            }
        } catch (error) {
            pushErrorToast('app.startGroupChatFailed', error);
        }
    };

    const handleLogout = async () => {
        try {
            await logoutMutation.mutateAsync();
        } catch (error) {
            // An open desktop install has nothing to sign out of. The button is
            // hidden there, so this is the stale-tab path; say what happened
            // rather than reporting a failure that leaves the app unchanged.
            if (error instanceof ApiError && error.code === 'NO_PASSWORD') {
                pushToast(t('app.noPasswordSession'), 'info');
                return;
            }
            pushErrorToast('app.signOutFailed', error);
        }
    };

    return (
        <div className="flex h-dvh overflow-hidden">
            {/* The shell removes the native frame, so the page carries the bar.
                It floats over the two headers rather than taking a row of its
                own; a browser gets `null` and keeps the browser's chrome. */}
            {authStatus.data?.titleBar ? <TitleBar geometry={authStatus.data.titleBar} /> : null}

            {sidebarOpen ? (
                <button
                    type="button"
                    className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[2px] md:hidden"
                    onClick={() => setSidebarOpen(false)}
                    aria-label={t('sidebar.closeLibrary')}
                />
            ) : null}

            <Sidebar
                characters={characters}
                loading={charactersQuery.isLoading}
                selectedCharacterId={selectedCharacterId}
                onSelect={selectCharacter}
                onEditCharacter={(id) => setEditingCharacterId(id)}
                onPlayAsCharacter={handlePlayAs}
                onToggleFavorite={handleToggleFavorite}
                onBulkFavorite={handleBulkFavorite}
                onBulkTag={handleBulkTag}
                onBulkDelete={handleBulkDelete}
                libraryBusy={favoriteMutation.isPending || bulkMutation.isPending}
                groups={groups}
                groupsLoading={groupsQuery.isLoading}
                selectedGroupId={selectedGroupId}
                libraryTab={libraryTab}
                onSelectLibraryTab={setLibraryTab}
                gamePacks={gamePacksQuery.data?.packs ?? []}
                gameSaves={gameSavesQuery.data?.saves ?? []}
                gamesLoading={gamePacksQuery.isLoading || gameSavesQuery.isLoading}
                selectedGameId={selectedGameId}
                onSelectGame={selectGame}
                onStartGame={(packId) => void handleStartGame(packId)}
                onRemoveGamePack={(pack) => void handleRemoveGamePack(pack)}
                onRemoveGameSave={(save) => void handleRemoveGameSave(save)}
                onInstallGamePacks={(files) => void handleInstallGamePacks(files)}
                onAddSampleGame={() => void handleAddSampleGame()}
                installingGamePack={importGamePack.isPending}
                addingSampleGame={addSampleGame.isPending}
                startingGamePackId={startingPackId}
                onSelectGroup={selectGroup}
                onNewGroup={() => setGroupEditor({ mode: 'create' })}
                onEditGroup={(id) => setGroupEditor({ mode: 'edit', id })}
                onImportFromInstall={() => setImportFromInstallOpen(true)}
                onDistillBook={() => setDistillOpen(true)}
                onAddSample={() => handleAddSample()}
                addingSample={addSampleMutation.isPending}
                onNewCharacter={() => setNewCharacterOpen(true)}
                onImport={(files) => void handleImport(files)}
                importing={importMutation.isPending}
                providers={settings?.providers ?? []}
                activeProviderId={activeProvider?.id ?? null}
                onSwitchProvider={(id) => void handleSwitchProvider(id)}
                activeProviderName={activeProvider?.name ?? null}
                activeProviderReady={activeProviderReady}
                profiles={profilesQuery.data?.profiles ?? []}
                activeProfileId={profilesQuery.data?.activeProfileId ?? null}
                switchingProfile={activateProfile.isPending}
                onShareCharacter={(character, action) => void handleShareCharacter(character, action)}
                onSwitchProfile={(id) => void handleSwitchProfile(id)}
                onManageProfiles={() => openSettings('profiles')}
                onOpenSettings={() => openSettings()}
                onLogout={openSession ? null : () => void handleLogout()}
                loggingOut={logoutMutation.isPending}
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                titleBarHeight={titleBarHeight}
            />

            <main className="flex min-w-0 flex-1 flex-col">
                {selectedGameId ? (
                    <GamePane
                        bundle={gameQuery.data ?? null}
                        loading={gameQuery.isLoading}
                        saveId={selectedGameId}
                        onOpenSidebar={() => setSidebarOpen(true)}
                        titleBarHeight={titleBarHeight}
                        pushErrorToast={pushErrorToast}
                    />
                ) : selectedGroup ? (
                    <GroupChatView
                        group={selectedGroup}
                        personas={settings?.personas ?? []}
                        activePersonaId={settings?.activePersonaId ?? null}
                        chats={groupChats}
                        chatsLoading={groupChatsQuery.isLoading}
                        selectedChatId={selectedChatId}
                        creatingChat={createGroupChatMutation.isPending}
                        onSelectChat={selectChat}
                        onNewChat={() => void handleNewGroupChat()}
                        onOpenSidebar={() => setSidebarOpen(true)}
                        onOpenSettings={(section) => openSettings(section)}
                        onEditGroup={() => setGroupEditor({ mode: 'edit', id: selectedGroup.id })}
                        titleBarHeight={titleBarHeight}
                    />
                ) : (
                    <ChatView
                        character={selectedCharacter}
                        characterDetail={characterQuery.data ?? null}
                        personas={settings?.personas ?? []}
                        activePersonaId={settings?.activePersonaId ?? null}
                        chats={chats}
                        chatsLoading={chatsQuery.isLoading}
                        selectedChatId={selectedChatId}
                        onSelectChat={selectChat}
                        onNewChat={handleNewChat}
                        onSwitchGreeting={() => setGreetingMode('switch')}
                        creatingChat={createChatMutation.isPending}
                        onOpenSettings={(section) => openSettings(section)}
                        onOpenSidebar={() => setSidebarOpen(true)}
                        onOpenLibrary={() => setSidebarOpen(true)}
                        titleBarHeight={titleBarHeight}
                    />
                )}
            </main>

            <Modal open={packNotes.length > 0} onClose={() => setPackNotes([])} title={t('game.packNotesTitle')}>
                <p className="text-sm text-muted">{t('game.packNotesDescription')}</p>
                {packNotes.map(({ id, name, notes }) => (
                    <section key={id} className="mt-4">
                        <h3 className="text-sm font-medium text-parchment">{name}</h3>
                        <ul className="mt-1 space-y-1 break-all text-sm text-muted">
                            {notes.map(({ file, path }) => (
                                <li key={JSON.stringify([file, path])}>
                                    <code>
                                        {file}: {path}
                                    </code>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </Modal>
            <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />

            <ImportFromInstall open={importFromInstallOpen} onClose={() => setImportFromInstallOpen(false)} />

            <BookDistillDialog open={distillOpen} onClose={() => setDistillOpen(false)} />

            <CharacterEditor characterId={editingCharacterId} onClose={() => setEditingCharacterId(null)} />
            <NewCharacterDialog
                // A fresh mount per opening, so the draft never survives a cancel.
                key={newCharacterOpen ? 'open' : 'closed'}
                open={newCharacterOpen}
                onClose={() => setNewCharacterOpen(false)}
                // The card exists at this point; the editor is where its other
                // twelve fields are filled in, so creation hands straight over.
                onCreated={(id) => setEditingCharacterId(id)}
            />

            <GroupEditor
                open={groupEditor !== null}
                group={editingGroup}
                characters={characters}
                onClose={() => setGroupEditor(null)}
                onSaved={(group, created) => void handleGroupSaved(group, created)}
                onDeleted={(id) => {
                    if (selectedGroupId === id) {
                        selectGroup(null);
                    }
                }}
            />

            <Modal
                open={greetingMode !== null}
                onClose={() => setGreetingMode(null)}
                title={t(greetingMode === 'switch' ? 'app.switchGreeting' : 'app.startNewChat')}
                widthClassName="max-w-2xl"
            >
                <div className="max-h-[70vh] space-y-2 overflow-y-auto p-5">
                    <p className="text-sm leading-relaxed text-muted">
                        {t(greetingMode === 'switch' ? 'app.switchGreetingBody' : 'app.chooseGreeting')}
                    </p>
                    {greetings.map((greeting) => (
                        <button
                            key={greeting.index}
                            type="button"
                            className="w-full rounded-xl border border-line bg-surface/60 p-3 text-left transition hover:border-amber/40"
                            onClick={() =>
                                void (greetingMode === 'switch'
                                    ? handleSwitchGreeting(greeting.index)
                                    : handleCreateChat(greeting.index))
                            }
                            disabled={createChatMutation.isPending || setGreetingMutation.isPending}
                        >
                            <div className="mb-1 text-footnote uppercase tracking-wider text-muted">
                                {greeting.index === 0
                                    ? t('app.firstMessage')
                                    : t('app.alternateGreeting', { index: greeting.index })}
                            </div>
                            <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-parchment-dim">
                                {macroContext ? substituteMacros(greeting.text, macroContext) : greeting.text}
                            </p>
                        </button>
                    ))}
                </div>
            </Modal>

            {dragging ? (
                <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-ink/80 backdrop-blur-sm">
                    <div className="rounded-2xl border-2 border-dashed border-amber/60 px-10 py-8 text-center">
                        <p className="font-display text-lg text-parchment">{t('app.dropCardTitle')}</p>
                        <p className="mt-1 text-sm text-muted">{t('app.dropCardHint')}</p>
                    </div>
                </div>
            ) : null}

            <SkinApplier />
            <LocaleSync />
            <ConfirmHost />
            <ToastViewport />
        </div>
    );
}

/**
 * The game pane, with the two writes a run needs.
 *
 * Kept a component of its own so `MainApp` does not grow a third set of
 * mutation handlers beside the character's and the group's; the write hooks
 * live with the save id they belong to.
 */
function GamePane({
    bundle,
    loading,
    saveId,
    onOpenSidebar,
    titleBarHeight,
    pushErrorToast,
}: {
    bundle: GameSaveBundle | null;
    loading: boolean;
    saveId: string;
    onOpenSidebar: () => void;
    titleBarHeight: number;
    pushErrorToast: ReturnType<typeof useErrorToast>;
}) {
    const { t } = useI18n();
    const complete = useCompleteGameTask(saveId);
    const dismiss = useDismissGameTask(saveId);
    const progress = useSetGameTaskProgress(saveId);
    const clearProgress = useClearGameTaskProgress(saveId);

    if (loading) {
        return (
            <div className="flex flex-1 items-center justify-center">
                <Spinner size={20} />
            </div>
        );
    }
    if (!bundle) {
        return <p className="p-6 text-sm text-muted">{t('game.gameMissing')}</p>;
    }

    return (
        <GameView
            bundle={bundle}
            saveId={saveId}
            onOpenSidebar={onOpenSidebar}
            titleBarHeight={titleBarHeight}
            writeBusy={complete.isPending || dismiss.isPending || progress.isPending || clearProgress.isPending}
            onCompleteTask={(taskId, elapsedSeconds) =>
                complete.mutate(
                    { taskId, ...(elapsedSeconds === undefined ? {} : { elapsedSeconds }) },
                    { onError: (error: unknown) => pushErrorToast('game.taskFailed', error) },
                )
            }
            onDismissTask={(taskId) =>
                dismiss.mutate(taskId, { onError: (error) => pushErrorToast('game.taskFailed', error) })
            }
            onTaskProgress={(taskId, next) => {
                const fail = (error: unknown) => pushErrorToast('game.taskFailed', error);
                if (next === null) {
                    clearProgress.mutate(taskId, { onError: fail });
                } else {
                    progress.mutate({ taskId, progress: next }, { onError: fail });
                }
            }}
        />
    );
}
