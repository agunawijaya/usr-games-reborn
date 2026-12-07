# Prompt 16 — Gone Fishing (inspired by "fish" / go-fish, BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is `games/fish/`,
> your port is **5295**, **use `packages/kit/cards`** (the Art Deco deck from Thirteen Down) without
> changing it — list any card-kit need in your report — and touch `apps/hall/` only for your own
> catalog line at the very end. May run in parallel with other game prompts.
> Recommended: **Claude Opus 5.5, effort xhigh.** **Owner checkpoint** after the hero frames.
> Design discussed and approved with the owner on 2026-10-12.

## 0. Sources and title
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\fish` — `fish.c`, `fish.instr`, `fish.6`.
  BSD-licensed: adapt rules and the computer's two strategies with attribution; credit the authors in
  the file header in `CREDITS.md`.
- `title: "Gone Fishing"`, `inspiredBy: { program: "fish", originalTitle: "go-fish",
  uiTitle: "the Berkeley Go Fish", year }` — take the year from the source.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **Two computer minds.** Normally the computer asks for ranks **in rotation** (2, 3, 4… skipping
    ranks it lacks) — predictable once you notice. Typing `p` at any prompt switches on **pro mode**:
    it remembers the ranks *you* asked for and asks them back.
  - Its instructions promise "I don't look at your hand… honest!", and the manual's only bug is "The
    computer cheats only rarely."
  - A **1-in-1024** chance at the end of a game prints a taunt ("Cheater, cheater, pumpkin eater!" when
    you win, a ruder one when it wins) — chosen by comparing a random number with octal `0723`.
- **What Gone Fishing adds:** Go Fish as an actual pond — cast a line when told "Go Fish!", reel in a
  card, turn every book into a fish for your bucket — with up to three animal rivals whose memories
  differ, a notebook that teaches the memory game, a tournament, a daily pond and a fish collection.
- **Tagline:** "Ask. Remember. Reel them in."
- **Teaser:** "The classic children's card game by a quiet pond. Ask your rivals for cards, remember
  what they asked for, and when someone says 'Go Fish!', cast your line and see what bites. Four of a
  kind becomes a fish in your bucket."
- Category `cards`, directory `/usr/games/cards`, 2–4 players (you + 1–3 AI), 3–8 minutes, daily: yes.

## 2. What the original does (verify)
Seven cards each, the rest face down; random first player; ask only for a rank you hold; the other
player hands over all cards of that rank and you ask again; otherwise "Go Fish": draw one, and if it
is the asked rank you ask again; books of four leave play; the game ends when either hand is empty;
most books wins; Enter shows counts; `p` turns on pro mode; the two strategies above in detail;
the 1-in-1024 taunt.

## 3. Gameplay (owner-approved)
- **Players:** you plus 1–3 AI rivals, chosen before the game.
- **Rivals (original characters, friendly):**
  - **Otto the otter** — forgetful; asks in rotation (the original's normal mode).
  - **Hazel the heron** — remembers what *you* asked (the original's pro mode).
  - **Miso the cat** — remembers every ask and every transfer and infers likely hands (a new, stronger
    mind; never looks at hidden cards — prove it with a test).
- **Rule sets (Settings):** **Standard** (game ends when a hand empties; most books wins) ·
  **All 13 books** (refill empty hands from the pond and play until every book is made) ·
  **Classic 1993** (exactly the original: one rival, seven cards, rotation or pro mode).
- **Memory notebook:** a side panel logging who asked whom for what and what changed hands; **on by
  default for newcomers**, switchable; winning with it off earns a bonus and an achievement.
- **Modes:** **Quick game** · **Tournament** (best of five against rivals that grow smarter: Otto →
  Hazel → Miso → two at once → all three) · **Daily Pond** (one fixed deck order and seat order for
  everyone; score = books; share `Gone Fishing #42 · 6 books · 🐟🐟🐟🐟🐟🐟 · no notebook`).
- **Input:** click a rival, then a rank button (only ranks you hold appear, with your count); keyboard:
  `1`–`3` choose a rival, rank keys (`A`, `2`–`9`, `0` for 10, `J`, `Q`, `K`) ask, Enter repeats the
  last rival; the screen reader announces every ask, answer and book.

## 4. UI/UX and visual
- **Layout:** rivals sit around the pond at the top (name, card count, books), the pond in the centre
  holds the face-down pile, your hand fans at the bottom, the ask bar above your hand, the bucket and
  the notebook on the right (as in the owner-approved mockup).
- **Cards:** the Art Deco deck from `packages/kit/cards`.
- **"Go Fish!":** your line casts into the pond with a splash and ripples; the card is reeled out and
  wriggles like a fish before it flips into your hand. A lucky catch (the rank you asked for) leaps,
  sparkles and you ask again.
- **A book:** the four cards fuse into **that rank's own fish** (13 species, one per rank, original
  designs), which leaps into the bucket.
- **Rivals** are expressive characters with idle, thinking, delighted and grumpy states; their
  "Go Fish!" lines are short and in our own words.
- **Light — Morning Pond:** bright morning, dragonflies, lily pads, reeds, sparkles on the water.
  **Dark — Firefly Pond:** night, fireflies, the moon's reflection breaking into ripples, glowing koi
  deep in the water.
- **Signature moments:** (1) the cast-and-reel; (2) a **golden fish** — rare variant of any species,
  occasionally created by a book, with a shimmering leap; (3) the end of the game: every player's fish
  swim one lap around the pond before the results card.
- Zero raster; water, fish and characters drawn in code (Canvas 2D or WebGL, ADR). 60 fps at
  1920×1080. Sound (synthesised): water ambience, reel click, splash, a cheerful chime per book.
- `demo(seed)`: an AI-only round; `poster`: a golden fish leaping from the moonlit pond.

## 5. Gamification
- **Fish collection:** an album of the 13 species plus their golden variants, with first-catch dates.
- **Easter egg:** the original's 1-in-1024 taunt becomes a rare, funny (never rude) line from the
  rival — plus a hidden achievement for seeing it.
- **Achievements (~12):** first-book · three-books-one-turn · beat-otto · beat-hazel · beat-miso ·
  no-notebook-win · lucky-cast (draw the asked rank three times in one game) · full-house (all 13 books
  game won) · classic-1993 (win the Classic set) · golden-catch · rare-taunt (hidden) · daily-regular.
- XP through `reportResult` per the progression rules.

## 6. Engineering and tests
Pure engine (deal, turns, asks, transfers, draws, books, end conditions for all three rule sets, seeded);
the original's two strategies ported faithfully (tests: rotation order skips ranks not held; pro mode
asks back a rank the user asked when it holds it — as in `promove`); Miso's inference engine with a test
proving it uses only public information; the 1-in-1024 roll reproduced. Balance: win rates of each
rival against a reference bot recorded; Tournament curve smooth. Playwright: mouse and keyboard play,
each rule set, notebook on/off, Tournament flow, Daily share, exits.

## 7. Hero frames (owner checkpoint)
Into `games/fish/docs/media/hero/`, light and dark: mid-game with three rivals and the notebook open; the
cast-and-reel moment; a book turning into a fish (golden variant as a bonus frame). Critique ≥ 5 rounds.
Then stop and wait for the owner.
