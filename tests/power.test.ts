import { describe, expect, it } from 'vitest';
import { CHAR_IDS, CHARS } from '../src/sim/chars';
import { poseFor } from '../src/render/poses';
import { MAX_HP, NO_INPUT, POWER, Sim, ZEN, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o }), X = { p: true, k: true, g: true };
const vs = (gap = 1, me = CHAR_IDS[0]) => { const s = new Sim(false, [me, 'som']); while (s.phase !== 'fight') s.step(I(), I()); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { const seen: string[] = []; for (let i = 0; i < n; i++) { s.step(I(a), I(b)); for (const e of s.events) if (e.type === 'power') seen.push(`${e.what}${e.who}`); } return seen; };
const used = (s: Sim) => s.f[0].state === 'call' || s.f[0].state === 'cast' || s.f[0].move === CHARS[s.f[0].char].set.X;

describe('thanh năng lượng', () => {
  it.each(CHAR_IDS)('%s: chưa đầy thì không ra được chiêu mạnh nhất, đầy thì ra và thanh về 0', id => {
    const s = vs(3, id); s.f[0].power = POWER.max - 1; expect(run(s, 2, X)).toEqual(['empty0']); expect(used(s)).toBe(false); expect(s.f[0].power).toBe(POWER.max - 1);
    const t = vs(3, id); t.f[0].power = POWER.max; expect(run(t, 2, X)).toEqual([]); expect(used(t)).toBe(true); expect(t.f[0].power).toBe(0);
  });
  it('vào trận là 0; đấm vào không khí được ít, đánh trúng được thêm, nhưng luôn ít hơn người trúng đòn', () => {
    const m = vs(5); expect(m.f.map(f => f.power)).toEqual([0, 0]); run(m, 2, { p: true }); run(m, 40); expect(m.f.map(f => f.power)).toEqual([POWER.swing, 0]);
    for (const keys of [{ p: true }, { k: true }, { p: true, d: true }, { p: true, k: true }]) {
      const s = vs(); run(s, 2, keys); run(s, 90); const lost = MAX_HP - s.f[1].hp; expect(lost).toBeGreaterThan(0);
      expect(s.f.map(f => f.power)).toEqual([POWER.swing + lost * POWER.deal, lost * POWER.take]); expect(s.f[0].power).toBeLessThan(s.f[1].power);
    }
    const g = vs(); run(g, 2, { p: true }, { g: true }); run(g, 40, {}, { g: true }); expect(g.f.map(f => f.power)).toEqual([POWER.swing, POWER.guard]);
    const t = vs(5); run(t, 2, { p: true, g: true }); run(t, 60); expect(t.f[0].power).toBe(0); // vật hụt thì không
  });
  it('báo đúng một lần khi vừa đầy, và không vượt mức', () => {
    const s = vs(); s.f[0].power = POWER.max - 1; expect(run(s, 2, { p: true }).concat(run(s, 40))).toEqual(['full0']); expect(s.f[0].power).toBe(POWER.max);
    run(s, 2, { p: true }); expect(run(s, 40)).toEqual([]);
  });
  it('dấu hiệu tung được chiêu chỉ bật khi bấm là ra thật', () => {
    const s = vs(3, 'ong'); expect(s.canSuper(0)).toBe(false); s.f.forEach(f => (f.power = POWER.max)); expect([s.canSuper(0), s.canSuper(1)]).toEqual([true, true]);
    run(s, 60, X); expect(s.mob).not.toBeNull(); expect([s.canSuper(0), s.canSuper(1)]).toEqual([false, false]); // đang có chú tiểu trên sàn
    const t = vs(3, 'tu'); t.f[0].power = POWER.max; expect(t.canSuper(0)).toBe(true); t.f[0].armed = false; expect(t.canSuper(0)).toBe(false);
    expect(new Sim(false).canSuper(0)).toBe(false);
  });
  it('giữ năng lượng sang hiệp sau; luyện tập thì luôn đầy', () => {
    const s = vs(); s.f[0].power = 50; s.f[1].power = 70; s.timer = 2; s.f[1].hp--; while (s.round === 1) s.step(I(), I()); expect(s.f.map(f => f.power)).toEqual([50, 70]);
    const t = new Sim(true); expect(t.f[0].power).toBe(POWER.max); t.f[0].x = -3; t.f[1].x = 3; run(t, 2, X); expect(t.f[0].power).toBe(0); run(t, 200); expect(t.f[0].power).toBe(POWER.max);
  });
  const sit = (s: Sim, n: number, b: Partial<Input> = {}) => { run(s, 2, { d: true }, b); run(s, 3, {}, b); return run(s, n, { d: true }, b); };
  it('ngồi thiền: ↓ ↓ giữ thì tích nhanh hơn đấm liên tục, đầy thì báo, thả ra thì đứng dậy', () => {
    const s = vs(4), seen = sit(s, 120); expect(s.f[0].state).toBe('zen'); expect(seen).toEqual(['zen0']); const calm = s.f[0].power; expect(calm).toBeGreaterThan(250);
    const p = vs(1), foe = p.f[1]; for (let i = 0; i < 125; i++) { p.step(I({ p: i % 8 < 2 }), I()); foe.hp = Math.max(foe.hp, 100); } expect(p.f[0].power).toBeGreaterThan(0); expect(p.f[0].power).toBeLessThan(calm * 0.8);
    expect(run(s, 200, { d: true })).toEqual(['full0']); expect(s.canSuper(0)).toBe(true); run(s, ZEN.up + 3); expect(s.f[0].state).toBe('idle');
  });
  it('↓ ↓ thả ngay vẫn là bước ngang ra ngoài; ↓ ↓ đấm vẫn ra đòn', () => {
    const s = vs(3), z = s.f[0].z; sit(s, 2); run(s, 30); expect(Math.abs(s.f[0].z - z)).toBeGreaterThan(0.4); expect(s.f[0].power).toBe(0);
    const p = vs(1); sit(p, 2); run(p, 2, { d: true, p: true }); expect(p.f[0].state).toBe('attack'); expect(p.f[0].move).toBe('lowP');
  });
  it('đang ngồi thiền thì không đỡ được: trúng đòn nặng hơn, bị vật, và phải đứng dậy mới thủ được', () => {
    for (const keys of [{ p: true }, { k: true }, { p: true, g: true }]) { const s = vs(1); s.f[0].char; sit(s, 30); run(s, 2, { d: true }, keys); run(s, 40, { d: true }); expect(s.f[0].hp + (s.f[0].state === 'thrown' ? -1 : 0)).toBeLessThan(MAX_HP); }
    const s = vs(1); sit(s, 30); run(s, 2, { d: true }, { p: true }); run(s, 12, { d: true }); expect(s.last?.result).toBe('counter');
    const g = vs(3); sit(g, 30); run(g, 4, { g: true }); expect(g.f[0].state).toBe('zen'); run(g, ZEN.up, { g: true }); expect(g.f[0].state).toBe('guard');
  });
  it.each(CHAR_IDS)('%s: ngồi thiền rồi đứng dậy đều có tư thế hợp lệ', id => {
    const s = vs(4, id); run(s, 2, { d: true }); run(s, 3);
    for (let i = 0; i < 90; i++) { s.step(I({ d: i < 60 }), I()); expect(Object.values(poseFor(s.f[0], i, s.f[1])).flat().every(Number.isFinite)).toBe(true); }
    expect(s.f[0].power).toBeGreaterThan(100); expect(s.f[0].state).toBe('idle');
  });
});
