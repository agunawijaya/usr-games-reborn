# Prompt 21-preview — Colossal Cave as a paper pop-up book: style preview (adventure, before the full build)

> Read the **Crew and efficiency** section of `CLAUDE.md` and rules 1–4 of `prompts/wave2-shared.md`
> first. Overrides: your folder is `games/adventure/`, your port is **5300**, no kit, bridge or Hall
> changes. This is **not** the full game: it is a style preview of four scenes so the owner can judge
> the look and feel before the design is finished. The full build comes later as `prompts/21-adventure.md`
> and will grow from this folder.
> Builder: **Claude Fable 5.2, effort high** if the owner has it in Claude Code; otherwise **Claude
> Opus 5.5, effort xhigh**. The main model keeps all art; delegate only the mechanical parts (§8).
> **Owner checkpoint** at the end: the owner plays the preview and looks at the review images. Stop there.
> Start only on a clean, committed tree. Design direction agreed with the owner on 2026-12-07.

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md`, `docs/ARCHITECTURE.md`.
2. `games/monop/`: only how it sets up three.js (version `0.169.0`), Vite, Playwright and the kit's
   light/dark appearance. Copy patterns, never import from it.
3. You do **not** need the original source for this preview: every scene is described below. Do not
   decode `glorkz` yet; that belongs to the full build.

## 1. What the owner wants to see
The game is a text adventure: the player types `go west` without knowing what waits there. The look is
a **pop-up book made of paper, drawn entirely in code with three.js** (zero raster, rule 4, no ADR
needed). Every move works like this:

1. The camera slides across the book in the direction of travel over a **blank sheet** (west = pan
   left, east = pan right, north = dolly forward, south = dolly back, down = the page turns down into a
   darker page, up = the reverse). The blank sheet keeps the surprise: nothing of the next room shows.
2. The room **folds up out of the page**: ground pieces first, then walls and arches, then objects, and
   **creatures last**, each in sync with the line of room text that mentions it.
3. In the cave, the room unfolds **in the dark** and the player's lamp lights it: a warm point light at
   the camera with a slow, gentle flicker. Folded paper under lamplight casts strong, soft-edged shadows.
   That is the signature look.

Whole move: 1.2–1.6 s. Any key or click skips to the finished room. Reduced motion: a 200 ms crossfade,
pieces appear already standing.

## 2. The four scenes (a short scripted path)
Room text is **placeholder in our own words**, marked `[preview text]`; the final game will use the
original Crowther & Woods text. Keep it to two or three short sentences per room.

| # | Scene | What must be there | What it proves |
|---|---|---|---|
| 1 | **End of the road** (above ground) | A small brick building with a door, a window, a chimney and scored brick lines; a road ending at it; a stream coming out of the building on paper strips that slide gently; layered paper trees of the forest around; sky as a folded backdrop. Cream and warm paper. | The book opens: the first pop-up from a blank page, daylight paper. |
| 2 | **The grate** (above ground) | Reached by `go south` (camera dolly back, new spread). A shallow rocky dip in the forest with a steel grate set into rock, padlocked, dry stream bed. Command `go down` (the preview pretends the grate is open) turns the page **down** into dark paper. | Sliding between rooms; the page turn from daylight into the cave. |
| 3 | **A cave room with the dwarf** | Dark paper (slate blue, umber, charcoal); 3–4 layered cut-paper arches around the room so the player feels **inside**, stalactites hanging from the top fold, a few rocks. The **dwarf event** (§3) plays on arrival, leaving an **axe** on the floor. Then `take axe` and `drop axe` work (§3). | The hardest case: objects that leave the scene and an animated event. |
| 4 | **A giant hall with the snake** | Reached by `go west`. A huge chamber whose arches rise **above the frame** so the camera tilts up as it unfolds; a large green paper snake coiled across the far exit, swaying slowly, tongue flicking. | Scale ("colossal") and a living creature. A **Low lamp** toggle narrows and dims the beam here. |

Commands that work in the preview: `go south`, `go down`, `go west`, `go east` (back), `go up` (back),
`take axe`, `drop axe`, `look`. Anything else answers with one calm line: "Not in this preview."

## 3. Objects and the dwarf event, in detail
- **Objects** are paper cutouts lying on named drop spots in the room. `take axe`: the axe lifts, folds
  flat, glides to the **bag** icon in the corner (the bag bumps, its count goes up) and the room's spot is
  empty. `drop axe`: it slides out of the bag and folds up on the floor of **whichever room you are in**.
- **Dwarf throws an axe** (on arrival in scene 3, after the room has unfolded):
  - 0.0 s: a paper flap behind a rock lifts; a small shadow first.
  - 0.4 s: the dwarf stands up: a paper puppet with real detail (hood, beard in layered strips, belt,
    boots, a hinged throwing arm, a cross-hatched cut-paper face that reads as cross).
  - 0.8 s: arm winds back. 1.1 s: the axe spins toward the camera, growing as it comes.
  - 1.5 s: it **misses**, passes just left of the camera and sticks in the near arch (small camera
    shake, a flutter of paper bits). 1.9 s: the axe drops flat onto a floor spot.
  - 2.2 s: the dwarf stamps once, folds down and slides away behind the rock.
  - The text line appears in step with the throw.
- A small **preview panel** (only in this preview) has: Replay scene, Miss/Hit (Hit = strong shake, a
  brief red vignette, then back; no death page yet), Low lamp, Light/Dark, Reduced motion.

## 4. Art direction — "Paper Lantern"
- **Paper is real paper:** visible grain from procedural noise, slightly fibrous cut edges, a lighter
  core on cut edges to show thickness, crease lines on folds, faint layer offsets. No flat untextured
  shapes; every prop gets real detail (CLAUDE.md "Visual quality").
- **Pop-up motion:** hinged pieces rotate up from the page with an ease-out and a small settle wobble;
  stagger the pieces so the room assembles, not appears.
- **Light appearance:** the book lies on a sunlit desk; outdoor pages cream, sage and brick red; cave
  pages mid-tone slate and umber under the warm lamp so they stay readable.
- **Dark appearance:** the same book read at night by lamplight; outdoor pages in dusk blues with a paper
  moon; cave pages near-black charcoal where only the lamp's circle lives. Design both; never invert one
  into the other.
- **Our own look.** The reference the owner liked is a papercraft fan scene based on a Nintendo game: use
  the technique only, never its characters, buildings or palette.
- **Text panel:** a book page beside the stage (right side at 1920×1080, below on narrow screens) with a
  drop cap per room, the room text and a command line with tappable chips for the working commands.
  Layout is provisional; it will be designed properly in the full prompt.
- **Sound (optional, last):** one synthesised paper-fold sound and a soft drip loop in the cave, quiet by
  default. Skip it if time is short.
- Target 60 fps at 1920×1080; measure and report the real number on the owner's laptop.

## 5. Engineering
- Vite + TypeScript strict + three `0.169.0` (same version as monop) in `games/adventure/`, dev script on
  port 5300 with `--strictPort`. Installing three changes `pnpm-lock.yaml`; that is expected, mention it.
- Small modules: `stage/` (renderer, camera moves), `paper/` (material and pop-up hinge), `scenes/` (one
  file per scene), `actors/` (dwarf, snake), `ui/` (text page, command line, bag, preview panel). Clear
  names, comments that explain why.
- Room and object state in a tiny plain-TS store, so `take`/`drop` work across rooms; this is throwaway
  scaffolding, not the final engine.
- Kit appearance for light/dark if it is easy to wire; no other kit or Hall integration.
- One Playwright script, game-scoped config, that walks the scripted path and captures the review images.
  No unit tests beyond a smoke test that the page loads and `take axe` empties the spot.

## 6. Review images (CLAUDE.md "Browser and screenshots")
Into `docs/review/<YYYY-MM-DD>-adventure/`, full game screen, 1920×1080, **light and dark**:
scene 1 finished; scene 2 mid page-turn into the cave; scene 3 at the axe mid-flight; scene 3 after
`take axe` (empty spot, bag count 1); scene 4 with the camera tilted up at the snake; scene 4 with
Low lamp on. Plus **one** recording (`.webm`, at most 30 s, light appearance) of the whole scripted path,
because the owner must judge the motion. Before stopping, critique the frames against §4 for at least
**5 rounds** and fix what you find.

## 7. Stop and report
Stop after §6. Report: the URL (`http://localhost:5300`) and the exact command to start it; the image
folder; fps measured; what you are unsure about in the look; anything that would change in the full
build. Add one row to `docs/TOKEN-LOG.md`. No commits, no pushes.

## 8. Crew split (suggested)
- **Main model (Fable 5.2 or Opus 5.5):** all paper art, pop-up motion, lighting, the dwarf and snake
  puppets, camera moves, the critique rounds.
- **Haiku subagent:** Vite/package scaffolding, Playwright config and the capture script, the TOKEN-LOG row.
- **Sonnet subagent or Agy Flash (`agy -p`):** the small room/object store, command matching, the
  smoke test.
- At most one heavy job (build, capture) at a time.
