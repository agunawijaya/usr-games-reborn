import type { Direction, ObjectId } from './world';

export type Command =
  | { verb: 'go'; direction: Direction }
  | { verb: 'take'; object: ObjectId }
  | { verb: 'drop'; object: ObjectId }
  | { verb: 'look' }
  | { verb: 'unknown' }
  | { verb: 'empty' };

/** Offered as tappable chips so a player who never types can still finish the preview. */
export const WORKING_COMMANDS = [
  'go south',
  'go down',
  'go west',
  'go east',
  'go up',
  'go north',
  'take axe',
  'drop axe',
  'look',
] as const;

const DIRECTION_WORDS: Record<string, Direction> = {
  north: 'north',
  n: 'north',
  south: 'south',
  s: 'south',
  east: 'east',
  e: 'east',
  west: 'west',
  w: 'west',
  up: 'up',
  u: 'up',
  ascend: 'up',
  down: 'down',
  d: 'down',
  descend: 'down',
};

const OBJECT_WORDS: Record<string, ObjectId> = { axe: 'axe' };

const MOVE_PREFIXES = ['go', 'walk', 'climb'];
const TAKE_PREFIXES = ['take', 'get', 'pick up'];
const DROP_PREFIXES = ['drop', 'put down'];

function normalise(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.,!?;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Returns what follows the first matching prefix, or null when none matches. */
function afterPrefix(text: string, prefixes: readonly string[]): string | null {
  for (const prefix of prefixes) {
    if (text.startsWith(`${prefix} `)) return text.slice(prefix.length + 1);
  }
  return null;
}

function parseObject(words: string): ObjectId | null {
  const noun = words.startsWith('the ') ? words.slice(4) : words;
  return OBJECT_WORDS[noun] ?? null;
}

export function parseCommand(input: string): Command {
  const text = normalise(input);
  if (text === '') return { verb: 'empty' };
  if (text === 'look' || text === 'l') return { verb: 'look' };

  const bareDirection = DIRECTION_WORDS[text];
  if (bareDirection) return { verb: 'go', direction: bareDirection };

  const moveTarget = afterPrefix(text, MOVE_PREFIXES);
  const direction = moveTarget ? DIRECTION_WORDS[moveTarget] : undefined;
  if (direction) return { verb: 'go', direction };

  const takeTarget = afterPrefix(text, TAKE_PREFIXES);
  const taken = takeTarget ? parseObject(takeTarget) : null;
  if (taken) return { verb: 'take', object: taken };

  const dropTarget = afterPrefix(text, DROP_PREFIXES);
  const dropped = dropTarget ? parseObject(dropTarget) : null;
  if (dropped) return { verb: 'drop', object: dropped };

  return { verb: 'unknown' };
}
