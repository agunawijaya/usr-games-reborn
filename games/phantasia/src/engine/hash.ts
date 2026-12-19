import { hashString } from '@usr-games/kit';
import type { SagaState } from './types';

/** JSON with object keys in sorted order, so two equal states always print the same text. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, member]) => member !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, member]) => `${JSON.stringify(key)}:${canonicalJson(member)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/**
 * A stable fingerprint of a whole saga, for replay tests. The kit's 32-bit hash runs over the
 * canonical text and over its reverse, so two halves make a 64-bit fingerprint that a change in
 * any rule is very unlikely to leave unchanged.
 */
export function stateHash(state: SagaState): string {
  const text = canonicalJson(state);
  const reversed = [...text].reverse().join('');
  const half = (part: string) => hashString(part).toString(16).padStart(8, '0');
  return `${half(text)}${half(reversed)}`;
}
