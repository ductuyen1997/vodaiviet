import { describe, expect, it } from 'vitest';
import { NET, pack, Rollback, unpack } from '../src/net/rollback';
import { AI } from '../src/sim/ai';
import { CHAR_IDS, type CharId } from '../src/sim/chars';
import { Exact } from '../src/sim/exact';
import { fingerprint, NO_INPUT, Sim, type GameEvent } from '../src/sim/sim';

const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** phím của hai máy đấu nhau, ghi lại để chiếu lại */
function script(chars: [CharId, CharId], seed: number) {
  const s = new Sim(false, chars), a = new AI(s, 0, 2, seed), b = new AI(s, 1, 2, seed * 7 + 3), keys: [number[], number[]] = [[], []];
  while (s.phase !== 'matchEnd' && s.frame < 30000) { const x = a.next(), y = b.next(); keys[0].push(pack(x)); keys[1].push(pack(y)); s.step(x, y); }
  return keys;
}
/** hai máy nối qua đường truyền xấu */
function duel(chars: [CharId, CharId], keys: [number[], number[]], o: { delay: number; jitter: number; loss: number; slow?: number; seed: number }) {
  const rnd = rng(o.seed), net = [0, 1].map(i => new Rollback(new Sim(false, chars), i as 0 | 1, 1)), mail: { at: number; to: number; text: string }[] = [], events: GameEvent[][] = [[], []];
  let stalls = 0, t = 0, gap = 0;
  for (; t < 80000 && net.some(n => n.sim.phase !== 'matchEnd' || n.sim.phaseT < 80); t++) {
    for (let i = mail.length - 1; i >= 0; i--) if (mail[i].at <= t) net[mail[i].to].receive(mail.splice(i, 1)[0].text);
    net.forEach((n, i) => {
      if (i && o.slow && t % o.slow === 0) return; // máy thứ hai chạy chậm hơn
      if (!n.tick(keys[i][n.frame] ?? 0)) stalls++;
      events[i].push(...n.sim.events);
      if (rnd() >= o.loss) mail.push({ at: t + o.delay + Math.floor(rnd() * (o.jitter + 1)), to: 1 - i, text: n.packet() });
    });
    if (t > 600) gap = Math.max(gap, Math.abs(net[0].frame - net[1].frame));
  }
  return { net, events, stalls, t, gap };
}

describe('phép tính giống nhau trên mọi máy', () => {
  it('khớp với hàm có sẵn tới chữ số thứ 15', () => {
    const r = rng(5), worst = { sin: 0, cos: 0, atan2: 0, hypot: 0 }, see = (k: keyof typeof worst, a: number, b: number) => { const e = Math.abs(a - b); if (!(e <= worst[k])) worst[k] = e; };
    for (let i = 0; i < 20000; i++) {
      const x = (r() - 0.5) * 60, y = (r() - 0.5) * 12;
      see('sin', Exact.sin(x), Math.sin(x)); see('cos', Exact.cos(x), Math.cos(x)); see('atan2', Exact.atan2(y, x), Math.atan2(y, x)); see('hypot', Exact.hypot(x, y), Math.hypot(x, y));
    }
    expect(worst.sin).toBeLessThan(3e-15); expect(worst.cos).toBeLessThan(3e-15); expect(worst.atan2).toBeLessThan(1e-15); expect(worst.hypot).toBeLessThan(2e-14);
    for (const [y, x] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]]) expect(Exact.atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 15);
  });
  it('luật trận đấu không còn dùng hàm lệch giữa các trình duyệt', () => {
    const src = import.meta.glob('../src/sim/{sim,ride,moves,chars}.ts', { query: '?raw', eager: true, import: 'default' }) as Record<string, string>;
    expect(Object.keys(src)).toHaveLength(4);
    for (const [f, s] of Object.entries(src)) expect(s.match(/Math\.(sin|cos|tan|atan|atan2|asin|acos|hypot|pow|exp|log|random)\b|Date\.|performance\./g), f).toBe(null);
  });
});

describe('lưu và tua lại', () => {
  it.each(CHAR_IDS)('%s: tua lại ở bất cứ đâu, kể cả giữa tuyệt chiêu, vẫn ra đúng trận đó', id => {
    const chars: [CharId, CharId] = [id, CHAR_IDS[(CHAR_IDS.indexOf(id) + 3) % CHAR_IDS.length]], keys = script(chars, 41), a = new Sim(false, chars), b = new Sim(false, chars), r = rng(9);
    for (let g = 0; g < keys[0].length; g++) {
      if (r() < 0.12) { // b đi lạc vài khung rồi quay về
        const s = b.save(), n = 1 + Math.floor(r() * 10); for (let i = 0; i < n; i++) b.step(unpack(Math.floor(r() * 128)), unpack(Math.floor(r() * 128))); b.load(s);
      }
      for (const s of [a, b]) s.step(unpack(keys[0][g]), unpack(keys[1][g]));
      if (g % 20 === 0) expect(fingerprint(b.save()), `khung ${g}`).toBe(fingerprint(a.save()));
    }
    expect(fingerprint(b.save())).toBe(fingerprint(a.save())); expect(a.phase).toBe('matchEnd');
  }, 120000);
});

describe('đấu qua mạng', () => {
  const cases = [
    ['mạng tốt', { delay: 1, jitter: 1, loss: 0 }], ['60 ms, rớt 5%', { delay: 3, jitter: 2, loss: 0.05 }], ['130 ms, rớt 20%, gói lộn xộn', { delay: 6, jitter: 5, loss: 0.2 }],
    ['một máy chạy chậm hơn', { delay: 3, jitter: 1, loss: 0.02, slow: 20 }],
  ] as const;
  it.each(cases)('%s: hai máy luôn ra cùng một trận', (_, o) => {
    (['lam', 'ong', 'kha', 'tu', 'bay'] as CharId[]).forEach((c, i) => {
      const chars: [CharId, CharId] = [c, CHAR_IDS[(i * 2 + 1) % CHAR_IDS.length]], keys = script(chars, 100 + i), { net, events, gap } = duel(chars, keys, { ...o, seed: 77 + i });
      expect(net.map(n => n.desync)).toEqual([false, false]);
      expect(net[0].sim.f.map(f => f.wins)).toEqual(net[1].sim.f.map(f => f.wins)); expect(net[0].sim.round).toBe(net[1].sim.round);
      for (const ev of events) {
        const n = (t: string) => ev.filter(e => e.type === t).length;
        expect(n('match')).toBe(1); expect(n('over')).toBe(net[0].sim.round); expect(n('fight')).toBe(net[0].sim.round);
      }
      expect(events[0].filter(e => e.type === 'over')).toEqual(events[1].filter(e => e.type === 'over'));
      expect(gap).toBeLessThanOrEqual(NET.AHEAD + NET.DELAY);
    });
  }, 120000);
  it('mất liên lạc thì đứng chờ, có lại thì chạy tiếp', () => {
    const a = new Rollback(new Sim(), 0, 1), b = new Rollback(new Sim(), 1, 1);
    for (let i = 0; i < 50; i++) a.tick(0);
    expect(a.frame).toBe(NET.DELAY + NET.AHEAD);
    for (let i = 0; i < 200; i++) { a.receive(b.packet()); b.receive(a.packet()); a.tick(0); b.tick(0); }
    expect(a.frame).toBeGreaterThan(150); expect(Math.abs(a.frame - b.frame)).toBeLessThan(4);
  });
  it('phát hiện hai máy lệch nhau, bỏ qua gói tin rác và gói của trận trước', () => {
    const a = new Rollback(new Sim(), 0, 1), b = new Rollback(new Sim(), 1, 1), good = () => { a.receive(b.packet()); b.receive(a.packet()); a.tick(0); b.tick(0); };
    for (let i = 0; i < 130; i++) good();
    for (const junk of ['', '{', 'null', '[]', '{"e":1}', '{"e":1,"f":1,"a":1,"s":0,"k":[999],"l":0}', '{"e":1,"f":1,"a":1e9,"s":1e9,"k":[1],"l":0,"h":null}']) a.receive(junk);
    a.receive(new Rollback(new Sim(), 1, 2).packet());
    for (let i = 0; i < 130; i++) good();
    expect(a.desync).toBe(false); b.sim.f[0].hp -= 1; for (let i = 0; i < 130; i++) good();
    expect(a.desync || b.desync).toBe(true);
  });
  it('nén phím không mất phím nào', () => { for (let n = 0; n < 128; n++) expect(pack(unpack(n))).toBe(n); expect(pack(NO_INPUT)).toBe(0); });
});
