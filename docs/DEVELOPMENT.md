# Development

## Prerequisites

| Tool    | Version                                 | Notes                                |
| ------- | --------------------------------------- | ------------------------------------ |
| Node.js | **24.x** (>=22.13 supported by engines) | The repo is developed on Node 24     |
| pnpm    | **11.x**                                | `packageManager` pins `pnpm@11.18.0` |
| Git     | 2.40+                                   | GitFlow workflow                     |
| Rust    | current stable                          | Needed only to build the desktop app |

## Install and run

```bash
pnpm install
pnpm dev
```

- Web dev server: http://localhost:5173
- API server: http://127.0.0.1:8000
- Vite proxies `/api` to the server.

Production-like run:

```bash
pnpm build
pnpm start
# http://127.0.0.1:8000
```

The server serves `apps/web/dist` when it exists. The first run asks for a password.

## Scripts

| Command                               | Description                                                         |
| ------------------------------------- | ------------------------------------------------------------------- |
| `pnpm dev`                            | Run server (`tsx watch`) and web (`vite`) together                  |
| `pnpm build`                          | Build server with tsup and web with Vite                            |
| `pnpm start`                          | Run the built server                                                |
| `pnpm typecheck`                      | TypeScript across all workspace packages                            |
| `pnpm test`                           | Vitest across packages                                              |
| `pnpm lint` / `pnpm lint:fix`         | Biome, the NUL check and the i18n gate / Biome fixes                |
| `pnpm format`                         | Biome formatter                                                     |
| `pnpm --filter @catcup/server test`   | Server tests only                                                   |
| `pnpm --filter @catcup/web test`      | Message-deck tests only (no DOM)                                    |
| `pnpm --filter @catcup/web build`     | Web build only                                                      |
| `pnpm --filter @catcup/desktop build` | Windows installer; build the server and SPA first                   |
| `pnpm site`                           | Build the landing page into `site/dist`                             |
| `pnpm --filter @catcup/server recall` | Measure what aliases and the lexical pass add to recall (see below) |

### Measuring retrieval

`recall` answers the question #127 was opened to settle: does a book need aliases, embeddings, or neither?

```bash
pnpm --filter @catcup/server recall <book.json> <chat.txt> [--aliases <aliases.json>]
```

It runs the real scanner over one paragraph three ways — the book's own keys, the same book with its alias sidecar applied, and that plus the BM25 pass — and reports how many entries each reached. It needs no provider, no key and no cost, and it reads the app's own loader and scanner rather than reimplementing them, so the numbers are the ones the app would produce.

`--aliases` defaults to a `<book>.aliases.json` beside the book. Nothing is generated: the point is to measure a sidecar you already have.

Read the output as: if aliases close most of the gap between `keys only` and `+ lexical`, embeddings would be paying twice for coverage aliases already give.

`chat-recall` is the same idea for a conversation:

```bash
pnpm --filter @catcup/server chat-recall <chat.jsonl> [--window 5] [--top 3]
```

For each turn it rebuilds the window the prompt would have kept — including the turn being answered — and counts what a BM25 pass would have surfaced from messages the window had already dropped. It answers whether a retrieval pass over chat messages earns its place, which is the open question in #129.

The result is an **upper bound**: a hit scored, which is not the same as a hit being useful. Read a few recoverable turns by hand before trusting the number.

## Environment variables

| Variable                    | Default       | Purpose                                                       |
| --------------------------- | ------------- | ------------------------------------------------------------- |
| `CATCUP_HOST`               | `127.0.0.1`   | Bind address; `0.0.0.0` enables LAN                           |
| `CATCUP_PORT`               | `8000`        | HTTP port                                                     |
| `CATCUP_DATA_DIR`           | `<repo>/data` | Data root; relative values resolve from the process cwd       |
| `CATCUP_LOG_LEVEL`          | `info`        | Pino level (`debug`, `info`, `warn`, `error`)                 |
| `CATCUP_ALLOW_REMOTE_SETUP` | `false`       | Allow first-run setup from a non-loopback address; keep false |

`.env.example` is committed; copy it to `.env` if you prefer a file. `data/`, `.env`, `.ref/` and build output are gitignored.

## Repository layout

```text
apps/server/src/
  app.ts          Fastify assembly and hooks
  index.ts        entrypoint and graceful shutdown
  config.ts       env, paths, data dir
  assets.ts       shipped asset paths (tokenizer, vocabulary)
  cards/          PNG tEXt / JSON card parsing, CharX packages, card write-back, favorites
  generation/     shared SSE stream and in-flight generation registry
  group/          group speaker selection and reply trimming
  http/           HTTP errors and helpers
  images/         image adapters (A1111, ComfyUI, OpenAI-compatible) and prompt drafting
  import/         SillyTavern installation import
  memory/         rolling summaries, schedule and injection
  providers/      OpenAI-compatible / Anthropic / Ollama adapters
  prompt/         prompt assembly, macros and model-aware token counting
  quickreplies/   quick reply command execution and client directives
  routes/         auth, characters, chats, context, generate, groups, health, images, import, memory, presets, providers, quick replies, regex, settings, tts, worlds
  security/       scrypt password, HMAC sessions
  storage/        paths, atomic JSON, locks, settings, characters and assets, chats, groups, worlds, presets, quick replies, regex, images
  sse.ts          SSE writer
  tts/            OpenAI-compatible speech adapter
  worldinfo/      loader, scanner, timed effects and character books
apps/web/src/
  App.tsx         auth gate
  components/     auth, sidebar, library, chat, groups, messages, composer, settings, dialogs, toasts
  hooks/          React Query data hooks, plus the generation, image and speech hooks
  lib/            HTTP API client, SSE parser, formatting, classnames
  store/          Zustand UI state
packages/shared/
  src/            macros, keywords, memory, persona, regex, quick reply and speech helpers
  src/schemas/    Zod schemas and shared types
```

## Request flow

1. The SPA calls `/api/*` with the session cookie.
2. Fastify checks the origin for mutating requests, then the session.
3. Routes load characters/chats/settings from the data directory.
4. Generation builds the prompt on the server, calls the provider adapter, and writes the assistant message before sending SSE `done`.
5. The browser renders optimistic user/assistant state while streaming, then refetches the chat.

## Testing

```bash
pnpm test                       # everything
pnpm --filter @catcup/server test
pnpm --filter @catcup/shared test
pnpm --filter @catcup/compat-st test
```

Current coverage:

- compat-st: the ported card parser, writer and PNG chunk handling;
- shared: schema defaults and the character library request schemas, macros, keywords, memory lookup, personas, regex scripts, the quick reply script parser, speech text preparation;
- server: character card normalization, CharX import/export, card write-back and favorites, chat JSONL parsing/round-trip, world info, prompt assembly, presets, groups, summary memory, regex scripts, quick reply storage/routes/execution, provider draft testing and active-provider invariants, the TTS adapter/routes against a local speech stub, and the desktop open-session auth model.

Server route tests each build a Fastify app. `apps/server/vitest.config.ts` caps the worker pool at four and raises the hook timeout, because the default one-worker-per-file pool can starve a 6-core machine and trip `beforeAll` timeouts.

UI testing is manual at this stage: password setup, card import, chat creation, streaming, swipes, settings navigation, provider management and the unsaved-changes guard. Add a unit test for any new parsing/ordering logic. Add a fixture-based test for ST compatibility changes.

## Adding a feature

Use this checklist for a typical vertical slice:

1. **Shared contract**: add or update a Zod schema/type in `packages/shared`.
2. **Server**: storage helper + route + error handling; keep keys and prompt logic server-side.
3. **Client**: add an API method in `apps/web/src/lib/api.ts`, a query/mutation hook in `hooks/data.ts`, then the UI.
4. **Tests**: unit tests for logic; a manual smoke test for UI paths.
5. **Docs**: update the relevant `docs/` page, `CHANGELOG.md` and, if scope changed, `MILESTONES.md`.
6. **Quality gates**: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
7. **PR**: branch from `main`, keep it short-lived, target `main`, squash-merge; see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Interface strings

The interface ships in English and 简体中文, and every user-facing string comes from a deck rather than a component.

| Path                            | Holds                                                                   |
| ------------------------------- | ----------------------------------------------------------------------- |
| `apps/web/src/i18n/en.ts`       | The source deck, plus `enPlurals`                                       |
| `apps/web/src/i18n/zh-CN.ts`    | The mirror, typed against `en`                                          |
| `apps/web/src/i18n/core.ts`     | Lookup, interpolation, plural selection, `t` / `tp` / `number` / `time` |
| `apps/web/src/i18n/locales.ts`  | The languages offered — code, endonym, direction, CJK display stack     |
| `apps/web/src/i18n/registry.ts` | Decks keyed by `ui.language`                                            |
| `apps/web/src/i18n/parts.tsx`   | `RichMessage` — a translated sentence with an element in a slot         |
| `scripts/check-i18n.mjs`        | The gate described below                                                |

- **Use it.** `const { t } = useI18n()` then `t('sidebar.settings')`. A mistyped path is a type error, because `t` takes the deck's own key union. In a hook that also needs plurals, destructure `{ t, tp }`; for a number or a time, `i18n.number(...)` / `i18n.time(...)`.
- **Group by surface, not by component.** `auth`, `sidebar`, `settings`. A key is named for what it says and where it is, so someone translating a screen reads one namespace.
- **A slice is done in both decks.** `zhCNMessages` is `DeepMirror<Messages>`, so a missing key fails `tsc`; the test in `i18n.test.ts` additionally asserts that both decks ask for the same `{placeholders}`. Never add a key to `en` alone — there is no "mid-extraction" file to put it in any more.
- **Plurals go in `enPlurals`, not the deck**, because the two have different mirrors. `tp('groupMembers', n)` picks `one` / `other` / … by `Intl.PluralRules`, falls back to `other`, and fills `{count}`. A translation declares only the categories its language has — Chinese has `other` alone.
- **Interpolate with names, never positions**: `{name}`, not `%s`, so a translation can move it.
- **A sentence with an element inside it goes through `RichMessage`.** When a message has to contain something styled — a folder name in code type, a menu command in bold, a macro like `{{user}}` — write it as a `{slot}` placeholder in the deck and pass the node in `slots`. Splitting the string at the call site is three lines of `split`/`map`/`Fragment` in the middle of a paragraph, and the `key` is always wrong.
- **A string chosen by a condition is still a string.** `cond ? 'A' : 'B'`, `?? 'fallback'` and template literals in a `pushToast` all reach the screen; put both branches in the deck and let the condition pick the _key_.
- **Do not add a framework.** The runtime is a few dozen lines over `Intl` and the decks are typed; a message-parsing library would be larger than the problem and would not give the compile-time parity.
- **The gate.** `node scripts/check-i18n.mjs` scans every `.tsx` under `apps/web/src` for JSX text, `placeholder`/`title`/`aria-label`/`alt`/`label`-style props, literal `pushToast(` arguments, and both branches of a ternary or a `??`. Any English it finds fails the build; brand names and file-format names are exempted in `BRAND` inside the script, with the reason beside each. The `PENDING` set is empty and exists so a surface that genuinely has to ship in English first can name itself for one change.
- **The language lives in `ui.language`**, per profile, saved by Settings → Appearance. `LocaleSync` applies it at the app root; `I18nProvider` sets `<html lang>` / `dir` and the locale's display font. Before sign-in there is no profile, so the sign-in screen uses the browser's own preference.
- **A new language** is a deck file, an entry in `locales.ts`, and an entry in `registry.ts`. Adding a third language is when the static imports in `registry.ts` should become lazy.
- **Server errors stay English.** They reach a toast through `useErrorToast()`, which shows the caller's translated sentence as the title and the server's line beneath it. Translating by error `code` is the remaining step.

## Adding a provider

See [PROVIDERS.md](PROVIDERS.md). The short version:

1. Extend `providerKindSchema` and defaults in `packages/shared/src/schemas/provider.ts`.
2. Implement `ProviderAdapter` under `apps/server/src/providers/`.
3. Register it in `providers/index.ts`.
4. Add/adjust tests and docs; update `NOTICE`/`REUSE.md` if code was adapted.

## Debugging

- Server logs use pino; set `CATCUP_LOG_LEVEL=debug` for more detail. Authorization, cookie and `x-api-key` headers are redacted.
- `curl http://127.0.0.1:8000/api/health` checks the server without auth.
- For authenticated API debugging, log in with curl and keep a cookie jar, or use the browser dev tools.
- For SSE, use `curl -N` (no buffering) and a POST body. The browser uses `fetch` + `ReadableStream`, not `EventSource`.
- The data directory is human-readable JSON/JSONL/PNG; inspect it after a failed operation.
- Stop the server before copying or manually editing chats to avoid racing an in-flight write.

## Resetting local state

Stop the server first.

- **Reset password / sessions:** delete `data/auth.json` and restart the server. The next visit runs first-time setup again.
- **Keep chats, reset settings and providers:** delete `data/settings.json` and `data/secrets.json`; defaults are recreated.
- **Full reset:** back up and remove `data/`. This deletes characters, chats and credentials. Destructive; confirm first.

Do not commit any file under `data/`.

## Continuous integration

`.github/workflows/ci.yml` runs `pnpm install --frozen-lockfile`, then `typecheck`, `lint`, `test` and `build` on Ubuntu with Node 24. It triggers on every pull request into `main` and on every push to `main`, so a merged pull request is verified again on the trunk without anyone re-running the gates by hand.

A second job, `Desktop shell`, compiles the Tauri crate on `windows-latest`, `ubuntu-latest` and `macos-latest` with `cargo check --locked`, caching the Rust build per platform and failing independently on each. It builds the server bundle, the SPA and the Node sidecar first, because `cargo check` runs the Tauri build script, which copies those into the target directory — a placeholder would only prove that a placeholder compiles. This is the only place a Rust compile error is caught before a release, and the only place the macOS and Linux build is exercised at all; until it is added to the required checks, it reports on the pull request without blocking the merge.

The `Typecheck, lint, test and build` job is a required status check on `main`; it accepts no force push or deletion, and changes only through a pull request. The branch must also be up to date with its base before merging, so a green check always describes the commit that would land. See [CONTRIBUTING.md](../CONTRIBUTING.md#branch-protection).

The release workflow, `.github/workflows/release.yml`, is separate. It runs when a PR lands on `main`: it reads the version from `package.json`, creates the matching `v<version>` tag on the merged commit, builds the Windows installer on `windows-latest` and creates or updates the GitHub release. **The release body is short by construction:** `scripts/release-notes.mjs` takes the version's `### Summary` block from `CHANGELOG.md`, or its opening paragraph when the section has none, and that is what goes on the page; the full section stays in the file as the record. A summary is a paragraph and a few one-line bullets, because the page is read on a phone by someone deciding whether to update. When `TAURI_SIGNING_PRIVATE_KEY` is set in the repository secrets it also produces the signed updater archive and a `latest.json` manifest, which is what lets an installed app update itself; without the secret the release is built and published exactly as before, minus that capability, and the run summary says so. A push whose version already has a tag is skipped, so an ordinary PR landing on `main` publishes nothing. A version without a changelog section fails the workflow on purpose, so a release cannot ship with missing notes. Pushing a `v*` tag by hand, or running the workflow manually with an existing tag, still releases that tag.
The desktop build therefore runs on CI; a local Rust toolchain is only needed when iterating on the shell itself. Run the Release workflow manually with an existing tag to rebuild or republish an installer.

Run the same gates locally before pushing — CI is a backstop, not a substitute:

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Skills

`.claude/skills/` holds Claude Code skills checked into the repository, so the same instructions are
available in every checkout and to anyone who clones it. Each skill is a folder with a `SKILL.md`
whose YAML frontmatter carries `name` and a `description` — the description is what decides when the
skill is loaded, so write it as "use this when…" and name the situations concretely. Anything longer
goes in `references/`, and anything runnable in `scripts/`. Scripts must not import from `apps/` or
`packages/`: a skill is usable before the app is built or even running.

Current skills:

| Skill             | What it does                                                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `catcup-distill`  | The umbrella: asks which mode the person wants — Chat, Story or Game — before reading anything, then builds the cast and world once and adds the mode layer. Ships a pack validator, a zero-dependency `.catcup.game` writer and an unpacker. |
| `novel-to-catcup` | Distils a novel or any long text into importable cards, a world info book, persona text and portrait prompts, then validates the pack.                                                                                                        |

A skill is only as good as its fidelity to the app. Two rules keep it honest:

- **Field names and routes are copied from the code, not from memory.** A skill that tells the user to
  call a route with the wrong body shape fails silently at the worst moment — after the model has
  written a hundred entries.
- **When a route changes, the skill changes in the same pull request.** The `novel-to-catcup`
  references describe `/api/characters/import`, `/api/worlds/import` and `/api/settings`; a change to
  any of those makes part of it stale. The same holds for `catcup-distill`'s `/api/personas`,
  `/api/quick-replies/import`, `/api/game-packs/import` and the director route.

The second rule is not enforceable by review alone, so `catcup-distill` has a test behind it.
`apps/server/src/packs/skillValidator.test.ts` runs its `validate-pack.mjs` over
`apps/server/assets/samples/sample-game` — the pack the app itself installs — and requires zero
problems. The script may not import from `apps/` (a skill runs in a checkout that has never been
built), so it re-reads `packages/shared/src/schemas/game.ts` and `game/resolve.ts` by hand; the test is
what keeps those two readings equal. It exists because they were not: the validator once compared
`requires` against entity ids where the host reads task ids, which told an author to write a pack that
installs and then reports every requirement as missing ([#215](https://github.com/BerryUIKI/CatCup-Tavern/issues/215)).

`biome check` covers `.claude/skills/**/*.mjs` because the repository-wide `includes` does not exclude
it, so skill scripts are formatted and linted like the rest of the repo.

## Landing site

The public site at <https://berryuiki.github.io/CatCup-Tavern/> lives in `site/` and is published by
`.github/workflows/pages.yml` to the `gh-pages` branch whenever `main` changes something under `site/`.
It is static: no framework, no bundler and no dependencies.

| Path                       | Holds                                                                     |
| -------------------------- | ------------------------------------------------------------------------- |
| `site/template.html`       | The one page, with `{{key}}` placeholders and `{{#list}}…{{/list}}` loops |
| `site/styles.css`          | Tokens copied from `apps/web/src/styles.css` and the whole layout         |
| `site/main.js`             | Shape switcher, the live chat window, the language menu, copy buttons     |
| `site/content/<code>.json` | One deck per locale, `en` being the source                                |
| `scripts/build-site.mjs`   | Renders each deck into `site/dist`, writes `sitemap.xml` and the rest     |
| `scripts/preview-site.mjs` | Builds and serves `site/dist` on <http://localhost:4173>                  |

Three rules:

- **Copy comes from the deck, never from the template.** Every user-visible string is a key in
  `site/content/en.json`; the build fails if a locale is missing a key, carries one `en` no longer has,
  or leaves a placeholder in the HTML. Add a string in `en`, then in all nine locales.
- **The hero is the product, built in HTML.** The chat window is real markup styled from the app's own
  tokens, and the canned replies live in `replies` in the deck. It is not a screenshot and must not
  become one.
- **Claims are checked against the code.** The status words in `features.rows` and every line in
  `limits.items` must match `docs/LIMITATIONS.md`; a feature that ships is moved out of `limits` in the
  same pull request that ships it.

`CATCUP_SITE_ONLY=de,fr pnpm site` builds just those locales while a translation is in progress. CI and
the workflow always build all nine.

## Related docs

- [Architecture](ARCHITECTURE.md)
- [API](API.md)
- [Data formats](DATA-FORMATS.md)
- [Providers](PROVIDERS.md)
- [Security](SECURITY.md)
- [Deployment](DEPLOYMENT.md)
- [Troubleshooting](TROUBLESHOOTING.md)
