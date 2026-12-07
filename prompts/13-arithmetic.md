# Prompt 13 — Number Sprint (inspired by "arithmetic", "factor", "primes" and "number", BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is
> `games/arithmetic/`, your port is **5292**, no kit changes (list needs in your report), `apps/hall/`
> only for your own catalog line at the very end. May run in parallel with 12 (letters).
> Recommended: **Claude Opus 5.5, effort xhigh.** **Owner checkpoint** after the hero frames.
> Design discussed and approved with the owner on 2026-10-11.

## 0. Sources and title
- Reference (read-only), all in `E:\Projects\BSDGames\BSDGames-master`: `arithmetic/` (Eamonn McManus,
  Trinity College Dublin), `factor/` and `primes/` (Landon Curt Noll), `number/`. Read every `.c`, `.h`
  and `.6` file. BSD-licensed: adapt with attribution; credit each author in `CREDITS.md`.
- `title: "Number Sprint"`, `inspiredBy: { program: "arithmetic", originalTitle: "arithmetic, factor,
  primes, number", uiTitle: "four Unix number tools", year }` — take years from the sources.
- One game, four modes (one per original program), **two visual themes** the player picks in Settings
  (§4). Same rules and screens in both themes; only art, animation and sound differ.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **arithmetic is a clean-room clone.** Its author rebuilt the Unix original "without examining the
    source code", listed the original's bugs he chose not to copy (an infinite loop on `/ 0`, garbage
    read as zero), and replaced its forever-grudge with a **bias that forgives**: every wrong answer
    gives its numbers five extra chances of coming back, one fewer each time they do — an early
    spaced-repetition system. The manual says it "cannot be persuaded to tell you the right answer".
  - Its division problems quietly use whole-number division: the left side hides a remainder and the
    answer is the quotient.
  - **factor and primes were written by a record-breaking prime hunter**, Landon Curt Noll, whose man
    page signature advertises "a good prime" — and whose own `primes` manual says it "won't get you a
    world record". `factor`'s bugs section: it "cannot handle the 10 most wanted factor list".
  - **number** spells numerals out in English, one magnitude per line; it understands fractions but
    not exponents.
- **Tagline:** "Fast sums. Prime splits. Beat your own time."
- **Teaser:** "Fire off sums against the clock, split numbers into their primes, sweep a board clean of
  everything that isn't prime, and spell big numbers out in words. Four little Unix number tools,
  turned into one fast, good-looking game — on a running track or in a glowing atom lab, your pick."
- Category `numbers`, directory `/usr/games/numbers`, 1 player, 2–10 minutes, daily: yes.

## 2. What the originals do (verify)
- `arithmetic`: operations from `+-x/` (repeat a key to weight it), range (default 10), the operand
  rules per operation, 20-question blocks with rights/wrongs/score % and time per problem, the penalty
  lists (5 extra chances, decay on use), must answer correctly before moving on, never reveals answers.
- `factor`: prime factors of 32-bit signed integers, repeated factors listed, input rules.
- `primes`: primes in [start, stop) up to 4 294 967 295 via a sieve with pattern tables (`pattern.c`,
  `pr_tbl.c`) — document how the sieve uses them.
- `number`: English words for numbers incl. fractions, one magnitude per line or `-l`.

## 3. Gameplay (owner-approved)

### 3.1 The four modes
1. **Quick Sums (from arithmetic) — the core.** A problem appears (`7 × 8 = ?`); type the answer and
   press Enter; the next appears instantly. **A block is 20 problems**; the block card shows rights,
   wrongs, score % and seconds per problem, like the original. A wrong answer does **not** move on —
   the player must get it right (the original's rule). **The answer is never shown**; after three
   wrong tries a **visual hint** appears (e.g. 7 × 8 drawn as 7 rows of 8 dots, or a split like
   7 × 8 = 7 × 4 × 2), never the number. Levels climb from addition 0–10 → subtraction →
   multiplication → division → larger ranges; the player can also set operations and range freely
   (the original's `-o` and `-r`). Division states its rule honestly ("whole-number answer");
   a later level shows remainders explicitly.
2. **Split (from factor).** A number appears (`360`); click (or type) a prime that divides it; the
   number shrinks (`→ 180`); continue until only primes remain (`360 = 2 × 2 × 2 × 3 × 3 × 5`, shown
   also as `2³ × 3² × 5`). A prime that doesn't divide bounces back and costs time. Levels grow the
   numbers; the final level's numbers are "most wanted" — hard but still 32-bit.
3. **Sieve (from primes).** A board of numbers (1–100, later 1–400 and ranges like 1 000–1 200). Click
   a prime to sweep all its multiples off the board; what's left are the primes. Goals: finish fast and
   with as few clicks as possible; clicking a composite costs time.
4. **Spell It (from number).** A number appears (`4,215`); build its English words from word tiles
   (or type them): *four thousand two hundred fifteen*. Reverse: words appear, type the numeral.
   Later levels add big numbers (up to 9 digits) and fractions, as the original supports.

### 3.2 The forgiving tutor (the original's best idea, made visible)
Numbers the player gets wrong come back more often — five extra chances each, one fewer every time
they appear — exactly the original's penalty lists. A small panel "**Numbers in training**" shows them,
fading as they are forgiven. Persist it per player.

### 3.3 Tempo
Every mode has **Rush** (against the clock; score includes speed) and **Calm** (no timer; accuracy
only). Rush is the default in the campaign and the Daily.

### 3.4 Structure and gamification
- **Campaign:** 12 chapters mixing the four modes, each with three stars (e.g. accuracy, speed, no
  hints).
- **Free play:** any mode with settings.
- **Daily:** one round for everyone mixing the four modes; share line, e.g.
  `Number Sprint #42 · 2,840 · Sums 19/20 · Split 5/5 · Sieve 0:41 · Spell ✓` (no URL).
- **Prime album:** every prime the player uncovers in Split or Sieve is collected; special cards for
  twin primes, primes above 1 000, palindromic primes. Shown as **medals** in the Sprint theme and as a
  **periodic table** in the Atom theme.
- **Achievements (~12):** perfect-block (20/20) · forgiven (master a number the tutor kept bringing
  back) · lightning (≤ 1.5 s per problem over a block) · first-split · big-split (a 6-digit number) ·
  most-wanted · clean-sweep (a sieve with no wrong clicks) · twin-primes (10 twin pairs) · wordsmith (a
  9-digit number in Spell It) · fraction-fluent · calm-and-collected (a chapter on Calm with three
  stars) · daily-regular.
- XP through `reportResult` per the progression rules.

## 4. Two visual themes (owner decision: both, chosen in Settings)
The player picks the theme in Settings (and on first launch); it is remembered. The same screens, same
layout and same rules; each theme has its own art, animations and sounds, and each is designed in
**light and dark**.

### 4.1 Sprint (default)
- A running track: every correct answer is a stride for your runner; streaks make them run faster;
  a wrong answer is a stumble; Split problems are hurdles cleared one prime at a time; the Sieve is a
  stadium scoreboard that clears; Spell It is the stadium announcer's board.
- Block results look like an athlete's timing card (splits, best time, personal record ribbons).
- **Light — Day Stadium:** bright track, white lines, a crowd in soft colour, sunny sky.
  **Dark — Night Stadium:** floodlights, glowing lane lines, the scoreboard lit up, camera flashes.
- Signature moment: a **personal best** — the runner bursts through a finish tape, the stadium board
  flashes the time, confetti in the lane colours.

### 4.2 Atom
- Every number is a **molecule made of prime atoms**: each prime has its own colour and orbit pattern
  (2 a small bright core, 3 a triangle orbit, 5 a pentagon…); composites are bonded atoms, so every
  number has a unique generated structure. Quick Sums fuses two atoms into the result; Split breaks
  the molecule into atoms that line up like a periodic table; the Sieve wave leaves primes glowing
  like stars; Spell It reads out from a lab display.
- **Light — Clean Room:** white and mint lab, frosted glass, pastel atoms.
  **Dark — Particle Night:** deep indigo chamber, atoms glowing like plasma, light-thread bonds.
- Signature moment: a full **split** — the molecule fires apart into its prime atoms, which settle in a
  neat row with their exponents.

### 4.3 Shared
- Readability: problem text ≥ 40 px at 1280×720; every colour paired with a digit or label. Reduced
  motion: no running cycles, explosions or waves; instant states.
- Canvas 2D or WebGL (ADR) per theme; 60 fps at 1920×1080. Sound: synthesised, per theme (crowd swell
  and starter's pistol tone vs lab hum and glassy notes), quiet by default.
- `demo(seed)`: a bot playing a Sprint-theme Quick Sums block; `poster`: the runner breaking the tape
  under floodlights, with a split molecule as a second poster variant for the Atom theme.

## 5. Engineering and tests
Pure engines for the four modes: arithmetic generation with the penalty lists reproduced exactly
(tests replaying wrong-answer sequences against expected selection probabilities with a seeded RNG),
hint generator, factorisation (trial division plus Pollard's rho; verified against the original on a
test set captured outside the repo if possible), segmented sieve, number-to-words incl. fractions
(verified against the original's behaviour). Theme layer cleanly separated from the engines (one
interface, two renderers). Chapter balance with a bot at three skill levels. Playwright: each mode by
keyboard and mouse, the hint after three misses, the tutor panel, Rush/Calm, theme switch in both
appearances, prime album, daily share, exits.

## 6. Hero frames (owner checkpoint)
Into `games/arithmetic/docs/media/hero/`, in **both themes**, light and dark (12 frames): Quick Sums
mid-block; Split at the moment of the last split; the Daily/menu screen. Critique ≥ 5 rounds. Then
stop and wait for the owner.
