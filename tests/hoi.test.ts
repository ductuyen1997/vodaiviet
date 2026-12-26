import { describe, expect, it } from 'vitest';
import { poseFor } from '../src/render/poses';
import { AI } from '../src/sim/ai';
import { CHAR_IDS, type CharId } from '../src/sim/chars';
import { MOVES, type MoveId } from '../src/sim/moves';
import { COURT, HOOK, MAX_HP, NO_INPUT, POWER, RING, Sim, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };
const vs = (gap = 1.8, foe: CharId = 'lam') => { const s = new Sim(false, ['hoi', foe]); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max)); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
const X = { p: true, k: true, g: true };
const north = (f: { face: number }) => Math.cos(f.face) < -0.999;
const trial = (s: Sim, foe: (s: Sim) => Partial<Input> = () => ({}), n = 640) => {
  const seen = new Set<string>(), said: string[] = []; let faced = false, blows = 0;
  run(s, 2, X);
  for (let i = 0; i < n && s.phase === 'fight'; i++) {
    s.step(I(), I(foe(s)));
    for (const e of s.events) { if (e.type === 'court') said.push(e.what); if (e.type === 'pound') blows++; }
    for (const f of s.f) expect(Object.values(poseFor(f, i, s.f[1 - f.id])).flat().every(Number.isFinite)).toBe(true);
    const q = s.court; if (!q) continue;
    seen.add(q.phase); for (const m of [q.judge, ...q.men]) expect(Number.isFinite(m.x + m.y + m.z + m.face)).toBe(true);
    if (q.phase === 'trial' && q.t === COURT.toss) faced = s.f.every(north);
  }
  return { s, seen: [...seen], said, faced, blows };
};

describe('Ông Hội Đồng', () => {
  it.each([
    ['ba1', { p: true }], ['baT', { r: true, p: true }], ['baL', { d: true, p: true }], ['baU', { d: true, r: true, p: true }], ['baB', { l: true, k: true }], ['stomp', { k: true }], ['baS', { p: true, k: true }],
  ] as [MoveId, Partial<Input>][])('%s: ra đúng đòn và trúng đích', (id, input) => {
    const s = vs(1.2); run(s, 2, input); run(s, 70); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage);
  });
  it('vái lạy đánh lén: đang quỳ thì cú đấm cao bay qua đầu, đứng thủ thì đỡ được', () => {
    const s = vs(1.1); run(s, 2, { p: true, k: true }); run(s, 4); run(s, 2, {}, { p: true }); run(s, 60); expect(s.f[0].hp).toBe(MAX_HP); expect(s.f[1].hp).toBeLessThan(MAX_HP);
    const g = vs(1.1); run(g, 2, { p: true, k: true }, { g: true }); run(g, 60, {}, { g: true }); expect(g.f[1].hp).toBe(MAX_HP); expect(g.last?.result).toBe('guard');
  });
  it('móc cổ kéo đạp: kéo sát lại rồi đạp văng ra; ngồi thì hụt, đứng thủ thì đỡ', () => {
    const go = (gap: number, foe: Partial<Input> = {}) => { const s = vs(gap); let near = 9, far = 0; run(s, 2, { k: true, g: true }, foe); for (let i = 0; i < 130; i++) { run(s, 1, {}, foe); const d = Math.hypot(s.f[0].x - s.f[1].x, s.f[0].z - s.f[1].z); if (s.f[1].state === 'thrown') near = Math.min(near, d); else far = Math.max(far, d); expect(Object.values(poseFor(s.f[1], i, s.f[0])).flat().every(Number.isFinite)).toBe(true); } return { s, near, far }; };
    for (const gap of [0.8, 1.3, 1.8]) { const r = go(gap); expect(r.s.last, `cách ${gap}`).toMatchObject({ move: 'baH', result: 'hit' }); expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.baH.damage); expect(r.near).toBeLessThan(HOOK.gap + 0.02); expect(r.far).toBeGreaterThan(1.6); }
    expect(go(1.3, { d: true }).s.f[1].hp).toBe(MAX_HP); const g = go(1.3, { g: true }).s; expect(g.f[1].hp).toBe(MAX_HP); expect(g.last?.result).toBe('guard');
    for (const foe of CHAR_IDS) { const s = vs(1.3, foe); run(s, 2, { k: true, g: true }); run(s, 280); expect(s.f[1].hp, foe).toBe(MAX_HP - MOVES.baH.damage); expect(s.f.every(f => s.isNeutral(f)), foe).toBe(true); }
    const k = vs(1.3); k.f[1].hp = 5; run(k, 2, { k: true, g: true }); while (k.phase === 'fight') run(k, 1); expect(k.overReason).toBe('ko'); expect(k.f[0].t).toBe(HOOK.kick);
  });
  it('phiên tòa: cả hai quay về phía chủ tọa, tuyên án, lính tới đánh đúng mười hèo', () => {
    const r = trial(vs());
    expect(r.seen).toEqual(['enter', 'trial', 'rush', 'beat', 'leave']); expect(r.said).toEqual(['enter', 'plead', 'verdict', 'rush', 'lock']); expect(r.faced).toBe(true);
    expect(r.blows).toBe(10); expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.toa.damage); expect(r.s.court).toBeNull(); expect(r.s.f.every(f => r.s.isNeutral(f))).toBe(true); expect(r.s.f[0].power).toBe(0);
  });
  it('lúc xử án không ai động đậy được, đồng hồ đứng; xử xong thì quay lại nhìn nhau', () => {
    const s = vs(); run(s, 40, X); const time = s.timer; while (s.cutscene) { expect(s.timer).toBe(time); run(s, 1, {}, { l: true, p: true }); }
    expect(s.f.map(f => f.hp)).toEqual([MAX_HP, MAX_HP]); expect(Math.sin(s.f[0].face)).toBeGreaterThan(0.99); expect(Math.sin(s.f[1].face)).toBeLessThan(-0.99);
  });
  it('bước ngang thì né, đứng thủ thì đỡ, ngồi thủ thì vẫn bị bắt', () => {
    const at = (s: Sim) => s.court?.phase === 'rush' && s.court.t >= COURT.lock + 2;
    for (const gap of [1.2, 2.5, 5]) { const r = trial(vs(gap), s => ({ u: at(s) })); expect(r.s.f[1].hp, `cách ${gap} m`).toBe(MAX_HP); expect(r.said).toContain('miss'); }
    expect(trial(vs(), s => ({ g: s.court?.phase === 'rush' })).s.f[1].hp).toBe(MAX_HP);
    expect(trial(vs(), s => ({ d: s.court?.phase === 'rush', g: s.court?.phase === 'rush' })).s.f[1].hp).toBe(MAX_HP - MOVES.toa.damage);
  });
  it('đứng góc nào phán quan cũng có chỗ, không ai chồng lên ai, không ai rơi đài', () => {
    for (const [ax, az, bx, bz] of [[-4.8, -4.8, 4.8, 4.8], [-4.8, -4.8, -3.8, -4.8], [0, -4.9, 0, -3.6], [0, 4.9, 0, -4.9], [4.9, 4.9, 3.6, 4.9], [3.7, -4.4, 1, -4.4], [0.8, 4.8, -0.8, 4.9]]) {
      const s = vs(); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz }); let near = 9;
      const r = trial(s, q => { if (q.court?.phase === 'trial') near = Math.min(near, ...q.f.map(f => Math.hypot(f.x - q.court!.judge.x, f.z - q.court!.judge.z))); return {}; });
      expect(near, `${[ax, az, bx, bz]}`).toBeGreaterThan(0.6); expect(r.blows).toBe(10); expect(s.f[1].hp).toBe(MAX_HP - MOVES.toa.damage); expect(s.overReason).toBe(null);
      for (const f of s.f) expect(Math.max(Math.abs(f.x), Math.abs(f.z))).toBeLessThanOrEqual(RING);
    }
  });
  it.each(CHAR_IDS)('xử được cả %s', foe => { const r = trial(vs(1.8, foe)); expect(r.blows).toBe(10); expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.toa.damage); });
  it('bị đánh lúc đang mời thì phán quan không tới; chỉ gục ở hèo chót', () => {
    const s = vs(1); run(s, 2, X, { p: true }); run(s, 60); expect(s.court).toBeNull(); expect(s.f[0].hp).toBeLessThan(MAX_HP);
    const k = vs(); k.f[1].hp = 5; const r = trial(k); expect(k.overReason).toBe('ko'); expect(r.blows).toBe(10);
  });
  it.each(CHAR_IDS.filter(c => c !== 'hoi'))('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['hoi', foe] : [foe, 'hoi']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'hoi')!.wins === 2) won++;
    }
    console.log(`Ông Hội Đồng thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
});
