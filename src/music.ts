/** Dàn trống và tiếng hô tổng hợp bằng WebAudio, chơi bản nhạc trong score.ts. */
import { TRACKS, type Note, type TrackId } from './score';

const AHEAD = 0.3, LEVEL = 0.5;

export class Music {
  private bus: GainNode; private room: ConvolverNode;
  private track: TrackId | null = null;
  private part: GainNode | null = null;
  private step = 0; private next = 0; private level = -1;

  constructor(private ctx: BaseAudioContext, out: AudioNode, private noise: AudioBuffer) {
    this.bus = ctx.createGain(); this.bus.gain.value = 0; this.bus.connect(out);
    // tiếng vang sân đình
    const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4; }
    this.room = ctx.createConvolver(); this.room.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.2; this.room.connect(wet).connect(this.bus);
  }

  /** gọi mỗi khung hình; volume 0..1 */
  update(track: TrackId, tense: boolean, volume: number) {
    const now = this.ctx.currentTime;
    if (volume !== this.level) { this.level = volume; this.bus.gain.setTargetAtTime(volume * LEVEL, now, 0.12); }
    if (track !== this.track) this.change(track, now);
    // máy khựng lâu thì chơi tiếp từ chỗ dừng, không dồn nốt
    if (this.next < now) this.next = now + 0.04;
    this.fill(now + AHEAD, tense);
  }
  private change(track: TrackId, now: number) {
    const old = this.part;
    if (old) { old.gain.setTargetAtTime(0, now, 0.12); setTimeout(() => old.disconnect(), 1500); }
    this.part = this.ctx.createGain(); this.part.connect(this.bus); this.part.connect(this.room);
    this.track = track; this.step = 0; this.next = now + (old ? 0.35 : 0.06);
  }
  private fill(until: number, tense: boolean) {
    const { bpm, steps } = TRACKS[this.track!], dur = 15 / bpm;
    for (; this.next < until; this.next += dur, this.step = (this.step + 1) % steps.length)
      for (const n of steps[this.step]) if (!n.tense || tense) this.note(n, this.next);
  }

  private env(t: number, vol: number, attack: number, hold: number, release: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, hold)); g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(attack, hold) + release);
    g.connect(this.part!);
    return g;
  }
  private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    o.connect(to); o.start(t); o.stop(end);
    return o;
  }
  private filter(type: BiquadFilterType, f: number, q: number, to: AudioNode) {
    const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to);
    return b;
  }
  private hiss(t: number, len: number, to: AudioNode) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(to);
    s.start(t, Math.random() * 0.9); s.stop(t + len);
  }
  private note(n: Note, t: number) {
    // mỗi tiếng gõ lệch nhau chút ít cho giống người đánh
    const v = n.vel * (0.9 + Math.random() * 0.2), k = 0.98 + Math.random() * 0.04;
    switch (n.inst) {
      case 'dai': { // trống đại: rền, đuôi dài
        const o = this.osc('sine', 98 * k, t, t + 1.3, this.env(t, v * 0.85, 0.004, 0.06, 1.1));
        o.frequency.exponentialRampToValueAtTime(46 * k, t + 0.2);
        const m = this.osc('triangle', 170, t, t + 0.3, this.env(t, v * 0.3, 0.003, 0.01, 0.25));
        m.frequency.exponentialRampToValueAtTime(80, t + 0.12);
        this.hiss(t, 0.14, this.filter('lowpass', 1100, 0.6, this.env(t, v * 0.5, 0.002, 0, 0.13)));
        break;
      }
      case 'cai': { // trống cái
        const o = this.osc('sine', 128 * k, t, t + 0.55, this.env(t, v * 0.75, 0.003, 0.03, 0.48));
        o.frequency.exponentialRampToValueAtTime(58 * k, t + 0.16);
        this.hiss(t, 0.09, this.filter('lowpass', 850, 0.7, this.env(t, v * 0.4, 0.002, 0, 0.08)));
        break;
      }
      case 'con': { // trống con
        const o = this.osc('triangle', 330 * k, t, t + 0.16, this.env(t, v * 0.75, 0.002, 0.01, 0.13));
        o.frequency.exponentialRampToValueAtTime(205 * k, t + 0.07);
        this.hiss(t, 0.05, this.filter('bandpass', 1700, 0.8, this.env(t, v * 0.6, 0.001, 0, 0.045)));
        break;
      }
      case 'cac': // gõ tang trống
        this.osc('triangle', 1150, t, t + 0.06, this.env(t, v * 0.55, 0.001, 0, 0.05));
        this.hiss(t, 0.03, this.filter('bandpass', 2600, 2, this.env(t, v * 0.8, 0.001, 0, 0.025)));
        break;
      case 'hay': case 'ho': { // đám đông: "Hây!" gắt, "Hô!" trầm và dài hơn
        const low = n.inst === 'ho', end = t + (low ? 0.55 : 0.4);
        const g = this.env(t, v * 1.7, 0.03, low ? 0.22 : 0.12, low ? 0.28 : 0.22);
        const mouth = (low ? [[430, 5, 1.1], [820, 6, 0.8], [2400, 8, 0.15]] : [[620, 5, 1], [1650, 7, 0.6], [2500, 8, 0.35]]).map(([fr, q, a]) => {
          const m = this.ctx.createGain(); m.gain.value = a; m.connect(g); return this.filter('bandpass', fr, q, m);
        });
        const lungs = this.ctx.createGain(); lungs.gain.value = 0.4; for (const m of mouth) lungs.connect(m);
        for (const p of [92, 104, 118, 131, 149, 163, 196]) {
          const late = t + Math.random() * 0.025, o = this.osc('sawtooth', p * (low ? 0.85 : 1.12), late, end, lungs);
          o.frequency.exponentialRampToValueAtTime(p * (low ? 0.7 : 0.86), end - 0.06);
        }
        for (const m of mouth) this.hiss(t, 0.3, m);
        break;
      }
    }
  }
}
