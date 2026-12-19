import type { CueName } from '../audio/cues';
import type { AmbienceSetting, SoundBook, WaterKind } from '../audio/soundbook';
import type { GameEvent } from '../engine/events';
import type { Feature, RoomRecipe } from '../rooms/recipe';
import { RECIPES } from '../rooms/recipes';

/**
 * Plays the book's sound from what happens in it: a room's ambience on arrival, a cue for each
 * engine event that has one, and the lamp's stutter and the caged bird's song while they last.
 * Holds no rules; it only listens.
 */

const TREASURES_FROM = 50;
const BIRD = 8;
const CAGE = 4;

const has = (recipe: RoomRecipe, ...kinds: Feature['kind'][]) =>
  recipe.features.some((feature) => kinds.includes(feature.kind));

/** What water a room has, from what its recipe draws. */
function waterOf(recipe: RoomRecipe): WaterKind {
  if (has(recipe, 'waterfall')) return 'falls';
  if (has(recipe, 'lake')) return 'river';
  if (has(recipe, 'stream', 'streambed', 'slit', 'valley')) return 'stream';
  if (has(recipe, 'pool', 'spring', 'dripstone', 'stalagmites')) return 'drip';
  return 'none';
}

export function ambienceFor(recipe: RoomRecipe): AmbienceSetting {
  return {
    region: recipe.region,
    size: recipe.size,
    water: waterOf(recipe),
    outdoors: recipe.page === 'surface',
  };
}

/** The bits of the engine's state the continuous sounds follow. */
export interface SoundState {
  /** The lamp is lit and running low. */
  lampLow: boolean;
  /** The bird is in its cage, here or carried. */
  birdCaged: boolean;
}

export class Soundtrack {
  constructor(private readonly sounds: SoundBook) {}

  /** A new room on the page: its ambience, the page turning, the room folding up. */
  arrive(location: number, moved: boolean): void {
    const recipe = RECIPES.get(location);
    if (recipe) this.sounds.ambience(ambienceFor(recipe));
    if (moved) this.sounds.cue('page-turn');
    this.sounds.cue('fold');
  }

  event(event: GameEvent): void {
    switch (event.type) {
      case 'took':
        this.sounds.cue(event.object >= TREASURES_FROM ? 'treasure-glint' : 'bag');
        return;
      case 'dropped':
        this.sounds.cue('bag');
        return;
      case 'dwarf-appears':
        this.sounds.cue('dwarf-steps');
        return;
      case 'knife':
        this.sounds.cue('axe');
        return;
      case 'dwarf-killed':
        this.sounds.cue('puff');
        return;
      case 'magic':
        this.sounds.cue('magic-riffle');
        return;
      case 'lamp':
        if (event.state === 'low') this.sounds.cue('lamp-low');
        return;
      default:
        return;
    }
  }

  /**
   * A sound a signature moment asks for when it reaches it: the riffle's flutter, the cave's
   * rumble as it closes, the chime when the repository settles. The names are the book's own cues.
   */
  moment(cue: CueName): void {
    this.sounds.cue(cue);
  }

  follow(state: SoundState): void {
    this.sounds.lampLow(state.lampLow);
    this.sounds.birdSinging(state.birdCaged);
  }
}

/** The continuous sounds' state from the engine's view of the room and what is carried. */
export function soundState(view: {
  lampTurnsLeft: number;
  carried: readonly { object: number; state: number }[];
  here: readonly { object: number; state: number }[];
  lampLit: boolean;
}): SoundState {
  // A caged bird set down on the page sings with its own beak (actors/bird.ts), so this voice is
  // only for the one carried out of sight.
  const carried = view.carried;
  return {
    lampLow: view.lampLit && view.lampTurnsLeft > 0 && view.lampTurnsLeft <= 30,
    birdCaged:
      carried.some((t) => t.object === BIRD && t.state === 1) &&
      carried.some((t) => t.object === CAGE),
  };
}
