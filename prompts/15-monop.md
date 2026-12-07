# Prompt 15 — Deeds & Dice (inspired by "monop", Ken Arnold, Berkeley, 1980)

> Read and follow `prompts/wave2-shared.md` first, with these overrides: your folder is
> `games/monop/`, your port is **5294**, no kit changes (list needs in your report), `apps/hall/` only
> for your own catalog line at the very end. Runs alone or alongside any other game prompt.
> Recommended: **Claude Opus 5.5, effort xhigh.** This is the collection's largest visual showcase.
> **Owner checkpoints:** after the hero frames (§9.1) and after the vertical slice (§9.3).
> Design discussed and approved with the owner on 2026-10-11.

## 0. Sources, title, legal
- Reference (read-only): `E:\Projects\BSDGames\BSDGames-master\monop` — every `.c`, `.h`, `.dat`,
  `.def`, `.ext`, `cards.inp` and `monop.6.in`. BSD-licensed code: adapt rules and logic with
  attribution; credit Ken Arnold in `CREDITS.md`.
- `title: "Deeds & Dice"`, `inspiredBy: { program: "monop", originalTitle: "monop",
  uiTitle: "the 1980 Berkeley property-trading game", year: 1980 }`. Run a name check (web, stores)
  and report it.
- **Legal (hard rule 3, extra care):** "Monopoly", its street and space names (Boardwalk, Park Place,
  …), its card texts ("Bank error in your favor", …), its tokens, mascot and board look belong to
  Hasbro and are actively enforced. The BSD licence covers the C code, **not** those names and texts
  even where the data files reproduce them. So: **no original board names, no original card texts,
  no Monopoly trade dress, no "Go"/"Free Parking"/"Chance"/"Community Chest" wording.** Every board,
  space name, card and token is ours. Design **our own economy** (prices, rents, building costs) with
  the same structural ideas and tune it by simulation (§6) — do not copy the original price and rent
  tables. The shared heritage is honest and public domain: the game descends from Lizzie Magie's
  **The Landlord's Game** (patented 1904); the About page tells that story in our words.
- **Money (owner decision):** the game uses in-game money — it is the heart of a property game.
  Fictional currency only: never bought, sold or exchanged; no real-money wording. CLAUDE.md rule 11
  carries this exception.

## 1. The pitch
- **Hooks (verified by the architect; re-verify and record in NOTES.md):**
  - **No computer players at all.** monop "monitors a game between 1 to 9 users" — a referee for
    humans sharing one terminal.
  - **The bank lends you money.** You may buy what you cannot afford; the moment you are in debt you
    must "fix the problem" before play continues, or your property goes to whoever you owe.
  - **A Berkeley house rule:** when only two solvent players remain, an unbought property is **not
    auctioned** — it simply stays unowned.
  - Type `?` at any question for the list of valid answers; resigning to the bank puts everything back
    on the board "in its virgin state".
  - It ships its own memory allocator (`malloc.c`), and its card file pays a beauty-contest prize of
    $11 (check against the original data and note it).
- **What Deeds & Dice adds:** rivals with real minds who negotiate, a coach that shows the board's
  hidden maths, and **three living miniature worlds** drawn entirely in code.
- **Tagline:** "Roll. Buy. Build. Out-deal everyone."
- **Teaser:** "A tiny living city in the palm of your hand. Roll the dice, buy the streets you land on,
  raise towers block by block — and out-trade rivals who know exactly what every deed is worth. Born on
  a Berkeley terminal in 1980, descended from a 1904 board game about landlords."
- Category `board`, directory `/usr/games/board`, 1–6 players (humans and AI mixed), 20–90 minutes,
  daily: yes (scenario).

## 2. What the original does (verify)
40-space loop; properties in colour groups, four transit spaces, two utilities, taxes, jail with the
doubles rules (three doubles → jail), card decks, mortgage / unmortgage, even building (spread ≤ 1
house in a group), selling houses, trades with confirmation, resign to a player or the bank, save /
restore, the debt-and-fix flow, the two-solvent-players auction exception, `?` help. Document the
original's rent rules, card effect types and the order of a turn.

## 3. Gameplay (owner-approved)
- **Structure:** a 40-space loop with 8 property groups, 4 transit spaces, 2 utilities, 2 card decks
  (our own names and cards per board), taxes, a jail-like space, a start space that pays a salary.
- **Players:** 2–6 seats, each a human (hot seat) or an AI rival.
- **Rules toggles:** **Standard** · **Berkeley 1980** (bank lends money; no auction with two solvent
  players — the original's behaviour) · popular **house rules** as individual switches (e.g. a pot on
  the free space, double salary on an exact landing, no rent while in jail), each documented.
- **Modes:** **Quick** (default; ends after a round or time limit tuned to about 30 minutes; richest
  by net worth wins) · **Classic** (play until one player remains) · **Scenarios** (short puzzles:
  "complete a group in 10 turns", "climb out of debt and win", "win with only transit spaces"; 24 of
  them, proven winnable by simulation) · **Daily Deal** (one scenario per day for everyone; share line
  `Deeds & Dice #42 · won in 14 turns · 🏙️ 3 towers · 🤝 2 deals`).
- **Auctions:** when a player declines to buy (Standard rules), a quick auction with a visible
  countdown; AI rivals bid by their valuation and personality.
- **Debt flow (from the original):** going below zero pauses play with a clear "fix it" panel
  (mortgage, sell buildings, trade) and a running total until solvent or resigned.

### 3.1 AI rivals — the brains (a showcase of their own)
- **Valuation engine:** compute each space's landing probability from a **Markov model of the board**
  (dice, doubles, jail, card moves), then expected rent per turn for every ownership/building state,
  and from those a net-present value of each deed and each group for the remaining game length.
- **Personalities** (at least five, with their own names, looks and short lines in our words):
  the daring builder (borrows to build), the miser (hoards cash), the collector (chases one colour),
  the trader (loves deals), the steady one (balanced). Three difficulty levels change how precise
  their valuation is.
- **Negotiation:** rivals propose and answer trades. A rejected offer gets a **counter-offer**; every
  answer comes with **one plain sentence** explaining the reason ("I'll take it if you add 150 — this
  street completes my set."). Rivals never accept trades that are clearly bad for them at Medium and
  Hard, and never gang up unfairly.

### 3.2 The coach (toggle; off in Daily and ranked records)
- **Landing heat:** the board's streets glow by landing probability (from the Markov model).
- **Build advice:** "a third building here pays back in about 6 rounds".
- **Trade meter:** a fairness gauge on the trade table showing the value each side gives and gets.
- **After the game:** a recap with the net-worth chart of every player and the **turning point**
  ("the trade on turn 14 decided the game").

### 3.3 Gamification
- **Career titles** from Tenant → Landlord → Developer → Magnate → Tycoon (in our words), earned by
  wins and best net worth; each title unlocks tokens and visual extras on the boards.
- **Achievements (~12):** first-deed · full-set · skyline (first tower) · never-jailed (win without
  being jailed) · transit-baron (all four transits) · comeback (out of debt and win) · deal-maker
  (three trades in one game) · auctioneer (win an auction for under list price) · berkeley-rules (win
  under Berkeley 1980) · scenario-12 · all-boards (win on each board) · daily-regular.
- XP through `reportResult` per the progression rules.

## 4. Visual direction — a living 3D miniature (owner choice: option C, all three boards at once)
The board is a **3D miniature world** rendered with WebGL (three.js, lazy-loaded), with a **tilt-shift**
look (shallow depth of field at the top and bottom of the frame) so it reads like a toy model
photographed up close. Everything is drawn in code: geometry, materials, textures (procedural), light.

### 4.1 Shared world behaviour
- **The loop of streets** surrounds a central park/plaza; spaces are lots along the road with readable
  signs. Little cars drive the roads, pedestrians walk, birds or drones cross the sky.
- **Day–night cycle** tied to rounds: windows and street lights switch on at dusk; occasional weather
  (light rain, drifting cloud shadows).
- **Buildings construct before your eyes:** scaffolding, a tiny crane swinging, floors stacking; the top
  level is a landmark tower per group with lit windows; a complete group visibly "comes alive"
  (lights, traffic, banners).
- **Cinematic but quick camera:** dice thrown into a glass tray with real physics; the camera follows the
  token along the road and settles on the landing lot; rent paid as coins arcing from payer to owner;
  every shot is skippable and short (≤ 1.5 s), and a setting turns cinematics off.
- **Landing heat (coach):** the road surface glows by probability — part of the world, not a chart.
- **Debt and bankruptcy:** an indebted player's buildings dim and get "for sale" signs; resignation
  returns lots to empty plots with a gentle dust settle.
- **Readability first:** all prices, rents, owners and cash live in crisp 2D UI panels over the 3D view;
  every lot has an owner marker by colour **and** token emblem; a **Map view** toggle switches to a
  clean flat top-down 2D board (also the fallback for low-end machines and the reduced-motion mode).

### 4.2 Three boards (same rules engine; own names, cards, tokens, music and look)
1. **Harbour City (modern):** a coastal city — glass towers, a harbour with boats, a train crossing
   the loop, ferries for transit spaces. Light: bright morning sun on glass. Dark: neon-lit night,
   reflections on wet streets.
2. **Ring Colony (space):** a ring settlement on an asteroid — domes, greenhouses, shuttle pads for
   transit, a gas giant and stars behind. Light: sunlit side of the asteroid. Dark: night side with
   glowing domes and aurora.
3. **Pop-up 1904 (paper):** an open **pop-up book** — the board is the spread of a vintage book, and
   buildings **fold up out of the paper** when built (paper hinges, printed textures, hand-drawn
   lettering in a 1900s style); transit are paper trains on tabs. Light: daylight on the open book.
   Dark: the book under a reading lamp, paper shadows long and warm. This board honours The
   Landlord's Game.

### 4.3 Signature moments (each board has its own version)
- **First tower:** construction finishes with a small fireworks burst (Harbour), a dome lighting up and
  a shuttle landing (Colony), a big fold-up with a paper confetti flick (Pop-up).
- **Complete group:** the district wakes up — lights, traffic and a short flourish in the music.
- **Victory:** the camera rises over the whole world at dusk as every lot owned by the winner lights in
  their colour.

### 4.4 Performance and fallbacks
60 fps at 1920×1080 on a mid-range laptop GPU with all buildings built; adaptive quality (shadow and
DOF quality, crowd density) with a Settings switch; Map view always available; reduced motion turns
off camera moves, construction animations and weather. JS budget: the 3D chunk loads lazily after the
menu; each board's assets are generated at runtime or built once and cached.

## 5. Screens and interaction
Title / game menu ("← Back to the Hall"; the chosen board's world idling behind) · New game (board,
seats human/AI with personality and difficulty, mode, rules toggles) · Play (3D world; top bar with
Game menu, round/time, pause "Esc"; player strip with cash, net worth and tokens; action bar: Roll,
Buy, Build, Mortgage, Trade, End turn) · **Trade table** (drag deeds and cash onto each side, fairness
meter with the coach on, offer/counter flow, the rival's one-line reason) · Auction overlay · Debt
"fix it" panel · Property card (big, readable: price, rent ladder, building cost, owner) · Results with
recap and net-worth chart (Play again (R) · Game menu · Back to the Hall (H)) · Scenarios · Records ·
How to play · Settings (board, cinematics, quality, Map view default, sound).
Keyboard-complete: Space roll, Enter confirm, B buy, H build, M mortgage, T trade, E end turn, arrows
to move focus between lots; mouse: click lots for their card, drag in the trade table.

## 6. Engineering and tests
- **Pure rules engine** (no DOM): board model per theme from data, turn state machine, dice and doubles,
  jail, cards (effect types), rent incl. groups/transits/utilities, building rules incl. even
  building and supply, mortgages, auctions, trades, debt-and-fix, resignation, both rule sets and the
  house rules; seeded; save/restore via the kit.
- **Faithfulness tests** for the Berkeley 1980 behaviours (lending, two-solvent-players auction rule,
  resign to bank, three-doubles jail) and every documented original rule.
- **Markov valuation** with tests against brute-force simulation; AI personalities as parameter sets;
  negotiation logic with tests that rivals never accept clearly losing trades at Medium/Hard.
- **Economy design by simulation:** thousands of AI-vs-AI games per board to tune prices and rents so
  no group dominates, Quick mode lands near 30 minutes of human play, first-player advantage is small,
  and each board is equally fair; record the tables and charts in NOTES.md.
- **Scenarios** proven winnable by search/simulation.
- Rendering: three.js scene per board sharing one framework (lot layout, building generator, camera
  rig, day–night, weather, dice physics), Map view as a separate 2D renderer over the same state.
- Playwright: a full Quick game against AIs by keyboard and by mouse, trade/counter-offer flow, auction,
  debt-and-fix, Berkeley rules, each board's load, Map view, reduced motion, daily share, exits.

## 7. Documentation
ABOUT (incl. The Landlord's Game lineage and our legal stance), HOW-TO-PLAY (rules, both rule sets,
house rules, controls table), ARCHITECTURE (engine, valuation, AI, renderers, how to add a board),
CHANGES-FROM-ORIGINAL, NOTES (verified facts, economy tables, simulation results, name check). ADRs:
rendering stack, economy design, AI design. Mermaid only.

## 8. Content rules
All ages; our own words; no Hasbro names, texts or look; fictional money only; rivals are friendly
competitors (teasing allowed, never mean).

## 9. Staged workflow
1. **Hero frames — OWNER CHECKPOINT.** Live scenes (not mockups) at 1920×1080, for **each of the three
   boards**, light and dark: (a) mid-game world with buildings rising and the token moving
   (tilt-shift visible); (b) the board's signature first-tower moment. Plus the trade table with a
   rival's counter-offer (one board, light and dark). 14 frames. Critique ≥ 5 rounds ("would this be
   the README hero image?"). **Stop and wait.**
2. Rules engine, valuation, AI, economy simulations → NOTES.md.
3. **Vertical slice — OWNER CHECKPOINT:** a complete Quick game on Harbour City against two AIs, with
   trade, auction, building animations, coach, results recap. Short screen recording (GIF/WebM via
   Playwright) plus frames. **Stop and wait.**
4. Colony and Pop-up boards to the same level; scenarios; Daily; career titles.
5. Sound (per board: harbour ambience, colony hum, paper rustle and music-box) and polish.
6. Critique loop (≥ 3 rounds, all boards, both appearances), performance pass, docs, Hall integration,
   final checks.
