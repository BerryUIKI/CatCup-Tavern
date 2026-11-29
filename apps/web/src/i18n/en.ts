import type { Decks, DeepMirror, PluralMirror } from './core';

/**
 * The English deck: the source every other language is measured against.
 *
 * Keys are grouped by surface, not by component, because a translation is read
 * by a person looking at a screen: everything the sign-in screen says sits under
 * `auth`, everything the library rail says under `sidebar`. A surface that is
 * still half-English lives in this file too — the key is added when the string
 * moves, and `scripts/check-i18n.mjs` holds the count of what has not moved yet.
 *
 * Placeholders are `{named}` and never positional, so a translation can put them
 * where its own grammar needs them. `{count}` in a plural group is filled from
 * the number the caller passed.
 */
export const en = {
    common: {
        cancel: 'Cancel',
        retry: 'Retry',
        active: 'Active',
        use: 'Use',
        dismissNotification: 'Dismiss notification',
    },
    app: {
        unreachableTitle: 'Cannot reach the tavern server.',
        unknownError: 'Unknown error',
        tryAgain: 'Try again',
    },
    auth: {
        subtitle: 'A quiet room for stories, characters, and long conversations.',
        localFirst: 'Local-first. API keys stay on the server.',
        showPassword: 'Show password',
        hidePassword: 'Hide password',
        accessPassword: 'Access password',
        setupTitle: 'Welcome in',
        setupSubtitle:
            'Set an access password for this tavern. You will use it here and on any device on your local network.',
        confirmPassword: 'Confirm password',
        placeholderTooShort: 'At least 8 characters',
        placeholderRepeat: 'Repeat the password',
        passwordTooShort: 'Use at least 8 characters.',
        passwordMismatch: 'The passwords do not match.',
        creating: 'Creating…',
        createPassword: 'Create password',
        setupFailed: 'Setup failed.',
        setupNote:
            'First-time setup must be completed on the computer running the server. If you plan to use this over LAN, set the password here first.',
        loginTitle: 'Welcome back',
        loginSubtitle: 'Enter the access password to continue. This device will stay signed in for 30 days.',
        placeholderPassword: 'Password',
        opening: 'Opening…',
        enterTavern: 'Enter the tavern',
        passwordRequired: 'Enter the access password.',
        loginFailed: 'Login failed.',
        openSessionNote:
            'This desktop install normally opens without a password. Sign in here if one was set elsewhere, or restart the app to open directly.',
    },
    game: {
        games: 'Games',
        searchGames: 'Search games',
        noGames: 'No games yet. Install a pack, or add the sample game.',
        noGamesMatch: 'No games match this search.',
        addSample: 'Add the sample game',
        installing: 'Installing…',
        start: 'Start a new run',
        starting: 'Starting…',
        resume: 'Open',
        installedPacks: 'Installed packs',
        packVersion: 'version {version}',
        packCounts: 'Content: {entities} · Media: {media}',
        packMissing: 'The pack this run came from is no longer installed.',
        noSaveYet: 'Start a run to open this game.',
        removePack: 'Remove pack',
        removePackTitle: 'Remove "{name}"?',
        removePackBody: 'Runs started from this pack are kept, but they cannot open until it is installed again.',
        packRemoved: '"{name}" was removed.',
        packInstalled: '"{name}" was installed.',
        sampleAlready: 'The sample game is already installed.',
        importPack: 'Install a pack',
        tasksDone: 'Done',
        locked: 'Locked',
        unlock: 'Unlocks when {tasks} is finished',
        progress: '{done} of {total}',
        begin: 'Begin',
        finish: 'Mark done',
        dismiss: 'Not now',
        dismissCost: 'Not now has a cost.',
        elapsed: '{seconds}s',
        hold: 'Stay with it',
        remaining: '{seconds}s left',
        counter: 'Tap each time',
        counterDone: '{count} of {total}',
        steps: 'Step {index} of {total}',
        next: 'Next',
        cancel: 'Cancel',
        saveNow: 'Save now',
        saved: 'Saved',
        saveLabel: 'Manual save',
        checkpoints: 'Checkpoints',
        noCheckpoints: 'No checkpoints yet.',
        autoSaveLimit: 'Automatic saves to keep',
        checkpointManual: 'Manual',
        checkpointAuto: 'Automatic',
        deleteCheckpoint: 'Delete checkpoint',
        problemTitle: 'This save has a problem',
        packGone: 'That game pack is not installed.',
        taskUnavailable: 'That practice is not available yet.',
        taskTooSoon: 'Not yet — the timer has not finished.',
        gameMissing: 'That run could not be found.',
        createFailed: 'The run could not be started.',
        taskFailed: 'That practice could not be recorded.',
        saveFailed: 'The save could not be written.',
        removeFailed: 'That could not be removed.',
        installFailed: 'That pack could not be installed.',
        unchanged: 'Nothing changed.',
        entities: 'Entities',
        tier: 'Tier {tier}',
        directives: {
            timer: 'Timer',
            picture: 'Picture',
            audio: 'Audio',
            feed: 'Feed',
        },
        binding: {
            title: 'Game',
            description: 'Bind this conversation to a run. Its replies then change that run’s state.',
            current: 'Bound to {name}',
            none: 'This conversation is not part of a game.',
            empty: 'No runs yet. Start one below, and the conversation is bound to it.',
            bind: 'Bind',
            unbind: 'Unbind',
            bound: 'This conversation is now part of {name}.',
            unbound: 'This conversation is no longer part of a game.',
            failed: 'The binding could not be changed.',
            newRun: 'Start a new run',
            newRunHint: 'The conversation is bound to the run as soon as it is created.',
            noPacks: 'Install a game pack from the Games tab first.',
            packGone: 'The pack this run belongs to is not installed.',
        },
        trace: {
            title: 'Last turn',
            show: 'Trace',
            proposed: 'Proposed',
            applied: 'Applied',
            rejected: 'Rejected',
            unreadable: 'Unreadable',
            changes: 'State changes',
            picks: 'Picked',
            truncated: 'The block did not close; the complete lines before the cut were applied.',
            refusal: 'The block was refused',
            empty: 'No game turn in this chat yet.',
            noValue: '—',
        },
        views: {
            entity_list: 'List',
            entity_detail: 'Details',
            task_runner: 'Practice',
            schedule: 'Schedule',
            progress: 'Progress',
            gallery: 'Gallery',
            wardrobe: 'Wardrobe',
            meter: 'Meters',
            feed: 'Feed',
        },
    },
    sidebar: {
        library: 'Library',
        tagline: 'Stories, served warm.',
        closeLibrary: 'Close library',
        charactersTab: 'Characters',
        groupsTab: 'Groups',
        searchCharacters: 'Search characters',
        searchGroups: 'Search groups',
        importing: 'Importing…',
        import: 'Import',
        new: 'New',
        importFromAnotherApp: 'Import from another app',
        distillFromBook: 'Distil from a book',
        newGroup: 'New group',
        noGroups: 'No groups yet. Bring two or more characters into one room.',
        gamesTab: 'Games',
        noGroupsMatch: 'No groups match this search.',
        someMembersMuted: 'Some members are muted',
        editGroup: 'Edit {name}',
        activation: {
            natural: 'Natural',
            list: 'List',
            manual: 'Manual',
            pooled: 'Pooled',
        },
        activeProvider: 'Active provider',
        providerReady: 'Provider ready',
        apiKeyMayBeRequired: 'API key may be required',
        notConfigured: 'Not configured',
        noProviderConfigured: 'No provider configured',
        settings: 'Settings',
        signOut: 'Sign out',
    },
    profile: {
        switchProfile: 'Switch profile',
        profile: 'Profile',
        noProfile: 'No profile',
        manageProfiles: 'Manage profiles…',
        profiles: 'Profiles',
        counts: '{characters} · {chats} · {books}',
    },
    settings: {
        title: 'Settings',
        sectionSelect: 'Settings section',
        sectionsNav: 'Settings sections',
        refreshFailed: 'Settings could not be refreshed. Your unsaved edits are still here.',
        leaveTitle: 'Save changes before leaving?',
        leaveDescription:
            'Your settings changes have not been saved. Save them before continuing, or discard the edits.',
        leaveSave: 'Save and continue',
        leaveDiscard: 'Discard changes',
        leaveKeepEditing: 'Keep editing',
        groups: {
            model: 'Model',
            prompt: 'Prompt',
            chat: 'Chat',
            media: 'Media',
            about: 'About',
        },
        sections: {
            profiles: {
                label: 'Profiles',
                description:
                    'Each profile is its own cast, lorebooks, presets and settings; the provider list is shared.',
            },
            providers: {
                label: 'Providers',
                description: 'Choose the model service CatCup talks to, and test it before you rely on it.',
            },
            generation: {
                label: 'Generation',
                description: 'Sampling defaults used by every chat unless a preset overrides them.',
            },
            prompts: {
                label: 'Prompts',
                description: 'The active prompt preset, its order and its assembly formats.',
            },
            worldinfo: {
                label: 'World Info',
                description: 'Lorebooks scanned for every chat, and the books stored on this device.',
            },
            regex: {
                label: 'Regex',
                description: 'Scripts that rewrite messages on display, for the prompt, or both.',
            },
            memory: {
                label: 'Memory',
                description: 'A rolling summary injected into the prompt and stored with the chat.',
            },
            im: {
                label: 'Instant messaging',
                description: 'Talk to a character from Telegram, and hear when a reply is ready.',
            },
            persona: {
                label: 'Persona',
                description: 'The identity you speak as, and the personas you can switch between.',
            },
            quickreplies: {
                label: 'Quick Replies',
                description: 'Buttons and slash commands that insert text or trigger generation.',
            },
            tts: {
                label: 'TTS',
                description: 'Speak replies aloud with browser voices or a compatible service.',
            },
            images: {
                label: 'Images',
                description: 'Generate illustrations through a local or hosted image backend.',
            },
            appearance: {
                label: 'Appearance',
                description: 'The language this profile speaks and the skin it shows the interface in.',
            },
            about: {
                label: 'About',
                description: 'Version, storage locations and the licenses behind CatCup.',
            },
        },
    },
    appearance: {
        languageHeading: 'Language',
        languageField: 'Interface language',
        languageHint:
            'Saved with this profile. It changes the app’s own words — menus, buttons, hints — and not what the model writes.',
        languageChanged: 'The interface language is now {language}.',
        languageFailed: 'Could not change the interface language.',
    },
    chatActions: {
        reasoning: 'Reasoning',
        you: 'You',
        narrator: 'System',
    },
} as const;

export const enPlurals = {
    /** `sidebar` group rows: how many characters are in the room. */
    groupMembers: {
        one: '{count} member',
        other: '{count} members',
    },
    profileCharacters: {
        one: '{count} character',
        other: '{count} characters',
    },
    profileChats: {
        one: '{count} chat',
        other: '{count} chats',
    },
    profileBooks: {
        one: '{count} book',
        other: '{count} books',
    },
    /** A game's tasks: how many of them a subject has finished. */
    gameTasks: {
        one: '{count} task',
        other: '{count} tasks',
    },
    /** A game's runs: how many saves are started from one pack. */
    gameRuns: {
        one: '{count} run',
        other: '{count} runs',
    },
} as const;

/**
 * The shape a translation has to fill.
 *
 * `en` is `as const` so its own file can be checked for accidental drift, which
 * would make every message a literal type and every translation incompatible
 * with it. `DeepMirror` widens each message back to `string` — the shape is what
 * a translation must match, not the English words.
 */
export type Messages = DeepMirror<typeof en>;
export type Plurals = PluralMirror<typeof enPlurals>;
export type EnglishDecks = Decks<Messages, Plurals>;
