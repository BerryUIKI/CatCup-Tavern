# Data formats

CatCup Tavern stores everything as files under `data/`. The formats are the tavern ecosystem's shared standard, so a user can migrate cards and chats from another client without a conversion tool — and a library can move back out again. This page documents the formats the app reads and writes, and the parts that are still planned.

> Compatibility status is summarized in [ST-COMPATIBILITY.md](ST-COMPATIBILITY.md). If you change a schema, update this page and the shared Zod schemas together.

## Directory layout

```text
data/
├── settings.json              # the profile index: which profiles exist, which is active
├── providers.json             # provider configurations and their models, shared by every profile
├── secrets.json               # server-only; never returned by the API, shared by every profile
├── auth.json                  # server-only, shared by every profile
├── migration.log              # one line per step of a data-folder migration
├── shared/                    # items marked reusable in every profile
│   ├── characters/
│   ├── character-assets/      # assets of a shared character, beside its card
│   ├── worlds/
│   ├── presets/
│   ├── quickreplies/
│   ├── regex.json             # the shared list of regex rules
│   └── personas.json          # the shared persona list
├── archive/                   # archived profiles, each a full profile folder
└── profiles/
    └── default/               # a profile is a data scope
        ├── characters/
        │   ├── Seraphina.png
        │   └── Custom.json
        ├── character-assets/  # assets extracted from CharX packages
        │   └── Seraphina/
        │       └── assets/…
        ├── chats/
        │   └── Seraphina/
        │       └── Seraphina - 2026-11-09_18-42-29.jsonl
        ├── groups/
        │   └── 1762839291123.json      # ST group metadata
        ├── group chats/
        │   └── 2026-11-11@08h14m52s123ms.jsonl
        ├── worlds/            # World Info JSON
        ├── presets/           # ST OpenAI presets
        ├── quickreplies/      # ST Quick Replies v2 sets, one JSON per set
        ├── user/
        │   └── images/        # generated gallery images, ST's userImages root
        ├── books/             # uploaded books, one folder each
        │   └── novel/
        │       ├── source.txt # the file as it was uploaded
        │       └── book.json  # titles and sizes; never the text
        ├── distill/           # run records for book distillation
        │   └── <runId>.json
        ├── regex.json         # Regex scripts (one ordered list)
        └── settings.json      # this profile's configuration
```

A **profile is a data scope**. Characters, chats, groups, world info, presets, quick reply sets, regex, personas, images and configuration all belong to one profile, so two campaigns can each hold a character called `Mira` without colliding. Only the provider list, its models, the API keys and auth are shared, because re-entering one endpoint and its key per campaign buys nothing.

The `shared/` folder is the exception on purpose: an item a profile marks **reusable** moves there and every profile sees it. It is opt-in per item and empty on an install that never uses it.

**The profile's copy wins.** When both scopes hold the same id, the profile's item is the one a lookup resolves to — so a chat, a group membership or an `extensions.world` link keeps pointing at the card the person can see. The shared original stays on disk untouched and is not listed a second time; the library labels the winning row instead, and a **Scope** filter in the character library can hide shared items entirely.

Regex and personas are the two kinds that are not a file per item. Regex is one ordered list per scope (`regex.json` in each), and the profile's list runs before the shared one. Personas are a list inside `settings.json` for the profile and `shared/personas.json` for the shared scope; the settings API returns the merged list, and only the profile's own entries are ever written to `settings.json`. A persona may also carry `personality`, `scenario` and `mesExample` — the fields that let a card's voice become a persona's own; all three are optional and absent unless set, so a file written without them reads back unchanged. **A persona's name is always sent, even with no description**: the `personaDescription` slot opens with `The user's name is <name>.`, because a model that only ever sees `{{user}}` in the Main Prompt cannot tell whether the word is a name or the person it is being addressed as. The built-in persona is named `User`, and a profile whose only persona is still named `You` — the name every earlier build wrote — has it corrected on load, since that name was never chosen. A shared character's CharX assets live in `shared/character-assets/<id>/`, so a profile card of the same id keeps its own rather than inheriting them.

A `data/` folder written before profiles existed — one tree and one `settings.json` — is migrated on first start into `profiles/default/`, with the old file kept as `settings.json.v1-backup`. `CATCUP_MIGRATE_DRY_RUN=1` prints the plan without moving anything. See [RFC 0001](RFC/0001-profiles.md) for the reasoning.

```mermaid
erDiagram
    CHARACTER ||--o{ CHAT : "chats folder per character"
    CHARACTER ||--o{ CHARACTER_ASSET : "character-assets folder"
    CHARACTER ||--o{ WORLDINFO : "extensions.world link"
    CHARACTER }o--o{ GROUP : "members are avatar file names"
    GROUP ||--o{ GROUP_CHAT : "chats list"
    CHAT ||--|{ MESSAGE : "one per JSONL line"
    GROUP_CHAT ||--|{ MESSAGE : "name and original_avatar"
    MESSAGE }o--o{ IMAGE : "extra.media paths"

    CHARACTER {
        string id "file name without extension"
    }
    GROUP {
        string id "json file name"
    }
    MESSAGE {
        int index "zero-based, header excluded"
    }
```

The root is `./data` by default and can be changed with `CATCUP_DATA_DIR`. `data/` is gitignored.

### Identity rules

| Object          | ID                                   | Notes                                                                                         |
| --------------- | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| Character       | File name without `.png` / `.json`   | `Seraphina.png` → `Seraphina`; URL-encode in API paths                                        |
| Avatar          | `/api/characters/<id>/avatar`        | PNG cards only; cache-busted by `?v=<mtime>`                                                  |
| Character asset | Archive path under the character id  | `data/character-assets/<id>/assets/…`; copied from a CharX package and used on export         |
| Chat            | JSONL file name without `.jsonl`     | The chat folder is the sanitized character name, with the character ID accepted as a fallback |
| Group           | JSON file name without `.json`       | `data/groups/<id>.json`; `members` reference avatar file names, not ids                       |
| Group chat      | JSONL file name without `.jsonl`     | Flat folder `data/group chats/`, as SillyTavern stores it                                     |
| Quick reply set | JSON file name without `.json`       | `data/quickreplies/<name>.json`; the body's `name` is what the settings set list links to     |
| Gallery folder  | Sanitized character name or group id | `data/user/images/<folder>/`; ST names the folder after the character name or group           |
| Message         | Zero-based array index               | The JSONL header is not a message                                                             |

## Character cards

### PNG cards

Character metadata is stored in PNG `tEXt` chunks:

| Chunk key | Content                               |
| --------- | ------------------------------------- |
| `chara`   | Base64-encoded Character Card V2 JSON |
| `ccv3`    | Base64-encoded Character Card V3 JSON |

`ccv3` takes precedence over `chara`, matching SillyTavern. A PNG without either chunk is rejected during import.

The avatar is the PNG itself. Editing a card rewrites the `chara` and `ccv3` chunks in place; see “Writing cards back” below.

### JSON cards

Accepted forms:

1. V2 wrapper:

```json
{
    "spec": "chara_card_v2",
    "spec_version": "2.0",
    "data": {
        "name": "Seraphina",
        "description": "A guardian of the forest.",
        "first_mes": "Welcome, traveler."
    }
}
```

2. V3 wrapper (same shape, `spec: "chara_card_v3"`).
3. A wrapper with a `data` object but no `spec` marker.
4. A legacy flat card with fields such as `name`, `description` and `first_mes` at the root.

### Normalized card fields

The server normalizes every card into the V3 data shape. Unknown fields are preserved via passthrough parsing. The fields the app understands:

| Field                                          | Type       | Notes                                                                                               |
| ---------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------- |
| `name`                                         | string     | Display name; defaults to `Unnamed` if absent                                                       |
| `nickname`                                     | string?    | Parsed and preserved; nothing in the app displays it                                                |
| `description`                                  | string     | Character sheet                                                                                     |
| `personality`                                  | string     | Character sheet                                                                                     |
| `scenario`                                     | string     | Character sheet                                                                                     |
| `first_mes`                                    | string     | First greeting; used when creating a chat                                                           |
| `mes_example`                                  | string     | Example dialogue                                                                                    |
| `creator_notes`                                | string     | Metadata                                                                                            |
| `creator_notes_multilingual`                   | record?    | Metadata                                                                                            |
| `system_prompt`                                | string     | Overrides the default main prompt when non-empty                                                    |
| `post_history_instructions`                    | string     | Appended after history                                                                              |
| `alternate_greetings`                          | string[]   | Used by `greetingIndex > 0`                                                                         |
| `group_only_greetings`                         | string[]   | Parsed and preserved, but never used; a group's opening comes from each member's ordinary greetings |
| `character_book`                               | object?    | Embedded lorebook; **Import lore** copies it into the world info library and links it               |
| `tags`                                         | string[]   | Library tag chips, search and bulk tag actions; the editor edits a comma list                       |
| `creator`                                      | string     | Sidebar display                                                                                     |
| `character_version`                            | string     | Metadata                                                                                            |
| `extensions`                                   | record     | Free-form; preserved. `fav` holds the library favorite flag                                         |
| `assets`                                       | unknown[]? | V3 assets; preserved, with CharX files under `data/character-assets/`                               |
| `source`, `creation_date`, `modification_date` | optional   | Preserved; `creation_date` is stamped on the first write when absent                                |

Character book entries use V2 character-book fields such as `keys`, `secondary_keys`, `content`, `enabled`, `insertion_order`, `case_sensitive`, `selective`, `constant`, `position` and `extensions`. See `packages/shared/src/schemas/character.ts`.

### Library metadata

Favorites are stored at `data.extensions.fav` as a boolean. A legacy flat card keeps the flag at its root `fav`; CatCup reads that form but writes only the extension. The exact string `'true'` counts as true, as SillyTavern's readers do. SillyTavern clears favorites when it exports or imports a card; CatCup keeps them in its own PNG, JSON, CharX and CatCup exports.

A character's model choice is `data.extensions.catcup_model`, a model id string. It is CatCup's own extension — SillyTavern preserves it as an unknown field, so a card round-trips through both clients — and it is what the character editor's **Model** select writes. An empty or missing value means the provider default.

Tags are `data.tags`, a string array. Bulk add/remove compares case- and whitespace-insensitively, keeps the spelling already on each card and never rewrites unrelated tags; a redundant action does not write the file. New tags cannot contain commas because the character editor splits the field on commas. CatCup does not reproduce SillyTavern's settings-level tag registry (`tags`/`tag_map` in `settings.json`, with colors, folders and manual order).

The library's creation sort reads `data.creation_date` (Unix seconds), then a root `create_date` (ISO string), then the file birth time. A card without either date gets `data.creation_date` the first time CatCup writes it, so later atomic file writes do not reset the sort.

### Import limits

- `.png`, `.json`, `.charx` and `.catcup`; other extensions are reported per file.
- 20 MB per uploaded file, 50 files per request.
- A `.charx` or `.catcup` archive is capped at 512 entries, 25 MB per entry and 256 MB in total after extraction; `card.json` is capped at 10 MB. Entries outside `assets/**` are ignored.
- The saved file name is the sanitized card name. Name collisions get ` (2)`, ` (3)`, and so on.

### CharX and CatCup packages

A `.charx` file is RisuAI's ZIP package: a V3 `card.json`, `assets/**` files, and optionally `module.risum`.

A **`.catcup`** is CatCup's own container. [RFC 0007](RFC/0007-skins-and-packs.md) settles it as the single extension for everything CatCup owns, with `manifest.json` at the archive root saying which kind it is. Today it holds a character card; skins and game packs follow.

CatCup imports both as a normal character:

- A PNG icon asset (`type: "icon"`, `uri: "embeded://assets/…"`) becomes the character image, and the card is stored as a PNG card with `chara` and `ccv3` chunks. Without a PNG icon the card is stored as JSON and has no avatar.
- Every safe `assets/**` entry is written under `data/character-assets/<character id>/` with its archive-relative path. CatCup does not display these files yet; they are kept so an export can include them.
- `module.risum` and root files other than `card.json` are skipped. `.charx` embedded-JPEG files (`charxJpeg`) are not recognized.

`GET /api/characters/:id/export?format=charx|catcup` writes a V3 `card.json` and the stored assets. A PNG card contributes its image as the icon asset (reusing the existing icon path when the package had one), so an imported package round-trips. `data.character-assets` can be backed up together with the rest of `data/`.

**Compatibility, while the container is being built.** The bytes a `?format=catcup` export writes are a `.charx` layout with a different extension — a `.catcup` renamed to `.charx` still opens in RisuAI and the reverse — and an archive with no `manifest.json` is imported as a card. That is the migration path RFC 0007 promises: nothing on disk has to be converted, and the manifest is written from the first export after the loader lands.

## The `.catcup` container

Every CatCup-owned file is a `.catcup`, and `manifest.json` at the archive root says which kind. The extension never decides; the manifest does.

| `format`                                                | What it is                                  | Read by this build                          |
| ------------------------------------------------------- | ------------------------------------------- | ------------------------------------------- |
| `catcup.skin`                                           | appearance: tokens, one optional stylesheet | **yes**                                     |
| `catcup.card`                                           | one character card and its assets           | recognised, and routed to the card importer |
| `catcup.game`                                           | a game ([RFC 0005](RFC/0005-game-mode.md))  | **yes**                                     |
| `catcup.world`, `catcup.preset`, `catcup.collection`, … | reserved                                    | no                                          |

- **Shared header**, validated before anything else is read: `format`, `formatVersion`, `id`, `name`, `version`, `namespace`, `engine.min`, `author`, `license`, `preview`. `formatVersion` is the compatibility contract — a version this build has never published is refused rather than half-read, and the message names the formats it does read.
- **Only `manifest.json` is read first**, capped at 10 MB, and the rest of the archive is not interpreted until the header validates. A package at the size cap with a broken manifest therefore costs one entry rather than the whole archive.
- **The archive limits are shared** with `.charx`: 512 entries, 25 MB per entry, 256 MB total, 400-character paths, no absolute paths and no `..`. An archive past a limit is refused outright rather than returned missing files it will later be accused of not having.
- **An entry whose path tries to escape is dropped, not fatal.** A package may legitimately carry a file for another tool; a reader that needs a dropped file says it is missing, which is a message an author can act on.
- **Unknown manifest fields are preserved**, so a newer format survives an older host.
- **A gzip wrapper is expanded before the ZIP reader runs.** A `.catcup` sent through a shell, a chat client or a download that stored it compressed arrives as `1f 8b` rather than `PK\x03\x04`; the package inside is unchanged, so the same reader, the same path validation and the same caps apply to what comes out. What the wrapper expands to still has to be a ZIP, so a gzip of something else is refused as not an archive. The decompressed size is capped before the inflate — from the trailer's claimed length and again from what actually came out — because a small upload can expand far past the limits a ZIP's central directory already advertises.
- **A file before this format** — a `.catcup` from an earlier release, with no `manifest.json` — is still imported as a character card by the library's import button. The skin installer recognises it and says so rather than reporting an unknown format.

`POST /api/skins/import` takes either a `.catcup` or a bare `manifest.json`. It decides by the **ZIP signature, not the extension**: an archive renamed to `.json` is read as an archive, and JSON renamed to `.catcup` is read as JSON.

## Games

`catcup.game` is a game pack: everything a run needs, with **no code in it**. RFC 0005 owns what a game does; [RFC 0007](RFC/0007-skins-and-packs.md) owns the container. What follows is the file, as this build reads it.

```
manifest.json   the shared header, plus state/tools/views/content/media
state.json      the keys a save holds, their types and defaults
tools.json      the effects a model may name (optional)
views.json      which host views to draw and where their content comes from (optional)
content/*.json  entities: subjects, items, achievements — and their tasks
media/index.json and the files it names (optional)
```

### Unlock conditions

An entity or task may carry an optional `when` array in its content file, for example:

```json
{ "when": [{ "key": "credits", "op": ">=", "value": 100 }] }
```

Use a bare key declared in `state.json`. Every clause must hold against the current save:

| Operators        | Key type                                         | Operand                                            |
| ---------------- | ------------------------------------------------ | -------------------------------------------------- |
| `==`, `!=`       | `integer`, `number`, `string`, `boolean`, `enum` | Matching scalar type (a declared member for enums) |
| `>=`, `<=`       | `integer`, `number`                              | A number (whole for integers)                      |
| `has`, `not has` | `set`                                            | A string member                                    |

Comparisons do not coerce types. A task also needs its entity's conditions and existing `requires` (task IDs), and inherits the conditions of parent tasks. As before, a pack without a `completed` key ignores task-completion prerequisites; state conditions still apply. Conditions are evaluated again after state changes, so an item can lock again without erasing past completions. Omitting `when` or supplying an empty array adds no gate. The pack format version stays 1 and saves need no migration.

### Timetables

An entity may carry `days`, the weekday(s) it sits on:

```json
{ "id": "algebra", "name": "Algebra", "days": ["mon", "wed", "fri"] }
```

The three-letter names are `sun`, `mon`, `tue`, `wed`, `thu`, `fri`, `sat` — a declaration, not interface text, so a Chinese player reads them through the host's own deck. A `schedule` view draws the seven columns of **this week** and places each entity with `days` on them; a slot counts as attended when one of that entity's tasks was completed on that calendar day, read in the reader's own time zone from the completion timestamps the save carries (§ Saves). Nothing is stored for the timetable: a week, an attendance mark and a streak are questions asked of one list of timestamps rather than five counters kept in step, which is what RFC 0005's `schedule` row means by "computed on read".

A `schedule` view over a pack with no `days` anywhere falls back to what it always was — the list of entities and whether each is unlocked. Omitting `days` therefore changes nothing for an existing pack, and the format version stays 1.

### Text templates

A task's `label`, `prompt` and `steps`, an entity's `name` and `description`, a state declaration's `label` and a view's `title` are written once and rendered against the save: `$name` is replaced when the text is painted, never when the file is written. `$credits` is the `credits` a save holds at that moment, so one declaration serves every run, and a sentence about the current figure changes with it.

Inside a task's own text, four names read that task's fields rather than state — `$seconds` (or `$duration`), `$count` (or `$times`), `$bpm` and `$beats` — which is what lets one template serve practices of different lengths. Outside a task only state resolves, so the same `$seconds` in an entity's description is a state key or nothing.

**A name nothing declares renders literally**, `$nonsense` included: text never disappears because a key was removed, and prose that carries a dollar figure — `$5`, `$USD` — stays prose. A name starts with a letter or `_` and holds only letters, digits and `_`, so `$credits-credit` is `credits` then `-credit`; a state key with a hyphen in it cannot be written inline. A pack's fixed strings need no third mechanism: declare a key with a `default` and nothing that writes it. The prompt's state line for a bound chat renders the same labels and task names by the same rules, so the model reads the sentence the person reads.

The manifest's `namespace` is required and is `[a-z][a-z0-9_-]*`. It prefixes every state key a save stores: `state.json` declares `credits`, and a save holds `ex.credits`. An effect may write the key bare or prefixed with the pack's own namespace; a key belonging to another namespace is refused, which is what stops one pack reaching another's data.

**Installing verifies every reference before it writes anything.** Each file the manifest names has to exist, every media id has to resolve, and `tools.json` may not name a state key `state.json` does not declare — the last of those is checked by `game/resolve.ts`, because it needs the whole pack in hand rather than one file at a time.

**Media is named by id, never by path.** `entity.media`, each entry of a view's `media` array, and a `directive` effect's `asset` are keys into `media/index.json` — `"beauty-1"`, not `"media/images/beauty-1.jpg"`. The index is the pack's declaration of what it carries; the path inside it is how the host stores it, and a client never sees it as an id. `game/resolve.ts` refuses a pack that names an id the index does not declare, because that pack installs, renders, and then asks the media route for a file that answers 404 for the life of the save. The save bundle carries the id→path map so a view can build a URL from an id without knowing the folder layout. A package that fails any check is refused with the file, the field and the reason, and nothing is written. Installing is atomic: the archive is unpacked into a sibling staging folder and renamed into place once it has all been read.

Unknown fields on the manifest, entities, tasks (including nested tasks), and view definitions are preserved. The import result and the distill validator report each field's file and path without blocking installation. These fields do not affect gameplay in this version.

A pack that is already installed at another version is refused and names the version that is there unless the request asks to replace it: a save whose rules changed underneath it is worse than an install that asks.

### The five effect kinds

A tool is a declaration, not code. The model names it and the host applies the effect.

| Kind        | What it does                                                                |
| ----------- | --------------------------------------------------------------------------- |
| `state`     | `add`, `set` or `toggle` a declared key; `add` clamps to the declared range |
| `list`      | `append` or `remove` a member of a declared set                             |
| `directive` | Show a countdown, picture, audio clip or feed                               |
| `random`    | Pick from a `;`-separated list server-side; the pick is final and recorded  |
| `dismiss`   | End a task, applying a cost (itself a list of effects)                      |

`$name` anywhere a value is expected takes the tool's parameter of that name, after it has been coerced to the type and range the tool declares. Effects are validated against `state.json` one more time when they are applied, so a tool that smuggles a value a key cannot hold is refused there.

### Saves

```
data/profiles/<profile>/
├─ packs/<packId>/            an installed pack, unpacked, plus pack.json (the host's record)
├─ packs/<packId>.media/      the media this install declared; the only files the media route serves
└─ games/<saveId>/
   ├─ game.json               the pack it came from, its name, when it was created, its ring size,
   │                          the one task left running (`inProgress`) and when each finished task
   │                          was finished (`completions`)
   ├─ state.json              the current state, namespaced
   └─ saves/<nnnn>-<kind>-<slug>.json   checkpoints, oldest first
```

**The save's id is the `gameId` in `chat_metadata.game`.** A chat belongs to a run by naming it; two runs of one pack are two ids, and a second run of the same name gets a free name (`Tavern Lessons (2)`).

A checkpoint is a **full state copy**, not a diff. State is kilobytes, and a copy is simpler to write, simpler to read by hand, and immune to a corrupted chain. The ordinal in the file name is the checkpoint's identity and its write order. Automatic checkpoints keep the newest N (default 10, per save); a manual one is never evicted.

Checkpoints are written by the request that changed something — a completed task, a dismissed one, a turn whose action block applied — with no scheduler involved.

**A task in progress is bookkeeping, not state.** `game.json` carries at most one record, `inProgress: { taskId, startedAt, count?, step? }` ([RFC 0008](RFC/0008-game-pack-hardening.md) §3.3). It is there because a pack that asks a person to hold for thirty minutes cannot lose that half hour to a page reload: the clock, a counter's tally and a sequence's step are read back when the runner opens, and every kind but `instant` resumes. There is one record rather than a map because a person runs one practice at a time, and starting another replaces it. `startedAt` is written by the **server** on the progress request and never taken from the client, so the duration floor a completion must clear is measured against a clock the browser cannot set. A completion or a dismissal drops the record in the same write that records the task. No state key is added and `formatVersion` stays `1`: an older host reads the field as an unknown key it preserves.

**A completion's time is bookkeeping too.** `game.json` also carries `completions: [{ taskId, at }]`, appended by the completion route with the **server's** time ([RFC 0008](RFC/0008-game-pack-hardening.md) §3.4). It is beside `inProgress` rather than in `state.json` because a completion time is not something a pack can declare: the effects are a pack's own vocabulary, and a clock is the host's. The completion _set_ stays in state under the pack's `completed` key — that is what a lock and a `requires` read — while this list answers _when_, which is the question a `schedule`, a streak and a fatigue rule ask. One entry per task id: a task that is done cannot be finished again, so the ordinary run only appends, and a pack that moved a task back out of `completed` gets a newer entry in its place, at the end. A pack that declares no `completed` key still gets an entry — it finished something — and a run that predates the field reads as an empty list, which is "nothing is known about when" rather than "nothing is done".

### A turn

A chat or a group chat bound to a save carries one key in `chat_metadata`:

```jsonc
{ "game": { "gameId": "Tavern Lessons" } }
```

When the save's pack declares tools, the prompt gets one instruction after the history asking for a line-oriented block — for a single chat and for a group chat alike:

```
She folds her hands. 「Ten times, five minutes. Now.」

<<<ACTION>>>
start_timer seconds=300 reason="hold still"
add_credits amount=5
<<<END>>>
```

The order is fixed. The block is stripped from the text that gets stored; each line is checked against the pack's declarations; only then are the effects applied, and **one bad line rejects the whole block** — the reply is stored as prose with no actions and nothing changes. A truncated stream is not a bad line: the complete lines before the cut still apply, which is why the format is line-oriented rather than JSON.

What a turn did is recorded in `extra.game` on the message (`actions`, `changes`), and the full trace — proposed lines, rejections and the state diff — is kept in memory per chat for the debugger and served by `GET /api/chats/:characterId/:chatId/game/trace`. Nothing is written to disk for it.

## Skins

A skin is a JSON manifest today, read by **Settings → Appearance**. It becomes `manifest.json` inside a `.catcup` when the container loader lands; the schema does not change.

```jsonc
{
    "format": "catcup.skin",
    "formatVersion": 1,
    "id": "grimoire-night",
    "name": "Grimoire Night",
    "version": "1.0.0",
    "colorScheme": "dark",
    "scope": "app",
    "description": "Cool ink and old gold, for reading late.",
    "tokens": {
        "color": { "surface": "#16161f", "amber": "#c9a227" },
        "radius": { "xl": "8px" },
        "spacing": "0.24rem"
    }
}
```

- **`tokens` is a whitelist.** Every name it may carry is in `packages/shared/src/schemas/skin.ts`, grouped as `color`, `radius`, `font`, `text`, `shadow` and `other`, plus a top-level `spacing`. A name outside the list is refused at install, naming it.
- **A token value cannot contain `{`, `}`, `;`, `url()` or markup.** The value is emitted as `--name: <value>`, so a value carrying a brace would end the declaration it is written into.
- **`scope`** is `app` (the whole window) or `surface` (only content the app wraps around it). A pack's embedded skins are always `surface`, so a game cannot restyle Settings.
  - A `surface` skin **cannot be the window skin**: choosing one does not write it to `ui.skinId`, because that value is set on `:root` and would leak into exactly the surface the scope exists to protect. **Settings → Appearance** shows it in a preview box instead (`SkinSurface`), and a view that wants it wraps its own content in the same component.
- **`colorScheme`** is `dark` or `light`. Nothing reads it yet; it is what lets the app follow the OS later.
- **`css`** names one stylesheet, checked when the package is read and **refused** if it cannot be verified:
  - no `@import`, `@namespace` or `@font-face` — the last is a way around the `url()` rule, so a font goes in `tokens.font` as a path;
  - every `url()` must be a `data:` URL or a path relative to the skin's own media, which the loader rewrites to `/api/skins/<id>/media/…`; anything absolute — `https:`, `//host`, `/path`, `file:` — is refused, because those are the forms that leave the machine;
  - 64 KB maximum, and balanced braces, reported with a line number.

  The loader **wraps the sheet in `[data-skin]` itself** rather than trusting the file to be scoped, so a selector naming `html` or `:root` cannot reach outside. A top-level `@media` is lifted out and re-wrapped, not nested inside a selector. The stored sheet is served at `GET /api/skins/:id/css` and loaded as a `<link>`.
- **`assets`** names a `media/index.json` listing the files the skin carries. Three types, because those are the three a skin can use: `image`, `audio`, `font`.
  - Every entry needs `type` and `path`; a type outside the three is refused, and so is a file the archive does not contain.
  - A content type the host cannot speak (anything outside `png`, `jpg`, `webp`, `gif`, `avif`, `svg`, `ogg`, `mp3`, `wav`, `flac`, `woff2`) is refused at install — a browser left to guess, with `nosniff` on, guesses wrong.
  - Served read-only at `GET /api/skins/:id/media/*`. **The served set is the index, not the folder**: a file dropped in by hand is not a way in, and a path that escapes answers 404.
  - A `tokens.font` value that is a file path is declared as an `@font-face` from the skin's own media route, under a family derived from the skin and asset ids (`CatCupSkin-<skin>-<asset>`), so it cannot collide with a built-in face. The token resolves to that family with a generic fallback behind it.

- **Installed at `data/profiles/<profile>/skins/<id>.json`**, one file per skin, stored as the manifest that arrived rather than flattened into settings. Editing a skin's file therefore reaches the theme on the next load, and removing one is removing one file. A file that no longer validates is skipped when the list is read; its bytes stay, so the author can see what they wrote.
- **The stylesheet beside it is stored as the author wrote it**, checked but not wrapped: `skins/<id>.css` is the package member, and the scope wrap, the `url()` rewrite and the font faces are applied when it is served. That is what lets an export write back a file the author recognises.
- **Made in Settings → Appearance, by a form over the same whitelist.** The editor derives its fields from `SKIN_TOKENS`, writes no token it was not given a value for, and saves through the same `PUT` a hand-written manifest takes — so a skin made in the app and one written in a text editor are the same file, and `GET /api/skins/:id/export` turns the first into the second.
- Stored as `ui.skinId` in the profile's `settings.json` — the **id**, not the values, so an edited skin file still reaches the theme. An id that no longer resolves clears the skin and shows the built-in palette; **Settings → Appearance** says so.
- Routes: `GET /api/skins`, `GET /api/skins/:id`, `PUT /api/skins/:id` (body `{ "manifest": … }`, and the manifest's `id` must equal the one in the path), `GET /api/skins/:id/export` (a `.catcup`), `DELETE /api/skins/:id` → `{ removed: boolean }`.

### Writing cards back

Editing a card rewrites its file in place. The image bytes are kept; only the metadata changes.

- **PNG.** Both `tEXt` chunks are written, as SillyTavern does: `chara` carries the card body and `ccv3` carries the same payload under the V3 spec. A reader that prefers V3 and one that only knows V2 therefore see the same character. Existing `chara`/`ccv3` chunks are replaced rather than duplicated, and every other chunk — `IHDR`, `IDAT`, and anything a tool added — is re-emitted byte for byte. The chunk CRCs are recomputed, so `png-chunks-extract` (and any other reader) validates the result.
- **JSON.** The body is written back pretty-printed.
- **Legacy flat cards** are promoted to a V2 wrapper on the way out: they have no `spec`, so they cannot be written back losslessly as-is. Everything else in the object is kept.
- **The file name never changes.** It is the character id that chats, avatars and world info already point at; renaming a character changes only the card's `name`. Re-import the card if you want the file renamed.

Export uses the same body builder, so an exported card re-imports with every field — including `extensions` and the character book — intact.

## Chat JSONL

Chats use SillyTavern's JSON Lines format. The file begins with a header object, followed by one message object per line.

### Header

```json
{ "chat_metadata": {}, "user_name": "unused", "character_name": "unused" }
```

SillyTavern uses `"unused"` for these fields; CatCup keeps the same convention. Unknown `chat_metadata` fields are preserved.

CatCup writes one field of its own into `chat_metadata`: `persona_id`, the persona a chat is pinned to. Keeping it in the header rather than a side file means the choice travels with the chat when the JSONL is copied or exported, and SillyTavern ignores the field it does not know. A chat may also carry SillyTavern's `chat_metadata.quickReply` set links; CatCup reads them and adds those sets to the bar, but has no editor for them yet.

### Message

```json
{
    "name": "Seraphina",
    "is_user": false,
    "send_date": "2026-11-09T10:42:29.884Z",
    "mes": "Welcome, traveler.",
    "extra": {}
}
```

A quick reply `/sys` writes a narrator message: `is_user: false`, `is_system` absent, and `extra.type: "narrator"` with `extra.api: "manual"` and `extra.model: "slash command"`, the same marker SillyTavern uses. The prompt sends it as a system turn, and group speaker selection skips it. Messages with `is_system: true` are skipped by the prompt entirely, as in SillyTavern.

| Field             | Type     | Notes                                                                                                                      |
| ----------------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| `name`            | string   | Display name of the speaker                                                                                                |
| `is_user`         | boolean  | User message when true                                                                                                     |
| `is_system`       | boolean? | System/note messages; skipped by the current prompt builder                                                                |
| `send_date`       | string?  | ISO 8601 from CatCup; ST writes humanized strings; both are treated as opaque strings                                      |
| `mes`             | string   | Message text                                                                                                               |
| `extra`           | object?  | Metadata; unknown keys preserved                                                                                           |
| `original_avatar` | string?  | Group chats only: the speaker's avatar file name, as ST writes it                                                          |
| `force_avatar`    | string?  | Group chats only: an ST thumbnail URL; CatCup writes it for ST readers and resolves its own avatars from `original_avatar` |

### `extra` fields written by CatCup

| Field           | Type       | Meaning                                                                            |
| --------------- | ---------- | ---------------------------------------------------------------------------------- |
| `api`           | string     | Provider kind used for generation (`openai`, `anthropic`, `ollama`, `custom`, ...) |
| `model`         | string     | Model ID                                                                           |
| `reasoning`     | string     | Reasoning/thinking text returned by the provider                                   |
| `gen_started`   | ISO string | Generation start time                                                              |
| `gen_finished`  | ISO string | Generation finish time                                                             |
| `stopped`       | boolean    | Partial reply saved after stop/disconnect                                          |
| `swipes`        | string[]   | Alternative assistant replies                                                      |
| `swipe_id`      | number     | Zero-based selected swipe index                                                    |
| `swipe_info`    | unknown[]  | Per-swipe metadata objects                                                         |
| `gen_id`        | number     | Group chats: the generation batch id SillyTavern uses to group one turn's replies  |
| `memory`        | string     | Rolling summary anchored to this message, as ST's Memory extension writes it       |
| `media`         | object[]   | Image attachments in SillyTavern's `MediaAttachment` shape                         |
| `media_index`   | number     | Selected entry in `media`                                                          |
| `media_display` | string     | `gallery` only: CatCup writes it and ignores `list`                                |
| `inline_image`  | boolean    | Whether the image renders full width instead of as a gallery thumbnail             |

### Swipes

A regenerated assistant message keeps all variants:

```json
{
    "name": "Seraphina",
    "is_user": false,
    "mes": "The newest variant.",
    "extra": {
        "swipes": ["The first variant.", "The newest variant."],
        "swipe_id": 1,
        "swipe_info": [
            { "send_date": "...", "extra": { "model": "..." } },
            { "send_date": "...", "extra": { "model": "..." } }
        ]
    }
}
```

`PATCH /api/chats/:characterId/:chatId/messages/:index` with `{ "swipeId": n }` selects a variant without regenerating.

### Summary memory

A rolling summary is stored as `extra.memory` on the message it covers, which is where SillyTavern's Memory extension keeps it:

```json
{
    "name": "You",
    "is_user": true,
    "mes": "I step through the gate and look around.",
    "extra": {
        "memory": "Seraphina met Alex at the old gate; they agreed to enter the forest at dawn."
    }
}
```

The latest `extra.memory` in the chat is the one in effect; older ones remain in the file and come back if the newest is deleted, matching ST's Restore.

With `memory.appendOnly` on, every stored summary is one **settled range** rather than a rewrite of the one before, and the prompt carries the newest few plus the earliest one. Nothing about this file changes — the setting decides how the summaries are _produced_ and which are _read_, and both clients still see the same `extra.memory` values. A summary request always excludes the newest message, so a new summary lands on the last message it actually covered. The injection template and position live in settings, not in the chat file, so a chat copied into SillyTavern still carries its summary but uses SillyTavern's own Memory settings to inject it.

Editing a message that carries a summary, switching its swipe, switching the opening greeting, continuing the message or regenerating it removes that summary: it no longer describes the stored text.

Group chats store summaries the same way; the transcript keeps each member's name.

### Image messages

An image inserted from the gallery is a normal assistant message carrying SillyTavern's media attachment:

```json
{
    "name": "Seraphina",
    "is_user": false,
    "send_date": "2026-11-12T05:00:00.000Z",
    "mes": "[Seraphina sends a picture that contains: a knight in a candle-lit tavern].",
    "extra": {
        "media": [
            {
                "url": "user/images/Seraphina/image-1762900000000-a1b2c3d4.png",
                "type": "image",
                "title": "a knight in a candle-lit tavern",
                "negative": "lowres, bad anatomy",
                "generation_type": -1,
                "source": "generated"
            }
        ],
        "media_display": "gallery",
        "media_index": 0,
        "inline_image": false
    }
}
```

`url` is SillyTavern's client-relative path, not an API route; CatCup maps it to `/api/images/<folder>/<file>` when rendering. The file lives in `data/user/images/<folder>/`, where the folder is the sanitized character name for a single chat and the group id for a group chat. A `<file>.json` sidecar stores CatCup's metadata — `prompt`, `negativePrompt`, `backend`, `model`, `width`, `height`, `seed` and `createdAt`. SillyTavern's gallery ignores files that are not images, so the sidecar does not disturb it. CatCup writes one media entry per message and renders older SillyTavern messages with several entries using the stored `media_index`.

### File naming and folder rules

- Folder: sanitized character **name** (e.g. `chats/Seraphina/`), with the sanitized character **id** accepted as a read fallback.
- Default chat title: `<character name> - YYYY-MM-DD_HH-mm-ss`.
- File extension: `.jsonl`.
- Writes are atomic (whole-file rewrite) and serialized per chat file.
- Deleting a message rewrites the file; indexes shift after deletion.

### Preservation rules

- Unknown message and `extra` fields survive read/write.
- The header is always rewritten in the ST shape even if the input lacked one (a synthesized header is used).
- Malformed JSONL lines are skipped and logged; the rest of the chat remains readable.
- Back up chats before bulk manual edits.

## Group chats

A group is one metadata file plus one JSONL per conversation, in the same two folders SillyTavern uses.

### Group metadata

`data/groups/<id>.json`:

```json
{
    "id": "1762839291123",
    "name": "The Cup",
    "members": ["Mira.png", "Seraphina.png"],
    "avatar_url": "",
    "allow_self_responses": false,
    "activation_strategy": 0,
    "generation_mode": 0,
    "disabled_members": [],
    "fav": false,
    "chat_id": "2026-11-11@08h14m52s123ms",
    "chats": ["2026-11-11@08h14m52s123ms"],
    "auto_mode_delay": 5,
    "generation_mode_join_prefix": "",
    "generation_mode_join_suffix": ""
}
```

| Field                    | Meaning                                                                       |
| ------------------------ | ----------------------------------------------------------------------------- |
| `members`                | Character **avatar file names**, in display order, as SillyTavern stores them |
| `disabled_members`       | Members that stay in the group but do not reply                               |
| `activation_strategy`    | `0` natural, `1` list, `2` manual, `3` pooled                                 |
| `generation_mode`        | `0` swap, `1` join excluding muted members, `2` join including them           |
| `chat_id`                | The chat the group last opened                                                |
| `chats`                  | Every chat id belonging to the group, oldest first                            |
| `auto_mode_delay`        | Seconds between automatic turns in auto mode                                  |
| `generation_mode_join_*` | Prefix and suffix around each member's field in the join modes                |

The file name is authoritative for `id`, even if the body disagrees. Unknown fields survive a round trip, so a group copied between SillyTavern and CatCup keeps settings the app does not read. A member whose card no longer exists is kept in the file and shown with no resolved id rather than being dropped.

A new chat is seeded with one greeting per member, muted members included, as SillyTavern does. CatCup keeps each member's greetings as swipes on that opening message, so the opening can be changed without losing the alternatives. The greeting's macros are expanded with the member who owns it before it is stored — SillyTavern expands a group greeting with the same member — so a later speaker cannot rewrite an earlier greeting.

### Group chat JSONL

Group chats use the same header and message format as single-character chats, with one addition: SillyTavern writes the speaker's avatar file name at the top level of each message, and sometimes a `force_avatar` URL.

```json
{
    "name": "Mira",
    "is_user": false,
    "mes": "Sit. The rain can wait.",
    "original_avatar": "Mira.png",
    "extra": {}
}
```

The header's `chat_metadata.persona_id` pins the group chat to a persona exactly as it does for a single-character chat.

When the prompt is assembled, each history message whose name is not the user persona is prefixed with that name (`Mira: Sit down.`), and the group nudge `[Write the next reply only as {{char}}.]` is appended after the history, as SillyTavern's Chat Completion prompt does.

## World Info

World info files live in `data/worlds/` as JSON objects with an `entries` map keyed by uid:

```json
{
    "entries": {
        "0": {
            "uid": 0,
            "key": ["eldoria", "forest"],
            "keysecondary": [],
            "comment": "Eldoria",
            "content": "Eldoria is the forest around the glade.",
            "constant": false,
            "selective": true,
            "selectiveLogic": 0,
            "order": 100,
            "position": 0,
            "disable": false,
            "group": "",
            "groupWeight": 100,
            "sticky": 0,
            "cooldown": 0,
            "delay": 0,
            "probability": 100,
            "depth": 4,
            "useProbability": true,
            "role": null,
            "vectorized": false,
            "excludeRecursion": false,
            "preventRecursion": false,
            "delayUntilRecursion": false,
            "scanDepth": null,
            "caseSensitive": null,
            "matchWholeWords": null,
            "useGroupScoring": null,
            "automationId": ""
        }
    }
}
```

Position constants used by SillyTavern: `0` before character, `1` after character, `2` author's note top, `3` author's note bottom, `4` at depth, `5` example messages top, `6` example messages bottom, `7` outlet. The numbering is persisted in files and must not be renumbered.

Secondary-key logic (`selectiveLogic`): `0` AND ANY, `1` NOT ALL, `2` NOT ANY, `3` AND ALL.

### Loading rules

`apps/server/src/worldinfo/loader.ts` (parsing in `packages/compat-st/src/parse.ts`) reads a book from either shape:

- the wrapped `{ "entries": { "0": {...} } }` form shown above;
- a bare `uid -> entry` map, which older exports produce.

For each entry:

- `uid` comes from the entry, or from the record key when the entry has none. It is the identity used by `id = <book>.<uid>`.
- Unknown fields survive on the entry object; the raw file is kept separately so an export can round-trip what the schema does not model.
- `null` is accepted wherever SillyTavern writes it: `sticky`, `cooldown`, `delay`, `group`, `groupWeight`, `triggers` and the key lists. It means "unset" and falls back to the SillyTavern default, so an entry saved by the ST editor is never dropped.
- Leading `@@` decorator lines are split off `content` into `decorators`. Only `@@activate` and `@@dont_activate` are recognised; a line that does not start with `@@` ends the decorator block.
- `hash` is computed over the raw entry as SillyTavern does, so timed-effect records in an imported chat still match.
- Records that do not validate as entries are skipped rather than failing the whole book.

### Alias sidecar

Extra names an entry answers to live in `<book>.aliases.json`, **beside** the book and never inside it:

```jsonc
{
    "version": 1,
    "book": "Eldoria",
    "entries": {
        "3": {
            "aliases": ["王女", "the Princess", "Aurelia"],
            "generatedFrom": "6532256678366231", // absent for hand-entered lists
            "generatedAt": 1763330000000,
            "generatedWith": "gpt-5" // the model that wrote them
        }
    }
}
```

- **Keyed by uid**, as a string, exactly as `id = <book>.<uid>` addresses an entry. A record whose uid the book no longer holds is ignored, never fatal.
- **Never inside the entry.** An entry's `hash` covers its whole raw record, `extensions` included, and `chat_metadata.timedWorldInfo` records are matched by that hash. Writing aliases into the entry would change the hash and silently detach that entry's sticky and cooldown from every chat that already has them.
- **Additive.** A book with no sidecar loads and scans exactly as it does without this feature, and reading never creates one.
- **Optional provenance.** `generatedFrom` is the content hash a model produced the list from; when the entry's content hash differs, the list is reported as stale. A hand-entered list has no `generatedFrom` and is never stale. `generatedWith` names the model, and is shown in the editor rather than acted on: a book filled in over several runs cannot otherwise say which rows came from the cheap one.
- **Follows the book.** The file is renamed with a scope move, copied with a scope copy, and deleted with the book. It is not part of a SillyTavern export.
- **Normalization.** Alias strings are trimmed, de-duplicated case-insensitively (first spelling wins) and capped at 50 per entry and 100 characters each; an empty list drops the record.

### Scanning aliases

`autoKeys` on a `ScanEntry` carries the list. The scanner matches each alias with the same `matchesKey` and the same per-entry `caseSensitive` / `matchWholeWords` options as an authored key, and treats a hit as a **primary** key — so the secondary-key logic, inclusion groups, probability and the token budget all apply. The trace detail reads `alias: <name>` when the match came from one. An alias the entry's own `key` already lists is dropped at load time, so the authored key is the one reported.

### Generated aliases

A model can propose the list. One request per entry — the model sees the entry's keys, comment and content and answers `{"aliases": [...]}` — and nothing is written until the run's review sheet is accepted.

- **The run is resumable**, unlike a book distillation run. Records live in `<profile>/alias-runs/<id>.json` and carry per-entry state, so a resume plans only the rows that still need work. A row that finished keeps its proposal only when the entry's `contentHash` still matches; an entry edited while the run was stopped is planned again, which is the point of storing the hash per row rather than per run.
- **A skipped row stays skipped across a resume** unless its entry has since gained content. Skipping is a decision the plan made — the entry had nothing to read — not a failure to retry.
- **Filtering happens before storage.** A proposal that repeats one of the entry's own keys or one of its existing aliases is dropped, as is anything longer than a keyword could usefully be, and the list is capped at 12 per entry. A model asked for "other names" will sometimes answer with thirty, and an entry carrying thirty aliases matches everything in every scene.
- **Provenance is written on apply, not on generation.** The accepted rows are written through `setGeneratedAliases`, which stamps `generatedFrom` with the content hash the row was generated against and `generatedAt` with the apply time. A row without a hash — one that came from a hand-edit — is written without provenance and is never stale.
- **Two failures read differently.** A request the provider refused is reported as such; a reply that arrived but could not be parsed as JSON says so. Both are marked `incomplete` rather than failing the run, because one bad entry should cost that entry.

### The director

A chat's director config lives in `chat_metadata.director` — an untyped bag SillyTavern preserves and ignores, the same place `persona_id` lives:

```jsonc
{
    "chat_metadata": {
        "director": {
            "enabled": true,
            "speakerMode": "auto", // auto | rotate | director
            "playedMembers": ["Aurelia.png"], // avatar file names, so a rename does not unbind
            "rules": "Keep the pace slow.",
            "choices": true,
            "choiceCount": 3
        }
    }
}
```

- **Absent on every chat written before this existed**, and a chat without it produces exactly the prompt and file it did. That is the compatibility promise and a test asserts it.
- **Avatar file names, not display names**, for `playedMembers`: a card being renamed must not silently unbind the person from who they were playing.
- **Choices travel on the message**, as `extra.director.choices.options` — an unknown `extra` key the chat writer already preserves. The sentinel block is stripped from `mes` before the message is stored, so a chat file never contains `<<<CHOICES>>>`.

Story mode's `chat_metadata.story` is reserved (`graphId`, `nodeId`, `visited`, `state`) and **nothing writes it yet**: RFC 0003's second layer needs a plot distillation that has no design of its own.

### IM bindings

Which CatCup chat a Telegram conversation drives lives in `im-telegram.json` at the profile root:

```jsonc
{
    "version": 1,
    "transport": "telegram",
    "bindings": {
        // Telegram chat id -> the chat it drives
        "123456789": { "characterId": "Aurelia", "chatId": "Aurelia - 2026-1-1_10-0-0", "boundAt": 1763330000000 }
    }
}
```

- **Beside the profile, not inside a chat.** It is CatCup-only wiring about which phone reaches which story. It means nothing to SillyTavern, and `chat_metadata` already carries `persona_id` and the summary anchors — transport bookkeeping there would travel into an export as noise.
- **Keyed by the IM side's chat id**, so one person on one phone reaches one conversation. Rebinding replaces the record.
- **A corrupt or hand-edited file reads as no bindings**, which costs one `/chat` command rather than a bot that will not start.
- **A chat deleted in the app is reported, not recreated.** The binding is cleared and the next message says so; recreating would fork the story without telling anyone.

How far the poll loop has got lives beside it in `im-telegram-offset.json`:

```jsonc
{ "version": 1, "transport": "telegram", "offset": 98765432 }
```

- **`offset` is the next `update_id` to ask for**, one past the highest handled. Telegram keeps an unacknowledged update for about 24 hours and delivers it again on the next poll, so without this file every restart re-answered everything that had arrived since the last acknowledged batch.
- **Written after a batch is handled, not before.** A crash in the middle of a batch therefore repeats that batch rather than losing it — at-least-once, with the window as small as the platform allows. Exactly-once is not something the platform offers.
- **A corrupt or missing file reads as `0`**, which asks Telegram for everything it still holds. That is the same behaviour as no persistence, and a duplicate reply is a cheaper failure than a bot that will not start.
- **Never travels.** It is a position in one transport's update stream and means nothing to another client.

### Scan status

`packages/compat-st/src/scanner.ts` now covers SillyTavern's full evaluation pipeline:

- activation: constant, `@@activate` / `@@dont_activate`, primary and secondary keys with all four `selectiveLogic` modes, `scanDepth`, `caseSensitive`, `matchWholeWords`, `/regex/flags` keys, generation-type `triggers`, and character name/tag filters;
- recursion: the `NONE` / `INITIAL` / `RECURSION` / `MIN_ACTIVATIONS` state machine, `recursive`, `maxRecursionSteps`, `minActivations` with its depth skew, `excludeRecursion`, `preventRecursion` and `delayUntilRecursion` levels;
- inclusion groups: `group`, `groupOverride`, `groupWeight`, `useGroupScoring`;
- timed effects: `sticky`, `cooldown` and the stateless `delay`;
- budgeting: the cumulative token budget with `ignoreBudget` and the one-way overflow latch;
- output buckets: before/after character, author's note top/bottom, at-depth, example messages, and outlets.

Every entry produces one trace line per scan explaining the outcome and the pass it happened in.

### Editing rules

`apps/server/src/worldinfo/entries.ts` holds the write path. It follows the SillyTavern editor:

- **Identity.** uids are resolved exactly as the loader resolves them, so a patch always targets the entry the scanner read. New entries take the lowest free uid rather than a new maximum, so a deleted uid is reused — `nextFreeUid` scans for the first gap up to 1,000,000.
- **Creation.** A new entry is `{ uid, ...newWorldInfoEntryTemplate }`: `key: []`, `order: 100`, `position: 0`, `depth: 4`, `probability: 100`, `selective: true`, `groupWeight: 100`, `role: 0`, `delayUntilRecursion: 0`, and `null` for `scanDepth`, `caseSensitive`, `matchWholeWords`, `useGroupScoring`, `sticky`, `cooldown` and `delay`. No `displayIndex` is written; SillyTavern leaves it out too and falls back to the uid when sorting.
- **Patching.** A patch is merged into the entry as stored, never substituted for it. `extensions`, `vectorized`, unknown keys and anything the editor does not expose survive a save. Key lists are trimmed and empty keys dropped. `uid`, `displayIndex` and `vectorized` are not patchable: the first two belong to the server, the third to SillyTavern's vectorization extension.
- **Deleting.** Only the entry record is removed. SillyTavern does not renumber `displayIndex` on delete and neither do we, so gaps stay until the list is reordered.
- **Duplicating.** The clone keeps the source's `displayIndex`, as SillyTavern's does, so it sorts next to the original and the tie is broken by `order` descending and then uid.
- **Ordering.** The editor lists entries by `displayIndex`, falling back to uid, then `order` descending and uid ascending. Reordering assigns contiguous `displayIndex` values in the order given. SillyTavern's editor defaults to a Priority sort instead and only offers dragging in Custom sort; this editor always uses the Custom order because it exposes explicit reorder buttons.

An explicit `null` and a missing field are not always the same thing. SillyTavern's entry template supplies `selective: true` when the field is absent, and its editor pushes `order: null` through `Number()`, which makes it `0`; only a missing `order` falls back to `100`. Both distinctions are kept.

### Timed effects in the chat header

`sticky` and `cooldown` are persisted per chat in the JSONL header, inside `chat_metadata`, using SillyTavern's exact shape:

```json
{
    "chat_metadata": {
        "timedWorldInfo": {
            "sticky": { "eldoria.12": { "hash": 3374029573716508, "start": 42, "end": 45, "protected": false } },
            "cooldown": { "eldoria.12": { "hash": 3374029573716508, "start": 45, "end": 50, "protected": true } }
        }
    }
}
```

- The record key is `<book>.<uid>`; `book` is the file name without `.json`.
- `start` and `end` are absolute counts of non-system chat messages, not message ids or timestamps. An effect applies while `start < length < end`.
- `hash` is SillyTavern's `getStringHash` over the raw entry with decorators stripped. It changes whenever the entry changes, which is how an edited entry stops matching its old record.
- `protected` is set only on the cooldown spawned when a sticky effect expires, so the hand-off survives a regenerate.
- `delay` is never persisted: it is recomputed from the entry on every scan as "the chat has fewer than N messages".

Because the clock is the non-system message count, a scan must receive the full conversation. Passing a context-trimmed history would expire effects early.

## Presets

ST OpenAI presets live in `data/presets/` (SillyTavern keeps them in `openai presets/`, which the importer reads) as JSON. The fields the shared schema understands include:

- sampling: `temperature`, `frequency_penalty`, `presence_penalty`, `top_p`, `top_k`, `openai_max_context`, `openai_max_tokens`, `stream_openai`;
- model: `openai_model`;
- assembly strings: `wi_format`, `scenario_format`, `personality_format`, `new_chat_prompt`, `new_example_chat_prompt`, `continue_nudge_prompt`, `impersonation_prompt`, `send_if_empty`, `squash_system_messages`, `names_behavior`, `continue_prefill`, `pin_examples`;
- prompt entries: `prompts[]` with `identifier`, `name`, `system_prompt`, `role`, `content`, `marker`, `injection_position`, `injection_depth`, `injection_order`, `injection_trigger`, `forbid_overrides`, `extension`, `position`;
- ordering: `prompt_order[]` with `character_id` and `order[]` (`identifier`, `enabled`).

Three details are load-bearing for a lossless round trip:

- `system_prompt` is `true` on SillyTavern's built-ins and markers, `false` on user prompts, and **absent** on merged literals. The schema keeps it optional rather than defaulting it, because the three cases behave differently.
- `enabled` belongs to the order entry, not the prompt definition. A missing `enabled` means disabled; a prompt-level `enabled` is ignored.
- `injection_position` is `0` for the prompt order and `1` for in-chat injection at `injection_depth`.

### Default order

SillyTavern's default order, used when a preset does not provide one:

```text
main, worldInfoBefore, personaDescription, charDescription, charPersonality,
scenario, enhanceDefinitions (disabled), nsfw, worldInfoAfter,
dialogueExamples, chatHistory, jailbreak
```

### Assembly status

`apps/server/src/prompt/` implements the Prompt Manager model and execution: sanitizing the order, resolving markers, merging the fixed system prompts, applying character-card overrides for `main` and `jailbreak`, placing prompts in their order slots, inserting in-chat depth injections, and trimming history against the token budget.

Presets are imported, exported and activated through the API. While a preset is active it supplies the prompt list, the order, `wi_format`/`personality_format`/`scenario_format`, the chat and example separators, the continue nudge, `squash_system_messages` and the sampling parameters. Fields the preset omits fall back to the app's generation settings, and with no preset active the built-in SillyTavern defaults are used.

The preset body is stored exactly as sent, so unknown SillyTavern fields survive an export/import round trip.

## Regex scripts

Stored in `data/regex.json` as one ordered array:

```json
{
    "scripts": [
        {
            "id": "0d1f...",
            "scriptName": "Strip OOC",
            "findRegex": "/\\(OOC:.*?\\)/gs",
            "replaceString": "",
            "trimStrings": [],
            "placement": [2],
            "disabled": false,
            "markdownOnly": false,
            "promptOnly": false,
            "runOnEdit": false,
            "substituteRegex": 0,
            "minDepth": null,
            "maxDepth": null
        }
    ]
}
```

The field names are SillyTavern's `RegexScriptData` verbatim, and unknown fields are preserved on read. In SillyTavern these live in `extension_settings.regex`; here they are their own file because a script list has an order that matters and a settings blob does not preserve it as clearly.

Placements: `1` user input, `2` AI output, `3` slash commands, `5` world info, `6` reasoning. `0` is a retired markdown-display slot and `4` a retired `sendAs` slot; both are accepted so old files round-trip.

The three-way gate is SillyTavern's:

- `markdownOnly` scripts run only when the chat view renders a message;
- `promptOnly` scripts run only when a prompt is assembled;
- scripts with neither run at the source — when a message, greeting or reasoning text is stored — because the stored text is what the prompt and the view both read afterwards.

One consequence catches people out: world info is assembled with the prompt flag set, so a `WORLD_INFO` script must also set `promptOnly`, exactly as in SillyTavern. A plain script with only the world-info placement never runs.

## Quick Replies

SillyTavern's version 2 quick reply sets, one file per set in `data/quickreplies/`:

```json
{
    "version": 2,
    "name": "Combat",
    "disableSend": false,
    "placeBeforeInput": false,
    "injectInput": false,
    "color": "transparent",
    "onlyBorderColor": false,
    "qrList": [
        {
            "id": 1,
            "label": "Attack",
            "title": "",
            "message": "/send I attack.",
            "icon": "",
            "showLabel": false,
            "isHidden": false,
            "preventAutoExecute": true,
            "contextList": []
        }
    ],
    "idIndex": 1
}
```

The file is named after the set, as SillyTavern names its own `QuickReplies/<name>.json` files. The file name without `.json` is the API's set id; the body's `name` is what the account set list and a chat's `chat_metadata.quickReply` links refer to. `qrList` order is button order, and `idIndex` is the highest quick reply id handed out.

A quick reply `message` is plain text or the supported command subset documented in [API.md](API.md#supported-script-subset). Fields CatCup does not show — `icon`, `showLabel`, the `executeOn*` auto-execution flags, `automationId` and `contextList` — are preserved on save, so an imported set exports unchanged apart from edits to the fields the editor does expose.

A file that is not a valid version 2 set is skipped by the library, not loaded or overwritten; remove or fix it by hand in `data/quickreplies/` if one appears.

The bar's enabled flag and set order live in `settings.json` under `quickReplies`. SillyTavern's per-character configs are not implemented; per-chat `chat_metadata.quickReply.setList` links are read but not edited.

## Books and distillation

A book uploaded for distillation lives in its own folder under the profile that uploaded it. Two files, and the split between them is the rule the whole feature rests on:

- `source.txt` / `source.md` / `source.epub` — the file exactly as it arrived, byte for byte.
- `book.json` — what parsing found: `{ name, fileName, format, bytes, addedAt, sections }`, where each section is `{ index, title, chars }`.

**The text is never copied into `book.json`.** A run re-reads the source file and re-parses it, so a corrected heading rule applies to a book uploaded before the fix, and an accepted entry can always be traced back to the text that produced it. Keeping the file also means a re-run with a different model needs no second upload.

The file name gives the folder id — `novel.txt` becomes `books/novel/` — and a second book of the same name gets `novel (2)`. The folder belongs to one profile, so a book uploaded in one campaign is invisible in another; marking the distilled world info book reusable is how its _output_ crosses over, and that is the ordinary shared-layer move.

A run record in `distill/<runId>.json` holds the chunk map, the model, what was found, and what was accepted. It is a record, not state a run depends on: deleting it loses the review sheet, not the book. It is rewritten after every chunk, so a reattach after a tab close reads real progress rather than a blank list, and a crash mid-run leaves a record that says how far it got.

### Accepted output

A distill run writes nothing until the review sheet is accepted, and then writes through the paths the library already uses, so its output is ordinary data rather than a format of its own:

- the world info book is an ordinary `worlds/<id>.json`, built from SillyTavern's entry template — a field the review sheet does not show (probability, recursion flags, `displayIndex`) still has ST's default;
- each accepted character is an ordinary V2 card in `characters/`, with `extensions.world` naming the book when the run linked them, and `extensions.catcup_distill` recording the aliases, mention count and confidence it came from;
- the scope chosen in the sheet decides whether they land in the profile or in `shared/`, so a distilled book can be marked reusable without a second step.

An unticked row is not written at all — it is an exclusion, not a hidden flag.

## Internal files (not SillyTavern formats)

### `settings.json` (two files)

`data/settings.json` is the **profile index**:

```json
{
    "version": 2,
    "activeProfileId": "default",
    "profiles": [{ "id": "default", "name": "Default", "description": "", "archived": false }]
}
```

Each profile's own configuration is `data/profiles/<id>/settings.json`, and it never contains a `providers` array — the provider list is shared:

```json
{
    "version": 1,
    "activeProviderId": "provider-uuid",
    "profilePreferredModel": "",
    "generation": { "temperature": 1, "topP": 1, "maxTokens": 2048, "contextSize": 32768, "stream": true },
    "personas": [{ "id": "default", "name": "User", "description": "" }],
    "activePersonaId": "default",
    "quickReplies": { "enabled": false, "setList": [] },
    "tts": {
        "enabled": false,
        "backend": "system",
        "baseUrl": "https://api.openai.com/v1",
        "model": "tts-1",
        "voice": "",
        "format": "mp3",
        "speed": 1,
        "instructions": "",
        "rate": 1,
        "pitch": 1,
        "autoplay": true,
        "narratorVoice": "",
        "characterVoices": {},
        "skipCodeBlocks": true,
        "stripTags": true,
        "stripAsterisks": true
    },
    "imageGeneration": {
        "enabled": false,
        "backend": "automatic1111",
        "baseUrl": "http://127.0.0.1:7860",
        "model": "",
        "width": 512,
        "height": 512,
        "steps": 20,
        "cfgScale": 7,
        "sampler": "DDIM",
        "scheduler": "normal",
        "seed": -1,
        "comfyWorkflow": "{ \"3\": { \"class_type\": \"KSampler\", \"inputs\": { … } }, … }",
        "promptPrefix": "best quality, absurdres, aesthetic,",
        "negativePrompt": "lowres, bad anatomy, bad hands, …",
        "promptTemplate": "Ignore previous instructions. …",
        "contextMessages": 10
    },
    "ui": { "language": "en", "theme": "tavern-dark" }
}
```

No API keys are stored here. `profilePreferredModel` is the model this profile prefers when the active provider serves it; the resolution order is in [PROVIDERS.md](PROVIDERS.md#which-model-a-request-uses).

### `providers.json`

The provider configurations every profile shares, in the shape `GET /api/providers` returns minus the key. A provider written before #76 with a single `model` string is read as a one-entry list and rewritten on the next save.

`tts` holds the text-to-speech configuration. `backend` is `system` (browser speech synthesis) or `openai-compatible` (a server-side `/audio/speech` request); the remaining fields are described in [API.md](API.md). Audio is generated on demand and is never written to `data/`; there is no audio cache to back up.

`imageGeneration` holds the image generation configuration, also described in [API.md](API.md). The ComfyUI workflow is stored inline as a JSON string in `comfyWorkflow`, not as a separate file. The generated images themselves live under `data/profiles/<id>/user/images/` and are safe to back up or delete.

### `secrets.json`

A map of provider ID to API key, plus the fixed `tts` entry used by the text-to-speech adapter and the fixed `image` entry used by the image generation adapters. It is read only by the server, written with mode `0600` on POSIX, and never included in an API response. Do not copy it into bug reports.

### `auth.json`

Contains the password hash, a session-signing secret and a creation timestamp. The hash format is `scrypt$N$r$p$salt$hash` with the parameters in the string. Stop the server, delete this file and restart to force a new first-run setup; this also invalidates all sessions.

## Migrating from SillyTavern

**Import from another app**, in the character library, copies an installation in one step. Point it at the other client's user folder — the one containing `characters/`, `chats/` and `worlds/`. A scan runs first and shows what was found; nothing is written until you confirm.

- **Imported:** character cards, chats, world info books and OpenAI presets.
- **Matched by name:** a chat folder is attached to the character whose card name or id matches it. A chat whose character is not in the same import is reported and skipped rather than attached to the wrong person.
- **Not imported:** group chats, backgrounds, themes, and SillyTavern's own `settings.json` — its personas, regex scripts and UI settings live in CatCup's own files; a global regex-script list imports separately from the Regex settings tab.
- **Repeat imports add copies.** Names get numeric suffixes; nothing is overwritten. To start clean, back up `data/` and remove the folders you want replaced first.

Copying by hand works too: with the server stopped, copy `characters/`, `chats/`, `worlds/`, `presets/`, `groups/` and `group chats/` into `data/`, and quick reply set files from SillyTavern's `QuickReplies/` folder into `data/quickreplies/`. The naming rules are the same, and unknown fields are preserved either way.

## Backup, restore and upgrades

- Back up the whole `data/` directory, including `settings.json`, `secrets.json` and `auth.json`.
- `secrets.json` contains credentials; protect the backup like a password store.
- Stop the server before copying to avoid reading a chat mid-write.
- `settings.json` is migrated on read when its shape is older: a single legacy `persona` is promoted into the persona list, and a stale `activePersonaId` or disabled active provider is repaired. Nothing else migrates automatically. Back up before upgrading; unknown fields are preserved on read/write.
