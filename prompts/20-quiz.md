# Prompt 20 — Either Way (inspired by "quiz", BSD games, 1991–93)

> Read and follow `prompts/wave2-shared.md` and the **Crew and efficiency** section of `CLAUDE.md`
> first. Overrides: your folder is `games/quiz/`, your port is **5299**, no kit changes (list needs in
> your report), `apps/hall/` only for your own catalog line at the very end. Runs in parallel with 19
> (pig).
> Director: **Claude Opus 5.5, effort xhigh**, delegating per the crew rules (suggested split in §7).
> **Owner checkpoint** after the hero frames — review images to `docs/review/<date>-quiz/`.
> The owner delegated the design to the architect on 2026-12-05; decisions below are final unless the
> owner changes them at the checkpoint.

## 0. Sources, title, content rule
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\quiz` — `quiz.c`, `rxp.c`, `quiz.h`,
  `quiz.6.in`, `datfiles/index.in` and the data files (to understand the format and subjects only).
  BSD-licensed code: adapt the mechanics and the answer-pattern language with attribution.
- **Content rule (CLAUDE.md rule 1):** never reuse the text of the quiz data files. **We write every
  question bank ourselves**, from facts checked against reliable references (cite them per subject in
  NOTES.md, with an "as of" date for facts that change, such as capitals and leaders).
- `title: "Either Way"`, `inspiredBy: { program: "quiz", originalTitle: "quiz",
  uiTitle: "the Berkeley random-knowledge quiz", year }` — verify the year. Category `words`,
  directory `/usr/games/words`.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **Any two categories, either direction.** A subject has several columns (e.g. state · capital ·
    abbreviation · flower); you pick any two and it quizzes you from one to the other —
    "country → capital" or "capital → country", "symbol → element" or "element → atomic number".
  - **Forgiving answers.** Every answer is a small pattern language — `a|b` alternatives, `{x}`
    optional parts, `[..]` grouping — so "Vienna" and "Wien" both count, "Brussel", "Brussels" and
    "Bruxelles" too.
  - **A tutorial mode with spaced repetition** (`-t`): missed questions come back, new ones appear
    less often so you learn the old ones.
  - Its subjects are gloriously eclectic — Shakespeare's next line, Inca successors, the meaning of
    flowers, `ed` editor commands, famous locomotives, the capitals of Middle-earth — and its manual's
    only bug: it "is pretty cynical about certain subjects".
- **Tagline:** "Ask it forwards. Answer it backwards."
- **Teaser:** "A quiz show where every topic works both ways: name the capital, or the country it
  belongs to; the element, or its symbol; the baby animal, or its parent. Type your answer — near
  misses with the right spelling variants count — and learn as you go."
- 1–4 players (hot seat), 3–15 minutes, daily: yes.

## 2. What the original does (verify)
Subjects from an index; each subject's categories; any two categories of one subject as question →
answer; type the answer; wrong → try again; empty line → show the right answer; `-t` tutorial
weighting; final "Rights / wrongs / extra guesses / score %"; the pattern language in `rxp.c`
(document it fully — our data format reuses it).

## 3. Design (architect decisions)
- **Subjects (our own banks, all ages, 18 at launch, 40–120 rows each):** Capitals of Europe / Africa
  / Asia / the Americas / Oceania (country · capital · flag drawn in code) · Elements (symbol · name ·
  atomic number) · Baby animals (adult · young) · Animal pairs (male · female) · Collective nouns
  (animal · group, e.g. a murder of crows — spelled out as a group name only) · Greek alphabet (letter
  · name) · Latin phrases (phrase · meaning) · Morse (letter · code — a nod to Dits & Daws) · Chinese
  zodiac (year · animal · next) · Number sequences (sequence · next · name) · Shakespeare (line · next
  line · play — public-domain text) · Classic poetry (line · next line · poet — public-domain only) ·
  Flower meanings (flower · Victorian meaning) · Famous trains (locomotive · name/nickname) · Unix
  commands (what it does · command — the original's `ed` spirit, wider) · US states (state · capital ·
  abbreviation). **Excluded:** fictional worlds under copyright, trademarks, crime and anything not
  all-ages (the original's murder and similar subjects are not carried over).
- **Data format:** our own data files using the original's answer-pattern language (`|`, `{}`, `[]`),
  so alternatives and optional words are natural; a build-time validator checks every pattern and
  every row.
- **Answer modes (Settings, owner rule: alternatives selectable):** **Typed** (the original — forgiving
  patterns plus case/diacritic/whitespace tolerance and one-typo forgiveness on long answers, shown as
  "accepted: did you mean …") · **Multiple choice** (four options generated from the same column;
  faster, Gen-Z friendly; scored lower) — default Typed for Classic, Multiple choice for Party.
- **Modes:**
  1. **Classic** — pick a subject and any two categories, either direction; 20 questions; the
     original's result card (rights, wrongs, extra guesses, score %). Empty answer = reveal (counts as
     wrong), like the original.
  2. **Learn** — the original's tutorial mode: spaced repetition per subject and direction, a mastery
     meter per pair ("Capitals of Europe, country → capital: 74 %").
  3. **Blitz** — 60 seconds, mixed subjects, combo for streaks.
  4. **Party** — 2–4 players on one device, taking turns, multiple choice by default.
  5. **Daily Ten** — ten questions for everyone across subjects; share
     `Either Way #42 · 8/10 · ↔️ 3 reversed · ⏱ 1:44`.
- **Fun detail:** each subject has a one-line "cynical" quip from the host after a wrong answer —
  witty, never mean, our own words (the original's admitted cynicism).

## 4. Art direction — a TV quiz show
- **The studio** drawn in code with real detail: a stage with a curved desk, a big two-sided **flip
  board** (question on one side, answer on the other — it physically flips when you reverse the
  direction), contestant podiums with name lights, spotlights, an audience silhouette, a host character
  (original, expressive, a little wry).
- **Light — Daytime Show:** bright pastel set, clean spotlights. **Dark — Late Night Show:** neon trim,
  deep blue stage, haze in the spotlights.
- **Signature moments:** (1) **the flip** — switching direction flips the giant board and the
  categories swap with a mechanical clatter; (2) a **streak of 5** — the stage lights chase around the
  set; (3) a perfect Daily — confetti cannons and the host's slow clap.
- Flags for capitals are drawn as SVG from their official geometry (verify each), never raster.
- Readability: questions ≥ 40 px at 1280×720; typed input large and clear; colour never the only cue.
- 60 fps at 1920×1080; synthesised sounds (buzzer, ding, flip clatter, audience murmur), quiet by
  default. `demo(seed)`: a Blitz round; `poster`: the flip board mid-flip under late-night neon.

## 5. Gamification
- **Mastery wall:** a tile per subject and direction pair that fills as you master it (Learn mode).
- **Achievements (~12):** first-right · both-ways (master a pair in both directions) · capital-tourist
  (all five capitals subjects at 80 %) · periodic (all elements, symbol → name) · bard (10 Shakespeare
  next lines) · no-reveal (a Classic round with no reveals) · blitz-20 · party-host (a 4-player Party) ·
  typo-forgiven (hidden) · cynic (hear 20 quips) · daily-perfect · daily-regular.
- XP through `reportResult` per the progression rules.

## 6. Engineering and tests
Pattern-language matcher ported faithfully from `rxp.c` (tests on every metacharacter combination);
data validator; question engine (direction, empty fields skipped as in the original, tutorial weighting
reproduced); multiple-choice distractor generator (same column, plausible, never duplicates);
spaced-repetition store. Fact checks: every row carries a source reference in the data repository's
notes; a script flags rows missing one. Playwright (one pass): Classic typed round, reverse direction,
Learn, Blitz, Party with two players, Daily share, exits.

## 7. Crew split (suggested)
- **Opus 5.5:** studio art, host character, flip-board animation, final review of design and copy.
- **Sonnet subagent or Agy Flash:** matcher, engine, validator, tests.
- **Haiku subagent or DeepSeek v4.1 Flash:** drafting question banks from cited references; a second,
  different agent (Sonnet or DeepSeek v4 Pro) spot-checks a random 10 % of rows against the cited
  sources; Opus reviews only the flagged rows.
- Log tokens per agent in `docs/TOKEN-LOG.md`.

## 8. Hero frames (owner checkpoint)
Into `docs/review/<date>-quiz/`, light and dark, full screens: a Classic question with typed input; the
flip moment reversing direction; the Party mode with four podiums. Critique ≥ 3 rounds. Then stop and
wait for the owner.
