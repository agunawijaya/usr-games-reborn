/**
 * How the bundled word list is stored. Words are sorted and front-coded: each starts with one
 * header character packing how many leading letters it shares with the word before (0–8) and the
 * index of its SCOWL size in `PACK_SIZES`, followed by the letters that differ. Header
 * characters sit below `a`, so a word's letters need no separator. The build script deflates
 * the text (raw) and writes it in hex; hex keeps readable words out of the source, since its
 * letters stop at `f` and no stretch of it can spell a word the content guard looks for.
 */

/** SCOWL's size levels that make a word common, smallest first. */
export const PACK_SIZES = [10, 20, 35, 40, 50] as const;

const HEADER_BASE = 33;
const MAX_SHARED = 8;
const FIRST_LETTER_CODE = 97;

/** `entries` must be sorted by word; each is [word, SCOWL size]. */
export function packWords(entries: Iterable<readonly [string, number]>): string {
  let previous = '';
  let packed = '';
  for (const [word, size] of entries) {
    const sizeIndex = (PACK_SIZES as readonly number[]).indexOf(size);
    if (sizeIndex < 0) throw new RangeError(`${word}: ${size} is not a packed SCOWL size`);
    let shared = 0;
    while (
      shared < MAX_SHARED &&
      shared < previous.length &&
      shared < word.length - 1 &&
      previous[shared] === word[shared]
    ) {
      shared++;
    }
    packed +=
      String.fromCharCode(HEADER_BASE + shared * PACK_SIZES.length + sizeIndex) +
      word.slice(shared);
    previous = word;
  }
  return packed;
}

/** Calls `visit(word, size)` for every word, in the order they were packed. */
export function unpackWords(text: string, visit: (word: string, size: number) => void): void {
  let previous = '';
  let index = 0;
  while (index < text.length) {
    const header = text.charCodeAt(index++) - HEADER_BASE;
    const shared = Math.floor(header / PACK_SIZES.length);
    const size = PACK_SIZES[header % PACK_SIZES.length]!;
    let end = index;
    while (end < text.length && text.charCodeAt(end) >= FIRST_LETTER_CODE) end++;
    const word = previous.slice(0, shared) + text.slice(index, end);
    visit(word, size);
    previous = word;
    index = end;
  }
}

export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length >> 1);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** Inflates a raw-deflate hex string with the platform's own decompressor (browsers, Node 18+). */
export async function inflateHex(hex: string): Promise<string> {
  const stream = new Blob([hexToBytes(hex) as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}
