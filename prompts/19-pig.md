# Prompt 19 — Oinkway (inspired by "pig", BSD games, 1992–93) — Pig Latin, plus the folk dice game Pig

> Read and follow `prompts/wave2-shared.md` and the **Crew and efficiency** section of `CLAUDE.md`
> first. Overrides: your folder is `games/pig/`, your port is **5298**, no kit changes (list needs in
> your report), `apps/hall/` only for your own catalog line at the very end. Runs in parallel with 20
> (quiz).
> Director: **Claude Opus 5.5, effort xhigh**, delegating per the crew rules (suggested split in §7).
> **Owner checkpoint** after the hero frames — review images to `docs/review/<date>-pig/`.
> Design decided with the owner on 2026-12-05.

## 0. Sources, title, the correction
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\pig` — `pig.c`, `pig.6`. BSD-licensed:
  adapt the translation rules with attribution (Regents of the University of California, 1992–93).
- **Correction recorded by the architect:** the Hall's placeholder called this game "Dice
  push-your-luck". That was wrong: BSD `pig` is a **Pig Latin translator**, not a dice game. The owner
  chose to keep **both**: the Pig Latin game (the faithful port) and the folk dice game **Pig** (an
  owner-approved addition, not from BSD — record it in CHANGES-FROM-ORIGINAL). One Hall entry; the
  player switches between the two **in Settings and on the title screen**.
- `title: "Oinkway"` (the Pig Latin of "oink"), `inspiredBy: { program: "pig", originalTitle: "pig",
  uiTitle: "the Berkeley Pig Latin filter", year: 1993 }` — verify the year. Category `words`,
  directory `/usr/games/words` (update the placeholder's category from cards to words).

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **The manual is written in Pig Latin** — its description reads "Ethay igpay utilityway eadsray
    ethay andardstay inputway…" and ends "Usefulway orfay eneratinggay onthlymay eportsray."
  - Feed it a word longer than 1 024 letters and it gives up: **"ate too much!"**
  - The rules in `pigout`: vowel-initial words take "way"; leading consonants move to the end before
    "ay"; "qu" travels as one unit; "y" is a vowel except at the start; a capitalised word stays
    capitalised; an all-caps word becomes WAY/AY.
- **Tagline:** "Ellohay! Can you speak pig?"
- **Teaser:** "Two piglets are gossiping in Pig Latin and the farmer can't keep up — can you? Decode
  secrets, encode your own, and when the gossip's done, roll the dice in the farmyard's favourite
  push-your-luck game. From a 1993 Berkeley filter whose manual is written in Pig Latin."
- 1 player (dice: 1–4 with AI), 2–10 minutes, daily: yes.

## 2. Game one — Pig Latin (the faithful port)
- **Translator core:** the exact `pigout` rules as the engine's reference implementation (tests
  reproduce the original on a large word sample, including qu, y, capitals, all-caps, punctuation
  passing through). **Dialect setting** (owner rule: alternatives are player-selectable): **Berkeley**
  (exactly the original: "way" for vowel words) · **"-yay"** · **"-hay"** — the three common
  playground variants; the Daily always uses Berkeley.
- **Vocabulary:** words from the collection's **SCOWL ∩ ENABLE** list (reuse the existing build
  script and data module from Chain Letter / BL-003; common size levels for answers), plus our own
  short phrases for gossip lines.
- **Modes:**
  1. **Decode** — a Pig Latin word or short phrase appears; type the English. Timer optional (Rush /
     Calm, like Number Sprint). Difficulty climbs from short vowel words to consonant clusters, "qu",
     "y" and capitals.
  2. **Encode** — the reverse: type the Pig Latin; the game explains a wrong answer by showing which
     rule applied (move the "str", keep "qu" together…).
  3. **Eavesdrop** (signature mode) — two piglet characters whisper a short gossip story in Pig Latin,
     line by line, faster each round; catch the secret (who hid the farmer's boots?) by answering
     questions about it.
  4. **Secret Notes** — type a message, get it in Pig Latin (any dialect), copy it, or decode a note a
     friend sends; a "too long" message gets the original's "ate too much!" in a speech bubble.
  5. **Daily Gossip** — one gossip story for everyone; share `Oinkway #42 · decoded 9/10 · 🐷 1:52`.

## 3. Game two — Pig, the folk dice game (owner addition)
- **Rules (Standard):** on your turn roll one die as often as you like, adding to a turn total; roll a
  1 and the turn total is lost; "hold" to bank it; first to 100 wins.
- **Variants (Settings):** **Two-dice Pig** (one 1 loses the turn total, double 1s lose everything) ·
  **Big Pig** (doubles score double) · target 50 / 100.
- **Players:** you plus 1–3 AI farm animals (original characters) with **human-like judgement**:
  the cautious hen (holds early), the reckless goat (pushes too far), the steady cow (holds near 20),
  the clever fox (adapts to the score gap but sometimes misreads it). No perfect play; each makes
  plausible mistakes. Hot-seat humans allowed.
- **Coach (switchable):** shows the chance of busting on the next roll and a "hold now?" hint drawn
  from optimal-play tables; off in the Daily.
- **Daily Dice:** a fixed roll sequence against the steady cow; share `Oinkway Dice #42 · won 100–87`.
- Points only; no stakes (CLAUDE.md rule 11).

## 4. Art direction — one farm, two games
- **The farmyard** drawn in code with real detail (no lazy shapes): a red barn with planked walls and a
  hayloft, a fence with weathered posts, a mud puddle, a feed trough, chickens, a weather vane. The
  **piglet characters** (two gossips with distinct looks and expressions) and the **dice animals** are
  expressive, animated characters.
- **Pig Latin game:** speech bubbles, whispers that wobble, letters that hop to the end of a word when
  a translation is shown (the rule made visible: consonants jump over and "ay" lands with a squeak).
- **Dice game:** chunky wooden dice tumbling in the feed trough with real physics; a bust (a 1) makes
  the piglet slip into the mud with a splash.
- **Light — Sunny Farm:** morning sun, blue sky, long shadows. **Dark — Barn Night:** lanterns in the
  barn, moon and stars, fireflies, warm window glow.
- **Signature moments:** (1) a perfect Eavesdrop round — the farmer finally hears the secret and the
  piglets blush; (2) a dice win — confetti of straw and a happy oink chorus.
- Canvas 2D or WebGL (ADR), 60 fps at 1920×1080; synthesised sounds (oinks, clucks, dice clatter,
  splash), quiet by default. `demo(seed)`: an Eavesdrop round; `poster`: two piglets whispering by the
  barn at dusk with a Pig Latin speech bubble.

## 5. Gamification
- **Farm album:** every gossip story you've cracked, and a sticker per dialect mastered.
- **Achievements (~12):** first-oink (first decode) · qu-queen (decode 10 "qu" words) · y-not (10
  y-words) · all-caps (an all-caps phrase) · dialect-hopper (play all three dialects) · eavesdropper (a
  perfect Eavesdrop) · ate-too-much (hidden: trigger the original's message) · pig-out (win dice Pig) ·
  hundred-in-one (reach 100 in a single turn) · beat-the-fox · daily-gossip-7 · daily-regular.
- XP through `reportResult` per the progression rules.

## 6. Engineering and tests
Translator engine with golden tests against the original's behaviour (captured outside the repo if
you can build `pig.c`; otherwise a rule-by-rule test table); reverse decoder with ambiguity handling
(several English words can map to one Pig Latin form — accept any valid dictionary word). Gossip
story generator from our own templates and the word list. Dice engine (all variants), AI personalities
with tested human-like error rates, optimal-hold tables for the coach. Playwright (one pass, not per
variant): a Decode round by keyboard, an Eavesdrop round, a dice game by mouse, dialect and game switch
in Settings, daily share, exits.

## 7. Crew split (suggested)
- **Opus 5.5:** game design details, the farm art, characters and animations, final review.
- **Sonnet subagent or Agy Flash:** translator, decoder, dice engine, AI personalities, tests.
- **Haiku subagent or DeepSeek v4.1 Flash:** gossip story templates (our own words), achievements data,
  docs drafts. Opus reviews the copy once.
- Log tokens per agent in `docs/TOKEN-LOG.md`.

## 8. Hero frames (owner checkpoint)
Into `docs/review/<date>-pig/`, light and dark, full screens: an Eavesdrop round mid-gossip; Decode with
the letters hopping; the dice game mid-turn with the farm animals. Critique ≥ 3 rounds. Then stop and
wait for the owner.
