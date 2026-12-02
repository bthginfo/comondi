## Format

```text
---
title: Title of the presentation
subtitle: Occasion · date
lang: en
---

layout: title
eyebrow: Occasion · date
title: The headline as a full sentence.
subtitle: The second, calmer line.
chips: Topic A | Topic B | Topic C
notes: |
  What I say on this slide, 40 to 90 words.

---

layout: cards
title: Three reasons it pays off.
items:
  - icon: shield
    title: Secure
    text: One sentence of explanation.
  - icon: bolt
    title: Fast
    text: One sentence of explanation.
  - icon: team
    title: Together
    text: One sentence of explanation.
notes: |
  Speaker notes.
```

- Head block at the very top between two `---` lines: `title`, `subtitle`, `lang` (`en` or `de`).
- Every slide starts with `layout:` and ends before a `---` line.
- Fields: `field: value`, at the start of the line, lower case, with the field names below.
- Lists: `items:` and below it `  - title: …`; further fields of the same entry indented by four spaces underneath.
- `notes: |` is the last field of every slide; every line below it indented by two spaces.
- Bilingual (English and German with a switch): `languages: en, de` and `title@de:` in the head block. Every text field gets its translation `field@de:` right below it, in list entries too, and `notes@de: |` after `notes`.
- Emphasis in text: `**bold**`, `*accent*` – at most one per text.

## Layouts – only these, with these fields

Every slide can have `eyebrow` (kicker line), `title`, `subtitle`, `lead` (one explaining sentence) and `notes`.

- `title` – opening: `chips: A | B | C`
- `agenda` – agenda: `items` (title, text)
- `chapter` – chapter divider: `title`, `lead`
- `statement` – one big statement: `text`, `accent` (the punchline)
- `bullets` – 3–5 points: `items` (title, text)
- `cards` – 2–6 cards: `items` (icon, title, text)
- `process` – 3–6 steps: `items` (icon, title, text)
- `phases` – phases with “we are here”: `items` (icon, title, text), `current` (number)
- `timeline` – milestones: `items` (date, title, text), `current` (number)
- `stats` – 2–4 big numbers: `items` (value, label, text), `source`
- `compare` – before / after: `left`, `leftitems`, `right`, `rightitems` (each title, text)
- `table` – comparison table: `labels: Criterion | A | B`, `items` (title, values: x | y)
- `columns` – column chart: `unit`, `items` (label, value), `source`
- `donut` – shares of a whole: `items` (label, value), `center`, `source`
- `roadmap` – initiatives over time: `labels: Q1 | Q2 | Q3 | Q4`, `items` (lane, title, from, to)
- `checklist` – tasks with status: `items` (title, text, state: done | next | open | risk)
- `summary` – summary: `items` (title, text), `recommendation`
- `orbit` – system around a core: `core`, `items` (icon, title) 4–6
- `textcols` – 2–4 text columns: `items` (title, text)
- `qa` – questions and answers: `items` (title = question, text = answer)
- `quote` – a real quote: `quote`, `name`, `role`
- `media` – image and text: `image` (image idea in one sentence), `items` (2–4 short points)
- `people` – team: `items` (name, role, text)
- `closing` – closing: `title`, `lead`, `contacts` (list: e-mail, phone, link)

Icons – only these names: `add` · `api` · `apps` · `arrowBack` · `arrowDown` · `arrowForward` · `arrowUp` · `audit` · `award` · `bolt` · `box` · `brain` · `bug` · `building` · `calendar` · `call` · `camera` · `cancel` · `car` · `cart` · `certificate` · `chart` · `chat` · `check` · `checkCircle` · `checklist` · `chevronLeft` · `chevronRight` · `chip` · `clock` · `close` · `cloud` · `code` · `compass` · `construction` · `contrast` · `copy` · `darkMode` · `dashboard` · `database` · `delete` · `devices` · `doc` · `dot` · `download` · `edit` · `energy` · `error` · `euro` · `expand` · `eye` · `eyeOff` · `factory` · `feedback` · `filter` · `fingerprint` · `flag` · `folder` · `fullscreen` · `fullscreenExit` · `globe` · `grid` · `handshake` · `health` · `heart` · `help` · `history` · `home` · `hub` · `idea` · `image` · `info` · `insights` · `inspect` · `key` · `lab` · `language` · `law` · `layers` · `leaf` · `lightMode` · `link` · `lock` · `loop` · `mail` · `map` · `medical` · `mic` · `money` · `more` · `motion` · `move` · `northEast` · `notes` · `palette` · `panelClose` · `panelOpen` · `pause` · `person` · `phone` · `pie` · `pin` · `plane` · `play` · `policy` · `print` · `puzzle` · `question` · `quote` · `recycle` · `redo` · `remove` · `replay` · `robot` · `robotArm` · `rocket` · `route` · `save` · `saveAs` · `school` · `science` · `search` · `sensor` · `settings` · `shield` · `ship` · `slideshow` · `solar` · `sparkle` · `speed` · `star` · `target` · `team` · `terminal` · `text` · `thumb` · `timeline` · `tools` · `train` · `tree` · `trend` · `trendDown` · `trophy` · `truck` · `tune` · `undo` · `upload` · `userCheck` · `verified` · `video` · `warehouse` · `warning` · `water`

## Rules

1. One message per slide. `title` is a full sentence with a full stop (at most about 8 words), `subtitle` the second line.
2. Lists with 3–5 entries, short texts (at most about 14 words).
3. Never the same layout three times in a row. Every 4–6 slides a breather (`statement` or `chapter`), chapters from 12 slides on.
4. About one slide per minute: 10 minutes → 10–12 slides, 20 minutes → 16–20 slides.
5. No invented numbers, quotes, names or sources. If something is missing: placeholder `[…]` and a hint in `notes`.
6. No HTML, no links, no file names. Images: `image:` with an image idea in one sentence – it becomes a placeholder the user replaces.
7. No emoji.
