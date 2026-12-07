# Prompt 18 — Fifteen-Two (inspired by "cribbage", Earl T. Cohen and Ken Arnold, BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is
> `games/cribbage/`, your port is **5297**, **use `packages/kit/cards`** (the Art Deco deck) without
> changing it — list card-kit needs in your report — and touch `apps/hall/` only for your own catalog
> line at the very end. May run in parallel with other game prompts.
> Recommended: **Claude Opus 5.5, effort xhigh.** **Owner checkpoint** after the hero frames.
> Design discussed and approved with the owner on 2026-10-15.

## 0. Sources and title
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\cribbage` — every `.c`/`.h` file,
  `cribbage.6`, `cribbage.n`, `macro`. BSD-licensed: adapt rules, scoring and the computer's strategy
  with attribution; credit Earl T. Cohen (logic) and Ken Arnold (screen interface) in `CREDITS.md`.
- `title: "Fifteen-Two"`, `inspiredBy: { program: "cribbage", originalTitle: "cribbage",
  uiTitle: "the Berkeley cribbage", year }` — take the year from the source.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **The player counts their own hand** — the program never does it for you. Claim too much and you
    get only the true score **while the computer takes 2 points**; claim too little and the rest is
    simply lost ("You should have taken 12, not 8!"). The `-e` flag explains the correct count.
  - **"19" means zero.** Typing 19 as your score is read as 0 — the old cribbage joke that 19 is the
    one impossible hand.
  - The computer cheers "YOU DOUBLE SKUNKED ME!" / skunk messages, and draws an ASCII peg board.
  - Short game to 61 or long game to 121; the instructions are a full rules primer.
- **What Fifteen-Two adds:** counting you can **see** — every fifteen, pair and run lights up as the
  points add up — a beautiful wooden peg board, three AI levels, a counting trainer and a daily
  "best discard" puzzle.
- **Tagline:** "Fifteen-two, fifteen-four… see every point."
- **Teaser:** "The old pub card game with a peg board, finally easy to follow. Play to 31, throw two
  cards to the crib, and watch every fifteen, pair and run light up as your pegs leap down the board.
  Count it yourself the 1980 way — or let the cards count for you."
- Category `cards`, directory `/usr/games/cards`, 2 players (you vs AI), 10–30 minutes, daily: yes.

## 2. What the original does (verify)
Six-card deal, two to the crib, cut for the starter (his heels = 2 to the dealer); the play to 31 with
fifteens, pairs/royal pairs, runs, go and last card; the show (fifteens, pairs, runs, flush, nobs) for
both hands and the crib; skunk and double skunk; games to 61 or 121; the player scores their own hand
with the over/under-count rules above and "19 = 0"; `-e` explanations; the computer's discard and play
strategy (document how it chooses).

## 3. Gameplay (owner-approved)
- **Opponent:** one AI at three levels — **Beginner** · **Classic** (Earl Cohen's strategy ported
  faithfully) · **Sharp** (chooses discards by computing the expected hand + crib value over every
  possible starter, and pegs with lookahead).
- **Length:** to 61 (short) or 121 (long).
- **Counting (Settings):** **Automatic** (default for new players — combinations light up one by one and
  are scored for you) · **Count yourself** (you enter a total; the game then shows the correct count,
  no penalty) · **Classic 1980** (exactly the original: over-count → true score and the AI takes 2;
  under-count → the rest is lost; "19" = 0; the explanation shown afterwards).
- **Coach (switchable):** during the discard, a hint showing which two cards to throw and the average
  points of each choice; during the play, a hint for the best card. Off in the Daily.
- **Modes:** **Game** (61 or 121) · **Counting trainer** (count random hands against the clock; the
  combinations are revealed after each answer) · **Daily Discard** (the same six cards for everyone;
  choose two for the crib and compare with the optimal choice; share
  `Fifteen-Two #42 · discard 98% of best · 🃏🃏`).
- **Input:** click or drag cards; keyboard: arrows to move between cards, Enter/Space to play or
  select, digits to enter counts; screen reader announces running totals and every scoring event.

## 4. UI/UX and visual
- **Layout:** the table with the peg board along one side; your hand at the bottom, the play pile in the
  centre with the running total ("15… 31"), the crib on the dealer's side, the starter card beside the
  deck.
- **Peg board:** a beautiful 3D wooden board drawn in code (grain, inlay, brass pegs), two pegs per
  player that **leapfrog** like the real thing (back peg jumps past the front peg), with a wooden "tok"
  on each move.
- **Counting moment (the heart of the game):** cards forming a fifteen are linked by glowing lines one
  combination at a time, pairs pulse, runs slide into order, flush cards share a shimmer, nobs gets a
  small spark; each combination adds to a running panel with a soft chime. (Use correct counts — test
  the scorer exhaustively.)
- **Signature moments:** a **29 hand** (the maximum, very rare) — the cards turn gold and a special
  celebration plays; **skunk** — a playful stamp on the board; reaching exactly **31** — the pile snaps
  shut with a satisfying sound.
- **Cards:** the Art Deco deck from `packages/kit/cards`.
- **Light — Porch:** a wooden porch table in late afternoon sun. **Dark — Fireside:** a table by a
  fireplace, warm firelight flickering on the board.
- Canvas 2D or WebGL (ADR); 60 fps at 1920×1080. Sound (synthesised): peg taps, card snaps, chimes per
  combination, a crackle of fire in the dark look. `demo(seed)`: an AI-vs-AI hand with counting;
  `poster`: the glowing count of a big hand over the wooden board by firelight.

## 5. Gamification
- **Hand records:** an album of your best hands (20+) with their cards and counts; the legendary 29 as a
  target slot.
- **Achievements (~12):** thirty-one · his-heels · twenty-plus · twenty-four-plus · perfect-29 ·
  skunk · double-skunk · perfect-counter (a full game counted correctly in Classic 1980) · beat-sharp ·
  trainer-50 (50 hands counted correctly) · long-game (win to 121) · daily-regular.
- XP through `reportResult` per the progression rules.

## 6. Engineering and tests
Pure engine (deal, discard, cut, play with all pegging rules, show, crib, skunk, games to 61/121; seeded).
**Scorer tested exhaustively** (all hands + starters checked against an independent brute-force counter;
known hands incl. 29 and the "19" impossibility). The original's strategy ported and tested on recorded
positions where possible; Sharp's expected-value discard verified against brute force. Classic 1980
counting rules tested (over/under/19). Balance: Beginner < Classic < Sharp over 2 000 games, recorded.
Playwright: a full short game by mouse and by keyboard, all three counting modes, coach on/off, trainer,
daily share, exits.

## 7. Hero frames (owner checkpoint)
Into `games/cribbage/docs/media/hero/`, light and dark: the play to 31 mid-hand with pegs on the board;
the counting moment with fifteens lit; a 29-hand celebration. Critique ≥ 5 rounds. Then stop and wait
for the owner.
