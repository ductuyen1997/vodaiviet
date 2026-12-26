import { describe, expect, it } from 'vitest';
import { poseFor } from '../src/render/poses';
import { CHAR_IDS, type CharId } from '../src/sim/chars';
import { MOVES } from '../src/sim/moves';
import { CABLE, MAX_HP, NO_INPUT, ORB, POWER, RING, Sim, type Input } from '../src/sim/sim';

const I = (p: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...p }), KG = { k: true, g: true };
const vs = (gap: number, foe: CharId = 'lam') => { const s = new Sim(false, ['bay', foe]); while (s.phase !== 'fight') s.step(I(), I()); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };
const go = (s: Sim, foe: Partial<Input> = {}) => {
  const seen: string[] = []; let beats = 0;
  for (let i = 0; i < 300 && s.phase === 'fight'; i++) {
    s.step(I(i < 2 ? KG : {}), I(foe));
    for (const e of s.events) { if (e.type === 'hatch') seen.push(e.what); if (e.type === 'zap') e.what === 'beat' ? beats++ : seen.push(e.what); }
    expect(s.f.flatMap((f, k) => Object.values(poseFor(f, i, s.f[1 - k])).flat()).every(Number.isFinite)).toBe(true);
  }
  return { s, seen, beats };
};

describe('Thầy Bảy lôi dây điện dưới sàn', () => {
  it('mở nắp, lôi dây, dí giật từng nhịp rồi hất văng, đóng nắp', () => {
    for (const gap of [0.8, 1.2, 1.7]) { const r = go(vs(gap)); expect(r.seen, `cách ${gap}`).toEqual(['open', 'pull', 'blast', 'shut']); expect(r.beats).toBe(Math.floor((CABLE.blast - 1) / CABLE.beat)); expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.cable.damage); expect(r.s.last?.move).toBe('cable'); expect(r.s.f.every(f => r.s.isNeutral(f))).toBe(true); }
  });
  it('đứng thủ thì đỡ được, ngồi thủ thì không; đứng xa hoặc lùi ra thì hụt', () => {
    expect(go(vs(1.4), { g: true }).s.f[1].hp).toBe(MAX_HP); expect(go(vs(1.4), { d: true, g: true }).s.f[1].hp).toBe(MAX_HP - MOVES.cable.damage);
    for (const r of [go(vs(2.6)), go(vs(1.5), { r: true })]) { expect(r.s.f[1].hp).toBe(MAX_HP); expect(r.seen).toEqual(['open', 'pull', 'shut']); }
  });
  it('đang lôi dây thì cúi tránh được đòn cao, nhưng vẫn bị ngắt', () => {
    const s = vs(1); run(s, 2, KG); run(s, 7); expect(s.f[0].low).toBe(true); run(s, 2, {}, { p: true }); run(s, 14); expect(s.f[0].hp).toBe(MAX_HP);
    const q = vs(1); run(q, 2, KG); run(q, 4); run(q, 2, {}, { d: true, k: true }); run(q, 20, {}, { d: true }); expect(q.f[0].hp).toBeLessThan(MAX_HP); expect(q.f[0].move).not.toBe('cable');
  });
  it('ai cũng dí được; chỉ gục ở cú hất cuối; sát mép không kẹt', () => {
    for (const who of CHAR_IDS) expect(go(vs(1.3, who)).s.f[1].hp, who).toBe(MAX_HP - MOVES.cable.damage);
    const k = vs(1.2); k.f[1].hp = 4; const r = go(k); expect(k.overReason).toBe('ko'); expect(r.seen).toEqual(['open', 'pull', 'blast']);
    for (const [x, z] of [[-4.6, 0], [4.4, 0], [0, 4.9], [-4.6, -4.9]]) { const s = vs(1.2); s.f.forEach((f, i) => { f.x = Math.max(-RING, Math.min(RING, x + (i ? 0.6 : -0.6))); f.z = z; }); go(s); expect(s.last?.move).toBe('cable'); if (s.phase === 'fight') expect(s.f.every(f => s.isNeutral(f))).toBe(true); else expect(s.overReason).toBe('ringout'); }
  });
});

describe('Thầy Bảy luyện công cầu điện', () => {
  const PG = { p: true, g: true }, made = (gap: number, foe: CharId = 'lam') => { const s = vs(gap, foe); s.f.forEach(f => (f.power = POWER.max)); run(s, 2, PG); run(s, MOVES.orb.startup + MOVES.orb.recovery + 4); return s; };
  it('tốn đúng 20% năng lượng, cầu bay quanh người, hết giờ thì tan', () => {
    const s = made(4); expect(s.f[0].power).toBe(POWER.max * 0.8); expect(s.orbs[0]).not.toBeNull(); expect(s.isNeutral(s.f[0])).toBe(true);
    let sides = 0; for (let i = 0; i < 80; i++) { run(s, 1); const q = s.orbs[0]!; expect(Math.hypot(q.x - s.f[0].x, q.z - s.f[0].z)).toBeCloseTo(ORB.r, 1); sides |= (q.x > s.f[0].x ? 1 : 2) | (q.z > s.f[0].z ? 4 : 8); }
    expect(sides).toBe(15); run(s, ORB.life); expect(s.orbs[0]).toBeNull(); expect(s.f[1].hp).toBe(MAX_HP);
  });
  it('thiếu năng lượng hoặc đang có cầu thì vật thường, không trừ; lùi + P+G luôn là vật thường', () => {
    const s = vs(0.8); s.f[0].power = ORB.cost - 1; run(s, 2, PG); expect(s.f[0].move).toBe('throwF'); expect(s.f[0].power).toBeGreaterThanOrEqual(ORB.cost - 1);
    const b = vs(0.8); b.f[0].power = POWER.max; run(b, 2, { ...PG, l: true }); expect(b.f[0].move).toBe('throwB');
    const q = made(4), had = q.f[0].power; run(q, 2, PG); expect(q.f[0].move).toBe('throwF'); expect(q.f[0].power).toBeGreaterThanOrEqual(had);
  });
  it('chạm đối thủ thì giật, tối đa ba lần rồi tan; đứng thủ hay ngồi thủ đều đỡ được', () => {
    for (const who of CHAR_IDS) { const s = made(4, who); let hits = 0; for (let i = 0; i < 330; i++) { if (s.f[1].state === 'idle') { s.f[1].x = s.f[0].x + 1; s.f[1].z = s.f[0].z; } run(s, 1); hits += s.events.filter(e => e.type === 'orb' && e.what === 'hit').length; } expect(hits, who).toBe(ORB.hits); expect(s.f[1].hp).toBe(MAX_HP - ORB.hits * MOVES.orb.damage); expect(s.orbs[0]).toBeNull(); }
    for (const d of [false, true]) { const s = made(4); s.f[1].x = s.f[0].x + 1; run(s, 90, {}, { g: true, d }); expect(s.f[1].hp).toBe(MAX_HP); expect(s.last?.result).toBe('guard'); }
  });
  it('Thầy trúng đòn thì cầu tan, đang vận công mà bị đánh thì không có cầu', () => {
    const s = made(4); s.orbs[0]!.cool = 60; s.f[1].x = s.f[0].x + 0.95; run(s, 2, {}, { p: true }); run(s, 26); expect(s.f[0].hp).toBeLessThan(MAX_HP); expect(s.orbs[0]).toBeNull();
    const q = vs(0.95); q.f[0].power = POWER.max; run(q, 2, PG); run(q, 8); run(q, 2, {}, { p: true }); run(q, 50); expect(q.orbs[0]).toBeNull(); expect(q.f[0].power).toBeLessThan(POWER.max);
  });
  it('hạ gục được, sang hiệp mới thì không còn cầu', () => {
    const s = made(4); s.f[1].hp = 5; s.f[1].x = s.f[0].x + 1; for (let i = 0; i < 90 && s.phase === 'fight'; i++) run(s, 1); expect(s.overReason).toBe('ko'); run(s, 20); expect(s.orbs[0]).toBeNull();
  });
});
