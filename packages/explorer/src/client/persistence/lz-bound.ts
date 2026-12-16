/**
 * Pre-decompression size guard for `lz-string` URI-encoded link payloads.
 *
 * Kept as a dependency-free leaf module so both {@link link-format} and {@link view-code} can enforce the
 * unpacking ceiling without a circular import.
 *
 * @module lz-bound
 */

/**
 * The longest a view may unpack to, in characters. A view of 500 pinned files and their opened folders unpacks to a few
 * tens of thousands; this leaves room for views twenty times that and refuses what only a crafted code reaches.
 */
export const MAX_VIEW_STATE_CHARACTERS = 1 << 20;

/** The packing's own alphabet for links (`lz-string`'s `keyStrUriSafe`), a character's place in it being its six bits. */
const PACKED_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";
const PACKED_VALUE: ReadonlyMap<string, number> = new Map([...PACKED_ALPHABET].map((character, value) => [character, value]));

/**
 * Whether a packed view unpacks to `limit` characters or fewer, found without unpacking it: the walk `lz-string`'s
 * `_decompress` makes over the same bits, keeping each dictionary entry's length where the library keeps its text, and
 * stopping the moment the total passes the limit. Text the library itself would refuse or cut short counts as within:
 * unpacking it costs nothing. Its work is bounded by the limit, however long the packed text is.
 *
 * Held to the library by a test that compares the two on every length it can (`view-code.bounds.test.ts`).
 */
export function unpacksWithin(compressed: string, limit: number): boolean {
  if (compressed.length === 0) return true;
  // The library reads a space as the `+` a query string turned it from.
  const valueAt = (at: number): number => PACKED_VALUE.get(compressed[at] === " " ? "+" : compressed[at]) ?? 0;
  let value = valueAt(0);
  let position = 32;
  let index = 1;
  const read = (bitCount: number): number => {
    let bits = 0;
    for (let power = 0; power < bitCount; power += 1) {
      const set = (value & position) > 0;
      position >>= 1;
      if (position === 0) {
        position = 32;
        value = index < compressed.length ? valueAt(index) : 0;
        index += 1;
      }
      if (set) bits += 2 ** power;
    }
    return bits;
  };

  // The first entry: a character of 8 bits, one of 16, or the end. No packer writes the fourth value, and the library
  // goes on from it with an entry it never made, so it is refused here.
  const first = read(2);
  if (first === 2) return true;
  if (first === 3) return false;
  read(first === 0 ? 8 : 16);
  // Entries 0 to 2 are the three marks; an entry's length stands where the library holds its text.
  const lengths: number[] = [0, 0, 0, 1];
  let previous = 1;
  let total = 1;
  let enlargeIn = 4;
  let bitCount = 3;
  for (;;) {
    if (index > compressed.length) return true;
    let code = read(bitCount);
    if (code === 2) return total <= limit;
    if (code === 0 || code === 1) {
      read(code === 0 ? 8 : 16);
      lengths.push(1);
      code = lengths.length - 1;
      enlargeIn -= 1;
    }
    if (enlargeIn === 0) {
      enlargeIn = 2 ** bitCount;
      bitCount += 1;
    }
    let entry: number;
    if (code < lengths.length && lengths[code] > 0) entry = lengths[code];
    else if (code === lengths.length) entry = previous + 1;
    else return true;
    total += entry;
    if (total > limit) return false;
    lengths.push(previous + 1);
    enlargeIn -= 1;
    previous = entry;
    if (enlargeIn === 0) {
      enlargeIn = 2 ** bitCount;
      bitCount += 1;
    }
  }
}
