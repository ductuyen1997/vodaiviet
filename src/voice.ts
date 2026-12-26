/** Giọng nói của từng nhân vật: tệp thu sẵn trong src/voice, lời trong lines.json (thu lại bằng tools/voice.py). */
import LINES from './lines.json';
import { CHARS, type CharId } from './sim/chars';
import type { Sim } from './sim/sim';

const FILES = import.meta.glob<string>('./voice/*.m4a', { eager: true, query: '?url', import: 'default' });
export type Speaker = keyof typeof LINES;
export interface Cue { who: Speaker; key: string; /** bên nào nói; null là trọng tài */ side: 0 | 1 | null; delay?: number; /** tiếng la, nhường lời thoại */ grunt?: boolean }
/** ai đi cùng nhân vật nào lên sàn */
const FRIENDS: Partial<Record<CharId, Speaker>> = { bay: 'dode', ong: 'sude', kha: 'de', dev: 'robo', hoi: 'quan' };

/** royal: đánh ở Cung điện, người xử là vua nên lời thưa đổi thành bẩm vua.
 * từ sự kiện trong trận ra câu nói; dice() cho 0..1 để tiếng la không lặp đều đều */
export function cues(sim: Sim, dice: () => number = Math.random, royal = false): Cue[] {
  const out: Cue[] = [], id = (s: 0 | 1) => sim.f[s].char, over = sim.events.some(e => e.type === 'over');
  const line = (side: 0 | 1, key: string, delay = 0) => { if (key in LINES[id(side)]) out.push({ who: id(side), key, side, delay }); };
  const friend = (side: 0 | 1, key: string) => { const who = FRIENDS[id(side)]!; out.push({ who: royal && who === 'quan' ? 'vua' : who, key, side }); };
  const grunt = (side: 0 | 1, kind: 'atk' | 'hurt', odds: number) => { if (dice() < odds) out.push({ who: id(side), key: kind + (dice() < 0.5 ? 1 : 2), side, grunt: true }); };
  const mc = (key: string, delay = 0) => { if (key in LINES.mc) out.push({ who: 'mc', key, side: null, delay }); };
  for (const e of sim.events) {
    if (e.type === 'round') mc(sim.f.every(f => f.wins === 1) ? 'last' : `r${e.n}`, e.n === 1 ? 0.9 : 0.25);
    else if (e.type === 'fight') mc('fight');
    else if (e.type === 'over') { mc(e.reason, 0.7); if (e.winner !== null && e.reason !== 'time') line((1 - e.winner) as 0 | 1, 'ko'); }
    else if (e.type === 'match') line(e.winner, 'win', 0.4);
    else if (e.type === 'escape') line(sim.last!.attacker === 0 ? 1 : 0, 'escape');
    else if (e.type === 'super') {
      const f = sim.f[e.who], set = CHARS[f.char].set;
      if (f.move === 'mob') friend(e.who, 'beat');
      else if (f.move !== 'hurl') line(e.who, f.move === set.S ? 'S' : 'X'); // phóng dao thì đã hô lúc ném
    }
    else if (e.type === 'court') { if (e.what === 'enter') friend(e.who, 'yes'); else if (e.what === 'verdict') friend(e.who, 'verdict'); else line(e.who, royal && (e.what === 'call' || e.what === 'plead') ? `${e.what}V` : e.what); }
    else if (e.type === 'squad' || e.type === 'crew' || e.type === 'mob' || e.type === 'bot' || e.type === 'swoop') {
      if (e.what === 'call' || (e.type === 'mob' || e.type === 'swoop') && e.what === 'miss') line(e.who, e.what); else if (e.what === 'enter') friend(e.who, 'yes');
      else if (e.type === 'mob' && e.what === 'rush') line(e.who, 'X');
    }
    else if (e.type === 'spear') { if (e.what === 'throw') line(e.who, 'H'); else if (e.what === 'pick') line(e.who, 'pick2'); else if (e.what === 'stick') line(e.who, 'miss'); }
    else if (e.type === 'zap') { if (e.what === 'jolt') line(e.who, 'jolt'); }
    else if (e.type === 'bike') { if (e.what === 'whistle') line(e.who, 'call', 0.65); else if (e.what === 'go') line(e.who, 'go'); }
    else if (e.type === 'swing') { const s = sim.f.findIndex(f => f.state === 'attack'); if (s >= 0) grunt(s as 0 | 1, 'atk', e.heavy ? 0.45 : 0.12); }
    else if (e.type === 'hoist') { if (e.what === 'grab' && sim.f[e.who].move === 'legbar') line(e.who, 'atk2'); else if (e.what === 'grab' && sim.f[e.who].move === 'baH') line(e.who, 'hook'); }
    else if (e.type === 'whirl') { if (e.what === 'wrap') line(e.who, 'whirl'); }
    else if (e.type === 'steed') { if (e.what === 'neigh') line(e.who, 'rear'); }
    else if (e.type === 'ddos') { if (e.what === 'type') line(e.who, 'ddos'); }
    else if (e.type === 'coffee') { if (e.what !== 'stain') line(e.who, e.what === 'offer' ? 'coffee' : 'toss'); }
    else if (e.type === 'orb') { if (e.what === 'charge') line(e.who, 'orb'); }
    else if (e.type === 'hatch') { if (e.what === 'pull') line(e.who, 'cable'); }
    else if (e.type === 'buff') { if (e.what !== 'rip' && e.what !== 'bash') line(e.who, e.what); }
    else if (e.type === 'lock') { if (e.what === 'snap') grunt((1 - e.who) as 0 | 1, 'hurt', 1); }
    else if (e.type === 'cane') { if (e.what === 'whack') grunt((1 - e.who) as 0 | 1, 'hurt', e.last ? 1 : 0.6); }
    else if (e.type === 'hit' && sim.last) {
      const a = sim.last.attacker;
      if (sim.last.result === 'counter') line(a, 'counter');
      if (!over) grunt((1 - a) as 0 | 1, 'hurt', e.power / 34);
    }
  }
  return out;
}

/** 0 tiếng la, 1 lời thoại, 2 câu phải nói ngay (cắt lời câu đang nói) */
const rank = (c: Cue) => (c.grunt ? 0 : c.key === 'fight' || c.key === 'ko' && c.who !== 'mc' ? 2 : 1);
/** chịu chờ tối đa bao lâu (giây) rồi mới bỏ: câu của trọng tài và câu thắng trận thì chờ lâu, lời thoại để trễ là hết hợp; "Hiệp một" mà trễ thì bị "Đấu!" cắt cụt nên thà bỏ */
const patience = (c: Cue) => (c.who === 'mc' ? (c.key === 'r1' ? 0.25 : 4) : c.key === 'win' ? 4 : 0.7);

/** Giữ phiên nói: cả sân mỗi lúc chỉ một người được nói. Không đụng tới âm thanh nên kiểm thử được. */
export class Floor<T extends { cue: Cue }> {
  private until = 0; private rank = -1;
  private line: { job: T; from: number; to: number }[] = [];
  /** xin nói; trả về true nếu phải ngắt câu đang nói để nhường */
  ask(job: T, now: number): boolean {
    const r = rank(job.cue), from = now + (job.cue.delay ?? 0), free = now >= this.until && !this.line.length;
    if (r === 0) { if (free) this.line.push({ job, from, to: from + 0.05 }); return false; }
    // câu mới thay câu cùng người còn đang chờ
    this.line = this.line.filter(w => rank(w.job.cue) > 0 && w.job.cue.who !== job.cue.who && (r < 2 || w.job.cue.who === 'mc' && w.job.cue.key !== 'r1'));
    this.line.push({ job, from, to: from + patience(job.cue) });
    const cut = now < this.until && r > this.rank;
    if (cut) { this.until = now; this.line.sort((a, b) => rank(b.job.cue) - rank(a.job.cue)); }
    return cut;
  }
  /** tới lượt ai; gọi mỗi khung hình */
  next(now: number): T | null {
    if (now < this.until) return null;
    this.line = this.line.filter(w => w.to >= now);
    const i = this.line.findIndex(w => w.from <= now);
    return i < 0 ? null : this.line.splice(i, 1)[0].job;
  }
  /** đã bắt đầu nói, dài len giây; chừa một nhịp thở trước câu sau */
  took(job: T, now: number, len: number) { this.until = now + len + 0.06; this.rank = rank(job.cue); }
  clear() { this.until = 0; this.rank = -1; this.line = []; }
}

export class Voices {
  private bufs = new Map<string, Promise<AudioBuffer | null>>();
  private floor = new Floor<{ cue: Cue; buf: AudioBuffer; rate: number }>();
  private now: { gain: GainNode; src: AudioBufferSourceNode } | null = null;
  private bus: GainNode;
  /** tới lúc nào thì hết lời thoại, để nhạc nhỏ lại */
  talk = 0;
  /** các câu đã phát kèm lúc bắt đầu và lúc hết, tiện kiểm tra */
  spoken: { name: string; from: number; to: number }[] = [];
  constructor(private ctx: AudioContext, out: AudioNode) { this.bus = ctx.createGain(); this.bus.gain.value = 1.7; this.bus.connect(out); }

  private load(who: string, key: string) {
    const name = `${who}-${key}`; let b = this.bufs.get(name);
    if (!b) this.bufs.set(name, (b = fetch(FILES[`./voice/${name}.m4a`]).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(a => this.ctx.decodeAudioData(a)).catch(() => { this.bufs.delete(name); return null; }))) // mạng chập chờn thì lần sau tải lại;
    return b;
  }
  /** tải trước giọng của trọng tài, hai võ sĩ và người đi cùng */
  prepare(ids: CharId[]) { for (const w of new Set<Speaker>(['mc', ...ids, ...ids.flatMap(i => FRIENDS[i] ?? []), ...(ids.includes('hoi') ? ['vua' as const] : [])])) for (const k in LINES[w]) void this.load(w, k); }

  /** twin: hai bên cùng một nhân vật thì người thứ hai trầm hơn chút */
  async say(cue: Cue, twin = false) {
    const asked = this.ctx.currentTime, buf = await this.load(cue.who, cue.key), now = this.ctx.currentTime;
    if (!buf || this.ctx.state !== 'running' || now - asked > 0.5) return; // tải chậm quá thì thôi, nói trễ còn dở hơn
    if (this.floor.ask({ cue, buf, rate: (twin ? 0.92 : 1) * (cue.grunt ? 0.97 + Math.random() * 0.06 : 1) }, now)) this.stop();
    this.update();
  }
  /** gọi mỗi khung hình: hết câu này thì tới câu đang chờ */
  update() {
    const t = this.ctx.currentTime, job = this.floor.next(t);
    if (!job) return;
    const { cue, buf, rate } = job, src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), pan = this.ctx.createStereoPanner(), len = buf.duration / rate;
    src.buffer = buf; src.playbackRate.value = rate;
    gain.gain.value = cue.grunt ? 0.75 : cue.key === 'cable' ? 1.45 : 1; // câu dí điện phải át được tiếng giật
    pan.pan.value = cue.side === null ? 0 : cue.side ? 0.35 : -0.35;
    src.connect(gain).connect(pan).connect(this.bus); src.start();
    this.now = { gain, src }; this.floor.took(job, t, len); if (!cue.grunt) this.talk = t + len;
    this.spoken.push({ name: `${cue.who}-${cue.key}`, from: t, to: t + len }); if (this.spoken.length > 60) this.spoken.shift();
  }
  private stop() {
    if (!this.now) return;
    const t = this.ctx.currentTime, last = this.spoken.at(-1); this.now.gain.gain.setTargetAtTime(0, t, 0.012); this.now.src.stop(t + 0.05); this.now = null; if (last) last.to = Math.min(last.to, t);
  }
  hush() { this.stop(); this.floor.clear(); this.talk = 0; }
}
