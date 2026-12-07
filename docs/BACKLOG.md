# Backlog — /usr/games Reborn

Work the owner wants done later. Each item is a brief for the architect to turn into a prompt when
the owner says "go". Nothing here is scheduled yet.

| ID | Game | Item | Size | Status |
|---|---|---|---|---|
| BL-001 | Broadside (`sail`) | Midshipman's School — a full tutorial campaign | L | backlog (owner, 2026-10-05) |
| BL-002 | Escape the Gallows (`hangman-classic`) | Rising panic: the crowd's fear grows with the water (Pirate's) and the sand (Pharaoh) | M | done 2026-10-15, uncommitted; frames await the owner's checkpoint |
| BL-003 | Before the Tide (`hangman`) and Escape the Gallows (`hangman-classic`) | Answer words drawn only from SCOWL ∩ ENABLE, like Chain Letter | M | done 2026-10-15, uncommitted; ADR 0013 proposed |

---

## BL-001 — Broadside: "Midshipman's School", a tutorial campaign

### Why
Broadside is deep and faithful to the 1980 original, and very hard to learn. New captains do not know
how to make way, how the wind limits them, why a broadside fires at a ship they did not pick, which
shot to load, or why their shots miss. The owner wants a **comprehensive tutorial**, big enough to be a
campaign of its own: moving, turning, firing, what every number on screen means, and how to "tune"
gunnery so shots land.

### What it is
A fifth card on Broadside's game menu, **Midshipman's School**: 13 short lessons, each a small
scripted sea (fixed wind, fixed positions, target hulks or a sparring ship), a First Lieutenant who
explains and highlights the screen, a hands-on drill with a pass check, and up to three anchors
(stars) per lesson. Every lesson shows **both ways of giving the order** — the button and the typed
command — so the player learns the original's language as they go.

| # | Lesson | The player learns and practises |
|---|---|---|
| 1 | The quarterdeck | Reading the screen: ship card, wind rose, The Fleet, log, slate, command line, "Make it so", the turn order |
| 2 | Making way | Sailing ahead with a digit, the movement allowance `move (4, 3)`, one helm order per turn (the last counts) |
| 3 | The helm | Turning 45° with `l`/`r` (bow stays, stern swings), combining `l1r1r2`, drifting with `d` |
| 4 | The wind | Points of sail, no sailing into the wind, turning closer cuts the allowance, the wind rose numbers (and full-sail numbers in brackets), drifting after two still turns, the `'` mark |
| 5 | Sails | Battle sails vs full sails: speed against double rigging damage; when full sails are forbidden (gales) |
| 6 | Your broadsides | Port and starboard arcs, "bears on", the closest-ship rule, the friendly-ship warning, firing at hull vs rigging |
| 7 | Shot and loading | Round, double, chain, grape: reach, purpose, two-turn double load, loading only an empty side, careful first loads `!`, still loading `*` |
| 8 | **Gunnery: making shots count** | Everything that changes a hit: range bands, rigging-only beyond six squares, carronades to two, heavy-sea penalties and closed lower ports, crew quality, careful loads, shot type vs target. A **range practice** drill with a live **hit-chance gauge** and a results tally so the player can "calibrate" by trying ranges, angles and shot |
| 9 | The rake | Crossing the bow or stern, why a rake hits harder, the stern rake; a timed drill against a sparring ship |
| 10 | Damage and repair | Hull, guns, crew, rigging, lost masts, striking, sinking and fire; repairs need all hands (no firing, loading, sail or turns), three turns bring back two points, jury-rigged masts; pull out of range first |
| 11 | Close action | Grappling odds (always friends, one in three enemies), fouling and cutting free, boarding sections and repelling, prize crews, prisoners rising at six to one |
| 12 | Weather and endings | Wind changes only every seventh turn, gales and hurricanes, nightfall at turn 200; how the computer captains fight (double shot every turn, never repair) |
| 13 | Graduation | A full duel with the First Lieutenant available on request; passing it gives the rank "Passed Midshipman" and unlocks a hint toggle for the Sea Service |

Supporting pieces:
- **The Ship's Manual** — a glossary page reachable from every lesson and from battle (`?`): every
  number and symbol on screen explained in plain words, each entry linking to the lesson that teaches
  it. Hovering or focusing any value in battle shows its manual line.
- **Hit-chance gauge** (lesson 8, and an optional "Gunnery aid" setting for the Sea Service, off in
  the Daily Engagement): shows, for the ship each broadside bears on, the range, the factors that
  apply (sea, range, shot, careful load, rake) and the resulting chance in words ("good", "poor") and
  numbers. It must be computed from the game's real gunnery code, never a separate approximation.
- **Practice range** — a free mode after lesson 8: one anchored hulk, adjustable wind and sea, unlimited
  shots, the tally of hits by factor.
- Achievements (Hall packages, ~4): `school-bell` (finish lesson 1), `gunnery-officer` (all anchors in
  lesson 8), `passed-midshipman` (graduate), `top-of-the-class` (all 39 anchors). XP per the
  progression rules, capped like the Sea Service.

### Hard constraints
- **No change to the battle rules, the AI or the Sea Service balance.** Lessons run the real engine on
  scripted starting positions; the harness may freeze the wind or the seed, nothing else.
- Both input paths everywhere (buttons and typed commands); keyboard-complete; reduced motion; AA
  contrast; Broadside's single look (no light/dark redesign in this item).
- Our own words for all lesson text; facts checked against the engine and the original source
  (`E:\Projects\BSDGames\BSDGames-master\sail`).
- Only `games/sail/`; shared files (PROGRESS, KNOWN-ISSUES, catalog) at the very end.
- Owner checkpoint after a vertical slice: lessons 1, 4 and 8 fully playable, with frames.

### Size and risk
- **Size L.** Broadside is large (54 source files, about 2.5 MB of code), and lessons need a scripted
  scenario harness, a highlight/coach overlay, the gauge, 13 lesson scripts, the manual, tests.
- **Main risk:** the gauge must use the real gunnery code; if that code is not cleanly reusable, a
  small refactor is needed first (with golden tests proving the battle is unchanged).
- Can run in parallel with other sessions (it touches only `games/sail/`).

### Recommended model and cost (estimated 2026-10-05)

**Recommendation: Claude Opus 5.5 at effort `xhigh`** for the whole item. The hard parts are judgment
(how to teach a 1980 simulation to a teenager, which order of lessons, where the gauge can lie) and
safe surgery in a big, unfamiliar codebase without changing its rules — exactly where the extra
reasoning pays off. A cheaper split is possible: **Opus 5.5 `xhigh` for the harness, the gauge and
lessons 1/4/8 (the slice), then Claude Sonnet 5.5 at `high`** for the remaining lesson scripts, the
manual and the tests, following the slice as a pattern. `medium` effort is not recommended for this
item.

Estimated token use for one complete run (agentic session with prompt caching; includes rework after
the owner checkpoint): about 20–35 M cumulative input tokens, of which most are cache reads, about
2–4 M uncached input/cache writes, and 0.4–0.8 M output tokens (including thinking).

| Option | List price (input / output per 1 M tokens) | Estimated cost of the item |
|---|---|---|
| Claude Opus 5.5, `xhigh` (recommended) | $4 / $20; cache reads $0.20 | **≈ $40–90** |
| Opus 5.5 `xhigh` slice + Sonnet 5.5 `high` rest | Sonnet 5.5: $2 / $10; cache reads $0.20 | ≈ $30–60 |
| Claude Sonnet 5.5, `high`, whole item | $2 / $10 | ≈ $20–45, more owner review rounds likely |

On a Claude Max subscription in Claude Code these are not billed per token; the figures show the
equivalent API cost and how much of the plan's usage the item will eat.

### If another model does it
All figures are list prices found on 2026-10-05 and the same token volumes as above; other tools cache
and count tokens differently, so treat them as rough. None of these models has been tried on this repo.
They will read `AGENTS.md` (the full agent rules), not the Claude builder skill — point them at
`AGENTS.md`, `CLAUDE.md` and `.claude/skills/retro-reborn-builder/SKILL.md` explicitly.

| Model (tool) | List price in / out per 1 M | Est. cost | Fit for this item |
|---|---|---|---|
| GPT-6 Sol (Codex CLI) | $2 / $10 | ≈ $20–45 | Good at careful code edits in large repos; give it the slice-first plan and the "no rule changes" golden tests up front |
| Gemini 3.1 Pro (Gemini CLI) | $2 / $12 (≤ 200 K prompt; $4 / $18 above) | ≈ $25–55 | Big context helps with a 2.5 MB codebase, but long prompts cross the 200 K price step; good for reading the code and drafting lessons, check its UI work closely |
| Kimi K3 (Kimi CLI or compatible agent) | $3 / $15 | ≈ $30–60 | Capable agentic coder; no price advantage at this tier |
| Kimi K2.7 Code | lower tier (K2.6 lists $0.95 / $4) | ≈ $5–15 | Cheap; fine for lesson scripts and the manual after a human- or Opus-built slice, not for the harness and gauge |
| Qwen3.8-Max | $2 / $6 | ≈ $15–30 | Plausible for drafting lesson content; verify facts against the engine |
| Qwen3 Coder Next | $0.11 / $0.80 | < $5 | Cheapest; only for mechanical follow-up (tests, glossary entries) with a strong reviewer |

Rule of thumb for this project: let the strongest model build the **slice** (harness, gauge, three
lessons) and pass the owner checkpoint; cheaper models can then fill in lessons from that pattern,
with the stronger model doing the final review.

---

## BL-002 — Escape the Gallows: rising panic in the Pirate's and Pharaoh scenes

### Why
In Escape the Gallows the danger rises with every wrong guess — water in the Pirate's scene, sand in
the Pharaoh scene — but the people in the scene do not react enough. The owner wants the fear to
**grow visibly with the level**, so each wrong guess feels heavier.

### What it is
- **Pirate's:** the pirate becomes more and more panicked as the water rises — calm at first, then
  glancing down, fidgeting, gripping, eyes widening, frantic near the last wrong guess.
- **Pharaoh:** the people become more and more panicked as the sand rises — the same escalation,
  across everyone in the scene (glances, huddling, frantic gestures near the end).
- At least **four panic stages** mapped to the danger level (number of wrong guesses), each with its own
  pose set, facial expression and idle animation; smooth blends between stages; a visible
  **relief** reaction when the player wins.
- Light and dark versions both checked; reduced motion swaps the animations for static poses per stage.

### Hard constraints
- Presentation only: no change to the rules, word picking or scoring.
- Same art language as the existing scenes (code-drawn, no new raster unless the game already uses
  raster for these scenes — check `games/hangman-classic/app/src/art/` and its decisions first).
- All ages: fear is shown through comic-dramatic expressions and body language, never injury or harm.
- Only `games/hangman-classic/`; shared files at the very end.
- Owner checkpoint: one frame per panic stage for each scene, light and dark.

### Recommended model
Claude Opus 5.5, effort `xhigh` (character animation and expression are the whole task).

---

## BL-003 — Before the Tide and Escape the Gallows: words from SCOWL ∩ ENABLE

### Why
The owner wants every word game to rest on an indisputable word source. Chain Letter (prompt 12)
accepts a word only if it appears in **both SCOWL and ENABLE**. The two hangman-family games should
draw their hidden words from the same agreed source.

### What it is
- Build (or reuse, if Chain Letter's build script exists by then) the **SCOWL ∩ ENABLE** list with the
  same licence notices, versions and content deny-list as Chain Letter; document it once and share it
  through a small data module both games read at build time (no runtime network).
- **Before the Tide (`games/hangman`):** every word in the core deck and every themed deck must be in
  SCOWL ∩ ENABLE; remove or replace any that are not; pick answer words from **SCOWL's common size
  levels** so hidden words stay guessable; keep the themed decks (each word re-checked). Classic mode's
  six-letter minimum stays.
- **Escape the Gallows (`games/hangman-classic`):** find where its words come from today, then switch
  its answer pool to SCOWL ∩ ENABLE (common size levels), keeping its own length rules.
- Each game's About page states the source ("words from SCOWL and ENABLE"), versions and count.
- A build-time check fails if any answer word is missing from the intersection.

### Hard constraints
- No gameplay or visual changes beyond the word source.
- Licences verified from primary sources and recorded in `LICENSES/` and NOTES.md (shared with
  Chain Letter if it already did this).
- Best run **after Chain Letter (prompt 12)** has shipped, so the list and its build script are reused,
  not rebuilt.

### Recommended model
Claude Opus 5.5, effort `high` (data plumbing and checks, little design).
