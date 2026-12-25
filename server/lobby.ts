/**
 * Sảnh ghép cặp: xếp hàng ngẫu nhiên, phòng riêng bằng mã, chuyển lời giữa hai người đã ghép.
 * Mọi điều cần nhớ nằm trong thẻ của từng kết nối, nên máy chủ ngủ rồi thức dậy vẫn tiếp tục được. Dùng chung cho Cloudflare (worker.ts) và lúc chạy thử (dev.ts).
 */
export interface Card { id: string; at: 'idle' | 'queue' | 'room' | 'play'; v?: string; char?: string; code?: string; key?: string; mate?: string }
export interface Peer { send(text: string): void; close(): void; card(): Card; keep(c: Card): void }
export interface Hall { all(): Peer[]; find(id: string): Peer | undefined }

const CHARS = /^[a-z]{2,8}$/, VERSION = /^[\w-]{1,24}$/, CODE = /^[A-Z2-9]{5}$/, KEY = /^[\w-]{8,40}$/, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** mỗi giây được bao nhiêu lời; burst: để dành được bao nhiêu, vì mạng nghẽn vài giây rồi thông thì lời dồn tới một lượt; dài bao nhiêu ký tự */
export const LIMIT = { rate: 60, burst: 900, size: 12000, relay: 1500 };

export class Lobby {
  private rate = new WeakMap<object, { at: number; n: number }>();
  constructor(private hall: Hall, private random: () => number = Math.random, private now: () => number = Date.now) {}

  /** key là vật đại diện kết nối, dùng để đếm nhịp */
  message(p: Peer, text: string, key: object = p) {
    const t = this.now(), r = this.rate.get(key) ?? { at: t, n: LIMIT.burst };
    r.n = Math.min(LIMIT.burst, r.n + ((t - r.at) / 1000) * LIMIT.rate) - 1; r.at = t; this.rate.set(key, r);
    if (r.n < 0) { this.leave(p); return p.close(); }
    if (text.length > LIMIT.size) return p.close();
    let m: Record<string, unknown>; try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const c = p.card();
    if (m.t === 'r' || m.t === 'sig') {
      // lời của trận đấu: chỉ chuyển cho đúng người đã ghép
      if (c.at !== 'play' || m.t === 'r' && (typeof m.d !== 'string' || m.d.length > LIMIT.relay)) return;
      const mate = this.mate(c); if (mate) this.tell(mate, { t: m.t, d: m.d });
      return;
    }
    if (m.t === 'cancel' || m.t === 'leave') return this.leave(p);
    if (m.t !== 'queue' && m.t !== 'host' && m.t !== 'join') return;
    if (typeof m.v !== 'string' || !VERSION.test(m.v) || typeof m.char !== 'string' || !CHARS.test(m.char)) return;
    if (c.at !== 'idle') this.leave(p);
    const me: Card = { id: c.id, at: 'idle', v: m.v, char: m.char };
    if (m.t === 'queue') {
      const free = this.hall.all().filter(o => { const k = o.card(); return k.at === 'queue' && k.v === me.v && k.id !== me.id; });
      while (free.length) if (this.pair(free.splice(Math.floor(this.random() * free.length), 1)[0], p, me)) return;
      p.keep({ ...me, at: 'queue' }); this.tell(p, { t: 'waiting', online: this.hall.all().length });
    } else if (m.t === 'host') {
      // chủ phòng vừa rớt mạng (điện thoại chuyển sang ứng dụng khác) quay lại thì lấy lại đúng mã cũ, có khóa riêng để người khác không giành được
      const key = typeof m.key === 'string' && KEY.test(m.key) ? m.key : undefined, was = key && typeof m.code === 'string' && CODE.test(m.code) ? m.code : '';
      const old = was ? this.hall.all().find(o => { const k = o.card(); return k.at === 'room' && k.code === was && k.key === key && k.id !== me.id; }) : undefined;
      if (old) { this.leave(old); old.close(); }
      const taken = new Set(this.hall.all().map(o => o.card().code)); let code = was;
      if (!code || taken.has(code)) do code = Array.from({ length: 5 }, () => ABC[Math.floor(this.random() * ABC.length)]).join(''); while (taken.has(code));
      p.keep({ ...me, at: 'room', code, key }); this.tell(p, { t: 'waiting', code });
    } else {
      const code = String(m.code ?? '').toUpperCase(), host = CODE.test(code) ? this.hall.all().find(o => { const k = o.card(); return k.at === 'room' && k.code === code && k.id !== me.id; }) : undefined;
      p.keep(me);
      if (!host) this.tell(p, { t: 'error', why: 'code' });
      else if (host.card().v !== me.v) this.tell(p, { t: 'error', why: 'version' });
      else if (!this.pair(host, p, me)) this.tell(p, { t: 'error', why: 'code' });
    }
  }
  /** kết nối đứt */
  closed(p: Peer) { this.leave(p); }

  private pair(a: Peer, b: Peer, bc: Card) {
    const ac = a.card(), chars = [ac.char, bc.char];
    if (!this.tell(a, { t: 'match', side: 0, chars })) { a.keep({ id: ac.id, at: 'idle' }); return false; }
    a.keep({ ...ac, at: 'play', code: undefined, key: undefined, mate: bc.id }); b.keep({ ...bc, at: 'play', mate: ac.id });
    this.tell(b, { t: 'match', side: 1, chars });
    return true;
  }
  private mate(c: Card) { const o = c.mate ? this.hall.find(c.mate) : undefined; return o && o.card().mate === c.id ? o : undefined; }
  private leave(p: Peer) {
    const c = p.card(), mate = this.mate(c);
    p.keep({ id: c.id, at: 'idle' });
    if (mate) { mate.keep({ id: mate.card().id, at: 'idle' }); this.tell(mate, { t: 'gone' }); }
  }
  private tell(p: Peer, m: object) { try { p.send(JSON.stringify(m)); return true; } catch { return false; } }
}
