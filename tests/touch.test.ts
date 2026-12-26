import { describe, expect, it } from 'vitest';
import { NO_INPUT, Sim } from '../src/sim/sim';
import { Sit, stick } from '../src/stick';

const at = (deg: number, far = 50) => { const r = (deg * Math.PI) / 180, i = stick(Math.cos(r) * far, -Math.sin(r) * far, 14); return (['u', 'd', 'l', 'r'] as const).filter(k => i[k]).join(''); };
describe('cần hướng cảm ứng', () => {
  it('ra đúng hướng; chéo lên chỉ là lên hoặc ngang, chéo xuống là hai hướng', () => {
    expect([0, 90, 180, 270].map(a => at(a))).toEqual(['r', 'u', 'l', 'd']);
    expect([315, 225].map(a => at(a))).toEqual(['dr', 'dl']);
    expect([30, 60, 120, 150].map(a => at(a))).toEqual(['r', 'u', 'u', 'l']);
    expect(at(0, 8)).toBe('');
    for (let a = 0; a < 360; a++) expect(['r', 'u', 'l', 'd', 'dr', 'dl'], `${a}°`).toContain(at(a));
  });
  it('chạm hai lần vào mép phải là lao tới; gạt trái sang phải rồi đấm vẫn là đòn tới', () => {
    const s = new Sim(true, ['tu', 'lam']), run = (n: number, i = NO_INPUT) => { for (let k = 0; k < n; k++) s.step(i, NO_INPUT); }, R = stick(50, 4, 14), L = stick(-50, 4, 14);
    s.f[0].x = -2.5; s.f[1].x = 2.5; run(30); run(4, R); run(4); run(2, R); expect(s.f[0].state).toBe('dash');
    run(60); run(4, L); run(1); run(3, R); run(2, { ...R, p: true }); expect(s.f[0].move).toBe('lunge');
  });
});

describe('nút Thiền', () => {
  const play = (hold: number, n: number, before = 0) => {
    const s = new Sim(false, ['lam', 'som']), b = new Sit(), seen = new Set<string>(); while (s.phase !== 'fight') s.step(NO_INPUT, NO_INPUT);
    s.f[0].x = -2.5; s.f[1].x = 2.5; for (let k = 0; k < before; k++) s.step({ ...NO_INPUT, p: k < 2 }, NO_INPUT);
    b.press(); const p0 = s.f[0].power;
    for (let k = 0; k < n; k++) { if (k === hold) b.lift(); s.step({ ...NO_INPUT, d: b.down ?? false }, NO_INPUT); b.tick(s.f[0].state === 'zen'); seen.add(s.f[0].state); }
    return { s, seen, got: s.f[0].power - p0 };
  };
  it('giữ thì ngồi và tích năng lượng, thả thì đứng dậy', () => {
    const { s, seen, got } = play(120, 121); expect(seen.has('zen')).toBe(true); expect(s.f[0].state).toBe('zen'); expect(got).toBeGreaterThan(200); expect(play(120, 160).s.f[0].state).toBe('idle');
  });
  it('chạm nhanh không thành bước ngang', () => { const { s, seen } = play(3, 60); expect(seen.has('zen')).toBe(true); expect(seen.has('step')).toBe(false); expect(s.f[0].state).toBe('idle'); });
  it('bấm lúc đang ra đòn thì xong đòn vẫn ngồi được', () => { expect(play(200, 150, 4).s.f[0].state).toBe('zen'); });
});
