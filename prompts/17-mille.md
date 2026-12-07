# Prompt 17 — Detour (inspired by "mille", Ken Arnold, BSD games)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is `games/mille/`,
> your port is **5296**, no kit changes (this game has its own deck, not the playing-card kit; list
> needs in your report), `apps/hall/` only for your own catalog line at the very end. May run in
> parallel with other game prompts.
> Recommended: **Claude Opus 5.5, effort xhigh.** **Owner checkpoint** after the hero frames.
> Design discussed and approved with the owner on 2026-10-12.

## 0. Sources, title, legal
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\mille` — every `.c`/`.h` file and
  `mille.6`. BSD-licensed code: adapt rules and the computer's strategy (`comp.c`) with attribution;
  credit Ken Arnold in `CREDITS.md`.
- `title: "Detour"`, `inspiredBy: { program: "mille", originalTitle: "mille",
  uiTitle: "the Berkeley road-race card game", year }` — take the year from the source. Name check
  in the report.
- **Legal (hard rule 3):** "Mille Bornes" is a trademark (originally Edmond Dujardin; licensed to
  Parker Brothers/Hasbro in the US). Never use it, its card art, card names as printed on the commercial
  deck, or its look. **Our own deck:** our names and art for every card (e.g. "Flat tyre", "Spare
  tyre", "Puncture-proof" are generic phrases and fine; design every card face ourselves). "Coup
  fourré" is a general French expression and may be used.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - The manual explains **coup fourré** as a fencing term — a counter-thrust inside a parry — and
    the code's comments spell it "Coup Forre".
  - The computer's strategy has iron rules, written in capitals in the source: it will "NEVER discard
    a safety", and tries for a coup fourré before anything else.
  - Moves must be confirmed with Return or Space "to allow recovery from typos which can be very
    expensive, like discarding safeties"; the window-switch command is "recommended for hackers and
    other miscreants".
  - The manual credits the game itself to Parker Brothers — Ken Arnold wrote the program.
- **What Detour adds:** the race you can see — two cars on a living road, hazards that actually happen,
  a slow-motion coup fourré — plus a team mode, three AI levels, routes that change every hand and a
  travel map of souvenirs.
- **Tagline:** "Race to 700 miles. Block. Repair. Counter."
- **Teaser:** "A card road race: lay down miles to reach exactly 700 before your rival, throw flat tyres
  and red lights in their way, and save your immunities for the perfect counter. Watch every mile happen
  on the road — from coastal highways to night-time cities."
- Category `cards`, directory `/usr/games/cards`, 2–4 players (1v1 or 2v2 with AI), 5–45 minutes,
  daily: yes.

## 2. What the original does (verify)
101 cards (distance 25/50/75/100/200 with their counts; five hazards, five remedies, four safeties —
counts as in the manual); hand of six plus a pick; play or discard each turn; Go needed to run (or the
right-of-way safety); speed limit lets only 25/50 through; exactly 700 per hand (optional extension to
1000), at most two 200s per hand; safeties give another turn and immunity; coup fourré timing and
scoring; hand ends at 700/1000 or an exhausted deck with no plays left (delayed action); every scoring
item and bonus in the manual (milestones, safeties, all four, coup fourré, trip completed, safe trip,
delayed action, extension, shut-out); 5000 to win; save/restore; the computer's strategy in `comp.c`.

## 3. Gameplay (owner-approved)
- **Rules:** the original's complete rules and scoring, as above.
- **Players:** **1 v 1** against an AI (the original) or **2 v 2 teams** (you and an AI partner against two
  AIs), following the standard team rules (partners share a battle/speed/mileage area — confirm and
  document the team rules you implement).
- **AI levels:** **Rookie** (random legal play) · **Classic** (the original's `comp.c` strategy ported
  faithfully — never discards a safety, coup fourré first) · **Sly** (counts cards seen, holds
  safeties for coups, times extensions, reads the deck's remaining hazards).
- **Length:** **Full game** to 5000 · **Short game** to 2500 · **Single hand** (~5 minutes).
- **Helper (switchable, on for newcomers):** cards you cannot play right now are dimmed with a one-line
  reason on hover; safeties in your hand carry a small "save for a counter" badge; the scoring screen
  explains every bonus.
- **Modes:** Quick (single hand) · Game (to 2500/5000) · Teams · **Daily Road** (one fixed deck order and
  route against Classic; share `Detour #42 · 1,450 · ⚔️ 1 coup · 🛣️ 700`).
- **Input:** click a card then its target (your piles or the rival's); drag and drop; keyboard: `1`–`6`
  and `P` pick a card (as the original), `U` use, `D` discard, with confirm on discarding a safety (the
  original's "expensive typo" rule). Screen reader announces every play.

## 4. UI/UX and visual
- **Layout (as in the owner-approved mockup):** the road strip across the top with both cars and the
  700 flag; each side's status (battle top card, speed, immunities) below it; your hand at the bottom
  with the draw pile; scores in the top bar.
- **The road is alive:** both cars drive in their lanes as miles are laid down, the camera drifts with
  them, milestone posts every 100 miles, scenery parallax in layers.
- **Hazards happen on the road:** flat tyre — the car wobbles and stops with a puff; out of fuel — it
  sputters and coasts; accident — a harmless bump and a dented bumper (cartoon, no injuries); red
  light — a signal lights over the lane; speed limit — a sign pops up and the car slows. Remedies and
  safeties animate too (a mechanic's quick fix, a gleaming new tank, a green light).
- **Coup fourré — the signature moment:** the hazard flies toward your car, time slows, your safety
  card slams onto the table with a flash, the hazard bounces back, and a big "COUP FOURRÉ! +300" lands.
- **Routes change every hand:** coastal highway, desert, snowy mountains, tropical forest, night city
  (and more as unlocked); each with its own palette, props and ambient sound.
- **Light — Day Drive:** bright skies, long shadows. **Dark — Night Drive:** headlights, stars, neon
  motels and petrol stations along the road.
- **Deck:** our own 101-card deck drawn in code in a **vintage travel-poster** style — bold shapes,
  limited palettes, clean type; every card readable at a glance (category colour **and** icon **and**
  text).
- Canvas 2D or WebGL (ADR); 60 fps at 1920×1080. Sound (synthesised): engines, tyre hiss, the coup
  fourré sting, a horn on trip completed. `demo(seed)`: an AI-vs-AI hand; `poster`: two cars racing
  along a neon night road with a coup fourré card mid-slam.

## 5. Gamification
- **Travel map:** all routes on a map; wins unlock new routes and souvenirs (city stickers, passport
  stamps) shown in a travel journal.
- **Achievements (~12):** first-coup · safe-trip (win without 200s) · shut-out · all-four-safeties ·
  extension (finish 1000) · delayed-action · beat-sly · team-player (win 2v2) · double-coup (two coups in
  one hand) · full-game (win to 5000) · world-tour (drive every route) · daily-regular.
- XP through `reportResult` per the progression rules.

## 6. Engineering and tests
Pure engine (deck, hands, piles, legality, safeties and immunity, coup fourré timing, extension, deck
exhaustion and delayed action, scoring with every bonus, games to 2500/5000, teams; seeded; save/restore
via the kit). Faithfulness tests per rule and per scoring item in §2; the Classic AI tested against the
behaviours in `comp.c` (never discards a safety; takes a coup fourré when possible). Balance: win rates
Rookie < Classic < Sly over 2 000 games, recorded. Playwright: a full hand by mouse and by keyboard,
coup fourré flow, extension prompt, teams, helper on/off, daily share, exits.

## 7. Hero frames (owner checkpoint)
Into `games/mille/docs/media/hero/`, light and dark: mid-hand with both cars on the coastal route and a
hazard on the rival; the coup fourré moment; a deck sheet showing all card types. Critique ≥ 5 rounds.
Then stop and wait for the owner.
