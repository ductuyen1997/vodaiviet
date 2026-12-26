import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import { MOVES, type MoveId } from '../src/sim/moves';
import { CREW, GARLIC, MAX_HP, NO_INPUT, POWER, RING, Sim, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };
const vs = (gap: number) => {
  const s = new Sim(false, ['kha', 'lam']); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
  s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s;
};
const X = { p: true, k: true, g: true };

describe('Khá Bảnh', () => {
  it.each([['fanSlap', { r: true, p: true }], ['garlic', { p: true, k: true }]] as [MoveId, Partial<Input>][])('%s: ra đúng đòn, trúng, và đỡ được', (id, input) => {
    const s = vs(1); run(s, 2, input); run(s, 160);
    expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage);
    const g = vs(1); run(g, 2, {}, { g: true }); run(g, 2, input, { g: true }); run(g, 80, {}, { g: true });
    expect(g.f[1].hp).toBe(MAX_HP);
  });

  it('nhét tỏi: tọng ba nhát, ho sặc rồi phun ra, đủ sát thương, bị giữ sát mép không ra ngoài, tới cú ngã cuối mới văng; ngồi thì né được', () => {
    for (const [x, dir] of [[-0.6, 1], [RING - 1.3, 1], [1.3 - RING, -1]]) {
      const s = vs(1); s.f[0].x = x; s.f[1].x = x + 1.2 * dir; run(s, 40); const n = { jam: 0, cough: 0, spit: 0 };
      run(s, 2, { p: true, k: true });
      for (let i = 0; i < 320; i++) { s.step(I(), I()); for (const e of s.events) if (e.type === 'garlic') n[e.what]++; if (s.f[1].state === 'thrown') expect(Math.abs(s.f[1].x)).toBeLessThanOrEqual(RING); }
      expect(n).toEqual({ jam: GARLIC.jams, cough: 3, spit: 1 }); expect(s.f[1].hp).toBe(MAX_HP - MOVES.garlic.damage); expect(s.f.map(f => f.state), `đứng ở ${x}`).toEqual(Math.abs(x) < 1 ? ['idle', 'idle'] : ['win', 'ringout']);
    }
    const d = vs(1); run(d, 2, { p: true, k: true }, { d: true }); run(d, 70, {}, { d: true }); expect(d.f[1].hp).toBe(MAX_HP);
  });
  describe('ta lăng tà lăng', () => {
    const call = (s: Sim, foe: (s: Sim) => Partial<Input> = () => ({}), n = CREW.enter + 340) => {
      const seen = new Set<string>(), said: string[] = []; let onStage = false;
      run(s, 2, X);
      for (let i = 0; i < n; i++) {
        s.step(I(), I(foe(s)));
        for (const e of s.events) if (e.type === 'crew') said.push(e.what);
        if (!s.crew) continue;
        seen.add(s.crew.phase);
        const m = s.crew.man;
        if (s.crew.phase === 'smash') onStage = m.y === 0 && Math.max(Math.abs(m.x), Math.abs(m.z)) < RING && s.f.every(f => Math.hypot(m.x - f.x, m.z - f.z) > 0.3);
      }
      return { s, seen: [...seen], said, onStage };
    };
    it('múa, đệ lên đài đập chai rồi ném trúng người đứng yên', () => {
      const r = call(vs(1.8));
      expect(r.seen).toEqual(['enter', 'smash', 'aim', 'fly', 'leave']); expect(r.said).toEqual(['enter', 'smash', 'lock', 'throw', 'break']);
      expect(r.onStage).toBe(true); expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.fan.damage);
      expect(r.s.crew).toBeNull(); expect(r.s.f.every(f => r.s.isNeutral(f))).toBe(true); expect(r.s.f[0].power).toBe(0);
    });
    it('là đòn mạnh nhất của Khá; thủ không đỡ được', () => {
      for (const id of ['garlic', 'fanSlap', 'flyK', 'throwF'] as const) expect(MOVES[id].damage).toBeLessThan(MOVES.fan.damage);
      expect(call(vs(1.8), () => ({ g: true })).s.f[1].hp).toBe(MAX_HP - MOVES.fan.damage);
    });
    it('chốt rồi mới bước ngang thì né được, ở gần lẫn ở xa', () => {
      for (const gap of [1.2, 2.5, 5]) {
        const r = call(vs(gap), s => ({ u: s.crew?.phase === 'aim' && s.crew.t >= CREW.lock + 6 }));
        expect(r.s.f[1].hp, `cách ${gap} m`).toBe(MAX_HP); expect(r.said.at(-1)).toBe('break');
      }
    });
    it('bấm sớm trong lúc diễn cảnh thì vô ích; đấm trúng lúc đang gọi thì đệ không lên', () => {
      expect(call(vs(1.8), s => ({ u: s.cutscene })).s.f[1].hp).toBe(MAX_HP - MOVES.fan.damage);
      const s = vs(1); run(s, 2, X); run(s, 2, {}, { p: true }); run(s, 60);
      expect(s.crew).toBeNull(); expect(s.f[0].hp).toBeLessThan(MAX_HP);
    });
    it('đứng góc nào đệ cũng có chỗ đứng và ném trúng', () => {
      for (const [ax, az, bx, bz] of [[-4.8, -4.8, 4.8, 4.8], [-4.8, -4.8, -3.8, -4.8], [3, 3, 4.9, 4.9], [0, 4.9, 0, 3.5], [4.9, 0, 4.9, -2], [-2, 0, -4.9, 0]]) {
        const s = vs(1); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz });
        const r = call(s); expect(r.onStage, `${[ax, az, bx, bz]}`).toBe(true); expect(s.f[1].hp).toBe(MAX_HP - MOVES.fan.damage); expect(s.f[0].state).not.toBe('ringout');
      }
    });
  });

  it.each(['lam', 'som', 'tu', 'bay'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['kha', foe] : [foe, 'kha']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'kha')!.wins === 2) won++;
    }
    console.log(`Khá thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
});
