# Documentation

This directory is the project handbook. Start with the path that matches your role.

## Current status

- **M0 complete** (2026-11-09): runnable web + server foundation, ST card/chat basics, four provider families, dark tavern UI.
- **M1 complete**: world info, Prompt Manager, ST preset import, message editing/branching, tokenization.
- **0.2.0 released** (2026-11-11): regex scripts, card editing/export, multiple personas, SillyTavern data import, Windows desktop app.
- **0.2.1 released** (2026-11-11): macros in stored messages, card lorebook import, greeting switching, CI on every pull request.
- **0.3.0 released** (2026-11-13): group chats, summary memory, the Quick Replies subset, text to speech, image generation, CharX import/export, and the library's favorites, tags, sorting and bulk actions.
- **0.3.1 released** (2026-11-15): profiles as data scopes with an opt-in per-item shared layer, one provider serving several models with a per-character and per-profile model choice, group generation handling modes, and book distillation — a `.txt`/`.md`/`.epub` becomes a world info book and, with a model, character-card drafts.
- **0.3.2 released** (2026-11-16): the provider form asks for a request protocol and offers a first-class custom-provider entry, every native dropdown becomes a CatCup control, and three bugs are fixed — the desktop console window at launch, the Add-model button closing the Providers panel, and Sign out appearing on an install with no password.
- **0.4.0 released** (2026-11-26), milestone **M2.5 — channels and guidance**: a per-chat director with options after each reply, a Telegram channel with chat binding and an import, finish notifications, world info aliases and an opt-in lexical retrieval pass, append-only summaries, two more request protocols, a self-drawn desktop title bar, a nine-language landing page, and phase 3 of the code-provenance rewrite completed.
- **0.5.1 released** (2026-11-29): the interface speaks Chinese — `ui.language` is per profile and chosen in Settings → Appearance. The sign-in
  screen, the library rail, the profile switcher, the Settings navigation and the appearance panel are translated, and
  `scripts/check-i18n.mjs` tracks the rest so it cannot grow. See [DEVELOPMENT.md](DEVELOPMENT.md#interface-strings).
- **0.6.8 released** (2026-12-10): game chats give the model current progress and show players when a proposed action was refused.
- **0.6.7 released** (2026-12-10): composite tasks finish with their last child, pack imports report unknown fields, and desktop update checks run automatically with settings in About.
- **0.6.6 released** (2026-12-05): an entity list opens as a picture grid by default — the list is one toggle away and remembered per view — and a run can be deleted from the Games sidebar, including one whose pack was uninstalled, with a confirmation that names what is removed and what stays.
- **0.6.5 released** (2026-12-04): a game's entity lists can be shown as a picture grid — a list/grid toggle on every `entity_list` view, remembered per view — and a locked entity says on screen what unlocks it, in the row, the grid card and the detail header.
- **0.6.4 released** (2026-12-03): Settings → About can check for updates and install one in the desktop app, and reports in the panel rather than a Windows dialog; its two long capability lists moved behind a disclosure.
- **0.6.3 released** (2026-12-02): the interface translation is complete — every screen, dialog, menu, empty state and toast reads in English or 简体中文, strings chosen by a ternary are covered, and `scripts/check-i18n.mjs` fails the build on a new English literal.
- **0.6.1 released** (2026-12-01): a documentation and tooling release — the `catcup-distill` skill (Chat, Story or Game, with a validator, a pack writer and an unpacker), a validator that now reads the game format the way the host does, short release notes, and the one-PR rule in `CONTRIBUTING.md`. No gameplay change.
- **0.6.0 released** (2026-11-30), milestone **M6 — game mode**: a `.catcup` whose manifest says `catcup.game` installs after every file and media id it names has been verified, a run is a folder under the profile with a namespaced state and full-copy checkpoints, the Games tab draws the pack's own views and completes its tasks, a single chat or a group chat can be bound to a run from **Tools → Game**, and a model changes state through a sentinel block with no tool calling, with the last turn's proposals and refusals on **Tools → Trace**. Media is named by the id `media/index.json` declares and is served read-only from the install. Rollback, writing and the developer panel are still ahead.
- **UX overhaul in progress** (2026-11-12 — 2026-11-13): the design system, the settings shell and the Providers panel were rebuilt, then the chat headers were reduced to identity, chat switching, provider state and one Tools menu; the message experience, editors and the accessibility audit follow.
- See [MILESTONES.md](MILESTONES.md) for the authoritative scope and acceptance criteria.

## Start here

| If you want to…                              | Read                                       |
| -------------------------------------------- | ------------------------------------------ |
| Understand where the project is going        | [MILESTONES.md](MILESTONES.md)             |
| Read a proposal for a large feature          | [RFC/](RFC/README.md)                      |
| Understand how the system is put together    | [ARCHITECTURE.md](ARCHITECTURE.md)         |
| Build or change the interface                | [DESIGN.md](DESIGN.md)                     |
| Set up a development environment             | [DEVELOPMENT.md](DEVELOPMENT.md)           |
| Call the HTTP API or consume the SSE stream  | [API.md](API.md)                           |
| Read or write ST-compatible files            | [DATA-FORMATS.md](DATA-FORMATS.md)         |
| Configure a model provider                   | [PROVIDERS.md](PROVIDERS.md)               |
| Know what works and what does not, as a user | [LIMITATIONS.md](LIMITATIONS.md)           |
| Know what SillyTavern features work today    | [ST-COMPATIBILITY.md](ST-COMPATIBILITY.md) |
| Deploy locally or on a LAN                   | [DEPLOYMENT.md](DEPLOYMENT.md)             |
| Work on the desktop build                    | [DESKTOP.md](DESKTOP.md)                   |
| Understand the security model                | [SECURITY.md](SECURITY.md)                 |
| Fix a problem                                | [TROUBLESHOOTING.md](TROUBLESHOOTING.md)   |
| Learn the vocabulary                         | [GLOSSARY.md](GLOSSARY.md)                 |
| Know what code was adapted from where        | [REUSE.md](REUSE.md)                       |
| See what changed                             | [../CHANGELOG.md](../CHANGELOG.md)         |
| Contribute a change                          | [../CONTRIBUTING.md](../CONTRIBUTING.md)   |

## Reading paths

```mermaid
flowchart LR
    Start([Where do you start?]) --> P1[Use CatCup]
    Start --> P2[Contribute]
    Start --> P3[Deploy and operate]

    P1 --> LIM[LIMITATIONS - what works today] --> MIL[MILESTONES - what comes next]
    P2 --> ARCH[ARCHITECTURE - how it fits together]
    ARCH --> API[API] & DF[DATA-FORMATS] & PROV[PROVIDERS] & DES[DESIGN]
    P3 --> DEP[DEPLOYMENT - web and LAN] --> SEC[SECURITY]
    DEP --> DESK[DESKTOP]
```

## Documentation map

| Document                                   | Purpose                                                                                      |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| [MILESTONES.md](MILESTONES.md)             | Scope, sequencing, acceptance criteria and current status                                    |
| [RFC/](RFC/README.md)                      | Proposals for large features, with the open questions still awaiting an answer               |
| [ARCHITECTURE.md](ARCHITECTURE.md)         | Runtime topology, stack decisions, data flow and compatibility tiers                         |
| [DESIGN.md](DESIGN.md)                     | Interface principles, layout, tokens, components, interaction and accessibility              |
| [API.md](API.md)                           | REST endpoints, request/response shapes, SSE protocol and error codes                        |
| [DATA-FORMATS.md](DATA-FORMATS.md)         | ST-compatible cards, chats, groups, world info, presets, regex and internal files            |
| [PROVIDERS.md](PROVIDERS.md)               | Protocols and service templates, endpoint mapping, streaming normalization and adapter guide |
| [LIMITATIONS.md](LIMITATIONS.md)           | User-facing: what this release does and does not do                                          |
| [ST-COMPATIBILITY.md](ST-COMPATIBILITY.md) | Feature-by-feature compatibility matrix and known deviations                                 |
| [DEVELOPMENT.md](DEVELOPMENT.md)           | Setup, commands, project layout, testing and extension workflows                             |
| [DEPLOYMENT.md](DEPLOYMENT.md)             | Production build, LAN access, reverse proxy, backup and upgrades                             |
| [DESKTOP.md](DESKTOP.md)                   | Tauri shell, server sidecar, readiness contract and packaging status                         |
| [SECURITY.md](SECURITY.md)                 | Threat model, auth, secrets, LAN guidance and hardening backlog                              |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md)   | Common failures and diagnostic steps                                                         |
| [GLOSSARY.md](GLOSSARY.md)                 | SillyTavern and CatCup terminology                                                           |
| [REUSE.md](REUSE.md)                       | Attribution and code reuse assessment                                                        |
| [REUSE-ISOLATION.md](REUSE-ISOLATION.md)   | Which adapted code is a format and which is behaviour, and the plan to separate it           |
| [../CHANGELOG.md](../CHANGELOG.md)         | Release history and unreleased changes                                                       |
| [../CONTRIBUTING.md](../CONTRIBUTING.md)   | GitFlow, releases, branch protection and quality gates                                       |

## Documentation conventions

- **English-first.** All project documentation is written in English. When i18n lands, translated user docs may be added under a locale directory; the English pages remain the source of truth.
- **Docs are part of done.** A user-facing change updates the relevant page and `CHANGELOG.md` in the same PR.
- **No secrets.** Never put API keys, session cookies or real `data/` contents in documentation, examples or tests.
- **Relative links.** Use relative Markdown links so the docs work on GitHub and in a local checkout.
- **Theme-aware images.** Brand images and illustrations ship as dark and light variants and switch with `<picture>` + `prefers-color-scheme`; screenshots of the dark app stay single images.
- **Scope changes update MILESTONES.md.** If a feature moves between milestones, change this file first.
- **Accuracy over aspiration.** Mark planned work as planned; do not describe unimplemented features as available.
