import type {
    CharacterSummary,
    GamePackSummary,
    GameSaveSummary,
    GroupView,
    ProfileSummary,
    ProviderPublic,
} from '@catcup/shared';
import {
    BookOpen,
    FolderInput,
    Gamepad2,
    LogOut,
    Pencil,
    Search,
    Settings2,
    Upload,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';
import type { LibraryTab } from '../store/app';
import { CharacterAvatar } from './CharacterAvatar';
import { CharacterLibrary } from './CharacterLibrary';
import { GameLibrary } from './GameLibrary';
import { Logo } from './Logo';
import { ProfileSwitcher } from './ProfileSwitcher';
import { Select } from './Select';
import { Spinner } from './Spinner';

interface SidebarProps {
    characters: CharacterSummary[];
    loading: boolean;
    selectedCharacterId: string | null;
    onSelect: (id: string) => void;
    onEditCharacter: (id: string) => void;
    /** Create a persona from a card, so it can be played rather than talked to. */
    onPlayAsCharacter: (character: CharacterSummary) => void;
    onToggleFavorite: (character: CharacterSummary) => void;
    onBulkFavorite: (ids: string[], favorite: boolean) => void;
    onBulkTag: (ids: string[], mode: 'add' | 'remove', tag: string) => void;
    onBulkDelete: (ids: string[]) => void;
    libraryBusy: boolean;
    groups: GroupView[];
    groupsLoading: boolean;
    selectedGroupId: string | null;
    libraryTab: LibraryTab;
    onSelectLibraryTab: (tab: LibraryTab) => void;
    gamePacks: GamePackSummary[];
    gameSaves: GameSaveSummary[];
    gamesLoading: boolean;
    selectedGameId: string | null;
    onSelectGame: (id: string) => void;
    onStartGame: (packId: string) => void;
    onRemoveGamePack: (pack: GamePackSummary) => void;
    onRemoveGameSave: (save: GameSaveSummary) => void;
    onInstallGamePacks: (files: File[]) => void;
    onAddSampleGame: () => void;
    installingGamePack: boolean;
    addingSampleGame: boolean;
    startingGamePackId: string | null;
    onSelectGroup: (id: string) => void;
    onNewGroup: () => void;
    onEditGroup: (id: string) => void;
    onImportFromInstall: () => void;
    onDistillBook: () => void;
    onAddSample: () => void;
    addingSample: boolean;
    /** Open the New character dialog, from the toolbar and from the empty state. */
    onNewCharacter: () => void;
    onImport: (files: File[]) => void;
    importing: boolean;
    providers: ProviderPublic[];
    activeProviderId: string | null;
    onSwitchProvider: (id: string) => void;
    profiles: ProfileSummary[];
    activeProfileId: string | null;
    switchingProfile: boolean;
    onShareCharacter: (character: CharacterSummary, action: 'move' | 'copy') => void;
    onSwitchProfile: (id: string) => void;
    onManageProfiles: () => void;
    activeProviderName: string | null;
    activeProviderReady: boolean;
    onOpenSettings: () => void;
    /**
     * Omitted when the install has no password: an open desktop session has
     * nothing to sign out of, and offering the action led to a login screen
     * that could not accept a password that does not exist.
     */
    onLogout: (() => void) | null;
    loggingOut: boolean;
    open: boolean;
    onClose: () => void;
    /**
     * Height of the desktop shell's title bar, which floats over this rail.
     * `0` in a browser, where there is no bar to clear.
     */
    titleBarHeight: number;
}

const ACTIVATION_KEYS = [
    'sidebar.activation.natural',
    'sidebar.activation.list',
    'sidebar.activation.manual',
    'sidebar.activation.pooled',
] as const;

export function Sidebar({
    characters,
    loading,
    selectedCharacterId,
    onSelect,
    onEditCharacter,
    onPlayAsCharacter,
    onToggleFavorite,
    onBulkFavorite,
    onBulkTag,
    onBulkDelete,
    libraryBusy,
    groups,
    groupsLoading,
    selectedGroupId,
    libraryTab,
    onSelectLibraryTab,
    gamePacks,
    gameSaves,
    gamesLoading,
    selectedGameId,
    onSelectGame,
    onStartGame,
    onRemoveGamePack,
    onRemoveGameSave,
    onInstallGamePacks,
    onAddSampleGame,
    installingGamePack,
    addingSampleGame,
    startingGamePackId,
    onSelectGroup,
    onNewGroup,
    onEditGroup,
    onImportFromInstall,
    onDistillBook,
    onAddSample,
    addingSample,
    onNewCharacter,
    onImport,
    importing,
    providers,
    activeProviderId,
    onSwitchProvider,
    profiles,
    activeProfileId,
    switchingProfile,
    onShareCharacter,
    onSwitchProfile,
    onManageProfiles,
    activeProviderName,
    activeProviderReady,
    onOpenSettings,
    onLogout,
    loggingOut,
    open,
    onClose,
    titleBarHeight,
}: SidebarProps) {
    const { t, tp } = useI18n();
    // The desktop shell floats its window buttons over this rail's top-right
    // corner, so the brand row starts below them instead of under them. Zero
    // in a browser, which is also where the strip is absent entirely.
    const dragRegion = titleBarHeight > 0 ? { paddingTop: titleBarHeight } : undefined;

    const [query, setQuery] = useState('');

    /** The search box says what it searches, and the three tabs search three things. */
    const searchLabel = () =>
        libraryTab === 'games'
            ? t('game.searchGames')
            : libraryTab === 'groups'
              ? t('sidebar.searchGroups')
              : t('sidebar.searchCharacters');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const normalizedQuery = query.trim().toLowerCase();
    const switchableProviders = providers.filter((provider) => provider.enabled);
    const filteredGroups = normalizedQuery
        ? groups.filter(
              (group) =>
                  group.name.toLowerCase().includes(normalizedQuery) ||
                  group.memberDetails.some((member) => member.name.toLowerCase().includes(normalizedQuery)),
          )
        : groups;

    const handleFiles = (files: FileList | null) => {
        if (!files || files.length === 0) {
            return;
        }
        onImport(Array.from(files));
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const tabButton = (tab: LibraryTab, label: string, icon: ReactNode) => (
        <button
            type="button"
            onClick={() => onSelectLibraryTab(tab)}
            className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition',
                libraryTab === tab
                    ? 'bg-surface-2 text-parchment ring-1 ring-amber/25'
                    : 'text-muted hover:text-parchment-dim',
            )}
            aria-pressed={libraryTab === tab}
        >
            {icon}
            {label}
        </button>
    );

    return (
        <aside
            className={cn(
                'fixed inset-y-0 left-0 z-40 flex w-[286px] flex-col border-r border-line-soft bg-ink-soft/95 backdrop-blur-xl transition-transform duration-200 md:static md:z-auto md:translate-x-0 md:bg-ink-soft/55',
                open ? 'translate-x-0 shadow-float' : '-translate-x-full md:translate-x-0',
            )}
            aria-label={t('sidebar.library')}
        >
            <div className="flex items-center gap-3 px-4 pb-3 pt-5" style={dragRegion}>
                <Logo size={38} className="shrink-0 text-amber" />
                <div className="min-w-0 flex-1">
                    <h1 className="truncate font-display text-lg leading-tight tracking-wide text-parchment">
                        CatCup Tavern
                    </h1>
                    <p className="text-footnote text-muted">{t('sidebar.tagline')}</p>
                </div>
                <button
                    type="button"
                    className="icon-btn md:hidden"
                    onClick={onClose}
                    aria-label={t('sidebar.closeLibrary')}
                >
                    <X size={18} />
                </button>
            </div>

            <div className="mx-3 mb-2 grid grid-cols-3 gap-1 rounded-xl border border-line/70 bg-ink/50 p-1">
                {tabButton('characters', t('sidebar.charactersTab'), <BookOpen size={13} />)}
                {tabButton('groups', t('sidebar.groupsTab'), <Users size={13} />)}
                {tabButton('games', t('sidebar.gamesTab'), <Gamepad2 size={13} />)}
            </div>

            <div className="px-3 pb-2">
                <div className="relative">
                    <Search
                        size={15}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={searchLabel()}
                        className="input-shell py-2 pl-9 text-sm"
                        aria-label={searchLabel()}
                    />
                </div>
            </div>

            {libraryTab === 'games' ? null : libraryTab === 'characters' ? (
                <div className="px-3 pb-3">
                    <div className="flex gap-1.5">
                        <button
                            type="button"
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 text-sm text-muted transition hover:border-amber/50 hover:text-parchment disabled:cursor-not-allowed disabled:opacity-50"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={importing}
                        >
                            {importing ? <Spinner size={15} /> : <Upload size={16} />}
                            {importing ? t('sidebar.importing') : t('sidebar.import')}
                        </button>
                        <button
                            type="button"
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 text-sm text-muted transition hover:border-amber/50 hover:text-parchment"
                            onClick={onNewCharacter}
                        >
                            <UserPlus size={16} />
                            {t('sidebar.new')}
                        </button>
                    </div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".png,.json,.charx,.catcup"
                        multiple
                        className="hidden"
                        onChange={(event) => handleFiles(event.target.files)}
                    />
                    <button
                        type="button"
                        className="mt-2 flex w-full items-center justify-center gap-2 text-xs text-muted transition hover:text-parchment"
                        onClick={onImportFromInstall}
                    >
                        <FolderInput size={14} />
                        {t('sidebar.importFromAnotherApp')}
                    </button>
                    <button
                        type="button"
                        className="mt-1 flex w-full items-center justify-center gap-2 text-xs text-muted transition hover:text-parchment"
                        onClick={onDistillBook}
                    >
                        <BookOpen size={14} />
                        {t('sidebar.distillFromBook')}
                    </button>
                </div>
            ) : (
                <div className="px-3 pb-3">
                    <button
                        type="button"
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 text-sm text-muted transition hover:border-amber/50 hover:text-parchment"
                        onClick={onNewGroup}
                    >
                        <Users size={16} />
                        {t('sidebar.newGroup')}
                    </button>
                </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {libraryTab === 'games' ? (
                    <GameLibrary
                        packs={gamePacks}
                        saves={gameSaves}
                        loading={gamesLoading}
                        query={query}
                        selectedSaveId={selectedGameId}
                        onSelectSave={onSelectGame}
                        onStart={onStartGame}
                        onRemovePack={onRemoveGamePack}
                        onRemoveSave={onRemoveGameSave}
                        onInstall={onInstallGamePacks}
                        onAddSample={onAddSampleGame}
                        installing={installingGamePack}
                        addingSample={addingSampleGame}
                        startingPackId={startingGamePackId}
                    />
                ) : libraryTab === 'characters' ? (
                    <CharacterLibrary
                        characters={characters}
                        profileId={activeProfileId}
                        onShare={onShareCharacter}
                        loading={loading}
                        query={query}
                        onClearQuery={() => setQuery('')}
                        selectedCharacterId={selectedCharacterId}
                        onSelect={onSelect}
                        onEdit={onEditCharacter}
                        onPlayAs={onPlayAsCharacter}
                        onToggleFavorite={onToggleFavorite}
                        onBulkFavorite={onBulkFavorite}
                        onBulkTag={onBulkTag}
                        onBulkDelete={onBulkDelete}
                        onAddSample={onAddSample}
                        addingSample={addingSample}
                        onNewCharacter={onNewCharacter}
                        busy={libraryBusy}
                    />
                ) : groupsLoading ? (
                    <div className="flex justify-center py-10">
                        <Spinner size={18} className="text-muted" />
                    </div>
                ) : filteredGroups.length === 0 ? (
                    <div className="px-4 py-10 text-center text-sm leading-relaxed text-muted">
                        {groups.length === 0 ? (
                            <>
                                <p>{t('sidebar.noGroups')}</p>
                                <button type="button" className="btn-ghost mx-auto mt-3" onClick={onNewGroup}>
                                    <Users size={15} />
                                    {t('sidebar.newGroup')}
                                </button>
                            </>
                        ) : (
                            t('sidebar.noGroupsMatch')
                        )}
                    </div>
                ) : (
                    <div className="space-y-1">
                        {filteredGroups.map((group) => {
                            const active = group.id === selectedGroupId;
                            return (
                                <div
                                    key={group.id}
                                    className={cn(
                                        'flex items-center rounded-xl transition',
                                        active ? 'bg-surface-2 ring-1 ring-amber/25' : 'hover:bg-surface/70',
                                    )}
                                >
                                    <button
                                        type="button"
                                        onClick={() => onSelectGroup(group.id)}
                                        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2.5 py-2 text-left"
                                    >
                                        <CharacterAvatar
                                            name={group.name}
                                            src={
                                                group.memberDetails.find((member) => member.avatarUrl)?.avatarUrl ??
                                                null
                                            }
                                            size={38}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="flex items-center gap-1.5">
                                                <span className="truncate text-sm font-medium text-parchment">
                                                    {group.name}
                                                </span>
                                                {group.disabled_members.length > 0 ? (
                                                    <span
                                                        className="size-1.5 shrink-0 rounded-full bg-muted/60"
                                                        title={t('sidebar.someMembersMuted')}
                                                    />
                                                ) : null}
                                            </span>
                                            <span className="block truncate text-footnote text-muted">
                                                {tp('groupMembers', group.memberDetails.length)} ·{' '}
                                                {t(
                                                    ACTIVATION_KEYS[group.activation_strategy] ??
                                                        'sidebar.activation.natural',
                                                )}
                                            </span>
                                        </span>
                                        {active ? <span className="size-1.5 shrink-0 rounded-full bg-amber" /> : null}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onEditGroup(group.id)}
                                        aria-label={t('sidebar.editGroup', { name: group.name })}
                                        className="icon-btn mr-1.5 size-7 shrink-0 text-muted hover:text-parchment"
                                    >
                                        <Pencil size={13} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="border-t border-line-soft px-3 py-3">
                <ProfileSwitcher
                    profiles={profiles ?? []}
                    activeProfileId={activeProfileId}
                    providerLine={activeProviderName ?? t('sidebar.noProviderConfigured')}
                    providerReady={activeProviderReady}
                    switching={switchingProfile}
                    onSwitch={onSwitchProfile}
                    onManage={onManageProfiles}
                />
                <div className="mb-2 rounded-lg bg-surface/60 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-caption uppercase tracking-[0.14em] text-muted">
                            {t('sidebar.activeProvider')}
                        </p>
                        <span
                            className={cn(
                                'size-2 shrink-0 rounded-full',
                                activeProviderReady ? 'bg-sage' : 'bg-amber/70',
                            )}
                            title={activeProviderReady ? t('sidebar.providerReady') : t('sidebar.apiKeyMayBeRequired')}
                        />
                    </div>
                    {switchableProviders.length > 1 ? (
                        <Select
                            label={t('sidebar.activeProvider')}
                            hideLabel
                            size="sm"
                            className="mt-1"
                            value={activeProviderId ?? ''}
                            onChange={onSwitchProvider}
                            options={switchableProviders.map((provider) => ({
                                value: provider.id,
                                label: `${provider.name}${provider.defaultModel ? ` — ${provider.defaultModel}` : ''}`,
                            }))}
                        />
                    ) : (
                        <p className="truncate text-xs text-parchment-dim">
                            {activeProviderName ?? t('sidebar.notConfigured')}
                        </p>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <button type="button" className="btn-ghost flex-1 justify-start" onClick={onOpenSettings}>
                        <Settings2 size={16} />
                        {t('sidebar.settings')}
                    </button>
                    {onLogout ? (
                        <button
                            type="button"
                            className="icon-btn"
                            onClick={onLogout}
                            disabled={loggingOut}
                            title={t('sidebar.signOut')}
                            aria-label={t('sidebar.signOut')}
                        >
                            {loggingOut ? <Spinner size={16} /> : <LogOut size={17} />}
                        </button>
                    ) : null}
                </div>
            </div>
        </aside>
    );
}
