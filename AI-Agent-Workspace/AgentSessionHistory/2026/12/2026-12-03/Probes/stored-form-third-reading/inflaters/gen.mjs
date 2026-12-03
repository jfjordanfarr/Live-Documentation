// Raw deflate streams at RFC 1951's corners, each with a name, written to the folder given.
import fs from 'node:fs';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';

class Bits {
  constructor() { this.bytes = []; this.acc = 0; this.n = 0; }
  /** `count` bits of `value`, least significant first (header fields, extra bits). */
  put(value, count) { for (let i = 0; i < count; i += 1) this.bit((value >> i) & 1); }
  /** A Huffman code of `count` bits, most significant first. */
  code(value, count) { for (let i = count - 1; i >= 0; i -= 1) this.bit((value >> i) & 1); }
  bit(b) { this.acc |= b << this.n; this.n += 1; if (this.n === 8) { this.bytes.push(this.acc); this.acc = 0; this.n = 0; } }
  done(fill = 0) { if (this.n > 0) { if (fill) for (let i = this.n; i < 8; i += 1) this.acc |= 1 << i; this.bytes.push(this.acc); } return Buffer.from(this.bytes); }
}
/** A fixed-Huffman literal/length symbol. */
function fixed(b, v) {
  if (v < 144) b.code(0x30 + v, 8);
  else if (v < 256) b.code(0x190 + v - 144, 9);
  else if (v < 280) b.code(v - 256, 7);
  else b.code(0xc0 + v - 280, 8);
}
const streams = {};
// Distance code 30, which RFC 1951 reserves.
{ const b = new Bits(); b.put(1, 1); b.put(1, 2); fixed(b, 0x61); fixed(b, 0x61); fixed(b, 257); b.code(30, 5); fixed(b, 256); streams['distance-code-30'] = b.done(); }
{ const b = new Bits(); b.put(1, 1); b.put(1, 2); fixed(b, 0x61); fixed(b, 257); b.code(31, 5); fixed(b, 256); streams['distance-code-31'] = b.done(); }
// Length codes 286 and 287, reserved.
{ const b = new Bits(); b.put(1, 1); b.put(1, 2); fixed(b, 0x61); fixed(b, 286); b.code(0, 5); fixed(b, 256); streams['length-code-286'] = b.done(); }
{ const b = new Bits(); b.put(1, 1); b.put(1, 2); fixed(b, 0x61); fixed(b, 287); b.code(0, 5); fixed(b, 256); streams['length-code-287'] = b.done(); }
// Bits after the final block set to 1 in its last byte.
{ const b = new Bits(); b.put(1, 1); b.put(1, 2); fixed(b, 0x61); fixed(b, 256); streams['padding-bits-set'] = b.done(1); }
// A distance further back than the output.
{ const b = new Bits(); b.put(1, 1); b.put(1, 2); fixed(b, 0x61); fixed(b, 257); b.code(1, 5); fixed(b, 256); streams['distance-too-far'] = b.done(); }
// A final block that is never ended: the stream stops mid-block.
{ const b = new Bits(); b.put(1, 1); b.put(1, 2); fixed(b, 0x61); streams['no-end-of-block'] = b.done(); }
// Block type 3, reserved.
{ const b = new Bits(); b.put(1, 1); b.put(3, 2); streams['block-type-3'] = b.done(); }
// A dynamic block: HLIT, HDIST and HCLEN, the code length code, then the lengths.
function dynamic(litLengths, distLengths) {
  const b = new Bits(); b.put(1, 1); b.put(2, 2);
  b.put(litLengths.length - 257, 5); b.put(distLengths.length - 1, 5);
  // Code length code: lengths 0..15 only, each given a code of 4 bits for code lengths 0..15 would need 16 symbols;
  // use a complete code: 16 symbols of length 4 over the order below.
  const order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  b.put(19 - 4, 4);
  const clen = new Map(); for (let s = 0; s <= 15; s += 1) clen.set(s, 4);
  for (const s of order) b.put(clen.get(s) ?? 0, 3);
  // Canonical codes for symbols 0..15 all of length 4: code = symbol.
  for (const l of [...litLengths, ...distLengths]) b.code(l, 4);
  return b;
}
// A literal/length code that is incomplete: only 'a' (length 1) and end of block (length 1)... complete; and one over-subscribed.
{
  const lit = new Array(257).fill(0); lit[0x61] = 2; lit[256] = 2; // two codes of length 2: incomplete (half the space)
  const b = dynamic(lit, [1]); b.code(0, 2); b.code(1, 2); streams['incomplete-literal-code'] = b.done();
}
{
  const lit = new Array(257).fill(0); lit[0x61] = 1; lit[0x62] = 1; lit[256] = 1; // three codes of length 1: over-subscribed
  const b = dynamic(lit, [1]); b.code(0, 1); b.code(1, 1); streams['oversubscribed-literal-code'] = b.done();
}
{
  // Only literals; the distance code holds no code at all.
  const lit = new Array(257).fill(0); lit[0x61] = 1; lit[256] = 1;
  const b = dynamic(lit, [0]); b.code(0, 1); b.code(1, 1); streams['no-distance-codes'] = b.done();
}
{
  // One distance code of length 1, which is incomplete, used once.
  const lit = new Array(258).fill(0); lit[0x61] = 1; lit[256] = 2; lit[257] = 2;
  const b = dynamic(lit, [1]); b.code(0, 1); b.code(0b11, 2); b.code(0, 1); b.code(0b10, 2); streams['one-distance-code'] = b.done();
}
{
  // Two distance codes of length 2: an incomplete distance code of more than one code.
  const lit = new Array(258).fill(0); lit[0x61] = 1; lit[256] = 2; lit[257] = 2;
  const b = dynamic(lit, [2, 2]); b.code(0, 1); b.code(0b11, 2); b.code(0, 2); b.code(0b10, 2); streams['incomplete-distance-code'] = b.done();
}
{
  // An incomplete distance code of one code, the code never used: only literals follow.
  const lit = new Array(257).fill(0); lit[0x61] = 1; lit[256] = 1;
  const b = dynamic(lit, [0, 1]); b.code(0, 1); b.code(1, 1); streams['unused-incomplete-distance'] = b.done();
}
{
  // A dynamic code-length repeat (symbol 16) with nothing before it to repeat.
  const b = new Bits(); b.put(1, 1); b.put(2, 2); b.put(0, 5); b.put(0, 5); b.put(19 - 4, 4);
  const order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  for (const s of order) b.put(s <= 14 || s === 16 ? 4 : 0, 3);
  b.code(15, 4); b.put(0, 2); streams['repeat-with-nothing-before'] = b.done();
}
const dir = process.argv[2]; fs.mkdirSync(dir, { recursive: true });
for (const [name, bytes] of Object.entries(streams)) {
  fs.writeFileSync(path.join(dir, `${name}.deflate`), bytes);
  let node; try { node = `ok ${Buffer.from(inflateRawSync(bytes)).toString('hex')}`; } catch (e) { node = `refused (${e.code ?? e.message})`; }
  console.log(`${name}\tnode-zlib\t${node}`);
}
