import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import type { CharId } from '../src/sim/chars';
import { MOVES, type MoveId } from '../src/sim/moves';
import { ARMBAR, LEGBAR, MAX_HP, POUND, NO_INPUT, POWER, RING, RNC, Sim, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const S = { p: true, k: true }, X = { p: true, k: true, g: true }, KG = { k: true, g: true };
function vs(gap = 1.4, foe: CharId = 'lam') {
  const s = new Sim(false, ['ken', foe]); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
  s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s;
}
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };

describe('Kenji', () => {
  it.each([['armbar', S], ['rnc', X]] as [MoveId, Partial<Input>][])('%s: ra đúng đòn; thủ đứng, ngồi, bước ngang đều thoát; bị đỡ thì hở', (id, input) => {
    const s = vs(); run(s, 2, input); run(s, 230); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage);
    for (const d of [{ g: true }, { d: true }]) { const g = vs(); run(g, 2, input, d); run(g, 90, {}, d); expect(g.f[1].hp).toBe(MAX_HP); }
    const u = vs(); run(u, 14, input); run(u, 1, {}, { u: true }); run(u, 90); expect(u.f[1].hp).toBe(MAX_HP);
    expect(-MOVES[id].onGuard).toBeGreaterThan(MOVES.upper.startup);
  });
  it.each([['armbar', S, { crank: ARMBAR.cranks, snap: 1, squeeze: 0 }], ['rnc', X, { crank: 0, snap: 0, squeeze: RNC.squeezes }], ['legbar', KG, { crank: LEGBAR.cranks, snap: 1, squeeze: 0 }]] as const)('%s: đủ nhịp, bấm loạn không thoát sớm, đứng đâu cũng không rơi đài', (id, input, want) => {
    for (const [x, z, flip] of [[0, 0, 1], [4.2, 0, 1], [-4.2, 0, 1], [0, 4.9, 1], [0, -4.9, 1], [4.2, 4.9, -1], [-4.2, -4.9, -1]]) {
      const s = vs(); s.f[0].x = x - 0.7 * flip; s.f[1].x = x + 0.7 * flip; for (const f of s.f) { f.z = z; f.face += flip < 0 ? Math.PI : 0; }
      const n = { crank: 0, snap: 0, squeeze: 0, tap: 0 }; run(s, 2, input);
      for (let i = 0; i < 330; i++) {
        s.step(I(), I({ g: i % 4 < 2, p: i % 6 === 0 && ['thrown', 'down'].includes(s.f[1].state) }));
        for (const e of s.events) if (e.type === 'lock') n[e.what]++;
        for (const f of s.f) expect(Math.max(Math.abs(f.x), Math.abs(f.z)), `${x},${z} ${f.state}`).toBeLessThanOrEqual(RING);
      }
      expect(n, `${x},${z}`).toMatchObject(want); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage); expect(s.overReason).toBe(null);
      expect(s.f.every(f => s.isNeutral(f))).toBe(true);
    }
  });
  it('gục đúng lúc bẻ hoặc siết xong, không sớm hơn', () => {
    for (const [input, end] of [[S, ARMBAR.snap], [X, RNC.last], [KG, LEGBAR.snap]] as const) {
      const s = vs(); s.f[1].hp = 5; run(s, 2, input);
      for (let i = 0; i < 260 && s.phase === 'fight'; i++) run(s, 1);
      expect(s.overReason).toBe('ko'); expect(s.f[0].t).toBe(end);
    }
  });
  it('bẻ chân: thủ đứng không đỡ được, thủ ngồi thì đỡ được, bước ngang thì né được; không cần năng lượng', () => {
    const go = (foe: Partial<Input>) => { const s = vs(); s.f[0].power = 0; run(s, 2, KG, foe); run(s, 170, {}, foe); return s; };
    for (const foe of [{}, { g: true }, { d: true }]) { const s = go(foe); expect(s.last?.move).toBe('legbar'); expect(s.f[1].hp).toBe(MAX_HP - MOVES.legbar.damage); }
    const g = go({ g: true, d: true }); expect(g.last?.result).toBe('guard'); expect(g.f[1].hp).toBe(MAX_HP); expect(-MOVES.legbar.onGuard).toBeGreaterThan(MOVES.upper.startup);
    const u = vs(); run(u, 14, KG); run(u, 1, {}, { u: true }); run(u, 90); expect(u.f[1].hp).toBe(MAX_HP);
  });
  const PG = { p: true, g: true };
  it('vật ngã ground and pound: đủ nhịp đấm, đúng sát thương, ở mép cũng không rơi đài, xong hai người tách ra', () => {
    for (const [x, z, flip] of [[0, 0, 1], [4.5, 0, 1], [-4.5, 0, 1], [0, 4.9, 1], [4.5, 4.9, -1]]) for (const gap of [0.6, 1]) {
      const s = vs(); s.f[0].x = x - gap / 2 * flip; s.f[1].x = x + gap / 2 * flip; for (const f of s.f) { f.z = z; f.face += flip < 0 ? Math.PI : 0; }
      run(s, 2, PG); let n = 0, end = 0;
      for (let i = 0; i < 300; i++) { s.step(I(), I({ g: i % 4 < 2 })); for (const e of s.events) if (e.type === 'pound') e.last ? end++ : n++; for (const f of s.f) expect(Math.max(Math.abs(f.x), Math.abs(f.z))).toBeLessThanOrEqual(RING); }
      expect([n, end], `${x},${z} cách ${gap}`).toEqual([POUND.hits, 1]); expect(s.last?.move).toBe('gnp'); expect(s.f[1].hp).toBe(MAX_HP - MOVES.gnp.damage); expect(s.overReason).toBe(null);
      expect(s.f.every(f => s.isNeutral(f))).toBe(true); expect(s.dist()).toBeGreaterThan(0.5);
    }
  });
  it('ground and pound là đòn vật: thủ đứng không đỡ được, ngồi thì né, bấm đấm + thủ kịp thì gỡ được; gục đúng ở cú chót', () => {
    const go = (foe: Partial<Input>) => { const s = vs(0.9); run(s, 2, PG, foe); run(s, 200, {}, foe); return s.f[1].hp; };
    expect(go({ g: true })).toBe(MAX_HP - MOVES.gnp.damage); expect(go({ d: true })).toBe(MAX_HP);
    const e = vs(0.9); run(e, 2, PG); while (e.f[0].state !== 'throwing') run(e, 1); run(e, 6); run(e, 2, {}, PG); run(e, 60); expect(e.last?.result).toBe('escape'); expect(e.f[1].hp).toBe(MAX_HP);
    const k = vs(0.9); k.f[1].hp = 5; run(k, 2, PG); for (let i = 0; i < 260 && k.phase === 'fight'; i++) run(k, 1); expect(k.overReason).toBe('ko'); expect(k.f[0].t).toBe(POUND.last);
  });
  it('siết cổ là đòn mạnh nhất và mỗi hiệp một lần', () => {
    for (const id of ['armbar', 'legbar', 'throwF', 'flyK'] as const) expect(MOVES[id].damage).toBeLessThan(MOVES.rnc.damage);
    const s = vs(); run(s, 2, X); run(s, 260); expect(s.f[0].power).toBe(0);
    const hp = s.f[1].hp; s.f[0].x = -0.7; s.f[1].x = 0.7; s.f[0].z = s.f[1].z = 0; run(s, 2, X); run(s, 60); expect(s.last?.move === 'rnc' && s.f[1].hp < hp).toBe(false);
  });

  it.each(['lam', 'som', 'tu', 'bay', 'kha'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['ken', foe] : [foe, 'ken']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'ken')!.wins === 2) won++;
    }
    console.log(`Kenji thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
});
