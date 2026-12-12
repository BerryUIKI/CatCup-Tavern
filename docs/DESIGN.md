# Design system

CatCup's interface follows one idea: **a well-kept ledger**. It should feel calm and legible, like a
tavern ledger kept by someone who cares. The warm palette and serif headings carry the atmosphere; the
structure stays quiet and predictable. Brass marks action and selection, wine marks destruction, sage
marks success. Nothing else earns colour.

This page is the reference for UI work. The full-app UX overhaul is delivered in stages:

| Stage | Surface                                               | Status               |
| ----- | ----------------------------------------------------- | -------------------- |
| A     | Foundations, Settings shell, Providers                | Delivered 2026-11-12 |
| B     | App shell and chat chrome                             | Delivered 2026-11-13 |
| C     | Message experience                                    | In progress          |
| D     | Character/group editors and remaining settings panels | Planned              |
| E     | Accessibility, contrast and responsive audit          | Planned              |

## Principles

1. **One primary action per surface.** Send, Save changes, Create provider, Start chat. Everything
   else is secondary or hidden until asked for.
2. **Progressive disclosure.** Low-frequency tools live in menus, drawers or an **Advanced** section.
   The conversation stays the largest, calmest thing on screen.
3. **State is always visible.** Active provider, missing key, unsaved edits, streaming, selection.
   Never rely on a colour alone; pair it with a label or an icon.
4. **Keyboard and touch have parity.** No action exists only on hover. Every control can be reached
   with Tab and has a visible focus ring. The 32 px minimum (40 px for primary actions) is not
   met everywhere yet; stage E widens the small icon rows.
5. **Restrained motion.** Motion explains a change (a dialog opening, a result arriving). It never
   decorates. `prefers-reduced-motion` turns it off.

## Layout

### Application shell

```
┌───────────────┬──────────────────────────────────────────────┐
│ Library       │ Chat header: character · chat · provider · ⋯ │
│ 286–300 px    ├──────────────────────────────────────────────┤
│ search        │                                              │
│ filters       │ Conversation                                 │
│ character rows│                                              │
│               │                                              │
│ provider      ├──────────────────────────────────────────────┤
│ settings      │ Quick replies                                │
│               │ Composer                                     │
└───────────────┴──────────────────────────────────────────────┘
```

- The library rail is fixed; the conversation takes the remaining width.
- Below 768 px the rail becomes a drawer opened from the chat header.
- **The chat header carries four things and no more**: identity (avatar, name, one subtitle line),
  chat switching (the chat select, and the persona pin once there is more than one persona), the
  active provider's state, and a single **Tools** entry. Stage B moved every other action —
  greeting, rename, memory, context inspector, image generation and gallery, delete chat — into the
  Tools menu (`ToolsMenu.tsx`), which the character and group chat headers share.
- The provider status pill appears at 1024 px and wider; below that the library footer carries the
  same state, so nothing is lost when the header makes room.
- The library footer is two rows: the **profile** on top — a switch that replaces the cast, the
  lorebooks and the way prompts are built — and the active provider beneath it, the lighter and more
  frequent choice. A profile is never a colour-only signal: its name is on the row, and a switch
  toasts the name it moved to.
- The Tools menu is the only place a secondary chat action appears. It is a `role="menu"` with
  arrow-key navigation, Escape to close, focus returned to the trigger, and destructive rows
  separated at the bottom in wine behind a confirmation. A disabled row says why in a hint line
  rather than leaving the reader to guess.

#### Window controls, desktop only

`TitleBar.tsx` draws the window buttons for the desktop shell, which removes the native frame on
Windows. It is **an overlay, not a bar**: the three buttons sit in the top-right 138 × 32 px and
everything else is transparent, so the rail and the chat header keep their own backgrounds to the
window edge. Those two headers add the bar's height to their top padding (`titleBarHeight`, which
`MainApp` reads from `/api/auth/status`), and the brand stays in the library rail rather than being
repeated in a strip of its own. A browser gets `titleBar: null` and draws none of it.

Three rules hold here:

- **They are ordinary buttons.** They are real `<button>`s with `aria-label`, a visible focus ring
  and the actions the labels promise (Minimize, Maximize/Restore, Close). The glyph and the name
  flip to Restore while the window is maximised. A window control the keyboard cannot reach would
  be a regression against the "keyboard and touch have parity" principle above.
- **Their order is the shell's.** `buttonOrder` comes from the shell, so the page never decides
  where a platform puts its close button.
- **Wine is not the close colour here.** Close uses Windows' own `#c42b1c` hover, because a window
  button that does not look like one reads as a mis-drawn app. Wine stays for destructive actions
  inside the page.

The strip to their left is the drag surface (`data-tauri-drag-region`); it is not a control, so it
carries no focus and is `aria-hidden`.

### Settings

```
┌──────────────────────────────────────────────────────────────┐
│ Settings                                                 [×] │
├───────────────┬──────────────────────────────────────────────┤
│ MODEL         │ Providers                                    │
│  Providers    │ Choose the model service CatCup talks to.    │
│  Generation   ├──────────────────────────────────────────────┤
│ PROMPT        │ provider list │ provider form                │
│  Prompts      │               │                              │
│  World Info   │               │ [Test connection] [Save]     │
│  …            │               │                              │
└───────────────┴──────────────────────────────────────────────┘
```

- Settings is a modal `max-w-5xl`, with a fixed height of `min(78dvh, 760px)`.
- The left nav is grouped: **Model**, **Prompt**, **Chat**, **Media**, **About**. Below 768 px it
  becomes a `Select` with the same groups, each option carrying its group as a second line.
- Every section has a fixed header (icon, title, one-sentence description) and a scrolling body.
- The Providers panel is master–detail: the provider list appears at 1024 px and wider; below that a
  provider `Select` sits above the form, each row naming the provider's service and default model.
- Panels that save with a button keep their action row with the form — the section body scrolls and
  the dirty state is beside the button, so the two are never on different screens. The Providers
  panel is the one exception: it is a master–detail layout whose footer is pinned, because its form
  is taller than the panel. Panels that apply immediately (toggles) say so through their layout, not
  a fake save bar.
- **About leads with the two questions people open it to ask** — which version is this, and is there
  a newer one — and puts the reference material behind a disclosure. The version, the licence and
  the update control sit in one panel; the capability lists (the claim that mirrors
  `LIMITATIONS.md`) sit under a `<details>` whose summary carries their count, so the page reads as
  complete while closed. Neither list's text comes from the deck: a claim about what the build does
  is prose that has to change with the build, and it is translated as a whole list.
- An answer appears where the question was asked. Check for updates reports in the About panel, not
  in a native dialog: it is a low-stakes question asked inside the interface, and the result should
  stay on screen and be readable in the same language as everything around it.

![Settings → Providers at desktop width](images/settings-providers.jpg)

### Breakpoints

| Width       | Behaviour                                                                       |
| ----------- | ------------------------------------------------------------------------------- |
| ≥ 1024 px   | Full library rail, settings nav rail and the three-pane Providers panel         |
| 768–1023 px | The provider list becomes a select above the form; both rails stay docked       |
| < 768 px    | Settings section select, provider select, single-column forms; full-width modal |

## Colour

The palette lives in the `@theme` block of `apps/web/src/styles.css`. Use the token names, never raw
hex values in components — and never a raw Tailwind palette colour (`text-red-300`), which a skin
cannot follow.

| Token           | Value     | Use                                          |
| --------------- | --------- | -------------------------------------------- |
| `ink`           | `#0d0a08` | Page background, focus-ring offset           |
| `ink-soft`      | `#14100c` | Rails, input backgrounds                     |
| `surface`       | `#1b1410` | Panels and dialogs                           |
| `surface-2`     | `#241a13` | Selected rows, raised controls               |
| `surface-3`     | `#2f2218` | Hover on raised controls                     |
| `line`          | `#3b2b1f` | Standard borders                             |
| `line-soft`     | `#2a1f16` | Dividers inside a panel                      |
| `parchment`     | `#f1e7d8` | Primary text                                 |
| `parchment-dim` | `#c9b7a0` | Secondary text                               |
| `muted`         | `#94806a` | Hints, metadata — passes AA on `surface`     |
| `amber`         | `#e2a55a` | Primary action, selection, focus, **Active** |
| `amber-strong`  | `#f3c27a` | Primary hover                                |
| `ember`         | `#b4652f` | Quotes and small accents                     |
| `wine`          | `#7e3b3f` | Destructive **fill** — never text            |
| `danger`        | `#e08585` | Error and destructive **text** (6.8:1)       |
| `danger-strong` | `#f0a8a8` | Its hover                                    |
| `sage`          | `#7f9b6d` | Success, stored key                          |

`wine` and `danger` are two roles for one idea, and the split is measured rather than aesthetic:
`wine` on `surface` is **2.24:1**, so it can fill a strip or a bar but can never carry words. Error
copy, the icon beside it and a destructive row's hover all use `danger`; `bg-wine/10` and
`border-wine/30` stay for the surface behind them.

Rules:

- Do not use opacity on `muted` for text. It was 39 places before the colour pass and every one read
  under 4.5:1 (`text-muted/70` over `surface` is **3.0:1**). Use `text-muted` or `.field-hint`.
  Opacity is for decoration and disabled states only.
- Never communicate state by colour alone. Pair it with a word ("Active", "Disabled", "Key stored")
  or a labelled icon.
- Focus: `2px` amber ring, `2px` ink offset. The shared `.btn-*`, `.icon-btn` and `.input-shell`
  classes already include it.

### What a colour token may not be used for

Everything a person reads on `surface` clears 4.5:1 except `ember` (4.20) and `wine` (2.24). `ember`
is allowed only for a quote rule or a two-character accent, never a sentence. `muted` is the floor at
4.81 and any change to it is a contrast change, not a taste one.

## Skins

Everything above is the **built-in theme**: one palette, one type scale, one radius. A skin replaces
any part of it and nothing else — there is no per-skin component, no conditional in the interface and
no path where a skin changes behaviour.

The contract is the **token list**. `packages/shared/src/schemas/skin.ts` names every custom property
a skin may set, and a test fails if that list and `styles.css` disagree by one entry. Adding a painted
token means adding it in both places.

### Rules a skin work must keep

- **A token is a name in the whitelist or it is refused.** Not ignored — refused, at install, with the
  name in the message. An author who types `--color-surfce` should hear about it, not stare at a
  surface that stayed dark.
- **Design with tokens, not literals.** A colour typed as `#...` in a component is a value no skin can
  reach. The same goes for `shadow-lg` and `text-[11px]`, which compile to frozen literals; use
  `shadow-float` and `text-footnote`. This is why those roles exist.
- **Spacing and radius are variables, so density is a skin decision.** `--spacing` multiplies every
  `calc()` in the layout and `--radius-*` is restated in `@theme` rather than inherited from Tailwind,
  so both can be moved.
- **A skin warns, it does not block.** `checkSkin` measures the pairs the interface actually paints
  and lists every one under 4.5:1 — worst first — and the install proceeds. A person may want a
  deliberately low-contrast skin; what the warning prevents is an author shipping one by accident,
  which is what this app's own palette did with `wine` for two years.
- **The reset is never skinned.** Settings → Appearance is reachable at any time, and
  **Preview the built-in theme** clears the applied skin without changing what is saved.

### The editor

Settings → Appearance can make a skin as well as install one, and the same rules hold inside it.

- **The form is the whitelist.** Every field comes from `SKIN_TOKENS` through `SKIN_FIELD_GROUPS`;
  nothing in the editor names a token, and there is no field for raw CSS. Adding a painted token adds
  a field, and a token the schema refuses cannot be typed.
- **An empty field is "inherit".** Clearing a colour restores the built-in value for that one
  property and drops the token from the manifest. A skin that changes two things is a two-line file,
  and an empty skin is the theme the app already ships. Say so on the field — the placeholder reads
  `inherit (#1b1410)` rather than nothing, so "unset" never looks like "missing".
- **A colour is a picker _and_ text.** The picker covers the common case; the text field is there
  because the format accepts `oklch()` and `color-mix()` and a picker cannot express them. Neither is
  the "real" one.
- **Preview beside the form, not instead of it.** The panel is two columns on a wide window and stacks
  on a narrow one. The preview is a `SkinSurface`, so it is the same mechanism a surface skin uses and
  it changes nothing outside itself — the rest of the window keeps the theme the person is actually
  living in while they decide.
- **The contrast readout sits with the preview**, updates as values change, and blocks nothing.
  The same `checkSkin`, the same pairs, the same floor as the install review sheet. Two places that
  disagreed about "hard to read" would teach people to ignore both.
- **Unsaved changes are visible before the guard fires.** The footer says `Unsaved changes.` /
  `Saved.` beside the save button, and the dialog's leave guard covers switching section or closing.

See [RFC 0007](RFC/0007-skins-and-packs.md) for the file format, the CSS rules, the security
boundary and what the editor deliberately does not do.

## Typography

Sizes are named in `@theme` and used by name. An arbitrary value (`text-[11px]`) is a size a skin
cannot reach: the scale moved to `--text-*` tokens for exactly that reason, and 184 arbitrary values
became four names.

**The faces are bundled, not named.** `Inter` and `Newsreader` ship as woff2 in
`apps/web/public/fonts` with an `@font-face` in `styles.css`, latin and latin-ext subsets only.
Before that, the stack began with `"Inter"` and nothing ever loaded it, so the app rendered in Segoe
UI on Windows and the system UI font on macOS — the same markup, two different products. A theme
cannot change a typeface the app does not carry, which is why the files matter to the skin work and
not only to how it looks today.

| Face         | Role             | Stack                                                                    |
| ------------ | ---------------- | ------------------------------------------------------------------------ |
| `Inter`      | `--font-sans`    | body, controls, labels, hints                                            |
| `Newsreader` | `--font-display` | brand, dialog and page titles, the character name in a message header    |
| system mono  | `--font-mono`    | ids, URLs, headers — a monospace face is a property of the OS, not brand |

- **Latin only, for now.** The subsets carry ASCII, Latin-1 and the accented Latin a European name
  needs. A script the bundles do not cover falls through to the system, which is correct for body
  text and not correct for a heading — see **Language** below.
- **A skin may swap a face** by shipping a woff2 and setting `--font-sans` or `--font-display`. The
  extension is `woff2` and nothing else, so a theme file cannot smuggle in a format the browser
  handles differently.
- `index.html` preloads the two latin files. Without that the browser discovers them from the
  stylesheet, so the first frame renders in the fallback and the brand visibly changes font after
  load.
- The server sends `Cache-Control: immutable` for fonts and `/assets/` and `no-cache` for everything
  else, so a font downloads once and `index.html` is always revalidated — belt and braces for an app
  that updates itself.

### Language

The interface ships in English and 简体中文, chosen per profile in Settings → Appearance, and `I18nProvider`
sets `<html lang>` and `dir` from it.

- **A locale may carry a display stack.** `--font-display` is Latin-only, so a Chinese heading would
  otherwise fall through to whatever the operating system calls `serif` — SimSun on Windows, which
  reads like a page of a document rather than a title. `LOCALE_META[code].fontDisplay` names CJK
  serifs first, `styles.css` reads it through `--catcup-locale-display`, and the Latin faces keep
  doing the Latin work. These are system faces, not bundled files: every platform we ship has one,
  offline, and a subsetted CJK face is its own piece of tooling.
- **A skin still wins.** A skin that sets `--font-display` outright replaces the whole value,
  including the locale layer — the file is the person's choice.
- **Times and numbers follow the language.** `formatMessageTime(value, locale)` and `i18n.number`
  take the tag from the translator; nothing formats with a hard-coded `en-US` any more.
- **A new string lands in both decks, or the build fails.** `scripts/check-i18n.mjs` is a gate, not a
  checklist: any English literal in a `.tsx` file — in JSX text, in a `title`, in a `pushToast`, or chosen
  by a ternary — fails `pnpm lint`. See [DEVELOPMENT.md](DEVELOPMENT.md#interface-strings).
- **Write for translation.** One sentence per message rather than two joined by a space; a `{slot}` through
  `RichMessage` when an element sits inside the sentence; a plural group rather than `count === 1 ? … : …`.
  Chinese is the proof: a sentence built from English fragments cannot be rendered in a language with a
  different word order.
- **CJK sets tighter than Latin.** A Chinese label at 12 px with 0.12em tracking is already loose; keep
  tracking off translated strings unless the Latin original used it for an all-caps label, which
  Chinese has no equivalent of.

| Role                   | Class          | Size / weight                     |
| ---------------------- | -------------- | --------------------------------- |
| Dialog and page titles | `font-display` | 18–20 px, regular                 |
| Brand                  | `font-display` | 24–30 px, tracking-wide           |
| Section headings       | `font-sans`    | 14 px, medium, sentence case      |
| Body                   | `text-body`    | 15 px, line-height 1.625          |
| Secondary body         | `text-sm`      | 14 px                             |
| Field labels           | `.label-text`  | 12 px, uppercase, tracking 0.12em |
| Hints and metadata     | `.field-hint`  | `text-footnote` (11 px), solid    |
| Small metadata rows    | `text-caption` | 10 px — see the rule below        |
| Monospace values       | `text-code`    | 13 px (URLs, ids, headers)        |

- Headings and button labels use sentence case. Uppercase is reserved for field labels and small
  navigation group labels.
- Keep body line length under 80 characters; the chat column is capped at `max-w-4xl`.
- `text-caption` (10 px) is for a row a person reads _beside_ something else — a timestamp, a count,
  a swipe index. Do not put information that has to be acted on at that size; use `.field-hint`.
- Add a size by adding a `--text-*` pair to `@theme`, not by typing a pixel value at the call site.

## Shape and spacing

- Radius: controls `12px` (`rounded-xl`), panels and dialogs `16px` (`rounded-2xl`), pills full. The
  values are `--radius-*` tokens, so a skin may change them; write `rounded-xl`, not `rounded-[12px]`.
- Spacing scale: 4, 8, 12, 16, 20, 24, 32 px. Settings sections use `24px` between groups. Tailwind's
  spacing multiplier is a variable, so a denser skin moves the whole layout and not one control.
- Borders are 1 px `line`; dividers inside a panel use `line-soft`.
- Elevation is three named roles, not Tailwind's seven-step scale: `shadow-card` (an inline editor on
  a message), `shadow-raised` (the composer), `shadow-float` (dialogs, menus, toasts). They read
  `--shadow-card` / `--shadow-raised` / `--shadow-float`. Never write `shadow-lg` or
  `shadow-black/40` — those compile to a frozen literal that a skin cannot move.
- Avoid stacking every element in the same bordered card. Use spacing and section headings first;
  borders only where they carry meaning.

## Components

### Brand mark

The app icon and the in-app `Logo` are one design: a hand-drawn cat lounging in a teacup, drawn
as cream `#fdf4e2` artwork on a coffee `#3a241c` disc over a cream rounded tile. The single SVG
master lives at `assets/brand/catcup-icon.svg`; `apps/web/public/favicon.svg` carries the same art
for both the favicon and the in-app logo. The README banner ships in dark and light variants
(`assets/brand/readme-banner-{d,w}.svg`) that switch with `prefers-color-scheme`.

### Buttons

- `.btn-primary` — one per surface: amber background, ink text.
- `.btn-ghost` — secondary actions: outlined, parchment-dim text.
- `.icon-btn` — icon-only tools; always give it an `aria-label` and a `title`.
- Destructive actions use `.btn-ghost` with `hover:text-wine` plus a confirmation, never the primary
  style.
- Disabled is `opacity-40` and `cursor-not-allowed`; explain why in a `title` or adjacent text when
  the reason is not obvious.

### Fields

- Structure: `<label class="label-text" htmlFor>`, the control with `.input-shell`, then
  `<p class="field-hint">` for guidance.
- Prefer a visible label; placeholders are examples, not labels.
- Errors appear in a `role="alert"` strip that stays visible above the footer, and inline where a
  single field is at fault. Never rely on a toast for a validation failure.
- Password-like values (API keys) are never prefilled; only the provider key gets a show/hide button.
- Use a real `<form>`; Enter submits, and destructive buttons are `type="button"`. **Never nest a
  form inside another form** — the inner submit reaches the outer handler, and the browser may run a
  native submission that reloads the app.
- A row-level action inside a form (adding a model id, a header, a tag) is a `type="button"` with an
  `onKeyDown` Enter handler, never a second form.

### Selects and suggestions

A native `<select>` and a `<datalist>` both draw their popup themselves, past where CSS can reach:
on Windows they arrive as a white system list in the middle of a dark panel. CatCup uses two
components instead.

- **`Select`** — one option from a list. Trigger styled with `.input-shell` (or the compact `sm` /
  header `xs` sizes), a `role="listbox"` popover in `surface` with `line` borders and `rounded-xl`,
  the selected row marked in `amber`. Portalled, so a scrolling panel cannot clip it. Keyboard:
  Enter/Space/ArrowDown open on the current row; Arrow keys, Home, End and type-ahead move; Escape
  closes and returns focus to the trigger; Tab leaves. It registers as a focus layer, so Escape
  closes the list and not the dialog underneath.
- **`Combobox`** — a free-text field with suggestions, for anything that accepts a value the list
  does not carry: a model id from a gateway without `/models`, a sampler, a tag. Typing filters;
  Enter accepts the highlighted row or hands the typed text to `onEnter`; a "no match" row says the
  typed value can still be used.
- Sizes: `md` for a form field, `sm` for a compact settings row, `xs` for a control beside a title.
- Neither replaces a plain text input. A field with no candidates is an `<input>`.

### Settings section

- Fixed header: 36 px icon tile, title, one-sentence description, `line-soft` bottom border.
- The section header does not scroll; the body does. Only the Providers panel pins its footer —
  other panels scroll their action row with the form.
- The Providers footer carries the save action, the test action and the dirty state.
- **Every panel that saves with a button registers a `SettingsDraftHandle`** —
  `isDirty` / `save` / `discard` — with the dialog that hosts it (`lib/settingsDraft.ts`). The guard
  reads the registered set, not a list of section names: it once knew Providers and Generation and
  silently dropped the rest.
- A three-way leave guard covers any unsaved edit: **Save and continue**, **Discard changes**,
  **Keep editing** (focused by default). It fires on a section switch and on closing the dialog.
- A panel shows its own dirty state next to its Save button, in the same words everywhere —
  "Unsaved changes." / "Saved." — and disables Save while clean. A form that never says whether it
  is dirty is a form whose edits get lost.
- **A form field is a draft, not state.** If a field can be edited and saved, it is a draft with a
  baseline; `useSettingsDraft` gives it one. The one exception is a panel that applies each change
  immediately, which must say so by its layout rather than by a Save button it does not have.
- An editor that opens over a list (an entry, a script, a persona, a prompt order) is a dirty draft
  while it is open, and its `discard` returns it to what it opened with. A new row that has not been
  typed into is the one case that does not count.

### Review sheets

A review sheet is the surface between a long job and the library: the person sees what the job
found and decides what to keep. Three rules carry it.

- **Group by the unit the person remembers.** A distilled book groups its rows by chapter, not by
  the order the run happened to find them.
- **Edit in place.** A row expands to its own fields — the same three the world info editor shows
  (`comment`, `keys`, `content`) — because the moment to fix a bad key is while the source quote is
  on the same row. No second screen, no separate "edit" mode.
- **Unticked means excluded.** The checkbox is the promise: an unticked row is not written. Say so
  in one line at the foot, and show the kept count next to the total.

A merge control belongs on the sheet when the job can split one thing into two — clustering a
character under two names, say. Select rows, merge into the first; contents concatenate, keys
union, and the strongest confidence survives.

### Degrade, do not disable

A control whose work does not need the missing piece stays enabled. **Draft from chat** and **Draft
from card** are chat-model calls, so they keep working when no image backend is configured; the
dialog explains what is missing in one line and offers **Copy**, rather than greying out the only
part that works. The rule is one sentence: a feature that can do half its job without the setup
should do that half and say what the other half needs.

### Destructive writes name what is lost

**Use as portrait** replaces a character's picture permanently, because a card's image and its data
are one file and there is no previous version to restore. The confirmation names the character and
says in the body — not a footnote — that the previous picture is not kept, and that the text fields
are untouched. The same shape applies to any write that cannot be undone by reading the old value
back first.

### Dialogs

- `Modal` traps focus, focuses the dialog container on open, restores focus on close, and closes on
  Escape or a backdrop click.
- `ConfirmDialog` is a second layer above a modal. It handles Escape and Tab in the capture phase so
  the dialog underneath does not also close.
- Dangerous confirmations focus the safe action (Keep / Cancel) by default.
- Dialog titles are sentence case and name the object: "Delete Custom provider?" not "Are you sure?".
- Descriptions say what is removed and what stops working, in one or two sentences.
- **Never `window.confirm`.** It blocks the thread, draws the operating system's dialog and sits
  outside every design token — on Windows a white system box in the middle of a dark panel, and no
  skin can reach it. Call `confirm({...})` from `store/confirm.ts` instead: a promise the caller
  awaits, drawn by the single `ConfirmHost` beside the toast viewport. It reads
  `if (!(await confirm({...}))) return;` at the call site, so a guard costs no component state and a
  confirmation looks the same whether it started from a menu, a panel or a row button. The queue is
  serial, so two requests in the same tick appear one after the other rather than on top of each
  other.
- `ConfirmDialog` is also the confirmation for chat and message deletion. The character and group
  chat views replaced `window.confirm` in stage B, and the last fourteen call sites went in the
  foundations pass: character and bulk delete, group delete, image, summary, persona, quick reply
  set, regex script, world info book and entry, the two discard guards and making an item shared.
  `grep -r "window.confirm" apps/web/src` returns only the comment explaining why not.

### Menus

- `ToolsMenu` is the chat header's single overflow entry. A menu only holds actions that are
  secondary or infrequent; one that would hold the primary action is the wrong pattern.
- Trigger: `aria-haspopup="menu"`, `aria-expanded`, and an `aria-label` that names the menu.
- Rows are `role="menuitem"` buttons inside a `role="menu"`, with a `hr` (not a `role="separator"`
  div) between groups. Enter, Space and ArrowDown open the menu on its first enabled row; ArrowUp,
  ArrowDown, Home and End move; Escape closes and returns focus to the trigger; Tab closes and lets
  focus leave.
- A disabled row is named, dimmed and explained in one hint line at the foot of the menu; it never
  disappears, so the layout stays still when a chat is not yet started or a feature is off.
- Destructive rows sit after a divider and use wine on hover — never the primary style.

### Status and feedback

- Success: sage text or icon plus a word.
- Failure: wine border/background with `role="alert"` and the provider's message.
- Loading: a spinner sized to the control, plus a stable disabled state. Avoid layout jumps.
- Empty states name the next action ("Add provider", "Import a character card") and keep the tone
  plain.
- Toasts confirm completed background actions; they never carry the only copy of an error — except
  that the TTS, image and memory panels toast their validation failures until stage D fixes them.
- **Scope marks.** An item that belongs to every profile carries a `Shared` badge — the word plus a
  globe icon, never colour alone — and an item that hides a shared one of the same name says so in
  quiet text beside its name. Shared items are listed by default rather than behind a toggle, because
  a person who marks something reusable and then sees nothing would read that as broken; hiding them
  is the library's **Scope** filter, and the choice is remembered per profile.

### The two conversation views

A single chat and a group chat are separate components — they differ in their speaker resolution,
their member roster and their composer, and those differences are real. What they share is the
transcript's behaviour — following the newest line as it arrives, jumping to it when the chat
changes, and stopping the previous chat's audio (`hooks/useTranscript.ts`) — and the rename and
delete actions, with their dialog and confirmation (`hooks/useChatActions.ts`,
`components/RenameChatDialog.tsx`). A change to any of that is one change.

**The rule for anything added from here:** a behaviour that is identical in both views belongs in a
hook, not copied into both. Stage C is a gradual extraction for exactly this reason — the duplicated
half is being moved out piece by piece, each piece verified on its own, rather than a rewrite that
would have to guess which differences were intentional.

**Where a shared component takes an element id, the id is a required prop.** The group's rename
dialog labelled `htmlFor="chat-name"` while its input was `id="group-chat-name"`, so its label
reached nothing and the field had no accessible name — a copy-paste that no test would have caught.
Making the caller state the id once, in a prop the component cannot omit, is what keeps the pair
together.

## The Games tab

The library rail has three tabs, and the third is **Games**. It holds installed packs and the runs started from them, because that is how a person thinks about them — the game, and where they are in it.

| Where     | What                                                                    |
| --------- | ----------------------------------------------------------------------- |
| Sidebar   | **Characters**, **Groups**, **Games** — one of three owns the main pane |
| Game pane | The pack's views in a strip, whichever is open, and the save's drawer   |
| Run       | A pack with no run offers **Start a new run**; a run offers **Open**    |

**A pack decides which view to draw and what it reads; it never supplies a component.** The nine view types are the host's, which is why a locked subject is a row a person can read rather than a disabled button, and why every pack's game looks like the app rather than like a page from somewhere else.

**A locked thing is read, not pressed.** The lock badge says _Locked_ and its visible hint names the unmet task prerequisites or state conditions; the row is not a disabled button. That is the "degrade, do not disable" rule applied to progression: the reason is always visible, and the control simply is not there yet.

**A binding is one entry in the chat's Tools menu, and a pill in the header once it exists.** Binding is a low-frequency action; _which run this reply changes_ is a constant fact, and a person should not have to open a menu to learn it. The dialog can create a run as well as choose one, because making someone leave the conversation for the Games tab and come back is the friction that means a feature nobody uses.

**A trace belongs to a conversation, not to the game pane.** It opens from the chat's Tools menu rather than beside the pack's views: the server keys it by chat id, and the store keeps one of a character, a group and a game selected, so the pane could never be open at the same time as the chat it would have to ask about.

**A countdown is the one control that owns its own state.** The task runner's clock lives in the browser because the person is there; the server enforces the floor, so a reload cannot skip the waiting. A timer that cannot be cheated and cannot be lost to a re-render is the whole of what the runner has to get right.

**A schedule is a week, and a day is a fact about the reader.** The `schedule` view is seven columns, Sunday first, each headed by the weekday's name from the message deck and its date in the reader's locale. A slot is a button into the entity, coloured by whether it was attended, and its text is the entity's name plus how many of its tasks that day finished — the number is the fact, the colour is the quick read, and neither is the only way to know. The current day is marked, not highlighted more than a border's worth: it is a position, not an achievement. A completion's day is read in the **viewer's** time zone, because "Monday" is a fact about where the person is standing rather than about UTC, and a day key turned back into a date for the formatter is noon rather than midnight for the same reason.

## Interaction rules

- **Explicit save for configuration.** Network and provider forms use a Save button and a dirty
  indicator. Switching provider, switching settings section, or closing the dialog while dirty opens
  the three-way guard.
- **Test before save.** Provider connection tests run against the unsaved form; saving is a separate action. The TTS and image panels still save before testing and move to this rule in a later stage.
- **Destructive actions confirm.** Deleting a provider, chat, character, group, book or message
  requires a confirmation that names the object and its consequence.
- **Keyboard shortcuts.** Enter submits a form; `Ctrl/Cmd+S` saves the provider form; arrow keys move
  between settings tabs (Home/End jump to the ends); Escape closes the topmost layer.
- **No hover-only actions.** Hover may reveal a secondary affordance, but the same action must be
  reachable from the keyboard and visible on touch.
- **Focus returns.** Closing any dialog or confirmation returns focus to the control that opened it.

## Accessibility

- Text contrast: at least 4.5:1 for normal text and 3:1 for large text. `muted` is the floor; do not
  reduce it with opacity.
- Every icon-only control has an `aria-label`.
- Settings navigation uses `role="tablist"` with `aria-selected`, `aria-controls` and roving
  tabindex; the panel uses `role="tabpanel"`.
- Dialogs use `role="dialog"`/`role="alertdialog"` with `aria-modal` and a labelled title.
- Status strips use `role="status"`; failures use `role="alert"`.
- Touch targets should be at least 32 px and primary actions at least 40 px; the small message
  and list icon rows are still below that, and stage E audits them.
- Motion respects `prefers-reduced-motion`; the stylesheet disables the fade-up and streaming caret
  animations.
- Test at 900, 768 and 390 px, with a keyboard only, and with reduced motion enabled.

## Content style

- Write from the user's side: "Saved API key", not "provider secret payload".
- Actions keep their name through the flow: a button that says "Save changes" produces "Provider
  saved."; a button that says "Delete provider" produces "Provider deleted."
- Errors state what happened and what to do next, without apologizing or being vague.
- Avoid decoration in copy. One sentence is usually enough for a hint.

## Adding a settings section

1. Add an entry to `SECTIONS` in `SettingsDialog.tsx` with a group, an icon and a one-sentence
   description.
2. Give the panel a fixed header and its own scrolling body; use the existing panel components as the
   pattern.
3. If the panel edits saved configuration, hold the form in `useSettingsDraft` and register a
   `SettingsDraftHandle` with `registerDraft`, which the dialog passes to every panel. The leave
   guard follows from that; a panel that forgets to register is a panel whose edits a section switch
   will still destroy.
4. Check the section at 1280, 900 and 390 px, with the keyboard, and in the settings select on
   narrow screens.
5. Update this page if the section introduces a new pattern.
