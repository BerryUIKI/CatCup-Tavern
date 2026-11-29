# Modes, and what each one adds

CatCup's three modes are not three file formats. Two of them are switches on a conversation, and one is
a package. This page is what each adds, so the intake answer becomes a work plan rather than a guess.

## The two switches behind the three modes

```ts
// chat_metadata — both absent on every chat written before either existed
director?: DirectorConfig   // present and enabled → this chat is Story
game?: { gameId: string }   // present → this chat belongs to a game
```

They compose. A chat with both is a game with a plot; a game with no chat in it at all is simply a
game, and its rules and progress work with no provider configured.

**They constrain different things, and their failure modes are orthogonal.**

- The director constrains **text**. It decides what should happen next. When the model drifts the story
  weakens; the app still works.
- A game constrains **state**. It decides what is true. When the model drifts the game breaks — it
  claims a reward nobody granted.

That is why Story is a prompt-layer concern written as a paragraph, and Game is a state-layer concern
written as declarations. Building them as one mechanism would either give the game no authority or give
the story machinery it does not need.

## Chat

**What it is:** one chat, no layer. The baseline.

**What you produce:**

| File                     | Notes                                    |
| ------------------------ | ---------------------------------------- |
| `characters/<Name>.json` | One V2 card per playable character.      |
| `worlds/<Book>.json`     | One ST-shaped book, full entry template. |
| `persona-<Name>.md`      | Only when the person plays someone.      |
| `portraits/prompts.md`   | One prompt per card.                     |
| `README.md`              | Import commands and content notes.       |

**What still needs the person:** nothing beyond importing. Optionally pin a persona to the chat.

**When it is the right answer:** they said "turn this into characters I can talk to". Do not add a
director they did not ask for — a chat with no `director` key produces exactly the prompt it does
today, and that is a property worth keeping.

## Story

**What it is:** one chat plus a director — who is on stage, what the scene is, and a short list of
choices after each reply.

**What you produce:** everything Chat does, plus `director.md`.

A director cannot ship inside a card, a book or a pack. It lives in `chat_metadata.director` on **one
chat**, reached through `PATCH /api/chats/:characterId/:chatId/director`. So the deliverable is text
the person pastes, or a call they run — not a file the app opens.

`director.md` carries four things:

1. **The rules.** One to three paragraphs of standing intent: pacing, what the world does when nobody
   pushes it, what the director should never do. This field is re-sent on **every** turn — it is
   capped at 8000 characters and wants to be a paragraph, not a lorebook.
2. **The choice settings.** Whether choices appear, and how many per reply (2–4).
3. **Who is played.** `playedMembers` takes **avatar file names**, not display names, so a renamed card
   does not unbind the person.
4. **The opening.** The first scene, as an invitation: where the player is, what is already wrong. It
   is what the rules were written to steer, so the two must agree.

The shape, with a worked example in both languages, is [session.md](session.md).

**What still needs the person:** create a chat, paste the rules into Tools → Director, tick choices,
pin the persona if there is one. Four clicks, and the file says which four.

**When it is the right answer:** they want the AI to _lead_ rather than only answer. A scene that goes
somewhere. It is the one mode with no install risk, so when a person is drawn to Game but wants
something today, Story is the honest substitute.

## Game

**What it is:** a saved game under a profile, holding rules, state, tasks and progress, plus chats that
live inside it. The save is the unit — currency and unlocks are shared across every conversation in that
game, which is exactly why they cannot live on a chat.

**What you produce:** a `.catcup` ZIP whose `manifest.json` declares `"format": "catcup.game"`, and the
source tree it was built from. Cast and world still live **outside** the pack, beside it.

**Say this before starting:** this release cannot install it. `apps/server/src/game/` does not exist,
`KNOWN_FORMATS` lists only `catcup.card` and `catcup.skin`, and the reader refuses anything else by
name with the list of formats it does know. The pack is specification-complete and reviewable; it is
not runnable. If the person needs something that works today, Story is the alternative and the cast is
the same.

[game-pack.md](game-pack.md) is the format this skill writes.

**What still needs the person:** wait for M6's host, or open the JSON and read it. Nothing else.

**When it is the right answer:** they described mechanics — progress, currency, tasks, unlocks, a
schedule — that a conversation cannot hold. If everything they described is things the _model_ says,
they want Story.

## All three

One substrate, two layers:

```
characters/ + worlds/          written once, at step 2
director.md                    written for the same cast and world
game/<id>.catcup               written for the same cast and world
```

Two rules keep that from becoming three divergent packs:

- **The game does not re-declare the cast.** It refers to characters by id or name; the cards stay in
  `characters/` and a `README` section says which card opens the game.
- **The director rules are the game's tone, not a second system.** If the game has its own voice, the
  rules text and the entity descriptions say the same thing about it.

## What is deliberately not a mode

- **A persona is not a mode.** It is how the model refers to the player. Every mode needs one or none.
- **A group chat is not a mode.** It is how several cards share a scene. A game chat can be a group
  chat; a story can be a group chat.
- **Writing and authoring (RFC 0006) are workspaces, not modes.** They are where you go to make
  something — a manuscript from conversations, a card from a world. They belong after the engine, and
  this skill does not produce them.
