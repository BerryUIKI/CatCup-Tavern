# The `.catcup.game` pack this skill writes

RFC 0005 owns what a game **is** — three modes, two switches, five effect kinds, nine view types,
sentinel actions. RFC 0007 owns the **container** and the shared manifest header. This page is the
narrower thing neither settles: the exact files, the entity shape, and the conventions this skill
follows where the RFCs leave a field open.

**Everything marked "convention" is this skill's choice, not the format's.** A host written against the
RFCs may disagree, and when M6 lands the code wins. The pack's `README` says which fields are
conventions so the person knows what to expect.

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
   ├─ images/  audio/  fonts/
```

Archive limits, unchanged from the app's own reader: **200 entries, 25 MB per entry, 60 MB in total,
400-character paths, no absolute paths, no `..`**. `manifest.json` is read alone and first, under a
10 MB cap.

**No code, ever.** No JavaScript, no WASM, no eval, no sandbox. Tools are declarations the host executes
through five effect kinds. A tool that wants to do something the effects cannot express is a missing
effect, not a reason to add code.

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
    "state": "state.json",
    "tools": "tools.json",
    "views": "views.json",
    "content": ["content/classes.json", "content/items.json"],
    "media": "media/index.json"
}
```

Rules that matter when writing one:

- **`formatVersion` is the contract.** Write `1`. A newer host reads it; an older one refuses it naming
  both versions.
- **`engine.min`** is checked at install. `0.6.0` is the first release RFC 0007 schedules the host for;
  writing it means an older build refuses the pack with a reason rather than failing inside a view.
- **`namespace`** is a short lowercase token, letters and digits only. It prefixes every state key and
  content id, so two packs cannot collide.
- **`id`** is the file name you get on install. Lowercase kebab-case, unique.
- **Unknown fields are preserved.** Do not strip what someone else wrote.

## `state.json` — declared before it is written

```jsonc
{
    "credits": { "type": "integer", "default": 0, "min": 0 },
    "standing": { "type": "enum", "values": ["unknown", "noticed", "trusted"], "default": "unknown" },
    "completed": { "type": "set", "of": "string", "default": [] },
    "flags": { "type": "record", "of": "boolean", "default": {} }
}
```

The seven types: `integer`, `number`, `string`, `boolean`, `enum`, `set`, `record`.

**Convention — bare keys in the pack, prefixed in the save.** RFC 0007 says a state key must carry its
namespace or be refused, and its own example writes `credits` bare. This skill reads that as: the
pack's own declaration files use **bare** keys, which the host resolves inside the pack's namespace; a
**save** (`state.json` under `games/<id>/`) is where the prefixed key `lh.credits` appears. If M6 lands
the other way, the only thing to change is the two files, not any content.

Every key is declared because a save is a file a person can read and a pack can be migrated against.
A key with no declaration is a key no future version can safely change.

Write **few** keys. The reference design this format was drawn from runs on a handful — a currency, a
mood, a completion set — and everything heavy is content and media. A pack with forty state keys is a
pack whose saves nobody can reason about.

## `tools.json` — declarations, not code

```jsonc
{
    "start_timer": {
        "description": "Put a countdown on screen. Use for anything the player must do for a set time.",
        "params": {
            "seconds": { "type": "integer", "min": 5, "max": 3600 },
            "reason": { "type": "string", "max": 200 }
        },
        "required": ["seconds"],
        "effect": { "kind": "directive", "directive": "timer" }
    },
    "add_credits": {
        "description": "Award or deduct credits.",
        "params": { "amount": { "type": "integer", "min": -1000, "max": 1000 } },
        "required": ["amount"],
        "effect": { "kind": "state", "key": "credits", "op": "add", "by": "$amount" }
    },
    "pick_one": {
        "description": "Choose one option at random. The result is final.",
        "params": { "options": { "type": "string", "max": 400 } },
        "required": ["options"],
        "effect": { "kind": "random", "from": "$options", "separator": ";" }
    }
}
```

The five effect kinds:

| Kind        | What it does                                                               |
| ----------- | -------------------------------------------------------------------------- |
| `state`     | Add, set or toggle a namespaced state key, optionally clamped              |
| `list`      | Append to or remove from a namespaced list — goals, punishments, inventory |
| `directive` | Emit a UI directive: a countdown, a picture, an audio clip, a feed         |
| `random`    | Pick from a list server-side; the result is final and shown                |
| `dismiss`   | End the running task, with a cost                                          |

Rules that keep a tool list usable by a model:

- **Four to eight tools.** The reference design warns that a partner written without its tool block
  "talks a good game and nothing happens on screen" — and the reverse is just as true: a tool the model
  cannot choose between reliably is a tool that never fires.
- **`description` is written for the model, not for the person.** Say when to use it, in one sentence.
- **`$param` refers to a parameter** in `effect`; everything else is a literal.
- **A parameter `type` of `string` with a `separator`** is how a list travels through one field.

## `views.json` — the host renders, the pack points

```jsonc
{
    "main": {
        "type": "entity_list",
        "title": "Classes",
        "source": "content/classes.json",
        "groupBy": "tier",
        "detail": "class-detail"
    },
    "class-detail": { "type": "entity_detail", "media": "image", "taskRunner": "task-runner" },
    "task-runner": { "type": "task_runner" },
    "progress": { "type": "progress", "grades": ["class"] }
}
```

Nine view types, and a pack chooses among them rather than inventing one:

`entity_list` · `entity_detail` · `task_runner` · `schedule` · `progress` · `gallery` · `wardrobe` ·
`meter` · `feed`

**Convention — `"main"` and `"task-runner"`.** The RFC does not name a default view. This skill always
writes a view called `main` as the entry point and a `task_runner` view called `task-runner`, and
`entity_detail` views point at the latter, so a host has something predictable to open.

Task kinds the runner implements: `instant`, `duration`, `timed`, `sequence`, `rhythm`, `counter`, and
`composite` (which references other tasks and runs them in order).

## Content entities

RFC 0005 says `content/*.json` holds entities — classes, courses, punishments, items, clubs — and does
not fix their fields. This skill fixes a minimum, on the principle that a cross-reference checker needs
at least something to check.

```jsonc
{
    "entities": [
        {
            "id": "basics-1",
            "name": "Lights and shadows",
            "tier": 1,
            "description": "Self-contained prose. The reader has not read the source.",
            "requires": ["basics-0"],
            "media": "class-basics-1",
            "actions": [
                {
                    "label": "Practise",
                    "task": { "kind": "timed", "seconds": 300, "reason": "Hold it." },
                    "onComplete": [{ "kind": "state", "key": "credits", "op": "add", "by": 5 }]
                }
            ]
        }
    ]
}
```

| Field                  | Required | What it is                                                                                  |
| ---------------------- | -------- | ------------------------------------------------------------------------------------------- |
| `id`                   | yes      | Unique **within the pack**. Bare (no namespace) — the host prefixes it, as with state keys. |
| `name`                 | yes      | What the list and detail views show.                                                        |
| `tier`                 | no       | The grouping key `entity_list` sorts on. A number, or a short label.                        |
| `description`          | yes      | Self-contained; someone who never read the source has to be able to act on it.              |
| `requires`             | no       | Ids of entities that must be complete first. Checked for existence by the validator.        |
| `media`                | no       | A media id from `media/index.json`. Checked for existence.                                  |
| `actions`              | no       | What the player can do with this entity.                                                    |
| `actions[].label`      | yes      | Button text.                                                                                |
| `actions[].task`       | no       | A task the runner draws.                                                                    |
| `actions[].onComplete` | no       | Effects applied when the task finishes — the same five kinds as a tool.                     |

**Convention — `onComplete`.** The RFC says a checkpoint is written by "the request that completed a
task" and never says what completing one _does_. Reusing the five effect kinds is the smallest addition
that makes content progressable at all, and it introduces no new vocabulary. Say so in the README.

**Convention — one file per kind.** `content/classes.json`, `content/items.json`. A file holds
`{ "entities": [ … ] }`. The kind is the file name, so an entity needs no `kind` field.

## `media/index.json`

```jsonc
{
    "media": {
        "class-basics-1": { "type": "image", "path": "images/basics-1.webp", "width": 512, "height": 768 },
        "chime": { "type": "audio", "path": "audio/chime.ogg", "seconds": 2.4 },
        "display": { "type": "font", "path": "fonts/display.woff2", "family": "Lantern" }
    }
}
```

Three types — `image`, `audio`, `font` — because those are the three the host renders. Every id is
verified present **at install**, so a missing file fails the install rather than the first task that
needed it. The served set is the index, not the folder: a file dropped in by hand is not a way in.

If the person has no art, write an empty index and no `media` references. A pack with no media is a
valid pack; a pack with a broken reference is not.

## Scale

The working target for one sitting is **3–5 views, 20–40 entities, one progress path with an end**. Past
that a pack stops being reviewable and the sheet stops doing its job — split it, or build the spine
first and fill it in a second pass.

A pack that can be walked from the first entity to a completing one is worth more than a pack that is
twice the size and cannot be walked at all. That walk is what the review sheet demonstrates.

## What the RFCs leave open, and what this skill does about it

| Open                                          | This skill                                                                                                                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entity fields                                 | Fixed above; unknown fields preserved.                                                                                                              |
| A default view                                | `main`, plus `task-runner` where a task is involved.                                                                                                |
| What completing a task does                   | `actions[].onComplete`, using the five effect kinds.                                                                                                |
| Bare vs prefixed keys in the pack's own files | Bare in the pack, prefixed in the save.                                                                                                             |
| Where the cast lives                          | Outside the pack, in `characters/` beside it — the manifest has no place for a card.                                                                |
| How a chat joins the game                     | `chat_metadata.game.gameId`; the README names the save's game id.                                                                                   |
| A pack's own skin                             | RFC 0007 allows `skins/*.catcup` with `scope: "surface"`. This skill writes none: an unrenderable pack should not also carry an unrenderable theme. |

## What the host will do with it, once it exists

Not now, but so the README can say it truthfully: install through a review sheet that writes nothing
until accepted; serve `media/**` read-only; validate every state write against its declaration; run the
declared views; and produce tool calls from a line-oriented sentinel block the model emits, which is
stripped from stored text before anything is shown.

```
<<<ACTION>>>
start_timer seconds=300 reason=撑住
add_credits amount=5
<<<END>>>
```

That is the director's shipped format, chosen because a streamed reply truncates: every complete line
before the cut is still valid, and a malformed block means "no actions this turn" rather than losing
the turn.
