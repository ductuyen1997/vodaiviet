import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import { MOVES, type MoveId } from '../src/sim/moves';
import { BOT, MAX_HP, NO_INPUT, POWER, RING, Sim, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };
const vs = (gap = 1.8) => { const s = new Sim(false, ['dev', 'lam']); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max)); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s; };
const X = { p: true, k: true, g: true };
const call = (s: Sim, foe: (s: Sim) => Partial<Input> = () => ({}), n = 520) => {
  const seen = new Set<string>(), said: string[] = []; let clear = true;
  run(s, 2, X);
  for (let i = 0; i < n && s.phase === 'fight'; i++) {
    s.step(I(), I(foe(s)));
    for (const e of s.events) if (e.type === 'bot') said.push(e.what);
    const q = s.bot; if (!q) continue;
    seen.add(q.phase);
    if (q.phase === 'aim' || q.phase === 'fire') clear &&= q.y === 0 && Math.max(Math.abs(q.x), Math.abs(q.z)) < RING && s.f.every(f => Math.hypot(q.x - f.x, q.z - f.z) > 0.5);
  }
  return { s, seen: [...seen], said, clear, shots: said.filter(w => w === 'shot').length };
};

describe('Anh IT', () => {
  it.each([
    ['key1', { p: true }], ['keyT', { r: true, p: true }], ['keyL', { d: true, p: true }], ['keyU', { d: true, r: true, p: true }], ['keyB', { l: true, k: true }], ['stomp', { k: true }], ['keyS', { p: true, k: true }],
  ] as [MoveId, Partial<Input>][])('%s: ra đúng phím và trúng đích', (id, input) => {
    const s = vs(1.2); run(s, 2, input); run(s, 60); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBeLessThan(MAX_HP);
  });
  it('chuỗi Enter, Shift, Ctrl Alt Delete', () => {
    const s = vs(1.1), hits: string[] = [];
    for (let i = 0; i < 90; i++) { s.step(I({ p: i % 8 < 2 }), I()); if (s.events.some(e => e.type === 'hit')) hits.push(s.last!.move); }
    expect(hits.slice(0, 3)).toEqual(['key1', 'key2', 'key3']);
  });
  it('gõ mật mã, robot đáp xuống, ngắm rồi bắn hết băng trúng người đứng yên', () => {
    const r = call(vs());
    expect(r.seen).toEqual(['code', 'drop', 'aim', 'fire', 'leave']); expect(r.said.filter((w, i) => w !== r.said[i - 1])).toEqual(['key', 'granted', 'enter', 'lock', 'shot', 'leave']);
    expect(r.shots).toBe(BOT.shots); expect(r.clear).toBe(true); expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.bot.damage);
    expect(r.s.bot).toBeNull(); expect(r.s.f.every(f => r.s.isNeutral(f))).toBe(true); expect(r.s.f[0].power).toBe(0);
  });
  it('chốt ngắm rồi bước ngang thì né hết đạn, ở gần lẫn ở xa', () => {
    for (const gap of [1.2, 2.5, 5]) expect(call(vs(gap), s => ({ u: s.bot?.phase === 'aim' && s.bot.t >= BOT.lock + 4 })).s.f[1].hp, `cách ${gap} m`).toBe(MAX_HP);
  });
  it('đứng thủ thì chỉ sứt chút máu; ngồi thủ hay thủ trễ thì ăn đạn', () => {
    const g = call(vs(), () => ({ g: true })); expect(g.s.f[1].hp).toBe(MAX_HP - BOT.shots); expect(g.s.f[1].state).toBe('guard');
    expect(call(vs(), () => ({ d: true, g: true })).s.f[1].hp).toBe(MAX_HP - MOVES.bot.damage);
    expect(call(vs(), s => ({ g: s.bot?.phase === 'fire' && s.bot.t > 12 })).s.f[1].hp).toBeLessThan(MAX_HP - BOT.shots);
  });
  it('đứng góc nào robot cũng có chỗ đáp và bắn trúng', () => {
    for (const [ax, az, bx, bz] of [[-4.8, -4.8, 4.8, 4.8], [-4.8, -4.8, -3.8, -4.8], [3, 3, 4.9, 4.9], [0, 4.9, 0, 3.5], [4.9, 0, 4.9, -2], [-2, 0, -4.9, 0]]) {
      const s = vs(); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz });
      const r = call(s); expect(r.clear, `${[ax, az, bx, bz]}`).toBe(true); expect(s.f[1].hp).toBe(MAX_HP - MOVES.bot.damage); expect(s.f[0].state).not.toBe('ringout');
    }
  });
  it('bị đánh lúc đang gọi thì robot không tới; chỉ gục ở viên chót; mỗi hiệp gọi một lần', () => {
    const s = vs(1); run(s, 2, X, { p: true }); run(s, 60); expect(s.bot).toBeNull(); expect(s.f[0].hp).toBeLessThan(MAX_HP);
    const k = vs(); k.f[1].hp = 5; const r = call(k); expect(k.overReason).toBe('ko'); expect(r.shots).toBe(BOT.shots);
    const o = call(vs()).s; run(o, 2, X); run(o, 60); expect(o.bot).toBeNull();
  });
  it.each(['lam', 'som', 'tu', 'bay', 'kha', 'ken', 'ong'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['dev', foe] : [foe, 'dev']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'dev')!.wins === 2) won++;
    }
    console.log(`Anh IT thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 20000);
});
