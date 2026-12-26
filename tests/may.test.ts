import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import { CHAR_IDS, type CharId } from '../src/sim/chars';
import { MOVES, type MoveId } from '../src/sim/moves';
import { onRope, poseFor } from '../src/render/poses';
import { HOIST, MAX_HP, NO_INPUT, POWER, RING, Sim, SWOOP, WHIRL, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };
const vs = (gap = 1.8, foe: CharId = 'lam') => { const s = new Sim(false, ['may', foe]); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max)); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
const X = { p: true, k: true, g: true };
const call = (s: Sim, foe: (s: Sim) => Partial<Input> = () => ({}), n = 420) => {
  const seen = new Set<string>(), said: string[] = [], reach: number[] = []; let high = 0, jump = 0;
  run(s, 2, X);
  for (let i = 0; i < n && s.phase === 'fight'; i++) {
    const { x, z } = s.f[0]; s.step(I(), I(foe(s)));
    for (const e of s.events) if (e.type === 'swoop') said.push(e.what);
    if (!s.swoop) continue;
    seen.add(s.swoop.phase); reach.push(s.swoop.s); high = Math.max(high, s.f[0].y); jump = Math.max(jump, Math.hypot(s.f[0].x - x, s.f[0].z - z));
  }
  return { s, seen: [...seen], said, reach, high, jump };
};
const DODGE = (s: Sim) => ({ u: s.swoop?.phase === 'aim' && s.swoop.t >= SWOOP.lock + 8 });

describe('Cô Mây', () => {
  it.each([
    ['toe1', { p: true }], ['toeT', { r: true, p: true }], ['toeL', { d: true, p: true }], ['toeU', { d: true, r: true, p: true }], ['toeK', { k: true }], ['toeJ', { u: true, k: true }],
    ['toeS', { d: true, k: true }], ['toeF', { r: true, k: true }], ['toeB', { l: true, k: true }], ['toeX', { p: true, k: true }], ['toeH', { k: true, g: true }],
  ] as [MoveId, Partial<Input>][])('%s: ra đúng phím và trúng đích', (id, input) => {
    const s = vs(1.2); run(s, 2, input); run(s, id === 'toeH' ? 120 : 60); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBeLessThan(MAX_HP);
  });
  const KG = { k: true, g: true };
  it('gắp chân quăng: nhấc bổng lên cao rồi quăng ra xa, xong cả hai đứng dậy bình thường', () => {
    for (const gap of [0.8, 1.2, 1.6]) {
      const s = vs(gap); run(s, 2, KG); let high = 0, held = 0; const x0 = s.f[1].x;
      for (let i = 0; i < 260; i++) { run(s, 1); if (s.f[1].state === 'thrown') { held++; high = Math.max(high, s.f[1].y); } }
      expect(high, `cách ${gap}`).toBeGreaterThan(1); expect(held).toBeGreaterThan(HOIST.toss - 5); expect(s.f[1].hp).toBe(MAX_HP - MOVES.toeH.damage);
      expect(s.f[1].x - x0).toBeGreaterThan(1); expect(s.f[1].x - x0).toBeLessThan(3.2); expect(s.f[0].y).toBe(0); expect(s.f.every(f => s.isNeutral(f))).toBe(true);
    }
  });
  it('gắp chân quăng: đứng thủ đỡ được, bước ngang né được, ngồi thì không; không cần năng lượng', () => {
    const g = vs(1.2); run(g, 2, KG, { g: true }); run(g, 60, {}, { g: true }); expect(g.f[1].hp).toBe(MAX_HP); expect(g.last?.result).toBe('guard');
    const u = vs(1.2); run(u, 2, KG); run(u, 6); run(u, 1, {}, { u: true }); run(u, 60); expect(u.f[1].hp).toBe(MAX_HP);
    const d = vs(1.2); d.f[0].power = 0; run(d, 2, KG, { d: true }); run(d, 100, {}, { d: true }); expect(d.f[1].hp).toBeLessThan(MAX_HP);
    const x = vs(1.2); run(x, 1, KG); run(x, 2, X); run(x, 4, X); expect(x.f[0].state).toBe('call');
  });
  it('đu đưa mỗi lúc một xa rồi lao tới sút văng người đứng yên, xong về chỗ cũ', () => {
    const r = call(vs());
    expect(r.seen).toEqual(['wind', 'aim', 'fly', 'leave']); expect(r.said).toEqual(['call', 'sway', 'sway', 'sway', 'sway', 'sway', 'lock', 'go'].slice(1));
    expect(Math.min(...r.reach)).toBeCloseTo(-3.5); expect(r.high).toBeGreaterThan(0.8); expect(r.jump).toBeLessThan(0.6);
    expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.swoop.damage); expect(r.s.swoop).toBeNull(); expect(r.s.f[0].y).toBe(0); expect(r.s.f.every(f => r.s.isNeutral(f))).toBe(true);
  });
  it('chốt rồi bước ngang thì né được, ở gần lẫn ở xa', () => {
    for (const gap of [1.2, 2.5, 5]) { const r = call(vs(gap), DODGE); expect(r.s.f[1].hp, `cách ${gap} m`).toBe(MAX_HP); expect(r.said.at(-1)).toBe('miss'); }
  });
  it('đứng thủ thì chỉ sứt chút máu; ngồi thủ thì vẫn bị sút', () => {
    expect(call(vs(), () => ({ g: true })).s.f[1].hp).toBe(MAX_HP - SWOOP.chip);
    expect(call(vs(), () => ({ g: true, d: true })).s.f[1].hp).toBe(MAX_HP - MOVES.swoop.damage);
  });
  it('sát mép đài vẫn đu ra ngoài mà không rơi, đứng góc nào cũng sút trúng', () => {
    for (const [ax, az, bx, bz] of [[-4.8, 0, -3.5, 0], [-4.8, -4.8, 4.8, 4.8], [-4.8, -4.8, -3.8, -4.8], [0, 4.9, 0, 3.5], [3, 3, 4.6, 4.6]]) {
      const s = vs(); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz });
      call(s); expect(s.f[1].hp, `${[ax, az, bx, bz]}`).toBe(MAX_HP - MOVES.swoop.damage); expect(s.f[0].state).not.toBe('ringout'); run(s, 80);
      expect(Math.max(Math.abs(s.f[0].x), Math.abs(s.f[0].z))).toBeLessThanOrEqual(RING);
    }
  });
  it('bị đánh lúc đang lấy thế thì hỏng; mỗi hiệp một lần', () => {
    const s = vs(1); run(s, 2, X, { p: true }); run(s, 60); expect(s.swoop).toBeNull(); expect(s.f[0].hp).toBeLessThan(MAX_HP);
    const o = call(vs()).s; run(o, 2, X); run(o, 60); expect(o.swoop).toBeNull();
  });
  it.each(['lam', 'som', 'tu', 'bay', 'kha', 'ken', 'ong', 'dev'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['may', foe] : [foe, 'may']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'may')!.wins === 2) won++;
    }
    console.log(`Cô Mây thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
});

describe('tư thế trên dây', () => {
  it('suốt trận người luôn ở gần dây, không bay vọt đi đâu; chỉ rời dây khi bị hất ngã', () => {
    let off = 0, on = 0; const bad = new Set<string>();
    for (let i = 1; i <= 6; i++) {
      const s = new Sim(false, ['may', 'lam']), a = new AI(s, 0, 2, i * 31), b = new AI(s, 1, 1, i * 977);
      for (let k = 0; k < 9000 && s.phase !== 'matchEnd'; k++) {
        s.step(a.next(), b.next()); const f = s.f[0], p = poseFor(f, s.frame, s.f[1]);
        if (!Object.values(p).every(v => v.every(Number.isFinite))) bad.add(`NaN ${f.state} ${f.move}`);
        if (onRope(f)) { on++; if (Math.abs(p.body[2]) > 0.7) bad.add(`bay vọt ${f.state} ${f.move}`); } else { off++; if (!['air', 'down', 'thrown', 'ringout', 'getup'].includes(f.state)) bad.add(`rời dây ${f.state} ${f.move}`); }
      }
    }
    expect([...bad]).toEqual([]); expect(on).toBeGreaterThan(off * 2);
  });
  it('P+G quấn dây quay ba vòng: đủ sát thương, đối thủ chóng mặt, cả vòng quay nằm trên sàn', () => {
    for (const foe of CHAR_IDS) for (const [ax, az, bx, bz] of [[-0.5, 0, 0.5, 0], [4, 0, 4.95, 0], [4.9, 4.9, 4.2, 4.2], [-4.95, 0, -4, 0]]) {
      const s = vs(1, foe); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz }); s.f[0].face = Math.atan2(bx - ax, bz - az); s.f[1].face = Math.atan2(ax - bx, az - bz); run(s, 2, { p: true, g: true }); let turned = 0, last = s.f[0].face, dizzy = 0;
      for (let i = 0; i < 170; i++) { s.step({ ...NO_INPUT }, { ...NO_INPUT }); const f = s.f[0], o = s.f[1]; if (o.state === 'thrown') { const d = f.face - last; turned += Math.atan2(Math.sin(d), Math.cos(d)); expect(Math.max(Math.abs(o.x), Math.abs(o.z)), foe).toBeLessThanOrEqual(RING); } last = f.face; dizzy = Math.max(dizzy, o.dizzy); }
      expect(s.f[1].hp, `${foe} ${ax},${az}`).toBe(MAX_HP - MOVES.whirl.damage); expect(turned / Math.PI / 2, `${foe} ${ax},${az}`).toBeGreaterThan(2.7); expect(dizzy).toBe(WHIRL.dizzy); expect(s.overReason).toBe(null);
    }
  });
  it('quấn dây: ngồi xuống thì hụt, bấm vật kịp thì thoát', () => {
    const a = vs(1); run(a, 20, {}, { d: true }); run(a, 2, { p: true, g: true }, { d: true }); run(a, 60, {}, { d: true }); expect(a.f[1].hp).toBe(MAX_HP);
    const b = vs(1); run(b, 2, { p: true, g: true }); while (b.f[1].state !== 'thrown') run(b, 1); run(b, 2, {}, { p: true, g: true }); run(b, 10); expect(b.last?.result).toBe('escape'); expect(b.f[1].hp).toBe(MAX_HP);
  });
});
