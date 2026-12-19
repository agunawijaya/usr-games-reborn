import { longDescriptions, messages, objects } from '../data';

/**
 * The original text as the book sets it. Every word is Crowther and Woods' (taken from the data
 * the extractor generates); only the typesetting changes: the program's line breaks and its two
 * spaces after a full stop become ordinary book spacing, and the text is cut into sentences so
 * each can appear as its pieces rise.
 */

/** Joins the original's printed lines into running text, with single spaces. */
export function asProse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Splits running text into sentences, keeping closing quotes with their sentence. */
export function sentences(text: string): string[] {
  return asProse(text)
    .split(/(?<=[.!?]["']?)\s+(?=[A-Z"'])/)
    .filter((sentence) => sentence.length > 0);
}

/** A location's long description, sentence by sentence. */
export function roomSentences(location: number): string[] {
  const text = longDescriptions[location];
  if (text === undefined) throw new Error(`no description for location ${location}`);
  return sentences(text);
}

/** What the text says about an object in a given state, as one line of prose. */
export function objectLine(object: number, state = 0): string {
  const text = objects[object]?.states[state];
  if (text === undefined) throw new Error(`no text for object ${object} in state ${state}`);
  return asProse(text);
}

/** Words the original puts in quotation marks inside an object's text, such as a sign's. */
export function quotedIn(object: number, state = 0): string {
  const quoted = /"([^"]+)"/.exec(objectLine(object, state));
  if (!quoted) throw new Error(`object ${object} quotes nothing`);
  return quoted[1]!;
}

/** One of the original's numbered messages, as one line of prose. */
export function messageLine(message: number): string {
  const text = messages[message];
  if (text === undefined) throw new Error(`no message ${message}`);
  return asProse(text);
}
