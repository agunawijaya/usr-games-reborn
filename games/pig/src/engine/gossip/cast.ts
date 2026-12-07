import type { MissingObject, ObjectId, Suspect, SuspectId } from './types';

/**
 * The farm folk who can be suspects, in the order the art draws them. Traces and sounds are
 * unique per suspect so that a clue points at exactly one of them.
 */
export const SUSPECTS: readonly Suspect[] = [
  {
    id: 'hen',
    name: 'the hen',
    trace: 'a brown feather',
    sound: 'a cluck',
    haunt: 'in the coop',
    snack: 'corn',
  },
  {
    id: 'goat',
    name: 'the goat',
    trace: 'a chewed rope',
    sound: 'a bleat',
    haunt: 'on the woodpile',
    snack: 'old socks',
  },
  {
    id: 'cow',
    name: 'the cow',
    trace: 'a big hoof print',
    sound: 'a moo',
    haunt: 'in the far field',
    snack: 'clover',
  },
  {
    id: 'fox',
    name: 'the fox',
    trace: 'a tuft of red fur',
    sound: 'a yip',
    haunt: 'by the woods',
    snack: 'berries',
  },
  {
    id: 'duck',
    name: 'the duck',
    trace: 'a wet footprint',
    sound: 'a quack',
    haunt: 'on the pond',
    snack: 'bread',
  },
  {
    id: 'sheep',
    name: 'the sheep',
    trace: 'a puff of wool',
    sound: 'a baa',
    haunt: 'on the hill',
    snack: 'grass',
  },
  {
    id: 'cat',
    name: 'the cat',
    trace: 'a tiny paw print',
    sound: 'a meow',
    haunt: 'in the loft',
    snack: 'milk',
  },
  {
    id: 'crow',
    name: 'the crow',
    trace: 'a black feather',
    sound: 'a caw',
    haunt: 'on the scarecrow',
    snack: 'shiny buttons',
  },
];

export const OBJECTS: readonly MissingObject[] = [
  { id: 'boots', noun: 'boots', title: 'The missing boots' },
  { id: 'hat', noun: 'hat', title: 'The missing hat' },
  { id: 'bucket', noun: 'bucket', title: 'The missing bucket' },
  { id: 'scarf', noun: 'scarf', title: 'The missing scarf' },
];

export const TIMES: readonly string[] = [
  'at breakfast',
  'after lunch',
  'at sunset',
  'last night',
  'at sunrise',
  'at teatime',
];

export const FOODS: readonly string[] = [
  'turnips',
  'apples',
  'carrots',
  'pumpkins',
  'radishes',
  'cabbages',
  'beans',
  'pears',
];

export function suspect(id: SuspectId): Suspect {
  const found = SUSPECTS.find((candidate) => candidate.id === id);
  if (!found) throw new RangeError(`unknown suspect: ${id}`);
  return found;
}

export function missingObject(id: ObjectId): MissingObject {
  const found = OBJECTS.find((candidate) => candidate.id === id);
  if (!found) throw new RangeError(`unknown object: ${id}`);
  return found;
}
