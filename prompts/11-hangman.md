# Prompt 11 — Before the Tide (inspired by "hangman", Ken Arnold, BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is
> `games/hangman/`, your port is **5290**, no kit changes (10-canfield owns `packages/kit/cards` in
> this run; you do not need it). Runs in parallel with 10 (canfield) and any P1 session.
> Recommended: Claude Opus 5.5, effort xhigh. **Owner checkpoint** after the hero frames.

## 0. Sources and title
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\hangman` — every `.c`/`.h` file and
  `hangman.6.in`. BSD-licensed: adapt rules with attribution; credit Ken Arnold in `CREDITS.md`.
- `title: "Before the Tide"`, `inspiredBy: { program: "hangman", originalTitle: "hangman",
  uiTitle: "the Berkeley word-guessing game", year }` — take the year from the source; omit if unsure.
- **Reframe (all ages, hard rule):** no gallows, no noose, no figure in danger, and the words
  "hang", "hangman", "noose" appear nowhere in UI (only in CREDITS and the provenance notes). Each
  wrong guess brings a wave against a **sandcastle**; seven waves and the tide takes it.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **It is scored like golf.** The game keeps your *average number of mistakes* per word — lower is
    better — and a lost word counts as **nine** mistakes, two more than the seven you are allowed.
  - **The word picker is biased.** It jumps to a random byte in the dictionary file and takes the
    *next* line, so a word that follows a long word is more likely to be chosen, and the very first
    word in the file can never be picked. It also only accepts all-lowercase words of six letters or
    more, so names never appear.
  - The "graphics" are a nine-line ASCII drawing; each mistake adds one character at a fixed screen
    position.
  - Its author, Ken Arnold, also wrote the curses screen library that this and many BSD games use.
- **What Before the Tide adds:** a living beach drawn in code, a castle that crumbles a piece per
  mistake, the golf-style average kept as the soul of the score, a fair word picker, themed word
  decks written by us, a daily word, and a two-player mode where one player sets the word.
- **Tagline:** "Guess the word before the sea does."
- **Teaser:** "A sandcastle, an incoming tide and a hidden word. Every right letter carves a window;
  every wrong one sends a wave. Seven waves and the beach takes it back. The Berkeley word game,
  rebuilt on a beach drawn entirely in code."
- Category `words`, directory `/usr/games/words`, 1–2 players, 2–10 minutes, daily: yes.

## 2. What the original does (verify)
Seven mistakes allowed; one letter per guess; repeated or non-letter guesses rejected with a message
and no penalty; the word must be all lowercase and at least six letters (`-m` changes the minimum,
`-d` the word list); the running "current" and "overall" averages, with a loss scored as nine; the
picker described above; "Another word?" loop.

## 3. Design
- **Rules:** seven waves (mistakes). Standard rules use a **fair picker** (uniform over the deck);
  Classic mode keeps the six-letter minimum and the golf average exactly (including nine for a loss).
- **Score:** the **tide average** — your average waves per word, lower is better — shown prominently
  with the session and lifetime values, like the original. Daily and records use it too; a clean word
  (no waves) is celebrated.
- **Word decks (our own, written for this game, all ages):** a core English deck of about 3 000 common
  words of 4–12 letters chosen for being fun to guess (not obscure), plus themed decks of about 150
  words each: Ocean · Space · Food · Animals · Music · Weather · Sports · Computing history (with a
  one-line note on each word shown after the round). Every word passes the content deny-list and a
  family-friendly review; record the method in NOTES.md. Difficulty tiers by length and letter
  rarity, computed, not guessed.
- **Help (costs a wave):** "Lighthouse" reveals the most common missing letter at the price of one
  wave; never in the Daily.
- **Modes:** Tutorial (40 s) · **Beach day** (endless words from a chosen deck, golf average) ·
  **Daily Word** (one word for everyone; share `Before the Tide #42 · 🏰 2 waves · 🟨🟨⬜⬜⬜⬜⬜`) ·
  **Classic** (core deck, six-letter minimum, the original's scoring) · **Duel** (two players on one
  device: one types a secret word behind a privacy screen, the other guesses; swap) · **Tide runs**
  (10 words in a row, the castle repairs one piece per clean word; how far before the tide wins?).
- **Achievements (~12):** first-castle · clean-sweep (a word with no waves) · par-golfer (session
  average under 2 over 10 words) · last-wave (win on the seventh wave) · long-word (12 letters) ·
  deck-explorer (a word from every deck) · historian (10 Computing history words) · duelist ·
  tide-runner (a full 10-word run) · no-lighthouse (20 words without help) · classic-at-heart (5
  Classic words in a row) · daily-regular.

## 4. Art direction — the showcase
- **The beach (always alive):** a sandcastle centre stage on a wide beach; the sea breathes in and out;
  foam lines draw themselves along the shore; crabs scuttle, gulls glide past, footprints fade.
- **The castle:** built from seven readable sections (flag, two towers, wall, gate, moat bank, base).
  A correct letter carves a window or adds a shell decoration (the castle grows lovelier as you get it
  right); a wrong letter sends a wave that surges up the sand and washes one section away with sand
  sliding and dissolving — physical and beautiful, never sad-violent.
- **Letters:** the alphabet as shells and pebbles in the sand (an on-screen keyboard that also takes
  physical keys); used letters sink into the sand; the hidden word is written as slots drawn in wet
  sand that fill in with a satisfying stroke.
- **Light — Midday:** turquoise water, white sand, bright sun, sparkles on the waves.
- **Dark — Moonlit Tide:** a night beach; waves glow with bioluminescence when they break, the castle
  is lit by a little lantern inside, stars reflect in the wet sand.
- **Signature moments:** (1) **win** — the flag unfurls, the castle's windows light up, and the next
  wave stops just short and turns into a fan of glowing spray (dark) or a rainbow mist (light);
  (2) **loss** — the seventh wave, a slow, beautiful swell that smooths the castle back into a dune; the
  word is written in the sand by the retreating water.
- Readability: word slots ≥ 48 px at 1280×720; used letters stay readable (dimmed, not hidden).
- WebGL for water (or a polished Canvas 2D fake; decide in an ADR), 60 fps at 1920×1080. Sound:
  synthesised surf, gulls, a soft chime per correct letter, a whoosh per wave. `poster`: the moonlit
  castle with glowing breakers.

## 5. Engineering and tests
Pure engine (rules, both pickers, golf average, Lighthouse, modes), deck files as plain JSON with a
build-time validator (lowercase, length, deny-list, no duplicates across tiers). Faithfulness tests:
the original picker's bias reproduced in Classic's test harness (not used in play), the nine-for-a-
loss rule, rejection of repeated guesses. Playwright: keyboard and mouse play, Daily share, Duel
privacy screen, Tide run repairs, reduced motion (waves become fades), exits.

## 6. Hero frames (owner checkpoint)
Into `games/hangman/docs/media/hero/`, light and dark: mid-round with two sections washed away and a
wave cresting; the win moment; the title screen with the beach in attract mode. Then stop.
