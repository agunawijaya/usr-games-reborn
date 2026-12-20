/**
 * What a click on a piece of the picture asks about. Each list is the scenery words a piece
 * answers to, most specific first; the book runs "examine" on the first one the room's own
 * scenery knows (see `RoomBuilder.labelled`). A room without that scenery simply ignores the click.
 */

export const GROUND_WORDS = ['grass', 'ground', 'meadow', 'floor'];
export const TREE_WORDS = ['tree', 'trees', 'forest'];
export const BUILDING_WORDS = ['building', 'house', 'well'];
export const FLOOR_WORDS = ['floor', 'ground', 'rock'];
export const WALL_WORDS = ['wall', 'walls', 'rock', 'ceiling'];
export const DRIPSTONE_WORDS = ['stalactite', 'dripstone', 'stalagmite', 'ceiling'];
export const FLOWSTONE_WORDS = ['flowstone', 'orange', 'stone', 'wall', 'rock'];
export const STONE_WORDS = ['rock', 'stone', 'boulder', 'floor'];
export const MIST_WORDS = ['mist', 'vapour', 'fog'];
export const CHASM_WORDS = ['chasm', 'fissure', 'gap', 'abyss'];
