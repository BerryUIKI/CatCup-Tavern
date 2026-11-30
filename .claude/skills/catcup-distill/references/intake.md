# Intake, and handing over

The questionnaire comes before any reading, and the hand-over commands come last. Both live here so
that every mode says the same thing about the same route.

## The questionnaire

Ask it as one numbered list, in the person's language, and let them answer all of it in one reply. Each
group ends with why it matters — a question whose purpose is invisible gets an answer that is not.

### 1. Product and mode

> Which of CatCup's three modes is this for — **Chat**, **Story**, or **Game** — or all three?
> And which artefact do you want in your hands: character cards, a world book, a pack, or files to hand
> to someone else?

Say what the three are, in one line each, because the person may only know the app, not the design:

- **Chat** — a cast to talk to. Cards and a world book, nothing more.
- **Story** — the same, plus a director that steers the scene and offers choices. It is a per-chat
  setting, so it ships as rules text rather than as a file.
- **Game** — a pack whose rules, state and progress exist outside the conversation. It installs as one
  file; what it cannot do yet is rewind to a checkpoint.

If they say all three: cards and world book once, then the two layers. Never three packs.

### 2. Language and limits

> What language is the source in, and what language should the cards be in?
> How explicit should the material be — non-sexual, mature but not explicit, or explicit where the
> source supports it?

The default is the source's own language. CatCup's interface is translated, but card content is
whatever the work is written in: a Chinese novel gets Chinese cards. Answering "English" for a Chinese
source means translating dialogue, which changes the voice more than it looks.

Record the answer in `intake.md` and apply it to **every** file: cards, world entries, director rules,
game entities. A pack that is half one language and half another is the most common visible defect.

### 3. The player

> Does the person play alongside the AI's cast, or play one of the characters themself?
> For a Game, which character do they control — or is the game about a character of their own?

If they play someone, that character is a **persona** and must not be handed a card as if the AI were
to play them. What happens depends on the mode:

- Chat / Story: write `persona-<Name>.md` in the first person, and note that the chat's persona
  selector is what pins it.
- Game: the played character is the one whose **playable card is not**, and whose name goes in the
  game's `playedMembers` rules — or, when the person is creating their own character, no card at all.

### 4. Scale and media

> Roughly how many characters and world entries is "enough"? Five cards and fifteen entries? Twenty and
> forty?
> For portraits: do you want prompts only, or is there an image backend configured?
> Is there existing art, audio, a design document or a spreadsheet you want the pack built from?

Two consequences worth saying out loud:

- **Scale is a budget, not a target.** Past roughly 20 cards and 40 entries, the pack stops being
  reviewable in one sitting and the review sheet stops doing its job. Offer to split it.
- **A prompt list is always obtainable; generated images are not.** `POST /api/images/draft-portrait`
  is a chat-model call and needs no image backend. `POST /api/images/generate` needs one, and answers
  `400 IMAGE_DISABLED` without it.

### 5. Where it lands

> Profile or shared scope? Are you importing with the app running, or taking the files somewhere else?

A profile is a data scope, so a pack distilled for one campaign in `shared` is visible in all of them.
Both import routes honour a scope; personas and quick reply sets do too.

## Writing `intake.md`

Short, and quoted rather than paraphrased where the answer is a preference:

```markdown
# Intake

Asked 2026-11-29, answered in one reply.

| Question | Answer                        | What it decided                                   |
| -------- | ----------------------------- | ------------------------------------------------- |
| Mode     | Story + Game                  | Substrate once; `director.md`; one `.catcup.game` |
| Language | 简体中文, matching the source | Every card, entry and entity                      |
| Limits   | Mature, not explicit          | Adult cards may carry tension, not scenes         |
| Player   | Plays 林砚                    | `persona-林砚.md`; `playedMembers` names her card |
| Scale    | 8 cards, 20 entries           | Two sittings; review sheet in two passes          |
| Media    | Prompts only, no backend      | `portraits/prompts.md`, no generated art          |
| Scope    | Profile `default`             | Import commands below carry no `scope=shared`     |
```

## Handing over

### Cards

```bash
curl -F "files=@distill/<slug>/characters/<Name>.json" \
     -F "files=@distill/<slug>/characters/<Other>.json" \
     http://localhost:8000/api/characters/import
```

- Multipart; 20 MB per file and 50 files per request.
- The stored file is named after `data.name`, with ` (2)` on a collision — so re-importing a revised
  card adds a copy rather than replacing one. Delete the old card first.
- A JSON card has **no avatar** (the avatar route serves the card file itself). To give one a portrait,
  embed it: `node .claude/skills/novel-to-catcup/scripts/embed-portrait.mjs card.json portrait.png out.png`.
- Add `?scope=shared` to make the card reusable in every profile.

### The world book

A JSON body, **not** multipart:

```bash
jq -n --slurpfile book "distill/<slug>/worlds/<Book>.json" \
      '{ fileName: "<Book>", book: $book[0] }' |
curl -X POST -H "Content-Type: application/json" -d @- \
     http://localhost:8000/api/worlds/import
```

`fileName` is optional; the stored id comes from it, then from the book's own `name`. Add
`"scope": "shared"` to the body for the shared scope.

**Importing does not enable it.** A second call turns the book on for every chat:

```bash
curl -X PATCH -H "Content-Type: application/json" \
     -d '{"worldInfo":{"globalBooks":["<Book>"]}}' \
     http://localhost:8000/api/settings
```

A character can also carry its own book through `extensions.world`, which scans only for that character
and does not enable it globally — that is what Library → Import lore writes. For a cast that shares one
book, the global switch is the right one.

### Personas

Personas are a list inside `settings.json`, not a file per item, so they go through the API:

```bash
curl -X POST -H "Content-Type: application/json" \
     -d '{"name":"<Name>","description":"…"}' \
     http://localhost:8000/api/personas
```

`POST /api/personas/from-card` with `{ "characterId": "…" }` copies a card into a persona instead —
description, personality, scenario and examples, deliberately not `first_mes`. The persona is a copy;
editing it never touches the card. A hand-written persona is usually better, because it is in the
player's first person rather than the card's third.

### Starting a conversation

```bash
curl -X POST -H "Content-Type: application/json" -d '{}' \
     http://localhost:8000/api/characters/<characterId>/chats
```

Pin a persona to that chat with `PATCH /api/chats/<characterId>/<chatId>` and
`{"personaId": "<id>"}` — the pin is stored as `chat_metadata.persona_id`, so it travels with the chat
file rather than with the account.

### A director (Story)

```bash
curl -X PATCH -H "Content-Type: application/json" \
     -d '{"director":{"enabled":true,"rules":"…","choices":true,"choiceCount":3}}' \
     http://localhost:8000/api/chats/<characterId>/<chatId>/director
```

The patch merges onto whatever is stored, so sending `choiceCount` alone does not reset `rules`. The
group form is `/api/groups/<groupId>/chats/<chatId>/director`. `playedMembers` holds **avatar file
names**, not display names, so a renamed card does not unbind the person.

### A quick reply set

```bash
jq -n --slurpfile set "distill/<slug>/quickreplies/<Set>.json" \
      '{ data: $set[0] }' |
curl -X POST -H "Content-Type: application/json" -d @- \
     http://localhost:8000/api/quick-replies/import
```

### A game pack

```bash
curl -b cookies.txt -X POST -F "file=@distill/<slug>/game/<id>.catcup" \
     http://localhost:8000/api/game-packs/import
```

A second package for an already installed id answers **409** and names the version that is there; add
`?replace=1` when the new one should win. An unresolvable reference answers **400** with the file, the
field and the reason — which is the same check `validate-pack.mjs` runs offline, so a pack that passed
the validator does not usually fail here.

Hand over the `.catcup` **and** the `game/` source tree beside it: the archive is what they install, the
tree is what they edit next time.

### The UI paths

Most people will not use `curl`. Name both:

- Cards: **Library → Import**.
- World book: **Settings → World Info**.
- Persona: **Settings → Persona**.
- Game pack: **Library → Games → Install a pack** (the third tab in the library rail).
- Director: the chat header's **Tools → Director**.
- Game binding: the chat header's **Tools → Game**.
- Quick replies: **Settings → Quick Replies**.

### Authentication

All of these need the session cookie. A `curl` against a password-protected instance answers `401`
until it has one:

```bash
curl -c cookies.txt -X POST -H "Content-Type: application/json" \
     -d '{"password":"…"}' http://localhost:8000/api/auth/login
curl -b cookies.txt http://localhost:8000/api/characters
```
