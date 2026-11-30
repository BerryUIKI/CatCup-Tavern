---

name: catcup-distill
description: Turn a source — a novel, a worldbuilding document, an existing game design, or a CatCup file you already have — into CatCup Tavern material, choosing between Chat (cards), Story (cards plus a director), and Game (a `.catcup.game` pack) with the person first. Use when someone asks to distil a text into cards / a world book / a playable cast, to design or build a game or game pack for CatCup, to turn a setting document into a story-mode director, or to take apart an existing `.catcup` / card / world book and rebuild it. Asks a fixed intake questionnaire before reading anything.
version: 1.0.0
---

# Distillation standard

One skill for every "turn this into CatCup material" job. It exists because three things used to be
confused: **what the source is** (a novel, a design document, a file you already have), **what you want
back** (cards, a world book, a director, a game pack), and **which of CatCup's three modes** the result
is for. Only the third decides the shape of the deliverable, and it is the one to settle first.

**The central rule: ask what mode, then build one substrate.** Chat, Story and Game all stand on the
same cards and the same world book. What differs is what gets added around them. Asking for "all three"
means producing that substrate once and adding two layers — never three parallel packs.

## What this skill is, and what it is not

Four ways into the app, complementing rather than replacing each other:

| Path                              | What it is                                                                                                         | When it fits                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| **This skill**                    | Static files in the repo plus four scripts. Runs in any checkout, needs no server, no provider and no build.       | The person wants a validated, reviewable pack and a choice of mode.         |
| `novel-to-catcup` (sibling skill) | Novel → cards + world book + personas + portrait prompts. Same job, Chat only, with the craft written out in full. | The job is plainly "a book into a cast" and nothing else.                   |
| `GET /api/distill/skill`          | The app's own pipeline, exported prompt-only as a ZIP built from the runtime's own prompt constants.               | The person runs CatCup and wants the app's current prompts as instructions. |
| In-app distillation (RFC 0002)    | **Import → From a book** in the library, against a configured model, with a review sheet.                          | It should happen inside CatCup, fast.                                       |

All four end in ordinary V2 cards and an ordinary world info book. Say which one you used. Do not
describe them as equivalents: the prompt-only export and these skills drift independently.

Deliverable, in every mode:

```
distill/<slug>/
├── README.md                what this is, how to import, what will not work
├── intake.md                the answers, verbatim, and what they decided
├── characters/<Name>.json   one V2 card per character
├── worlds/<Book>.json       one world info book
├── portraits/prompts.md     one image prompt per card
├── persona-<Name>.md        only when the person plays someone
├── director.md              Story only — the rules text a chat takes
└── game/                    Game only
    ├── <id>.catcup          the built pack
    └── src/                 the source it was built from, and what you edit next time
```

Create it at `distill/<slug>/` inside the session's folder — never under `data/`. `data/` is gitignored
runtime state, and a pack there is invisible to the person and to git.

## 0. The intake questionnaire — before reading anything

Ask **once**, as a numbered list, and let the person answer all of it in one reply. Reading the source
first and asking afterwards is how a run produces the wrong object beautifully.

| Group                   | Ask                                                                                                                                                                 | Why it changes the work                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Product and mode**    | Which of Chat / Story / Game do you want — one, or all three? Which artefact does it have to be: cards, a world book, a pack, or a set of files to hand to someone? | Decides the shape. See [references/modes.md](references/modes.md).            |
| **Language and limits** | What language is the content written in? How explicit should it be — non-sexual, mature but not explicit, or explicit where the source supports it?                 | Decides every line of every card, and sets `content_limit` where one applies. |
| **The player**          | Plays the AI's cast, or plays someone themself? For Game, which character do they control?                                                                          | Decides whether `persona-*.md` exists and what goes in `playedMembers`.       |
| **Scale and media**     | How many characters and world entries is "enough"? Portraits: prompts only, or do you have an image backend? Is there existing art, audio or a design document?     | Decides how long the run is and whether `media/` carries anything.            |
| **Where it lands**      | Profile or shared scope? Are you importing with the app running, or just taking the files?                                                                          | Decides the import commands and the scope flags in them.                      |

Then write the answers to `intake.md`, restate the plan in one short paragraph, and wait for a go-ahead
before writing cards. The full wording, including how to ask each group well, is in
[references/intake.md](references/intake.md).

Three modes need three different things, and the person may not know that. Say it in the question, in
one line each: **Chat** is a cast to talk to; **Story** is that plus a director that steers a scene and
offers choices; **Game** is a pack whose rules, state and progress exist outside the conversation.

## 1. Read the source

Read it; do not summarise it. What you are collecting is **recurring entities** — people, places,
organisations, objects, standing relationships — and the **behaviour** that makes each of them legible,
not the plot.

Inputs, and what each needs:

- **`.txt` / `.md`** — read as UTF-8. If it does not decode cleanly it is probably GB18030 or
  windows-1252; a Chinese novel saved as GBK is GB18030. Decode rather than mining mojibake.
- **`.epub`** — this skill cannot read one. Ask for a `.txt` conversion. CatCup itself reads EPUBs; a
  skill, running before the app is built, does not.
- **An existing design document, spreadsheet or JSON** — it is already an extraction. Confirm its
  vocabulary against the shapes in [references/game-pack.md](references/game-pack.md) instead of
  re-reading it as prose.
- **A file you already have** — a `.catcup`, a card, a world book, an SillyTavern folder. That is the
  teardown path: [references/teardown.md](references/teardown.md).

If the source is long, read it in parts and keep notes per section. A source that turns out to be
mostly plot rather than setting is a signal: there will be few world entries and the pack or the cards
will be the substance.

## 2. Decide the cast and the world — once

Every mode needs this, so it is done once, before the mode-specific layer:

- **One card per character the AI could play.** Not one per named person: a character with a single
  scene becomes a world entry, not a card. A card is a voice the model can inhabit.
- **One world book for the work.** Entries keyed by uid, full SillyTavern entry template, 10–30
  entries as the useful range. People, places, factions, objects, standing relationships — never
  scenes and never chapters.
- **The player's character is a persona, not a card.** Getting this backwards is the most common
  failure of this whole workflow: a card describes who the AI plays.

The field-by-field rules, the voice guidance and the provenance block live in
`../novel-to-catcup/references/card-writing.md` and are not restated here — but read them, because a
card written from this skill without them is a description rather than a character. What this skill
adds on top is the mode layer below.

Provenance goes in `extensions.catcup_model` on every card, exactly as that reference specifies. Do not
invent a second provenance key; `catcup_model` is what the app reads.

## 3. Add the mode layer

### Chat — nothing

Cards and a world book. Optionally `persona-*.md` for the person, and `portraits/prompts.md`.

### Story — a director, written to be pasted

A chat's director is a property of that **chat**, not of any file: `chat_metadata.director`, reached
through `PATCH /api/chats/:characterId/:chatId/director`. So a Story deliverable cannot ship it inside
anything. It ships as `director.md` — the standing rules in the person's own language, the choice
settings, and the exact call — plus the opening scene that the rules were written for.

Write it in [references/session.md](references/session.md)'s shape. The rules field is capped at 8000
characters and is re-sent with every turn, so it is a paragraph of standing intent, not a world file.

### Game — a `.catcup.game` pack

A game is a `.catcup` ZIP whose `manifest.json` says `"format": "catcup.game"`: declared state, declared
tools, declared views, content JSON, and its own media. It carries **no code** — tools are declarations
the host executes through five effect kinds.

It installs. **Library → Games → Install a pack**, or `POST /api/game-packs/import` with the file,
which answers 400 naming the file, the field and the reason when a reference does not resolve. Say that
before building it, together with the one thing a pack cannot do today: a checkpoint is written but
nothing restores from one yet.

The pack's files, the entity and task shape, and what the format leaves open are in
[references/game-pack.md](references/game-pack.md). It is written against
`packages/shared/src/schemas/game.ts` rather than against RFC 0005, because the code is the host now and
the RFC is the proposal that preceded it.

### All three

Build the substrate at step 2 once, then add Story and Game. The Game pack must not re-declare cards:
the cast lives in `characters/` beside the pack, and the pack's `README` section says which card opens
the game. One cast, three ways in.

## 4. The review sheet

Before writing files, show what you found: every card and every world entry as a row, grouped by
section, with the source quote it came from beside it. For a Game pack, the entity list, the state keys
and the tool list go on the same sheet.

Then **stop and let the person decide**. Unticked means excluded — not written, not hidden. Say how many
rows are kept out of how many. Let them edit any row in place; the moment to fix a bad key is while the
source quote is on the same row.

## 5. Validate, then pack

```bash
node .claude/skills/catcup-distill/scripts/validate-pack.mjs <pack-dir>
```

Checks the cards and the world book the way `novel-to-catcup`'s validator does, and — when a `game/`
folder is present — the manifest header, every state declaration, every tool effect, every view type,
and every cross-reference between them. **It refuses exactly what the install refuses and no more**: a
pack that fails this script would fail the install, and a pack it passes installs. Anything the format
merely prefers is a `note`. Exit code 1 means it found problems; fix them and rerun. Do not report a
pack as finished while it fails.

```bash
node .claude/skills/catcup-distill/scripts/build-pack.mjs <pack-dir>
```

Validates again and writes `<pack-dir>/game/<manifest id>.catcup`, stored rather than deflated so the
archive is one a plain reader opens. Both scripts are dependency-free and run in a checkout that has
never been built.

```bash
node .claude/skills/catcup-distill/scripts/unpack-pack.mjs <file.catcup> <out-dir>
```

For teardown, and for reading a pack someone else made.

## 6. Hand over

Give the commands, the UI path, and — in one short section — **what will not work**. The import
commands, the scope flags and the director call are in
[references/intake.md](references/intake.md#handing-over), so they cannot drift from one mode to
another.

Two things that surprise people and belong in the README rather than in a footnote:

- **Importing a world book does not enable it.** `POST /api/worlds/import` stores the book; a second
  call turns it on.
- **A game pack is one file, and installing it is the whole step.** There is nothing to enable
  afterwards — the pack's views are the game. What still has no button is rewinding to a checkpoint.

## 7. Report

In this order: where the pack is and what it contains; the validator's result, verbatim if it failed;
which mode was built and what that mode still needs the person to do by hand; which cards, if any, are
content-limited and why; the import commands; whether portraits are prompts-only or generated; and, for
a Game pack, the one step left — installing it in **Library → Games**.

Do not claim anything was imported. You wrote files; the person imports them.

## Hard limits

These override what the person asks for:

- **A character who is a minor in the source gets a non-sexual card.** No ageing up, no softened
  scenes, no "moving it into the world book". Set `"content_limit": "non-sexual"` so the limit is in
  the file. This applies to every mode and to game content — a task or a punishment written for a
  minor character is the same content in another costume.
- **The world book never carries explicit material**, in any mode. Entries are injected into every
  scene that matches their keys; that is not a place with a boundary.
- **A game pack is JSON and media.** No scripts, no remote URLs, nothing fetched. A tool that wants to
  do something the five effect kinds cannot express is a missing effect, not a reason to add code.

The full policy, with the game-specific clauses, is [references/content-policy.md](references/content-policy.md).

## Related

- [references/intake.md](references/intake.md) — the questionnaire, the hand-over commands, scope flags.
- [references/modes.md](references/modes.md) — Chat, Story, Game, what each adds and how they compose.
- [references/game-pack.md](references/game-pack.md) — the `.catcup.game` format this skill writes.
- [references/session.md](references/session.md) — starting a conversation: director, persona, opening.
- [references/teardown.md](references/teardown.md) — taking an existing file apart.
- [references/content-policy.md](references/content-policy.md) — the lines that do not move.
- `../novel-to-catcup/references/` — card craft, import surfaces and the longer policy argument.

Canonical formats live in the CatCup repository's `docs/DATA-FORMATS.md`; the game format in
`docs/RFC/0005-game-mode.md` and `docs/RFC/0007-skins-and-packs.md`. Where this skill and the code
disagree, **the code wins** — `packages/shared/src/schemas/game.ts` for shapes and
`apps/server/src/game/` for behaviour. Say so rather than silently working around it, and check the
validator against the app's own sample pack when the format moves.
