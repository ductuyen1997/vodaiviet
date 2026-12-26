import { describe, expect, it } from 'vitest';
import { LIMIT, Lobby, type Card, type Peer } from '../server/lobby';

function hall(random = () => 0) {
  const peers = new Map<string, Peer & { got: any[]; closed: boolean; dead: boolean }>(); let t = 0;
  const lobby = new Lobby({ all: () => [...peers.values()], find: id => peers.get(id) }, random, () => t);
  const join = (id: string) => {
    let card: Card = { id, at: 'idle' };
    const p = { got: [] as any[], closed: false, dead: false, send(s: string) { if (p.dead) throw new Error('x'); p.got.push(JSON.parse(s)); }, close() { p.closed = true; }, card: () => card, keep: (c: Card) => { card = JSON.parse(JSON.stringify(c)); } };
    peers.set(id, p); return p;
  };
  const say = (p: Peer, m: object | string) => lobby.message(p, typeof m === 'string' ? m : JSON.stringify(m));
  return { join, say, lobby, peers, tick: (ms: number) => { t += ms; }, drop: (p: Peer) => { peers.delete(p.card().id); lobby.closed(p); } };
}
const Q = { t: 'queue', v: 'v1', char: 'lam' };

describe('sảnh ghép cặp', () => {
  it('người đầu chờ, người sau tới thì ghép, mỗi bên một phía', () => {
    const h = hall(), a = h.join('a'), b = h.join('b'), c = h.join('c');
    h.say(a, Q); expect(a.got).toEqual([{ t: 'waiting', online: 3 }]);
    h.say(b, { ...Q, char: 'ong' }); expect(a.got[1]).toEqual({ t: 'match', side: 0, chars: ['lam', 'ong'], names: ['', ''] }); expect(b.got[0]).toEqual({ t: 'match', side: 1, chars: ['lam', 'ong'], names: ['', ''] });
    h.say(c, Q); expect(c.got[0].t).toBe('waiting');
  });
  it('bản game khác nhau không ghép; bấm tìm hai lần không tự ghép với mình', () => {
    const h = hall(), a = h.join('a'), b = h.join('b'); h.say(a, Q); h.say(a, Q); h.say(b, { ...Q, v: 'v2' });
    expect([...a.got, ...b.got].every(m => m.t === 'waiting')).toBe(true);
  });
  it('đang chờ mà mất mạng thì bỏ qua, ghép người còn sống', () => {
    const h = hall(), a = h.join('a'), b = h.join('b'), c = h.join('c'); h.say(a, Q); a.dead = true; h.say(b, Q); expect(b.got[0].t).toBe('waiting');
    h.say(c, Q); expect(b.got[1].t).toBe('match'); expect(c.got[0].t).toBe('match');
  });
  it('phòng riêng: đúng mã thì vào, sai mã hoặc khác bản thì báo, hàng chờ ngẫu nhiên không lọt vào phòng', () => {
    let k = 0; const h = hall(() => ((k += 7) % 31) / 31), a = h.join('a'), b = h.join('b'), c = h.join('c'), d = h.join('d');
    h.say(a, { ...Q, t: 'host' }); const { code } = a.got[0]; expect(code).toMatch(/^[A-Z2-9]{5}$/);
    h.say(b, Q); expect(b.got[0].t).toBe('waiting');
    h.say(c, { ...Q, t: 'join', code: 'ZZZZZ' }); expect(c.got[0]).toEqual({ t: 'error', why: 'code' });
    h.say(c, { ...Q, t: 'join', code, v: 'v2' }); expect(c.got[1]).toEqual({ t: 'error', why: 'version' });
    h.say(c, { ...Q, t: 'join', code: code.toLowerCase() }); expect(c.got[2].t).toBe('match');
    h.say(d, { ...Q, t: 'join', code }); expect(d.got[0].why).toBe('code');
  });
  it('chủ phòng rớt mạng rồi quay lại thì giữ được mã; không có khóa đúng thì không giành được phòng', () => {
    let k = 0; const h = hall(() => ((k += 7) % 31) / 31), a = h.join('a'), b = h.join('b'), x = h.join('x'), c = h.join('c'), key = 'khoa-rieng-1';
    h.say(a, { ...Q, t: 'host', key }); const { code } = a.got[0];
    h.say(x, { ...Q, t: 'host', key: 'khoa-khac-99', code }); expect(x.got[0].code).not.toBe(code); expect(a.closed).toBe(false);
    // kết nối cũ chưa kịp báo đứt
    h.say(b, { ...Q, t: 'host', key, code }); expect(b.got[0].code).toBe(code); expect(a.closed).toBe(true); h.drop(a);
    h.drop(b); const d = h.join('d'); h.say(d, { ...Q, t: 'host', key, code }); expect(d.got[0].code).toBe(code);
    h.say(c, { ...Q, t: 'join', code }); expect(d.got[1].t).toBe('match'); expect(JSON.stringify([...d.got, ...c.got])).not.toContain(key);
  });
  it('chỉ chuyển lời giữa hai người đã ghép; một bên đi thì bên kia được báo', () => {
    const h = hall(), a = h.join('a'), b = h.join('b'), c = h.join('c'); h.say(a, Q); h.say(b, Q);
    h.say(a, { t: 'r', d: 'xin chào' }); expect(b.got.at(-1)).toEqual({ t: 'r', d: 'xin chào' });
    const n = a.got.length; h.say(c, { t: 'r', d: 'chen vào' }); expect(a.got.length).toBe(n);
    h.drop(b); expect(a.got.at(-1)).toEqual({ t: 'gone' }); expect(a.card()).toEqual({ id: 'a', at: 'idle' });
    h.say(a, Q); h.say(c, Q); expect(c.got.at(-1).t).toBe('match');
  });
  it('tin rác bị bỏ qua, gửi dồn dập hoặc quá dài thì bị ngắt', () => {
    const h = hall(), a = h.join('a'); for (const x of ['', '{', 'null', '3', '{"t":"queue"}', '{"t":"queue","v":"<b>","char":"lam"}', '{"t":"queue","v":"v1","char":"../x"}']) h.say(a, x);
    expect(a.got).toEqual([]); expect(a.closed).toBe(false);
    for (let s = 0; s < 60; s++) { h.tick(1000); for (let i = 0; i < 30; i++) h.say(a, '{}'); } expect(a.closed).toBe(false); // nhịp của trận đấu bình thường
    h.tick(10000); for (let i = 0; i < 300; i++) h.say(a, '{}'); expect(a.closed).toBe(false); // nghẽn 10 giây rồi dồn tới
    for (let i = 0; i <= LIMIT.burst; i++) h.say(a, '{}'); expect(a.closed).toBe(true);
    const b = h.join('b'); h.say(b, 'x'.repeat(LIMIT.size + 1)); expect(b.closed).toBe(true);
  });
});
