import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import { MOVES, type MoveId } from '../src/sim/moves';
import { onHands, poseFor } from '../src/render/poses';
import { HEADSPIN, HORSE, MAX_HP, NO_INPUT, POWER, RING, Sim, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };
const vs = (gap = 1.2) => { const s = new Sim(false, ['hip', 'lam']); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max)); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
const S = { p: true, k: true }, X = { p: true, k: true, g: true };

describe('B-boy Tèo', () => {
  it.each([
    ['hip1', { p: true }], ['hipT', { r: true, p: true }], ['hipL', { d: true, p: true }], ['hipU', { d: true, r: true, p: true }], ['hipK', { k: true }], ['hipJ', { u: true, k: true }],
    ['hipS', { d: true, k: true }], ['hipF', { r: true, k: true }], ['hipB', { l: true, k: true }],
  ] as [MoveId, Partial<Input>][])('%s: ra đúng phím và trúng đích', (id, input) => {
    const s = vs(); run(s, 2, input); run(s, 60); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBeLessThan(MAX_HP);
  });
  it.each([['headS', S, HEADSPIN], ['horse', X, HORSE]] as const)('%s: đánh cả loạt, tổng sát thương đúng bảng', (id, keys, C) => {
    const s = vs(1.8), hp: number[] = []; run(s, 2, keys);
    for (let i = 0; i < 260; i++) { s.step(I(), I()); if (hp.at(-1) !== s.f[1].hp) hp.push(s.f[1].hp); }
    expect(hp).toHaveLength(C.hits + 2); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage); expect(s.isNeutral(s.f[0])).toBe(true);
  });
  it('xoay đầu vừa xoay vừa tiến, đẩy đối thủ lùi theo', () => {
    const s = vs(1.8), x = s.f[0].x, o = s.f[1].x; run(s, 2, S); while (s.f[0].state !== 'throwing') run(s, 1); run(s, 60);
    expect(s.f[0].x).toBeGreaterThan(x + 1); expect(s.f[0].x).toBeLessThan(x + 1.6); expect(s.f[1].x).toBeGreaterThan(o + 0.1);
  });
  it('sát mép đài thì đối thủ không rơi giữa chừng, người đánh không ra khỏi đài', () => {
    for (const keys of [S, X]) for (const [ax, az, bx, bz] of [[3.6, 0, 4.7, 0], [4, 4, 4.8, 4.8], [0, -3.6, 0, -4.8]]) {
      const s = vs(); Object.assign(s.f[0], { x: ax, z: az, face: Math.atan2(bx - ax, bz - az) }); Object.assign(s.f[1], { x: bx, z: bz }); run(s, 2, keys);
      for (let i = 0; i < 160; i++) { s.step(I(), I()); if (s.f[1].state === 'thrown') expect(Math.max(Math.abs(s.f[1].x), Math.abs(s.f[1].z))).toBeLessThanOrEqual(RING); expect(s.f[0].state).not.toBe('ringout'); }
      expect(s.f[1].hp).toBeLessThan(MAX_HP);
    }
  });
  it('trúng tuyệt chiêu thì không văng quá 1,5 m', () => {
    for (const keys of [S, X]) {
      const s = vs(1.2); s.f[0].x -= 2; s.f[1].x -= 2; run(s, 2, keys); let from: number | null = null;
      for (let i = 0; i < 300; i++) { s.step(I(), I()); if (s.f[1].state === 'air' && from === null) from = s.f[1].x; }
      expect(from).not.toBeNull(); expect(s.f[1].x - from!).toBeLessThan(1.5); expect(s.f[1].x - from!).toBeGreaterThan(0.3);
    }
  });
  it('đứng thủ đỡ được cả hai tuyệt chiêu; đá ngựa mỗi hiệp một lần', () => {
    for (const keys of [S, X]) { const s = vs(1.6); run(s, 2, keys, { g: true }); run(s, 70, {}, { g: true }); expect(s.f[1].hp).toBe(MAX_HP); }
    const s = vs(3.5); run(s, 2, X); run(s, 90); expect(s.f[0].power).toBe(0); run(s, 2, X); run(s, 4); expect(s.f[0].move === 'horse' && s.f[0].state === 'attack').toBe(false);
  });
  it.each(['lam', 'som', 'tu', 'bay', 'kha', 'ken', 'ong', 'dev', 'may'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['hip', foe] : [foe, 'hip']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'hip')!.wins === 2) won++;
    }
    console.log(`B-boy Tèo thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
  it('suốt trận lộn ngược trên hai tay, chỉ rời thế khi bị hất ngã hoặc bị vật; tay luôn ở sát sàn', () => {
    let on = 0, off = 0; const bad = new Set<string>();
    for (let i = 1; i <= 6; i++) {
      const s = new Sim(false, ['hip', 'lam']), a = new AI(s, 0, 2, i * 31), b = new AI(s, 1, 1, i * 977);
      for (let k = 0; k < 9000 && s.phase !== 'matchEnd'; k++) {
        s.step(a.next(), b.next()); const f = s.f[0], p = poseFor(f, s.frame, s.f[1]);
        if (!Object.values(p).every(v => v.every(Number.isFinite))) bad.add(`NaN ${f.state} ${f.move}`);
        if (!onHands(f)) { off++; continue; }
        on++;
        if (f.move === 'horse' && ['attack', 'throwing'].includes(f.state)) continue; // flare có kiểm tra riêng
        // lật ngược theo đúng phép quay của Rig: tâm xoay ở 0.95 m
        const t = p.body[0] * Math.PI / 180, w = p.body[1] * Math.PI / 180, up = (q: number[]) => 0.95 + p.body[2] + (q[1] - 0.95) * Math.cos(t) - (q[2] * Math.cos(w) - q[0] * Math.sin(w)) * Math.sin(t);
        if (Math.cos(t) > -0.6) bad.add(`không lộn ngược ${f.state} ${f.move}`);
        if (up(p.pel) < 0.55) bad.add(`hông thấp ${f.state} ${f.move} ${up(p.pel).toFixed(2)}`);
        const hand = Math.min(up(p.lh), up(p.rh)); if (hand < -0.06 || hand > 0.45) bad.add(`tay ${f.state} ${f.move} ${hand.toFixed(1)}`);
      }
    }
    expect([...bad]).toEqual([]); expect(on).toBeGreaterThan(off * 2);
  }, 120000);
});
