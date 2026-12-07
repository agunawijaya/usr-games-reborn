# Prompt 10 — Thirteen Down (inspired by "canfield", BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is
> `games/canfield/`, your port is **5289**, and **you own one new kit module, `packages/kit/cards`**
> (no other kit changes). Runs in parallel with 11 (hangman) and any P1 session.
> Recommended: Claude Opus 5.5, effort xhigh. **Owner checkpoint** after the hero frames.

## 0. Sources and title
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\canfield` — `canfield/canfield.c`,
  `canfield/canfield.6.in`, `cfscores/cfscores.c`. BSD-licensed: adapt rules with attribution; credit
  Steve Levine (original author) and Steve Feldman, Kirk McKusick, Mikey Olson and Eric Allman
  ("further random hacking", per the manual) in `CREDITS.md`.
- `title: "Thirteen Down"`, `inspiredBy: { program: "canfield", originalTitle: "canfield",
  uiTitle: "the Berkeley solitaire with a bank account", year }` — take the year from the source.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - The original is a **solitaire with a bank account.** A deal costs $13, inspecting it another $13,
    playing it out $26 more; each card on a foundation pays $5; every extra pass through the hand
    costs $5; seeing card-counting information costs $1 per card; and **playing time is billed at $1
    a minute** (check the cap in the code — the man page and `maxtimecharge` may disagree).
  - `cfscores` prints every user's **lifetime account balance** — a shared ledger on a university
    machine.
  - Its only listed bug: "It is impossible to cheat."
  - It was hacked on by some of BSD's most famous names, including Kirk McKusick and Eric Allman.
- **Scoring is a player toggle (owner decision, like Windows Solitaire's Standard/Vegas choice):**
  **Points** (default) or **Bank** (play money, the original's account). Both keep the original's best
  idea — **information has a price**: Insight (seeing which cards are left), undo and hints cost points
  or play money. Play money is fictional only: it cannot be bought, sold, topped up or exchanged for
  anything, and it never affects XP beyond the normal win/loss events (CLAUDE.md rule 11 exception).
- **What Thirteen Down adds:** the most beautiful deck in the collection, drawn entirely in code —
  original court cards, real card physics, a foundation that blooms as it grows, deals proven
  winnable for the daily, and a scoring system that rewards nerve over peeking.
- **Tagline:** "Thirteen in reserve. Four to build. One bloom to finish."
- **Teaser:** "Canfield, the solitaire with a reputation: a tough reserve of thirteen, foundations that
  start wherever fate decides, and every peek at the deck costing you points. Dealt on a deck of cards
  drawn entirely in code."
- Category `cards`, directory `/usr/games/cards`, 1 player, 5–15 minutes, daily: yes.

## 2. What the original does (verify)
Stock (reserve) of 13; four tableau piles; foundation base rank set by the first foundation card and
the other bases auto-moved when available; foundations build up in suit wrapping K→A; tableau builds
down in alternating colours and moves **only as whole piles**; tableau tops play to foundations but
never into empty spaces; spaces fill from the stock automatically, then (stock empty) from the talon
at the player's choice; hand dealt to the talon by threes, passes unlimited; card counting toggle;
the cost table above; the commands (`s#`, `sf`, `t#`, `tf`, `##`, `#f`, `ht`, `c`, `b`, `q`).

## 3. Design
- **Rules:** exactly the original's (Standard), plus **Relaxed** (move partial tableau sequences;
  unlimited free passes) for newcomers. Daily uses Standard.
- **Interaction:** drag and drop with magnetic snapping; click a card to send it to its best legal
  place (foundation first); double-click to foundation; keyboard cursor over piles with Enter/Space;
  the original's typed commands in a small command bar for the faithful.
- **Scoring — the toggle** (in Settings and on the deal screen; remembered; changing it starts the
  next deal, never the current one):
  - **Points** (default): +5 per card on a foundation (the original's value), a bonus for a full game;
    costs: each extra pass −5, **Insight** (the card counter, as the original's `c`) −1 per card
    revealed, undo −2, hint −5; a time bonus (never a time charge). Records: best score, best time,
    win streak.
  - **Bank** (play money, the original's rules as written): a starting balance, the deal ($13),
    inspection ($13) and the final installment ($26) as three stages the player chooses to pay, $5
    per foundation card, $5 per extra pass, $1 per card of information (max $34 per game, as the
    manual says), and the time charge as the original actually bills it (verify the cap in §2).
    A running **ledger** shows each charge and credit; a lifetime balance like `cfscores`. "Reset
    bank" is always available and free. No purchases, no top-ups, no trading, no real-money wording
    ("play money" on first use), and the bank never feeds XP beyond the normal win/loss events.
  - The Daily uses **Points** for everyone (one comparable score); its share line never shows money.
- **Fair deals:** a **solver** (search with memoisation) classifies deals; Daily and the "Winnable
  only" option use proven-winnable deals; the results screen says whether a lost deal was winnable.
- **Modes:** Tutorial (90 s, a rigged easy deal) · Standard · Relaxed · **Daily Deal** (share
  `Thirteen Down #42 · won · 52/52 · 4:31 · 🔍0`) · **Challenges** (24 hand-picked deals with
  goals: "win without Insight", "win in one pass", "start from a 7"…).
- **Achievements (~12):** first-bloom (win) · no-peeking (win with no Insight) · one-pass ·
  speed-bloom (under 3 minutes) · reserve-cleared (empty the thirteen before the first pass) ·
  full-ledger (52 cards, no undo) · lucky-seven (win from a base of 7) · ten-wins · streak-5 ·
  challenge-12 · in-the-black (finish a Bank session above the starting balance) · daily-regular.

## 4. Art direction — the showcase
This is the collection's card table; it must look like a premium card game.
- **The deck (in `packages/kit/cards`, reusable by fish, cribbage and mille later):** an **original**
  52-card design drawn entirely in code — crisp indices, elegant pips, and **twelve original court
  figures** (J, Q, K × 4 suits) in a stylised Art Deco manner: geometric robes, symmetric
  head-to-foot mirroring like real court cards, each suit with its own motif. Two card backs (light
  and dark). Accessible four-colour suit option. No copying of any commercial deck's art.
- **Card physics:** cards have thickness and a soft shadow that grows when lifted; a slight tilt
  following the drag velocity; a 3D flip when turned; dealing arcs from the hand with a riffle sound.
- **Light — Sunroom:** a bright conservatory table: pale wood, potted greenery at the edges, sunlight
  patterns falling across the cards.
- **Dark — Observatory:** a midnight study under a domed sky of slowly turning stars; the table is deep
  blue leather with brass edging; the card faces catch a warm lamp glow; the dark back has gold
  constellations.
- **Signature moments:** (1) **the bloom** — each foundation is a stylised flower that opens a petal per
  card and blooms fully at the king-to-base wrap; (2) **the finish** — when the last card lands, the
  four blooms open together and the remaining cards sweep up in a spiral cascade (not the classic
  bouncing-cards trail) before settling into a neat stack.
- Not a casino: no green felt, no chips, no slot-machine flourishes. In Bank mode the ledger looks
  like a neat paper account book, not a gaming table; money appears only in the ledger and the
  balance.
- Canvas 2D or WebGL (ADR); 60 fps while dragging at 1920×1080. `poster`: a fanned spread of the four
  queens over the Observatory table with one bloom opening.

## 5. Engineering and tests
`packages/kit/cards`: deck model, seeded shuffles, card renderer (faces, backs, four-colour option,
sizes), drag/drop helpers, animation helpers, documented in the kit README with an example. Game
engine: all rules (Standard, Relaxed), both scoring modes (Points and Bank, with the original's cost
table reproduced exactly in Bank), Insight, the solver (with a time budget, run in a worker).
Faithfulness tests per rule in §2 and per line of the cost table; solver tests on known deals;
balance: Daily always winnable; record the share of winnable random deals. Playwright: drag game,
click-to-move game, keyboard-only game, command bar, Insight costs in both modes, the scoring toggle
(takes effect on the next deal), bank reset, daily share (Points, no money), exits. Add a short
rule-11 exception note to `docs/KNOWN-ISSUES.md`'s decisions section or an ADR: "Thirteen Down's
Bank mode uses fictional play money by owner decision (2026-10-05)".

## 6. Hero frames (owner checkpoint)
Into `games/canfield/docs/media/hero/`, light and dark: a mid-game table with a card being dragged
(tilt and shadow visible) and two foundations half-bloomed; the finish moment; a "deck sheet" showing
all twelve court cards and both backs. Then stop.
