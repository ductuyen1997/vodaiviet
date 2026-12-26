import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import type { CharId } from '../src/sim/chars';
import { MOVES, type MoveId } from '../src/sim/moves';
import { LASH, MAX_HP, MOB, NO_INPUT, POWER, RING, setOf, Sim, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });
const S = { p: true, k: true }, X = { p: true, k: true, g: true };
function vs(gap = 1.4, foe: CharId = 'lam') {
  const s = new Sim(false, ['ong', foe]); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
  s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s;
}
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => { for (let i = 0; i < n; i++) s.step(I(a), I(b)); };
/** gọi chú tiểu rồi chạy tới lúc họ chốt chỗ */
const called = (s: Sim) => { run(s, 2, X); for (let i = 0; i < 300 && !(s.mob?.phase === 'rush' && s.mob.t >= MOB.lock); i++) run(s, 1); expect(s.mob?.phase).toBe('rush'); };

describe('Thầy Ông Nội', () => {
  it.each([
    ['cane1', { p: true }], ['caneT', { r: true, p: true }], ['caneL', { d: true, p: true }], ['caneU', { d: true, r: true, p: true }],
    ['swingK', { k: true }], ['ramK', { r: true, k: true }], ['caneS', { d: true, k: true }], ['spinB', { l: true, k: true }], ['cotK', { k: true, g: true }], ['lash', S],
  ] as [MoveId, Partial<Input>][])('%s ra đúng phím và trúng đích', (id, input) => {
    const s = vs(1.3); run(s, 2, input); run(s, id === 'lash' ? 200 : 60); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBeLessThan(MAX_HP);
  });
  const KICK = { k: true, g: true };
  it('đạp võng: đứng dậy, võng lăn xa trúng đối thủ rồi lăn về, ông nằm lại', () => {
    for (const gap of [0.9, 2, 3.5, 4.6]) {
      const s = vs(gap); run(s, 2, KICK); let rolled = false, stood = false;
      for (let i = 0; i < 110; i++) { run(s, 1); rolled ||= !!s.carts[0] && s.carts[0].phase !== 'still'; stood ||= s.f[0].afoot; }
      expect([rolled, stood], `cách ${gap}`).toEqual([true, true]); expect(s.last).toMatchObject({ move: 'cotK', result: 'hit' }); expect(s.f[1].hp).toBe(MAX_HP - MOVES.cotK.damage);
      expect(s.carts[0]).toBeNull(); expect(s.f[0].afoot).toBe(false); expect(s.f[0].state).toBe('idle');
    }
  });
  it('đạp võng: thủ đứng, bước ngang thì thoát, ngồi thì không; ông ở sát mép không tự rơi', () => {
    const g = vs(2.5); run(g, 2, KICK, { g: true }); run(g, 100, {}, { g: true }); expect(g.f[1].hp).toBe(MAX_HP); expect(g.last?.result).toBe('guard');
    const d = vs(2.5); run(d, 2, KICK, { d: true }); run(d, 100, {}, { d: true }); expect(d.f[1].hp).toBeLessThan(MAX_HP);
    const u = vs(3); run(u, 2, KICK); run(u, 28); run(u, 1, {}, { u: true }); run(u, 80); expect(u.f[1].hp).toBe(MAX_HP); expect(u.carts[0]?.phase).toBe('rest'); expect(u.f[0].afoot).toBe(true);
    const e = vs(2); e.f[0].x = -RING; e.f[1].x = -RING + 2; run(e, 2, KICK); run(e, 110); expect(e.f[0].state).toBe('idle'); expect(e.f[1].hp).toBeLessThan(MAX_HP);
  });
  /** đạp hụt vì đối thủ đứng lệch hẳn sang bên */
  const missed = () => { const s = vs(3); s.f[1].z = 3; run(s, 2, KICK); s.f[1].x = -4; run(s, 90); expect(s.carts[0]?.phase).toBe('rest'); return s; };
  it('đạp hụt: đứng đánh tay không, yếu hơn, không gọi được chú tiểu', () => {
    const s = missed(); expect(s.isNeutral(s.f[0])).toBe(true); expect(s.f[0].afoot).toBe(true); expect(setOf(s.f[0]).P).toBe('jab'); expect(s.canSuper(0)).toBe(false);
    const hit = (g: Sim) => { g.f[1].x = g.f[0].x + 0.9; g.f[1].z = g.f[0].z; run(g, 30); const hp = g.f[1].hp; run(g, 2, { p: true }); run(g, 30); expect(g.last?.move).toBe('jab'); return hp - g.f[1].hp; };
    const lam = new Sim(false, ['lam', 'lam']); while (lam.phase !== 'fight') lam.step(I(), I());
    const weak = hit(s); expect(weak).toBeGreaterThan(0); expect(weak).toBeLessThan(hit(lam));
  });
  it('phải tới gần võng, ngồi + đấm mới nằm lại', () => {
    const s = missed(), q = s.carts[0]!; expect(s.canPick(s.f[0])).toBe(false); run(s, 2, { d: true, p: true }); run(s, 50); expect(s.f[0].afoot).toBe(true);
    s.f[0].x = q.x - 0.9; s.f[0].z = q.z; run(s, 1); expect(s.canPick(s.f[0])).toBe(true); run(s, 2, { d: true, p: true }); expect(s.f[0].state).toBe('pickup'); run(s, 40);
    expect(s.carts[0]).toBeNull(); expect(s.f[0].afoot).toBe(false); expect(setOf(s.f[0]).P).toBe('cane1'); expect(s.isNeutral(s.f[0])).toBe(true);
  });
  it('ngã hay đang leo mà bị đánh thì võng vẫn ở đó; sang hiệp mới lại nằm võng', () => {
    const s = missed(), q = s.carts[0]!; s.f[0].x = q.x - 0.9; s.f[0].z = q.z; run(s, 1); run(s, 2, { d: true, p: true }); expect(s.f[0].state).toBe('pickup');
    s.f[1].x = s.f[0].x - 0.9; s.f[1].z = s.f[0].z; s.f[1].face = Math.PI / 2; run(s, 2, {}, { p: true }); run(s, 60); expect(s.last?.move).toBe('jab'); expect(s.f[0].afoot).toBe(true);
    s.f[1].x = s.f[0].x - 0.9; s.f[1].z = s.f[0].z; run(s, 2, {}, { d: true, k: true }); run(s, 45); expect(['air', 'down']).toContain(s.f[0].state); run(s, 120); expect(s.f[0].hp).toBeLessThan(MAX_HP); expect(s.f[0].afoot).toBe(true); expect(s.carts[0]?.phase).toBe('rest');
    s.startRound(); expect(s.f[0].afoot).toBe(false); expect(s.carts).toEqual([null, null]);
  });
  it('đang đứng mà bị đánh thì võng đứng lại, ông không kẹt ở tư thế đứng', () => {
    for (const at of [10, 20, 26, 45, 70]) {
      const s = vs(3); s.f[1].z = 2; run(s, 2, KICK); run(s, at); expect(s.f[0].afoot).toBe(true);
      s.f[1].x = s.f[0].x + 0.95; s.f[1].z = s.f[0].z; s.f[1].face = -Math.PI / 2; for (let i = 0; i < 8 && s.f[1].state !== 'attack'; i++) run(s, 1, {}, { p: true });
      expect(s.f[1].state).toBe('attack'); s.f[1].x = s.f[0].x + 0.95; s.f[1].t = MOVES.jab.startup - 1; run(s, 2); expect(s.f[0].hp, `khung ${at}`).toBeLessThan(MAX_HP); run(s, 12);
      const gone = at >= 45; // võng đã lăn đi mà chưa trúng ai: coi như đạp hụt
      expect(s.carts[0]?.phase).toBe(gone ? 'rest' : undefined); run(s, 90); expect(s.f[0].afoot).toBe(gone); expect(s.isNeutral(s.f[0])).toBe(true);
    }
  });
  it('K+G: bấm lệch vài khung, đang giữ thủ, thêm P thành chiêu mạnh nhất đều đúng; người khác không bị ảnh hưởng', () => {
    const first = (seq: Partial<Input>[], who: CharId = 'ong') => { const s = new Sim(false, [who, 'lam']); while (s.phase !== 'fight') s.step(I(), I()); s.f[0].power = POWER.max; for (const i of seq) run(s, 1, i); run(s, 6, seq[seq.length - 1]); return s.f[0]; };
    const K = { k: true }, G = { g: true };
    expect(first([KICK]).move).toBe('cotK'); expect(first([K, K, KICK]).move).toBe('cotK'); expect(first([G, G, G, G, G, G, G, KICK]).move).toBe('cotK');
    expect(first([K, KICK, X]).state).toBe('call'); expect(first([KICK, X]).state).toBe('call');
    expect(first([{ d: true, r: true, k: true }]).move).toBe('caneS'); expect(first([G, KICK], 'lam').move).toBe('highK');
    const s = missed(); run(s, 2, KICK); run(s, 3); expect(s.f[0].move).toBe('stomp');
  });
  it('gậy với xa hơn tay đấm', () => {
    const s = vs(1.6); run(s, 2, { p: true }); run(s, 40); expect(s.last?.move).toBe('cane1');
    expect(MOVES.cane1.reach).toBeGreaterThan(MOVES.jab.reach);
  });
  it('gậy ông đập lưng mày: xoay lưng đối thủ lại, đủ năm gậy, đứng đâu cũng không rơi đài giữa chừng', () => {
    for (const [x, z] of [[0, 0], [4.2, 0], [-4.2, 0], [0, 4.9], [0, -4.9], [4.2, 4.9]]) for (const gap of [0.9, 1.3, 2.4]) {
      const s = vs(); s.f[0].x = x - gap / 2; s.f[1].x = x + gap / 2; for (const f of s.f) { f.z = z; f.x = Math.max(-RING, Math.min(RING, f.x)); }
      run(s, 2, S); let n = 0;
      for (let i = 0; i < 320 && s.phase === 'fight'; i++) {
        run(s, 1); const hit = s.events.filter(e => e.type === 'cane' && e.what === 'whack').length; n += hit;
        if (hit) { expect(Math.cos(s.f[1].face - s.f[0].face), 'đang quay lưng về phía ông').toBeGreaterThan(0.99); expect(s.f[1].state).toBe('thrown'); }
      }
      expect(n, `${x},${z} cách ${gap}`).toBe(LASH.hits + 1);
      if (s.overReason === null) { expect(s.f[1].hp).toBe(MAX_HP - MOVES.lash.damage); expect(s.f.every(f => s.isNeutral(f))).toBe(true); }
      else expect(s.overReason).toBe('ringout');
    }
  });
  it('gậy ông: đứng thủ thì đỡ được, ông bị hở; sắp hết máu thì chỉ gục ở cú ngã', () => {
    const g = vs(); run(g, 2, S, { g: true }); run(g, 50, {}, { g: true }); expect(g.f[1].hp).toBe(MAX_HP); expect(g.f[1].state).not.toBe('thrown'); expect(-MOVES.lash.onGuard).toBeGreaterThan(MOVES.upper.startup);
    const s = vs(); s.f[1].hp = 5; run(s, 2, S); for (let i = 0; i < 260 && s.phase === 'fight'; i++) run(s, 1);
    expect(s.overReason).toBe('ko'); expect(s.f[0].t).toBeGreaterThanOrEqual(LASH.out);
  });
  it('chú tiểu đánh túi bụi: đủ nhịp, đủ sát thương, đứng đâu cũng không kẹt', () => {
    for (const [x, z] of [[0, 0], [4.2, 0], [-4.2, 0], [0, 4.9], [0, -4.9], [4.2, 4.9]]) {
      const s = vs(); s.f[0].x = x - 0.7; s.f[1].x = x + 0.7; for (const f of s.f) f.z = z;
      called(s); let n = 0;
      for (let i = 0; i < 420 && s.phase === 'fight'; i++) { run(s, 1); n += s.events.filter(e => e.type === 'pound').length; for (const m of s.mob?.men ?? []) expect(Number.isFinite(m.x + m.y + m.z + m.face)).toBe(true); }
      expect(n, `${x},${z}`).toBe(MOB.beats + 1);
      if (s.overReason === null) { expect(s.f[1].hp).toBe(MAX_HP - MOVES.mob.damage); expect(s.mob).toBe(null); expect(s.f.every(f => s.isNeutral(f))).toBe(true); expect(Math.abs(s.f[0].x)).toBeLessThanOrEqual(RING); }
      else expect(s.overReason).toBe('ringout');
    }
  });
  it('bước ngang hoặc đứng thủ thì thoát, ngồi thủ thì không', () => {
    const u = vs(); called(u); run(u, 1, {}, { u: true }); run(u, 120); expect(u.f[1].hp).toBe(MAX_HP);
    const g = vs(); called(g); run(g, 120, {}, { g: true }); expect(g.f[1].hp).toBeGreaterThanOrEqual(MAX_HP - 10); expect(g.f[1].state).not.toBe('thrown');
    const d = vs(); called(d); run(d, 300, {}, { d: true, g: true }); expect(d.f[1].hp).toBeLessThanOrEqual(MAX_HP - MOVES.mob.damage);
  });
  it('chỉ gục ở cú chót; mỗi hiệp gọi một lần', () => {
    const s = vs(); s.f[1].hp = 5; called(s); for (let i = 0; i < 260 && s.phase === 'fight'; i++) run(s, 1);
    expect(s.overReason).toBe('ko'); expect(s.f[0].t).toBeGreaterThanOrEqual(MOB.last);
    const o = vs(); called(o); run(o, 420); expect(o.f[0].power).toBe(0); run(o, 2, X); run(o, 60); expect(o.mob).toBe(null);
  });
  it('bị đánh lúc đang gọi thì chú tiểu không lên', () => {
    const s = vs(1); run(s, 2, X, { p: true }); run(s, 60); expect(s.mob).toBe(null); expect(s.f[0].hp).toBeLessThan(MAX_HP);
  });

  it.each(['lam', 'som', 'tu', 'bay', 'kha', 'ken'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['ong', foe] : [foe, 'ong']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'ong')!.wins === 2) won++;
    }
    console.log(`Ông Nội thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 20000);
});
