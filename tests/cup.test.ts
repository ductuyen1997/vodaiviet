import { describe, expect, it } from 'vitest';
import { CUP, type CupView } from '../server/cup';
import { Lobby, memoryShelf, type Card, type Peer } from '../server/lobby';
import { bracketHtml, champion, statusText } from '../src/bracket';
import { cleanName } from '../src/name';

type P = Peer & { got: any[]; closed: boolean; key: string };
/** sảnh giả có đồng hồ và chuông hẹn giờ; mỗi tin nhắn là một máy chủ vừa thức dậy */
function hall() {
  const peers = new Map<string, P>(); let t = 1000, bell = Infinity, k = 0, n = 0;
  const shelf = memoryShelf(at => { bell = at; }), random = () => ((k += 7) % 31) / 31;
  const fresh = () => new Lobby({ all: () => [...peers.values()], find: id => peers.get(id) }, random, () => t, shelf);
  const say = (p: Peer, m: object) => fresh().message(p, JSON.stringify(m));
  const connect = (key = `khoa-${++n}-abcdef`) => {
    let card: Card = { id: `c${++n}`, at: 'idle' };
    const p: P = { key, got: [], closed: false, send(s) { p.got.push(JSON.parse(s)); }, close() { p.closed = true; }, card: () => card, keep: c => { card = JSON.parse(JSON.stringify(c)); } };
    peers.set(card.id, p); return p;
  };
  const drop = (p: Peer) => { peers.delete(p.card().id); fresh().closed(p); };
  const run = (ms: number) => { const end = t + ms; while (bell <= end) { t = Math.max(t, bell); bell = Infinity; fresh().wake(); } t = end; };
  const enter = (code: string, name: string, v = 'v1', key?: string) => { const p = connect(key); say(p, { t: 'cup-in', v, char: 'lam', name, key: p.key, code }); return p; };
  const open = (size: number, extra = {}) => { const p = connect(); say(p, { t: 'cup-new', v: 'v1', char: 'ong', name: 'Chủ', key: p.key, size, open: true, ...extra }); return { host: p, code: seen(p).code }; };
  return { say, connect, drop, run, enter, open, shelf };
}
const seen = (p: P): CupView => p.got.filter(m => m.t === 'cup').at(-1);
const bout = (p: P) => p.got.filter(m => m.t === 'match').at(-1);
/** mọi người trong giải đấu hết, bên 0 luôn thắng */
function playOut(h: ReturnType<typeof hall>, all: P[]) {
  for (let r = 0; r < 4 && seen(all[0]).stage === 'run'; r++) {
    h.run(CUP.call);
    for (const p of all) { const v = seen(p), g = v.games.findIndex(x => x.st === 'live' && x.p.includes(v.you)); if (g >= 0) { const m = bout(p); expect(m.cup.g).toBe(g); h.say(p, { t: 'cup-end', ...m.cup, win: 0, score: [2, 1] }); } }
  }
}

describe('tên người chơi', () => {
  it('bỏ khoảng trắng thừa, ký tự ẩn, và giới hạn độ dài', () => {
    expect(cleanName('  Tuyên \n  Phạm ')).toBe('Tuyên Phạm'); expect(cleanName('a\u202Eb\u200B')).toBe('ab'); expect(cleanName('Tuye\u0302n')).toBe('Tuyên');
    expect(cleanName('   ')).toBe(''); expect(cleanName('!!!')).toBe(''); expect(cleanName(7)).toBe(''); expect([...cleanName('x'.repeat(99))].length).toBe(18);
  });
  it('ghép cặp thì hai bên đều biết tên nhau', () => {
    const h = hall(), a = h.connect(), b = h.connect(); h.say(a, { t: 'queue', v: 'v1', char: 'lam', name: ' An ' }); h.say(b, { t: 'queue', v: 'v1', char: 'ong', name: 'Bình' });
    expect(bout(a).names).toEqual(['An', 'Bình']); expect(bout(b).names).toEqual(['An', 'Bình']);
  });
});
describe('giải đấu', () => {
  for (const size of [4, 8] as const) it(`giải ${size} người: đủ ô thì bắt đầu, đấu tới khi có một nhà vô địch, ai cũng thấy cùng nhánh đấu`, () => {
    const h = hall(), { host, code } = h.open(size), all = [host]; for (let i = 1; i < size; i++) all.push(h.enter(code, `Võ sĩ ${i}`));
    expect(new Set(all.map(p => seen(p).you)).size).toBe(size); expect(seen(host).go).toBe(CUP.go);
    h.run(CUP.go); expect(seen(host).stage).toBe('run'); expect(seen(host).games.filter(g => g.st === 'call').length).toBe(size / 2);
    playOut(h, all);
    for (const p of all) { const { you, ...v } = seen(p), { you: _, ...w } = seen(host); expect(v).toEqual(w); expect(v.stage).toBe('done'); expect(champion(seen(p))).toBe(v.games[0].p[0]); }
    expect(all.reduce((s, p) => s + p.got.filter(m => m.t === 'match').length, 0)).toBe((size - 1) * 2);
    const text = JSON.stringify(all.flatMap(p => p.got)); for (const p of all) expect(text).not.toContain(p.key);
    h.run(CUP.after); expect(h.shelf.all()).toEqual([]);
  });
  it('đang đấu thì chỉ chuyển lời cho đúng đối thủ; người ngoài giải không chen vào được', () => {
    const h = hall(), { host, code } = h.open(4), all = [host, h.enter(code, 'B'), h.enter(code, 'C'), h.enter(code, 'D')], out = h.enter(code, 'E'); h.run(CUP.go + CUP.call);
    expect(seen(out).you).toBeNull(); const mate = all.find(p => p !== host && bout(p).cup.g === bout(host).cup.g)!;
    h.say(host, { t: 'r', d: 'x' }); for (const p of [...all, out]) expect(p.got.filter(m => m.t === 'r').length).toBe(p === mate ? 1 : 0);
    const n = seen(host); h.say(out, { t: 'cup-end', ...bout(host).cup, win: 0 }); h.say(out, { t: 'cup-go' }); expect(seen(host)).toEqual(n);
  });
  it('đổi ô, trùng tên, chủ giải bắt đầu sớm: người không có đối thủ được vào thẳng', () => {
    const h = hall(), { host, code } = h.open(4), b = h.enter(code, 'Chủ'), c = h.enter(code, 'C'); expect(seen(b).slots[seen(b).you!]!.name).toBe('Chủ 2');
    const free = seen(c).slots.findIndex(s => !s), was = seen(c).you!; h.say(c, { t: 'cup-seat', slot: seen(host).you }); expect(seen(c).you).toBe(was);
    h.say(c, { t: 'cup-seat', slot: free }); expect(seen(c).you).toBe(free); expect(seen(host).slots[was]).toBeNull();
    h.say(b, { t: 'cup-go' }); expect(seen(b).stage).toBe('open'); h.say(host, { t: 'cup-go' });
    expect(seen(b).games.filter(g => g.how === 'bye').length).toBe(1); playOut(h, [host, b, c]); expect(champion(seen(host))).not.toBeNull();
  });
  it('mất mạng thì giữ ô và quay lại được; vắng quá lâu thì đối thủ đi tiếp; tự bỏ thì thua ngay', () => {
    const h = hall(), { host, code } = h.open(4), all = [host, h.enter(code, 'B'), h.enter(code, 'C'), h.enter(code, 'D')]; const slot = seen(all[1]).you;
    h.drop(all[1]); expect(seen(host).go).toBeNull(); expect(seen(host).slots[slot!]!.on).toBe(false);
    all[1] = h.enter(code, 'B', 'v1', all[1].key); expect(seen(all[1]).you).toBe(slot); expect(seen(host).slots.filter(s => s).length).toBe(4);
    h.run(CUP.go); const at = (s: number) => all.find(p => seen(p).you === s)!; const [p0, p1, p2, p3] = [0, 1, 2, 3].map(at);
    h.drop(p1); h.run(CUP.call); expect(seen(p0).games[0].st).toBe('call'); expect(seen(p0).games[1].st).toBe('live');
    h.say(p3, { t: 'leave' }); expect(seen(p2).games[1]).toMatchObject({ st: 'done', win: 0, how: 'walk' });
    h.run(CUP.absent); expect(seen(p0).games[0]).toMatchObject({ st: 'done', win: 0, how: 'walk' }); expect(seen(p0).games[2].p).toEqual([0, 2]);
  });
  it('kết quả: tự nhận thua thì tin, một bên báo thì chờ rồi chốt, hai bên cùng nhận thắng thì đấu lại, hỏng trận chỉ được đấu lại một lần', () => {
    const h = hall(), { host, code } = h.open(4), all = [host, h.enter(code, 'B'), h.enter(code, 'C'), h.enter(code, 'D')]; h.run(CUP.go + CUP.call);
    const at = (s: number) => all.find(p => seen(p).you === s)!, [p0, p1, p2, p3] = [0, 1, 2, 3].map(at), g = (i: number) => seen(host).games[i];
    h.say(p0, { t: 'cup-end', g: 0, n: 0, win: 0 }); expect(g(0).st).toBe('live'); h.say(p1, { t: 'cup-end', g: 0, n: 0, win: 1 }); expect(g(0)).toMatchObject({ st: 'call', redo: 1 });
    h.say(p0, { t: 'cup-ok' }); h.say(p1, { t: 'cup-ok' }); expect(g(0).st).toBe('live'); expect(bout(p0).cup).toEqual({ g: 0, n: 1 });
    h.say(p1, { t: 'cup-end', g: 0, n: 0, win: 0 }); expect(g(0).st).toBe('live'); // tin cũ của lần trước
    h.say(p1, { t: 'cup-end', g: 0, n: 1, win: -1 }); h.say(p0, { t: 'cup-end', g: 0, n: 1, win: 0 }); expect(g(0)).toMatchObject({ st: 'done', win: 0 });
    h.say(p2, { t: 'cup-end', g: 1, n: 0, win: 0 }); h.run(CUP.claim - 2000); h.say(p3, { t: 'cup-still' }); h.run(CUP.claim - 2000); expect(g(1).st).toBe('live'); h.run(3000); expect(g(1)).toMatchObject({ st: 'done', win: 0, how: 'walk' });
  });
  it('danh sách chỉ có giải mở, cùng bản, còn chỗ; sai mã và khác bản thì báo; mọi người đi hết thì giải đóng', () => {
    const h = hall(), a = h.open(4), b = h.open(8, { open: false }), c = h.connect(), list = (v: string) => { h.say(c, { t: 'cups', v }); return c.got.at(-1).list; };
    expect(list('v1')).toEqual([{ code: a.code, size: 4, n: 1, by: 'Chủ' }]); expect(list('v2')).toEqual([]);
    expect(h.enter('ZZZZZ', 'x').got).toEqual([{ t: 'error', why: 'code' }]); expect(h.enter(a.code, 'x', 'v2').got).toEqual([{ t: 'error', why: 'version' }]);
    h.say(a.host, { t: 'leave' }); expect(h.shelf.all().map(k => k.code)).toEqual([b.code]); h.drop(b.host); h.run(CUP.hold); expect(h.shelf.all()).toEqual([]);
    for (const m of [{ size: 5 }, { size: 4, key: 'x' }, { size: 4, char: '<b>' }]) h.say(c, { t: 'cup-new', v: 'v1', char: 'lam', key: 'khoa-dung-1', ...m }); expect(h.shelf.all()).toEqual([]);
  });
  it('bảng nhánh đấu không cho tên chèn mã HTML', () => {
    const h = hall(), { host, code } = h.open(4); h.enter(code, '<img src=x>'); const html = bracketHtml(seen(host));
    expect(html).not.toContain('<img'); expect(html).toContain('img src=x'); expect(statusText(seen(host), 0)).toContain('2/4');
  });
});
