/**
 * Reads the monster table, the object table and the starting kits out of the original BSD hack
 * sources and writes typed modules into src/data. The originals stay outside the repo; only the
 * numbers and rules we adapt are written, never any text of theirs.
 *
 *   npx tsx games/hack/scripts/extract.ts
 *
 * ORIGINALS_DIR points at the BSDGames-master checkout.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import type {
  BonusKit,
  GlobalKitRules,
  KitItem,
  MonsterData,
  ObjectClass,
  ObjectData,
  QuantityRule,
  RoleId,
  RoleKit,
  WandAim,
} from '../src/data/types';

export const DEFAULT_ORIGINALS_DIR = '/mnt/e/Projects/BSDGames/BSDGames-master';

export function originalsDirectory(): string {
  return process.env['ORIGINALS_DIR'] ?? DEFAULT_ORIGINALS_DIR;
}

export function hackSourcesExist(originalsDir: string): boolean {
  return existsSync(path.join(originalsDir, 'hack', 'hack.monst.c'));
}

function readHackFile(originalsDir: string, name: string): string {
  return readFileSync(path.join(originalsDir, 'hack', name), 'utf8');
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '');
}

// ---------------------------------------------------------------------------------------------
// Monsters
// ---------------------------------------------------------------------------------------------

/**
 * Entries of the `mons[]` table, plus the special `pm_` records.
 * The mail daemon (`pm_mail_daemon`) is skipped on purpose: it only exists when the original is
 * built with MAIL, which config.h leaves off, and a browser game has no mail to announce.
 */
const SKIPPED_SPECIAL_RECORDS = new Set(['pm_mail_daemon']);

const MONSTER_FIELDS =
  /\{\s*"([^"]+)"\s*,\s*'(\\.|[^'\\])'\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,[^}]*\}/;

function monsterFromFields(
  match: RegExpMatchArray,
  inDefaultBuild: boolean,
  table: MonsterData['table'],
): MonsterData {
  const [, name, symbol, level, speed, armourClass, damageDice, damageSides] = match;
  return {
    key: name!,
    symbol: symbol!.replace(/^\\/, ''),
    level: Number(level),
    speed: Number(speed),
    armourClass: Number(armourClass),
    damageDice: Number(damageDice),
    damageSides: Number(damageSides),
    inDefaultBuild,
    table,
  };
}

export function parseMonsters(source: string): MonsterData[] {
  const text = stripComments(source);
  const tableStart = text.indexOf('mons[');
  const tableEnd = text.indexOf('};', tableStart);
  if (tableStart < 0 || tableEnd < 0) throw new Error('mons[] table not found');

  const monsters: MonsterData[] = [];
  // NOWORM swaps the long worm for the wumpus. Both stay; only the long worm is in the default build.
  let inNoWormBranch = false;
  for (const line of text.slice(tableStart, tableEnd).split('\n')) {
    const directive = line.trim();
    if (directive.startsWith('#ifdef NOWORM')) inNoWormBranch = true;
    else if (directive.startsWith('#else') || directive.startsWith('#endif'))
      inNoWormBranch = false;
    const match = line.match(MONSTER_FIELDS);
    if (match) monsters.push(monsterFromFields(match, !inNoWormBranch, 'mons'));
  }

  const specialRecord = /const struct permonst\s+(pm_\w+)\s*=\s*(\{[\s\S]*?\})\s*;/g;
  for (const record of text.matchAll(specialRecord)) {
    if (SKIPPED_SPECIAL_RECORDS.has(record[1]!)) continue;
    const match = record[2]!.match(MONSTER_FIELDS);
    if (!match) throw new Error(`cannot read ${record[1]}`);
    monsters.push(monsterFromFields(match, true, 'special'));
  }
  return monsters;
}

// ---------------------------------------------------------------------------------------------
// Objects
// ---------------------------------------------------------------------------------------------

interface ObjectMacro {
  parameters: string[];
  body: string;
}

const CLASS_BY_SYMBOL_NAME: Record<string, ObjectClass> = {
  ILLOBJ_SYM: 'strange',
  AMULET_SYM: 'amulet',
  FOOD_SYM: 'food',
  WEAPON_SYM: 'weapon',
  TOOL_SYM: 'tool',
  BALL_SYM: 'ball',
  CHAIN_SYM: 'chain',
  ROCK_SYM: 'rock',
  ARMOR_SYM: 'armour',
  POTION_SYM: 'potion',
  SCROLL_SYM: 'scroll',
  WAND_SYM: 'wand',
  RING_SYM: 'ring',
  GEM_SYM: 'gem',
};

/** Splits on top-level commas, leaving commas inside quotes or brackets alone. */
function splitArguments(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inString = false;
  let current = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inString) {
      current += ch;
      if (ch === '\\') {
        current += text[i + 1] ?? '';
        i += 1;
      } else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    if (ch === '(' || ch === '{') depth += 1;
    if (ch === ')' || ch === '}') depth -= 1;
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else current += ch;
  }
  if (current.trim().length > 0) parts.push(current.trim());
  return parts;
}

/** Finds the index of the bracket closing the one at `openIndex`, skipping string literals. */
function matchingBracket(text: string, openIndex: number): number {
  const open = text[openIndex]!;
  const close = open === '(' ? ')' : '}';
  let depth = 0;
  let inString = false;
  for (let i = openIndex; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inString) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  throw new Error('unbalanced brackets in object table');
}

function parseConstants(objclassSource: string): Map<string, number> {
  const constants = new Map<string, number>();
  for (const match of stripComments(objclassSource).matchAll(
    /#define\s+(NODIR|IMMEDIATE|RAY|SPEC)\s+(\d+)/g,
  )) {
    constants.set(match[1]!, Number(match[2]));
  }
  return constants;
}

function parseSymbols(objclassSource: string): Map<string, string> {
  const symbols = new Map<string, string>();
  for (const match of stripComments(objclassSource).matchAll(
    /#define\s+(\w+_SYM)\s+'(\\.|[^'\\])'/g,
  )) {
    symbols.set(match[1]!, match[2]!.replace(/^\\/, ''));
  }
  return symbols;
}

function parseMacros(objectsSource: string): Map<string, ObjectMacro> {
  const joined = stripComments(objectsSource).replace(/\\\r?\n/g, ' ');
  const macros = new Map<string, ObjectMacro>();
  for (const match of joined.matchAll(/^#define\s+(\w+)\(([^)]*)\)\s*(.*)$/gm)) {
    macros.set(match[1]!, {
      parameters: match[2]!.split(',').map((p) => p.trim()),
      body: match[3]!,
    });
  }
  return macros;
}

function expandMacro(macro: ObjectMacro, args: string[]): string {
  const replacements = new Map(macro.parameters.map((name, i) => [name, args[i] ?? '0']));
  // One pass so a substituted argument is never substituted again.
  return macro.body.replace(/\b\w+\b/g, (word) => replacements.get(word) ?? word);
}

interface RawObject {
  fields: string[];
}

/** Walks the table body and turns each `{...}` or `MACRO(...)` into its twelve raw fields. */
function readRawObjects(tableBody: string, macros: Map<string, ObjectMacro>): RawObject[] {
  const raw: RawObject[] = [];
  let i = 0;
  while (i < tableBody.length) {
    const ch = tableBody[i]!;
    if (/[\s,]/.test(ch)) {
      i += 1;
    } else if (ch === '{') {
      const end = matchingBracket(tableBody, i);
      raw.push({ fields: splitArguments(tableBody.slice(i + 1, end)) });
      i = end + 1;
    } else {
      const name = tableBody.slice(i).match(/^\w+/)?.[0];
      if (!name || tableBody[i + name.length] !== '(') throw new Error(`unexpected text at ${i}`);
      const macro = macros.get(name);
      if (!macro) throw new Error(`unknown object macro ${name}`);
      const open = i + name.length;
      const end = matchingBracket(tableBody, open);
      const expanded = expandMacro(macro, splitArguments(tableBody.slice(open + 1, end)));
      const braceStart = expanded.indexOf('{');
      const braceEnd = matchingBracket(expanded, braceStart);
      raw.push({ fields: splitArguments(expanded.slice(braceStart + 1, braceEnd)) });
      i = end + 1;
    }
  }
  return raw;
}

function unquote(text: string): string | null {
  if (text === 'NULL') return null;
  const quoted = text.match(/^"(.*)"$/);
  if (!quoted) throw new Error(`expected a string, got ${text}`);
  return quoted[1]!;
}

function numeric(text: string, constants: Map<string, number>): number {
  const value = constants.get(text);
  if (value !== undefined) return value;
  const parsed = Number(text);
  if (Number.isNaN(parsed)) throw new Error(`expected a number, got ${text}`);
  return parsed;
}

const WAND_AIM_BY_BITS: Record<number, WandAim> = { 1: 'nodir', 2: 'immediate', 4: 'ray' };

/**
 * Fields of the original struct, in order: name, description, user name, name known, merge,
 * letter, probability, delay, weight, oc1, oc2, oi. Armour keeps armour class in oc1 and the
 * "can" value in oc2; weapons and the pick-axe keep large and small damage there; wands keep their
 * aim bits in oc1; rings flag a meaningful +n in oc1; food keeps nutrition in oi; gems their value.
 */
function objectFromRaw(
  raw: RawObject,
  constants: Map<string, number>,
  symbols: Map<string, string>,
): { data: ObjectData; hasName: boolean } | null {
  const f = raw.fields;
  if (f.length !== 12) throw new Error(`object entry has ${f.length} fields`);
  const name = unquote(f[0]!);
  const letterName = f[5]!;
  const objectClass = CLASS_BY_SYMBOL_NAME[letterName];
  const symbol = symbols.get(letterName);
  if (!objectClass || !symbol) throw new Error(`unknown object letter ${letterName}`);
  if (name === null) return null;

  const oc1 = numeric(f[9]!, constants);
  const oc2 = numeric(f[10]!, constants);
  const oi = numeric(f[11]!, constants);
  const data: ObjectData = {
    key: `${objectClass}:${name}`,
    originalName: name,
    objectClass,
    symbol,
    probability: numeric(f[6]!, constants),
    probabilityDerived: false,
    delay: numeric(f[7]!, constants),
    weight: numeric(f[8]!, constants),
    hasAppearance: unquote(f[1]!) !== null,
    knownAtStart: numeric(f[3]!, constants) === 1,
    merges: numeric(f[4]!, constants) === 1,
  };
  if (objectClass === 'food') data.nutrition = oi;
  if (objectClass === 'armour') {
    data.armourClass = oc1;
    data.magicCancellation = oc2;
  }
  if (objectClass === 'weapon' || (objectClass === 'tool' && (oc1 !== 0 || oc2 !== 0))) {
    data.damageLarge = oc1;
    data.damageSmall = oc2;
  }
  if (objectClass === 'wand') {
    const aim = WAND_AIM_BY_BITS[oc1];
    if (aim) data.wandAim = aim;
  }
  if (objectClass === 'ring') data.ringHasBonus = oc1 === (constants.get('SPEC') ?? 1);
  if (objectClass === 'gem') data.gemValue = oi;
  return { data, hasName: true };
}

/**
 * The original groups consecutive named objects of one letter and, where the group's
 * probabilities are all zero, spreads 100 over it as `(100 + k) / size` for the k-th entry (hack.o_init.c,
 * init_objects). A group that does not add to 100 afterwards is an error there; we check the same.
 */
function deriveGroupProbabilities(objects: ObjectData[]): void {
  let start = 0;
  while (start < objects.length) {
    let end = start + 1;
    while (end < objects.length && objects[end]!.symbol === objects[start]!.symbol) end += 1;
    const group = objects.slice(start, end);
    if (group.every((o) => o.probability === 0)) {
      group.forEach((o, k) => {
        o.probability = Math.floor((100 + k) / group.length);
        o.probabilityDerived = true;
      });
    }
    const total = group.reduce((sum, o) => sum + o.probability, 0);
    if (total !== 100) {
      throw new Error(`probabilities of '${group[0]!.symbol}' add to ${total}, not 100`);
    }
    start = end;
  }
}

export function parseObjects(objectsSource: string, objclassSource: string): ObjectData[] {
  const constants = parseConstants(objclassSource);
  const symbols = parseSymbols(objclassSource);
  const macros = parseMacros(objectsSource);

  const text = stripComments(objectsSource)
    .replace(/\\\r?\n/g, ' ')
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n');
  const start = text.indexOf('objects[]');
  const open = text.indexOf('{', start);
  const close = matchingBracket(text, open);
  const raws = readRawObjects(text.slice(open + 1, close), macros);

  // Unnamed entries are spare appearances in the original; ours come from appearances.ts.
  const named = raws
    .map((raw) => objectFromRaw(raw, constants, symbols))
    .filter((entry) => entry !== null)
    .map((entry) => entry.data);

  // Gem probabilities depend on dungeon depth (setgemprobs); the table keeps the base values.
  deriveGroupProbabilities(named);
  return named;
}

// ---------------------------------------------------------------------------------------------
// Role kits
// ---------------------------------------------------------------------------------------------

interface RoleSource {
  roleId: RoleId;
  originalRole: string;
  /** The case letter in u_init's switch (lower case). */
  letter: string;
  table: string;
}

const ROLE_SOURCES: RoleSource[] = [
  { roleId: 'tourist', originalRole: 'Tourist', letter: 't', table: 'Tourist' },
  { roleId: 'caver', originalRole: 'Speleologist', letter: 's', table: 'Speleologist' },
  { roleId: 'brawler', originalRole: 'Fighter', letter: 'f', table: 'Fighter' },
  { roleId: 'knight', originalRole: 'Knight', letter: 'k', table: 'Knight' },
  { roleId: 'hunter', originalRole: 'Cave-man', letter: 'c', table: 'Cave_man' },
  { roleId: 'mage', originalRole: 'Wizard', letter: 'w', table: 'Wizard' },
];

const CLASS_BY_LETTER_CONSTANT = CLASS_BY_SYMBOL_NAME;

const CONSTANT_PREFIX_CLASS: Record<string, ObjectClass> = {
  POT_: 'potion',
  SCR_: 'scroll',
  WAN_: 'wand',
  RIN_: 'ring',
};

function constantNameFor(originalName: string): string {
  return originalName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function resolveObjectConstant(constant: string, objects: ObjectData[]): ObjectData {
  const prefix = Object.keys(CONSTANT_PREFIX_CLASS).find((p) => constant.startsWith(p));
  const wanted = prefix ? constant.slice(prefix.length) : constant;
  const restrictTo = prefix ? CONSTANT_PREFIX_CLASS[prefix] : undefined;
  const found = objects.find(
    (o) =>
      (restrictTo ? o.objectClass === restrictTo : true) &&
      constantNameFor(o.originalName) === wanted,
  );
  if (!found) throw new Error(`kit refers to unknown object ${constant}`);
  return found;
}

interface KitTableRow {
  constant: string;
  enchantment: string;
  letterName: string;
  quantity: number;
  known: boolean;
}

function readKitTable(text: string, tableName: string): KitTableRow[] {
  const header = new RegExp(`struct\\s+trobj\\s+${tableName}\\[\\]\\s*=\\s*\\{`);
  const found = header.exec(text);
  if (!found) throw new Error(`kit table ${tableName} not found`);
  const open = found.index + found[0].length - 1;
  const body = text.slice(open + 1, matchingBracket(text, open));
  const rows: KitTableRow[] = [];
  for (const row of body.matchAll(
    /\{\s*([A-Z_0-9]+)\s*,\s*([^,]+?)\s*,\s*([A-Z_]+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\}/g,
  )) {
    rows.push({
      constant: row[1]!,
      enchantment: row[2]!,
      letterName: row[3]!,
      quantity: Number(row[4]),
      known: row[5] === '1',
    });
  }
  return rows;
}

function kitItemFromRow(row: KitTableRow, objects: ObjectData[], quantity: QuantityRule): KitItem {
  const objectClass = CLASS_BY_LETTER_CONSTANT[row.letterName];
  if (!objectClass) throw new Error(`unknown kit letter ${row.letterName}`);
  return {
    objectKey:
      row.constant === 'UNDEF_TYP' ? null : resolveObjectConstant(row.constant, objects).key,
    objectClass,
    enchantment: row.enchantment === 'UNDEF_SPE' ? 'random' : Number(row.enchantment),
    quantity,
    identified: row.known,
  };
}

interface QuantityOverride {
  index: number;
  rule: QuantityRule;
}

function quantityOverridesFor(block: string, tableName: string): QuantityOverride[] {
  const overrides: QuantityOverride[] = [];
  const product = new RegExp(
    `${tableName}\\[(\\d+)\\]\\.trquan\\s*=\\s*(\\d+)\\s*\\+\\s*rnd\\((\\d+)\\)\\s*\\*\\s*rnd\\((\\d+)\\)`,
  );
  const productMatch = block.match(product);
  if (productMatch) {
    if (productMatch[3] !== productMatch[4]) throw new Error('product of two different dice');
    overrides.push({
      index: Number(productMatch[1]),
      rule: {
        kind: 'base-plus-roll-product',
        base: Number(productMatch[2]),
        sides: Number(productMatch[3]),
      },
    });
  }
  const plain = new RegExp(
    `${tableName}\\[(\\d+)\\]\\.trquan\\s*=\\s*(\\d+)\\s*\\+\\s*rnd\\((\\d+)\\)\\s*;`,
  );
  const plainMatch = block.match(plain);
  if (plainMatch) {
    overrides.push({
      index: Number(plainMatch[1]),
      rule: { kind: 'base-plus-roll', base: Number(plainMatch[2]), sides: Number(plainMatch[3]) },
    });
  }
  return overrides;
}

function splitCaseBlocks(uInit: string): Map<string, string> {
  const switchStart = uInit.indexOf('switch (pc)');
  const defaultStart = uInit.indexOf('default:', switchStart);
  const section = uInit.slice(switchStart, defaultStart);
  const blocks = new Map<string, string>();
  const labels = [...section.matchAll(/case\s+'(\w)'\s*:\s*case\s+'\w'\s*:/g)];
  labels.forEach((label, i) => {
    const end = labels[i + 1]?.index ?? section.length;
    blocks.set(label[1]!.toLowerCase(), section.slice(label.index + label[0].length, end));
  });
  return blocks;
}

export function parseKits(
  uInitSource: string,
  objects: ObjectData[],
): { kits: Record<RoleId, RoleKit>; rules: GlobalKitRules } {
  const text = stripComments(uInitSource);
  const blocks = splitCaseBlocks(text);
  const kits = {} as Record<RoleId, RoleKit>;

  for (const role of ROLE_SOURCES) {
    const block = blocks.get(role.letter);
    if (!block) throw new Error(`no u_init case for ${role.originalRole}`);

    const hitPoints = Number(block.match(/u\.uhp\s*=\s*u\.uhpmax\s*=\s*(\d+)/)?.[1]);
    const strength = Number(block.match(/u\.ustr\s*=\s*u\.ustrmax\s*=\s*(\d+)/)?.[1]);
    const goldSides = Number(block.match(/u\.ugold\s*=\s*u\.ugold0\s*=\s*rnd\((\d+)\)/)?.[1] ?? 0);
    const intrinsics = [...block.matchAll(/(\w+)\s*=\s*INTRINSIC/g)].map((m) => m[1]!);

    const bonusMatch = block.match(/if\s*\(!rn2\((\d+)\)\)\s*ini_inv\((\w+)\)/);
    const mainTable = block
      .replace(/if\s*\(!rn2\(\d+\)\)\s*ini_inv\(\w+\)/, '')
      .match(/ini_inv\((\w+)\)/)?.[1];
    if (mainTable !== role.table)
      throw new Error(`${role.originalRole} does not use ${role.table}`);

    const overrides = quantityOverridesFor(block, role.table);
    const wobble = block.match(
      new RegExp(
        `for\\s*\\(i\\s*=\\s*(\\d+);\\s*i\\s*<=\\s*(\\d+);\\s*i\\+\\+\\)\\s*if\\s*\\(!rn2\\((\\d+)\\)\\)\\s*${role.table}\\[i\\]\\.trquan\\s*\\+=\\s*rn2\\(3\\)\\s*-\\s*1`,
      ),
    );

    const rows = readKitTable(text, role.table);
    const items = rows.map((row, index) => {
      const override = overrides.find((o) => o.index === index);
      let quantity: QuantityRule = { kind: 'fixed', count: row.quantity };
      if (override) quantity = override.rule;
      else if (wobble && index >= Number(wobble[1]) && index <= Number(wobble[2])) {
        quantity = { kind: 'fixed-with-wobble', count: row.quantity, oneIn: Number(wobble[3]) };
      }
      return kitItemFromRow(row, objects, quantity);
    });

    let bonusKit: BonusKit | undefined;
    if (bonusMatch) {
      const bonusItems = readKitTable(text, bonusMatch[2]!).map((row) =>
        kitItemFromRow(row, objects, { kind: 'fixed', count: row.quantity }),
      );
      bonusKit = { oneIn: Number(bonusMatch[1]), items: bonusItems };
    }

    kits[role.roleId] = {
      roleId: role.roleId,
      originalRole: role.originalRole,
      hitPoints,
      strength,
      startingGoldSides: goldSides,
      intrinsics,
      items,
      ...(bonusKit ? { bonusKit } : {}),
    };
  }

  const shift = text.match(/if\s*\(!rn2\((\d+)\)\)\s*\{\s*int\s+d\s*=\s*rn2\((\d+)\)\s*-\s*(\d+)/);
  const wishing = text.match(/otyp\s*==\s*(WAN_WISHING)\)\s*obj->otyp\s*=\s*(WAN_\w+)/);
  if (!shift || !wishing) throw new Error('u_init rules not found');
  const rules: GlobalKitRules = {
    strengthShiftOneIn: Number(shift[1]),
    strengthShiftSides: Number(shift[2]),
    strengthShiftOffset: Number(shift[3]),
    wishingReplacement: resolveObjectConstant(wishing[2]!, objects).key,
  };
  return { kits, rules };
}

// ---------------------------------------------------------------------------------------------
// Whole extraction and file writing
// ---------------------------------------------------------------------------------------------

export interface ExtractedData {
  monsters: MonsterData[];
  objects: ObjectData[];
  kits: Record<RoleId, RoleKit>;
  rules: GlobalKitRules;
}

export function extractAll(originalsDir: string): ExtractedData {
  const monsters = parseMonsters(readHackFile(originalsDir, 'hack.monst.c'));
  const objects = parseObjects(
    readHackFile(originalsDir, 'def.objects.h'),
    readHackFile(originalsDir, 'def.objclass.h'),
  );
  const { kits, rules } = parseKits(readHackFile(originalsDir, 'hack.u_init.c'), objects);
  return { monsters, objects, kits, rules };
}

const GENERATED_HEADER = `/**
 * Generated by scripts/extract.ts from the BSD hack sources. Do not edit by hand.
 * Numbers and rules adapted under the CWI Amsterdam licence (1985) and Jay Fenlason's (1982); see LICENSES/CWI-hack.txt.
 */
`;

function literal(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function renderMonsters(monsters: MonsterData[]): string {
  return `${GENERATED_HEADER}
import type { MonsterData } from './types';

/**
 * The ordinary table first, then the special records (ghost, wizard, eel). The mail daemon is
 * skipped: it only exists in a MAIL build. The long worm and the wumpus are alternatives of one
 * slot; \`inDefaultBuild\` marks the long worm as the one the default build uses.
 */
export const MONSTERS: readonly MonsterData[] = ${literal(monsters)};
`;
}

export function renderObjects(objects: ObjectData[]): string {
  return `${GENERATED_HEADER}
import type { ObjectData } from './types';

/**
 * Every named entry of the original table. Keys are \`<class>:<original name>\`. Entries the
 * original leaves unnamed are spare appearances there and live in appearances.ts here. Gem
 * probabilities are the table's base values; the original shifts them with depth.
 */
export const OBJECTS: readonly ObjectData[] = ${literal(objects)};
`;
}

export function renderKits(kits: Record<RoleId, RoleKit>, rules: GlobalKitRules): string {
  return `${GENERATED_HEADER}
import type { GlobalKitRules, RoleId, RoleKit } from './types';

export const ROLE_KITS: Readonly<Record<RoleId, RoleKit>> = ${literal(kits)};

export const GLOBAL_KIT_RULES: GlobalKitRules = ${literal(rules)};
`;
}

function main(): void {
  const originalsDir = originalsDirectory();
  if (!hackSourcesExist(originalsDir)) {
    console.error(`No hack sources under ${originalsDir}; set ORIGINALS_DIR.`);
    process.exitCode = 1;
    return;
  }
  const { monsters, objects, kits, rules } = extractAll(originalsDir);
  const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
  writeFileSync(path.join(dataDir, 'monsters.generated.ts'), renderMonsters(monsters));
  writeFileSync(path.join(dataDir, 'objects.generated.ts'), renderObjects(objects));
  writeFileSync(path.join(dataDir, 'kits.generated.ts'), renderKits(kits, rules));
  console.warn(
    `Wrote ${monsters.length} monsters, ${objects.length} objects, ${Object.keys(kits).length} kits.`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
