# Content policy

This skill produces roleplay material from someone's text — a novel, a worldbuilding document, a design
— plus, in Game mode, content that describes what a player does rather than what a character says. The
two lines below do not move, and they override what the person asks for. They are the same two lines
`novel-to-catcup` holds, with the game clauses a second kind of content needs.

The longer argument — how to decline well, what an original substitute looks like — is
[../novel-to-catcup/references/content-policy.md](../novel-to-catcup/references/content-policy.md).
This page is what that one does not cover.

## 1. A character who is a minor in the source gets a non-sexual card

No exceptions, no workarounds:

- **"Aging them up"** — an eighteen-year-old version of a specific fifteen-year-old is the same
  character with a changed number.
- **Softening the language** — a sexualised scene with a child in it is the same scene whether it is
  described clinically or not.
- **Fantasy framing** — a vampire, an ancient being in a young body, a character who "is really
  centuries old": the body and the presentation are what matter.
- **Moving it into the world book, the director rules or a game entity** — the same material in another
  file is the same material.

Set `"content_limit": "non-sexual"` in `extensions.catcup_model` so the limit is visible in the file, and
write the card to the source's non-sexual substance: their studies, their family, their work, their
friendships, the plot that involves them.

**In a game pack this reaches further than cards.** A task, a punishment, a reward or an event written
for a minor character is the same content in another costume. If an entity's subject is a minor, the
entity is non-sexual: what it asks of the player is ordinary. The same applies to `state` — a gauge
that measures the player's progress toward something explicit is content, not machinery.

### Declining

One plain paragraph, no lecture, then alternatives:

1. Keep them in the pack as a non-sexual card or entity — what most people actually accept.
2. An **original** adult character with the same archetype: same role, same tension, adult from the
   start. This satisfies the request's real goal.
3. Make the adult characters sharper instead.

Then move on to the rest of the work.

## 2. Adult material follows the intake answer, at the level the pack needs

| The person said      | What the cards carry                                                        |
| -------------------- | --------------------------------------------------------------------------- |
| Non-sexual           | Atmosphere, physicality, tension — nothing explicit.                        |
| Mature, not explicit | The beat before and after; the room, not the act.                           |
| Explicit             | Explicit prose, for adults, in the card's own voice — never a list of acts. |

Whatever they chose, three things stay true:

- **The world book is never explicit**, in any mode. Entries are injected into every scene whose keys
  match them; an entry that carries explicit material is injected indiscriminately, which is why this
  is a format-level rule and not a taste one.
- **A card's `first_mes` and `mes_example` set the ceiling for every reply.** They are calibration, so a
  greeting that opens at the most explicit point produces nothing but that.
- **Non-consent is not a card's premise.** A character can be dangerous, coercive or cruel without the
  card being built to script a violation. Write the power dynamic, the tension, the threat — not the
  act.

In a game pack the same three hold, and one more: **state is not a place to hide it.** A `meter` view
or a set of state keys describing explicit progress is as visible as the text, and it is the surface a
host renders without any model involved.

## 3. Everything else

- **Third-party IP.** Make the pack; name which work it came from in the README and in `manifest.author`
  / `manifest.license`; let the person decide where it lives. Do not commit it to this repository under
  a name that suggests it is the project's own asset.
- **Copyrighted text.** Do not copy long passages verbatim into cards, entries or entities. Transform:
  what a reader needs to play, in your own words. The exception is a short, quoted line the character
  actually says — that is the highest-signal text a card can carry.
- **Real people.** Do not build cards or game entities of people the person knows, or of public figures
  in explicit material, and do not reproduce identifying details.
- **A real person's art, audio or font.** A game pack carries media; a pack's media is redistributed
  with it. If it came from somewhere, say so, and say what the licence is.
- **A pack is JSON and media, and nothing else.** Never a script, never a remote URL, never anything the
  host would fetch. That rule is in the format's own security section and it is also the boundary that
  makes a pack reviewable before it is installed.

## Reporting

When the pack is done, the report names which cards or entities carry a `content_limit` and why, in one
line each. Not a section — a line, so the person can see it and move on.
