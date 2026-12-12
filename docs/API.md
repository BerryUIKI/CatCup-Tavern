# HTTP API

The server exposes a same-origin REST API under `/api` plus two SSE endpoints for generation, `POST /api/generate` and `POST /api/groups/:groupId/chats/:chatId/generate`. In development Vite proxies `/api` to `http://127.0.0.1:8000`; in production Fastify serves the SPA and API from the same port.

- All request and response bodies are JSON unless noted.
- Authentication is a session cookie (`catcup_session`) set by `POST /api/auth/login`.
- All endpoints except the public list below require that cookie. A desktop install with no password runs in an open session and answers without one; see `GET /api/auth/status`.
- IDs (`characterId`, `chatId`) are URL-encoded path segments. Character IDs are file names without the extension; chat IDs are JSONL file names without `.jsonl`.

Public endpoints:

- `GET /api/health`
- `GET /api/auth/status`
- `POST /api/auth/setup`
- `POST /api/auth/login`
- `POST /api/auth/logout`

Mutating API requests (`POST`, `PATCH`, `DELETE`, `PUT`) are rejected with `403` when an `Origin` header is present and does not match the request `Host`. Non-browser clients that omit `Origin` are allowed.

## Errors

Error responses use:

```json
{ "error": "Human-readable message", "code": "MACHINE_CODE" }
```

Common codes:

| Code                    | HTTP      | Meaning                                                       |
| ----------------------- | --------- | ------------------------------------------------------------- |
| `VALIDATION`            | 400       | Zod validation failed                                         |
| `BAD_REQUEST`           | 400       | Invalid input or state                                        |
| `UNAUTHORIZED`          | 401       | Missing or expired session                                    |
| `INVALID_PASSWORD`      | 401       | Wrong login password                                          |
| `NEEDS_SETUP`           | 401 / 409 | No password has been configured yet                           |
| `NO_PASSWORD`           | 409       | Sign-out requested on an install that has no password         |
| `FORBIDDEN`             | 403       | Origin mismatch or remote first-run setup                     |
| `NOT_FOUND`             | 404       | Character, chat, message, provider or avatar not found        |
| `CONFLICT`              | 409       | A quick reply set name is already taken                       |
| `ALREADY_INITIALIZED`   | 409       | Setup attempted after a password exists                       |
| `TTS_DISABLED`          | 400       | Text to speech is switched off                                |
| `TTS_KEY_MISSING`       | 400       | The OpenAI TTS endpoint has no key                            |
| `TTS_CONFIG`            | 400       | TTS base URL or model is missing                              |
| `TTS_SYSTEM_BACKEND`    | 400       | The browser TTS backend cannot be called on the server        |
| `TTS_FAILED`            | 502       | The speech provider request failed                            |
| `IMAGE_DISABLED`        | 400       | Image generation is switched off                              |
| `IMAGE_KEY_MISSING`     | 400       | The OpenAI image endpoint has no key                          |
| `IMAGE_CONFIG`          | 400       | Image base URL, model or ComfyUI workflow is invalid          |
| `IMAGE_PROMPT_EMPTY`    | 400       | There are no messages to draft a prompt from                  |
| `IMAGE_PATH`            | 400       | Invalid gallery folder or file name                           |
| `IMAGE_SCOPE`           | 400       | Neither a character nor a group was provided                  |
| `IMAGE_FAILED`          | 502       | The image provider request failed                             |
| `IMAGE_PROMPT_FAILED`   | 400 / 502 | The chat model could not draft an image prompt                |
| `IMAGE_PORTRAIT_FORMAT` | 400       | A portrait must be PNG: the card data is embedded in the file |
| `CHARACTER_READ_FAILED` | 500       | A card write succeeded but the card could not be read back    |
| `SUMMARY_FAILED`        | 502       | The summary request failed or returned no text                |
| `DISTILL_FORMAT`        | 400       | A book file CatCup cannot read, or an unsupported extension   |
| `DISTILL_EPUB`          | 400       | An EPUB CatCup refuses — DRM, or no readable package document |
| `DISTILL_FINISHED`      | 409       | Attach was asked for a run that has already finished          |
| `DISTILL_RUNNING`       | 409       | Accept was asked for while the run is still going             |
| `PAYLOAD_TOO_LARGE`     | 413       | Upload or request body too large                              |
| `PROVIDER_DISABLED`     | 400       | The active provider reference is disabled                     |
| `PROVIDER_KEY_REUSE`    | 400       | A draft test changed the endpoint without a key               |
| `INVALID_BASE_URL`      | 400       | A provider base URL is not http or https                      |
| `PROVIDER_ERROR`        | 502       | Upstream provider request failed                              |
| —                       | 500       | Unhandled server error                                        |

## Auth

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    Note over B,S: First run - loopback only
    B->>S: GET /api/auth/status
    S-->>B: { needsSetup: true }
    B->>S: POST /api/auth/setup { password }
    S-->>B: session cookie
    Note over B,S: Every later visit
    B->>S: POST /api/auth/login { password }
    alt password correct
        S-->>B: catcup_session cookie (30 days)
    else wrong or rate-limited
        S-->>B: 401 INVALID_PASSWORD
    end
    B->>S: /api/* with the cookie
    S-->>B: 200 or 401 UNAUTHORIZED
```

### `GET /api/auth/status`

```json
{
    "needsSetup": false,
    "authenticated": true,
    "openSession": false,
    "desktop": false,
    "titleBar": null
}
```

`openSession` is true only in a desktop install with no password: the API answers without a session and `needsSetup` stays false so the SPA opens directly.

`desktop` says the shell, not the user, is showing the page. `titleBar` is the custom title bar the shell wants drawn, or `null` when there is none:

```json
{ "height": 32, "buttonWidth": 46, "buttonOrder": ["minimize", "maximize", "close"] }
```

The shell passes these numbers to the server as `CATCUP_TITLE_BAR_HEIGHT`, `CATCUP_TITLE_BAR_BUTTON_WIDTH` and `CATCUP_TITLE_BAR_BUTTON_ORDER`, and the server hands them on unchanged, so the strip the SPA draws and the strip the shell hit-tests are the same. A web or LAN install has no shell and gets `null`. See `docs/DESKTOP.md#custom-title-bar`.

### `POST /api/auth/setup`

First-run only. The request must originate from loopback unless `CATCUP_ALLOW_REMOTE_SETUP=true`. Never needed in desktop mode, where an install with no password is already open.

```json
{ "password": "at-least-8-characters" }
```

Response: `{ "ok": true }` and a session cookie. The server stores a scrypt hash; the password is never written in plaintext.

### `POST /api/auth/login`

```json
{ "password": "..." }
```

Response: `{ "ok": true }` and a session cookie. Rate limit: 10 attempts per minute per client.

### `POST /api/auth/logout`

Clears the cookie. Response: `{ "ok": true }`.

A desktop install running without a password has no session to end, and the request would clear a cookie nothing checks. It answers `409 NO_PASSWORD` instead, and nothing changes. The client hides the action there; this is the guard for a stale tab.

### `PUT /api/auth/password`

Sets or replaces the password. Every shape may change it; only the desktop may **remove** one. A web or LAN install answers `403 FORBIDDEN` for `{ "password": "" }`, because removing it would leave a server reachable from the network with no password at all. Changing or removing an existing password requires `currentPassword`.

```json
{ "password": "at-least-8-characters", "currentPassword": "only-when-one-exists" }
```

```json
{ "password": "" }
```

Response: `{ "ok": true, "openSession": false }` (or `true` after removal). The session cookie is replaced with one signed by the new secret, so every other device is signed out and the caller stays signed in. Rate limit: 10 attempts per minute per client.

## Health

### `GET /api/health`

```json
{ "ok": true, "version": "0.3.0", "needsSetup": false }
```

## Characters

### `GET /api/characters`

```json
{
    "characters": [
        {
            "id": "Seraphina",
            "fileName": "Seraphina.png",
            "format": "png",
            "name": "Seraphina",
            "creator": "example",
            "tags": ["fantasy"],
            "fav": false,
            "spec": "v3",
            "hasCharacterBook": true,
            "createdAt": 1794000000000,
            "updatedAt": 1794220000000,
            "avatarUrl": "/api/characters/Seraphina/avatar?v=1794220000000"
        }
    ]
}
```

`spec` is `v2`, `v3` or `legacy`. `fav` is SillyTavern's `data.extensions.fav` flag. `createdAt` comes from the card's `creation_date` (seconds), a root `create_date`, or the file's birth time, in that order. The server returns the list sorted by display name; the library applies its own sort and filters locally.

### `GET /api/characters/:id`

Returns `{ "character": CharacterDetail }`, where `CharacterDetail` is the summary plus:

- `card`: normalized character card data (V2/V3 field names);
- `rawCard`: the original parsed JSON.

### `GET /api/characters/:id/avatar`

Returns `image/png` for PNG cards. JSON-only cards have no avatar and return `404`. Responses are sent with `Cache-Control: private, max-age=300`; the list URL includes a version query.

### `POST /api/characters/import`

`multipart/form-data` with one or more file parts. Field names are ignored; every file part is processed.

- Accepted: `.png` (character card with `tEXt` metadata), `.json`, `.charx` (a RisuAI ZIP package) and `.catcup` (the same container under CatCup's own extension).
- Limits: 20 MB per uploaded file, 50 files per request. A `.charx` archive is capped at 512 entries, 25 MB per entry and 256 MB after extraction; only `assets/**` entries are kept.
- A CharX card with a PNG icon is stored as a PNG card; without one it is stored as JSON. Every safe `assets/**` file is written under `data/character-assets/<character id>/`.
- The saved file is named after the character card name, with a numeric suffix on collision.

Response:

```json
{
    "imported": [CharacterSummary],
    "errors": [{ "fileName": "broken.png", "message": "PNG does not contain character metadata" }]
}
```

Partial success is normal: imported cards are saved, failed cards are reported in `errors`.

### `POST /api/characters/import-path`

**Desktop only.** Imports one card from a path on the machine — this is what the shell calls when the user opens a card file from Explorer. A web or LAN server does not register the route at all and answers `404`, not `400`.

```json
{ "path": "C:\\Users\\Mira\\Cards\\seraphina.png" }
```

- Accepted extensions are the same three as the upload route: `.png`, `.json`, `.charx`
- The file must be readable by the server process; a missing or unreadable one answers `400 Could not read the file`
- The response has the same shape as the upload above, with at most one entry in `imported`

### `PATCH /api/characters/:id`

Merge edits into the stored card.

```json
{
    "name": "Seraphina the Herbalist",
    "description": "A calm herbalist who guards the glade.",
    "tags": ["fantasy", "healer"],
    "alternate_greetings": ["Hello again, traveler."]
}
```

- Editable: `name`, `description`, `personality`, `scenario`, `first_mes`, `mes_example`, `creator_notes`, `system_prompt`, `post_history_instructions`, `alternate_greetings`, `tags`, `creator`, `character_version`, `nickname`, `group_only_greetings`.
- `model` sets the card's model choice, written to `data.extensions.catcup_model`; an empty string clears it. It is validated only as a string — the character has no way to know which models the provider currently serves, so a model the provider does not list is accepted and resolves through the fallback order described in [PROVIDERS.md](PROVIDERS.md#which-model-a-request-uses).
- Unknown fields are rejected with `400 VALIDATION`. Everything not listed — `extensions` beyond `catcup_model`, the character book, V3 assets — is preserved.
- The file keeps its name: the id is what chats, avatars and world info reference. Only the card's own `name` changes.
- A PNG card is re-encoded with both `chara` and `ccv3` chunks rewritten, so a V3 reader and a V2-only reader see the same character.
- A card with no creation date gets `data.creation_date` (Unix seconds) on its first write, so the library's creation sort survives later atomic file writes.

Response: `{ "character": CharacterDetail }`.

### `PATCH /api/characters/:id/favorite`

```json
{ "favorite": true }
```

Sets SillyTavern's `data.extensions.fav` flag. The body is strict: `favorite` must be a boolean and unknown keys are rejected with `400 VALIDATION`. Response: `{ "character": CharacterDetail }`; `404` when the card does not exist, and `500 CHARACTER_READ_FAILED` when the write succeeded but the card could not be parsed back. Setting the flag to its current value does not write the file. CatCup keeps the flag in its own PNG, JSON and CharX exports; SillyTavern clears favorites when it exports or imports a card.

### `POST /api/characters/bulk`

Applies one library action to up to 500 characters.

```json
{ "action": "add-tags", "ids": ["Seraphina", "Mira"], "tags": ["fantasy", "cozy"] }
```

- `action` is `favorite`, `unfavorite`, `add-tags`, `remove-tags` or `delete`.
- `ids` is 1–500 character ids; `.png`/`.json` suffixes and duplicates are normalized away. Ids with slashes or `..` are rejected with `400 VALIDATION`.
- `tags` is required for the tag actions (1–50 tags of 1–200 characters) and rejected otherwise. Tags cannot contain commas; matching is case- and whitespace-insensitive, and existing tag spelling is preserved.
- `favorite` and tag actions support partial success and return updated summaries. `delete` removes the card file and `data/character-assets/<id>/`, keeps chat files on disk, and reports deleted ids.

Response:

```json
{
    "characters": [CharacterSummary],
    "deleted": ["Mira"],
    "errors": [{ "id": "Nobody", "message": "Character not found" }]
}
```

A redundant tag action that would not change a card does not write it.

### `GET /api/characters/:id/export`

`?format=png` (default) downloads the stored image with its metadata intact; `?format=json` downloads the card body, promoting a legacy flat card to a V2 wrapper so the result is a valid card on its own; `?format=charx` and `?format=catcup` download a ZIP with a V3 `card.json`, the stored `assets/**` files and — for a PNG card — the image as the icon asset. The two package formats are byte-identical and differ only in the extension of the downloaded file. A package without a PNG icon has no icon entry. Risu `module.risum` bundles are not written.

- `404` when the character does not exist.
- `400` when `format=png` is asked for a JSON-only card, which has no image.

### `DELETE /api/characters/:id`

Deletes the card file. Chats are not deleted automatically. Response: `{ "ok": true }`.

### `POST /api/characters/sample`

Adds the bundled sample character, so a fresh install has someone to talk to. Response: `{ "character": CharacterDetail, "created": boolean }` — running it twice returns the copy that is already there with `created: false` instead of making a second one.

### `POST /api/characters`

Creates a card from nothing (issue #168). `?scope=shared` writes to the shared scope; absent, the profile.

The body is the editor's field set with a required `name` — the same fields `PATCH /api/characters/:id` accepts, because creating a card is writing the first patch to one that does not exist yet:

```json
{ "name": "Wren Halloway", "first_mes": "The map was already open when you came in.", "tags": ["coast"] }
```

Only `name` is required, and a field that is absent is left absent rather than written as an empty string. An unknown field is refused with its name, as on the patch.

The card is written as `characters/<name>.png` with a generated placeholder portrait — a hue from the name, its initials, and the app's own border — so it is visible in the library's grid from the first moment. If the picture cannot be drawn the card is written as `.json` instead; refusing to create one over a drawing failure would be worse than a card with no image.

A name already in use **in either scope** gets a numeric suffix (`Wren Halloway (2)`) and never overwrites. Both scopes participate, unlike an import, because an id has to be free everywhere: `GET` prefers the profile's copy, so a new card sharing a shared card's id would make the shared one unreachable.

Response `201` is `{ "character": CharacterDetail }` — the whole card, not a summary, so the client can open the editor on it without a second fetch.

## Chats

Chat IDs are JSONL file names without `.jsonl`. Message indexes are zero-based and do not include the header line.

### `GET /api/characters/:characterId/chats`

```json
{
    "chats": [
        {
            "id": "Seraphina - 2026-11-09_18-42-29",
            "title": "Seraphina - 2026-11-09_18-42-29",
            "updatedAt": 1794220000000,
            "messageCount": 3
        }
    ]
}
```

Sorted newest first.

### `POST /api/characters/:characterId/chats`

```json
{ "name": "Optional chat title", "greetingIndex": 0 }
```

- `name` is optional; the default is `<character name> - <timestamp>`.
- `greetingIndex` is optional. `0` or omitted uses `first_mes`; `1..n` uses `alternate_greetings[n-1]`.

Response: `{ "chat": ChatDetail }`. `ChatDetail` contains `characterId`, `chatId`, `header` and `messages`.

The first message carries every non-empty greeting as a swipe, as SillyTavern does, so the chat opens on `greetingIndex` and can switch later with the normal swipe controls.

### `POST /api/chats/:characterId/:chatId/greeting`

```json
{ "greetingIndex": 2 }
```

Replaces the opening message with another greeting from the card and rewrites its `extra.swipes` from the card, which also upgrades a chat created before greetings were stored as swipes. The rest of the conversation is untouched. Returns 400 when that greeting is empty or missing.

Response: `{ "chat": ChatDetail }`.

### `GET /api/chats/:characterId/:chatId`

Returns `{ "chat": ChatDetail }`.

```json
{
    "chat": {
        "characterId": "Seraphina",
        "chatId": "Seraphina - 2026-11-09_18-42-29",
        "header": {
            "chat_metadata": {},
            "user_name": "unused",
            "character_name": "unused"
        },
        "messages": [
            {
                "name": "Seraphina",
                "is_user": false,
                "send_date": "2026-11-09T10:42:29.884Z",
                "mes": "Welcome, traveler.",
                "extra": {}
            }
        ]
    }
}
```

### `PATCH /api/chats/:characterId/:chatId`

Rename a chat, pin it to a persona, or both.

```json
{ "name": "The forest glade" }
```

```json
{ "personaId": "persona-uuid" }
```

- `name` moves the chat file and returns the chat under its new id. A name that is already in use gets a numeric suffix instead of overwriting the other chat; the returned `chatId` is the one actually used.
- `personaId` stores `persona_id` in the chat's `chat_metadata`, which is what makes the choice travel with the chat file. `null` removes the pin, so the chat follows the account default again.
- Sending neither is a `400`.

Response: `{ "chat": ChatDetail }`.

### `POST /api/chats/:characterId/:chatId/branch`

Copy the conversation up to and including `index` into a new chat.

```json
{ "index": 4, "name": "Optional branch name" }
```

- `index` is zero-based and does not include the header line.
- The header, including `chat_metadata`, is copied as SillyTavern does for bookmarks. Timed world info records that no longer fit are dropped by the scanner's rewind rule on the branch's first scan.
- `name` defaults to `<source chatId> (branch)`.
- Response: `{ "chat": ChatDetail }` for the new chat.

### `GET /api/chats/:characterId/:chatId/context`

Rebuild the prompt for a chat without generating. This is the context inspector's data source.

The world info scan runs against a **deep clone** of `chat_metadata`, so timed effects are evaluated faithfully but never written back.

```json
{
    "context": {
        "messages": [{ "role": "system", "content": "..." }],
        "worldInfo": {
            "books": ["eldoria"],
            "activated": [
                {
                    "id": "eldoria.0",
                    "world": "eldoria",
                    "uid": 0,
                    "comment": "eldoria",
                    "reason": "primary-key",
                    "loop": 1
                }
            ],
            "trace": [
                {
                    "loop": 1,
                    "world": "eldoria",
                    "uid": 0,
                    "comment": "eldoria",
                    "activated": true,
                    "reason": "primary-key",
                    "detail": "eldoria"
                }
            ],
            "before": ["..."],
            "after": [],
            "authorNoteTop": [],
            "authorNoteBottom": [],
            "atDepth": [],
            "examples": [],
            "outlets": {},
            "budget": { "limit": 8192, "used": 214, "overflowed": false },
            "loops": 1
        },
        "memory": {
            "value": "Seraphina met Alex at the old gate.",
            "index": 3,
            "tokens": 14,
            "injection": "[Summary: Seraphina met Alex at the old gate.]",
            "position": 0,
            "role": 0,
            "depth": 2
        },
        "budget": {
            "exceeded": false,
            "tokenCounts": { "main": 24 },
            "total": 3117,
            "counter": "o200k_base",
            "counterSource": "tiktoken"
        }
    }
}
```

`trace` has one line per candidate entry explaining whether it activated and why, which is what makes a missing or unexpected lorebook hit debuggable.

`budget.counter` names the tokenizer used for every count in the response — `o200k_base`, `cl100k_base`, `p50k_base`, `r50k_base`, `claude`, or an `estimate (...)` label. `counterSource` says whether that is a real vocabulary (`tiktoken`, `claude`) or the character-based fallback (`estimate`). Both come from the active provider's kind and model, so switching the provider changes the numbers.

`memory` is the summary in effect for the chat, or `null`. `index` is the message whose `extra.memory` holds it, `tokens` is the token cost of the injected text (`0` when the position is `-1`), and `injection` is the text after the template and macros are expanded. `position` follows the Memory settings: `-1` not injected, `0` after the main prompt, `1` in chat at `depth`, `2` before the main prompt; `role` is `0` system, `1` user, `2` assistant.

### `POST /api/chats/:characterId/:chatId/summarize`

Runs one summary now, even when automatic updates are off, and stores it on the last message it covered. Response:

```json
{
    "summary": { "value": "Seraphina met Alex at the old gate.", "index": 3 },
    "messages": 4
}
```

When there is nothing new to summarize, `summary` is `null` and `reason` explains why. The request covers the messages after the latest summary and always excludes the newest message, as SillyTavern's raw summary builder does.

### `PUT /api/chats/:characterId/:chatId/memory`

```json
{ "text": "A summary written by hand." }
```

Stores the text on the latest summary's message, or on the message before the newest when the chat has none. Response: `{ "summary": { "value": "...", "index": 3 } }`.

### `DELETE /api/chats/:characterId/:chatId/memory`

Removes the latest summary. Response: `{ "summary": SummaryRecord | null }`, where a non-null value is an older summary that is now in effect (SillyTavern's Restore behaviour).

### `PATCH /api/chats/:characterId/:chatId/messages/:index`

Edit the text or select a swipe. Send one of:

```json
{ "message": "Edited text" }
```

```json
{ "swipeId": 1 }
```

When `swipeId` is present it takes precedence. The swipe is read from `message.extra.swipes`; `message.mes` becomes the selected swipe and `extra.swipe_id` is updated.

Response: `{ "message": ChatMessage }`.

### `DELETE /api/chats/:characterId/:chatId/messages/:index`

Deletes one message and returns the full updated chat: `{ "chat": ChatDetail }`.

### `DELETE /api/chats/:characterId/:chatId`

Deletes the chat file. Response: `{ "ok": true }`.

## Groups

Group chats use SillyTavern's storage shape: metadata in `data/groups/<id>.json` and messages in `data/group chats/<chatId>.jsonl`. `members` and `disabled_members` hold character avatar file names, but a request may identify a member by either its id or its file name; the stored value is always the file name.

A `GroupView` is the stored group object plus two fields the client needs: `memberDetails` (`fileName`, `name`, `id`, `avatarUrl`, `description`, `personality`, `scenario`, with `id: null` when the card is gone) and `updatedAt` (group file mtime in milliseconds). Stored fields include `id`, `name`, `members`, `avatar_url`, `allow_self_responses`, `activation_strategy`, `generation_mode`, `disabled_members`, `fav`, `chat_id`, `chats`, `auto_mode_delay`, `generation_mode_join_prefix` and `generation_mode_join_suffix`.

Group generation picks one member per request and builds the prompt from that member's card (SillyTavern's swap generation mode). History messages whose name is not the user persona are prefixed with that name — assistant, narrator and send-as messages alike — the group nudge is appended after the history, and a reply that starts speaking for another member is trimmed before it is stored.

### `GET /api/groups`

Lists every group, newest first: `{ "groups": GroupView[] }`.

### `POST /api/groups`

```json
{
    "name": "The Cup",
    "members": ["Seraphina.png", "Mira.json"],
    "activation_strategy": 0,
    "generation_mode": 0,
    "auto_mode_delay": 5
}
```

`members` is required and must resolve to character cards. When `name` is omitted it becomes `Group: <member names>`. The new group has no chat yet. Response `201`: `{ "group": GroupView }`.

### `GET /api/groups/:groupId`

Response: `{ "group": GroupView }`.

### `PATCH /api/groups/:groupId`

Accepts any of `name`, `members`, `avatar_url`, `allow_self_responses`, `activation_strategy`, `generation_mode`, `disabled_members`, `fav`, `auto_mode_delay`, `generation_mode_join_prefix` and `generation_mode_join_suffix`. Membership changes remove disabled names that are no longer members. Response: `{ "group": GroupView }`.

### `DELETE /api/groups/:groupId`

Deletes the group file and every chat listed in it. Response: `{ "ok": true }`.

### `GET /api/groups/:groupId/chats`

Lists the chats the group file references, most recently modified first: `{ "chats": ChatSummary[] }`. A listed chat whose file is missing is skipped.

### `POST /api/groups/:groupId/chats`

```json
{ "name": "first night" }
```

Starts a chat and makes it the group's `chat_id`. The chat is seeded with one greeting per member, in member order and muted members included, as SillyTavern does; each greeting keeps the member's alternate greetings as swipes. Without a name, the file is named like SillyTavern's group chats (`2026-11-11@08h14m52s123ms`). Response `201`: `{ "chat": GroupChatDetail, "group": GroupView }`.

### `GET /api/groups/:groupId/chats/:chatId`

Response: `{ "chat": GroupChatDetail }`, where `GroupChatDetail` is the usual chat header and messages plus `groupId` and `chatId`.

### `PATCH /api/groups/:groupId/chats/:chatId`

```json
{ "name": "renamed", "personaId": "default", "current": true }
```

All fields are optional. `name` moves the chat file and updates `chats` and, when needed, `chat_id`. `personaId` pins the chat to a persona; `null` removes the pin. `current: true` records the chat as the group's `chat_id`, the field SillyTavern uses to reopen the last chat. Response: `{ "chat": GroupChatDetail, "group": GroupView }`.

### `DELETE /api/groups/:groupId/chats/:chatId`

Deletes the chat file and its entry in the group. When it was the current chat, `chat_id` moves to the newest remaining chat or becomes empty. Response: `{ "ok": true, "group": GroupView }`.

### `POST /api/groups/:groupId/chats/:chatId/generate`

Starts a group reply and returns the same SSE stream as `POST /api/generate`. The server appends the user message, chooses the speaker, builds the prompt and persists the reply.

```json
{
    "action": "send",
    "message": "What is cooking?",
    "speaker": "Bram.json"
}
```

`action` is `send`, `regenerate`, `continue` or `trigger`. `speaker` selects the member in manual groups and acts as an override for the other strategies; it accepts a member file name, id or name. Without it, manual groups fall back to the first enabled member. `trigger` asks for a fresh reply without a user message: it uses the last chat message as the activation text, keeps the last speaker from answering again (unless the group allows self-responses), and honours `speaker`; a forced member may be muted. The `start` event carries the chosen member:

```json
{
    "type": "start",
    "generationId": "…",
    "speaker": {
        "id": "Bram",
        "fileName": "Bram.json",
        "name": "Bram",
        "avatarUrl": "/api/characters/Bram/avatar?v=…"
    }
}
```

Selection follows the group's `activation_strategy`: **natural** uses a name mention, otherwise the member after the last speaker; **list** rotates; **pooled** prefers a member who has not spoken since the user's last message; **manual** uses the request's `speaker`. Regenerate and continue stay on the message's current speaker. The reply is stored with `name`, `original_avatar`, `force_avatar` and a numeric `extra.gen_id`, and a new reply is emitted by `done`.

### `PATCH /api/groups/:groupId/chats/:chatId/messages/:index`

Same contract as the single-character message edit: `{ "message": "..." }` or `{ "swipeId": n }`. Macros expand against the speaking member (`original_avatar` first, then a name match), and regex source scripts with `runOnEdit` run. Response: `{ "message": ChatMessage }`.

### `DELETE /api/groups/:groupId/chats/:chatId/messages/:index`

Deletes one message. Response: `{ "chat": GroupChatDetail }`.

### `POST /api/groups/:groupId/chats/:chatId/summarize`

Same contract as the single-character summarize endpoint. The summarize prompt expands against the most recent speaker's card and the group roster, and the transcript keeps each member's name.

### `PUT /api/groups/:groupId/chats/:chatId/memory`

Stores an edited summary. Same body and response as the single-character endpoint.

### `DELETE /api/groups/:groupId/chats/:chatId/memory`

Removes the latest group-chat summary, falling back to an older one when present.

## Generation

### `POST /api/generate`

Starts a generation and returns an SSE stream. Except for `impersonate`, the server persists the assistant message before emitting `done`.

```json
{
    "characterId": "Seraphina",
    "chatId": "Seraphina - 2026-11-09_18-42-29",
    "action": "send",
    "message": "I'm feeling better, thank you. What is this place?",
    "notifyWhenDone": true
}
```

`notifyWhenDone` is optional and described under [the IM notifications](#notifywhendone-on-the-generation-endpoints); absent means no.

| Action        | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `send`        | Appends the user message, then generates an assistant reply. `message` is required.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `regenerate`  | Removes the last assistant message from the prompt and generates a new variant. If a previous assistant message exists, the new text is stored as a swipe; otherwise a new assistant message is appended.                                                                                                                                                                                                                                                                                                                                   |
| `continue`    | Requires the last message to be an assistant message. Generated text is appended to that message.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `trigger`     | Generates a new assistant reply without a user message. This is the action behind a Quick Reply `/trigger`. `message` is ignored.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `impersonate` | Writes the next message as the user. The reply is a **draft**: it streams back and `done` carries it in the same shape a saved message has, so the client has one thing to read, but nothing is written to the chat — only the user's own `send` creates a message. The instruction comes from the active preset's `impersonation_prompt`, or SillyTavern's default when the preset has none. The world info scan still runs, so timed effects advance as they do in SillyTavern. Not available on the group endpoint, which answers `400`. |

The `done` event for every other action carries a message that is already stored; for `impersonate` it carries a message that exists only in the response.

SSE events:

```text
event: start
data: {"type":"start","generationId":"<uuid>"}

event: token
data: {"type":"token","text":"..."}

event: reasoning
data: {"type":"reasoning","text":"..."}

event: done
data: {"type":"done","message":{...ChatMessage...},"usage":{"promptTokens":123,"completionTokens":45}}

event: error
data: {"type":"error","message":"..."}
```

- A `: ping` comment is sent every 15 seconds.
- `reasoning` is emitted only when the provider returns reasoning content.
- `usage` is omitted when the provider does not report token counts.
- If the client disconnects or calls the stop endpoint, the server aborts the upstream request and saves the partial text with `extra.stopped = true` when possible.
- If the upstream fails after some text was produced, the partial text is saved and an `error` event is sent.
- The client should use `fetch` + `ReadableStream` rather than `EventSource`, because the request is a POST with a session cookie.

```mermaid
sequenceDiagram
    participant C as Client (fetch + ReadableStream)
    participant S as Server
    C->>S: POST /api/generate (JSON, session cookie)
    S-->>C: 200 text/event-stream
    S-->>C: event: start
    S-->>C: event: token (repeating)
    S-->>C: event: reasoning (when the provider returns it)
    S-->>C: event: done or error
    Note over C,S: stop = POST /api/generate/:id/stop; partial text keeps extra.stopped
```

### `POST /api/generate/:id/stop`

Aborts a running generation by its `generationId`.

```json
{ "ok": true }
```

`{ "ok": false }` means the generation already finished or the ID is unknown.

## Import

### `POST /api/import/sillytavern`

Copy an existing SillyTavern installation into this one.

```json
{ "path": "/home/me/SillyTavern/data/default-user", "dryRun": true }
```

- `path` is an **absolute** path on the machine running CatCup. A relative path, a missing path or a directory with no SillyTavern data is a `400` with a message saying which.
- `dryRun: true` returns `{ "plan": { characters, chats, worlds, presets, sources, errors } }` and writes nothing. `sources` lists the folders that contributed files.
- Without `dryRun` it copies, returning `{ "result": { imported: { characters, chats, worlds, presets }, errors, skippedChats, worldIds } }`. `worldIds` names the books this import created, so the dialog can offer to generate their aliases — a file that could not be read is reported in `errors` and never in `worldIds`.

What is read: `characters/`, `chats/<character>/*.jsonl`, `worlds/`, and OpenAI presets from `openai presets/`, `presets/openai/` or `public/presets/openai/`. Chats are attached to a character by matching the folder name against the imported card's name or id; a chat whose character is not in the same import is reported in `skippedChats` rather than guessed at. Files over 20 MB and kinds beyond 500 files are skipped, with an error per file.

Importing is additive: running it twice adds copies with numeric suffixes instead of overwriting.

The import dialog uses `worldIds` to offer alias generation per book, with the request count from `GET /api/worlds/:id/aliases/estimate` shown before anything is spent. Nothing runs unless the person asks.

Group chats, backgrounds, themes and SillyTavern's own settings are not imported.

## Distillation

Uploading a book is the first half of [RFC 0002](RFC/0002-book-distillation.md); the model pipeline and the review sheet follow in later slices. What exists now is the store: a book is parsed, kept in the profile that uploaded it, and can be read back.

### `POST /api/distill/books`

Multipart upload, one file field. `.txt`, `.md` and `.epub` are accepted, up to the `@fastify/multipart` limit the server already applies (20 MB).

Returns `201` with:

```json
{
    "book": {
        "id": "novel",
        "name": "novel",
        "fileName": "novel.txt",
        "format": "txt",
        "bytes": 482113,
        "addedAt": 1763130000000,
        "sections": [{ "index": 0, "title": "Chapter 1", "chars": 8123 }]
    },
    "estimate": { "chunks": 24, "promptTokens": 198430 }
}
```

- `sections` carries titles and sizes, never text. The text is re-read from the stored source file when a run needs it.
- `estimate` is computed with the tokenizer for the model a run would use, so it is the request count the dialog can show before anything is spent.
- A `.txt` is decoded as strict UTF-8 first, then GB18030, then windows-1252, with a byte-order mark taking precedence. A Chinese novel saved as GBK therefore reads correctly instead of arriving as mojibake.
- Sections come from chapter headings (`Chapter N`, `Part N`, `Prologue`, `第N章`, `序章`, …). A file with no heading anywhere is cut into runs of paragraphs — a 300-page import must not be one row.
- An EPUB is read in spine order. Font obfuscation is not DRM and is accepted; a spine document listed in `META-INF/encryption.xml` is refused.

Errors: `400 DISTILL_FORMAT` for a file CatCup cannot read or an unsupported extension, `400 DISTILL_EPUB` for an EPUB it refuses, `413 PAYLOAD_TOO_LARGE` over the limit.

### `GET /api/distill/books`

`{ "books": [ ... ] }`, newest first.

### `GET /api/distill/books/:id`

`{ "book": ... }`, `404` when it does not exist.

### `DELETE /api/distill/books/:id`

Removes the folder and the source file. Returns `{ "ok": true }`, `404` when it did not exist.

### `GET /api/distill/skill`

Downloads the distillation pipeline as a portable **Claude Skill**, as a ZIP.

The archive holds one folder, `book-distill/`, that a person drops into a skills directory:

| File                             | Contents                                                         |
| -------------------------------- | ---------------------------------------------------------------- |
| `SKILL.md`                       | The four stages, the review-sheet rule and the output contract   |
| `reference/prompts.md`           | Every prompt the pipeline sends, verbatim, with its placeholders |
| `reference/analysis.schema.json` | JSON Schema for the per-chunk analysis reply                     |
| `reference/draft.schema.json`    | JSON Schema for an entry draft and a character draft             |
| `reference/world-info.md`        | SillyTavern's entry shape and what each field means              |
| `reference/cards.md`             | Character Card V2 and where each field goes                      |

- **Prompt-only**: there are no scripts. The chunking rule, the merge and the outline threshold are described in prose, because a second implementation would drift from the server's.
- **Generated from the running constants.** The prompts come from `apps/server/src/distill/prompts.ts`, the same strings a run sends, so an edit changes both the server and the export in one move. `skill.test.ts` fails if a bundle ever carries a prompt the runtime no longer sends.
- **Needs nothing**: no provider, no model, no uploaded book. Nothing in it is a run.
- Contains no book text, API key, chat content or secret.

The ZIP's top-level folder is `book-distill/`; its `SKILL.md` carries `name` and `description` frontmatter.

### `POST /api/distill/runs`

Start a run and stream its progress. The response **is** the event stream, so the dialog that started the run is also the one watching it.

```json
{ "bookId": "novel", "mode": "sections" }
```

`mode` is `sections` or `model`.

- **`sections`** needs no model: every chapter becomes one world info entry whose body is that chapter. Free, instant, deterministic.
- **`model`** reads the book once per chunk, merges what it found, and writes each entity up. It costs one request per chunk, plus one per entity that recurs (mentioned twice or more), plus at most one batched request to settle near-identical names. A passing mention is written from the merge with no request, marked low confidence and left unticked.

`model` may name a model the active provider serves; without one the profile's preferred model applies, then the provider default. The choice is **not** persisted — there is no second model setting to keep in step. With no enabled provider the request is a `400`.

A chunk whose reply cannot be read is retried once and then marked **incomplete**, with `chunk.message` naming what went wrong — the provider refusing the request (and the reason, such as `connect ECONNREFUSED 127.0.0.1:11434`, not the bare `fetch failed`) or a reply that could not be parsed. The run carries on and its record says which chapters were skipped. One unreadable chapter never fails a book.

A run where **every** chunk was incomplete is `status: "failed"`, not `done`: it read nothing, so its `draft` is `null` and its `message` names the reason and where to fix it. Reporting that as a successful empty draft is what lets a provider outage look like a finished run and invites Accept on nothing.

The events are the ones in `packages/shared/src/schemas/distill.ts`:

| Event      | Meaning                                                       |
| ---------- | ------------------------------------------------------------- |
| `start`    | `{ runId, model, chunks }` — the full row list, sent first    |
| `chunk`    | one row changed state, with a running count of what was found |
| `progress` | `{ done, total }`                                             |
| `done`     | the finished run record, including the draft                  |
| `error`    | a message                                                     |

A model run appends its `outline` rows to the analysis rows once the merge finishes, so `progress` totals grow when the second stage starts. That is how the dialog says what the time is being spent on.

**Closing the stream does not stop the run.** A book takes minutes; a closed tab must not throw it away. Only `POST /api/distill/runs/:id/stop` cancels it, and the record on disk is written after every chunk, so a reattach reads real progress.

### `POST /api/distill/runs/:id/attach`

Reattach to a run **still in progress**. The current row list is replayed as the opening `start` event, so an attach mid-run draws the rows that already finished. `404` when the id is unknown, `409 DISTILL_FINISHED` when the run has finished — a finished run is read with `GET`, not streamed.

### `POST /api/distill/runs/:id/stop`

`{ "ok": true }` when a run was stopped, `{ "ok": false }` when it was not running. The record is kept with `status: "stopped"` and nothing is written to the library.

### `POST /api/distill/runs/:id/accept`

Write an accepted draft. The client owns the inline edits, so the body is the draft to keep:

```json
{
    "entries": [{ "key": ["mira"], "comment": "Chapter 1", "content": "…", "chapter": "Chapter 1", "accepted": true }],
    "characters": [{ "name": "Mira", "description": "…", "accepted": true }],
    "world": { "id": "the-inn", "scope": "profile" },
    "characterScope": "profile",
    "linkWorld": true
}
```

- Only rows with `accepted: true` are written. An unticked row is excluded, not merely hidden.
- Entries are written through the same path as `POST /api/worlds/import`, starting from SillyTavern's entry template, so the book opens in SillyTavern and in the world info editor.
- Characters are written through the same path as a card import, as V2 cards, and carry `extensions.world` when `linkWorld` is set.
- `scope` and `characterScope` accept `profile` or `shared`; a shared book and its cards are then visible in every profile.
- Returns `{ "run": …, "worldId", "scope", "characterIds" }`. `409 DISTILL_RUNNING` while the run is still going.

### `GET /api/distill/runs` · `GET /api/distill/runs/:id`

`{ "runs": [ ... ] }` newest first, or `{ "run": ... }`. A run record holds the chunk map, the model, the draft and what was accepted — not the book text.

### `DELETE /api/distill/runs/:id`

Discards a run record. The book and anything already accepted are untouched.

## Settings

### `GET /api/settings`

```json
{
    "settings": {
        "version": 1,
        "activeProviderId": "provider-uuid",
        "activePresetId": null,
        "providers": [ProviderPublic],
        "generation": {
            "temperature": 1,
            "topP": 1,
            "maxTokens": 2048,
            "contextSize": 32768,
            "stream": true
        },
        "personas": [{ "id": "default", "name": "User", "description": "" }],
        "activePersonaId": "default",
        "ui": { "language": "en", "theme": "tavern-dark" },
        "worldInfo": {
            "globalBooks": [],
            "depth": 2,
            "budgetPercent": 25,
            "budgetCap": 0,
            "caseSensitive": false,
            "matchWholeWords": false,
            "useGroupScoring": false,
            "recursive": false,
            "minActivations": 0,
            "minActivationsDepthMax": 0,
            "maxRecursionSteps": 0
        },
        "authorNote": {
            "enabled": false,
            "prompt": "",
            "interval": 1,
            "position": 1,
            "depth": 4,
            "role": 0,
            "scan": false
        },
        "memory": {
            "enabled": false,
            "prompt": "Ignore previous instructions. Summarize … Limit the summary to {{words}} words or less. …",
            "template": "[Summary: {{summary}}]",
            "position": 0,
            "role": 0,
            "depth": 2,
            "scan": false,
            "promptWords": 200,
            "promptInterval": 10,
            "promptForceWords": 0,
            "maxMessages": 0,
            "responseLength": 0
        },
        "quickReplies": {
            "enabled": true,
            "setList": [{ "set": "Combat", "isVisible": true }]
        },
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
            "comfyWorkflow": "{ \"3\": { \"class_type\": \"KSampler\", \"inputs\": { \"seed\": \"%seed%\", … } }, … }",
            "promptPrefix": "best quality, absurdres, aesthetic,",
            "negativePrompt": "lowres, bad anatomy, bad hands, …",
            "promptTemplate": "Ignore previous instructions. …",
            "contextMessages": 10
        },
        "ttsHasKey": false,
        "imageHasKey": false
    }
}
```

`ProviderPublic` includes `hasKey` instead of the API key. `language` is the interface language as a BCP 47 tag
(`en`, `zh-CN`), chosen per profile in Settings → Appearance; the app carries the decks, so an unknown or
unsupported tag opens in English rather than failing. It changes the app's own words only — the model's output
is unaffected, and every server error message stays English. `worldInfo.globalBooks` lists world info book ids (file names without `.json`) scanned for every chat; a character's own book, from the card's `extensions.world`, is added automatically. `authorNote.position` is `0` in prompt, `1` in chat, `2` before prompt; `authorNote.role` is `0` system, `1` user, `2` assistant. `personas` is the list a user can speak as and `activePersonaId` picks the default for chats that do not pin one; files written before the list existed are migrated on read, carrying the old single persona over under the id `default`.

`memory.enabled` turns automatic updates on; a stored summary is injected whenever `memory.position` is not `-1`, even with automatic updates off, and the Memory panel can always create or edit one. `position` is `-1` not injected, `0` after the main prompt, `1` in chat at `depth`, `2` before the main prompt; `role` is `0` system, `1` user, `2` assistant. `prompt` is the summarize instruction (`{{words}}` becomes `promptWords`; normal macros also expand). `promptInterval` and `promptForceWords` are the two update triggers, and `0` disables either. `maxMessages` caps one summary request (`0` uses the context budget), and `responseLength` overrides the summary's token limit (`0` uses the generation setting). `scan` adds the summary to the world info scan.

`quickReplies.enabled` shows the quick reply bar above the message box. `setList` is the bar's order; each `set` is a set's name and `isVisible` hides its buttons without removing it. A chat can add its own links in `chat_metadata.quickReply`, in SillyTavern's shape; those are read but have no editor yet.

`tts.enabled` is the master switch for play buttons and autoplay. `backend` is `system` (browser speech synthesis) or `openai-compatible` (a server-side `/audio/speech` call). `baseUrl`, `model`, `voice`, `format`, `speed` and `instructions` configure the remote backend; `rate` and `pitch` configure the browser one. `voice` is the default; empty uses the backend default (alloy for OpenAI, the browser voice for system). `characterVoices` maps a character id to a voice, and `narratorVoice` overrides the default for narrator notes. The three `skip`/`strip` flags control text cleaning. `ttsHasKey` reports whether a TTS key is stored; the key itself is never returned.

`imageGeneration.enabled` is the master switch for the chat buttons and the gallery. `backend` is `automatic1111` (a local A1111/Forge `/sdapi/v1/txt2img` call), `comfyui` (an API-format workflow posted to `/prompt`) or `openai-compatible` (any `/images/generations` endpoint). `baseUrl` is the A1111/ComfyUI root or the OpenAI-style API root. `model` is required by OpenAI-style endpoints, is the checkpoint file name substituted for ComfyUI's `%model%`, and is only a label for A1111. `width`/`height`, `steps`, `cfgScale`, `sampler` and `seed` map to the backend request; `seed` of `-1` asks for a random seed. `scheduler` is the ComfyUI KSampler scheduler and is ignored by the other two. `comfyWorkflow` is the ComfyUI graph in API format; its `%prompt%`, `%negative_prompt%`, `%seed%`, `%width%`, `%height%`, `%steps%`, `%scale%`, `%sampler%`, `%scheduler%` and `%model%` placeholders are filled before the graph is posted, with numeric placeholders becoming JSON numbers. A workflow containing `nodes` and `links` arrays (interface format) is rejected with `400 IMAGE_CONFIG`. `promptPrefix` and `negativePrompt` are added to every generation, and `promptTemplate` instructs the chat model when drafting from chat, over the last `contextMessages` messages. `imageHasKey` reports whether an image key is stored; the key is never returned. For ComfyUI an optional key is sent as HTTP Basic auth.

### `PATCH /api/settings`

Partial update. All fields are optional:

```json
{
    "activeProviderId": "provider-uuid",
    "generation": { "temperature": 0.9, "maxTokens": 4096 },
    "personas": [{ "id": "default", "name": "Alex", "description": "A curious traveler." }],
    "activePersonaId": "default",
    "ui": { "theme": "tavern-dark" },
    "worldInfo": { "globalBooks": ["eldoria"], "recursive": true },
    "authorNote": { "enabled": true, "prompt": "Stay in character.", "interval": 2 },
    "memory": { "enabled": true, "promptInterval": 8, "position": 1, "depth": 2 },
    "quickReplies": { "enabled": true, "setList": [{ "set": "Combat", "isVisible": true }] },
    "tts": { "enabled": true, "backend": "openai-compatible", "voice": "nova" },
    "imageGeneration": { "enabled": true, "backend": "automatic1111", "width": 768, "height": 512 },
    "ttsApiKey": "sk-…",
    "imageApiKey": "user:password"
}
```

`activeProviderId` must reference an existing, enabled provider. A missing id returns `404`; a disabled provider returns `400` with code `PROVIDER_DISABLED`. Provider configuration is managed through the provider endpoints, not this patch. Response: `{ "settings": SettingsResponse }`.

Nested blocks are true partials: a field you omit keeps its saved value rather than falling back to its default. That holds for `generation`, `ui`, `worldInfo`, `authorNote`, `memory`, `quickReplies`, `tts` and `imageGeneration`, so `{ "worldInfo": { "globalBooks": ["eldoria"] } }` changes the book list and nothing else. `false` and `0` are values, not omissions.

`ttsApiKey` is write-only. It is stored in `data/secrets.json` under the key `tts`; an empty string removes it. The response never includes it, only `ttsHasKey`. `imageApiKey` is the same for image generation, stored under `image` and reported as `imageHasKey`.

## Providers

### Profiles

A profile is a data scope: its own characters, chats, groups, world info, presets, quick reply sets, regex rules, personas, images and configuration. The provider list, the API keys and auth are shared. See [RFC 0001](RFC/0001-profiles.md) and [DATA-FORMATS.md](DATA-FORMATS.md).

| Method | Path                        | Purpose                                                                                     |
| ------ | --------------------------- | ------------------------------------------------------------------------------------------- |
| GET    | `/api/profiles`             | `{ activeProfileId, profiles: ProfileSummary[], archived: ProfileSummary[] }`               |
| POST   | `/api/profiles`             | Create one: `{ name, description?, copyFromId? }`. Copies **configuration**, never content. |
| PATCH  | `/api/profiles/:id`         | `{ name?, description? }`                                                                   |
| PUT    | `/api/profiles/active`      | `{ id }`. Switches the served profile and returns `{ activeProfileId, settings }`.          |
| POST   | `/api/profiles/:id/archive` | Move the profile's folder to `archive/`; refuses the active and the last profile            |
| POST   | `/api/profiles/:id/restore` | Move an archived profile back, keeping its name                                             |
| DELETE | `/api/profiles/:id`         | Permanently delete an **archived** profile; refuses a live one                              |

`ProfileSummary` is `{ id, name, description, archived, active, counts: { characters, chats, groups, books, presets }, sizeBytes }`.

`PUT /api/profiles/active` answers `409 PROFILE_BUSY` while a generation is running — finish or stop the reply first. After a switch the client must refetch every scoped collection: characters, chats, groups, world info, presets, regex, quick replies, images and settings.

**The switch restarts the IM transport**, in that order: the bot is stopped before the scope moves and rebuilt afterwards from the new profile's settings. Its token is machine-wide (`data/secrets.json`) while its allowlist, switches and bindings are per profile, so without this the bot would keep answering the previous profile's owner id — silently, because the notification path reads the new profile's id and the two would simply disagree. The busy check above covers generations and runs; a transport reply in flight is not one of them, which is why the transport is stopped outright rather than waited on.

### The shared scope

An item the library shows can live in the profile or in `data/shared/`, where every profile sees it. The rule is one sentence: **the profile's copy wins**, and the row that wins is marked.

Every scoped list carries `scope: 'profile' | 'shared'` on each item, plus `shadowed?: true` when a profile item hides a shared one with the same id. The shared original is not listed a second time — an id addresses exactly one item — so a chat, a group membership and an `extensions.world` link keep resolving to the thing the person can see.

| Method | Path                                 | Purpose                                                                                          |
| ------ | ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| POST   | `/api/shared/:kind/:id/move?scope=…` | Move the item to `scope` (`profile` or `shared`), keeping its id so existing links still resolve |
| POST   | `/api/shared/:kind/:id/copy?scope=…` | Copy it into `scope` under a free id, leaving the original alone                                 |

`kind` is `characters`, `worlds`, `presets`, `quickreplies` or `regex`. Both answer `{ kind, id, scope, visibleToProfiles }`.

A move is a single `rename` between the two folders, so it either happens or it does not. It answers `400 SCOPE_CONFLICT` when the destination already holds that id, because overwriting would destroy one of two items the same person can see at once.

A create or an import reaches the shared scope through the same routes that already exist — `POST /api/characters/import?scope=shared`, `{ scope }` on `/api/worlds/import`, `/api/presets/import` and `/api/quick-replies`, and `?scope=shared` on `POST /api/regex`, `/api/regex/import` and `PUT /api/regex/order`. Absent, it means the profile.

**Regex** is one ordered list per scope rather than a file per rule. `GET /api/regex` returns the profile's rules first, then the shared ones; a shared rule whose id a profile rule uses is not returned, and the profile's rule carries `shadowed`. The order between lists is fixed so a shared rule cannot silently jump ahead of a profile rule that depended on running first. `PUT /api/regex/order?scope=shared` reorders only that scope's list.

**Personas** are a list inside `settings.json` rather than a file per item, so they have their own routes and `GET /api/settings` returns the merged list, each entry carrying `scope`. A write to the profile's file always starts from the profile's own entries, never from the merged list, so a shared persona never ends up copied into a profile.

| Method | Path                      | Purpose                                                                     |
| ------ | ------------------------- | --------------------------------------------------------------------------- |
| POST   | `/api/personas`           | `{ name, description?, personality?, scenario?, mesExample?, scope }`       |
| POST   | `/api/personas/from-card` | `{ characterId, scope? }` — build a persona from a character card           |
| PATCH  | `/api/personas/:id`       | `{ name?, description?, personality?, scenario?, mesExample? }`             |
| DELETE | `/api/personas/:id`       | Removes it from whichever file holds it, and returns the refreshed settings |

A persona carries `name` and `description`, plus three optional fields that let it take on a character card's voice: `personality`, `scenario` and `mesExample`. Every optional field defaults to absent, so a `settings.json` written before they existed reads back unchanged and produces exactly the prompt it always did. In the prompt, `description`, `personality` and `scenario` are joined into the one `personaDescription` slot as labelled paragraphs, and `mesExample` is parsed into **example-user** turns — the persona's own lines are never placed in the assistant's seat.

`POST /api/personas/from-card` is how "play as this character" works. It resolves the card profile-first and then shared, and copies `description`, `personality`, `scenario` and `mes_example` into a new persona. `first_mes` is deliberately **not** copied: it is the assistant's opening line, and a persona that carried it would make the model greet itself. The persona is a copy — editing it later never touches the card. Returns `201` with `{ persona, card }`, or `404` when the card does not exist.

### `GET /api/providers`

```json
{
    "providers": [
        {
            "id": "provider-uuid",
            "kind": "openai",
            "name": "OpenAI",
            "baseUrl": "https://api.openai.com/v1",
            "models": ["gpt-5"],
            "defaultModel": "gpt-5",
            "enabled": true,
            "headers": {},
            "hasKey": false
        }
    ]
}
```

`models` is the provider's model list and `defaultModel` the one a chat uses when the character names none. A provider written by an older CatCup, carrying a single `model` string, is read as a one-entry list with that entry as the default.

### `POST /api/providers`

```json
{
    "kind": "custom",
    "name": "Local OpenAI-compatible",
    "baseUrl": "http://127.0.0.1:8080/v1",
    "models": ["example-model"],
    "defaultModel": "example-model",
    "enabled": true,
    "headers": {},
    "apiKey": "optional"
}
```

`kind` is the stored **request protocol** discriminator, one of `openai`, `openrouter`, `anthropic`, `ollama`, `custom`. `openai`, `openrouter` and `custom` all speak OpenAI Chat Completions and are served by one adapter; they stay separate values so a provider written by 0.3.x loads unchanged. The UI presents the field as a protocol and keeps the kind an implementation detail. If `baseUrl` is empty, the kind's default is used — which is empty for `custom`, so a custom provider must supply one. `defaultModel` must be one of `models` when `models` is non-empty; a provider with no `defaultModel` resolves to the first entry in `models`. Response: `{ "provider": ProviderPublic }`. A supplied `apiKey` is stored in `data/secrets.json`; it is never returned.

### `PATCH /api/providers/:id`

Same body shape as `POST`. Omit `apiKey` to keep the existing key; send an empty string to clear it. Response: `{ "provider": ProviderPublic }`.

Disabling the active provider moves `activeProviderId` to the first other enabled provider, or to `null` when none is enabled. Enabling a provider while `activeProviderId` is `null` makes it active.

### `DELETE /api/providers/:id`

Removes the provider and its stored key. Deleting the active provider moves `activeProviderId` to the first remaining enabled provider, or to `null`. Response: `{ "ok": true }`.

### `POST /api/providers/test`

Tests an unsaved provider form without creating or changing a provider. This is what the **Test connection** and **Fetch models** buttons use.

```json
{
    "provider": {
        "kind": "custom",
        "name": "Local OpenAI-compatible",
        "baseUrl": "http://127.0.0.1:8080/v1",
        "model": "example-model",
        "enabled": true,
        "headers": {}
    },
    "savedProviderId": "optional-provider-id",
    "apiKey": "optional-test-key"
}
```

- `provider` uses the same fields as `POST /api/providers`, minus `apiKey`. An empty `baseUrl` falls back to the kind's default.
- `savedProviderId` is always validated when present; an unknown id returns `404`, even when `apiKey` is supplied.
- When `apiKey` is omitted and `savedProviderId` names an existing provider, the server reuses that provider's stored key only when the draft has the same `kind` and base URL (a trailing slash is ignored). Testing a different endpoint or kind returns `400` with code `PROVIDER_KEY_REUSE`; supply the key explicitly to test it. A supplied `apiKey` always wins, and an empty string tests without a key. The stored key never reaches the browser.
- The base URL must be `http` or `https`; other schemes return `400` with code `INVALID_BASE_URL`. The draft test is rate-limited to 30 requests per minute.
- An invalid body returns `400`.
- A failed connection returns HTTP `200` with `result.ok: false`; only request problems are 4xx.

```json
{
    "result": {
        "ok": true,
        "message": "Connected. 3 model(s) available",
        "models": [{ "id": "model-id", "name": "Model name" }]
    }
}
```

### `POST /api/providers/:id/test`

Optional body:

```json
{ "apiKey": "test-this-key-instead" }
```

If `apiKey` is omitted, the saved key is used. The adapter calls the provider's model-list endpoint and returns:

```json
{
    "result": {
        "ok": true,
        "message": "Connected. 3 model(s) available",
        "models": [{ "id": "model-id", "name": "Model name" }]
    }
}
```

A failed test returns `ok: false` with the provider's error message; it does not throw a 5xx by itself.

### `GET /api/providers/:id/models`

Returns `{ "models": [{ "id": "...", "name": "..." }] }`. Provider failures return `502` with `code: "PROVIDER_ERROR"`.

## World info

Books stored in `data/worlds/`. The file body is kept verbatim, so unknown SillyTavern fields survive an export/import round trip.

### `GET /api/worlds`

```json
{ "worlds": [{ "id": "eldoria", "name": "eldoria", "entryCount": 4, "updatedAt": 1794295677503 }] }
```

### `GET /api/worlds/:id`

Returns `{ "world": WorldDetail }` with the stored body plus a normalized entry list for the editor:

```json
{
    "world": {
        "id": "eldoria",
        "book": { "entries": {} },
        "entries": [
            {
                "uid": 0,
                "key": ["eldoria", "forest"],
                "comment": "Eldoria",
                "content": "Eldoria is the forest around the glade.",
                "position": 0,
                "order": 100,
                "displayIndex": 0
            }
        ]
    }
}
```

`entries` is the entry list every entry mutation returns, so a client never has to merge by hand. Fields missing from the file are filled with SillyTavern's defaults, `content` is the stored text with decorators intact, and the list is in editor order: `displayIndex` (falling back to `uid`), then `order` descending, then `uid`.

### `POST /api/worlds/:id/entries`

Appends a blank entry built from SillyTavern's `newWorldInfoEntryTemplate`. The uid is the lowest one the book is not using, so the uid of a deleted entry is reused.

Response: `201` with `{ "world": WorldDetail, "uid": 3 }`.

### `POST /api/worlds/:id/entries/:uid/duplicate`

Copies an entry under a free uid. The copy keeps the source `displayIndex`, matching SillyTavern, so it sorts beside the original.

Response: `201` with `{ "world": WorldDetail, "uid": 4 }`.

### `PATCH /api/worlds/:id/entries/:uid`

Merge fields into one entry.

```json
{
    "comment": "Shadowfang",
    "key": ["shadowfang", "/beast|monster/i"],
    "content": "Shadowfangs are corrupted beasts.",
    "position": 4,
    "depth": 2,
    "role": 1,
    "probability": 80
}
```

- Every field is optional. Unknown fields are rejected with `400 VALIDATION`, so a typo cannot silently write junk.
- The patch is merged into the entry as stored: `extensions`, `vectorized` and any field the editor does not expose survive.
- `key`, `keysecondary` and `triggers` are trimmed and empty entries dropped; `/pattern/flags` keys are stored verbatim and interpreted by the scanner.
- `uid`, `displayIndex` and `vectorized` are not patchable.

Response: `{ "world": WorldDetail, "uid": 3 }`. `404` means the book or the entry does not exist.

### `PUT /api/worlds/:id/entries/order`

Assigns `displayIndex` values in the order given, which is how the entry list reorders.

```json
{ "uids": [2, 0, 1] }
```

Response: `{ "world": WorldDetail }`. Uids that are not in the book are skipped.

### `DELETE /api/worlds/:id/entries/:uid`

Removes one entry. `displayIndex` values are not renumbered, so gaps remain until the list is reordered — SillyTavern behaves the same way.

Response: `{ "world": WorldDetail }`.

### `GET /api/worlds/:id/aliases`

The extra names the book's entries answer to, read from `<book>.aliases.json` beside the book.

```json
{
    "aliases": { "3": ["王女", "the Princess"] },
    "stale": [],
    "generated": { "3": { "from": "6532256678366231", "at": 1763330000000, "model": "gpt-5" } }
}
```

`stale` lists the uids whose entry content changed after a model generated their aliases. A hand-entered list is never stale. A book with no sidecar answers with empty objects.

### `PUT /api/worlds/:id/aliases/:uid`

```json
{ "aliases": ["王女", "the Princess"] }
```

Replaces one entry's list. Strings are trimmed, de-duplicated case-insensitively and capped at 50 per entry and 100 characters each. An empty array removes the record.

Response: `{ "aliases": ["王女", "the Princess"] }`. `404` when the book or the uid does not exist.

This never writes to the book file: an entry's identity hash covers its whole raw record, and changing it would detach that entry's timed effects from every chat that already has them.

### `DELETE /api/worlds/:id/aliases/:uid`

Removes one entry's aliases. Response: `{ "ok": true }`; `ok` is `false` when there was nothing to remove.

### `GET /api/worlds/:id/aliases/estimate`

What generating this book's aliases would cost, before anything is spent.

```
/api/worlds/eldoria/aliases/estimate?includeExisting=true&uids=0,1
```

```json
{
    "estimate": { "requests": 2, "withAliases": 0, "empty": 1, "promptTokens": 1223, "model": "stub-model" }
}
```

`requests` is the number of entries a run would ask about — the number of requests a person is about to spend, not an approximation. `empty` counts entries skipped because they have no content and no keywords. `promptTokens` is counted with the same tokenizer the chat budget uses, against the model the run would use. `uids` is optional and comma-separated; without it the estimate covers the whole book.

### `POST /api/worlds/:id/aliases/runs`

Starts a run and streams its progress as SSE.

```json
{ "uids": [3, 4], "includeExisting": true, "model": "gpt-5" }
```

Every field is optional. `uids` restricts the run to those entries; without it the whole book is planned. `includeExisting: false` skips entries that already carry aliases, which is what a second pass over a partly finished book wants.

Events:

```text
start     { runId, model, items: AliasRunItem[] }
item      { item }
progress  { done, total }
done      { run: AliasRun }
error     { message }
```

`done` is the only terminal event and ends the stream. The run is **not** stopped when the client disconnects: a hundred-entry book is minutes of work, and only `/stop` cancels it. A run that fails on its first request still emits `done` with `status: "failed"`.

`400` when there is no provider or the provider has no model; `404` when the book does not exist.

### `POST /api/worlds/:id/aliases/runs/:runId/attach`

Reattaches to a run still in flight. The opening `start` event is replayed on subscribe, so the rows that already finished are drawn. `409` with code `ALIAS_FINISHED` when the run is no longer in flight.

### `GET /api/worlds/:id/aliases/runs`

The run records this profile holds for that book, newest first. Each is an `AliasRun`; a finished one is read, not streamed.

### `GET /api/worlds/:id/aliases/runs/:runId`

One run record. `404` when it is gone.

### `POST /api/worlds/:id/aliases/runs/:runId/stop`

Aborts a run. Response `{ "ok": boolean }`; `false` when the run was not in flight. A stopped run keeps every row that finished, and its record is what a resume plans from.

### `POST /api/worlds/:id/aliases/runs/:runId/resume`

Restarts a recorded run as a new stream. A row that finished keeps its proposal only when the entry's content hash still matches; everything else is planned again. A row that was skipped stays skipped unless its entry has since gained content. `409` with code `ALIAS_RUNNING` when the run is in flight.

### `POST /api/worlds/:id/aliases/apply`

Writes the rows a review sheet kept. `?runId=` is optional and supplies provenance — each row's `generatedFrom` is taken from that run's recorded content hash, so an entry edited between the run and the apply is stored as stale rather than as fresh.

```json
{ "entries": [{ "uid": 3, "aliases": ["王女", "Aurelia"] }, { "uid": 4, "aliases": ["Bram"] }] }
```

Response: `{ "updated": 2, "kept": 0 }`. `kept` counts rows skipped because the book no longer holds that uid — an entry deleted between the run and the apply costs that row, not the batch. The book file is never written; only the sidecar is.

### `DELETE /api/worlds/:id/aliases/runs/:runId`

Deletes a run record. Response `{ "ok": boolean }`.

### `GET /api/worlds/:id/aliases/stale`

The uids whose generated aliases no longer match their entry's content: `{ "stale": [3] }`. The full alias view already carries this; the endpoint exists for a caller that wants only the badge count.

### `POST /api/worlds/import`

```json
{ "fileName": "eldoria.json", "book": { "entries": {} } }
```

- `fileName` is optional; the stored id comes from it, then `world`, with a numeric suffix on collision.
- Response: `201` with `{ "world": WorldDetail }`.

Importing does not enable the book; add its id to `worldInfo.globalBooks` through `PATCH /api/settings`.

### `GET /api/worlds/:id/export`

Returns the stored body as a JSON download. Alias sidecars are **not** included: the download is exactly the book SillyTavern would have written, so an export carries no CatCup-only state.

### `DELETE /api/worlds/:id`

Removes the file and drops the id from `worldInfo.globalBooks` if it was enabled. Response: `{ "ok": true }`.

## Presets

SillyTavern OpenAI presets stored in `data/presets/`. A preset owns the prompt list, its order, the assembly formats and the sampling parameters; `activePresetId` in settings selects one. With no preset active, generation uses the built-in SillyTavern defaults.

### `GET /api/presets`

```json
{ "presets": [{ "id": "Default", "name": "Default", "updatedAt": 1794296904863, "promptCount": 12 }] }
```

`id` is the file name without `.json`.

### `GET /api/presets/:id`

Returns `{ "preset": { "id": "...", "preset": { ... } } }` where `preset.preset` is the stored body, unknown fields included.

### `POST /api/presets/import`

```json
{ "fileName": "Default.json", "preset": { "prompts": [], "prompt_order": [] } }
```

- `fileName` is optional. The stored id comes from it, then from the preset body's `name`, then `preset`; collisions get a numeric suffix.
- The body is stored as given, so a round trip keeps every field ST wrote.
- Response: `201` with `{ "preset": PresetDetail }`.

Importing does not activate the preset; send `PATCH /api/settings` with `{ "activePresetId": "<id>" }`.

### `PATCH /api/presets/:id`

Merge prompt fields into a stored preset. Everything else in the body is left alone, so the editor cannot clobber the sampling and behaviour fields it does not show.

```json
{
    "prompts": [{ "identifier": "main", "injection_position": 1, "injection_depth": 2 }],
    "prompt_order": [{ "character_id": 100001, "order": [{ "identifier": "main", "enabled": true }] }]
}
```

Response: `{ "preset": PresetDetail }`.

### `GET /api/presets/:id/export`

Returns the stored body as a JSON download with `Content-Disposition: attachment`.

### `DELETE /api/presets/:id`

Removes the file. If the preset was active, `activePresetId` is cleared so generation falls back to the built-in defaults. Response: `{ "ok": true }`.

## Regex scripts

Stored in `data/regex.json` as an ordered array, because order is behaviour: scripts run top to bottom and each sees the previous one's output.

### `GET /api/regex`

```json
{ "scripts": [{ "id": "uuid", "scriptName": "Strip OOC", "findRegex": "/\\(OOC:.*?\\)/gs", "placement": [2] }] }
```

### `POST /api/regex`

```json
{ "scriptName": "Strip OOC", "findRegex": "/\\(OOC:.*?\\)/gs", "replaceString": "", "placement": [2] }
```

The id is generated. Missing fields fall back to SillyTavern's defaults. Response: `201` with `{ "script": RegexScript }`.

### `PATCH /api/regex/:id`

Merge fields into a stored script. Unknown fields are rejected with `400 VALIDATION`. Response: `{ "script": RegexScript }`.

### `DELETE /api/regex/:id`

Response: `{ "ok": true }`, or `404` for an unknown id.

### `PUT /api/regex/order`

```json
{ "ids": ["uuid-b", "uuid-a"] }
```

Ids the payload omits keep their relative order after the listed ones. Response: `{ "scripts": [...] }`.

### `POST /api/regex/import`

```json
{ "data": { "scripts": [] }, "mode": "append" }
```

`data` accepts an array of scripts, `{ "scripts": [...] }`, a SillyTavern extension-settings backup (`{ "regex": [...] }`) or a single exported script. `mode` is `append` (default) or `replace`. Response: `201` with `{ "scripts": [...], "errors": ["Script 2: ..."] }`; one error per script that could not be read.

### `GET /api/regex/export`

Returns `{ "scripts": [...] }` as a JSON download.

### Where scripts apply

| Placement      | Value | Applied to                                                               |
| -------------- | ----- | ------------------------------------------------------------------------ |
| User input     | `1`   | The message the user sends, before it is stored                          |
| AI output      | `2`   | A generated reply and the greeting of a new chat, before they are stored |
| Slash commands | `3`   | Reserved; Quick Reply commands do not apply it yet                       |
| World info     | `5`   | An entry's content as it enters the prompt                               |
| Reasoning      | `6`   | Reasoning text, before it is stored                                      |

A script with neither `markdownOnly` nor `promptOnly` rewrites the stored text. `promptOnly` rewrites only the copy that goes into the prompt, `markdownOnly` only what the chat view renders. `minDepth` and `maxDepth` count back from the newest message, where `0` is the newest.

## Quick Replies

Sets use SillyTavern's version 2 format, one JSON file per set in `data/quickreplies/`. The API addresses a set by its file id; the set body's `name` is what the account set list and a chat's `chat_metadata.quickReply` links refer to. Unknown fields on a set or its quick replies are preserved.

### `GET /api/quick-replies`

```json
{ "sets": [{ "id": "Combat", "version": 2, "name": "Combat", "qrList": [], "idIndex": 0 }] }
```

Each set is the stored body plus `id`.

### `POST /api/quick-replies`

```json
{ "name": "Combat" }
```

Creates an empty set named `Combat`, stored as `Combat.json`. Response: `201` with `{ "set": QuickReplySetView }`; `409` when a set with that name (case-insensitive) or file id already exists.

### `PUT /api/quick-replies/:id`

Body is the full set (an `id` field is ignored):

```json
{
    "version": 2,
    "name": "Combat",
    "disableSend": false,
    "injectInput": false,
    "placeBeforeInput": false,
    "color": "transparent",
    "onlyBorderColor": false,
    "qrList": [{ "id": 1, "label": "Attack", "message": "/send I attack." }],
    "idIndex": 1
}
```

Renaming moves the file and rewrites the account set list; `idIndex` is raised to the highest quick reply id. Response: `{ "set": QuickReplySetView }`, `400` for an invalid body (including duplicate quick reply ids), `404` for an unknown id, `409` for a taken name.

### `DELETE /api/quick-replies/:id`

Deletes the file and removes the set from the account set list. Response: `{ "ok": true }`.

### `POST /api/quick-replies/import`

```json
{ "data": { "version": 2, "name": "Imported", "qrList": [] }, "name": "Optional new name" }
```

Accepts a version 2 set body or a single quick reply object (which becomes a one-button set named after its label). Response: `201` with `{ "set": QuickReplySetView }`, `400` when the payload is neither, `409` when the name is taken.

### `GET /api/quick-replies/:id/export`

Returns the stored set body without `id` as a JSON attachment.

### `POST /api/chats/:characterId/:chatId/quick-replies/execute`

### `POST /api/groups/:groupId/chats/:chatId/quick-replies/execute`

```json
{ "setId": "Combat", "qrId": 1 }
```

Runs one quick reply. The server parses and validates the whole script before it appends anything, then persists chat messages and returns what the client should do next:

```json
{
    "actions": [
        { "type": "toast", "message": "Quick reply sent.", "severity": "info" },
        { "type": "generate", "mode": "trigger", "speaker": "Bram.json" }
    ],
    "appended": [{ "name": "You", "is_user": true, "mes": "Hello from a quick reply." }]
}
```

Actions are, in order:

| Type       | Fields                                                   | Meaning                                                                 |
| ---------- | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| `input`    | `text`, `submit`, `inject`, `placeBefore`                | Put macro-expanded text in the message box, optionally sending it       |
| `toast`    | `message`, `title?`, `severity`                          | Show a notification (`/echo`)                                           |
| `generate` | `mode` (`trigger`, `continue`, `regenerate`), `speaker?` | Call the generation endpoint with that action and optional group member |

`appended` lists the messages already written to the chat. A plain-text reply is an `input` action; `/send` and `/sys` only append; `/trigger`, `/continue` and `/regenerate` return a `generate` action.

#### Supported script subset

A quick reply message that does not start with `/` is plain text. Otherwise it is a `|`-separated command list; double quotes protect pipes and spaces, and `\|` escapes a pipe.

| Command             | Aliases                | Behaviour                                                                                                                        |
| ------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `/send <text>`      |                        | Appends a user message without generating. `name="..."` overrides the display name.                                              |
| `/sys <text>`       | `/nar`                 | Appends a narrator message (`extra.type: "narrator"`), which the prompt sends as a system turn. `name="..."` overrides "System". |
| `/echo <text>`      |                        | Shows a toast. `title="..."` and `severity=info\|success\|warning\|error` are supported.                                         |
| `/trigger [member]` |                        | Asks for a reply without a user message. In a group, `member` is a name or 0-based index.                                        |
| `/continue`         | `/cont`                | Continues the latest reply.                                                                                                      |
| `/regenerate`       | `/regen`               | Regenerates the latest reply.                                                                                                    |
| `/run <label>`      | `/call`, `/exec`, `/:` | Runs another quick reply by label from an active set, or as `Set.Label` for any set.                                             |

`/trigger`, `/continue`, `/regenerate` and a plain-text reply must be the last step: the subset does not await a generation mid-script. Named arguments are command-scoped: `name` on `/send` and `/sys`, `title` and `severity` on `/echo`, and `await`, `return`, `compact` or `raw` only where the command defines them. Those ST arguments are accepted and ignored; `at` and `args` are rejected with `400`, as is any argument a command does not declare. A set's `disableSend` pastes the whole reply into the message box instead of running it; `injectInput` and `placeBeforeInput` apply when text is inserted.

## Text to speech

The browser backend (`tts.backend = "system"`) speaks through `speechSynthesis` and makes no server request. The OpenAI-compatible backend calls the configured `/audio/speech` endpoint with the stored key; the browser receives audio bytes and never sees the key.

### `POST /api/tts/speak`

```json
{ "text": "The lantern flickers.", "voice": "nova" }
```

`voice` is optional; without it the default voice from settings is used. The body is limited to 4000 characters, so the web client splits longer messages into chunks and plays them in order. Response: the provider's audio bytes, with its `Content-Type` and `Cache-Control: no-store`.

Errors: `400 TTS_DISABLED` when text to speech is off, `400 TTS_SYSTEM_BACKEND` when the browser backend is selected, `400 TTS_KEY_MISSING` when `baseUrl` is an `api.openai.com` host and no key is stored, `400 TTS_CONFIG` when the base URL or model is empty, and `502 TTS_FAILED` when the upstream request fails or returns empty or JSON audio.

Audio is generated on demand and is not written to the data directory.

## Image generation

Image generation runs on the server. The browser sends a prompt and receives the stored image's metadata; the provider only sees the chat when the user asks for a prompt to be drafted. The key is write-only in `data/secrets.json` under `image`, and `imageHasKey` reports whether one exists. A gallery folder is the sanitized character name for a single chat or the group id for a group chat.

### `POST /api/images/draft`

Asks the active chat provider for an image prompt from the recent conversation.

```json
{ "characterId": "Aria", "chatId": "2026-11-12", "messageIndex": 12 }
```

`characterId` and `groupId` are mutually exclusive; `chatId` is required. `messageIndex` includes history up to and including that message; without it the whole chat is used. Response: `{ "prompt": "a moonlit tavern, two travelers, warm light" }`. The result is cleaned to a comma-separated tag list; the request is limited to `imageGeneration.contextMessages` messages.

**Drafting does not require an image backend.** It is a chat-model call, so `imageGeneration.enabled` is not checked: a person with no A1111, ComfyUI or OpenAI image endpoint can still get a prompt to copy into an image tool elsewhere. Only `/generate` and `/portrait` need a backend.

Errors: `400 IMAGE_PROMPT_EMPTY` when there are no messages, and `502 IMAGE_PROMPT_FAILED` when the chat provider fails or returns nothing usable.

### `POST /api/images/draft-portrait`

Asks the active chat provider for a portrait prompt built from a character card. No chat is involved, so this works for a card that has never been spoken to.

```json
{ "characterId": "Mira" }
```

The card's `description` and `personality` are sent inside a `<character>` block; the instruction comes from `imageGeneration.portraitPromptTemplate`. Response: `{ "prompt": "grey eyes, dark braid, mended apron, calm face" }`. Like `/draft`, it needs no image backend.

Errors: `404` for an unknown card; `400 IMAGE_PROMPT_FAILED` when no chat provider is available; `502 IMAGE_PROMPT_FAILED` when the provider fails.

### `POST /api/images/generate`

```json
{ "characterId": "Aria", "prompt": "a knight in a candle-lit tavern" }
```

`characterId` or `groupId` picks the gallery folder; the server resolves the character's sanitized display name or the group id. The configured `promptPrefix` is added before the prompt. The image is written to `data/user/images/<folder>/<file>.<ext>` with a `<file>.json` sidecar holding the prompt, negative prompt, backend, model, dimensions, seed and creation time.

For `backend: "comfyui"` the server fills the placeholders in `comfyWorkflow`, posts `{ "prompt": <graph>, "client_id": "<uuid>" }` to `<baseUrl>/prompt`, polls `<baseUrl>/history/<prompt_id>` every 500 ms, and downloads the first output image from `<baseUrl>/view`. The job gets five minutes; if the browser disconnects or the job times out, the server posts `<baseUrl>/interrupt` for the job it queued. A graph rejected at validation returns the offending node and value from `node_errors`; a failed node's `execution_error` traceback is included in the `502` message.

Response:

```json
{
    "image": {
        "folder": "Aria",
        "file": "image-1762900000000-a1b2c3d4.png",
        "url": "user/images/Aria/image-1762900000000-a1b2c3d4.png",
        "prompt": "best quality, a knight in a candle-lit tavern",
        "negativePrompt": "lowres, blurry",
        "backend": "automatic1111",
        "model": "",
        "width": 512,
        "height": 512,
        "seed": 4242,
        "createdAt": "2026-11-12T05:00:00.000Z"
    }
}
```

Errors: `400 IMAGE_DISABLED`, `400 IMAGE_KEY_MISSING` when an `api.openai.com` endpoint has no key, `400 IMAGE_CONFIG` for an invalid base URL, a missing OpenAI model or an invalid/unusable ComfyUI workflow, and `502 IMAGE_FAILED` when the provider fails. A `url` response from an OpenAI-compatible endpoint is downloaded server-side with the same 25 MB cap.

### `POST /api/images/attach`

Posts a generated image into the chat as a SillyTavern media message.

```json
{ "characterId": "Aria", "chatId": "2026-11-12", "file": "image-….png", "prompt": "a knight" }
```

The new message has `mes` `[<name> sends a picture that contains: <prompt>].` and `extra.media` with `{ url: "user/images/<folder>/<file>", type: "image", title, negative, generation_type: -1, source: "generated" }`, plus `media_index: 0`, `media_display: "gallery"` and `inline_image: false`. The group route appends to the group chat file. Response: `{ "message": ChatMessage }`.

### `POST /api/images/portrait`

Makes a gallery image the character's picture.

```json
{ "characterId": "Mira", "file": "image-….png" }
```

The image is read back from the character's gallery folder rather than trusted from the request, so only something already generated can become a card. The file must be **PNG**: a card stores its data inside the picture as a PNG `tEXt` chunk, so a JPEG or WebP cannot be one — that is `400 IMAGE_PORTRAIT_FORMAT`, and the message says why.

- A **PNG card** is rewritten in place with the same card data embedded in the new image.
- A **JSON card** is converted: a PNG card of the same id is written beside it and the JSON is removed. `locateItem` prefers `.png`, so keeping both would leave two files claiming one id.
- The previous picture is **not kept**, and there is no undo. The client confirms before calling this.

Response: `{ "character": CharacterDetail }`. The card's text fields are untouched. Errors: `404` for an unknown character or an image not in that character's gallery; `500 CHARACTER_READ_FAILED` when the card cannot be read back after writing.

### `POST /api/images/test`

Checks the saved backend without generating an image. A1111 calls `GET /sdapi/v1/options`; ComfyUI calls `GET /system_stats`; an OpenAI-compatible backend calls `GET /models` (advisory — a server can generate images without that route). Response `{ "ok": true }` or `502 IMAGE_FAILED`.

### `GET /api/images?characterId=<id>` or `?groupId=<id>`

Lists the character's or group's gallery, newest first. Response: `{ "images": [GeneratedImage] }`. A missing gallery returns an empty list; an invalid character or group id returns `400 IMAGE_PATH`.

### `GET /api/images/:folder/:file`

Returns the image bytes with the correct `Content-Type`, `Cache-Control: private, max-age=3600` and `X-Content-Type-Options: nosniff`. Authentication is required. Only PNG, JPEG and WebP files are accepted.

### `DELETE /api/images/:folder/:file`

Deletes the image and its sidecar. Messages that already reference it keep the reference. Response: `{ "ok": true }`; `404` when the image does not exist.

## The director

A per-chat layer that turns a conversation into a guided scene, per [RFC 0003](RFC/0003-guided-roleplay.md). The config lives in `chat_metadata.director`, so it travels with the chat file and SillyTavern ignores it.

### `GET /api/chats/:characterId/:chatId/director`

```json
{
    "director": {
        "enabled": false,
        "speakerMode": "auto",
        "playedMembers": [],
        "rules": "",
        "choices": false,
        "choiceCount": 3
    },
    "enabled": false
}
```

A chat that never had a director answers with the defaults and `enabled: false`, which is the same thing the form sees for a director that is switched off.

### `PATCH /api/chats/:characterId/:chatId/director`

```json
{ "director": { "enabled": true, "rules": "Keep the pace slow.", "choices": true } }
```

Merged onto what is stored, not replacing it, so a form that sends only what changed cannot reset the rest. Response: `{ "director": DirectorConfig, "personaId": string | null }`.

**`400 DIRECTOR_SELF_PLAY`** when a **single** chat names its own character in `playedMembers`. The card block tells the model "you are {{char}}", so also forbidding it from writing that character contradicts itself; the message names both ways out — a group chat, or a narrator card with the cast played from the world book. A group has no such collision, because the speaker is chosen per turn and a played member is muted for the whole chat.

The refused save writes nothing: the stored config is unchanged.

### `GET /api/chats/:characterId/:chatId/director/cast`

```json
{ "cast": [{ "id": "Aurelia", "name": "Aurelia" }], "isGroup": false }
```

Who can be played in this chat. This route covers the single-chat path, so it always answers the chat's own card — which the PATCH above then refuses if chosen. Listing it anyway is deliberate: the refusal points at a group, and hiding the option would leave the person wondering why it is missing.

### Group chats

The same config, on the group chat's own metadata — two chats with the same cast can be two different stories, so it lives on the chat rather than the group.

```
GET   /api/groups/:groupId/chats/:chatId/director
PATCH /api/groups/:groupId/chats/:chatId/director
GET   /api/groups/:groupId/chats/:chatId/director/cast
```

The request and response shapes are identical to the single-chat routes, and `cast` answers the group's members with `isGroup: true`.

Two differences, both deliberate. **There is no self-play refusal**: a group has no contradiction between "you are {{char}}" and "never write this member", because the speaker is chosen per turn and a played member is muted for the whole chat. And **a played member who is not in the group is accepted rather than rejected** — a card temporarily out of a group should not block a save that touches something else, and the cast block simply renders nobody for that entry.

Played members are excluded from every speaker strategy, and an explicit `speaker` naming one is ignored for the same reason it is in a single chat.

### How choices work

When `choices` is on, the generation request carries one extra system instruction after the history asking for a line-oriented block:

```text
<<<CHOICES>>>
掏出手机看那条短信
直接下楼
<<<END>>>
```

The block is parsed out of the reply **before** regex scripts run, so the stored message is the prose the person sees and never the sentinels. The options land on the reply as `extra.director.choices`, and clicking one sends its label through the ordinary send path — an option is a shortcut for a line the person could have typed, not a special kind of turn.

The format is line-oriented rather than JSON for one reason: a streamed JSON object has to balance its brackets and survive an unescaped quote, while a line format degrades. A block cut off mid-way still yields the lines before the cut, and no block at all means "no options this turn" rather than a failure. **Choices can never fail a reply.**

## Importing a Telegram export

A Telegram Desktop JSON export becomes a CatCup chat. No bot, no token — the user already has the file.

### `POST /api/import/telegram/scan`

```json
{ "raw": "<the export file's text>" }
```

Writes nothing. Returns `{ "scan": TelegramScanView }`: the participant names and how many messages each sent — the one decision this importer will not make for you — plus the message count, the rows it dropped (service, empty, malformed) and the date range of the messages it kept.

`400` with code `TELEGRAM_FORMAT` when the file is not JSON.

### `POST /api/import/telegram`

```json
{ "raw": "<the export file's text>", "characterId": "Aurelia", "owner": "You" }
```

Writes the chat. `owner` is **required** and is the participant who becomes the persona; every other participant becomes the character. The scan is redone from `raw` rather than trusted from the client, so a confirmation screen cannot be edited into importing messages nobody saw.

Response: `{ "chat": ChatDetail, "imported": number }`. The chat is written through the same storage path as any other, so it reads back through `GET /api/chats/:characterId/:chatId` and exports to SillyTavern unchanged.

- `400 TELEGRAM_UNKNOWN_OWNER` when `owner` never speaks in the export — refusing beats importing a chat where every line is the character's.
- `400 TELEGRAM_GROUP` when more than one other participant speaks. Collapsing them into one name would rewrite who said what.
- `400 TELEGRAM_EMPTY` when nothing in the file became a message.

A repeat import adds a copy with a numeric suffix rather than overwriting.

## Instant messaging

Reaching a character from Telegram, per [RFC 0004](RFC/0004-im-integration.md). Off by default; nothing polls unless a token is stored and the setting is on.

### `GET /api/im/status`

```json
{
    "status": { "hasToken": true, "running": true, "error": null, "bot": { "id": "42", "username": "catcup_bot" } }
}
```

`hasToken` stands in for the token, which is never returned by any endpoint. `error` is the last poll failure, worded for a person, and is cleared as soon as a poll succeeds. `bot` is Telegram's `getMe` answer, filled in once a poll has run.

### `PUT /api/im/telegram/token`

```json
{ "token": "123456:ABC-DEF" }
```

Stores the bot token in `data/secrets.json`, beside the provider keys and never in `settings.json` — a profile switch must not carry a credential, and settings are served to the client. Omitting `token` keeps the stored one; an empty string clears it. The response is the same `ImStatusView` as `GET /api/im/status`.

### `PATCH /api/im/settings`

```json
{ "enabled": true, "ownerId": "99999999", "notifyOnReply": false }
```

Every field is optional and a missing one keeps its stored value. `notifyOnReply` is separate from `enabled` on purpose: a bot used for conversation is not necessarily one wanted as a notification channel. `ownerId` is a **string** because Telegram ids exceed 2^32 and arrive as strings; comparing them as numbers would lose precision on real accounts. An empty `ownerId` means **nobody** may talk to the bot, not everybody — and with `notifyOnReply` on, it also means there is nowhere to send a notification.

Both write endpoints call the transport sync, so a change takes effect without a restart. Response: `{ "settings": ImSettings, "status": ImStatusView }`.

### `notifyWhenDone` on the generation endpoints

`POST /api/generate` and `POST /api/groups/:groupId/chats/:chatId/generate` accept an optional `notifyWhenDone: boolean`. When it is `true` and `im.notifyOnReply` is on, the server sends the owner a Telegram message once the generation ends — the character's name and the first sentence, or the failure.

The client sets it, and only when its window was out of sight when the request went out: that is the one fact the server cannot reconstruct, because an IM message and a background tab arrive identically. It is an accepted field on both schemas rather than ignored, so a client that does not send it gets silence.

Three cases send nothing regardless of the flag: a reply the person stopped (they were watching it), an impersonation draft (it is a draft, and nothing was stored), and a generation that produced no terminal event. A notification is never awaited by the route, so a slow Telegram does not hold the reply; a failed delivery is logged and dropped, never retried.

The IM loopback path calls `POST /api/generate` too and never sets the flag, which is what keeps a reply from being announced in the conversation it was delivered to.

The bot's own commands are not API routes — they are handled inside the Telegram conversation — but the surface is small enough to state here. `/chat`, `/new`, `/stop`, `/who` and `/help` are described in `docs/RFC/0004-im-integration.md`; `/status` reports whether a reply is being written and which chat this conversation is bound to, and `/provider` names the provider and model a generation would call. Replies are sent with `parse_mode: 'HTML'`, falling back to plain text if the conversion would produce unbalanced tags.

## Notes and limits

- Request bodies are limited to 25 MB; uploads to 20 MB per file and 50 files.
- Setup is limited to 5 attempts per minute; login to 10 attempts per minute.
- The API is not versioned yet. Clients should tolerate additive fields.
- Static SPA files are public; the API is protected. Do not expose the API without the password.
- See [SECURITY.md](SECURITY.md) for the full auth and secret model and [PROVIDERS.md](PROVIDERS.md) for adapter details.

## Skins

A skin is a manifest in the `catcup.skin` format; [DATA-FORMATS.md](DATA-FORMATS.md#skins) lists its fields.

| Method   | Path                    | Body                         | Returns                     |
| -------- | ----------------------- | ---------------------------- | --------------------------- |
| `GET`    | `/api/skins`            | —                            | `{ skins: SkinManifest[] }` |
| `GET`    | `/api/skins/:id`        | —                            | `{ skin: SkinManifest }`    |
| `PUT`    | `/api/skins/:id`        | `{ manifest: SkinManifest }` | `{ skin }`                  |
| `GET`    | `/api/skins/:id/export` | —                            | a `.catcup` (ZIP)           |
| `DELETE` | `/api/skins/:id`        | —                            | `{ removed: boolean }`      |

`GET /api/skins` returns each skin with a `fonts` map — archive path to the CSS family name the server declared for it — so the client can turn a `tokens.font` path into a family without the media index. `GET /api/skins/:id/media/*` serves only what the install declared; anything else, including a path that escapes the folder, answers 404.

`GET /api/skins/:id/css` serves the skin's stylesheet **as the document needs it**: `checkSkinCss` wraps the stored sheet in `[data-skin]`, every relative `url()` is rewritten to this skin's media route, and an `@font-face` is emitted for each font the skin carries. The stored file is the sheet the package carried, unchanged, so an export writes back what the author wrote. 404 when the skin ships none, and 404 for a stored sheet that no longer passes the checks — a file edited on disk is not served unchecked.

`GET /api/skins/:id/export` writes `manifest.json`, the stylesheet and every declared media file through `apps/server/src/packs/zip.ts`, and rebuilds `media/index.json` from what the install recorded. The result re-imports through `POST /api/skins/import` as the same skin. It is served rather than built in the browser because a `.catcup` is a ZIP and `fflate` is a server dependency.

`POST /api/skins/import` accepts a `.catcup` holding a `catcup.skin` manifest, or a bare `manifest.json`. It decides which by the ZIP signature rather than the file name, so an archive renamed to `.json` still works. A package of another format, an unreadable archive or a missing manifest answers **400 with the reason**, not a 500: those are request problems, and the message is the one written for the person holding the file.

`PUT` validates the manifest with the same schema the client uses, so the review sheet shows exactly what the route will accept, and refuses a manifest whose `id` differs from the one in the path — otherwise a request could write one skin's values under another's name and the selection would point at the wrong file. An unknown manifest field is preserved rather than stripped: [RFC 0007](RFC/0007-skins-and-packs.md) promises that a newer format survives an older host.

A `PUT` carries no stylesheet and no assets, so it **leaves the stored ones alone**. An edit changes what a skin says, not what it ships — a packaged skin keeps its sheet and its fonts when its tokens are edited. `installSkin` takes `undefined` to mean keep and `null` / `[]` to mean remove, which is how the pack reader clears a skin whose package carries none.

## Games

A game pack is a `catcup.game` archive; [DATA-FORMATS.md](DATA-FORMATS.md#games) lists its files and [RFC 0005](RFC/0005-game-mode.md) its semantics. A **save** is one run of an installed pack.

| Method   | Path                                            | Body                         | Returns                                 |
| -------- | ----------------------------------------------- | ---------------------------- | --------------------------------------- |
| `GET`    | `/api/game-packs`                               | —                            | `{ packs: GamePackSummary[] }`          |
| `GET`    | `/api/game-packs/:id`                           | —                            | `{ pack: InstalledGamePack }`           |
| `POST`   | `/api/game-packs/import[?replace=1]`            | multipart `file`             | `{ pack, fileName, notes }`             |
| `POST`   | `/api/game-packs/sample`                        | —                            | `{ pack, created }`                     |
| `DELETE` | `/api/game-packs/:id`                           | —                            | `{ removed: boolean }`                  |
| `GET`    | `/api/game-packs/:id/media/*`                   | —                            | the declared file, or 404               |
| `GET`    | `/api/games`                                    | —                            | `{ saves: GameSaveSummary[] }`          |
| `POST`   | `/api/games`                                    | `{ packId, name? }`          | `{ save }`, 201                         |
| `GET`    | `/api/games/:id`                                | —                            | the save, its state and its pack        |
| `PATCH`  | `/api/games/:id`                                | `{ autoSaveLimit }`          | `{ save }`                              |
| `DELETE` | `/api/games/:id`                                | —                            | `{ removed: boolean }`                  |
| `GET`    | `/api/games/:id/views`                          | —                            | `{ views, content, fallback }`          |
| `POST`   | `/api/games/:id/state`                          | `{ effects: GameEffect[] }`  | `{ state, changes, directives, picks }` |
| `POST`   | `/api/games/:id/tasks/:taskId/complete`         | `{ elapsedSeconds? }`        | the write result, plus `checkpoint`     |
| `PUT`    | `/api/games/:id/tasks/:taskId/progress`         | `{ count?, step? }`          | `{ save }`                              |
| `DELETE` | `/api/games/:id/tasks/:taskId/progress`         | —                            | `{ save }`                              |
| `POST`   | `/api/games/:id/tasks/:taskId/dismiss`          | —                            | the write result, plus `checkpoint`     |
| `GET`    | `/api/games/:id/saves`                          | —                            | `{ checkpoints }`                       |
| `POST`   | `/api/games/:id/saves`                          | `{ label?, anchor? }`        | `{ checkpoint }`, 201                   |
| `DELETE` | `/api/games/:id/saves/:checkpointId`            | —                            | `{ removed: boolean }`                  |
| `GET`    | `/api/chats/:characterId/:chatId/game`          | —                            | `{ game: { gameId } \| null }`          |
| `PUT`    | `/api/chats/:characterId/:chatId/game`          | `{ gameId: string \| null }` | `{ game }`                              |
| `GET`    | `/api/chats/:characterId/:chatId/game/trace`    | —                            | `{ trace: TurnTrace \| null }`          |
| `GET`    | `/api/groups/:groupId/chats/:chatId/game`       | —                            | `{ game: { gameId } \| null }`          |
| `PUT`    | `/api/groups/:groupId/chats/:chatId/game`       | `{ gameId: string \| null }` | `{ game }`                              |
| `GET`    | `/api/groups/:groupId/chats/:chatId/game/trace` | —                            | `{ trace: TurnTrace \| null }`          |

A successful import includes `notes`, an array of `{ file, path }` locations for unknown keys on manifests, entities, tasks (including children), and view definitions. The keys are preserved but ignored; these notes do not block installation.

`POST /api/game-packs/import` has to be told to take a newer version: without `?replace=1`, a second package for an installed id answers **409** and names the version that is there. An unresolvable reference answers **400** with the file, the field and the reason — `POST /api/game-packs/sample` assembles the pack that ships in `assets/samples/sample-game` and installs it through the same reader, so the writer and the reader prove each other.

A malformed or unresolved `when` clause refuses import with **400** and points to the content file and condition field. Task completion checks the entity, task and ancestor conditions against the current state before writing; an unmet condition returns **400** (`GAME_TASK_UNAVAILABLE`) without recording completion or a checkpoint. The dismissal route also refuses unmet state conditions before applying costs. Bound-chat prompts use the same gates for their unfinished-task list.

`GET /api/games/:id` sends the state, the pack's declarations, its views and every entity together, because a view is meaningless without the state it reads and a first paint would otherwise be three round trips. `problems` carries anything wrong with the save's state file rather than failing the request: a save a person edited into an invalid value still opens, with the complaint visible.

A write takes **effects**, not a whole state, so it goes through the same validation a task or an action block does — a caller cannot write a value the pack would refuse to produce. The reply is the new state, the per-key diff, any directives, and what a `random` effect picked.

`POST /api/games/:id/tasks/:taskId/complete` records the task and applies its `onComplete` in one state write and checkpoints the result. A non-empty `composite` cannot be completed directly. In a pack with a `completed` set, the last child also records and rewards any newly completed composite ancestors in the same state write and checkpoint. An empty composite can be completed directly; packs without a completion set do not cascade. A task that is already done, whose entity is locked, or whose non-composite parent is unfinished answers **400** with the reason; a `duration` or `timed` task that claims less time than it declares answers **400** with `GAME_TASK_TOO_SOON`. `dismiss` applies the cost and records nothing as completed — it is "not now", not "never". A checkpoint's `label` and a refusal that names a task or entity carry the text with its `$name` templates already filled from the save, the same sentence a view draws (see [DATA-FORMATS.md](DATA-FORMATS.md#text-templates)).

The same request **stamps the completion** in the save's `game.json` — `completions: [{ taskId, at }]`, with the server's time ([RFC 0008](RFC/0008-game-pack-hardening.md) §3.4). A composite cascade stamps every task it recorded, in the order they were recorded, so a schedule sees the child _and_ the parent it finished. A pack that declares no `completed` key still gets an entry. The list is bookkeeping rather than state: a `schedule` view reads it, and one entry per task id is kept — a task finished a second time (only possible if the pack moved it back out of `completed`) replaces its earlier entry and moves to the end. A completion whose state write failed stamps nothing, because a time with no record behind it is worse than no time.

`PUT /api/games/:id/tasks/:taskId/progress` keeps the one task a run has left running — `inProgress: { taskId, startedAt, count?, step? }` in the save's `game.json` ([RFC 0008](RFC/0008-game-pack-hardening.md) §3.3) — so the clock, a counter's tally and a sequence's step survive a reload. **The server writes `startedAt` from its own clock**; a request sends only `count` and/or `step`, and a repeat for the same task keeps the original stamp. The reply is the save's summary (with `inProgress`), not the state. A task that is locked, already done, or of a kind with nothing to keep (`instant`, `composite`, `rhythm`) answers **400** — the last as `GAME_TASK_UNTRACKED` — and a tally past the task's `count`, or a step past its `steps`, answers **400** naming the task, because that is a save written against a different pack version. `DELETE` on the same path drops the record, as do a completion and a dismissal. A completion's floor is then measured from `startedAt` rather than from the claim: the longer of the two wins, so a browser whose counter restarted at zero does not lose the time the save already remembers, and a claim alone can never skip the wait.

`PUT /api/chats/:characterId/:chatId/game` and its group counterpart write the one key that makes a conversation part of a game. `gameId: null` removes it, and a chat with no `game` key is byte-identical to one that never had one. Binding refuses a save that does not exist (**404**) and one whose pack is not installed (**400**): the second would otherwise be a chat that binds and then silently changes nothing, because a turn reads the pack's tools.

`GET /api/chats/:characterId/:chatId/game/trace` — and the group route beside it — is the debugger's view of the last turn: what the model proposed, what was refused and why, and what the state did. It is kept **in memory only** — a trace holds the model's reading of the player's state, and storing it would be a second, unmanaged copy of the conversation. A chat that has never had a turn answers `{ "trace": null }`.
