# RFC 0008 — Game pack hardening: the gaps a real pack found

- **Issues:** [#242](https://github.com/BerryUIKI/CatCup-Tavern/issues/242) … [#256](https://github.com/BerryUIKI/CatCup-Tavern/issues/256)
- **Status:** Accepted 2026-12-07 (direction approved by the maintainer)
- **Touches:** `packages/shared/src/schemas/game.ts`, `apps/server/src/game/`, `apps/server/src/routes/`, `apps/server/src/storage/`, `apps/web/src/components/game/`, `apps/web/src/store/`, `docs/`, `CHANGELOG.md`

## The problem

RFC 0005 shipped six slices of game mode to 0.6.6, and a real commercial-scale pack (509 entities,
940 tasks, one picture per entity) was built against them and **did play to the end** — 940/940 tasks,
zero locked entities. But it reached the end only by working around the host three times outside the
pack: a build step to fill text the format could not interpolate, fake entities to stand in for
conditions the format could not express, and hand-written character cards the pack had nowhere to
hold.

Every one of those workarounds is a specification gap, not a content problem. With one author and one
pack in the world, the cheapest moment to close them is now, before a second author has to rediscover
each one.

This RFC is downstream of RFC 0005 and does not redesign it. It does three things the first release
did not: **stops silent failures**, **lets the model actually play**, and **raises the modelling
ceiling** — then adds the interface work (the mode switch and, later, pack cards plus a composer) that
turn a plugin host into a game.

## What the real pack found

Each item below was met in a real attempt to build a pack, not by reading the code. The verification
against this build is in the issue for it; a summary:

| Symptom                                        | Root cause                                                                                    | Severity        |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------- | --------------- |
| A multi-step task is impossible to finish      | `composite` has no finish control, and its children are refused until it is done — a deadlock | **blocks play** |
| A locked final exam opens on day one           | `requires` is read only on entities; a task-level `requires` installs and does nothing        | **silent**      |
| Task prompts are placeholder tokens            | `$name` is substituted in effects only; `label`/`prompt`/`steps` are literal                  | author cost     |
| A 30-minute task cannot survive a reload       | the clock, counter and step live in component state                                           | **blocks play** |
| The model awards the same reward twice         | the prompt carries the tools, never the state                                                 | **silent**      |
| A refused action looks like a success          | the rejection is in the trace only; nothing renders `extra.game`                              | **silent**      |
| A wrong `task.audio` id fails only when played | `task.audio` is never cross-checked against the media index                                   | **silent**      |
| A "schedule" is a lock list                    | no completion carries a timestamp                                                             | author cost     |

## Part 1 — Stop silent failures

### 1.1 `composite` must complete

A `composite` runs its children. Today the runner draws children and no parent control
(`TaskRunner.tsx`), while `taskRefusal` refuses a child until its ancestor is done. The two rules
compose into a deadlock.

**Decision — cascade.** When the last child of a composite is recorded, record the parent in the same
state write. A composite is done exactly when its children are. (The alternative — removing the kind —
is rejected because it makes already-authored packs fail to install.)

### 1.2 A field the host does not read must be visible at install

Unknown fields are preserved (the compatibility promise) but are also silent. The author learned this
by putting `requires` on a task.

**Decision — a note, not a refusal.** At install, for entities, tasks, views and the manifest, report
every key outside the known set in the review sheet with `file` + `path`, the same shape `PackProblem`
already uses. The `catcup-distill` validator gets the same whitelist.

### 1.3 `task.audio` and directive media are cross-checked

Every `media` id is checked (`entity.media`, `effect.asset`) but `task.audio` is not, and a directive
does not check the asset's declared `type`. Both join `resolveGame`. A `picture` directive must name an
`image`; `audio` must name `audio`.

### 1.4 A refused block is visible to the player

`extra.game` is stored per message and read by no one. Render a restrained marker — one caption line,
or a small collapsible row — when a turn's block was refused. The player must know when the world did
not change.

### 1.5 A CI fixture per task kind

One fixture pack, all seven task kinds, a route-level test that installs it, creates a save, completes
every task and asserts `completed` holds every id. This is the gate that catches 1.1, 1.4's server half
and any future "declarable but unsatisfiable" kind at once.

## Part 2 — Let the model play

### 2.1 The state line

RFC 0005 describes the partner's job as "read a state line, talk in character, call one of the tools".
Only two of the three exist. Before `actionInstruction`, on `send` only, append a compact summary built
from `state.json`: each **labelled** key with its current value (and range), plus the tasks unlocked and
not yet done. Bounded so it stays a handful of lines.

This is the difference between a model that plays the game and one that performs beside it.

## Part 3 — Raise the modelling ceiling

### 3.1 `when` — conditions evaluated against state

Add an optional `when` to **entities and tasks**:

```jsonc
{ "when": [{ "key": "credits",  "op": ">=", "value": 100 }] }
{ "when": [{ "key": "standing", "op": "==", "value": "probation" }] }
{ "when": [{ "key": "owned",    "op": "has", "value": "CAGE_S" }] }
```

Operators: `==`, `!=`, `>=`, `<=`, `has`, `not has`. Evaluated on read — the bundle already carries
state and declarations. An unknown key or operator is refused at install with `file` + `path`. A locked
item names its unmet condition the way it names an unmet task today.

`requires` (task ids) stays and composes: an entity is open when `requires` is satisfied **and** every
`when` clause is true.

### 3.2 `$key` interpolation in rendered text

`$key` in `label`, `prompt`, `steps` and `description` is substituted at render time from state and the
pack's declared constants. An unknown `$name` renders literally, so text never disappears.

### 3.3 In-progress tasks persist on the save

`inProgress: { taskId, startedAt, count, step }` on the save. The runner restores it on mount; every
kind except `instant` resumes. The server keeps the duration floor (`startedAt` is checked there, not
trusted from the client).

### 3.4 Completion timestamps

Record each completion with a timestamp (append-only). This is the data source `schedule`, streaks and
fatigue need — and it is why `schedule` is currently a lock list.

## Part 4 — Interface: two modes, then a game with a voice

### 4.1 A real mode switch

The rail's three tabs read as peers; Games is a different world. Make the family explicit while keeping
one-level navigation: the rail becomes **[Library] [Games]**, and inside Library the Characters/Groups
split stays. The switch sits at the top of the rail, clear of the desktop drag strip (the literal
top-left corner is the window drag region). Switching keeps each side's selection.

This is a deliberate amendment to RFC 0005's "no global mode switch": the 0.6.x shell made Games a
whole separate surface, so the promise now needs an entrance that says so.

### 4.2 Pack character cards, then a composer

`manifest.characters: ["characters/*.json"]` installs cards into the **pack's own scope** (not the
profile library), validates them with the same `file` + `field` refusal, and removes them on uninstall.
`entity.character: "CAST_ZOEY"` then lets a detail view open a conversation.

Only then: when Game is its own mode, **view on the left, conversation on the right**, so a pack's cast
can be talked to in place. Hard invariant — a pack still completes with **no provider**; the composer
is additive.

## Part 5 — Tooling

- The distill skill's validator is generated from the shared schema instead of re-writing it by hand.
- A card import failure names the card and the field path, matching `PackProblem`.
- Archive limits are already 512 / 256 MB (landed in #213); the skill's scripts read the numbers rather
  than copying them.

## The format-version question

None of the additions change what an existing field means:

- `when`, `characters`, `entity.character`, `inProgress`, `$key` text and completion timestamps are
  **new optional fields** → a minor change under RFC 0005's rule; `formatVersion` stays **1**.
- The `composite` cascade changes **behaviour**, not the file. It is a bug fix, not a version bump.

Decision: **all of it lands without raising `formatVersion`.** The only real pack in existence is the
maintainer's, and raising the version would re-stamp every pack for no compatibility gain. The
`composite` fix still needs a CHANGELOG line and a note in `docs/LIMITATIONS.md`, because a pack that
was stuck now plays.

## Sequencing

Each band is a release-shaped group of PRs; within a band, PRs are one concern each.

| Band                            | What                                                                                          | Issues                       | Why here                                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **P0 — stop the bleeding**      | `composite` cascade · unknown-field notes · task-kind CI fixture                              | #242, #244, #247             | These are silently wrong in the build people are using today                                                   |
| **P1 — the model plays**        | state line · refused-block marker                                                             | #245, #243                   | Highest gameplay impact per line; unblocks every "the AI is just performing" complaint                         |
| **P2 — the author can model**   | `when` · `$key` text                                                                          | #246, #248                   | The ceiling on what a pack can express; `when` is the biggest lever                                            |
| **P3 — progress is real**       | in-progress persistence · completion timestamps                                               | #249, #250                   | A timer and a counter must survive a reload; timestamps make `schedule` a schedule                             |
| **P4 — the two front-end asks** | mode switch · developer panel (State tab reuses the trace)                                    | #251, #170                   | The switch is the "red box" ask; it lands after the engine stops failing so it does not open onto a stuck door |
| **P5 — a game with a voice**    | pack cards · game composer · media cross-check · card import errors · validator single-source | #252, #253, #254, #255, #256 | Larger, and each depends on the layer below it                                                                 |

Rollback (RFC 0005 slice 8) is a prerequisite for the developer panel's editable State tab and stays
where it is in M6's own sequencing — it is not re-scoped here.

## Acceptance criteria

### Stop silent failures

- [ ] A composite whose children are all done is itself done, in one state write; a child is no longer refused forever.
- [x] The all-kinds fixture completes every task and `completed.size == taskCount`.
- [ ] Installing a pack with an unknown key on a task or entity reports it with `file` + `path`, and still installs.
- [ ] `task.audio` naming an undeclared id, and a `picture` directive naming an audio asset, are refused at install.

### The model plays

- [x] A bound chat's prompt contains the labelled state and the open-but-undone tasks, on `send` only.
- [x] A refused turn shows the player that nothing changed, on the stored message.

### The author can model

- [x] An entity with `when: [{ credits >= 100 }]` is locked below 100 and opens at 100, with no fake task.
- [x] `$duration` in a task prompt renders the value; an unknown `$x` renders literally.

### Progress

- [x] A `duration` task half-run survives a reload and resumes; the server still enforces the floor.
- [ ] A completion carries a timestamp and `schedule` reads it.

### Interface

- [ ] Switching to Games and back keeps the previous conversation selected.
- [ ] A pack's card can be imported from inside the pack, is scoped to the pack, and leaves with it.

### Docs

- [ ] `docs/DATA-FORMATS.md`, `docs/API.md`, `docs/LIMITATIONS.md`, `docs/DESIGN.md`, `docs/MILESTONES.md` and `CHANGELOG.md` updated in the same change as each item.

## Open questions

1. **Does the state line include every labelled key, or only the ones the current pack's tools can change?** Leaning every labelled key: the set is small and the whole point is that the model stops guessing.
2. **Does a `when`-locked item show its condition, or only "locked"?** Leaning show it, matching "a locked thing is read, not pressed" in DESIGN.md.
3. **Should `inProgress` be one record per save or a map of task id to record?** Leaning one — a person runs one task at a time and a map invites two clocks.

## Relationships

- **RFC 0005** — game mode. This RFC closes the gaps the first release left and does not change its architecture; the mode switch in §4.1 amends its "no global mode switch" line, with the reason above.
- **RFC 0006** — workspaces. Its developer panel's State tab depends on rollback, which stays on M6's timeline.
- **RFC 0007** — the `.catcup` container. `manifest.characters` uses the container as-is.
