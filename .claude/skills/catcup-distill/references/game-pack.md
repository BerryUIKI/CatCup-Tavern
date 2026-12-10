# The `.catcup.game` pack this skill writes

RFC 0005 owns what a game **is** — three modes, two switches, five effect kinds, nine view types,
sentinel actions. RFC 0007 owns the **container** and the shared manifest header. This page is the
narrower thing neither settles: the exact files, the entity shape, and the conventions this skill
follows where the RFCs leave a field open.

**Everything here is checked against the code, not against the RFCs** — `apps/server` is the host now,
so where an RFC and a schema disagree the schema wins. The shapes below are
`packages/shared/src/schemas/game.ts`; the cross-references are `apps/server/src/game/resolve.ts`; the
version gate is `apps/server/src/game/engine.ts`. `scripts/validate-pack.mjs` implements the same
checks offline, and a test in `apps/server` runs it over the app's own sample pack and requires zero
problems — so a pack this page describes and the validator accepts is a pack the app installs.

## What a pack is

```
my-game.catcup            a ZIP, the same container every CatCup file uses
├─ manifest.json
├─ state.json             state keys, types and defaults
├─ tools.json             the primitives the pack uses
├─ views.json             which host views to render, with what content
├─ content/*.json         entities: classes, courses, items, clubs, punishments …
└─ media/
   ├─ index.json          every asset by id, type and path
   └─ images/  audio/  fonts/
```

Archive limits, from `apps/server/src/packs/archive.ts`: **512 entries, 25 MB per entry, 256 MB in
total, 400-character paths, no absolute paths, no `..`**. `manifest.json` is read alone and first,
under a 10 MB cap.

**No code, ever.** No JavaScript, no WASM, no eval, no sandbox. Tools are declarations the host executes
through five effect kinds. A tool that wants to do something the effects cannot express is a missing
effect, not a reason to add code.

## The wrapped files

`state.json`, `tools.json`, `views.json` and every content file are objects with a header and one
payload key. The header is not decoration — the host validates it, and reading the file as if it were a
bare map is the mistake that made an earlier validator report 369 problems on a working pack:

```jsonc
{ "format": "catcup.gameState", "formatVersion": 1, "keys": { … } }
{ "format": "catcup.gameTools", "formatVersion": 1, "tools": { … } }
{ "format": "catcup.gameViews", "formatVersion": 1, "mainView": "subjects", "views": { … } }
{ "format": "catcup.gameContent", "formatVersion": 1, "kind": "subject", "entities": [ … ] }
```

`formatVersion` is the compatibility contract. Write `1`. A newer host reads it; an older one refuses it
naming both versions.

## `manifest.json`

```jsonc
{
    "format": "catcup.game",
    "formatVersion": 1,
    "id": "lantern-hall",
    "name": "Lantern Hall",
    "version": "1.0.0",
    "namespace": "lh",
    "engine": { "min": "0.6.0" },
    "author": "<the person's name, or empty>",
    "license": "private",
    "description": "One line, shown in the library.",
    "state": "state.json",
    "tools": "tools.json",
    "views": "views.json",
    "content": ["content/classes.json", "content/items.json"],
    "media": "media/index.json"
}
```

Rules that matter when writing one:

- **`namespace`** is 1–32 lowercase letters, digits, `_` or `-`, starting with a letter
  (`GAME_NAMESPACE_PATTERN`). It prefixes every state key a save stores, so two packs cannot collide.
- **`id`** is the folder name you get on install. Lowercase kebab-case, unique.
- **`engine.min`** is optional. Written, it is checked at install and a pack needing a newer host is
  refused with both versions named; left out, the pack runs anywhere, including a host older than the
  fields it uses. Write it when the pack uses a field from a specific release.
- **`state`** is the only required file path. `tools`, `views` and `media` are optional; a pack with no
  `views` still opens, on a fallback list over its first content file.
- **Unknown fields are preserved.** Do not strip what someone else wrote.

## `state.json` — declared before it is written

```jsonc
{
    "format": "catcup.gameState",
    "formatVersion": 1,
    "keys": {
        "credits": { "type": "integer", "default": 0, "min": 0, "max": 9999, "label": "Credits" },
        "mood": { "type": "enum", "values": ["quiet", "steady", "warm"], "default": "quiet" },
        "completed": { "type": "set", "of": "string", "default": [] },
        "flags": { "type": "record", "of": "boolean", "default": {} }
    }
}
```

The seven types: `integer`, `number`, `string`, `boolean`, `enum`, `set`, `record`. An `enum` needs a
non-empty `values`; a `set` or `record` may name `of` as `string` or `boolean`.

**`default` is optional** — a key without one starts at its type's zero value (`0`, `''`, `false`, `[]`,
`{}`) — but write it, because a save is a file a person reads and `0` next to `credits` is a number
somebody chose.

**Convention — bare keys in the pack, prefixed in the save.** The declaration uses `credits`; the save
holds `lh.credits`. An effect may write either form, and only this pack's own namespace is accepted: a
key `other.credits` is refused, which is what the namespace exists to stop.

Write **few** keys. The reference design this format was drawn from runs on a handful — a currency, a
mood, a completion set — and everything heavy is content and media. A pack with forty state keys is a
pack whose saves nobody can reason about.

**One key does real work: `completed`.** The host reads it, by name, as the set of finished task ids
(`game/tasks.ts`). A pack that declares `"completed": { "type": "set", "of": "string", "default": [] }`
gets progression; a pack without it has no record, so nothing is ever locked and every task is
repeatable.

## `tools.json` — declarations, not code

```jsonc
{
    "format": "catcup.gameTools",
    "formatVersion": 1,
    "tools": {
        "start_timer": {
            "description": "Put a countdown on screen. Use for anything the player must do for a set time.",
            "params": {
                "seconds": { "type": "integer", "min": 5, "max": 3600 },
                "reason": { "type": "string", "maxLength": 200 }
            },
            "required": ["seconds"],
            "effect": { "kind": "directive", "directive": "timer", "seconds": "$seconds" }
        },
        "add_credits": {
            "description": "Award or deduct credits.",
            "params": { "amount": { "type": "integer", "min": -1000, "max": 1000 } },
            "required": ["amount"],
            "effect": { "kind": "state", "key": "credits", "op": "add", "by": "$amount" }
        },
        "pick_one": {
            "description": "Choose one option at random. The result is final.",
            "params": {},
            "required": [],
            "effect": {
                "kind": "random",
                "from": "Steady work.; Better than last time.; You did not waver.",
                "separator": ";"
            }
        }
    }
}
```

A parameter's `type` is `integer`, `number`, `string` or `boolean`, with optional `min`, `max`,
`maxLength` and `values`. `required` is a list of parameter names. A tool may also carry
`"completes": "<task id>"` when satisfying the rule is how that task gets done.

The five effect kinds:

| Kind        | What it does                                                                |
| ----------- | --------------------------------------------------------------------------- |
| `state`     | `add`, `set` or `toggle` a declared key; `add` clamps to the declared range |
| `list`      | `append` or `remove` a member of a declared `set`                           |
| `directive` | Emit a UI directive: `timer`, `picture`, `audio` or `feed`                  |
| `random`    | Pick from a `separator`-split list server-side; the result is final         |
| `dismiss`   | End the running task, applying its `cost` — a list of effects               |

Field names in an effect are exact, and three of them are easy to get wrong:

- a `directive`'s media id goes in **`asset`**, not `media` (that field belongs to views);
- a `state` effect's number for `add` goes in **`by`**, and its literal for `set` in **`value`**;
- `random` takes **`from`** and an optional **`separator`**, which defaults to `;`.

`$name` anywhere a value is expected takes the tool's parameter of that name. Only a tool's effect may
use one: a **task's** effects are literal, and a `$name` in `onComplete` is refused the first time that
task completes rather than at install.

Rules that keep a tool list usable by a model:

- **Four to eight tools.** The reference design warns that a partner written without its tool block
  "talks a good game and nothing happens on screen" — and the reverse is just as true: a tool the model
  cannot choose between reliably is a tool that never fires.
- **`description` is written for the model, not for the person.** Say when to use it, in one sentence.
- **A `string` parameter plus a `separator`** is how a list travels through one field.

## `views.json` — the host renders, the pack points

```jsonc
{
    "format": "catcup.gameViews",
    "formatVersion": 1,
    "mainView": "classes",
    "views": {
        "classes": {
            "view": "entity_list",
            "title": "Classes",
            "source": "content/classes.json",
            "groupBy": "tier",
            "detail": "class-detail"
        },
        "class-detail": { "view": "entity_detail", "media": "image", "taskRunner": "task-runner" },
        "task-runner": { "view": "task_runner" },
        "progress": { "view": "progress", "grades": ["class"] }
    }
}
```

**The field is `view`, not `type`.** That is deliberate in the schema: a reader scanning a file for
"what kind of thing is this" finds exactly one answer per file, and calling it `view` keeps it from
colliding with the manifest's `format`.

Nine view types, and a pack chooses among them rather than inventing one:

`entity_list` · `entity_detail` · `task_runner` · `schedule` · `progress` · `gallery` · `wardrobe` ·
`meter` · `feed`

Per-type fields: `entity_list` takes `source` and `groupBy`; `entity_detail` takes
`media: "image" | "none"` and `taskRunner`; `gallery` and `wardrobe` take `media` as a **list of ids**;
`progress` takes `grades`; `meter` takes `keys`; `feed` takes `seconds`. A view's `source` must be one
of `manifest.content`'s paths — the host refuses one that is not.

**Convention — a `mainView`.** The host opens on the first view when `mainView` is absent, so this
skill always names one, and names a `task_runner` view that `entity_detail` views point at, so the
entry point is predictable rather than "whatever came first in the object".

## Content entities

`content/*.json` holds entities — classes, courses, punishments, items, clubs — as
`{ "entities": [ … ] }`. `gameEntitySchema` fixes these fields:

```jsonc
{
    "format": "catcup.gameContent",
    "formatVersion": 1,
    "kind": "class",
    "entities": [
        {
            "id": "basics-1",
            "name": "Lights and shadows",
            "tier": 1,
            "description": "Self-contained prose. The reader has not read the source.",
            "requires": ["basics-0-practice"],
            "media": "class-basics-1",
            "tags": ["foundation"],
            "tasks": [
                {
                    "id": "basics-1-practice",
                    "kind": "timed",
                    "label": "Practise for five minutes",
                    "prompt": "Hold the pose until the timer runs out.",
                    "seconds": 300,
                    "onComplete": [{ "kind": "state", "key": "credits", "op": "add", "by": 5 }],
                    "dismissCost": [{ "kind": "state", "key": "streak", "op": "set", "value": 0 }]
                }
            ]
        }
    ]
}
```

| Field         | Required | What it is                                                                                  |
| ------------- | -------- | ------------------------------------------------------------------------------------------- |
| `id`          | yes      | Unique **within the pack**. Bare (no namespace) — the host prefixes it, as with state keys. |
| `name`        | yes      | What the list and detail views show.                                                        |
| `description` | no       | Self-contained; someone who never read the source has to be able to act on it.              |
| `tier`        | no       | The grouping key `entity_list` sorts on. A number, or a short label.                        |
| `requires`    | no       | **Task ids**, not entity ids — an entity unlocks when every task here is completed.         |
| `media`       | no       | A media **id** from `media/index.json`, never a path.                                       |
| `tags`        | no       | Free labels, for a filter you write into `views.json` later.                                |
| `tasks`       | no       | The things the player can do here. **This field is `tasks`; there is no `actions`.**        |

**`requires` names tasks.** The host checks it against the task map, so an entity that requires
`"basics-0"` (an entity id) installs and then reports `"basics-0" is not a task in this pack` for the
life of the save. Require the task that proves the prerequisite was done.

Entities and tasks can also declare `"when": [{ "key": "credits", "op": ">=", "value": 100 }]`.
All conditions must hold alongside the entity's `requires`. Tasks inherit conditions from the entity
and their parent tasks. Keys are bare names from `state.json`; see the
[operator and type table](../../../../docs/DATA-FORMATS.md#unlock-conditions). Omit `when` for no state gate.

### A task

`gameTaskSchema`, one per thing the player does:

| Field         | Required | What it is                                                                         |
| ------------- | -------- | ---------------------------------------------------------------------------------- |
| `id`          | yes      | Unique across the pack, because `requires` and `completed` name it.                |
| `kind`        | yes      | One of the seven below.                                                            |
| `label`       | yes      | The button text.                                                                   |
| `prompt`      | no       | What to tell the player while it runs.                                             |
| `seconds`     | no       | `duration` (stay with it) and `timed` (a deadline). The server enforces the floor. |
| `steps`       | no       | `sequence`: the steps, confirmed one at a time.                                    |
| `bpm`/`beats` | no       | `rhythm`: tempo and how many beats.                                                |
| `audio`       | no       | `rhythm`: a media id to play.                                                      |
| `count`       | no       | `counter`: how many repetitions.                                                   |
| `children`    | no       | `composite`: the tasks it runs, in order.                                          |
| `onComplete`  | no       | Effects applied when it completes — the same five kinds as a tool, but literal.    |
| `dismissCost` | no       | Effects applied when the player dismisses it instead.                              |

Seven kinds: `instant`, `duration`, `timed`, `sequence`, `rhythm`, `counter`, `composite`.

**Text is a template.** `label`, `prompt` and `steps` — and an entity's `name` and `description` —
render `$name` against the save when they are shown, so write "Hold for $duration seconds" on forty
practices of different lengths instead of forty sentences. Inside a task, `$seconds`/`$duration`,
`$count`/`$times`, `$bpm` and `$beats` read its own fields; anything else is a bare state key, which is
how a fixed string is spelled too — declare it with a `default` and never write it. A name nothing
declares is shown as written, so a typo is visible rather than silent, but check it before shipping.
See [Text templates](../../../../docs/DATA-FORMATS.md#text-templates).

**Convention — one file per kind.** `content/classes.json`, `content/items.json`. `kind` at the top of
the file names what the file holds; it is the group title a list view can show.

## `media/index.json`

```jsonc
{
    "media": {
        "class-basics-1": { "type": "image", "path": "media/images/basics-1.webp", "width": 512, "height": 768 },
        "chime": { "type": "audio", "path": "media/audio/chime.ogg", "seconds": 2.4 },
        "display": { "type": "font", "path": "media/fonts/display.woff2", "family": "Lantern" }
    }
}
```

Three types — `image`, `audio`, `font` — because those are the three the host renders, served by
extension from this list: `png jpg jpeg webp gif avif svg ogg mp3 wav flac woff2`. Every id is verified
present **at install**, so a missing file fails the install rather than the first task that needed it.
Paths are **archive-relative** — `media/posture.png`, from the pack root, which is where
`manifest.json` sits. The served set is the index, not the folder: a file dropped in by hand is not a
way in.

If the person has no art, write an empty index and no `media` references. A pack with no media is a
valid pack; a pack with a broken reference is not.

## Scale

The working target for one sitting is **3–5 views, 20–40 entities, one progress path with an end**. Past
that a pack stops being reviewable and the sheet stops doing its job — split it, or build the spine
first and fill it in a second pass.

A pack that can be walked from the first entity to a completing one is worth more than a pack that is
twice the size and cannot be walked at all. That walk is what the review sheet demonstrates.

## What the RFCs leave open, and what this skill does about it

| Open                                          | This skill                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------------ |
| Bare vs prefixed keys in the pack's own files | Bare in the pack, prefixed in the save.                                              |
| A default view                                | `mainView`, plus a `task_runner` view that `entity_detail` points at.                |
| Naming a content file's kind                  | `kind` at the top of the file, one file per kind.                                    |
| Where the cast lives                          | Outside the pack, in `characters/` beside it — the manifest has no place for a card. |
| How a chat joins the game                     | `chat_metadata.game.gameId`; the README names the save's game id.                    |
| A pack's own skin                             | RFC 0007 allows `skins/*.catcup` with `scope: "surface"`. This skill writes none.    |

## What the host does with it

Say this in the README, because it is what the person is about to see:

- **Install** through **Library → Games → Install a pack**, or `POST /api/game-packs/import` with the
  file. The install writes nothing until every reference in the pack has resolved, so a refusal leaves
  the previously installed version untouched. A second package for an installed id is refused unless
  the request says `?replace=1`.
- **Media** is served read-only from that install, by the ids the index declares.
- **Every state write is validated** against its declaration — a pack cannot produce a value its own
  `state.json` would refuse.
- **The views** are drawn by the host; the pack chooses which and what they read.
- **The model** changes state through a sentinel block it writes into its reply, which the host strips
  before showing or storing the text:

```
<<<ACTION>>>
start_timer seconds=300 reason="stay with it"
add_credits amount=5
<<<END>>>
```

That is the director's shipped format, chosen because a streamed reply truncates: every complete line
before the cut is still valid, and a malformed block means "no actions this turn" rather than losing
the turn. One bad line rejects the whole block — a half-applied turn is worse than an ignored one.

**Not there yet:** restoring from a checkpoint (they are listed, nothing rewinds to one), authoring a
pack inside the app, and the wider developer panel. The last turn's proposals, refusals and state diff
are on **Tools → Trace** in a bound chat.
