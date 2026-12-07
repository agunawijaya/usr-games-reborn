# Prompt 14 — Dits & Daws (inspired by "caesar", "rot13", "morse", "bcd", "ppt" and "banner", BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is
> `games/signal/`, your port is **5293**, no kit changes (list needs in your report), `apps/hall/` only
> for your own catalog line at the very end. Runs in parallel with 12 (letters) and 13 (arithmetic).
> Recommended: **Claude Opus 5.5, effort xhigh.** **Owner checkpoint** after the hero frames.

## 0. Sources and title
- Reference (read-only), all in `E:\Projects\BSDGames\BSDGames-master`: `caesar/` (with `rot13.in`),
  `morse/`, `bcd/` (whose man page also covers ppt and morse), `ppt/`, `banner/`. Read every file.
  BSD-licensed: adapt with attribution; credit the authors named in the headers (Steve Hayman for
  bcd, Mark Horton for banner, and the others you find) in `CREDITS.md`.
- `title: "Dits & Daws"`, `inspiredBy: { program: "caesar", originalTitle: "caesar, rot13, morse, bcd,
  ppt, banner", uiTitle: "six Unix tools for codes and signals", year }`.
- Concept: **a codebreaker's desk through the history of signals** — telegraph, punch card, paper
  tape, printer banner, cipher, and flag semaphore — as an escape-room-style puzzle game.
- Design discussed and approved with the owner on 2026-10-11. **Owner addition: flag semaphore**
  (not in the BSD originals — record it in CHANGES-FROM-ORIGINAL as a new machine).

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **morse says "daw", not "dah".** Its spoken mode prints every dash as "daw" and ends a message
    with the SK prosign — hence our title.
  - **caesar is an automatic codebreaker.** It scores all 26 rotations against English letter
    frequencies (on a log scale, weighting rare letters "REAL low") and prints the winner — and its
    manual lists the frequencies from E (13 %) down to Z (0.07 %). rot13 hid spoilers on USENET.
  - **bcd was rebuilt by detective work.** Its author looked only at the old man page, could not find a
    BCD table, and wrote a shell script to *deduce* the hole patterns from the old program's output —
    "These may be wrong".
  - **ppt** punches paper tape and can read it back.
  - **banner** prints "a large, high quality banner" sideways down a 132-column printer; several
    characters are missing and the quotes are "funny looking (but in a useful way)".
- **What Dits & Daws adds:** each tool becomes a beautiful, hands-on machine on your desk — a telegraph
  key, a card punch, a tape reader, a cipher wheel, a banner printer — and a campaign of messages that
  must pass through them, ending in puzzles that chain several machines together. Plus a sandbox to
  make your own secret messages to share.
- **Tagline:** "Tap it. Punch it. Crack it."
- **Teaser:** "Messages are arriving on machines from computing's past: a clicking telegraph, punched
  cards, paper tape, a printer banner, a scrambled cipher. Listen, decode, crack — and send your own.
  Six little Unix tools, rebuilt as a codebreaker's desk."
- Category `numbers` (puzzles), directory `/usr/games/numbers`, 1 player, 3–15 minutes, daily: yes.

## 2. What the originals do (verify)
caesar's frequency table and scoring, the optional fixed rotation, rot13; morse's table (letters,
digits, punctuation), the `-s` dot/dash mode, the spoken dit/daw mode, decoding `-d`, SK; bcd's
12-row card layout and the deduced hole patterns, 48-column-ish card width as printed; ppt's tape
format and `-d` decoding; banner's glyph table, the 132-column output, `-w` scaling that "skips rows
and columns" and gets "grainier".

## 3. Design
- **The desk (hub):** five machines on a desk under a lamp; each machine glows when a message is
  waiting. Every machine is fully interactive and also a puzzle input/output.
  1. **Telegraph key (morse):** tap Space/click to send (timing-based dits and daws with a speed
     setting); messages arrive as sound and blinking lamp; decode by ear or by the tape of marks;
     a learning ladder (2 letters at a time, Koch-style).
  2. **Cipher wheel (caesar/rot13):** two concentric rings you turn; a **frequency scope** shows the
     message's letter histogram over English's (the original's table) and lights the best-fitting
     rotation — players learn the codebreaker's trick, then face messages where they must beat it
     (short texts, keyword-shifted variants in late levels).
  3. **Card punch (bcd):** a punch card you read or punch column by column; the hole patterns are
     the original's deduced ones, with an optional "what the real code was" note (verify against a
     documented IBM/BCD table and record differences — the "These may be wrong" mystery solved).
  4. **Tape reader (ppt):** paper tape running through a reader; read the 8-hole rows (with the
     sprocket line) as bits → characters; punch your own tape.
  5. **Banner printer (banner):** type a message and watch the printer print it sideways on fan-fold
     paper with the original's glyph table; puzzles hide messages in banner art viewed from the side,
     and the `-w` graininess becomes a "squint" difficulty. Scoring rewards guessing the message before
     the print finishes.
  6. **Flag semaphore (owner addition, no BSD original):** an original signaller character on a
     rooftop or ship's deck holds two flags. **Reading:** the signaller sends a message letter by
     letter (each position held for a beat, with the "rest" position between words); the player types
     what they read; speed rises with level. **Sending:** the player sets the two arms to each
     letter's position **within a time limit per letter** — by dragging each arm to one of its eight
     45° positions with the mouse, or with keys (one key cluster per arm, e.g. `QWEASDZXC` for the
     left arm and the numpad for the right, positions shown on screen); the signaller animates to the
     chosen pose, and a judge marks each letter right/late/wrong. Use the standard flag-semaphore
     alphabet including the numerals sign, the "rest"/space and the error sign; **verify the chart
     from at least two reliable references** (e.g. a scouting or naval signalling manual) and cite
     them in NOTES.md. Learning ladder like Morse: a few letters at a time, with a pose chart shown
     until the player switches it off.
- **Morse is never sound-only:** the tone always comes with a blinking lamp and dot/dash marks;
  letters are introduced two at a time.
- **Help:** the frequency scope, code tables and the semaphore pose chart are available while
  learning; in later levels using them costs a star.
- **Free mode:** every machine is also playable on its own, outside the campaign.
- **Campaign — "The Signal Room":** 6 chapters × 6 messages, one machine per chapter (telegraph,
  cipher wheel, card punch, tape reader, banner printer, semaphore), then a seventh chapter of
  **chained puzzles** (a morse message gives a rotation for a cipher that reveals card
  columns to punch…). A light narrative in our own words: you're the night operator receiving
  messages from a mysterious sender across the decades. Three stars per message (accuracy, speed, no
  hints).
- **Sandbox — "Make your own":** encode any text through any chain of machines and get a share-safe
  text code (and an SVG of the card, tape or banner to download — generated, zero raster); decode
  codes friends send.
- **Daily Signal:** one message per day for everyone; share `Dits & Daws #42 · cracked in 2:47 ·
  📻🔐🗂️ · no hints`.
- **Achievements (~12):** first-dit · first-daw (the hook) · morse-20wpm · frequency-sleuth (crack a
  cipher using the scope only) · beat-the-machine (crack a message the auto-cracker gets wrong) ·
  card-reader · tape-weaver · banner-day · squint (read a grainy banner) · flag-reader (read a
  20-letter semaphore message) · flag-sender (send a word with no late or wrong letters) ·
  chain-reaction (first chained puzzle) · signal-room (finish the campaign) · daily-regular.

## 4. Art direction — the showcase
- **The desk:** a rich, tactile still life drawn in code — brass telegraph key with a sprung arm,
  a cipher wheel with engraved rings, a stiff manila punch card with crisp rectangular holes and
  printed digits, curling paper tape with sprocket holes, a banner printer feeding fan-fold paper.
  Every machine moves physically (the key clicks down, the wheel turns with detents, punches
  stamp, tape advances, the printer head shuttles). Through the window behind the desk, the
  **semaphore signaller** stands on a rooftop (a ship's deck in some chapters): an original character
  with smooth, weighted arm motion and flags that ripple; poses must be unambiguous at a glance.
- **Light — Morning Desk:** warm wood, sunlight across the desk, paper whites and brass highlights.
- **Dark — Night Shift:** the same desk under a single lamp; machines glow at their indicator lamps,
  the telegraph sounder sparks faintly, the cipher scope glows green, paper catches the lamp light.
- **Signature moments:** (1) **cracking a cipher** — the wheel spins, the frequency scope's bars snap
  into alignment with English's, and the scrambled text resolves letter by letter like a split-flap
  board; (2) **the banner** — the printer roars through a banner and the paper flips upright to
  reveal the giant message.
- Readability: every encoded form has an always-available decoded/legend view in Tutorial and with
  hints on; morse is never sound-only (visual lamp and marks always shown); colour never the only cue.
  Reduced motion: no spins or shuttles, instant states; sound optional throughout.
- Canvas 2D / SVG for machines, WebGL only where it earns its keep (ADR). 60 fps at 1920×1080.
  Sound (synthesised): the telegraph sounder's click-clack and a 600 Hz tone option, wheel detents,
  punch thunks, tape whirr, printer chatter.
- `demo(seed)`: the desk receiving and decoding a message; `poster`: the brass key mid-tap with a
  banner unfurling behind.

## 5. Engineering and tests
Pure codecs for each machine reproduced from the sources (morse table incl. punctuation and SK, the
spoken mode words, caesar's scoring with the original's weighting, bcd's hole table exactly as in the
source, ppt format, banner glyphs and `-w` scaling, and the semaphore alphabet from the cited
references with pose timing and judging), each round-trip-tested and compared with the
originals' outputs (captured outside the repo if you can build them; record how). Puzzle generator
for the campaign with guaranteed solvability; chained puzzles validated end to end. Morse input timing
with adaptive speed and tests. Playwright: each machine by keyboard and mouse, a chained puzzle, the
sandbox share code round-trip, daily share, exits.

## 6. Hero frames (owner checkpoint)
Into `games/signal/docs/media/hero/`, light and dark: the full desk hub with a message waiting (the
semaphore signaller visible through the window); the cipher-crack moment with the frequency scope;
the banner reveal; the semaphore sending screen mid-letter with the timer. Then stop.
