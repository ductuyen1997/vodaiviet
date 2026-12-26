import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import { CHAR_IDS, CHARS, type CharId } from '../src/sim/chars';
import { MOVES, type MoveId } from '../src/sim/moves';
import { fingerprint, MAX_HP, NO_INPUT, POWER, RING, Sim, TRAM, type Input } from '../src/sim/sim';
import { onHorse, poseFor } from '../src/render/poses';

const none = { ...NO_INPUT }, X: Partial<Input> = { p: true, k: true, g: true };
function vs(gap = 2, foe: CharId = 'lam') {
  const s = new Sim(false, ['tuong', foe]); while (s.phase !== 'fight') s.step(none, none);
  s.f[0].x = -gap / 2; s.f[1].x = gap / 2; s.f[0].z = s.f[1].z = 0; s.f[0].power = POWER.max; return s;
}
const run = (s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}, see?: (s: Sim) => void) => { for (let i = 0; i < n; i++) { s.step({ ...none, ...a }, { ...none, ...b }); see?.(s); } };

describe('Tướng Quân', () => {
  it('ghì cương, ngựa hí, phi tới rồi đá hậu ba cú; tổng sát thương đúng bảng', () => {
    for (const gap of [1, 2, 3.5, 6]) {
      const s = vs(gap), order: string[] = []; run(s, 2, X); run(s, 260, {}, {}, q => { for (const e of q.events) if (e.type === 'steed') order.push(e.what); });
      expect(order, `cách ${gap}`).toEqual(['neigh', 'run', 'skid', ...Array(TRAM.hits + 1).fill('kick')]); expect(s.f[1].hp).toBe(MAX_HP - MOVES.tram.damage); expect(s.f[0].hp).toBe(MAX_HP);
    }
  });
  it.each(CHAR_IDS)('đá được cả %s, không ai rơi đài lúc đang bị đá', foe => {
    for (const [ax, az, bx, bz] of [[-1, 0, 1, 0], [4.9, 0, 3, 0], [-4.9, -4.9, -3.4, -3.4], [3, 4.9, 4.9, 4.9], [4.95, 0, 4.0, 0]]) {
      const s = vs(2, foe); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz }); run(s, 2, X); let kicks = 0;
      run(s, 200, {}, {}, q => { kicks += q.events.filter(e => e.type === 'steed' && e.what === 'kick').length; if (q.f[1].state === 'thrown') for (const f of q.f) expect(Math.max(Math.abs(f.x), Math.abs(f.z))).toBeLessThanOrEqual(RING); });
      expect(kicks, `${[ax, az, bx, bz]}`).toBe(3); expect(s.f[0].state).not.toBe('ringout');
    }
  });
  it('cần đầy năng lượng; thủ thì không mất máu; bước ngang thì ngựa phi qua rồi dừng trên đài', () => {
    const a = vs(); a.f[0].power = 100; run(a, 2, X); run(a, 6); expect(a.f[0].move).not.toBe('tram');
    const b = vs(); run(b, 2, X); run(b, 160, {}, { g: true }); expect(b.f[1].hp).toBe(MAX_HP); expect(b.last?.result).toBe('guard');
    const c = vs(3.5); run(c, 2, X); run(c, 50); run(c, 1, {}, { u: true }); let skid = 0; run(c, 120, {}, {}, q => { skid += q.events.filter(e => e.type === 'steed' && e.what === 'skid').length; });
    expect(c.f[1].hp).toBe(MAX_HP); expect(skid).toBe(1); expect(c.f[0].state).toBe('idle'); expect(Math.abs(c.f[0].x)).toBeLessThan(RING);
  });
  it('ăn đòn lúc ngựa đang chồm thì hỏng chiêu', () => { const s = vs(1.1); run(s, 2, X, {}); run(s, 2, {}, { p: true }); run(s, 40); expect(s.f[0].hp).toBeLessThan(MAX_HP); expect(s.f[1].hp).toBe(MAX_HP); });
  it.each([['ma1', { p: true }], ['maL', { d: true, p: true }], ['maT', { r: true, p: true }], ['maK', { k: true }], ['maJ', { u: true, k: true }], ['maS', { d: true, k: true }], ['maF', { r: true, k: true }], ['maB', { l: true, k: true }], ['maR', { k: true, g: true }], ['maX', { p: true, k: true }]] as [MoveId, Partial<Input>][])('%s đánh trúng', (id, input) => {
    const s = vs(1.25); run(s, 2, input); run(s, 60); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBeLessThan(MAX_HP);
  });
  it('quật trước và quăng qua mông ngựa', () => { for (const [input, id] of [[{ p: true, g: true }, 'throwF'], [{ l: true, p: true, g: true }, 'throwB']] as const) { const s = vs(1.1); run(s, 2, input); run(s, 90); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage); } });
  it('ai cũng tới gần đủ để đánh trúng', () => { for (const foe of CHAR_IDS) { const s = new Sim(false, [foe, 'tuong']); while (s.phase !== 'fight') s.step(none, none); run(s, 90, { r: true }); run(s, 2, { k: true }); run(s, 40); expect(s.f[1].hp, foe).toBeLessThan(MAX_HP); } });
  it('hình vẽ đủ số, bị quật thì rời yên, dậy thì lại lên ngựa', () => {
    const s = new Sim(false, ['tuong', 'ken']), a = new AI(s, 0, 2, 5), b = new AI(s, 1, 2, 9), seen = new Set<string>();
    for (let k = 0; k < 40000 && s.phase !== 'matchEnd'; k++) { s.step(a.next(), b.next()); const f = s.f[0], p = poseFor(f, k, s.f[1]); for (const v of Object.values(p)) for (const n of v) expect(Number.isFinite(n)).toBe(true); seen.add(f.state); if (onHorse(f)) expect(p.pel[1]).toBeGreaterThan(1); if (['down', 'thrown', 'air'].includes(f.state)) expect(onHorse(f)).toBe(false); }
    expect(seen.has('down')).toBe(true);
  }, 120000);
  it('hai máy cùng trận thì giống nhau, lưu rồi nạp lại cũng vậy', () => {
    const s = vs(3); run(s, 2, X); run(s, 60); const snap = s.save(); run(s, 100); const h = fingerprint(s.save()); s.load(snap); run(s, 100); expect(fingerprint(s.save())).toBe(h);
  });
  it.each(CHAR_IDS.filter(c => c !== 'tuong'))('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 240;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['tuong', foe] : [foe, 'tuong']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd'); if (s.f.find(f => f.char === 'tuong')!.wins === 2) won++;
    }
    console.log(`Tướng Quân thắng ${foe} ${won}/${n}`); expect(CHARS[foe]).toBeTruthy();
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
});
