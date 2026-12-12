# What works, and what does not

CatCup Tavern is early-access software. The goal is narrow: someone who already has a library in another tavern client can install it, point it at their data, and keep roleplaying — one character or a whole group, with lorebooks, presets, memory, speech and images — without going back. Everything outside that is either partial or absent, and this page says which.

This page describes the repository as it stands, which is what `0.6.8` ships. Earlier builds predate the game interface additions, the Chinese interface, the appearance and skin system, creating a character from nothing, and the two conversation views sharing their behaviour; the [CHANGELOG](../CHANGELOG.md) says which release carries what.

## What works

**Getting your data in**

- Import character cards one at a time or in a batch — PNG with V2 or V3 metadata, JSON, CharX packages with their assets, and CatCup's own `.catcup` packages — from the library's import button, or by dropping the files anywhere on the window.
- Point at a whole SillyTavern user folder and copy its **characters, chats, world info and OpenAI presets** in one action, after a scan shows what was found.
- Export cards back to PNG, JSON, CharX or `.catcup`, and presets, world info and regex scripts back to JSON.
- **Create a character from nothing** — **New character** asks for a name and an optional first message, gives the card a placeholder portrait from its initials, and opens it in the editor for the rest.

**Chatting**

- Streaming replies with reasoning shown separately when the model sends it, folded away by default so it never buries the reply.
- Macros such as `{{char}}` and `{{user}}` expand in greetings, chat history and what you type, both in the prompt and in the chat view; sent and edited messages are stored expanded, as SillyTavern does.
- Swipes on a regenerated reply, continue, inline editing, deleting messages, copying.
- Branch a conversation from any message, rename or delete a chat, start from any of a card's alternate greetings, and switch a chat's opening to another greeting from the chat header or by swiping the first message.
- Stop a reply mid-stream; the partial text is kept.
- **Group chats**: put several characters in one room, with their own greetings, avatars and names on every message. Natural, list, manual and pooled reply order; mute a member without removing them. SillyTavern's three card modes (swap, and join with or without muted members) with a join prefix and suffix, and **auto mode** for letting the group keep talking on its own.
- **Summary memory**: a rolling summary stored in the chat file, updated automatically after replies or on demand, shown in the Memory panel where it can be edited or deleted, injected after or before the main prompt or at a chat depth, and available as `{{summary}}`. **Keep every summary** stops re-summarizing, so each summary covers a settled range and the prompt carries the newest ones plus the earliest.
- **A director for a chat or a group**: standing rules, the character you play kept out of the model's reach, and a short list of options after each reply. **Tools → Director** in the chat header.
- **A Telegram channel**: bind one of your chats to a Telegram conversation and talk to the character from your phone, with `/chat`, `/new`, `/stop`, `/who`, `/status`, `/provider` and `/help`. A Telegram export imports as an ordinary CatCup chat, and **Tell me when a reply finishes** reports a generation that ended while you were looking elsewhere.
- **Text to speech**: browser voices or an OpenAI-compatible `/audio/speech` endpoint, with per-character and narrator voices, a play button on every reply, and optional autoplay.
- **Image generation**: Automatic1111/Forge or an OpenAI-compatible `/images/generations` endpoint, with a prompt typed or drafted from the chat, a per-character and per-group gallery, and images inserted into the chat.

**Lorebooks**

- SillyTavern's scan pipeline: keys and secondary logic, recursion, inclusion groups with weights, timed effects, budget, and every injection position.
- An entry editor for every field, with a live test, plus import and export.
- **Also matches** on each entry: extra names, typed by hand or proposed by the model with **Generate aliases**, so a colloquial name finds a canonical entry. Stored beside the book; see the cost below.
- An opt-in **lexical pass** in Settings → World Info, so an entry can fire on what the chat is about rather than only on the author's own substrings.
- The context inspector shows the assembled prompt, every entry considered, and why it fired or not — naming the alias or the lexical score when one is what fired it.

**Prompts and presets**

- Import, switch, export and delete OpenAI presets; reorder prompts, enable or disable them, and move one between the ordered list and an in-chat injection with depth, order and role.
- Model-aware token counting: tiktoken for recognised OpenAI models, Claude's vocabulary for Anthropic, a labelled estimate otherwise.

**Tweaking text**

- Regex scripts with SillyTavern's field names, import and export, a live test box, and four live placements: your input, the model's output, reasoning, and lorebook content.

**Quick replies**

- SillyTavern version 2 quick reply sets: import, export, rename, edit and delete them in Settings → Quick Replies, and show the enabled sets as a bar above the message box.

**Characters and personas**

- Edit every text field of a card, export it, or delete it from the library.
- **Import lore** copies a card's embedded lorebook into the world info library and links it to the card, so its entries scan for that character without enabling the book globally.
- Several personas, one default, with a per-chat choice.

**Library**

- Tags and favorites on every card, filter by tags (multi-select, all must match) or favorites only, sort by name, recently changed, newest created or favorites, and apply favorite, tag or delete in bulk.

**Appearance and skins**

- The whole interface reads its colours, type, spacing, radii and elevation from theme tokens, so **Settings → Appearance** can change all of it at once — no rebuild, no restart.
- **Install a skin** from a `.catcup` file or a bare `manifest.json`. Every install is reviewed first: the tokens it sets are listed, and every foreground/background pair under 4.5:1 is named, worst first. The warning never blocks — a deliberately low-contrast skin is a choice — it stops an author shipping one by accident.
- **Make a skin in the app**, with no text editor. The form is generated from the token list the format allows, so it cannot produce a file the app would refuse; a live preview shows the result on real controls, and the same contrast check runs as you type. **Export** writes a `.catcup` that re-imports with the same id, name and tokens.
- A skin can bring its own **images, audio and fonts**, and one optional stylesheet. The stylesheet is checked before it runs: no `@import`, no remote `url()`, no `@font-face`, and the loader scopes it so it cannot restyle anything the skin was not given. **A skin cannot make the app contact another server** — that rule is enforced by the parser and, in the desktop build, by the webview's content security policy as well.
- A skin declared `surface` restyles only the view it is applied to, leaving the rest of the window alone. The app refuses to make one the window's skin, because that is the leak the scope exists to prevent; it shows a preview instead.
- **The interface speaks English and 简体中文, everywhere it speaks at all.** **Settings → Appearance → Interface language** switches it with no reload, and the choice is saved with the profile, so two profiles can read the app in two languages. Every screen, dialog, menu, tooltip, empty state and toast is translated; a new English string fails the build. The switch also sets what a screen reader announces, and Chinese headings render in a proper CJK serif rather than the operating system's document font. What is still English is listed under [Partial, and worth knowing before you rely on it](#partial-and-worth-knowing-before-you-rely-on-it).

**Providers**

- Add, duplicate and delete providers, including any OpenAI-compatible endpoint. A **Custom provider** entry starts one from nothing: pick the request protocol and type the endpoint.
- Switch the active provider from the library footer without opening settings; one click, and the model it uses is shown in the list.
- Five request protocols: OpenAI Chat Completions (which covers OpenAI, OpenRouter, DeepSeek, LM Studio, vLLM and most gateways), the OpenAI Responses API, Anthropic Messages, Google Gemini's own `generateContent`, and native Ollama. KoboldAI and the other SillyTavern-specific backends are not implemented.
- **Tag, favorite, import and delete in bulk** from the library's selection mode, and **Import from another app** also reads a Telegram Desktop JSON export.

**Playing a game**

- **Delete a run** from the **Open** list, even after its pack has been uninstalled. Confirming permanently removes its progress and checkpoints without removing the pack or chat history.
- **Install a game pack**: a `.catcup` whose manifest says `catcup.game`, from the **Games** tab. Every file it names is verified before anything is written, and a package with a reference that cannot resolve is refused with the file, the field and the reason. A pack already installed at another version asks before it is replaced.
- **The sample game ships with the app.** **Add the sample game** installs a small two-subject pack that shows the format working: six tasks of four kinds, one currency, two pictures, and a pack that runs with no provider configured at all.
- **Start a run**, and the main pane becomes the pack's own views: entity lists and details, a task runner, progress bars, gauges. The pack chooses which view to draw; it cannot supply code. An entity list opens as a grid of its pictures and can be switched to a list — the toggle is the host's, remembered per view, and works on any pack with or without art.
- **Complete a task** — instant, a countdown, a typed counter, a step-by-step sequence, or a composite that runs its children. When the pack tracks completed tasks, finishing the last child finishes the composite and awards its reward automatically. A locked subject or task names the unmet task prerequisites or save-state conditions. Dismissing a task applies its cost and leaves it available later.
- **Text a pack writes once is filled in when it is shown.** A `$credits` in a task label or an entity's description is the run's current value, and a task's own `$seconds` and `$times` read its own fields, so one template serves a whole catalogue. A name nothing declares is shown as written rather than disappearing.
- **A task left running is still running after a reload.** A countdown, a typed counter and a step-by-step sequence keep their place on the run, so closing the tab or switching to another subject loses nothing — and coming back later shows the half hour already spent rather than starting it again. Beginning another task replaces the one that was running, because a person practises one thing at a time.
- **A schedule is a real schedule.** An entity can say which weekday(s) it sits on, and the `schedule` view then draws this week as seven columns, marking a day attended when a task belonging to that day's entity was finished on it. The time comes from the run's own record of when each task was completed, read in the clock of whoever is looking, so a class done at 11 pm Sunday counts as Sunday. A pack that declares no weekdays gets the older "what is unlocked" list instead.
- **Bind a conversation to a run** from the chat's **Tools → Game**, for a single chat and for a group chat alike. **Start a new run** there creates it and binds at once, and **Unbind** puts the conversation back to an ordinary chat without losing its history.
- **See what the model did last turn**: **Tools → Trace** shows the block it wrote, the tools that applied, every rejection with its reason, the state diff and any random pick. It is kept in memory, so it is gone after a restart.
- **Checkpoints** are taken automatically when a task completes or a turn changes the state, and by hand from the checkpoints drawer. The newest ten automatic ones are kept; a manual one is never evicted.
- **A model can change the game.** A chat bound to a run gets the pack's tools in its prompt and is asked for a sentinel block; the actions are validated against the pack and applied in one write, the block is stripped before the reply is stored, and a turn with one bad line changes nothing.

## What does not work yet

**Not there at all**

- **Drag-and-drop layout in a skin.** A skin changes tokens and may carry a stylesheet, but it cannot rearrange the interface. Arbitrary layout would break keyboard reachability and the focus trap, and the gain is far smaller than that cost.
- **Rollback, writing and pack authoring.** Game mode is now playable: a `catcup.game` pack installs, its views render, its tasks complete and a model's action block changes the save's state with no tool calling. What is not there is [RFC 0005](RFC/0005-game-mode.md)'s slice 8 and [RFC 0006](RFC/0006-workspaces.md): there is no "return to this checkpoint" button (the checkpoints exist and are listed, but nothing restores from one yet), no manuscript writing or export, and no form for authoring a pack — a pack is JSON in a `.catcup` written by hand. There is also no developer panel as RFC 0006 describes one: **Tools → Trace** in a chat shows the last turn's actions, rejections and state diff, and `GET /api/chats/:characterId/:chatId/game/trace` carries the same thing for a script, but the wider panel — a state editor, a tool console — is not there.
- **STscript and typed slash commands.** A line such as `/send hello` typed into the message box is sent to the model as ordinary text. Only Quick Reply buttons run the supported commands.
- **SillyTavern extensions.** None load.
- **Attachments and images.** No file upload, no vision input, no character sprites or backgrounds.
- **Vector memory.** There is no embedding-based retrieval; long chats are trimmed to the token budget and the rolling summary is the only long-term memory. World info has an opt-in lexical (BM25) pass, but it ranks words, not meanings: a paraphrase that shares no vocabulary with an entry still will not match. An entry can also carry extra names under its keywords — typed by hand, or proposed by the model with **Generate aliases** in the book editor and kept from a review sheet — which closes the synonym gap where someone knows the words. Two costs are worth knowing before relying on them. **Aliases do not survive a world info export**, because they live in a `<book>.aliases.json` file beside the book rather than inside it; a book taken back to SillyTavern keeps only its own keys. And **an alias is a primary key**: it also satisfies the secondary-key logic and shares the token budget, so a wrong one hides the entry in scenes it should fire in rather than merely adding one.
- **Removing the password is desktop-only.** A web or LAN install can change its password in Settings → About, but not remove it: with no password there would be nothing between the network and your data. Only the desktop app can drop back to open mode.
- **The update check is in the desktop app.** Settings → About shows the version on every shape and, in the desktop app, a **Check for updates** button that reports there and installs a newer release from it. A web or LAN install has no button, because it is updated with the server it is served from. The tray menu's **Check for Updates…** does the same check and reports in a Windows dialog, which is the only route when the window is hidden.
- **Updates are found for you, but never installed for you.** The desktop app checks on launch and once a day, and by default downloads a new release in the background; a toast says when it is ready. Installing still needs **Install and restart** in Settings → About, because it closes the app and restarts it — there is no silent install. The three modes — check and download, check only, or only when asked — sit in that panel.

**Partial, and worth knowing before you rely on it**

- **Group chats reply one member per turn.** SillyTavern can have several members answer the same message; CatCup picks one speaker per request and appends the reply. **Auto mode** asks for the next member's reply a few seconds after each one finishes, but there is no queue UI and no way to have one request return several members' replies at once. Manual groups ask you who replies next.
- **The join card modes merge text, not behaviour.** With **Join character cards** a group merges every member's description, personality, scenario and examples into the prompt, as SillyTavern does, and mutes are excluded or included as the mode says. A member's `system_prompt`, `post_history_instructions` and first message are still the speaking member's own, and the join prefix/suffix only see the four merged fields.
- **Card depth prompts are injected but not editable.** A card's `extensions.depth_prompt` is now injected in chat at its depth, for single chats and for every unmuted member in the join modes. The character editor has no field for it yet, so it can only arrive by import.
- **Group prompts use fixed defaults.** A SillyTavern preset's `new_group_chat_prompt` and `group_nudge_prompt` are ignored.
- **Groups have no picture of their own.** The library uses the first member's avatar as the group icon.
- **Summary memory uses the active provider only.** There is no Extras or WebLLM summarizer, no quiet-prompt builder and no automatic interval suggestions; the Memory extension's settings live in Settings → Memory.
- **Group chats have no context inspector.** A group summary is visible in its Memory panel but not in the inspector, and the inspector covers single-character chats only.
- **Quick Replies are a subset.** Version 2 sets import, edit and run as buttons, but only `/send`, `/sys` (`/nar`), `/echo`, `/trigger`, `/continue`, `/regenerate` and `/run` execute; auto-execution, context menus, icons and per-character sets are not implemented, and a generation command must be the last step in a button. The account set list shows the same sets in every chat, and a chat's own SillyTavern set links are read but have no editor. Version 1 sets are not migrated; export them from SillyTavern as version 2 first.
- **Text to speech has two backends.** Browser voices, or any OpenAI-compatible `/audio/speech` endpoint. SillyTavern's other TTS providers (ElevenLabs, Azure, AllTalk, XTTS and the rest), its multi-voice quote/action markers, narration modes and per-provider voice maps are not implemented. Autoplay speaks new assistant replies only; user messages have no play control, and long messages are played in chunks.
- **CharX support is a subset.** A `.charx` package imports its card and every `assets/**` file, and exports back as a V3 `card.json` with the PNG image as its icon. `.catcup` is CatCup's own extension for exactly that container, so the two are interchangeable — a `.catcup` renamed to `.charx` opens in RisuAI, and the reverse. A PNG icon becomes the character image; another icon format leaves the card without a picture. Risu `module.risum` bundles, `.charx` embedded-JPEG files (`charxJpeg`) and in-app display of the non-icon assets (expressions, backgrounds, audio) are not implemented; the assets are preserved only so a package export can include them.
- **The character library is a focused subset.** Tags are the card's `data.tags`, not SillyTavern's settings-level tag registry: there are no tag colours, folders, hidden tags, manual tag order or import-from-card rules, and matching is case- and whitespace-insensitive but not accent-insensitive. Favorites live in `data.extensions.fav` and travel with CatCup exports, while SillyTavern clears them when it exports or imports a card. Bulk actions cover favorite/unfavorite, add/remove tag and delete; there is no bulk export, clear-all-tags, group favorite or chat deletion. Bulk delete keeps chat files on disk, as single delete does. Sorting offers name, recently changed, newest created and favorites, not SillyTavern's chat-count, token-size or random orders.
- **Image generation has three backends.** Automatic1111/Forge, a ComfyUI API workflow, and OpenAI-compatible `/images/generations`. Stability, NovelAI, DrawThings and SillyTavern's other sources are not implemented. The ComfyUI workflow is pasted into settings: there is no workflow file manager, model/sampler dropdown from `/object_info`, custom placeholders, avatar/img2img placeholders, RunPod serverless or video output. Generation is manual: one image at a time from the chat header or a message, with one active backend and no image-to-image, inpainting, upscaling or automatic per-message illustration. The gallery is a flat newest-first grid with download, insert and delete; there is no upload, folder management or thumbnail index. A prompt can be drafted from the chat by the active text model, but per-character prompt prefixes stored on ST cards are not read yet, and each generation costs one extra chat request when drafting. A **portrait** can be drafted from a card instead — its description and personality, with no chat involved — and made the character's picture with **Use as portrait**; that needs a PNG (the card data lives inside the file), and the previous picture is not kept.

- **A card's embedded lorebook is inert until you import it.** SillyTavern treats it the same way: it offers to copy the book into the world info library and leaves it unused if you decline. Use **Import lore** in the character editor; lore that only exists inside the PNG or JSON does nothing before that.
- **Only a small macro set exists**; `{{random}}`, `{{pick}}`, `{{roll}}` and the rest arrive as literal text.
- **Regex scripts belong to a profile or the shared scope.** SillyTavern's per-character and per-preset scopes and allowlists are not implemented, and scripts stored inside a card or a preset are preserved but never run.
- **The world info editor cannot edit character filters**, and a world info regex script needs "prompt only" ticked or it never runs — the same rule SillyTavern has.
- **A persona can carry a card's voice, but it is still not a card.** **Play as this character** in the library copies a card's `description`, `personality`, `scenario` and example messages into a persona, so you can speak as someone from your cast without retyping them — useful for a distilled novel. What it does not carry: the card's opening line (that is the assistant's, not yours), its model choice, or its lorebook link. Personas still have no avatars, no per-persona injection settings and no attached lorebook, and the examples are always parsed as _your_ turns, so a card written the other way round may need editing.
- **Book distillation reads chapters or drafts a cast, and the draft is a starting point.** **Sections only** turns each chapter into one world info entry with no model call, so you can start from a novel immediately. **Model draft** reads the book, merges what it finds and writes each recurring character up as a card; a character mentioned only in passing is summarised from the merge without its own request, marked low confidence and left unticked. What comes back is a draft to edit — a model that writes a thin scenario or a flat opening is a normal outcome, and the review sheet is where you fix it. A chapter the model could not read is marked with its reason, and a run that read nothing at all is reported as failed rather than as an empty draft.
- **The same pipeline can be taken elsewhere as a Claude Skill.** **Distil somewhere else → Skill** in the distill dialog (or `GET /api/distill/skill`) downloads a prompt-only ZIP: the prompts, the output contracts and the four stages, for a book distilled in Claude Code with no server run. It cannot read EPUB (convert to `.txt` first), it has no scripts — so the chunk and merge rules are prose it applies itself — and it writes files to disk rather than into your library, so you import them afterwards.
- **Sampling is limited to temperature, top P, max tokens and context size.** A preset's penalties, top K, seed, stop strings and model field are stored and ignored.
- **Prompt editing stops at order, on/off and injection.** You cannot create a preset or edit a prompt's text in the app; export, edit and re-import.
- **Per-character prompt orders are ignored**, and saving the order editor writes only the global list.
- **There is no Author's Note screen.** The server can apply one, but it is off by default and can only be changed through `settings.json` or the API.
- **Editing a message with swipes changes only the visible variant**, and text added by Continue is lost the same way.
- **Swiping past the last variant does nothing** and does not generate a new one.

**Platform**

- **No in-app backup, restore or migration.** Back up by copying the data folder while the server is stopped.
- **The director is one form and nothing else.** A chat can carry one — standing rules, a character you play, options after each reply — from **Tools → Director** in the chat header, for a single chat and for a group. What it does not have: a way to say "only these characters are on stage right now" (the cast is whoever the chat has), a history of scenes, or any of story mode's beats and branches. A single chat refuses to let you play its own card, because the prompt already tells the model to be that character; the refusal names the two ways out. **Story mode** (chapters, scenes, a story graph distilled from a book) is designed but not built — its plot distillation has no contract yet — so `chat_metadata.story` is a reserved key that nothing writes.

- **A Telegram export imports one conversation at a time, and refuses groups.** Export the chat in Telegram Desktop as JSON, then choose it in **Import from another app**. Service rows, joins and messages with no text are dropped and counted; media becomes a short marker such as `[photo]` rather than a file path, because a chat file can be exported or shared and a path from the exporting machine is a leak. An export with more than one other speaker is refused rather than flattened — collapsing two people into one name would rewrite who said what. There is no Discord or Matrix import: neither has a first-party export in this shape.

- **The bot answers private conversations only.** A message sent in a group, supergroup or channel is ignored without a reply, even from the owner. That is deliberate rather than missing: a CatCup group chat is several characters and a Telegram group is several people, and a reply would be public the moment it was delivered. Removing the bot from a group is the only way to be sure it is not in one — it does not announce itself either way.

- **Notifications follow the window, and nothing else.** With **Tell me when a reply finishes** on, a generation started while the app was out of sight sends a Telegram message when it ends. Three things are therefore silent: a reply you were watching when it started, a reply you stopped, and a reply that came over Telegram itself. If you start a generation and then switch away, you are not told — the app only knows where its window was at the moment you pressed Send, and watching it afterwards is not something it can see. Running the desktop app in the tray counts as out of sight only if the window was already hidden. A notification is dropped rather than retried if Telegram refuses it, so a flaky connection loses one.

The notification goes to the **owner id** in Settings → IM, in a private chat with the bot, whether or not you have ever messaged it. It needs the bot token to be set, but the bot's own polling switch can stay off if you only want to be told things — the message is one outbound call.

- **The Telegram channel needs a bot you create yourself.** Make one with `@BotFather`, paste its token into Settings → IM, put your own numeric user id in **Owner id**, and turn on the polling switch. Nothing is proxied through CatCup: message text and the replies travel through Telegram's servers, which is a change from "the data never leaves this machine". The provider key still never leaves the server.
- **The SillyTavern folder import usually finds no presets.** SillyTavern 1.19 keeps user presets in OpenAI Settings, which the importer does not read; import them one at a time from Settings → Prompts.
- **Repeat imports add copies** with numeric suffixes instead of updating what is already there.
- **Imported books arrive disabled and imported presets arrive active** — the opposite of what you might expect; enable books before they affect a chat.
- **The desktop app is local-only and keeps its own data folder**, separate from the web build. There is no in-app migration screen: to reuse an existing folder, set `CATCUP_DATA_DIR` before launching, and stop the web server first because nothing stops two servers writing the same files. It cannot be opened from the LAN. It also opens without an access password, because the desktop is single-user on one machine; set one in About and the sign-in screen returns.
- **Closing the desktop window does not quit it.** The window hides to the notification area and the server keeps running; quit from the tray menu. If the icon has been tucked into the hidden-icons fly-out, the app can look stuck — it is still there, and a second launch brings the window back without starting another server.
- **Hovering the desktop app's maximise button does not open the Windows 11 Snap Layout panel.** The window draws its own title bar, and that panel needs a hit on a native title-bar button which the embedded webview hides. `Win`+arrow keys, dragging to a screen edge and the taskbar's own snap menu all still work.
- **Downloads and sign-in persistence in the desktop app have not been exercised.**
- **Phone-sized screens** are not a supported target.
- **The whole interface speaks English and 简体中文; four things stay English.** The language is per profile (Settings → Appearance), and a screen never mixes the two. Still English: **server error messages** (a failed action shows the translated sentence with the server's own line beneath it), **the desktop tray menu** (it is drawn by the shell before the web view exists), **the text a book or a card contains** (that is your material, not the interface), and **`docs/`**, which is written in English for whoever reads the code. A third language is a deck file and two table entries — see [DEVELOPMENT.md](DEVELOPMENT.md#interface-strings).
- **The installer is unsigned, and signing it is deliberately deferred.** Windows warns once on first run; the update archive itself is signed with CatCup's own key and checked before it installs, so self-update is unaffected by this. A publisher certificate would put a name on that warning, not make the app run where it otherwise would not — see [MILESTONES.md](MILESTONES.md).
- **A broken update feed on `0.3.2` and `0.4.0` was repaired, not worked around.** Those two releases first shipped an update manifest whose download URL answered `404`, so **Check for Updates…** reported a failed download. Both published manifests were corrected on 2026-11-27 — the URL only; the signature and notes are unchanged — so an installed copy of either version updates normally now, with no reinstall. The publishing workflow is fixed too, so the next release cannot repeat it — see [MILESTONES.md](MILESTONES.md).
- **LAN traffic is plain HTTP**, including the password. Use a trusted network or a TLS proxy.
- **Only Windows is released.** The desktop shell builds and packages on macOS and Linux, and CI compiles both on every pull request, but nothing there has been run: an unsigned macOS app is refused by Gatekeeper on any other machine, and the Linux artifacts have not been installed.

## Things that may surprise a SillyTavern user

- **Renaming a character does not rename its file** — the file name is the id chats and avatars already point at.
- **A book icon means the card contains a lorebook, not that it is active.**
- **Importing a preset immediately activates it**, replacing your current prompt setup.
- **Deleting the active preset takes effect at once**, with no confirmation, and generation falls back to the built-in defaults.
- **Deleting a persona** does not break chats that used it; they fall back to the default.
- **Copy to clipboard** only works on localhost or HTTPS; over plain-HTTP LAN the button reports an error.
- **Reloading the page** returns you to the first character alphabetically, not the chat you had open.

## Where the details live

- [ST-COMPATIBILITY.md](ST-COMPATIBILITY.md) — the field-by-field matrix and every deliberate difference from SillyTavern.
- [DATA-FORMATS.md](DATA-FORMATS.md) — what each file contains and what is preserved.
- [MILESTONES.md](MILESTONES.md) — what is planned after this release.
