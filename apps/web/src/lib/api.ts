import type {
    AliasEstimate,
    AliasRun,
    AttachImageRequest,
    AuthPasswordResponse,
    AuthStatus,
    CharacterBulkRequest,
    CharacterBulkResponse,
    CharacterCreateRequest,
    CharacterDetail,
    CharacterExportFormat,
    CharacterPatch,
    CharacterSummary,
    ChatDetail,
    ChatMessage,
    ChatSummary,
    ContextPreview,
    CreateCharacterResponse,
    DirectorCast,
    DirectorConfig,
    DirectorConfigPatch,
    DirectorView,
    DistillAccepted,
    DistillAcceptInput,
    DistillBookEstimate,
    DistilledBook,
    DistillRun,
    DraftImagePromptRequest,
    DraftPortraitPromptRequest,
    ExistingInstallPlan,
    ExistingInstallResult,
    GameCheckpoint,
    GamePackFieldNote,
    GamePackSummary,
    GameSaveBundle,
    GameSaveSummary,
    GameTurnTrace,
    GameWriteResult,
    GeneratedImage,
    GenerateImageRequest,
    GroupChatDetail,
    GroupCreate,
    GroupPatch,
    GroupView,
    HealthResponse,
    ImageScope,
    ImportCharactersResponse,
    ImSettings as ImSettingsValue,
    ImStatusView,
    InstalledGamePack,
    ItemScope,
    Persona,
    PersonaView,
    PresetDetail,
    PresetSummary,
    ProfileCreate,
    ProfileRename,
    ProfileSummary,
    ProviderDraftTestInput,
    ProviderInput,
    ProviderPublic,
    ProviderTestResult,
    QuickReplyExecuteResponse,
    QuickReplySet,
    QuickReplySetView,
    RegexScriptPatch,
    RegexScriptView,
    SampleCharacterResponse,
    SettingsPatch,
    SettingsResponse,
    SharedItemActionResult,
    SharedItemKind,
    SkinManifest,
    SummarizeResponse,
    SummaryRecord,
    TelegramScanView,
    WorldAliasView,
    WorldDetail,
    WorldInfoEntryPatch,
    WorldSummary,
} from '@catcup/shared';

/** `?scope=shared` for the routes that take a create target. */
function scopeQuery(scope: ItemScope | undefined): string {
    return scope === 'shared' ? '?scope=shared' : '';
}

export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly code?: string,
    ) {
        super(message);
        this.name = 'ApiError';
    }
}

/** A chat addressed for the quick reply execute endpoints. */
export interface QuickReplyChatRef {
    kind: 'character' | 'group';
    /** Character id or group id, depending on `kind`. */
    id: string;
    chatId: string;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    const isFormData = init.body instanceof FormData;
    if (init.body && !isFormData && !headers.has('content-type')) {
        headers.set('content-type', 'application/json');
    }

    const response = await fetch(`/api${path}`, {
        credentials: 'same-origin',
        ...init,
        headers,
    });

    if (response.status === 401 && !path.startsWith('/auth/')) {
        window.dispatchEvent(new Event('catcup:unauthorized'));
    }

    if (!response.ok) {
        let body: unknown = null;
        try {
            body = await response.json();
        } catch {
            // Some errors have no JSON body.
        }
        const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
        throw new ApiError(
            typeof record.error === 'string' ? record.error : response.statusText || 'Request failed',
            response.status,
            typeof record.code === 'string' ? record.code : undefined,
        );
    }

    if (response.status === 204) {
        return undefined as T;
    }
    return (await response.json()) as T;
}

/** POST a JSON body and read the response as bytes (TTS audio). */
async function requestBlob(path: string, body: unknown, signal?: AbortSignal): Promise<Blob> {
    const response = await fetch(`/api${path}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        ...(signal ? { signal } : {}),
    });

    if (response.status === 401) {
        window.dispatchEvent(new Event('catcup:unauthorized'));
    }
    if (!response.ok) {
        let payload: unknown = null;
        try {
            payload = await response.json();
        } catch {
            // Binary or empty error bodies fall back to the status text.
        }
        const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
        throw new ApiError(
            typeof record.error === 'string' ? record.error : response.statusText || 'Request failed',
            response.status,
            typeof record.code === 'string' ? record.code : undefined,
        );
    }
    return response.blob();
}

export const api = {
    health: () => request<HealthResponse>('/health'),
    /**
     * Move or copy one library item between the profile and the shared scope.
     *
     * `scope` is where the item should end up. A move keeps the id, so every
     * chat, group membership and world link that names the item keeps working;
     * a copy takes a free id instead.
     */
    share: (kind: SharedItemKind, id: string, action: 'move' | 'copy', scope: ItemScope) =>
        request<SharedItemActionResult>(`/shared/${kind}/${encodeURIComponent(id)}/${action}?scope=${scope}`, {
            method: 'POST',
        }),
    personas: {
        create: (persona: Omit<Persona, 'id'>, scope: ItemScope) =>
            request<{ persona: PersonaView }>('/personas', {
                method: 'POST',
                body: JSON.stringify({ ...persona, scope }),
            }),
        /**
         * Make a persona out of a character card, so the card can be *played*
         * rather than talked to.
         *
         * The server decides which card fields travel — a persona carries the
         * card's description, personality, scenario and examples, never its
         * opening line, which belongs to the assistant.
         */
        fromCard: (characterId: string, scope: ItemScope) =>
            request<{ persona: PersonaView; card: string }>('/personas/from-card', {
                method: 'POST',
                body: JSON.stringify({ characterId, scope }),
            }),
        update: (id: string, patch: Partial<Omit<Persona, 'id'>>) =>
            request<{ persona: PersonaView }>(`/personas/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
            }),
        remove: (id: string) =>
            request<{ settings: SettingsResponse }>(`/personas/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    },
    imStatus: () => request<{ status: ImStatusView }>('/im/status'),
    setImToken: (token: string) =>
        request<{ status: ImStatusView }>('/im/telegram/token', {
            method: 'PUT',
            body: JSON.stringify({ token }),
        }),
    updateImSettings: (patch: { enabled?: boolean; ownerId?: string; notifyOnReply?: boolean }) =>
        request<{ settings: ImSettingsValue; status: ImStatusView }>('/im/settings', {
            method: 'PATCH',
            body: JSON.stringify(patch),
        }),
    worlds: {
        list: () => request<{ worlds: WorldSummary[] }>('/worlds'),
        get: (id: string) => request<{ world: WorldDetail }>(`/worlds/${encodeURIComponent(id)}`),
        import: (fileName: string | undefined, book: unknown, scope?: ItemScope) =>
            request<{ world: WorldDetail }>('/worlds/import', {
                method: 'POST',
                body: JSON.stringify({ fileName, book, ...(scope ? { scope } : {}) }),
            }),
        remove: (id: string) => request<{ ok: boolean }>(`/worlds/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        createEntry: (id: string) =>
            request<{ world: WorldDetail; uid?: number }>(`/worlds/${encodeURIComponent(id)}/entries`, {
                method: 'POST',
            }),
        duplicateEntry: (id: string, uid: number) =>
            request<{ world: WorldDetail; uid?: number }>(
                `/worlds/${encodeURIComponent(id)}/entries/${uid}/duplicate`,
                { method: 'POST' },
            ),
        updateEntry: (id: string, uid: number, patch: WorldInfoEntryPatch) =>
            request<{ world: WorldDetail; uid?: number }>(`/worlds/${encodeURIComponent(id)}/entries/${uid}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
            }),
        deleteEntry: (id: string, uid: number) =>
            request<{ world: WorldDetail; uid?: number }>(`/worlds/${encodeURIComponent(id)}/entries/${uid}`, {
                method: 'DELETE',
            }),
        reorderEntries: (id: string, uids: number[]) =>
            request<{ world: WorldDetail; uid?: number }>(`/worlds/${encodeURIComponent(id)}/entries/order`, {
                method: 'PUT',
                body: JSON.stringify({ uids }),
            }),
        aliases: (id: string) => request<WorldAliasView>(`/worlds/${encodeURIComponent(id)}/aliases`),
        setAliases: (id: string, uid: number, aliases: string[]) =>
            request<{ aliases: string[] }>(`/worlds/${encodeURIComponent(id)}/aliases/${uid}`, {
                method: 'PUT',
                body: JSON.stringify({ aliases }),
            }),
        clearAliases: (id: string, uid: number) =>
            request<{ ok: boolean }>(`/worlds/${encodeURIComponent(id)}/aliases/${uid}`, { method: 'DELETE' }),
        estimateAliases: (id: string, query: { uids?: number[]; includeExisting: boolean }) => {
            const params = new URLSearchParams({ includeExisting: String(query.includeExisting) });
            if (query.uids && query.uids.length > 0) {
                params.set('uids', query.uids.join(','));
            }
            return request<{ estimate: AliasEstimate }>(
                `/worlds/${encodeURIComponent(id)}/aliases/estimate?${params.toString()}`,
            );
        },
        aliasRuns: (id: string) => request<{ runs: AliasRun[] }>(`/worlds/${encodeURIComponent(id)}/aliases/runs`),
        aliasRun: (id: string, runId: string) =>
            request<{ run: AliasRun }>(`/worlds/${encodeURIComponent(id)}/aliases/runs/${encodeURIComponent(runId)}`),
        stopAliasRun: (id: string, runId: string) =>
            request<{ ok: boolean }>(
                `/worlds/${encodeURIComponent(id)}/aliases/runs/${encodeURIComponent(runId)}/stop`,
                { method: 'POST' },
            ),
        deleteAliasRun: (id: string, runId: string) =>
            request<{ ok: boolean }>(`/worlds/${encodeURIComponent(id)}/aliases/runs/${encodeURIComponent(runId)}`, {
                method: 'DELETE',
            }),
        applyAliases: (id: string, runId: string | null, entries: Array<{ uid: number; aliases: string[] }>) =>
            request<{ updated: number; kept: number }>(
                `/worlds/${encodeURIComponent(id)}/aliases/apply${runId ? `?runId=${encodeURIComponent(runId)}` : ''}`,
                { method: 'POST', body: JSON.stringify({ entries }) },
            ),
        exportUrl: (id: string) => `/api/worlds/${encodeURIComponent(id)}/export`,
    },
    context: {
        preview: async (characterId: string, chatId: string) => {
            const data = await request<{ context: ContextPreview }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/context`,
            );
            return data.context;
        },
    },
    skins: {
        list: () => request<{ skins: SkinManifest[] }>('/skins'),
        /**
         * Install from a file the person picked.
         *
         * A `.catcup` or a bare `manifest.json` — the server decides which by
         * looking at the bytes, so the client does not have to.
         */
        import: (file: File) => {
            const form = new FormData();
            form.append('file', file, file.name);
            return request<{ skin: SkinManifest; fileName: string }>('/skins/import', {
                method: 'POST',
                body: form,
            });
        },
        install: (manifest: SkinManifest) =>
            request<{ skin: SkinManifest }>(`/skins/${encodeURIComponent(manifest.id)}`, {
                method: 'PUT',
                body: JSON.stringify({ manifest }),
            }),
        remove: (id: string) => request<{ removed: boolean }>(`/skins/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        /**
         * The skin as a `.catcup` download.
         *
         * A plain `href` rather than a fetch: the browser's own download
         * handling is what names the file, and the route sets the disposition.
         * The archive is built on the server because a `.catcup` is a ZIP and
         * the ZIP writer is a server dependency.
         */
        exportUrl: (id: string) => `/api/skins/${encodeURIComponent(id)}/export`,
    },
    /**
     * Game packs and the saves of them.
     *
     * Split into two groups because they are two things: a pack is installed
     * once and read many times, and a save is one run of it. The bundle a
     * view renders is `games.get`, which sends the state, the declarations,
     * the views and every entity together — a first paint would otherwise be
     * three round trips and a view is meaningless without the state it reads.
     */
    gamePacks: {
        list: () => request<{ packs: GamePackSummary[] }>('/game-packs'),
        get: (id: string) => request<{ pack: InstalledGamePack }>(`/game-packs/${encodeURIComponent(id)}`),
        import: (file: File, options: { replace?: boolean } = {}) => {
            const form = new FormData();
            form.append('file', file, file.name);
            return request<{ pack: GamePackSummary; fileName: string; notes?: GamePackFieldNote[] }>(
                `/game-packs/import${options.replace ? '?replace=1' : ''}`,
                { method: 'POST', body: form },
            );
        },
        addSample: () => request<{ pack: GamePackSummary; created: boolean }>('/game-packs/sample', { method: 'POST' }),
        remove: (id: string) =>
            request<{ removed: boolean }>(`/game-packs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        /**
         * The media paths an install declared. A pack's `entity.media` and view
         * media name an **id**; the save bundle carries the id→path map, so a
         * view goes through `mediaUrl` in `lib/game` rather than building a URL
         * from an id as if it were a path.
         */
        mediaPaths: (id: string) => request<{ paths: string[] }>(`/game-packs/${encodeURIComponent(id)}/media`),
    },
    games: {
        list: () => request<{ saves: GameSaveSummary[] }>('/games'),
        get: (id: string) => request<GameSaveBundle>(`/games/${encodeURIComponent(id)}`),
        create: (packId: string, name?: string) =>
            request<{ save: GameSaveSummary }>('/games', {
                method: 'POST',
                body: JSON.stringify({ packId, ...(name ? { name } : {}) }),
            }),
        remove: (id: string) => request<{ removed: boolean }>(`/games/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        completeTask: (id: string, taskId: string, elapsedSeconds?: number) =>
            request<GameWriteResult>(`/games/${encodeURIComponent(id)}/tasks/${encodeURIComponent(taskId)}/complete`, {
                method: 'POST',
                body: JSON.stringify(elapsedSeconds === undefined ? {} : { elapsedSeconds }),
            }),
        dismissTask: (id: string, taskId: string) =>
            request<GameWriteResult>(`/games/${encodeURIComponent(id)}/tasks/${encodeURIComponent(taskId)}/dismiss`, {
                method: 'POST',
            }),
        /**
         * Start a task, or advance its tally or step.
         *
         * The server stamps `startedAt` itself, so no clock is ever sent from
         * here — what the browser does is say which task and how far.
         */
        setTaskProgress: (id: string, taskId: string, progress: { count?: number; step?: number }) =>
            request<{ save: GameSaveSummary }>(
                `/games/${encodeURIComponent(id)}/tasks/${encodeURIComponent(taskId)}/progress`,
                { method: 'PUT', body: JSON.stringify(progress) },
            ),
        clearTaskProgress: (id: string, taskId: string) =>
            request<{ save: GameSaveSummary }>(
                `/games/${encodeURIComponent(id)}/tasks/${encodeURIComponent(taskId)}/progress`,
                { method: 'DELETE' },
            ),
        setAutoSaveLimit: (id: string, autoSaveLimit: number) =>
            request<{ save: GameSaveSummary }>(`/games/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify({ autoSaveLimit }),
            }),
        checkpoints: (id: string) =>
            request<{ checkpoints: GameCheckpoint[] }>(`/games/${encodeURIComponent(id)}/saves`),
        saveNow: (id: string, label?: string) =>
            request<{ checkpoint: GameCheckpoint }>(`/games/${encodeURIComponent(id)}/saves`, {
                method: 'POST',
                body: JSON.stringify(label ? { label } : {}),
            }),
        removeCheckpoint: (id: string, checkpointId: string) =>
            request<{ removed: boolean }>(
                `/games/${encodeURIComponent(id)}/saves/${encodeURIComponent(checkpointId)}`,
                { method: 'DELETE' },
            ),
    },
    regex: {
        list: () => request<{ scripts: RegexScriptView[] }>('/regex'),
        create: (patch: RegexScriptPatch, scope?: ItemScope) =>
            request<{ script: RegexScriptView }>(`/regex${scopeQuery(scope)}`, {
                method: 'POST',
                body: JSON.stringify(patch),
            }),
        update: (id: string, patch: RegexScriptPatch) =>
            request<{ script: RegexScriptView }>(`/regex/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
            }),
        remove: (id: string) => request<{ ok: true }>(`/regex/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        reorder: (ids: string[], scope?: ItemScope) =>
            request<{ scripts: RegexScriptView[] }>(`/regex/order${scopeQuery(scope)}`, {
                method: 'PUT',
                body: JSON.stringify({ ids }),
            }),
        import: (data: unknown, mode: 'append' | 'replace', scope?: ItemScope) =>
            request<{ scripts: RegexScriptView[]; errors: string[] }>(`/regex/import${scopeQuery(scope)}`, {
                method: 'POST',
                body: JSON.stringify({ data, mode }),
            }),
        exportUrl: () => '/api/regex/export',
    },
    quickReplies: {
        list: () => request<{ sets: QuickReplySetView[] }>('/quick-replies'),
        create: (name: string, scope?: ItemScope) =>
            request<{ set: QuickReplySetView }>('/quick-replies', {
                method: 'POST',
                body: JSON.stringify({ name, ...(scope ? { scope } : {}) }),
            }),
        save: (id: string, set: QuickReplySet) =>
            request<{ set: QuickReplySetView; renamedFrom?: string }>(`/quick-replies/${encodeURIComponent(id)}`, {
                method: 'PUT',
                body: JSON.stringify(set),
            }),
        remove: (id: string) => request<{ ok: true }>(`/quick-replies/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        import: (data: unknown, name?: string, scope?: ItemScope) =>
            request<{ set: QuickReplySetView }>('/quick-replies/import', {
                method: 'POST',
                body: JSON.stringify({ data, name, ...(scope ? { scope } : {}) }),
            }),
        exportUrl: (id: string) => `/api/quick-replies/${encodeURIComponent(id)}/export`,
        execute: (target: QuickReplyChatRef, setId: string, qrId: number) => {
            const path =
                target.kind === 'character'
                    ? `/chats/${encodeURIComponent(target.id)}/${encodeURIComponent(target.chatId)}/quick-replies/execute`
                    : `/groups/${encodeURIComponent(target.id)}/chats/${encodeURIComponent(target.chatId)}/quick-replies/execute`;
            return request<QuickReplyExecuteResponse>(path, {
                method: 'POST',
                body: JSON.stringify({ setId, qrId }),
            });
        },
    },
    presets: {
        list: () => request<{ presets: PresetSummary[] }>('/presets'),
        get: (id: string) => request<{ preset: PresetDetail }>(`/presets/${encodeURIComponent(id)}`),
        import: (fileName: string | undefined, preset: unknown, scope?: ItemScope) =>
            request<{ preset: PresetDetail }>('/presets/import', {
                method: 'POST',
                body: JSON.stringify({ fileName, preset, ...(scope ? { scope } : {}) }),
            }),
        update: (id: string, patch: { prompts?: unknown[]; prompt_order?: unknown[] }) =>
            request<{ preset: PresetDetail }>(`/presets/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
            }),
        remove: (id: string) => request<{ ok: boolean }>(`/presets/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        exportUrl: (id: string) => `/api/presets/${encodeURIComponent(id)}/export`,
    },
    /** Scan a Telegram export's text; writes nothing. */
    scanTelegramExport: (raw: string) =>
        request<{ scan: TelegramScanView }>('/import/telegram/scan', {
            method: 'POST',
            body: JSON.stringify({ raw }),
        }),
    /** Write a scanned export as a chat on one character. */
    importTelegramExport: (raw: string, characterId: string, owner: string) =>
        request<{ chat: ChatDetail; imported: number }>('/import/telegram', {
            method: 'POST',
            body: JSON.stringify({ raw, characterId, owner }),
        }),
    importFromInstall: (path: string, dryRun: boolean) =>
        request<{ plan: ExistingInstallPlan } | { result: ExistingInstallResult }>('/import/sillytavern', {
            method: 'POST',
            body: JSON.stringify({ path, dryRun }),
        }),
    distill: {
        books: {
            list: async () => {
                const data = await request<{ books: DistilledBook[] }>('/distill/books');
                return data.books;
            },
            get: async (id: string) => {
                const data = await request<{ book: DistilledBook }>(`/distill/books/${encodeURIComponent(id)}`);
                return data.book;
            },
            upload: (file: File) => {
                const form = new FormData();
                form.append('file', file, file.name);
                return request<{ book: DistilledBook; estimate: DistillBookEstimate }>('/distill/books', {
                    method: 'POST',
                    body: form,
                });
            },
            remove: (id: string) =>
                request<{ ok: true }>(`/distill/books/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        },
        runs: {
            list: async () => {
                const data = await request<{ runs: DistillRun[] }>('/distill/runs');
                return data.runs;
            },
            get: async (id: string) => {
                const data = await request<{ run: DistillRun }>(`/distill/runs/${encodeURIComponent(id)}`);
                return data.run;
            },
            stop: (id: string) =>
                request<{ ok: boolean }>(`/distill/runs/${encodeURIComponent(id)}/stop`, { method: 'POST' }),
            accept: (id: string, input: DistillAcceptInput) =>
                request<{ run: DistillRun } & DistillAccepted>(`/distill/runs/${encodeURIComponent(id)}/accept`, {
                    method: 'POST',
                    body: JSON.stringify(input),
                }),
            discard: (id: string) =>
                request<{ ok: true }>(`/distill/runs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        },
        /**
         * The pipeline as a portable Claude Skill.
         *
         * A plain link rather than a fetch: the browser downloads the ZIP, and
         * the export needs no provider, model or uploaded book, so there is
         * nothing to wait for.
         */
        skillUrl: () => '/api/distill/skill',
    },
    auth: {
        status: () => request<AuthStatus>('/auth/status'),
        setup: (password: string) =>
            request<{ ok: true }>('/auth/setup', {
                method: 'POST',
                body: JSON.stringify({ password }),
            }),
        login: (password: string) =>
            request<{ ok: true }>('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ password }),
            }),
        logout: () => request<{ ok: true }>('/auth/logout', { method: 'POST' }),
        /** Desktop only: set the password, or pass '' to remove it. */
        setPassword: (password: string, currentPassword?: string) =>
            request<AuthPasswordResponse>('/auth/password', {
                method: 'PUT',
                body: JSON.stringify({ password, currentPassword }),
            }),
    },

    characters: {
        list: async () => {
            const data = await request<{ characters: CharacterSummary[] }>('/characters');
            return data.characters;
        },
        get: async (id: string) => {
            const data = await request<{ character: CharacterDetail }>(`/characters/${encodeURIComponent(id)}`);
            return data.character;
        },
        update: async (id: string, patch: CharacterPatch) => {
            const data = await request<{ character: CharacterDetail }>(`/characters/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
            });
            return data.character;
        },
        setFavorite: async (id: string, favorite: boolean) => {
            const data = await request<{ character: CharacterDetail }>(
                `/characters/${encodeURIComponent(id)}/favorite`,
                {
                    method: 'PATCH',
                    body: JSON.stringify({ favorite }),
                },
            );
            return data.character;
        },
        bulk: (body: CharacterBulkRequest) =>
            request<CharacterBulkResponse>('/characters/bulk', {
                method: 'POST',
                body: JSON.stringify(body),
            }),
        exportUrl: (id: string, format: CharacterExportFormat) =>
            `/api/characters/${encodeURIComponent(id)}/export?format=${format}`,
        import: (files: File[], scope?: ItemScope) => {
            const form = new FormData();
            for (const file of files) {
                form.append('files', file, file.name);
            }
            return request<ImportCharactersResponse>(`/characters/import${scopeQuery(scope)}`, {
                method: 'POST',
                body: form,
            });
        },
        sample: () => request<SampleCharacterResponse>('/characters/sample', { method: 'POST' }),
        create: (body: CharacterCreateRequest, scope?: ItemScope) =>
            request<CreateCharacterResponse>(`/characters${scopeQuery(scope)}`, {
                method: 'POST',
                body: JSON.stringify(body),
            }),
        lorebook: (id: string) =>
            request<{ world: WorldDetail; character: CharacterDetail; created: boolean }>(
                `/characters/${encodeURIComponent(id)}/lorebook`,
                { method: 'POST' },
            ),
        remove: (id: string) =>
            request<{ ok: true }>(`/characters/${encodeURIComponent(id)}`, {
                method: 'DELETE',
            }),
    },

    chats: {
        list: async (characterId: string) => {
            const data = await request<{ chats: ChatSummary[] }>(
                `/characters/${encodeURIComponent(characterId)}/chats`,
            );
            return data.chats;
        },
        create: async (characterId: string, body: { name?: string; greetingIndex?: number } = {}) => {
            const data = await request<{ chat: ChatDetail }>(`/characters/${encodeURIComponent(characterId)}/chats`, {
                method: 'POST',
                body: JSON.stringify(body),
            });
            return data.chat;
        },
        get: async (characterId: string, chatId: string) => {
            const data = await request<{ chat: ChatDetail }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}`,
            );
            return data.chat;
        },
        updateMessage: async (
            characterId: string,
            chatId: string,
            index: number,
            body: { message?: string; swipeId?: number },
        ) => {
            const data = await request<{ message: ChatMessage }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/messages/${index}`,
                {
                    method: 'PATCH',
                    body: JSON.stringify(body),
                },
            );
            return data.message;
        },
        deleteMessage: async (characterId: string, chatId: string, index: number) => {
            const data = await request<{ chat: ChatDetail }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/messages/${index}`,
                { method: 'DELETE' },
            );
            return data.chat;
        },
        remove: (characterId: string, chatId: string) =>
            request<{ ok: true }>(`/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}`, {
                method: 'DELETE',
            }),
        rename: async (characterId: string, chatId: string, name: string) => {
            const data = await request<{ chat: ChatDetail }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}`,
                { method: 'PATCH', body: JSON.stringify({ name }) },
            );
            return data.chat;
        },
        setPersona: async (characterId: string, chatId: string, personaId: string | null) => {
            const data = await request<{ chat: ChatDetail }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}`,
                { method: 'PATCH', body: JSON.stringify({ personaId }) },
            );
            return data.chat;
        },
        setGreeting: async (characterId: string, chatId: string, greetingIndex: number) => {
            const data = await request<{ chat: ChatDetail }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/greeting`,
                { method: 'POST', body: JSON.stringify({ greetingIndex }) },
            );
            return data.chat;
        },
        branch: async (characterId: string, chatId: string, index: number, name?: string) => {
            const data = await request<{ chat: ChatDetail }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/branch`,
                { method: 'POST', body: JSON.stringify({ index, name }) },
            );
            return data.chat;
        },
        /**
         * The game run a conversation is bound to, and the binding itself.
         *
         * `gameId: null` on the way in removes the key, which is what makes a
         * game chat an ordinary chat again — the chat keeps its history and
         * loses only the pointer.
         */
        game: {
            get: (characterId: string, chatId: string) =>
                request<{ game: { gameId: string } | null }>(
                    `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/game`,
                ),
            set: (characterId: string, chatId: string, gameId: string | null) =>
                request<{ game: { gameId: string } | null }>(
                    `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/game`,
                    { method: 'PUT', body: JSON.stringify({ gameId }) },
                ),
            trace: (characterId: string, chatId: string) =>
                request<{ trace: GameTurnTrace | null }>(
                    `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/game/trace`,
                ),
        },
        director: {
            get: (characterId: string, chatId: string) =>
                request<DirectorView>(
                    `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/director`,
                ),
            save: (characterId: string, chatId: string, patch: DirectorConfigPatch) =>
                request<{ director: DirectorConfig }>(
                    `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/director`,
                    { method: 'PATCH', body: JSON.stringify({ director: patch }) },
                ),
            cast: (characterId: string, chatId: string) =>
                request<DirectorCast>(
                    `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/director/cast`,
                ),
        },
        summarize: (characterId: string, chatId: string) =>
            request<SummarizeResponse>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/summarize`,
                { method: 'POST' },
            ),
        saveMemory: async (characterId: string, chatId: string, text: string) => {
            const data = await request<{ summary: SummaryRecord | null }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/memory`,
                { method: 'PUT', body: JSON.stringify({ text }) },
            );
            return data.summary;
        },
        clearMemory: async (characterId: string, chatId: string) => {
            const data = await request<{ summary: SummaryRecord | null }>(
                `/chats/${encodeURIComponent(characterId)}/${encodeURIComponent(chatId)}/memory`,
                { method: 'DELETE' },
            );
            return data.summary;
        },
    },

    groups: {
        list: async () => {
            const data = await request<{ groups: GroupView[] }>('/groups');
            return data.groups;
        },
        get: async (id: string) => {
            const data = await request<{ group: GroupView }>(`/groups/${encodeURIComponent(id)}`);
            return data.group;
        },
        create: async (input: GroupCreate) => {
            const data = await request<{ group: GroupView }>('/groups', {
                method: 'POST',
                body: JSON.stringify(input),
            });
            return data.group;
        },
        update: async (id: string, patch: GroupPatch) => {
            const data = await request<{ group: GroupView }>(`/groups/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
            });
            return data.group;
        },
        remove: (id: string) => request<{ ok: true }>(`/groups/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        chats: {
            list: async (groupId: string) => {
                const data = await request<{ chats: ChatSummary[] }>(`/groups/${encodeURIComponent(groupId)}/chats`);
                return data.chats;
            },
            create: async (groupId: string, body: { name?: string } = {}) => {
                const data = await request<{ chat: GroupChatDetail; group: GroupView }>(
                    `/groups/${encodeURIComponent(groupId)}/chats`,
                    { method: 'POST', body: JSON.stringify(body) },
                );
                return data;
            },
            get: async (groupId: string, chatId: string) => {
                const data = await request<{ chat: GroupChatDetail }>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}`,
                );
                return data.chat;
            },
            update: async (
                groupId: string,
                chatId: string,
                patch: { name?: string; personaId?: string | null; current?: boolean },
            ) => {
                const data = await request<{ chat: GroupChatDetail; group: GroupView }>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}`,
                    { method: 'PATCH', body: JSON.stringify(patch) },
                );
                return data;
            },
            remove: (groupId: string, chatId: string) =>
                request<{ ok: true; group: GroupView }>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}`,
                    { method: 'DELETE' },
                ),
            game: {
                get: (groupId: string, chatId: string) =>
                    request<{ game: { gameId: string } | null }>(
                        `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/game`,
                    ),
                set: (groupId: string, chatId: string, gameId: string | null) =>
                    request<{ game: { gameId: string } | null }>(
                        `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/game`,
                        { method: 'PUT', body: JSON.stringify({ gameId }) },
                    ),
                trace: (groupId: string, chatId: string) =>
                    request<{ trace: GameTurnTrace | null }>(
                        `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/game/trace`,
                    ),
            },
            director: {
                get: (groupId: string, chatId: string) =>
                    request<DirectorView>(
                        `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/director`,
                    ),
                save: (groupId: string, chatId: string, patch: DirectorConfigPatch) =>
                    request<{ director: DirectorConfig }>(
                        `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/director`,
                        { method: 'PATCH', body: JSON.stringify({ director: patch }) },
                    ),
                cast: (groupId: string, chatId: string) =>
                    request<DirectorCast>(
                        `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/director/cast`,
                    ),
            },
            updateMessage: async (
                groupId: string,
                chatId: string,
                index: number,
                body: { message?: string; swipeId?: number },
            ) => {
                const data = await request<{ message: ChatMessage }>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/messages/${index}`,
                    { method: 'PATCH', body: JSON.stringify(body) },
                );
                return data.message;
            },
            deleteMessage: async (groupId: string, chatId: string, index: number) => {
                const data = await request<{ chat: GroupChatDetail }>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/messages/${index}`,
                    { method: 'DELETE' },
                );
                return data.chat;
            },
            summarize: (groupId: string, chatId: string) =>
                request<SummarizeResponse>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/summarize`,
                    { method: 'POST' },
                ),
            saveMemory: async (groupId: string, chatId: string, text: string) => {
                const data = await request<{ summary: SummaryRecord | null }>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/memory`,
                    { method: 'PUT', body: JSON.stringify({ text }) },
                );
                return data.summary;
            },
            clearMemory: async (groupId: string, chatId: string) => {
                const data = await request<{ summary: SummaryRecord | null }>(
                    `/groups/${encodeURIComponent(groupId)}/chats/${encodeURIComponent(chatId)}/memory`,
                    { method: 'DELETE' },
                );
                return data.summary;
            },
        },
    },

    settings: {
        get: async () => {
            const data = await request<{ settings: SettingsResponse }>('/settings');
            return data.settings;
        },
        patch: async (patch: SettingsPatch) => {
            const data = await request<{ settings: SettingsResponse }>('/settings', {
                method: 'PATCH',
                body: JSON.stringify(patch),
            });
            return data.settings;
        },
    },

    profiles: {
        list: async () => {
            const data = await request<{
                activeProfileId: string | null;
                profiles: ProfileSummary[];
                archived: ProfileSummary[];
            }>('/profiles');
            return data;
        },
        create: async (input: ProfileCreate) => {
            const data = await request<{ profile: ProfileSummary }>('/profiles', {
                method: 'POST',
                body: JSON.stringify(input),
            });
            return data.profile;
        },
        rename: async (id: string, patch: ProfileRename) => {
            const data = await request<{ profile: ProfileSummary }>(`/profiles/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify(patch),
            });
            return data.profile;
        },
        activate: async (id: string) => {
            const data = await request<{ activeProfileId: string; settings: SettingsResponse }>('/profiles/active', {
                method: 'PUT',
                body: JSON.stringify({ id }),
            });
            return data;
        },
        archive: async (id: string) => {
            await request<{ ok: true }>(`/profiles/${encodeURIComponent(id)}/archive`, { method: 'POST' });
        },
        restore: async (id: string) => {
            await request<{ ok: true }>(`/profiles/${encodeURIComponent(id)}/restore`, { method: 'POST' });
        },
        remove: async (id: string) => {
            await request<{ ok: true }>(`/profiles/${encodeURIComponent(id)}`, { method: 'DELETE' });
        },
    },

    providers: {
        list: async () => {
            const data = await request<{ providers: ProviderPublic[] }>('/providers');
            return data.providers;
        },
        create: async (input: ProviderInput) => {
            const data = await request<{ provider: ProviderPublic }>('/providers', {
                method: 'POST',
                body: JSON.stringify(input),
            });
            return data.provider;
        },
        update: async (id: string, input: ProviderInput) => {
            const data = await request<{ provider: ProviderPublic }>(`/providers/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                body: JSON.stringify(input),
            });
            return data.provider;
        },
        remove: (id: string) => request<{ ok: true }>(`/providers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        testDraft: async (body: ProviderDraftTestInput) => {
            const data = await request<{ result: ProviderTestResult }>('/providers/test', {
                method: 'POST',
                body: JSON.stringify(body),
            });
            return data.result;
        },
    },

    generate: {
        stop: (generationId: string) =>
            request<{ ok: boolean }>(`/generate/${encodeURIComponent(generationId)}/stop`, {
                method: 'POST',
            }),
    },

    tts: {
        speak: (text: string, voice?: string, signal?: AbortSignal) =>
            requestBlob('/tts/speak', voice === undefined ? { text } : { text, voice }, signal),
    },

    images: {
        draft: async (input: DraftImagePromptRequest) => {
            const data = await request<{ prompt: string }>('/images/draft', {
                method: 'POST',
                body: JSON.stringify(input),
            });
            return data.prompt;
        },
        /** A portrait prompt built from a character card, with no chat involved. */
        draftPortrait: async (input: DraftPortraitPromptRequest) => {
            const data = await request<{ prompt: string }>('/images/draft-portrait', {
                method: 'POST',
                body: JSON.stringify(input),
            });
            return data.prompt;
        },
        /** Promote one gallery image to the card's picture. */
        portrait: async (characterId: string, file: string) => {
            const data = await request<{ character: CharacterDetail }>('/images/portrait', {
                method: 'POST',
                body: JSON.stringify({ characterId, file }),
            });
            return data.character;
        },
        generate: async (input: GenerateImageRequest) => {
            const data = await request<{ image: GeneratedImage }>('/images/generate', {
                method: 'POST',
                body: JSON.stringify(input),
            });
            return data.image;
        },
        attach: async (input: AttachImageRequest) => {
            const data = await request<{ message: ChatMessage }>('/images/attach', {
                method: 'POST',
                body: JSON.stringify(input),
            });
            return data.message;
        },
        list: async (scope: ImageScope) => {
            const params = new URLSearchParams();
            if (scope.characterId) {
                params.set('characterId', scope.characterId);
            }
            if (scope.groupId) {
                params.set('groupId', scope.groupId);
            }
            const data = await request<{ images: GeneratedImage[] }>(`/images?${params.toString()}`);
            return data.images;
        },
        remove: (folder: string, file: string) =>
            request<{ ok: true }>(`/images/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`, {
                method: 'DELETE',
            }),
        test: () => request<{ ok: true }>('/images/test', { method: 'POST' }),
    },
};

/**
 * Turn a SillyTavern media path (`user/images/<folder>/<file>`) into the
 * authenticated API route. Other media URLs, such as data URLs, pass through.
 */
export function galleryImageUrl(url: string): string {
    const prefix = 'user/images/';
    if (!url.startsWith(prefix)) {
        return url;
    }
    const [folder, ...rest] = url.slice(prefix.length).split('/');
    const file = rest.join('/');
    if (!folder || !file) {
        return url;
    }
    return `/api/images/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`;
}
