# Architecture

> Last updated: 2026-11-13 · M0, M1 and M2 complete; M4 implemented on `main`; M3 and M5 remain

## 1. Goals and principles

CatCup Tavern is a **tavern-format AI roleplay client**, not a generic chat app and not an add-on to another client.

1. **Experience first.** Follow the information architecture the tavern clients share (character rail, chat stream, settings/parameters) and invest in a darker, quieter atmosphere. Do not redesign for the sake of looking different.
2. **Data stays portable.** The ecosystem's cards, chats, world info and presets import and export cleanly; files we write stay readable by the other clients. These formats are a shared standard, implemented here from the specifications.
3. **Server-authoritative.** Prompt assembly, chat provider calls, API keys and persistence happen on the Node server. The browser only holds a session cookie. The one exception is the browser TTS backend, which speaks through the browser's voices and involves no CatCup key or server call.
4. **One codebase, three shapes.** Web, LAN and the Tauri desktop shell share the same server + SPA.
5. **Progressive compatibility.** Data formats and core semantics first; the script and extension APIs in layers.

## 2. Runtime topology

```mermaid
flowchart TB
    Browser["Browser - web and LAN<br/>React SPA · session cookie only"]
    Tauri["Tauri 2 window - Windows desktop<br/>loads http://127.0.0.1:&lt;port&gt;"]
    Server["Node 24 + Fastify 5<br/>/api/* · static apps/web/dist · data/"]
    Providers["OpenAI / OpenRouter / Anthropic / Ollama"]

    Browser -- "REST + SSE (cookie auth)" --> Server
    Tauri -- "spawns the sidecar, then loads it" --> Server
    Server -- "HTTPS fetch" --> Providers
```

- Development: Vite on `:5173` proxies `/api` to `:8000`.
- Production: Fastify serves the SPA and API on the same port, default `127.0.0.1:8000`.
- LAN mode binds `0.0.0.0`; authentication is a single-user password session.
- Desktop: the Tauri shell spawns the same server as a sidecar on an OS-chosen port and keeps its data in the OS app-data directory. It owns only process management, port selection, the data directory, window state, the tray icon and handing a file the user opened to the server; no business logic is duplicated. It updates itself from a signed release. See [DESKTOP.md](DESKTOP.md).

## 3. Stack decisions

| Area       | Choice                                       | Rationale                                                                                 |
| ---------- | -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Frontend   | React 19 + TypeScript                        | Mature ecosystem; ST/RisuAI UI code is not directly reusable, so the UI framework is free |
| Build      | Vite 8                                       | Fast SPA development; also Tauri-friendly                                                 |
| Styling    | Tailwind CSS 4 + CSS variables               | Theme tokens make skins and future theming straightforward                                |
| State      | Zustand (UI) + TanStack Query (server state) | Streaming is imperative; cached entities fit Query                                        |
| Server     | Node 24 + Fastify 5                          | Same ecosystem as ST, easy to port prompt/provider logic; SSE and file IO are direct      |
| Storage    | Filesystem (JSON/JSONL/PNG)                  | Matches ST's layout; single-user scale does not justify a database                        |
| Validation | Zod 4                                        | Shared schemas and inferred types across server and web                                   |
| Tooling    | pnpm workspaces + Biome + Vitest             | Lightweight and fast                                                                      |

## 4. Directory layout

```text
apps/server/
  src/
    app.ts               Fastify assembly
    index.ts             entrypoint
    config.ts            env + default paths
    assets.ts            shipped asset paths (tokenizer, vocabularies)
    cards/               PNG tEXt / JSON v2-v3 parsing, CharX packages
    generation/          generation core (transport-free) and its SSE face, plus the stop registry
    group/               member resolution, speaker selection, reply cleanup
    http/                HTTP helpers: errors, URL joining, shared guards
    images/              image adapters (A1111, ComfyUI, OpenAI-compatible), prompt drafting, connection test
    import/              SillyTavern user-folder scan and copy
    memory/              rolling summaries: schedule, request building, injection
    providers/           provider adapters (normalized streaming chunks)
    prompt/              prompt assembly, macros, token budget, group prompts
    quickreplies/        quick reply parsing target, command execution
    routes/              auth / characters / chats / context / generate / groups / images / import / memory / presets / providers / quick replies / regex / settings / tts / worlds
    security/            scrypt password, HMAC session
    storage/             ST-compatible file storage, character assets, library metadata, atomic writes, file locks
    sse.ts               client SSE writer
    tts/                 OpenAI-compatible speech adapter
    worldinfo/           ST loader, scanner, entries, timed effects and prompt buckets
    retrieval/           lexical tokenizer and BM25F index, cached per book revision
apps/web/
  src/
    components/          auth, library, chat, groups, images, memory, quick replies, regex, settings
    hooks/               React Query wrappers
    lib/                 fetch / SSE / formatting
    store/               Zustand
packages/shared/
  src/schemas/           character / chat / group / worldinfo / preset / provider / quickreplies / regex / tts / settings / images / api
```

## 5. Data layer (SillyTavern compatible)

Default root `data/` (override with `CATCUP_DATA_DIR`):

```text
data/
├── characters/
│   ├── Seraphina.png          # PNG tEXt: chara (v2) + ccv3 (v3)
│   └── Custom.json            # v2/v3 wrapper or legacy flat card
├── character-assets/          # assets extracted from CharX packages, per character
├── chats/
│   └── Seraphina/
│       └── Seraphina - 2026-11-09_18-00-00.jsonl
├── groups/                    # ST group metadata
├── group chats/               # ST group chat JSONL
├── worlds/                    # ST World Info JSON
├── presets/                   # ST OpenAI preset JSON
├── quickreplies/              # ST Quick Replies v2 sets
├── user/images/               # generated gallery images, per character or group
├── regex.json                 # Regex scripts
├── settings.json
├── secrets.json               # API keys, the TTS key and the image key, server-only
└── auth.json                  # password hash + session secret
```

### Character cards

- PNG: read `tEXt` chunks; `ccv3` takes precedence over `chara`; payload is base64 JSON.
- JSON: accept `spec: chara_card_v2/v3` wrappers and legacy flat fields.
- Character id = file name without extension, matching ST's avatar naming.
- Unknown fields are preserved through passthrough schemas.

### Chats

SillyTavern JSONL:

- First line is a header: `{ chat_metadata, user_name: "unused", character_name: "unused" }`
- Each following line is a message: `{ name, is_user, mes, send_date, extra }`
- Unknown fields survive import/export.

The chat folder is named after the character (ST behavior), with the character id accepted as a fallback when reading.

### World info / presets

- World info is modeled after ST's `entries[uid]` structure (key/keysecondary/content/constant/order/position/depth/...).
- Presets accept ST OpenAI preset fields (`prompts`, `prompt_order`, sampling parameters).

Schemas exist in `packages/shared`; see [DATA-FORMATS.md](DATA-FORMATS.md). The scanner and prompt-manager execution landed in M1; see [ST-COMPATIBILITY.md](ST-COMPATIBILITY.md).

## 6. API and streaming

REST prefix `/api`. Everything except `/api/auth/*` and `/api/health` requires a session. Full request and response shapes are documented in [API.md](API.md).

| Method           | Path                                          | Purpose                                    |
| ---------------- | --------------------------------------------- | ------------------------------------------ |
| GET              | `/api/auth/status`                            | `needsSetup` / `authenticated`             |
| POST             | `/api/auth/setup`                             | first-run password (loopback only)         |
| POST             | `/api/auth/login` / `logout`                  | session lifecycle                          |
| GET              | `/api/characters`                             | list characters                            |
| POST             | `/api/characters/import`                      | import PNG / JSON / CharX (multipart)      |
| POST             | `/api/characters/sample`                      | add the bundled sample character           |
| POST             | `/api/characters/bulk`                        | bulk favorite, tag and delete              |
| GET/PATCH/DELETE | `/api/characters/:id`                         | detail / edit / delete                     |
| GET              | `/api/characters/:id/avatar`                  | avatar bytes                               |
| POST             | `/api/characters/:id/lorebook`                | import the card's embedded lorebook        |
| GET              | `/api/characters/:id/export`                  | PNG / JSON / CharX download                |
| PATCH            | `/api/characters/:id/favorite`                | set the library favorite flag              |
| POST             | `/api/characters/bulk`                        | bulk favorite, tag or delete               |
| GET/POST         | `/api/characters/:id/chats`                   | chat list / create                         |
| GET              | `/api/chats/:characterId/:chatId`             | full chat                                  |
| PATCH/DELETE     | `/api/chats/.../messages/:index`              | edit / delete (PATCH also selects a swipe) |
| CRUD             | `/api/groups`                                 | group metadata                             |
| CRUD             | `/api/groups/:groupId/chats`                  | group chats and messages                   |
| POST             | `/api/groups/:groupId/chats/:chatId/generate` | group reply, returns the same SSE stream   |
| POST             | `/api/generate`                               | start generation, returns SSE              |
| POST             | `/api/generate/:id/stop`                      | stop generation                            |
| CRUD             | `/api/quick-replies`                          | quick reply sets and their files           |
| POST             | `/api/chats/…/quick-replies/execute`          | run a quick reply, returns client actions  |
| POST             | `/api/groups/…/quick-replies/execute`         | the same for a group chat                  |
| POST             | `/api/tts/speak`                              | text to speech; returns audio bytes        |
| POST             | `/api/images/draft`                           | draft an image prompt from the chat        |
| POST             | `/api/images/generate`                        | generate and store one gallery image       |
| POST             | `/api/images/attach`                          | append a generated image message to a chat |
| POST             | `/api/images/test`                            | check the saved image backend              |
| GET              | `/api/images`                                 | list a character or group gallery          |
| GET/DELETE       | `/api/images/:folder/:file`                   | serve or delete one image                  |
| GET/PATCH        | `/api/settings`                               | app settings                               |
| CRUD             | `/api/providers`                              | provider configuration; keys go to secrets |
| POST             | `/api/providers/test`                         | test an unsaved provider form              |
| POST             | `/api/providers/:id/test`                     | connectivity test                          |
| GET              | `/api/providers/:id/models`                   | model list                                 |

`POST /api/generate` SSE events:

```text
event: start      data: { generationId, speaker? }
event: token      data: { text }
event: reasoning  data: { text }
event: done       data: { message, usage? }
event: error      data: { message }
```

`speaker` is present on group replies and names the member the server chose.

- The server persists the assistant message before emitting `done`.
- Client disconnect / Stop aborts the upstream request and saves the partial text with `extra.stopped = true`.
- A `: ping` comment is emitted every 15s to keep proxies from timing out.

**Generation is a plain async generator under an SSE wrapper.** `generateReply` in `generation/stream.ts` owns the provider call, the abort controller and persistence, and yields the events above; `runGenerationStream` is the HTTP face that opens SSE, relays them and translates "the socket closed" into an abort. The split exists so a transport that is not a browser can run the same generation — an IM bot has no `FastifyReply` and no long-lived socket, and neither does a test. The SSE contract above is unchanged by it. See [RFC 0004](RFC/0004-im-integration.md).

```mermaid
sequenceDiagram
    participant C as Client (SPA)
    participant S as Server
    participant P as Provider
    C->>S: POST /api/generate (action, message?)
    S->>S: append user message, assemble prompt
    S-->>C: SSE start {generationId}
    S->>P: stream chat request
    loop each chunk
        P-->>S: text / reasoning
        S-->>C: SSE token / reasoning
    end
    S->>S: persist the assistant message
    S-->>C: SSE done {message, usage?}
    Note over C,S: stop or disconnect aborts upstream and saves partial text with extra.stopped
```

## 7. Provider abstraction

```ts
interface ProviderAdapter {
    streamChat(cfg, apiKey, request): AsyncIterable<StreamChunk>;
    listModels(cfg, apiKey): Promise<ModelInfo[]>;
    test(cfg, apiKey): Promise<ProviderTestResult>;
}
```

| kind         | default base                   | Notes                                          |
| ------------ | ------------------------------ | ---------------------------------------------- |
| `openai`     | `https://api.openai.com/v1`    | OpenAI and `/chat/completions` compatible      |
| `openrouter` | `https://openrouter.ai/api/v1` | OpenAI-compatible + `HTTP-Referer` / `X-Title` |
| `anthropic`  | `https://api.anthropic.com/v1` | Messages API, system extraction, SSE mapping   |
| `ollama`     | `http://127.0.0.1:11434`       | native `/api/chat` NDJSON, `/api/tags` models  |
| `custom`     | user supplied                  | any OpenAI-compatible endpoint                 |

Normalized stream chunks: `{ type: 'text' | 'reasoning' | 'usage', ... }`. See [PROVIDERS.md](PROVIDERS.md) for endpoint-level details and limitations.

## 8. Prompt pipeline

```mermaid
flowchart LR
    MAC[Macros expand] --> PM[Prompt Manager<br/>order · card overrides]
    PM --> WI[World info scan<br/>before · after · depth]
    WI --> TRIM[History trimmed<br/>to the token budget]
    TRIM --> MEM[Summary memory<br/>injected]
    MEM --> EX[Dialogue examples<br/>continue and group nudges]
    EX --> OUT[Assembled prompt]
```

1. Macros expand in prompt entries, world info, the author's note, the summary and stored history.
2. The Prompt Manager builds the ordered collection from the active preset, or SillyTavern's defaults when none is active, merges the fixed system prompts, applies the card's `main` and `jailbreak` overrides and populates the slots in ST's call order.
3. World info runs its full scan first; the before/after entries, at-depth buckets and the author's note take their configured positions.
4. Chat history is trimmed newest-first against the model's context budget; `promptOnly` regex scripts run on the copy that becomes the prompt.
5. Summary memory is formatted with its template and injected after or before the main prompt, or in chat at a depth with a role. `{{summary}}` expands wherever macros run.
6. Dialogue examples, the continue nudge and the group nudge are added around the history.

The assembled prompt is also what the context inspector shows; `/api/chats/:characterId/:chatId/context` rebuilds it without generating.

## 9. ST compatibility tiers

| Tier             | Scope                                                         | Plan                                                        |
| ---------------- | ------------------------------------------------------------- | ----------------------------------------------------------- |
| L1 data          | cards, chat JSONL, world info, presets                        | M0–M2                                                       |
| L2 semantics     | STscript/slash commands, Quick Replies, regex scripts         | M1–M3                                                       |
| L3 extension API | `SillyTavern.getContext()`, `event_types`, extension settings | M3                                                          |
| L4 UI extensions | extensions that depend on ST's DOM/jQuery                     | sandboxed iframe / optional compatibility DOM; highest risk |

`st-context.js` is the source of truth for the L3 API surface (~100 functions/objects). Implement by usage frequency, not all at once. See [ST-COMPATIBILITY.md](ST-COMPATIBILITY.md) for the current feature matrix.

## 10. Security

- Password: `scrypt` (N=16384, r=8, p=1), constant-time comparison.
- Session: HMAC-SHA256 signed cookie, `HttpOnly` + `SameSite=Lax`, 30-day default.
- First-run setup accepts loopback requests only. The desktop build skips setup entirely: with `CATCUP_DESKTOP=1` and no password it serves the API in open session, which is why that mode refuses a non-loopback bind.
- API keys: only `data/secrets.json`; responses expose `hasKey` only (providers), `ttsHasKey` (text to speech) or `imageHasKey` (image generation); logs redact `authorization`, `cookie` and `x-api-key`.
- Paths: every `:id` / `:chatId` passes through `resolveInside()` to block traversal.
- Login rate limiting; put the LAN server behind HTTPS when exposing it beyond a trusted network.
- Uploads: 20 MB per file, `.png` / `.json` / `.charx` only.
- No trust-proxy support yet; see [SECURITY.md](SECURITY.md) before exposing the server behind a TLS proxy.

## 11. Milestones

The authoritative scope, status and acceptance criteria live in [MILESTONES.md](MILESTONES.md). Summary:

| Milestone | Status      | Theme                                                             |
| --------- | ----------- | ----------------------------------------------------------------- |
| M0        | Complete    | Runnable web + server foundation, ST cards/chats, four providers  |
| M1        | Complete    | World info, Prompt Manager, presets, editing/branching, tokenizer |
| M2        | Complete    | Groups, summary memory, Quick Replies subset, TTS, images, CharX  |
| M3        | Planned     | STscript, full Quick Replies, getContext/event bus, extensions    |
| M4        | In progress | Signing, auto-updater, file associations, tray, macOS/Linux       |
| M5        | In progress | Mobile, i18n, accessibility, UX stages B–E, performance, v1.0     |

## 12. Decision log

- **Build a new client instead of forking ST.** ST's frontend is jQuery/vanilla and tightly coupled to its DOM; deep UI changes cost more than a rewrite. Data formats and algorithms remain reusable. RisuAI is Svelte, so under React its UI is equally non-reusable; only its TypeScript logic is adapted.
- **Assemble prompts on the server.** Keys, token budgeting and world-info scanning stay on one side; LAN mode never stores keys in a browser.
- **Filesystem storage.** ST's ecosystem is built on files. At single-user scale the migration and hand-editing convenience outweigh SQLite.
- **Single user + password.** v1 is explicitly not multi-tenant; per-user isolation would add cost to every endpoint and storage path. Revisit if the need appears.
- **One message deck, two languages.** Every user-facing string is a key in `apps/web/src/i18n/en.ts`, and a translation is a typed mirror of it, so a missing key is a compile error rather than a blank in another language. The runtime is a few dozen lines over `Intl.PluralRules` and `Intl.DateTimeFormat` with no dependency; `ui.language` picks the deck, per profile. `docs/` stays English.

## 13. Related documentation

- [Documentation index](README.md)
- [Milestones](MILESTONES.md)
- [API](API.md)
- [Data formats](DATA-FORMATS.md)
- [Providers](PROVIDERS.md)
- [SillyTavern compatibility](ST-COMPATIBILITY.md)
- [Development](DEVELOPMENT.md)
- [Deployment](DEPLOYMENT.md)
- [Security](SECURITY.md)
- [Troubleshooting](TROUBLESHOOTING.md)
- [Glossary](GLOSSARY.md)
- [Code reuse](REUSE.md)
