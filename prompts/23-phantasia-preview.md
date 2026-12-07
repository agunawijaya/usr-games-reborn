# Prompt 23-preview — Phantasia as a living painting: style preview (phantasia, before the full build)

> Read the **Crew and efficiency** section of `CLAUDE.md` and rules 1–4 of `prompts/wave2-shared.md`
> first. Overrides: your folder is `games/phantasia/`, your port is **5302**, no kit, bridge or Hall
> changes. This is **not** the full game: it is a style preview of three scenes so the owner can judge
> the look and feel before the gameplay design is finished. The full build comes later as
> `prompts/23-phantasia.md` (possibly split 23a/b/c) and will grow from this folder.
> Builder: **Claude Fable 5.2, effort high** if the owner has it in Claude Code; otherwise **Claude
> Opus 5.5, effort xhigh**. The main model keeps all art; delegate the mechanical parts (§10).
> **Owner checkpoint** at the end: the owner plays the preview and looks at the review images. Stop there.
> Start only on a clean, committed tree. Design direction agreed with the owner on 2026-12-07.
> Do not run this at the same time as `21-adventure-preview.md`: both add three.js to a game and change
> `pnpm-lock.yaml`. Run one after the other.

## 0. Read first
1. `CLAUDE.md`, `AGENTS.md`, `.claude/skills/retro-reborn-builder/SKILL.md`, `docs/ARCHITECTURE.md`.
2. `games/monop/`: only how it sets up three.js (version `0.169.0`), Vite, Playwright and the kit's
   light/dark appearance. Copy patterns, never import from it (rule 13).
3. You do **not** need the original source for this preview: every scene is described below. Do not
   extract `monsters.asc` yet; that belongs to the full build. **No names from the original** appear
   in the preview: many of its monsters and titles are Tolkien names and must never ship (rule 3).

## 1. What the owner wants to see
Phantasia is a fantasy RPG on a huge open world: the farther the hero travels from the centre, the
stronger the monsters and the stranger the land. The world is a set of **rings** around the centre,
and far out lies a **point of no return**. Rival adventurers roam the same world (simulated in the full
game; one is only seen in this preview).

The look is a **living painting, drawn entirely in code with three.js** (zero raster, rule 4, no ADR
needed): a stylised 3D landscape rendered with a painterly post-process so it reads like brushwork,
with fog, light shafts, wind in grass and leaves, and falling-leaf particles. The owner's reference is
a painterly autumn forest with a small cloaked figure walking among falling leaves, built by someone
else for another game: use the **technique only**, never its characters, palette or composition.

Each ring has its own season and mood, so the player *sees* how far they have come. The preview proves
three rings, the walk, one monster encounter with a short fight, and travel between rings.

**This is not the Colossal Cave look.** Adventure (prompt 21) is a paper pop-up book. Phantasia must
never use paper, folds or pop-up motion; it is paint, light and weather.

## 2. The three scenes
Text is **placeholder in our own words**, marked `[preview text]`, at most two short sentences per
moment. Place names below are working names, not final.

| # | Scene | What must be there | What it proves |
|---|---|---|---|
| 1 | **The Heartland** (centre ring) | A broad meadow at late morning: rolling grass that moves in waves of wind, wildflower patches, a weathered stone waymarker carved with a compass rose marking the centre of the world, a few old oaks, a stream with stepping stones, distant blue hills. The **hero** stands at the waymarker. On a far ridge a **rival** in a different cloak colour walks slowly across the skyline and stops to look at the hero for a moment. | The open-world feel, the walk (§3), a rival that feels alive. Calm and inviting. |
| 2 | **The Ember Wood** (second ring) | The signature scene: a dense autumn forest in amber, rust and gold, tall trunks with bark detail, a soft carpet of leaves, low mist between the trees, slanting light shafts, leaves falling and drifting. Walking deeper triggers the **encounter** (§4). | The look the owner fell for, and combat inside the world. |
| 3 | **The Last Mile** (edge of the point of no return) | Cold twilight: ash-grey grass, bare twisted trees, a line of tall standing stones marking the boundary, and beyond it a slow wall of pale glowing mist. Wind stronger, colour drained except a faint cold light beyond the stones. Walking to the stones shows a choice: **Cross** ("You cannot come back.") or **Turn back**. In the preview, Cross pushes the camera into the mist and ends with "Not in this preview." | Mood shift by ring, and the gravity of an irreversible choice. |

## 3. The walk and travel
- **Tap-to-go:** the player clicks (or picks with the keyboard, see below) a point on the ground. Before
  walking, a small marker shows the path, the **distance** and a **danger** hint (calm / uneasy /
  dangerous, as words and an icon, never colour alone). Confirm with a second click or Enter.
- The hero walks there with a real walk cycle; the camera follows smoothly, slightly behind and above,
  with gentle sway. Grass bends around the hero's feet; leaves scatter in scene 2.
- **Keyboard:** arrow keys or WASD nudge a ground cursor, Enter confirms, Tab cycles named points of
  interest in the scene (waymarker, stream, ridge, deeper wood, standing stones). Full keyboard play
  (rule 5).
- **Ring travel:** a **Map** button (key `M`) opens a painterly world map: concentric rings around the
  centre, each tinted in its ring's colours, fog over unexplored land, the hero's marker, the rival's
  last-seen marker. Choosing a ring plays the **travel transition**: the camera rises into clouds,
  the clouds drift, and it descends into the new ring (about 1.5 s). Any key or click skips.
- Reduced motion: no camera sway, a 200 ms crossfade for travel, particles reduced to a still few.

## 4. The encounter and the fight (scene 2)
- After the hero walks a short way into the wood: the mist thickens, birds go quiet (if sound is in),
  two eyes glow between trunks, then a **creature** steps out. Design our own creature: a large
  **thornback boar** made of bark and moss with ember-coloured eyes, with real detail (tusks, bristle
  ridge, hooves, breath in the cold air). Not gory, not horror: a forest guardian, slightly comic in
  its snort.
- The camera pushes in to a three-quarter view of hero and creature in the same scene; the world keeps
  moving behind them (leaves, light). No separate battle screen.
- **Card bar** along the bottom with four choices (placeholder names, the full game will design these
  properly): **Strike** (heavy hit), **Feint** (lighter hit that slows the foe), **Ward** (a magic
  shield), **Slip away** (try to flee). Each card shows its **chance** honestly (e.g. "Hits 70%").
  Bars for both sides: **Energy** and the creature's strength. A small intent icon shows what the
  creature plans next.
- Hits are animated: a lunge, a flash of light, leaves bursting from the impact, a short camera shake.
  No blood.
- The preview fight is **seeded** so it is winnable in 3–5 turns. On victory the creature retreats into
  the mist (it is not shown dying), and **+XP** and **+gold** rise from where it stood and fly to the
  hero's small status badge in the corner (level, energy, gold).
- `Slip away` succeeding: the hero backs off, the mist closes, the encounter can be replayed from the
  preview panel.

## 5. Art direction — "Living Painting"
- **Painterly, not blurry:** a post-process that reads as brushwork (e.g. an anisotropic Kuwahara or
  similar stroke filter, at a resolution that keeps the frame rate), soft edge outlines on silhouettes,
  slight canvas grain. Detail must survive the filter: test it on the hero's face and the boar's
  tusks. If the filter makes the hero unreadable, exclude the hero and creature layer from it or reduce
  its strength there.
- **Real detail everywhere** (CLAUDE.md "Visual quality"): instanced grass blades and leaves, bark on
  trunks, moss, rocks with facets and lichen, the stream with moving highlights. No lazy shapes standing
  in for real objects.
- **The hero:** a hooded traveller with a cloak that sways in the wind, a belt with pouches, boots, a
  sword at the hip, a readable face under the hood. Cloak colour is the player's (default deep teal;
  the rival in scene 1 is in crimson). This is the "fighter" class silhouette; other classes come in
  the full build.
- **Ring palettes:** Heartland: fresh greens, buttercup, sky blue. Ember Wood: amber, rust, gold,
  smoky violet shadows. Last Mile: ash, slate, bone white, a thin cold cyan beyond the stones.
- **Light appearance:** day: late-morning sun in the Heartland, golden afternoon in the Ember Wood, cold
  dusk at the Last Mile.
- **Dark appearance:** night, designed separately (rule 10): moonlit Heartland with fireflies over the
  stream; Ember Wood lit by the hero's lantern and glowing embers in the leaves; Last Mile under a dim
  aurora. UI panels in a night palette. Never invert one into the other.
- **UI:** minimal, so the painting carries the screen: status badge top-left, Map and Game menu
  top-right, the card bar only during fights, a one-line caption strip for `[preview text]`. Panels are
  translucent with a light canvas texture, readable at AA contrast in both appearances.
  Layout is provisional; the full prompt designs it properly.
- **Sound (optional, last):** synthesised wind per ring, footsteps on grass and leaves, one hit sound,
  quiet by default. Skip it if time is short.
- **Performance:** target 60 fps at 1920×1080 on the owner's laptop with a **Quality** toggle
  (High / Balanced) that lowers grass density, particle count and filter resolution. Measure and report
  the real numbers for both settings.

## 6. Preview panel
A small panel (only in this preview): Scene 1 / 2 / 3, Replay encounter, Light/Dark, Reduced motion,
Quality, Painterly filter on/off (so the owner can compare), Show path marker on/off.

## 7. Engineering
- Vite + TypeScript strict + three `0.169.0` (same version as monop) in `games/phantasia/`, dev script
  on port 5302 with `--strictPort`. Installing three changes `pnpm-lock.yaml`; that is expected,
  mention it.
- Small modules: `stage/` (renderer, painterly pass, camera rig, travel transition), `world/` (terrain,
  foliage instancing, water, weather and particles), `rings/` (one file per scene: palette, props,
  lighting), `actors/` (hero, rival, boar, with their animations), `combat/` (a tiny seeded duel model
  for the preview), `ui/` (status badge, card bar, map, caption, preview panel). Clear names, comments
  that explain why (rule 6).
- Use the kit's seeded RNG (`packages/kit` `rng`) for foliage placement and the preview fight, so every
  run looks and plays the same. The combat model is throwaway scaffolding, not the final engine.
- Kit appearance for light/dark if it is easy to wire; no other kit or Hall integration.
- One Playwright script, game-scoped config, that walks the scripted path and captures the review
  images. Tests: one smoke test that the page loads and one that the seeded preview fight ends in a
  victory within 5 turns when always choosing Strike.

## 8. Review images (CLAUDE.md "Browser and screenshots")
Into `docs/review/<YYYY-MM-DD>-phantasia/`, full game screen, 1920×1080, **light and dark**:
scene 1 with the hero at the waymarker and the rival on the ridge; scene 1 with the path marker
showing distance and danger; the world map open; scene 2 mid-walk among falling leaves; scene 2 as the
boar steps out of the mist; scene 2 mid-fight with the card bar; scene 3 at the standing stones with
the Cross / Turn back choice. Plus **one** recording (`.webm`, at most 40 s, light appearance) of the
scripted path including one ring travel and the fight, because the owner must judge the motion.
Before stopping, critique the frames against §5 for at least **5 rounds** and fix what you find.
Check especially: does it read as a painting, is the hero readable, does each ring feel different, and
does nothing look like paper or pop-up.

## 9. Stop and report
Stop after §8. Report: the URL (`http://localhost:5302`) and the exact command to start it; the image
folder; fps measured on both Quality settings; what you are unsure about in the look; anything that
would change in the full build. Add one row to `docs/TOKEN-LOG.md`. No commits, no pushes.

## 10. Crew split (suggested)
- **Main model (Fable 5.2 or Opus 5.5):** all art: painterly pass, terrain and foliage look, lighting,
  ring palettes, hero, rival and boar models and animation, camera rig, the travel transition, the
  critique rounds.
- **Haiku subagent:** Vite/package scaffolding, Playwright config and the capture script, the
  TOKEN-LOG row.
- **Sonnet subagent, Agy Flash (`agy -p "…"`), or OpenCode DeepSeek Flash
  (`~/.opencode/bin/opencode run -m <DeepSeek Flash id> "…"`; `opencode models` lists the exact id):**
  the tiny seeded duel model and its test, keyboard ground-cursor logic, the preview panel wiring, the
  smoke test.
- **Codex (`codex exec "…"`):** optional second opinion on a performance problem (instancing, filter
  cost) if fps falls short; review its suggestion before applying it.
- **Kimi (`~/.kimi-code/bin/kimi -p "…" --auto`, stdout only, it cannot write files):** optional,
  for drafting the `[preview text]` lines, which the main model then edits.
- Design and visual decisions are never delegated. Do not re-check work another agent already verified.
- At most 8 worker threads and one heavy job (build, capture) at a time.
