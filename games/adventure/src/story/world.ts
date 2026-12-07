export type RoomId = 'road' | 'grate' | 'cave' | 'hall';
export type Direction = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';
export type ObjectId = 'axe';
/** Where an object lies: a named drop spot in a room, or the player's bag. */
export type Place = { room: RoomId; spot: string } | 'bag' | 'nowhere';

export interface WorldState {
  readonly room: RoomId;
  readonly places: Readonly<Record<ObjectId, Place>>;
  readonly dwarfHasThrown: boolean;
}

export type TakeResult =
  | { ok: true; from: { room: RoomId; spot: string } }
  | { ok: false; reason: 'not-here' | 'already-carried' };

export type DropResult =
  { ok: true; to: { room: RoomId; spot: string } } | { ok: false; reason: 'not-carried' };

export const EXITS: Record<RoomId, Partial<Record<Direction, RoomId>>> = {
  road: { south: 'grate' },
  grate: { north: 'road', down: 'cave' },
  cave: { up: 'grate', west: 'hall' },
  hall: { east: 'cave' },
};

/** The first spot is where a dropped object lands; later ones are overflow. */
export const DROP_SPOTS: Record<RoomId, readonly string[]> = {
  road: ['doorstep'],
  grate: ['by-the-grate'],
  cave: ['axe-landing', 'by-the-rocks'],
  hall: ['hall-floor'],
};

const DWARF_AXE_PLACE = { room: 'cave', spot: 'axe-landing' } as const;

function freshState(): WorldState {
  return { room: 'road', places: { axe: 'nowhere' }, dwarfHasThrown: false };
}

function isInRoom(place: Place, room: RoomId): place is { room: RoomId; spot: string } {
  return typeof place === 'object' && place.room === room;
}

export function createWorld() {
  let current = freshState();
  const listeners = new Set<(s: WorldState) => void>();

  function commit(next: WorldState): void {
    current = next;
    listeners.forEach((listener) => listener(current));
  }

  function withPlace(object: ObjectId, place: Place): WorldState['places'] {
    return { ...current.places, [object]: place };
  }

  function objectsIn(room: RoomId): Array<{ object: ObjectId; spot: string }> {
    const found: Array<{ object: ObjectId; spot: string }> = [];
    for (const object of Object.keys(current.places) as ObjectId[]) {
      const place = current.places[object];
      if (isInRoom(place, room)) found.push({ object, spot: place.spot });
    }
    return found;
  }

  function firstFreeSpot(room: RoomId): string {
    const taken = new Set(objectsIn(room).map((entry) => entry.spot));
    const spots = DROP_SPOTS[room];
    return spots.find((spot) => !taken.has(spot)) ?? spots.at(-1)!;
  }

  return {
    state: (): WorldState => current,

    move(direction: Direction): RoomId | null {
      const destination = EXITS[current.room][direction];
      if (!destination) return null;
      commit({ ...current, room: destination });
      return destination;
    },

    markDwarfThrow(): void {
      commit({ ...current, dwarfHasThrown: true, places: withPlace('axe', DWARF_AXE_PLACE) });
    },

    take(object: ObjectId): TakeResult {
      const place = current.places[object];
      if (place === 'bag') return { ok: false, reason: 'already-carried' };
      if (!isInRoom(place, current.room)) return { ok: false, reason: 'not-here' };
      commit({ ...current, places: withPlace(object, 'bag') });
      return { ok: true, from: { room: place.room, spot: place.spot } };
    },

    drop(object: ObjectId): DropResult {
      if (current.places[object] !== 'bag') return { ok: false, reason: 'not-carried' };
      const to = { room: current.room, spot: firstFreeSpot(current.room) };
      commit({ ...current, places: withPlace(object, to) });
      return { ok: true, to };
    },

    objectsIn,

    carried(): ObjectId[] {
      return (Object.keys(current.places) as ObjectId[]).filter((o) => current.places[o] === 'bag');
    },

    reset(): void {
      commit(freshState());
    },

    subscribe(listener: (s: WorldState) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type World = ReturnType<typeof createWorld>;
