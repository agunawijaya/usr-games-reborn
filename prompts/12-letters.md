# Prompt 12 — Chain Letter (inspired by "boggle", Barry Brachman, UBC, 1988, BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is
> `games/letters/`, your port is **5291**, no kit changes (list needs in your report), `apps/hall/` only
> for your own catalog line at the very end. Runs in parallel with 13 (arithmetic) and 14 (signal).
> Recommended: **Claude Opus 5.5, effort xhigh.** **Owner checkpoint** after the hero frames.

## 0. Sources, title, legal
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\boggle` — `README`, `boggle/*.c`,
  `bog.h.in`, `helpfile`, `boggle.6`, `mkdict/`, `mkindex/`. BSD-licensed (the README records the
  author's confirmation); credit Barry Brachman in `CREDITS.md`.
- `title: "Chain Letter"`, `inspiredBy: { program: "boggle", originalTitle: "bog",
  uiTitle: "the 1988 letter-cube word hunt", year: 1988 }`.
- **Trademark (hard rule 3):** "Boggle" is a Hasbro (Parker Brothers) trademark — never in UI, code
  identifiers or docs except CREDITS and the provenance notes. Do not reproduce the commercial game's
  cube letters or its tray look: design **our own letter cubes** from computed English letter and
  bigram frequencies (document the method in NOTES.md; the source's cube table may be studied, not
  copied). Say "cubes", "grid", "chain".
- **Dictionary (owner decision, 2026-10-11): "two independent dictionaries must agree".** A word is
  valid **only if it appears in both SCOWL** (Spell Checker Oriented Word Lists, the source of the
  Hunspell en_US/en_GB spell-check dictionaries) **and ENABLE** (public domain word-game list). Use
  SCOWL's American and British spellings up to a size level you justify in an ADR (large enough for
  real play, small enough to exclude obscure entries). Then apply the content deny-list (no slurs, no
  adult words) and a manual review of a random sample. **Verify both licences from their primary
  sources** (official SCOWL site/repository; the ENABLE public-domain statement), put the notices in
  `LICENSES/`, and record sources, exact versions, sizes before/after intersection and filtering in
  NOTES.md. Merriam-Webster and the commercial tournament lists were considered and rejected (online
  API with daily limits and non-commercial terms; closed licences) — say so in the ADR. Bundle the
  result compressed (a DAWG/trie, lazy-loaded) — no runtime network. **Provenance in the UI:** the
  About page states the sources, versions and word count; hovering any word in the end-of-round reveal
  shows "SCOWL + ENABLE". **No definitions** (they would need another licence).

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **You compete against the dictionary, not a points table.** After three minutes the program
    computes *every* word on the board and scores you as the **percentage of them you found**, with a
    running average over games, then lists every word you missed.
  - Its rule switches change the physics of the grid: `+` lets a cube be reused (but not twice in a
    row), `++` makes every cube adjacent to itself.
  - Typing Escape and a word **shows where that word hides** on the board.
  - The author wrote it to run on a Sun 3 *and an Atari 1040ST*, planned windowing versions he had "no
    plan to actually do", and signed off: "beware: boggle can be addictive!"
  - Limits from another era: at most 200 words per player, and a 25-line screen fits about 130.
- **What Chain Letter adds:** the "you versus the whole dictionary" idea becomes the heart — a living
  coverage meter that fills as you find words and a reveal that maps every word you missed — plus a
  grid you trace with the mouse, chain combos for long words, the original's rule switches as
  playable twists, a daily board, and a duel against an AI word-hunter.
- **Tagline:** "Trace the letters. Find the words. Beat the dictionary."
- **Teaser:** "Sixteen letter cubes, three minutes, and a dictionary that knows every word hiding in
  them. Drag across neighbouring letters to chain words together, light up the grid, and see how much
  of the board you can claim. A 1988 word hunt from a Vancouver computer lab, reborn."
- Category `words`, directory `/usr/games/words`, 1–2 players, 3–6 minutes, daily: yes.

## 2. What the original does (verify)
4×4 grid of six-sided cubes, shuffled and rolled; `qu` on one face; words of ≥ 3 lowercase letters
(`-w` changes it), each next letter adjacent including diagonals, no cube reused (unless `+`/`++`);
three-minute timer (`-t`), pause, help that pauses the timer, give up on a board, locate a word with
Escape; at the end: words found, words missed, percentage and running average; batch mode lists all
words for a given board; a seed option.

## 3. Design
- **Boards:** 4×4 (default), 5×5 "Big grid" (unlocks when the lifetime average coverage reaches
  25 %), 6×6 "Mega grid" (unlocks at 35 %) — the original's running average becomes your
  "board-reading level", shown on the menu. Our own cube
  sets per size; a `Qu` face. Every generated board must contain at least N words (tuned per size)
  so no board feels empty; the Daily guarantees a rich board.
- **Tracing:** drag across cubes (mouse) or type letters (keyboard; the game highlights all valid
  paths for what you typed and commits on Enter). Backtrack by dragging back. Invalid words shake
  softly; repeated words pulse where they were found.
- **Scoring:** points by length (3–4: 1 · 5: 2 · 6: 3 · 7: 5 · 8+: 11) × **chain combo** (finding words
  within 4 s of each other builds ×1.5 → ×2 → ×3); and the original's soul: **coverage %** — your share
  of all words on the board, shown live as a meter, with the lifetime running average like the
  original.
- **Rule twists (the original's switches):** **Echo** (`+`, reuse a cube but not twice in a row) and
  **Mirror** (`++`, a cube is adjacent to itself) as selectable rule cards; records kept per rule.
- **End of round — the reveal:** every missed word is listed and can be hovered to trace it on the grid
  (the original's Escape-locate, made visual); longest missed word highlighted.
- **Modes:** Tutorial (60 s) · **Classic** (3 minutes, 4×4, the original rules) · **Zen** (no timer,
  stop any time) · **Daily Grid** (same board for everyone; share
  `Chain Letter #42 · 38 words · 41% of the board · longest: TRAPEZE · 🟩🟩🟨`) · **Duel** vs an AI
  hunter with five strengths (it plays from the same board in real time; its found words appear as
  ghost traces after the round) · **Pass and play** (two players alternate rounds on the same board).
- **Rare-word book (owner-approved):** every word you find is filed in a personal collection book;
  words carry a rarity tier computed **from SCOWL's size levels** (common → uncommon → rare → very rare;
  no extra data source), with foil-style stamps for rare finds; the book shows progress per tier and
  per first letter. Finding a new very-rare word gets its own small celebration.
- **Achievements (~12):** first-chain · eight-letters · coverage-50 · coverage-75 · combo-x3 ·
  qu-word · echo-master · mirror-master · mega-grid · beat-the-hunter (strongest) ·
  average-climber (lifetime average up 10 points) · daily-regular.

## 4. Art direction — the showcase
- **The cubes:** chunky, tactile 3D cubes (rounded edges, subtle ambient occlusion, soft studio
  lighting) with crisp letters; at the start of each round they **tumble and settle** into the grid
  with physical clatter; a traced chain lights each cube in sequence with a glowing ribbon that flows
  through their centres.
- **Light — Studio:** bright pastel set (peach, mint, butter) with soft shadows and a gentle glossy
  sheen on the cubes; found words fly off as little paper tags into a word wall.
- **Dark — Arcade Glow:** cubes become glass blocks with letters lit from inside, the ribbon is
  neon, the background a slow aurora; found words stack as glowing tiles.
- **Signature moments:** (1) **a long word** (7+) — the ribbon flares, the traced cubes pop up and spin
  once, the word stamps onto the word wall with a chord; (2) **the reveal** — the whole grid lights up
  with every possible word as a web of faint ribbons, and the coverage ring fills to your percentage.
- Readability: letters ≥ 40 px on 4×4 at 1280×720; traced path also shown by numbers on cubes for
  colour-blind players. Reduced motion: no tumble, instant settle; no spin.
- WebGL for cubes (three.js lazy-loaded) or a high-quality Canvas 2D 3D fake (ADR). 60 fps at
  1920×1080. Sound: wooden clatter on the roll, rising notes per letter in a chain, a chord on a word.
- `demo(seed)`: the AI hunter playing; `poster`: tumbling glass cubes mid-air above a glowing grid.

## 5. Engineering and tests
Pure engine: cube sets, seeded rolls, adjacency for each rule switch, word search (all words on a board
via the trie, fast enough for 6×6 in < 100 ms in a worker), scoring, coverage, AI hunter (word picks
timed by strength), daily. Faithfulness tests: adjacency, no reuse, `+`/`++` semantics, `qu`, minimum
length, coverage % against a reference solver. Dictionary build script with the licence notice and
filter report. Playwright: mouse tracing, keyboard entry, invalid/duplicate feedback, reveal hover,
each mode, daily share, exits.

## 6. Hero frames (owner checkpoint)
Into `games/letters/docs/media/hero/`, light and dark: a round in play with a long chain mid-trace and
the coverage meter; the reveal web of all words; the cube-tumble at the start of a round. Then stop.
