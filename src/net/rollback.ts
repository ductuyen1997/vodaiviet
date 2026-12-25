/**
 * Hai máy cùng chạy một trận, chỉ gửi nhau phím bấm. Chưa nhận được phím của đối thủ thì đoán là họ vẫn giữ phím cũ;
 * đoán sai thì quay về khung sai đầu tiên rồi tính lại tới hiện tại. Không biết gì về đường truyền: gói tin mất, trễ, tới lộn xộn đều được.
 */
import { fingerprint, type GameEvent, type Input, type Sim, type Snapshot } from '../sim/sim';

const KEYS = ['u', 'd', 'l', 'r', 'p', 'k', 'g'] as const;
export const pack = (i: Input) => KEYS.reduce((n, k, b) => n | (i[k] ? 1 << b : 0), 0);
export const unpack = (n: number) => Object.fromEntries(KEYS.map((k, b) => [k, !!(n & (1 << b))])) as unknown as Input;

/** DELAY: phím của mình có hiệu lực sau mấy khung (che bớt độ trễ); AHEAD: chạy trước phím thật của đối thủ tối đa mấy khung; CHECK: bao lâu so dấu vân tay một lần */
export const NET = { DELAY: 2, AHEAD: 9, CHECK: 60, KEEP: 16 };
const FINAL = new Set<GameEvent['type']>(['over', 'match', 'round', 'fight']);

export class Rollback {
  /** khung sắp tính */
  frame = 0;
  private mine: number[] = Array(NET.DELAY).fill(0);
  private theirs: number[] = Array(NET.DELAY).fill(0);
  /** phím của đối thủ đã dùng để tính từng khung */
  private used: number[] = [];
  private saves = new Map<number, Snapshot>();
  private wrong = Infinity;
  /** đối thủ đã có bao nhiêu phím của mình */
  private acked = NET.DELAY;
  private lead = 0; private theirLead = 0; private rest = 0;
  private marks = new Map<number, number>(); private due = NET.CHECK; private lastMark: [number, number] | null = null;
  private fired = new Map<number, string[]>(); private held: { frame: number; e: GameEvent }[] = []; private redone = -99;
  /** hai máy ra hai trận khác nhau */
  desync = false;
  /** số khung đã phải tính lại, tiện theo dõi */
  replayed = 0;

  constructor(readonly sim: Sim, readonly side: 0 | 1, readonly epoch: number) {}

  /** thời gian đi về giữa hai máy, tính bằng mili giây */
  get ping() { return Math.max(0, Math.round(((this.lead + this.theirLead) * 1000) / 60)); }

  /** một nhịp 1/60 giây với phím đang bấm. Trả về false nếu phải đứng chờ đối thủ; khi đó phím chưa được dùng. Sự kiện cần phát nằm ở sim.events */
  tick(key: number): boolean {
    const out: GameEvent[] = [];
    if (this.wrong < this.frame) this.rewind(out);
    let ran = false;
    // máy nào chạy nhanh hơn thì thỉnh thoảng nghỉ một nhịp để chờ máy kia
    if (this.rest > 0) this.rest--;
    const early = this.rest === 0 && (this.lead - this.theirLead) / 2 > 1.2;
    if (early) this.rest = 12;
    else if (this.frame - this.theirs.length < NET.AHEAD) { this.mine.push(key & 127); this.advance(out); ran = true; }
    // hết hiệp, thắng trận… chỉ báo khi đã chắc, không báo theo phán đoán
    while (this.held.length && this.held[0].frame < this.theirs.length) out.push(this.held.shift()!.e);
    this.mark();
    this.sim.events = out;
    return ran;
  }

  private advance(out: GameEvent[]) {
    const g = this.frame, a = this.mine[g], b = this.theirs[g] ?? this.theirs[this.theirs.length - 1];
    this.saves.set(g, this.sim.save()); this.saves.delete(g - NET.KEEP); this.fired.delete(g - NET.KEEP * 2);
    this.used[g] = b;
    this.sim.step(...(this.side ? [unpack(b), unpack(a)] : [unpack(a), unpack(b)]) as [Input, Input]);
    this.frame++;
    this.collect(g, out);
  }
  private rewind(out: GameEvent[]) {
    const from = this.wrong, to = this.frame; this.wrong = Infinity;
    this.sim.load(this.saves.get(from)!); this.held = this.held.filter(h => h.frame < from);
    this.frame = from; this.redone = to;
    while (this.frame < to) { this.advance(out); this.replayed++; }
  }
  /** tính lại một khung thì không phát lại tiếng và tia lửa đã phát, kể cả khi sự kiện xê dịch vài khung */
  private collect(g: number, out: GameEvent[]) {
    const seen: Record<string, number> = {}, was = this.fired.get(g) ?? [];
    for (const e of this.sim.events) {
      if (FINAL.has(e.type)) { this.held.push({ frame: g, e }); continue; }
      const base = `${e.type}:${'what' in e ? e.what : ''}:${'who' in e ? e.who : ''}`, key = `${base}:${(seen[base] = (seen[base] ?? 0) + 1)}`;
      let old = was.includes(key);
      if (!old && g < this.redone + 4) for (let d = -4; d <= 4 && !old; d++) old = !!this.fired.get(g + d)?.includes(key);
      if (!old) { was.push(key); out.push(e); }
    }
    if (was.length) this.fired.set(g, was);
  }
  private mark() {
    if (this.theirs.length < this.due || this.frame < this.due || this.wrong < this.due) return;
    const h = fingerprint(this.frame === this.due ? this.sim.save() : this.saves.get(this.due)!);
    this.marks.set(this.due, h); this.marks.delete(this.due - NET.CHECK * 8); this.lastMark = [this.due, h]; this.due += NET.CHECK;
  }

  /** gói gửi cho đối thủ: mọi phím mà họ chưa báo đã nhận */
  packet(): string { return JSON.stringify({ e: this.epoch, f: this.frame, a: this.theirs.length, s: this.acked, k: this.mine.slice(this.acked, this.acked + 90), l: this.lead, h: this.lastMark }); }

  receive(text: string) {
    let m: { e: number; f: number; a: number; s: number; k: number[]; l: number; h: [number, number] | null };
    try { m = JSON.parse(text); } catch { return; }
    if (!m || m.e !== this.epoch || ![m.f, m.a, m.s, m.l].every(Number.isInteger) || !Array.isArray(m.k) || m.k.length > 90 || !m.k.every(k => Number.isInteger(k) && k >= 0 && k < 128)) return;
    if (m.a > this.acked && m.a <= this.mine.length) this.acked = m.a;
    if (m.s <= this.theirs.length) for (let i = this.theirs.length - m.s; i < m.k.length; i++) {
      const g = this.theirs.length; this.theirs.push(m.k[i]);
      if (g < this.frame && this.used[g] !== m.k[i]) this.wrong = Math.min(this.wrong, g);
    }
    this.theirLead = Math.max(-60, Math.min(60, m.l)); this.lead = this.frame - m.f;
    if (Array.isArray(m.h) && this.marks.has(m.h[0]) && this.marks.get(m.h[0]) !== m.h[1]) this.desync = true;
  }
}
