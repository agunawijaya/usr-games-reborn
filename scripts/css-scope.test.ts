/**
 * A native game's stylesheet stays in the page after the player goes back to the Hall, so a rule
 * that is not scoped to the game's own root restyles the Hall. That happened in C2: two games'
 * global `:focus` and `:focus-visible` rules took the focus rings off every Hall page once either
 * game had been opened. This test keeps every top-level selector in native games' CSS scoped.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readCatalog } from './lib/catalog';
import { repoRelative } from './lib/paths';
import { walkFiles } from './lib/walk';

/** Attributes every page has, which scope nothing. */
const GENERIC_ATTRIBUTE =
  /\[(?:tabindex|role|hidden|disabled|type|aria-[a-z-]+)(?:[~|^$*]?=[^\]]*)?\]/gi;
/** The document itself, with any state attributes on it (`:root[data-motion='reduce']`). */
const DOCUMENT_PREFIX = /(?:^|\s)(?::root|html|body)(?:\[[^\]]*\]|\.[\w-]+)*/gi;

/**
 * A selector is scoped when it names something of the game's own: a class, an id or an
 * attribute that is not one every page has, outside a prefix on the document itself.
 */
export function isScoped(selector: string): boolean {
  const own = selector.replace(DOCUMENT_PREFIX, ' ').replace(GENERIC_ATTRIBUTE, '');
  return /[.#[]/.test(own);
}

/** Splits a selector list on its top-level commas, leaving `:is(a, b)` whole. */
function splitList(prelude: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of prelude) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else current += char;
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

/** `@media`, `@supports` and `@layer` blocks hold rules; `@keyframes` and `@font-face` do not. */
const RULE_HOLDING_AT_RULE = /^@(media|supports|layer|container)\b/;

export function unscopedSelectors(css: string): string[] {
  const found: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // Walk the text block by block, remembering which blocks hold ordinary rules.
  const stack: boolean[] = [];
  let buffer = '';
  for (const char of text) {
    if (char === '{') {
      const prelude = buffer.trim();
      buffer = '';
      const holdsRules = stack.length === 0 || stack[stack.length - 1] === true;
      if (holdsRules && !prelude.startsWith('@')) {
        for (const selector of splitList(prelude)) if (!isScoped(selector)) found.push(selector);
      }
      // Children of a style rule are declarations or nested rules relative to it: scoped.
      stack.push(
        prelude.startsWith('@') ? RULE_HOLDING_AT_RULE.test(prelude) && holdsRules : false,
      );
    } else if (char === '}') {
      stack.pop();
      buffer = '';
    } else if (char === ';' && (stack.length === 0 || stack[stack.length - 1] === true)) {
      buffer = '';
    } else {
      buffer += char;
    }
  }
  return found;
}

describe('unscopedSelectors', () => {
  it('finds rules on the document, on every element or on bare tags, also inside @media', () => {
    const css = [
      ':root { --a: 1 }',
      "body[data-look='dark'] { color: red }",
      '@media (x) { :focus-visible { outline: 0 } }',
      'kbd, .game kbd { font: inherit }',
      '[tabindex]:focus-visible { outline: 0 }',
      '@keyframes k { from { opacity: 0 } }',
    ].join('\n');
    expect(unscopedSelectors(css)).toEqual([
      ':root',
      "body[data-look='dark']",
      ':focus-visible',
      'kbd',
      '[tabindex]:focus-visible',
    ]);
  });

  it('accepts rules that name something of the game, under any document state', () => {
    const css = [
      '.rw-root :focus-visible { a: b }',
      "[data-game='x'] button { a: b }",
      'button.tile { a: b }',
      ":root[data-motion='reduce'] .nn-play * { a: b }",
      ':is(.nn-play, .nn-page) .x { a: b }',
      '.a { .b { c: d } }',
    ].join('\n');
    expect(unscopedSelectors(css)).toEqual([]);
  });
});

describe('native game stylesheets', () => {
  it('scope every rule under the game, so nothing restyles the Hall after the game closes', () => {
    const native = readCatalog()
      .games.filter((entry) => entry.manifest?.kind === 'native')
      .map((entry) => `games/${entry.id}/src`);
    const problems = walkFiles({ within: native, extensions: ['.css'] }).flatMap((file) =>
      unscopedSelectors(readFileSync(file.path, 'utf8')).map(
        (selector) => `${repoRelative(file.path)}: ${selector}`,
      ),
    );
    expect(problems).toEqual([]);
    // Walking every game's sources is slow on a checkout opened from WSL on a Windows drive.
  }, 120_000);
});
