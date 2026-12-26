/**
 * Giải đấu loại trực tiếp 4 hoặc 8 người. Ở đây chỉ có luật của giải: ai ngồi ô nào, cặp nào tới lượt, ai đi tiếp.
 * Toàn bộ là dữ liệu thuần để cất xuống bộ nhớ của máy chủ; việc nối mạng nằm ở lobby.ts.
 */
export interface Entrant { key: string; name: string; char: string; /** kết nối hiện tại, rỗng là đang mất mạng */ id: string; /** mất mạng từ lúc nào */ gone: number; /** đã bỏ giải */ out: boolean }
export type How = 'win' | 'walk' | 'bye';
export interface Game {
  /** ô của hai bên; null là chưa biết, -1 là không có ai */
  p: [number | null, number | null]; st: 'wait' | 'call' | 'live' | 'done';
  /** bên thắng, -1 là không ai đi tiếp */
  win: number | null; how: How | null; score: [number, number] | null;
  /** lúc vào trận (đang gọi) hoặc lúc trận bắt đầu (đang đấu) */
  at: number; ok: [boolean, boolean];
  /** kết quả từng bên báo: bên thắng, hoặc -1 là trận hỏng */
  claim: [number | null, number | null]; claimAt: number; redo: number;
}
export interface Cup { code: string; v: string; size: 4 | 8; open: boolean; by: string; stage: 'open' | 'run' | 'done'; /** lúc lập, hoặc lúc xong */ at: number; /** đủ người thì tự bắt đầu lúc này */ go: number; slots: (Entrant | null)[]; games: Game[] }
/** thứ người chơi được thấy: không có khóa hay mã kết nối */
export interface CupView {
  t: 'cup'; code: string; size: 4 | 8; open: boolean; stage: Cup['stage']; you: number | null; host: number; go: number | null;
  slots: ({ name: string; char: string; on: boolean; out: boolean } | null)[];
  games: { p: Game['p']; st: Game['st']; win: number | null; how: How | null; score: Game['score']; left: number; ok: Game['ok']; claim: Game['claim']; redo: number }[];
}

/** mili giây. call: chuẩn bị trước trận; absent: chờ thêm người vắng; claim: chờ bên kia xác nhận kết quả; hold: giữ ô khi mất mạng lúc giải chưa bắt đầu; limit: trận dài nhất; after: giữ bảng kết quả */
export const CUP = { go: 10_000, call: 20_000, absent: 40_000, claim: 15_000, again: 5_000, hold: 180_000, limit: 720_000, after: 900_000, life: 4 * 3600_000, max: 200, redo: 3 };
/** ngồi rải đều các nhánh để giải thiếu người thì ô trống không dồn một chỗ */
const SPREAD = { 4: [0, 2, 1, 3], 8: [0, 4, 2, 6, 1, 5, 3, 7] };

export const createCup = (code: string, v: string, size: 4 | 8, open: boolean, by: string, now: number): Cup => ({
  code, v, size, open, by, stage: 'open', at: now, go: 0, slots: Array(size).fill(null),
  games: Array.from({ length: size - 1 }, (_, i) => ({ p: i < size / 2 ? [i * 2, i * 2 + 1] : [null, null], st: 'wait', win: null, how: null, score: null, at: 0, ok: [false, false], claim: [null, null], claimAt: 0, redo: 0 })),
});
export const seated = (c: Cup) => c.slots.filter(s => s).length;
export const slotOf = (c: Cup, f: (e: Entrant) => boolean) => c.slots.findIndex(s => s && f(s));
/** trận đang dở của người ở ô này */
export const gameOf = (c: Cup, slot: number) => c.games.findIndex(g => g.st !== 'done' && g.p.includes(slot));
export function seat(c: Cup, e: Entrant): number {
  const i = SPREAD[c.size].find(n => !c.slots[n]); if (i === undefined) return -1;
  // trùng tên thì thêm số cho dễ phân biệt
  const taken = new Set(c.slots.map(s => s?.name)), base = e.name; for (let n = 2; taken.has(e.name); n++) e.name = `${[...base].slice(0, 15).join('')} ${n}`;
  c.slots[i] = e; return i;
}
export function start(c: Cup) {
  c.stage = 'run'; c.go = 0;
  for (const g of c.games) if (g.p[0] !== null) g.p = g.p.map(s => (c.slots[s!] ? s : -1)) as Game['p'];
}
export function finish(c: Cup, i: number, win: number, how: How, score: Game['score'] = null) {
  const g = c.games[i], next = c.games[c.size / 2 + (i >> 1)];
  Object.assign(g, { st: 'done', win, how, score, claim: [null, null] });
  if (i < c.size - 2) next.p[i & 1] = win < 0 ? -1 : g.p[win];
}
const call = (g: Game, at: number) => Object.assign(g, { st: 'call', at, ok: [false, false], claim: [null, null], claimAt: 0 });

/** hai bên báo kết quả: khớp thì chốt, lệch hoặc hỏng thì đấu lại, lệch mãi thì bốc thăm */
export function claim(c: Cup, i: number, side: 0 | 1, win: number, score: Game['score'], now: number, random: () => number) {
  const g = c.games[i]; if (g.st !== 'live') return;
  if (win === 1 - side) return finish(c, i, win, 'win', score); // tự nhận thua thì tin ngay
  g.claim[side] = win; const [a, b] = g.claim;
  if (a === null || b === null) { g.claimAt ||= now; return; }
  if (a === b && a >= 0) finish(c, i, a, 'win', score);
  // một bên hỏng trận (tải lại trang, rời thẻ) thì được đấu lại một lần, lần sau xử theo bên kia
  else if (g.redo && (a < 0) !== (b < 0)) finish(c, i, Math.max(a, b), 'walk'); else redo(c, i, now, random);
}
function redo(c: Cup, i: number, now: number, random: () => number) {
  const g = c.games[i]; if (++g.redo > CUP.redo) finish(c, i, random() < 0.5 ? 0 : 1, 'walk'); else call(g, now + CUP.again);
}

/** đưa giải tới hiện tại. Trả về các trận phải bắt đầu ngay */
export function advance(c: Cup, now: number, random: () => number): number[] {
  const begin: number[] = [];
  if (c.stage === 'open') {
    c.slots.forEach((s, i) => { if (s && !s.id && now - s.gone >= CUP.hold) c.slots[i] = null; });
    if (!c.slots.some(s => s?.key === c.by && s.id)) c.by = (c.slots.find(s => s?.id) ?? c.slots.find(s => s))?.key ?? c.by;
    const full = c.slots.every(s => s?.id);
    if (!full) c.go = 0; else if (!c.go) c.go = now + CUP.go; else if (now >= c.go) start(c);
  }
  if (c.stage !== 'run') return begin;
  c.games.forEach((g, i) => {
    if (g.st === 'done' || g.p[0] === null || g.p[1] === null) return;
    const who = g.p.map(s => (s! < 0 ? null : c.slots[s!])), here = who.map(w => !!w && !w.out), on = who.map(w => !!w?.id);
    if (!here[0] || !here[1]) return finish(c, i, here[0] ? 0 : here[1] ? 1 : -1, who.some(w => !w) ? 'bye' : 'walk');
    if (g.st === 'wait') call(g, now + CUP.call);
    if (g.st === 'call') {
      if (on[0] && on[1] && (now >= g.at || g.ok[0] && g.ok[1])) { Object.assign(g, { st: 'live', at: now }); begin.push(i); }
      else if (now >= g.at + CUP.absent) finish(c, i, on[0] ? 0 : on[1] ? 1 : -1, 'walk');
    } else if (g.st === 'live') {
      const lone = g.claim.findIndex(x => x !== null);
      if (lone >= 0 && (now >= g.claimAt + CUP.claim || now >= g.at + CUP.limit)) { if (g.claim[lone]! >= 0) finish(c, i, g.claim[lone]!, 'walk'); else redo(c, i, now, random); }
      else if (now >= g.at + CUP.limit) finish(c, i, on[0] === on[1] ? (random() < 0.5 ? 0 : 1) : on[0] ? 0 : 1, 'walk');
    }
  });
  if (c.games.at(-1)!.st === 'done') { c.stage = 'done'; c.at = now; }
  return begin;
}
/** không còn ai cần giải này nữa */
export const stale = (c: Cup, now: number) => (c.stage === 'open' ? !seated(c) || now - c.at >= CUP.life : c.stage === 'done' ? now - c.at >= CUP.after : c.slots.every(s => !s || s.out));
/** lúc nào phải xem lại giải này */
export function nextAt(c: Cup): number {
  if (c.stage === 'done') return c.at + CUP.after;
  if (c.stage === 'open') return Math.min(c.at + CUP.life, c.go || Infinity, ...c.slots.map(s => (s && !s.id ? s.gone + CUP.hold : Infinity)));
  return Math.min(...c.games.map(g => {
    if (g.st === 'call') return g.p.every(s => s !== null && c.slots[s]?.id) ? g.at : g.at + CUP.absent;
    return g.st === 'live' ? Math.min(g.at + CUP.limit, g.claimAt ? g.claimAt + CUP.claim : Infinity) : Infinity;
  }));
}
export const view = (c: Cup, slot: number, now: number): CupView => ({
  t: 'cup', code: c.code, size: c.size, open: c.open, stage: c.stage, you: slot < 0 ? null : slot, host: slotOf(c, s => s.key === c.by), go: c.go ? Math.max(0, c.go - now) : null,
  slots: c.slots.map(s => s && { name: s.name, char: s.char, on: !!s.id, out: s.out }),
  games: c.games.map(g => ({ p: g.p, st: g.st, win: g.win, how: g.how, score: g.score, left: g.st === 'call' ? Math.max(0, g.at - now) : 0, ok: g.ok, claim: g.claim, redo: g.redo })),
});
