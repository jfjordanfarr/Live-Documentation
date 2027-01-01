/**
 * @file mp3.ts
 * @description Writes sound down as MP3. It is what every player, telephone and chat opens with a double press, and no browser can make
 * it: of what they can make, one plays on a part of all machines only and the other is missing in Firefox and on Linux (January 1,
 * 2027). So it is made here, for the page and the command line alike, and the same sound is the same file to the byte.
 *
 * The format is ISO/IEC 11172-3, Layer III, whose last patents ended in 2017. What is chosen here and not by the standard: every frame
 * is as large as it has to be for the noise it adds to lie under what it accompanies, each stands by itself, all blocks are long ones, and
 * nothing over 16,000 vibrations a second is kept, where these instruments have next to nothing. Before a stroke out of silence
 * the noise is held down to what was there before it, which is what short blocks are for elsewhere.
 */
/** How fast it is read, in samples a second. */
export const RATE = 44100;
/** The codes of the standard for pairs of numbers, by the table's number, each pair in the order of its code: two hexadecimal digits and how many bits it takes, from which the codes follow. */
const PAIRS: Readonly<Record<number, string>> = {
  1: "113013102001",
  2: "226026125215205113013103001",
  3: "226026125215205103112012002",
  5: "338238327316137037307227126216026206113013103001",
  6: "337037236326306135315225025124214204013112103003",
  7: "55a45a54a53a359449259529158518059349508439339248428147417407048238328038137317307227126215026206114013103001",
  8: "55b54b45a53935a44a259529059158518349439509339248428148417048408238328138318038308226026206124214112013103002",
  9: "559459358538549059448258528158517347437508048247427337407146416236326135315036306225025124214204113013103003",
  10: "77b67b76b57b75b66b47a74a56a65a37a73a46a55b54b63a27972964a07a70962945a35a06953a44a17871836926925a52a15951934a43a168618608059509249429339049148418408238328038137317307227126216026206114013103001",
  11: "77a67a76a75a66a47a74a57b55b56a65a37973946945a54a35a53a278728649079717178708368638608449259529059158627268068167617518348508439339248428148418048408237327136316037307226215124025205113013103002",
  12: "77a67a769579759669479749659568378739559278728468648178718079709368638458548448069059267627617168608358538258528157517347437508048247427147336416236326407037306135315225124214025205004113013103",
  13: "fejfcjfdiedhffgefgdfgeegcfgdegbfgfbgcegdcgafhe9hecfddffagcdgbefebf9fff9feafbdfdbf8fff8fccfaeg9eg8ef7fg7egf7edaeadfbcfcbff6f6fee8e5fe9ded9ef5ee7eacebbe4fef4ecafe6ff3e3fd8ded8e2fdf2d6ee9ce0fdc9e5eeabd7ded7e4edc8ed6e3edb9d9beaae1fcf1cf0cbade5de4d8cd6dde3de2c2ed0ed1ece1ce0d5ddd5d7cdc7d4dd8bdb8dd4d9ada9d6cdc6c3dcd3d7bd2dcd2c1dcb7c5cdc5d99d7adc3ca7d97d4bcd1b0dcd0c8aca8c4ccc4c6bcb6c3cb2cbc2b5bbb5c89c1cbc1b98c0ccc0bb4c6aca6c79c3bbb3b88c5ac2bba5c69ca4b78c87c94b77c76cb2a1bab1a0bbb0b96b4ab3aba3b59b95b2aaa2a1aaa1a0ab68ba0a86b49b93a39b58b85b67b29a92a57b75b38a83a66b47b74b56b65b73b19991909a90a48a84a72a46b64b28982918937a27a17971955a07a70a36a63a45a54a26a62a35a81808980916961906960953a44a259529059158518349439509249429339148417048408238328137317037307227126216026206114014103001",
  15: "ffdefdfeddfdeecfddcfdfcddededdbfdfbccedecdddcafcfacbecebccdcdcc9fcf9ceacbdcdbc8fcf8cccc9ece9c7fcf7cadcdacbcc6fcaed0fdcbbf6b8ece8c5fc9dcf5b7ebe7bacbcabbbbd9c8dc4fbf4b3fbf3bd8be6b2fbf2b6ecf0c1fbf1b9cbc9b5ebabbbabe5b7dbd7b4ebe4b8cbc8b3eb6dbd6be3b9bbb9b2ebaabe2b1ebe1b0ece0c5dbd5b7cbc7b4db8bbd4ab8b9aba9b6cbc6b3dbd3ad2a2db0db1da7bab7ad1a5cbd0bc5a8aaa8a4cac4a6bab6a99b0cb3cac3a7aaa7aa6ac0b0bbc292ca5bab5a1ca89a98ac1a4bab4a6aa3ba79ab3997a88a2ba5aab29a5a1bab19b0a69a96a4aaa4a78a87a3aaa395999592a9a291a9a190aaa0a68986949994939993977a09a589859299679769929918199909489849579759389839669479288828188818749089809569659379739469278728648178558718079709368638458548268628168069609358617538448257527157517058508347437247427337416147047236326407037136316306225125215025205113014104003",
  16: "efbfebdfbfdbcfbfcbbfbfbbafafab9fbf9bf8b8fa7faf7a6faf6aff85faf5a4f9f49f39f093facegechddhdefe9feagd9geeeedfebfbeecdedcfdbfaeecceadfdaf7efacfcaec9f7df5eebddf282f90f91f8f189edbcecbe8eee8e9dee7ebbe8ded8e6eee6d9cdabebaee5ed7e4ede4e8cec8d3ed6ddd6e9beb9eaaee1dd4db8ea9e7bdb7ed0ee3c0ede0d5ddd5d7cdc7d4dd8bd9ad6cdc6d3dd5cdc5d0dc8ada8d99d4cdb6d7ad3cc5bd89d1ccc0c98d79de2b2ec1ecd3c2dcd2cd1c3bc97d88d1dbc4c6bcc3ca7c2cbc2cb5cc1c0cc4bcb4c6aca6cb3b5aca5c2bbb2b1bbb1b0bcb0c69c96c4aca4c78c87ca3b3ac59c2ab95c68ca1b86c77c94b49c57c67ba2a1aa0aba0b39b93b58b85b29a92a76b09b19a91a90b48b84b75b38b83b66b28b82a47b74b18a81a80a08b56b37a73a65b46b27a72a64b55b07a17971970a36a63a45a54a26a62916961906a60a53935a44a259529518159059349439509249429339148418049409238328137317038308227126216026206114014103001",
  24: "ef8fe8df8fd8cf8fc8bf8fb8fa7af89f8f97f878f87f8f776f7f675f7f574f7f473f7f372f7f27f171f8f080f9eebdebedbcebecbddbbebebbcdbdcbaebeabbdbdbbccb9ebe9badbdabbcbcbb8ebe8b9dbd9b7ebe7bacbff4cabbbb8dbd8b0ece0c0dbe6a6eb9cbc9a5eabaae5aabb7dbd7ae4a8cac8a4eb2eb3ea6dad6ae3a9bab9aaaae2a1eae1a5dad5a7cac7a4da8bab8ad4a9aaa9a6cac6a3dad3a2dad2a1da7bab7ad1a5cac5a8aaa8a99a4cac4a6bab6ad0b0cb3cac3a7aaa7a2cac2a5bab5a1ca89a98ac1a4bac0b0bb3bab0b0ab1aab496aaa6a79a97aa0b09b90ab398892ba5aab29a5a1bab1a69a969a494aa78a8793a9a395999592a9a29a1968986977949994939993958985929967976992919991948984957975938983966928982918947974981908a80a56965917907a70a738379279728468648558718368638458548268628168618069609358538448258528158059509517348438247427337147417048408237327136316037307226125215026206114014104004"
};
/** The same for four numbers at once that are one or nothing. */
const FOURS = "b6f6d6e67656956535a5c52414448401";
/** Half of the curve by which the standard cuts sound into 32 bands, from its edge to its middle, each as what it is more than the one before. */
const WINDOW = "0 1 0 0 0 0 -2 -1 0 0 0 -1 0 -1 0 -1 0 -1 -1 0 -1 -1 -1 -1 -2 -1 -2 -1 -2 -2 -3 -2 -3 -2 -4 -3 -3 -4 -4 -4 -5 -5 -5 -5 -6 -6 -6 -6 -7 -7 -6 -8 -7 -7 -8 -7 -7 -8 -7 -7 -7 -6 -6 -6 -5 -5 -4 -3 -2 -1 0 1 3 3 6 7 8 11 12 14 17 19 21 23 26 28 31 34 36 39 42 44 47 50 53 54 58 60 62 64 66 68 69 71 72 73 73 73 73 73 72 70 69 67 64 61 58 53 49 43 39 31 25 18 10 2 -7 -17 -26 -37 -48 -59 -71 -83 -95 -109 -121 -134 -149 -161 -176 -189 -203 -217 -230 -243 -257 -269 -281 -293 -304 -314 -324 -333 -341 -347 -354 -358 -362 -363 -365 -364 -362 -358 -352 -346 -336 -326 -313 -299 -282 -264 -243 -221 -197 -169 -142 -111 -78 -43 -7 31 72 113 158 203 250 299 348 400 452 506 560 615 671 727 785 841 898 955 1012 1068 1124 1178 1233 1285 1336 1386 1435 1480 1525 1568 1607 1644 1679 1711 1740 1765 1788 1807 1823 1835 1844 1849 1849 1847 1840 1830 1815 1796 1773 1747 1716 1681 1644 1600 1555 1505 1451 1395 1335 1271 1204 1135 1063 987 911 830 749 666 580 493 405 317 226 136 46";
/** How many numbers each band of hearing has, of 576. */
const BANDS = [4, 4, 4, 4, 4, 4, 6, 6, 8, 8, 10, 12, 16, 20, 24, 28, 34, 42, 50, 54, 76];
/** By which kilobits a second a frame can be had, and how large it is then. */
const SIZES = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320].map(kilobits => Math.floor(144000 * kilobits / RATE));
/** How many bits the finer steps of the lower eleven bands and of the upper ten may take, by the number the standard has for it. */
const FINER: readonly (readonly [number, number])[] = [[0, 0], [0, 1], [0, 2], [0, 3], [3, 0], [1, 1], [1, 2], [1, 3], [2, 1], [2, 2], [2, 3], [3, 1], [3, 2], [3, 3], [4, 2], [4, 3]];

interface Table { most: number; bits: Uint8Array; code: Uint32Array }
/** Codes that are told in their order: each begins where the one before ends. */
function codesOf(text: string, digits: number): Table { const bits = new Uint8Array(256), code = new Uint32Array(256); let at = 0, most = 0; for (let i = 0; i < text.length; i += digits + 1) { const which = parseInt(text.slice(i, i + digits), 16), long = parseInt(text[i + digits], 36); bits[which] = long; code[which] = at * 2 ** long; at += 2 ** -long; most = Math.max(most, which >> 4); } return { most, bits, code }; }
const TABLES = Object.entries(PAIRS).map(([number, text]) => ({ number: Number(number), ...codesOf(text, 2) })), QUADS = codesOf(FOURS, 1), BY_NUMBER = Array.from({ length: 32 }, (_, number) => TABLES.find(table => table.number === (number >= 24 ? 24 : number >= 16 ? 16 : number)));
/** The two tables whose largest number says that more bits follow, by how many: with these the standard goes on counting its tables. */
const MORE: Readonly<Record<number, readonly number[]>> = { 16: [1, 2, 3, 4, 6, 8, 10, 13], 24: [4, 5, 6, 7, 8, 9, 11, 13] };
const EDGES = [0]; for (const wide of BANDS) EDGES.push(EDGES.at(-1)! + wide); const KEPT = EDGES.at(-1)!; EDGES.push(576);
/** The curve, whole, as the newest sample meets it first; every second 64 of it are turned over, as the cosines are after as many. */
const CURVE = ((): Float64Array => { const half: number[] = []; for (const step of WINDOW.split(" ")) half.push((half.at(-1) ?? 0) + Number(step)); return Float64Array.from({ length: 512 }, (_, n) => half[n > 256 ? 512 - n : n] / 2 ** 21 * (n >> 6 & 1 ? -1 : 1)); })();
const COSINES = Float64Array.from({ length: 1024 }, (_, k) => Math.cos((2 * (k >> 5) + 1) * (k & 31) * Math.PI / 64));
const OVERLAP = Float64Array.from({ length: 18 * 36 }, (_, k) => { const n = k % 36, line = (k - n) / 36; return Math.sin(Math.PI / 36 * (n + 0.5)) * Math.cos(Math.PI / 72 * (2 * n + 19) * (2 * line + 1)) / 9; });
/** How much each band of 32 gives to the next and takes from it, since they reach into one another. */
const LEAKS = [-0.6, -0.535, -0.33, -0.185, -0.095, -0.041, -0.0142, -0.0037].map(c => [1 / Math.hypot(1, c), c / Math.hypot(1, c)] as const);
const FOUR_THIRDS = Float64Array.from({ length: 8207 }, (_, i) => i ** (4 / 3));
/** How far under what is heard the noise has to lie in each band, in decibels: a tone hides noise about it much worse than noise does a tone, and the lowest bands are each several steps of an ear wide. */
const UNDER = BANDS.map((_, b) => 26 - 0.55 * b + 1.5 * Math.max(0, 6 - b));
/** What a full scale is taken for, in decibels over the softest sound there is at all. */
const FULL = 105;
/** Of each band: how much of the noise one may have hears nobody, whatever is played (Terhardt's curve, at the band's most sensitive place). */
const SILENT = BANDS.map((wide, b) => { let least = Infinity; for (let line = EDGES[b]; line < EDGES[b + 1]; line++) { const k = (line + 0.5) * RATE / 1152 / 1000; least = Math.min(least, 3.64 * k ** -0.8 - 6.5 * Math.exp(-0.6 * (k - 3.3) ** 2) + 0.001 * k ** 4); } return 10 ** ((Math.min(60, least) - FULL) / 10) / 2; });
/** How much of what each band has is heard over in the others: ten decibels less for each step an ear takes upward, and 25 downward (the steps are Glasberg and Moore's). */
const STEPS = BANDS.map((_, b) => 21.4 * Math.log10(1 + 0.00437 * (EDGES[b] + EDGES[b + 1]) / 2 * RATE / 1152)), HIDES = STEPS.map(own => STEPS.map(other => 10 ** (own > other ? other - own : 2.5 * (own - other))));
const LESS = UNDER.map(much => 10 ** (-much / 10));
/** How long the beginning of a frame is, before the numbers, and how much room earlier frames may have left at most. */
const HEAD = 36, ROOM = 511;
/** The finest and the coarsest step there is, in quarters of an octave. */
const FINEST = -208, COARSEST = 45, NONE = 999;

/** One half of a frame for one side: its numbers and how they are to be read. */
interface Part { numbers: Int16Array; gain: number; finer: Uint8Array; unit: 2 | 4; lengths: number; pairs: number; until: number; tables: readonly [number, number, number]; first: number; second: number; fours: 0 | 1; bits: number }

/** Writes one sound, stretch after stretch, whatever their length. */
export class Mp3 {
  private readonly waiting = [new Float64Array(480 + 1152), new Float64Array(480 + 1152)] as const; private filled = 0;
  private readonly slow = [new Float64Array(576), new Float64Array(576)] as const; private readonly hid = [0, 1].map(() => new Float64Array(21).fill(1)); private readonly out: Uint8Array<ArrayBuffer>[] = [];
  /** Frames that have room left, the oldest first, and how much that is over all of them: what is said of a hard stroke may begin in the room that easy ones before it left. */
  private readonly open: { bytes: Uint8Array<ArrayBuffer>; at: number }[] = []; private spare = 0;
  /** How long each frame is, in the order in which they were written. */
  readonly sizes: number[] = [];
  /** Takes in more of both sides; what comes of it is to be fetched with `take`. It may be louder than a file can be, where `filed` makes it softer again. */
  write(left: Float32Array, right: Float32Array): void { for (let at = 0; at < left.length;) { const many = Math.min(1152 - this.filled, left.length - at); [left, right].forEach((side, c) => { const own = this.waiting[c]; for (let i = 0; i < many; i++) own[480 + this.filled + i] = side[at + i]; }); at += many; this.filled += many; if (this.filled === 1152) this.frame(); } }
  /** Writes what is left; the format itself hands everything on 1,105 samples later than it came. */
  end(): void { const rest = new Float32Array(1152 - this.filled + 1152); this.write(rest, rest); this.out.push(...this.open.splice(0).map(({ bytes }) => bytes)); this.spare = 0; }
  /** What was written since it was last asked. */
  take(): Uint8Array<ArrayBuffer>[] { return this.out.splice(0); }

  private frame(): void {
    this.filled = 0; const lines = [0, 1].map(half => this.waiting.map((side, c) => this.linesOf(side, 480 + 576 * half, this.slow[c]))); for (const side of this.waiting) side.copyWithin(0, 1152);
    const may = lines.map(sides => sides.map((own, c) => this.mayHave(own, c))), middle = lines.map(([l, r]) => [l.map((v, i) => (v + r[i]) * Math.SQRT1_2), l.map((v, i) => (v - r[i]) * Math.SQRT1_2)]), least = may.map(([l, r]) => { const both = l.map((v, b) => Math.min(v, r[b])); return [both, both]; });
    // Both sides by themselves, or what they have in common and what they have not: whichever takes fewer bits, by how far each band stands over its noise.
    const needs = (all: readonly (readonly Float64Array[])[], own: readonly (readonly (readonly number[])[])[]): number => all.reduce((sum, sides, half) => sum + sides.reduce((more, one, c) => { for (let b = 0; b < BANDS.length; b++) { let much = 0; for (let i = EDGES[b]; i < EDGES[b + 1]; i++) much += one[i] ** 2; if (much > own[half][c][b]) more += BANDS[b] * Math.log2(much / own[half][c][b]); } return more; }, 0), 0), joined = needs(middle, least) < needs(lines, may);
    const most = Math.min(this.spare, ROOM) + SIZES.at(-1)! - HEAD; let parts: Part[] = [], long = Infinity; for (let coarser = 0; long > most; coarser += 2) { parts = (joined ? middle : lines).flatMap((sides, half) => sides.map((own, c) => partOf(own, (joined ? least : may)[half][c], coarser))); long = Math.ceil(parts.reduce((sum, one) => sum + one.bits, 0) / 8); }
    // As small as it can be, and with some room left for the next where that is to be had.
    const left = (size: number): number => this.spare + size - HEAD - long, fits = SIZES.findIndex(size => left(size) >= 0), roomy = SIZES.findIndex(size => left(size) >= ROOM / 2), which = roomy >= 0 && left(SIZES[roomy]) <= ROOM ? roomy : fits, bytes = new Uint8Array(SIZES[which]), put = writerOf(bytes); put(0x7ff, 11); put(3, 2); put(1, 2); put(1, 1); put(which + 1, 4); put(0, 4); put(1, 2); put(joined ? 2 : 0, 2); put(0, 4);
    put(this.spare, 9); put(0, 11); for (const { bits, pairs, gain, lengths, tables, first, second, unit, fours } of parts) { put(bits, 12); put(pairs, 9); put(gain, 8); put(lengths, 4); put(0, 1); for (const table of tables) put(table, 5); put(first, 4); put(second, 3); put(0, 1); put(unit === 4 ? 1 : 0, 1); put(fours, 1); }
    const over = Math.max(0, left(bytes.length) - ROOM), data = new Uint8Array(long + over), spelled = writerOf(data); for (const part of parts) spell(part, spelled); spelled(0, 7); this.open.push({ bytes, at: HEAD }); this.sizes.push(bytes.length); this.spare += bytes.length - HEAD - data.length;
    for (let at = 0; at < data.length;) { const to = this.open[0], many = Math.min(to.bytes.length - to.at, data.length - at); to.bytes.set(data.subarray(at, at + many), to.at); at += many; to.at += many; if (to.at === to.bytes.length) this.out.push(this.open.shift()!.bytes); }
  }
  /** Cuts 576 samples into as many lines from low to high: by 32 bands, and each of those by eighteen over what came before as well. */
  private linesOf(side: Float64Array, from: number, before: Float64Array): Float64Array {
    const bands = new Float64Array(576), sums = new Float64Array(64), folded = new Float64Array(32), lines = new Float64Array(576);
    for (let t = 0; t < 18; t++) {
      const newest = from + 32 * t + 31; for (let k = 0; k < 64; k++) { let sum = 0; for (let j = k; j < 512; j += 64) sum += CURVE[j] * side[newest - j]; sums[k] = sum; }
      folded[0] = sums[16]; for (let m = 1; m <= 16; m++) folded[m] = sums[16 + m] + sums[16 - m]; for (let m = 17; m < 32; m++) folded[m] = sums[16 + m] - sums[80 - m];
      for (let band = 0; band < 32; band++) { let sum = 0; for (let m = 0; m < 32; m++) sum += COSINES[32 * band + m] * folded[m]; bands[18 * band + t] = band & t & 1 ? -sum : sum; }
    }
    for (let band = 0; band < 32; band++) for (let line = 0; line < 18; line++) { let sum = 0; for (let n = 0; n < 18; n++) sum += OVERLAP[36 * line + n] * before[18 * band + n] + OVERLAP[36 * line + 18 + n] * bands[18 * band + n]; lines[18 * band + line] = sum; } before.set(bands);
    for (let band = 1; band < 32; band++) LEAKS.forEach(([keeps, gives], i) => { const low = 18 * band - 1 - i, high = 18 * band + i, a = lines[low], b = lines[high]; lines[low] = a * keeps + b * gives; lines[high] = b * keeps - a * gives; }); return lines;
  }
  /** How much noise nobody hears in each band: what the sound in it and beside it covers, and not much more than it covered a moment ago. */
  private mayHave(lines: Float64Array, c: number): number[] {
    const has = BANDS.map((_, b) => { let sum = 0; for (let i = EDGES[b]; i < EDGES[b + 1]; i++) sum += lines[i] ** 2; return sum; }), before = this.hid[c]; return BANDS.map((_, b) => { const own = has.reduce((sum, much, c_) => sum + much * HIDES[b][c_], 0) * LESS[b], much = Math.min(own, 6 * before[b]); before[b] = own; return Math.max(SILENT[b], much); });
  }
}
/** Writes bits one after another, the highest of each number first, as soon as eight are together. */
function writerOf(bytes: Uint8Array): (value: number, bits: number) => void { let at = 0, held = 0, many = 0; return (value, bits) => { held = held << bits | value; many += bits; while (many >= 8) bytes[at++] = held >> (many -= 8); held &= (1 << many) - 1; }; }

/** Finds for every band the coarsest step whose noise it may have, and says all of it in as few bits as there are ways to. */
function partOf(lines: Float64Array, may: readonly number[], coarser: number): Part {
  const size = new Float64Array(KEPT), root = new Float64Array(KEPT); for (let i = 0; i < KEPT; i++) { size[i] = Math.abs(lines[i]); root[i] = Math.sqrt(size[i] * Math.sqrt(size[i])); }
  const steps = BANDS.map((_, b) => {
    const from = EDGES[b], until = EDGES[b + 1]; let all = 0, roots = 0, most = 0; for (let i = from; i < until; i++) { all += size[i] ** 2; roots += Math.sqrt(size[i]); most = Math.max(most, size[i]); } if (all <= may[b]) return NONE;
    const noise = (g: number): number => { const step = 2 ** (g / 4), fine = 2 ** (-3 * g / 16); let sum = 0; for (let i = from; i < until; i++) sum += (size[i] - FOUR_THIRDS[Math.min(8206, Math.floor(root[i] * fine + 0.4054))] * step) ** 2; return sum; };
    let g = Math.max(FINEST, Math.min(COARSEST, Math.round(8 / 3 * Math.log2(may[b] / (0.148 * roots))))); if (noise(g) <= may[b]) while (g < COARSEST && noise(g + 1) <= may[b]) g++; else do g--; while (g > FINEST && noise(g) > may[b]);
    // The largest number there is a code for.
    return Math.max(g + coarser, Math.ceil(4 * Math.log2(most) - 4 * Math.log2(FOUR_THIRDS[8200])), FINEST);
  });
  // One step for all, and for each band by how much finer it is: in steps of a half or of a whole, as far as those reach.
  const reach = (b: number, unit: number): number => (b < 11 ? 15 : 7) * unit, told = steps.filter(g => g !== NONE), all = Math.min(told.length ? Math.max(...told) : 0, ...steps.map((g, b) => g === NONE ? Infinity : g + reach(b, 4))), unit = steps.every((g, b) => g === NONE || all - g <= reach(b, 2)) ? 2 : 4, finer = Uint8Array.from(steps, g => g === NONE ? 0 : Math.max(0, Math.ceil((all - g) / unit))), low = Math.max(...finer.subarray(0, 11)), high = Math.max(...finer.subarray(11)); let lengths = 0, least = Infinity; FINER.forEach(([a, b], i) => { const much = 11 * a + 10 * b; if (low < 2 ** a && high < 2 ** b && much < least) { lengths = i; least = much; } });
  const numbers = new Int16Array(576); steps.forEach((g, b) => { if (g === NONE) return; const fine = 2 ** (-3 * (all - unit * finer[b]) / 16); for (let i = EDGES[b]; i < EDGES[b + 1]; i++) { const v = Math.floor(root[i] * fine + 0.4054); numbers[i] = lines[i] < 0 ? -v : v; } });
  let until = KEPT; while (until && !numbers[until - 1]) until--; until += until & 1; let big = until; while (big >= 4 && numbers.subarray(big - 4, big).every(v => v >= -1 && v <= 1)) big -= 4;
  let quads = 0; for (let i = big; i < until; i += 4) { let which = 0, signs = 0; for (let k = 0; k < 4; k++) if (numbers[i + k]) { which |= 8 >> k; signs++; } quads += QUADS.bits[which] + signs; } let plain = 0; for (let i = big; i < until; i += 4) { plain += 4; for (let k = 0; k < 4; k++) if (numbers[i + k]) plain++; }
  const regions = regionsOf(numbers, big), part: Part = { numbers, gain: all + 210, finer, unit, lengths, pairs: big / 2, until, ...regions, fours: plain < quads ? 1 : 0, bits: least + regions.bits + Math.min(plain, quads) }; return part.bits > 4095 ? partOf(lines, may, coarser + 2) : part;
}
/** The large numbers have up to three tables, each for a stretch of whole bands: the three stretches that take the fewest bits. */
function regionsOf(numbers: Int16Array, big: number): Pick<Part, "tables" | "first" | "second" | "bits"> {
  const edges = EDGES.map(edge => Math.min(edge, big)), sums = TABLES.map(() => new Float64Array(23)), mores = new Float64Array(23), mosts = new Float64Array(22); for (let b = 0; b < 22; b++) {
    const own = new Float64Array(TABLES.length); let more = 0, most = 0; for (let i = edges[b]; i < edges[b + 1]; i += 2) { const x = Math.abs(numbers[i]), y = Math.abs(numbers[i + 1]), a = Math.min(15, x), c = Math.min(15, y), which = 16 * a + c, signs = (x ? 1 : 0) + (y ? 1 : 0), larger = Math.max(x, y); if (larger > most) most = larger; if (x > 14) more++; if (y > 14) more++; for (let t = 0; t < TABLES.length; t++) own[t] += TABLES[t].bits[which] + signs; } mosts[b] = most; mores[b + 1] = mores[b] + more; sums.forEach((sum, t) => { sum[b + 1] = sum[b] + own[t]; });
  }
  const known = new Float64Array(23 * 23).fill(-1), tables = new Uint8Array(23 * 23), cost = (from: number, to: number): number => {
    const key = 23 * from + to; if (known[key] >= 0) return known[key]; let most = 0, least = Infinity, which = 0; for (let b = from; b < to; b++) if (mosts[b] > most) most = mosts[b]; if (!most) least = 0; else for (let t = 0; t < TABLES.length; t++) { const { number, most: reaches } = TABLES[t], more = MORE[number]; let bits = sums[t][to] - sums[t][from], own = number; if (more) { const k = more.findIndex(extra => most - 15 < 2 ** extra); bits += more[k] * (mores[to] - mores[from]); own += k; } else if (most > reaches) continue; if (bits < least) { least = bits; which = own; } } tables[key] = which; return known[key] = least;
  };
  let bits = Infinity, one = 0, two = 0; for (let first = 0; first < 16; first++) { const a = cost(0, first + 1); if (a >= bits) break; for (let second = 0; second < 8 && first + second < 20; second++) { const all = a + cost(first + 1, first + second + 2) + cost(first + second + 2, 22); if (all < bits) { bits = all; one = first; two = second; } } } return { bits, first: one, second: two, tables: [tables[one + 1], tables[23 * (one + 1) + one + two + 2], tables[23 * (one + two + 2) + 22]] };
}
/** Writes out one half of a frame for one side. */
function spell({ numbers, finer, lengths, pairs, until, tables, first, second, fours }: Part, put: ReturnType<typeof writerOf>): void {
  finer.forEach((much, b) => put(much, FINER[lengths][b < 11 ? 0 : 1])); const ends = [EDGES[first + 1], EDGES[first + second + 2], 576];
  for (let i = 0, region = 0; i < 2 * pairs; i += 2) { while (i >= ends[region]) region++; const number = tables[region]; if (!number) continue; const { number: family, bits, code } = BY_NUMBER[number]!, extra = MORE[family]?.[number - family] ?? 0, x = Math.abs(numbers[i]), y = Math.abs(numbers[i + 1]), which = 16 * Math.min(15, x) + Math.min(15, y); put(code[which], bits[which]); if (x) { if (extra && x > 14) put(x - 15, extra); put(numbers[i] < 0 ? 1 : 0, 1); } if (y) { if (extra && y > 14) put(y - 15, extra); put(numbers[i + 1] < 0 ? 1 : 0, 1); } }
  for (let i = 2 * pairs; i < until; i += 4) { let which = 0; for (let k = 0; k < 4; k++) if (numbers[i + k]) which |= 8 >> k; if (fours) put(15 - which, 4); else put(QUADS.code[which], QUADS.bits[which]); for (let k = 0; k < 4; k++) if (numbers[i + k]) put(numbers[i + k] < 0 ? 1 : 0, 1); }
}

/** What a player shows of a file: what it is called, of what it is, a sentence about it, how long it is and its chapters, both in seconds. */
export interface Tags { title: string; of: string; about: string; length: number; chapters: readonly { at: number; name: string }[] }
const bytesOf = (value: number, many: number): number[] => Array.from({ length: many }, (_, i) => value >>> 8 * (many - 1 - i) & 255), letters = (word: string): number[] => Array.from(word, letter => letter.charCodeAt(0));
/** The tags as ID3 has them in its version 2.3, which Windows reads as well, with chapters as its addendum of 2005 describes them. */
function tagged({ title, of, about, length, chapters }: Tags): Uint8Array<ArrayBuffer> {
  const wide = (words: string): number[] => [255, 254, ...Array.from(words, one => one).flatMap(one => Array.from({ length: one.length }, (_, i) => one.charCodeAt(i)).flatMap(code => [code & 255, code >> 8]))], frame = (id: string, body: number[]): number[] => [...letters(id), ...bytesOf(body.length, 4), 0, 0, ...body], said = (id: string, words: string): number[] => frame(id, [1, ...wide(words)]), thousandth = (seconds: number): number[] => bytesOf(Math.round(1000 * seconds), 4);
  const body = [...said("TIT2", title), ...said("TALB", of), ...said("TPE1", of), ...said("TLEN", String(Math.round(1000 * length))), ...said("TSSE", "Live Documentation"), ...frame("COMM", [1, ...letters("eng"), 255, 254, 0, 0, ...wide(about)]), ...chapters.length ? frame("CTOC", [...letters("all"), 0, 3, chapters.length, ...chapters.flatMap((_, i) => [...letters(`c${i}`), 0]), ...said("TIT2", title)]) : [], ...chapters.flatMap(({ at, name }, i) => frame("CHAP", [...letters(`c${i}`), 0, ...thousandth(at), ...thousandth(chapters[i + 1]?.at ?? length), ...Array<number>(8).fill(255), ...said("TIT2", name)]))];
  return Uint8Array.from([...letters("ID3"), 3, 0, 0, ...[21, 14, 7, 0].map(bits => body.length >> bits & 127), ...body]);
}
/** Where in a frame the loudness of each of its four halves stands, in bits. */
const LOUDNESS = [0, 1, 2, 3].map(part => 32 + 20 + 59 * part + 21);
/** How much louder one step of that is. */
export const LOUDER = 2 ** 0.25;
/** Puts a whole file together: its tags, a first frame that says how long it is and where each hundredth of it begins, and the sound, all of it louder by so many steps. That is done by a number in each frame, and nothing is lost by it. */
export function filed(frames: readonly Uint8Array<ArrayBuffer>[], tags: Tags, steps: number): Uint8Array<ArrayBuffer>[] {
  for (const frame of frames) for (const at of LOUDNESS) { const byte = at >> 3, by = 8 - (at & 7), both = frame[byte] << 8 | frame[byte + 1], own = both >> by & 255; const now = (both & ~(255 << by)) | Math.max(0, Math.min(255, own + steps)) << by; frame[byte] = now >> 8; frame[byte + 1] = now & 255; }
  const first = new Uint8Array(SIZES[7]), all = frames.reduce((sum, frame) => sum + frame.length, first.length), places: number[] = []; let gone = first.length, at = 0; for (let i = 0; i < 100; i++) { while (at < Math.floor(i * frames.length / 100)) gone += frames[at++].length; places.push(Math.min(255, Math.floor(256 * gone / all))); }
  first.set([255, 251, 8 << 4, 64]); first.set([...letters("Xing"), ...bytesOf(7, 4), ...bytesOf(frames.length, 4), ...bytesOf(all, 4), ...places], HEAD); return [tagged(tags), first, ...frames];
}
