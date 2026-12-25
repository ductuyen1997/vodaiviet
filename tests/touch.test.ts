import { describe, expect, it } from 'vitest';
import { NO_INPUT, Sim } from '../src/sim/sim';
import { stick } from '../src/stick';

const at = (deg: number, far = 50) => { const r = (deg * Math.PI) / 180, i = stick(Math.cos(r) * far, -Math.sin(r) * far, 14); return (['u', 'd', 'l', 'r'] as const).filter(k => i[k]).join(''); };
describe('cần hướng cảm ứng', () => {
  it('ra đúng hướng; chéo lên chỉ là lên hoặc ngang, chéo xuống là hai hướng', () => {
    expect([0, 90, 180, 270].map(a => at(a))).toEqual(['r', 'u', 'l', 'd']);
    expect([315, 225].map(a => at(a))).toEqual(['dr', 'dl']);
    expect([30, 60, 120, 150].map(a => at(a))).toEqual(['r', 'u', 'u', 'l']);
    expect(at(0, 8)).toBe('');
    for (let a = 0; a < 360; a++) expect(['r', 'u', 'l', 'd', 'dr', 'dl'], `${a}°`).toContain(at(a));
  });
  it('chạm hai lần vào mép phải là lao tới, gạt trái sang phải rồi đấm ra đòn lùi tới', () => {
    const s = new Sim(true, ['tu', 'lam']), run = (n: number, i = NO_INPUT) => { for (let k = 0; k < n; k++) s.step(i, NO_INPUT); }, R = stick(50, 4, 14), L = stick(-50, 4, 14);
    s.f[0].x = -2.5; s.f[1].x = 2.5; run(30); run(4, R); run(4); run(2, R); expect(s.f[0].state).toBe('dash');
    run(60); run(4, L); run(1); run(3, R); run(2, { ...R, p: true }); expect(s.f[0].move).toBe('hurl');
  });
});
