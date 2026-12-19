/**
 * Pure parser for the BSD `adventure` data file `glorkz`.
 *
 * It mirrors the reading routines of the original io.c (rdata, rnum, rdesc, rtrav, rvoc, rlocs,
 * rdflt, rliq, rhints) but works on the plain-text file instead of the obfuscated data.c that
 * setup.c builds. Line numbers below refer to BSDGames-master/adventure/io.c.
 *
 * Adapted from the BSD adventure sources, Copyright (c) 1991, 1993 The Regents of the University
 * of California (BSD-3-Clause, see LICENSES/BSD-3-Clause-UCB.txt).
 */

import type {
  ClassMessage,
  GlorkzData,
  Hint,
  ObjectDescription,
  ObjectPlacement,
  TravelEntry,
  VocabularyEntry,
} from '../src/data/types.ts';

export const LOCATION_TABLE_SIZE = 141; // hdr.h LOCSIZ
export const RANDOM_MESSAGE_TABLE_SIZE = 205; // hdr.h RTXSIZ
export const MAGIC_MESSAGE_TABLE_SIZE = 35; // hdr.h MAGSIZ
export const CLASS_TABLE_SIZE = 12; // hdr.h CLSMAX

/** Marks the end of a printable message; later lines of the entry are author comments (io.c 505, 549). */
const MESSAGE_END_MARKER = '>$<';

/** The original pads numbers with a tab; a few lines in the shipped file hold spaces to column 8. */
const TAB_STOP_COLUMN = 8;

const LAST_SECTION_NUMBER = 12;

export interface NumberedLine {
  readonly number: number;
  /** Everything after the separator, exactly as the C program would print it (without the LF). */
  readonly text: string;
  /** Tab separated columns after the number; travel, locations, hints and bit lists use these. */
  readonly columns: readonly string[];
}

/** C atoi plus the quirk of io.c 427: any text starting with '-' reads as -1. */
export function readNumber(token: string): number {
  if (token.startsWith('-')) return -1;
  const parsed = Number.parseInt(token, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Splits one data line into its number and text. The separator is a tab (io.c 413); the shipped
 * file has a few lines where the tab was expanded to spaces up to column 8, which are accepted
 * and cut at the same column so the text keeps any indentation of its own.
 */
export function splitNumberedLine(line: string): NumberedLine {
  const tabIndex = line.indexOf('\t');
  const digitPrefix = /^-?\d+/.exec(line)?.[0] ?? '';
  const spaceSeparated = tabIndex === -1 || tabIndex > digitPrefix.length;
  if (digitPrefix !== '' && spaceSeparated && line.charAt(digitPrefix.length) === ' ') {
    const padding = Math.max(TAB_STOP_COLUMN - digitPrefix.length, 1);
    const afterPrefix = line.slice(digitPrefix.length);
    const text = afterPrefix.slice(Math.min(padding, countLeadingSpaces(afterPrefix)));
    return { number: readNumber(digitPrefix), text, columns: [text] };
  }
  if (tabIndex === -1) {
    return { number: readNumber(line), text: '', columns: [] };
  }
  const columns = line.split('\t');
  return {
    number: readNumber(columns[0] ?? ''),
    text: line.slice(tabIndex + 1),
    columns: columns.slice(1),
  };
}

function countLeadingSpaces(text: string): number {
  return text.length - text.trimStart().length;
}

/** Splits the file into sections 1..12 (io.c rdata); each body stops before its "-1" line. */
export function splitSections(source: string): Map<number, string[]> {
  const lines = source.split('\n');
  if (lines.at(-1) === '') lines.pop();
  const sections = new Map<number, string[]>();
  let index = 0;
  while (index < lines.length) {
    const header = (lines[index] ?? '').trim();
    const sectionNumber = Number.parseInt(header, 10);
    index += 1;
    if (!/^\d+$/.test(header) || sectionNumber > LAST_SECTION_NUMBER) {
      throw new Error(`Invalid data section header at line ${index}: "${header}"`);
    }
    if (sectionNumber === 0) break;
    const body: string[] = [];
    while (index < lines.length && !(lines[index] ?? '').startsWith('-')) {
      body.push(lines[index] ?? '');
      index += 1;
    }
    if (index >= lines.length) throw new Error(`Section ${sectionNumber} has no "-1" terminator`);
    index += 1;
    if (sections.has(sectionNumber)) throw new Error(`Section ${sectionNumber} appears twice`);
    sections.set(sectionNumber, body);
  }
  return sections;
}

function sectionBody(sections: Map<number, string[]>, sectionNumber: number): NumberedLine[] {
  const body = sections.get(sectionNumber);
  if (!body) throw new Error(`Section ${sectionNumber} is missing`);
  return body.map(splitNumberedLine);
}

interface MessageGroup {
  readonly number: number;
  readonly lines: readonly NumberedLine[];
}

/** Consecutive lines with the same number form one message (io.c rdesc 351-367). */
function groupConsecutive(lines: readonly NumberedLine[], sectionName: string): MessageGroup[] {
  const groups: { number: number; lines: NumberedLine[] }[] = [];
  const seen = new Set<number>();
  for (const line of lines) {
    const current = groups.at(-1);
    if (current?.number === line.number) {
      current.lines.push(line);
      continue;
    }
    if (seen.has(line.number)) {
      throw new Error(`${sectionName}: entry ${line.number} is split into separate runs`);
    }
    seen.add(line.number);
    groups.push({ number: line.number, lines: [line] });
  }
  return groups;
}

/**
 * The text speak() prints (io.c 536-566): every line followed by a newline, stopping at the first
 * line that starts with the end marker.
 */
export function composeMessageText(lines: readonly NumberedLine[]): string {
  let text = '';
  for (const line of lines) {
    if (line.text.startsWith(MESSAGE_END_MARKER)) break;
    text += `${line.text}\n`;
  }
  return text;
}

function parseMessages(
  lines: readonly NumberedLine[],
  sectionName: string,
  tableSize: number,
): Record<number, string> {
  const messages: Record<number, string> = {};
  for (const group of groupConsecutive(lines, sectionName)) {
    if (group.number >= tableSize)
      throw new Error(`${sectionName}: message ${group.number} is past the table`);
    messages[group.number] = composeMessageText(group.lines);
  }
  return messages;
}

/** Section 5: numbers 1..99 open an object, 0 and 100+ are its property-state lines (io.c 345). */
function parseObjects(lines: readonly NumberedLine[]): Record<number, ObjectDescription> {
  const objects: Record<number, ObjectDescription> = {};
  let current:
    { number: number; name: string; stateLines: Map<number, NumberedLine[]> } | undefined;
  const finish = (): void => {
    if (!current) return;
    const states: Record<number, string> = {};
    for (const [state, stateLines] of current.stateLines)
      states[state] = composeMessageText(stateLines);
    objects[current.number] = { inventoryName: current.name, states };
  };
  for (const line of lines) {
    const opensObject = line.number > 0 && line.number < 100;
    if (opensObject) {
      finish();
      const name = line.text.startsWith(MESSAGE_END_MARKER) ? '' : line.text;
      current = { number: line.number, name, stateLines: new Map() };
      continue;
    }
    if (!current) throw new Error(`Object section: state line ${line.number} before any object`);
    const state = Math.floor(line.number / 100);
    const existing = current.stateLines.get(state);
    if (existing) existing.push(line);
    else current.stateLines.set(state, [line]);
  }
  finish();
  return objects;
}

/**
 * Section 3 (io.c rtrav). Column 1 is the encoded destination: newloc = m * 1000 + n where n is
 * the last three digits (tloc) and m the rest (conditions). Every following column is one verb.
 */
export function parseTravel(lines: readonly NumberedLine[]): Record<number, TravelEntry[]> {
  const travel: Record<number, TravelEntry[]> = {};
  let previousLocation = -1;
  for (const line of lines) {
    const [encodedDestination, ...verbColumns] = line.columns;
    if (encodedDestination === undefined || verbColumns.length === 0) {
      throw new Error(`Travel line for location ${line.number} lacks a destination or verbs`);
    }
    if (line.number !== previousLocation && travel[line.number]) {
      throw new Error(`Travel entries for location ${line.number} are not contiguous`);
    }
    previousLocation = line.number;
    const { tloc, conditions } = splitEncodedDestination(encodedDestination);
    const entries = (travel[line.number] ??= []);
    for (const verbColumn of verbColumns) {
      entries.push({ verb: readNumber(verbColumn), tloc, conditions });
    }
  }
  return travel;
}

function splitEncodedDestination(encoded: string): { tloc: number; conditions: number } {
  if (encoded.length < 4) return { tloc: readNumber(encoded), conditions: 0 };
  return {
    tloc: readNumber(encoded.slice(-3)),
    conditions: readNumber(encoded.slice(0, -3)),
  };
}

/**
 * Vocabulary codes Underfold leaves out. The original recognises one swear word (special reply
 * 79) only to answer it; an all-ages book does not carry it (CLAUDE.md rule 11). Listed by code,
 * so the word itself never appears in our sources.
 */
const UNSUITABLE_CODES: ReadonlySet<number> = new Set([3079]);

/** Section 4 (io.c rvoc): the word ends at a blank or tab; the rest of the line is a comment. */
export function parseVocabulary(lines: readonly NumberedLine[]): VocabularyEntry[] {
  return lines
    .filter((line) => !UNSUITABLE_CODES.has(line.number))
    .map((line) => {
      const word = /^[^\t ]*/.exec(line.text)?.[0] ?? '';
      return { word, code: line.number };
    });
}

function parseObjectLocations(lines: readonly NumberedLine[]): Record<number, ObjectPlacement> {
  const placements: Record<number, ObjectPlacement> = {};
  for (const line of lines) {
    const [initial = '0', fixed] = line.columns;
    placements[line.number] = {
      initialLocation: readNumber(initial),
      fixedLocation: fixed === undefined ? 0 : readNumber(fixed),
    };
  }
  return placements;
}

function parseActionDefaults(lines: readonly NumberedLine[]): Record<number, number> {
  const defaults: Record<number, number> = {};
  for (const line of lines) defaults[line.number] = readNumber(line.columns[0] ?? '0');
  return defaults;
}

/** Section 9 (io.c rliq): each line is a bit number followed by the locations that carry it. */
function parseConditionBits(lines: readonly NumberedLine[]): {
  bitLocations: Record<number, number[]>;
  masks: Record<number, number>;
} {
  const bitLocations: Record<number, number[]> = {};
  const masks: Record<number, number> = {};
  for (const line of lines) {
    const locations = line.columns.map(readNumber);
    (bitLocations[line.number] ??= []).push(...locations);
    for (const location of locations) masks[location] = (masks[location] ?? 0) | (1 << line.number);
  }
  return { bitLocations, masks };
}

function parseClassMessages(lines: readonly NumberedLine[]): ClassMessage[] {
  const groups = groupConsecutive(lines, 'Class messages');
  if (groups.length >= CLASS_TABLE_SIZE) throw new Error('Class messages: too many ranks');
  return groups.map((group, position) => ({
    rank: position + 1,
    scoreLimit: group.number,
    text: composeMessageText(group.lines),
  }));
}

function parseHints(lines: readonly NumberedLine[]): Record<number, Hint> {
  const hints: Record<number, Hint> = {};
  for (const line of lines) {
    const [turns, cost, question, text] = line.columns.map(readNumber);
    hints[line.number] = {
      turnsBeforeOffer: turns ?? 0,
      pointCost: cost ?? 0,
      questionMessage: question ?? 0,
      hintMessage: text ?? 0,
    };
  }
  return hints;
}

/** Parses the whole plain-text `glorkz` file. */
export function parseGlorkz(source: string): GlorkzData {
  const sections = splitSections(source.replace(/\r\n/g, '\n'));
  const body = (sectionNumber: number): NumberedLine[] => sectionBody(sections, sectionNumber);
  const { bitLocations, masks } = parseConditionBits(body(9));
  return {
    longDescriptions: parseMessages(body(1), 'Long descriptions', LOCATION_TABLE_SIZE),
    shortDescriptions: parseMessages(body(2), 'Short descriptions', LOCATION_TABLE_SIZE),
    travel: parseTravel(body(3)),
    vocabulary: parseVocabulary(body(4)),
    objects: parseObjects(body(5)),
    messages: parseMessages(body(6), 'Messages', RANDOM_MESSAGE_TABLE_SIZE),
    objectLocations: parseObjectLocations(body(7)),
    actionDefaults: parseActionDefaults(body(8)),
    conditionBitLocations: bitLocations,
    locationConditionMasks: masks,
    classMessages: parseClassMessages(body(10)),
    hints: parseHints(body(11)),
    magicMessages: parseMessages(body(12), 'Magic messages', MAGIC_MESSAGE_TABLE_SIZE),
  };
}
