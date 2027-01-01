// The compressor every browser has, in plain arithmetic: for comparing only, the recording does without.
const decibels = (v: number): number => 20 * Math.log10(v), times = (db: number): number => 10 ** (db / 20);
/** How the release of the browsers' compressor hangs on how far it has to go: a curve through these four shares of the time that is asked for. */
const ZONES = [0.09, 0.16, 0.42, 0.98] as const;
/**
 * The hand that holds loud places back and lifts the rest, as every browser has it: they all go back to one piece of code, and the standard describes it.
 * It looks six thousandths of a second ahead, so what comes out is that much late.
 */
export class Limit {
  private readonly bends: number; private readonly knee: number; private readonly kneeTo: number; private readonly lift: number; private readonly polynomial: readonly number[]; private readonly ahead: [Float32Array, Float32Array]; private at = 0; private detector = 1; private gain = 1; private most = -1; private readonly begins: number; private phase = 0; private pace = 1; private wanted = 1;
  /** So many samples later than it went in does a sound come out. */
  readonly late: number;
  constructor(private readonly rate: number, private readonly how: { threshold: number; knee: number; ratio: number; attack: number; release: number }) {
    const { threshold, knee, ratio, release } = how; this.begins = times(threshold); this.knee = times(threshold + knee); const slopeAt = (x: number, k: number): number => { const y = this.curve(x, k), y2 = this.curve(x * 1.001, k); return (decibels(y2) - decibels(y)) / decibels(1.001); }; let low = 0.1, high = 10000, k = 5; for (let i = 0; i < 15; i++) { if (slopeAt(this.knee, k) < 1 / ratio) high = k; else low = k; k = Math.sqrt(low * high); } this.bends = k; this.kneeTo = decibels(this.curve(this.knee, k)); this.lift = (1 / this.shaped(1)) ** 0.6; this.late = Math.floor(0.006 * rate); this.ahead = [new Float32Array(this.late), new Float32Array(this.late)];
    const [y1, y2, y3, y4] = ZONES.map(share => share * release * rate); this.polynomial = [y1, -1.5788320352845888 * y1 + 2.3305837032074286 * y2 - 0.9141194204840429 * y3 + 0.1623677525612032 * y4, 0.5334142869106424 * y1 - 1.272736789213631 * y2 + 0.9258856042207512 * y3 - 0.18656310191776226 * y4, 0.08783463138207234 * y1 - 0.1694162967925622 * y2 + 0.08588057951595272 * y3 - 0.00429891410546283 * y4, -0.042416883008123074 * y1 + 0.1115693827987602 * y2 - 0.09764676325265872 * y3 + 0.028494263462021576 * y4];
  }
  private curve(x: number, k: number): number { return x < this.begins ? x : this.begins + (1 - Math.exp(-k * (x - this.begins))) / k; }
  private shaped(x: number): number { return x < this.knee ? this.curve(x, this.bends) : times(this.kneeTo + (decibels(x) - decibels(this.knee)) / this.how.ratio); }
  run(l: Float32Array, r: Float32Array): void {
    const { rate, ahead: [al, ar], late, lift, polynomial: [a, b, c, d, e] } = this; for (let i = 0; i < l.length; i++) {
      if (this.phase === 0) {
        this.wanted = Math.asin(this.detector) / (Math.PI / 2); let off = decibels(this.gain / this.wanted);
        if (this.wanted > this.gain) { this.most = -1; const x = 0.25 * (Math.max(-12, Math.min(0, off)) + 12); this.pace = times(5 / (a + x * (b + x * (c + x * (d + x * e))))); } else { if (Number.isNaN(off)) off = 1; if (this.most === -1 || this.most < off) this.most = off; this.pace = 1 - (0.25 / Math.max(0.5, this.most)) ** (1 / (Math.max(0.001, this.how.attack) * rate)); }
      }
      this.phase = (this.phase + 1) % 32; const x = Math.max(Math.abs(l[i]), Math.abs(r[i])), held = x <= 0.0001 ? 1 : this.shaped(x) / x, back = held > this.detector ? times(Math.max(2, -decibels(held)) / (0.0025 * rate)) - 1 : 1; this.detector = Math.min(1, this.detector + (held - this.detector) * back);
      if (this.pace < 1) this.gain += (this.wanted - this.gain) * this.pace; else this.gain = Math.min(1, this.gain * this.pace);
      const much = lift * Math.sin(Math.PI / 2 * this.gain), { at } = this, outL = al[at] * much, outR = ar[at] * much; al[at] = l[i]; ar[at] = r[i]; l[i] = outL; r[i] = outR; this.at = (at + 1) % late;
    }
  }
}
