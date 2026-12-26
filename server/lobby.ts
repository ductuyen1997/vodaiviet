/**
 * Sảnh ghép cặp: xếp hàng ngẫu nhiên, phòng riêng bằng mã, giải đấu, chuyển lời giữa hai người đã ghép.
 * Mọi điều cần nhớ nằm trong thẻ của từng kết nối hoặc trong kho giải đấu, nên máy chủ ngủ rồi thức dậy vẫn tiếp tục được. Dùng chung cho Cloudflare (worker.ts) và lúc chạy thử (dev.ts).
 */
import { cleanName } from '../src/name';
import { advance, claim, createCup, CUP, gameOf, nextAt, seat, seated, slotOf, stale, start, view, type Cup } from './cup';

export interface Card { id: string; at: 'idle' | 'queue' | 'room' | 'play' | 'cup'; v?: string; char?: string; name?: string; /** mã giải đang dự hoặc đang xem */ cup?: string; code?: string; key?: string; mate?: string }
export interface Peer { send(text: string): void; close(): void; card(): Card; keep(c: Card): void }
export interface Hall { all(): Peer[]; find(id: string): Peer | undefined }
/** kho giải đấu; wake: hẹn giờ gọi lại Lobby.wake() */
export interface Shelf { get(code: string): Cup | undefined; put(c: Cup): void; drop(code: string): void; all(): Cup[]; wake(at: number): void }
export function memoryShelf(wake: (at: number) => void = () => {}): Shelf {
  const m = new Map<string, string>();
  return { get: c => (m.has(c) ? JSON.parse(m.get(c)!) : undefined), put: c => { m.set(c.code, JSON.stringify(c)); }, drop: c => { m.delete(c); }, all: () => [...m.values()].map(t => JSON.parse(t)), wake };
}

const CHARS = /^[a-z]{2,8}$/, VERSION = /^[\w-]{1,24}$/, CODE = /^[A-Z2-9]{5}$/, KEY = /^[\w-]{8,40}$/, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** mỗi giây được bao nhiêu lời; burst: để dành được bao nhiêu, vì mạng nghẽn vài giây rồi thông thì lời dồn tới một lượt; dài bao nhiêu ký tự */
export const LIMIT = { rate: 60, burst: 900, size: 12000, relay: 1500 };

export class Lobby {
  private rate = new WeakMap<object, { at: number; n: number }>();
  constructor(private hall: Hall, private random: () => number = Math.random, private now: () => number = Date.now, private shelf: Shelf = memoryShelf()) {}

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
    if (typeof m.t === 'string' && m.t.startsWith('cup')) return this.cupMessage(p, m);
    if (m.t !== 'queue' && m.t !== 'host' && m.t !== 'join') return;
    if (typeof m.v !== 'string' || !VERSION.test(m.v) || typeof m.char !== 'string' || !CHARS.test(m.char)) return;
    if (c.at !== 'idle') this.leave(p);
    const me: Card = { id: c.id, at: 'idle', v: m.v, char: m.char, name: cleanName(m.name) };
    if (m.t === 'queue') {
      const free = this.hall.all().filter(o => { const k = o.card(); return k.at === 'queue' && k.v === me.v && k.id !== me.id; });
      while (free.length) if (this.pair(free.splice(Math.floor(this.random() * free.length), 1)[0], p, me)) return;
      p.keep({ ...me, at: 'queue' }); this.tell(p, { t: 'waiting', online: this.hall.all().length });
    } else if (m.t === 'host') {
      // chủ phòng vừa rớt mạng (điện thoại chuyển sang ứng dụng khác) quay lại thì lấy lại đúng mã cũ, có khóa riêng để người khác không giành được
      const key = typeof m.key === 'string' && KEY.test(m.key) ? m.key : undefined, was = key && typeof m.code === 'string' && CODE.test(m.code) ? m.code : '';
      const old = was ? this.hall.all().find(o => { const k = o.card(); return k.at === 'room' && k.code === was && k.key === key && k.id !== me.id; }) : undefined;
      if (old) { this.leave(old); old.close(); }
      const code = this.freshCode(was);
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
  closed(p: Peer) {
    const c = p.card(), cup = c.cup ? this.shelf.get(c.cup) : undefined;
    if (!cup) return this.leave(p);
    // mất mạng giữa giải thì giữ ô, chờ quay lại
    p.keep({ id: c.id, at: 'idle' }); const e = cup.slots.find(s => s?.id === c.id);
    if (e) { e.id = ''; e.gone = this.now(); this.settle(cup); }
  }

  private freshCode(want = '') {
    const taken = new Set(this.hall.all().map(o => o.card().code)); let code = want;
    if (!code || taken.has(code) || this.shelf.get(code)) do code = Array.from({ length: 5 }, () => ABC[Math.floor(this.random() * ABC.length)]).join(''); while (taken.has(code) || this.shelf.get(code));
    return code;
  }

  // ---------- giải đấu ----------
  private cupMessage(p: Peer, m: Record<string, unknown>) {
    const c = p.card(), now = this.now();
    if (m.t === 'cups') {
      const list = this.shelf.all().filter(k => k.open && k.stage === 'open' && k.v === m.v && seated(k) < k.size && k.slots.some(s => s?.id)).slice(0, 20);
      return void this.tell(p, { t: 'cups', list: list.map(k => ({ code: k.code, size: k.size, n: seated(k), by: k.slots.find(s => s?.key === k.by)?.name ?? '' })) });
    }
    if (m.t === 'cup-new' || m.t === 'cup-in') {
      if (typeof m.v !== 'string' || !VERSION.test(m.v) || typeof m.char !== 'string' || !CHARS.test(m.char) || typeof m.key !== 'string' || !KEY.test(m.key)) return;
      if (c.at !== 'idle') this.leave(p);
      let cup: Cup | undefined;
      if (m.t === 'cup-new') {
        if (m.size !== 4 && m.size !== 8) return;
        if (this.shelf.all().length >= CUP.max) return void this.tell(p, { t: 'error', why: 'full' });
        cup = createCup(this.freshCode(), m.v, m.size, m.open === true, m.key, now);
      } else {
        const code = String(m.code ?? '').toUpperCase(); cup = CODE.test(code) ? this.shelf.get(code) : undefined;
        if (!cup) return void this.tell(p, { t: 'error', why: 'code' });
        if (cup.v !== m.v) return void this.tell(p, { t: 'error', why: 'version' });
      }
      const mine = cup.slots.find(s => s?.key === m.key), id = c.id;
      if (mine) { // quay lại sau khi mất mạng; kết nối cũ có thể chưa kịp báo đứt
        const old = mine.id && mine.id !== id ? this.hall.find(mine.id) : undefined;
        mine.id = id; if (old) { old.keep({ id: old.card().id, at: 'idle' }); this.tell(old, { t: 'error', why: 'moved' }); old.close(); }
      } else if (cup.stage === 'open') seat(cup, { key: m.key, name: cleanName(m.name) || 'Khách', char: m.char, id, gone: 0, out: false });
      p.keep({ id, at: 'cup', cup: cup.code }); // không có ô thì được xem nhánh đấu
      return this.settle(cup);
    }
    const cup = c.cup ? this.shelf.get(c.cup) : undefined, slot = cup ? slotOf(cup, s => s.id === c.id) : -1;
    if (!cup || slot < 0) return;
    const me = cup.slots[slot]!, i = gameOf(cup, slot), g = cup.games[i], side = g?.p[0] === slot ? 0 : 1;
    if (m.t === 'cup-seat') {
      if (cup.stage !== 'open' || !Number.isInteger(m.slot) || cup.slots[m.slot as number] !== null) return;
      cup.slots[slot] = null; cup.slots[m.slot as number] = me;
    } else if (m.t === 'cup-char') { if (typeof m.char !== 'string' || !CHARS.test(m.char) || g?.st === 'live') return; me.char = m.char; }
    else if (m.t === 'cup-go') { if (cup.stage !== 'open' || cup.by !== me.key || seated(cup) < 2) return; start(cup); }
    else if (m.t === 'cup-ok') { if (g?.st !== 'call') return; g.ok[side] = true; }
    else if (m.t === 'cup-end') { // lần đấu lại nào thì báo đúng lần đó, tin cũ tới muộn thì bỏ
      if (g?.st !== 'live' || m.g !== i || m.n !== g.redo || m.win !== 0 && m.win !== 1 && m.win !== -1) return;
      const sc = Array.isArray(m.score) && m.score.length === 2 && m.score.every(n => Number.isInteger(n) && n >= 0 && n <= 9) ? (m.score as [number, number]) : null;
      claim(cup, i, side, m.win, sc, now, this.random);
    } else if (m.t === 'cup-still') { // bên kia báo xong mà bên này vẫn đang đấu: khoan chốt
      if (g?.st !== 'live' || g.claim[side] !== null || g.claim[1 - side] === null) return;
      g.claimAt = now; this.shelf.put(cup); return this.schedule();
    } else return;
    this.settle(cup);
  }
  /** cập nhật giải, mở trận tới lượt, cất đi rồi báo cho mọi người trong giải */
  private settle(cup: Cup) {
    const now = this.now(), begin = advance(cup, now, this.random);
    if (stale(cup, now)) {
      this.shelf.drop(cup.code);
      for (const o of this.hall.all()) if (o.card().cup === cup.code) { o.keep({ id: o.card().id, at: 'idle' }); if (cup.stage !== 'done') this.tell(o, { t: 'error', why: 'over' }); }
      return this.schedule();
    }
    this.shelf.put(cup);
    const there = this.hall.all().filter(o => o.card().cup === cup.code);
    for (const o of there) { // ai đang đấu với ai thì chuyển lời cho nhau
      const { id } = o.card(), slot = slotOf(cup, s => s.id === id), g = cup.games.find(x => x.st === 'live' && x.p.includes(slot)), mate = g && cup.slots[g.p[g.p[0] === slot ? 1 : 0]!]?.id;
      o.keep({ id, at: g ? 'play' : 'cup', cup: cup.code, mate: mate || undefined });
    }
    for (const o of there) this.tell(o, view(cup, slotOf(cup, s => s.id === o.card().id), now));
    for (const i of begin) {
      const g = cup.games[i], who = g.p.map(s => cup.slots[s!]!), msg = { t: 'match', chars: who.map(w => w.char), names: who.map(w => w.name), cup: { g: i, n: g.redo } };
      who.forEach((w, side) => { const o = this.hall.find(w.id); if (o) this.tell(o, { ...msg, side }); });
    }
    this.schedule();
  }
  private schedule() { const at = Math.min(...this.shelf.all().map(nextAt)); if (at < Infinity) this.shelf.wake(Math.max(at, this.now() + 200)); }
  /** tới giờ đã hẹn */
  wake() { const now = this.now(); for (const c of this.shelf.all()) if (nextAt(c) <= now) this.settle(c); this.schedule(); }

  private pair(a: Peer, b: Peer, bc: Card) {
    const ac = a.card(), chars = [ac.char, bc.char], names = [ac.name ?? '', bc.name ?? ''];
    if (!this.tell(a, { t: 'match', side: 0, chars, names })) { a.keep({ id: ac.id, at: 'idle' }); return false; }
    a.keep({ ...ac, at: 'play', code: undefined, key: undefined, mate: bc.id }); b.keep({ ...bc, at: 'play', mate: ac.id });
    this.tell(b, { t: 'match', side: 1, chars, names });
    return true;
  }
  private mate(c: Card) { const o = c.mate ? this.hall.find(c.mate) : undefined; return o && o.card().mate === c.id ? o : undefined; }
  private leave(p: Peer) {
    const c = p.card(), mate = c.cup ? undefined : this.mate(c), cup = c.cup ? this.shelf.get(c.cup) : undefined;
    p.keep({ id: c.id, at: 'idle' });
    if (cup) { // tự bỏ giải: chưa bắt đầu thì trả ô, đang đấu thì xử thua
      const i = slotOf(cup, s => s.id === c.id); if (i < 0) return;
      if (cup.stage === 'open') cup.slots[i] = null; else Object.assign(cup.slots[i]!, { out: true, id: '' });
      return this.settle(cup);
    }
    if (mate) { mate.keep({ id: mate.card().id, at: 'idle' }); this.tell(mate, { t: 'gone' }); }
  }
  private tell(p: Peer, m: object) { try { p.send(JSON.stringify(m)); return true; } catch { return false; } }
}
