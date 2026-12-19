# Ringward: Phase A hero frames (prompt 23, owner checkpoint before the engine)

Every frame is a live scene from the game's own code, posed on a held clock by `dev/frames.html`
(`?frame=<name>&look=light|dark`) and shot by `e2e/frames.spec.ts` at 1920 × 1080 (two checks at
1280 × 720). Rendered in Playwright Chromium on the CPU renderer, which draws exactly what the GPU
draws, only slowly; frame rates come with the vertical slice. The Pause pill in the top right stands
in for the one the Hall draws there.

| Image  | What it shows                                                                                                                                                                                                                                                                                                                                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01     | **The Heartland**: the rebuilt hero (Fighter) in three-quarter view at the carved waymarker; up on the ridge, Maren in a red cloak has stopped to watch. Status, day clock, Map, caption. By night the stone on Maren's staff burns so she can still be found.                                                                                                            |
| 02     | **The Ember Wood mid-fight**: the thornback lowers its head to charge; the hero has played the battle of wits. Foe panel with its next move, turn-order strip ("2 moves before it acts"), the six cards with honest chances, the rune puzzle with its timer. By night the hero carries a belt lantern.                                                                    |
| 03     | **The coronation on the Throne Hill**: light breaks through the cloud onto the throne, the crown has settled, the banners lift. Three rivals kneel; Maren, once taxed, walks away down the hill. By night: moonlight and two braziers.                                                                                                                                    |
| 04     | **The painted map**: the world itself in miniature under the same brush. Walked rings in colour, the rest under painted cloud with their names written on it, the hero's pin, where rivals were last seen, a planned journey into the Stonefold.                                                                                                                          |
| 05, 06 | **The six classes**, front and back, on the clearing's stone floor (the scene of the class picker). Each has its own outline and its own way of standing: the mage grounds a tall staff, the fighter rests a hand on the pommel, the elf holds the bow loose, the dwarf has fists on hips, the halfling hooks thumbs in the pack straps, the wildcard leans on the spear. |
| 07     | **Turntable sheet**: the hero and three creatures of the first two rings, each from the front, three-quarter, side and back. The thornback boar (bark, moss, a fern on its back, eyes deep under a brow of bark), the shieldback beetle, the hedge adder.                                                                                                                 |
| 08     | **The hero close up**, front and back: cloak folds, the hem band and trim, lining at the turned-back edge, the hood worn down, the shield on the back, the surcoat with its ring.                                                                                                                                                                                         |
| 09, 10 | The fight and the map at **1280 × 720**.                                                                                                                                                                                                                                                                                                                                  |
| 11     | **Then and now**: the approved preview on the left, these frames on the right (Heartland, fight, map).                                                                                                                                                                                                                                                                    |

## What changed against the preview

- **The hero** is a skinned model on a 28-bone rig, with walk, idle, strike, cast, hurt, kneel and
  seated poses and a two-bone reach for hands. The cloak is sculpted with pipe folds that open
  towards the hem, a trimmed hem band, a rolled edge and a lining in its own colour. It hangs from
  three spring-driven bone chains that answer the stride, the wind and an arm swinging into it. A
  soft light reaches only the figures (never the land), so a hero seen from behind keeps their
  colour and folds instead of turning into a dark blob.
- **Six silhouettes**: height, build, garment, headgear and gear differ by class, not just cloak
  colour. Each class can take any skin, face shape, hair and cloak colour.
- **The waymarker** is carved: a compass rose, chevrons and our own small glyphs, a knot band, a
  capstone and an orb, chipped corners, rain streaks, lichen and moss.
- **Trees** fork three times, and their crowns are dozens of small clusters, each shaded by where it
  sits, with branches showing through the gaps.
- **Creatures** are built from a kit of skinned body plans. Their eyes sit under real brow ridges,
  so no angle shows a third eye.
- **The map** is painted relief, not a flat diagram.
