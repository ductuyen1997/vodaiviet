import { expect, it } from 'vitest';
import { TRACKS } from '../src/score';

for (const [id, t] of Object.entries(TRACKS)) {
  it(`${id}: đủ ô nhịp chẵn để lặp liền mạch`, () => {
    expect(t.steps.length % (16 * 8)).toBe(0);
    expect(t.steps[0].length).toBeGreaterThan(0);
  });
  it(`${id}: ô nhịp nào cũng có trống, kể cả khi chưa gay cấn`, () => {
    for (let b = 0; b < t.steps.length; b += 16)
      expect(t.steps.slice(b, b + 16).flat().some(n => !n.tense && ['dai', 'cai', 'con'].includes(n.inst)), `ô ${b / 16 + 1}`).toBe(true);
  });
}
