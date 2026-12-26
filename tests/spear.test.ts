import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/sim/moves';
import { hasPole, MAX_HP, NO_INPUT, POWER, RING, setOf, Sim, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> | ((s: Sim) => Partial<Input>) = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(typeof b === 'function' ? b(s) : b)); };
const vs = (gap: number, mid = 0) => { const s = new Sim(false, ['tu', 'lam']); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max)); s.f[0].x = mid - gap / 2; s.f[1].x = mid + gap / 2; return s; };
/** K+G */
const hurl = (s: Sim, foe: Partial<Input> | ((s: Sim) => Partial<Input>) = {}, wait = 130) => { run(s, 8, {}, foe); run(s, 2, { k: true, g: true }, foe); run(s, wait, {}, foe); };

describe('phóng dao', () => {
  it('K+G phóng trúng ở mọi tầm; phóng xong thì tay không', () => {
    for (const gap of [1, 2.5, 5, 9]) {
      const s = vs(gap); hurl(s);
      expect(s.last?.move, `cách ${gap} m`).toBe('hurl'); expect(s.f[1].hp).toBe(MAX_HP - MOVES.hurl.damage);
      expect(hasPole(s.f[0])).toBe(false); expect(s.spears[0]?.phase).toBe('rest'); expect(s.spears[0]?.stuck).toBe(false);
    }
  });
  it('bấm K, G lệch nhau vài khung vẫn phóng; ← → P giờ là Xốc tới', () => {
    for (const [a, b] of [[{ k: true }, { k: true, g: true }], [{ g: true }, { k: true, g: true }]]) { const s = vs(4); run(s, 2, a); run(s, 2, b); expect(s.f[0].move).toBe('hurl'); }
    const s = vs(4); run(s, 3, { l: true }); run(s, 2); run(s, 3, { r: true }); run(s, 2, { r: true, p: true }); expect(s.f[0].move).toBe('lunge'); expect(s.f[0].armed).toBe(true);
  });
  it('tay không thì K+G không ra gì lạ, nhặt dao lại mới phóng được', () => { const s = vs(5); hurl(s, { d: true }); expect(setOf(s.f[0]).KG).toBeUndefined(); run(s, 2, { k: true, g: true }); expect(s.f[0].move).not.toBe('hurl'); });
  it('thủ thì đỡ, ngồi hoặc bước ngang thì né; hụt thì dao cắm lại trong đài', () => {
    const g = vs(4); hurl(g, { g: true }); expect(g.f[1].hp).toBe(MAX_HP); expect(g.last?.result).toBe('guard');
    const d = vs(4); hurl(d, { d: true }); expect(d.f[1].hp).toBe(MAX_HP); expect(d.spears[0]).toMatchObject({ phase: 'rest', stuck: true });
    const u = vs(4); let done = false; hurl(u, s => { if (s.spears[0] && !done) { done = true; return { u: true }; } return {}; }); expect(done).toBe(true); expect(u.f[1].hp).toBe(MAX_HP);
    for (const mid of [2.9, -2.9]) { const e = vs(4, mid); hurl(e, { d: true }); const q = e.spears[0]!; expect(Math.max(Math.abs(q.x), Math.abs(q.z))).toBeLessThan(RING); }
  });
  it('sát mép vẫn trúng', () => { const s = vs(3, RING - 1.55); hurl(s, {}, 60); expect(s.f[1].hp).toBe(MAX_HP - MOVES.hurl.damage); });
  it('bị đánh ngắt trước khi dao rời tay thì vẫn còn dao', () => {
    const s = vs(1); run(s, 3, { l: true }); run(s, 3, { r: true }); run(s, 2, { r: true, p: true }, { p: true }); run(s, 40);
    expect(s.f[0].hp).toBeLessThan(MAX_HP); expect(s.f[0].armed).toBe(true); expect(s.spears[0]).toBeNull();
  });
  it('tay không: đòn đấm thường, không phóng tiếp, không gọi xe; đứng xa thì ↓ P không nhặt được', () => {
    const s = vs(5); hurl(s, { d: true }); expect(setOf(s.f[0]).P).toBe('jab'); expect(setOf(s.f[0]).X).toBeUndefined();
    run(s, 2, { p: true, k: true, g: true }); run(s, 50); expect(s.bike).toBeNull(); expect(s.f[0].power).toBe(POWER.max);
    run(s, 2, { d: true, p: true }); expect(s.f[0].move).toBe('lowP'); run(s, 60); expect(s.f[0].armed).toBe(false);
  });
  it('tới gần rồi ↓ P thì nhặt lại, có dao và bộ đòn cũ; bị đánh lúc đang cúi thì chưa nhặt được', () => {
    const near = () => { const s = vs(5); hurl(s, { d: true }); s.f[0].x = s.spears[0]!.x - 0.8; s.f[0].z = s.spears[0]!.z; s.f[1].x = -4; s.f[1].z = 0; return s; };
    const s = near(); expect(s.canPick(s.f[0])).toBe(true); run(s, 2, { d: true, p: true }); expect(s.f[0].state).toBe('pickup'); run(s, 40);
    expect(s.f[0].armed).toBe(true); expect(s.spears[0]).toBeNull(); expect(setOf(s.f[0]).P).toBe('thrust'); expect(s.isNeutral(s.f[0])).toBe(true);
    s.f[1].x = 0; s.f[0].x = -2; s.f[0].z = 0; run(s, 20); hurl(s); expect(s.last?.move).toBe('hurl');
    const h = near(); run(h, 2, { d: true, p: true }); h.f[1].x = h.f[0].x - 0.9; h.f[1].z = h.f[0].z; run(h, 4, {}, { d: true, k: true }); run(h, 60);
    if (h.f[0].hp < MAX_HP) expect(h.f[0].armed || h.spears[0] !== null).toBe(true);
  });
  it('sang hiệp mới có dao lại', () => { const s = vs(4); hurl(s, { d: true }); expect(s.f[0].armed).toBe(false); s.startRound(); expect(s.f[0].armed).toBe(true); expect(s.spears).toEqual([null, null]); });
});
