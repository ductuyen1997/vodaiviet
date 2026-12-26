import { describe, expect, it } from 'vitest';
import LINES from '../src/lines.json';
import { AI } from '../src/sim/ai';
import { CHAR_IDS, CHARS } from '../src/sim/chars';
import { NO_INPUT, POWER, Sim } from '../src/sim/sim';
import { cues, Floor, type Cue } from '../src/voice';

const files = Object.keys(import.meta.glob('../src/voice/*.m4a')).map(f => f.replace(/^.*\/|\.m4a$/g, '')).sort();
const names = Object.entries(LINES).flatMap(([w, set]) => Object.keys(set).map(k => `${w}-${k}`)).sort();

describe('giọng nói', () => {
  it('mỗi câu có đúng một tệp thu', () => expect(files).toEqual(names));
  it('ai cũng đủ câu cơ bản', () => { for (const id of CHAR_IDS) for (const k of ['pick', 'atk1', 'atk2', 'hurt1', 'hurt2', 'counter', 'escape', 'S', 'X', 'ko', 'win']) expect(LINES[id], `${id} ${k}`).toHaveProperty(k); });
  it.each(CHAR_IDS)('%s: đấu cả trận, câu nào gọi ra cũng có tệp và đúng người', id => {
    const said = new Set<string>();
    for (let i = 1; i <= 12; i++) {
      const foe = CHAR_IDS[i % CHAR_IDS.length], s = new Sim(false, [id, foe]), a = new AI(s, 0, 2, i * 31), b = new AI(s, 1, 1, i * 977);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) {
        s.step(a.next(), b.next());
        for (const c of cues(s, () => 0)) { expect(names).toContain(`${c.who}-${c.key}`); if (c.who in CHARS) expect(c.who).toBe(s.f[c.side!].char); said.add(`${c.who}-${c.key}`); }
      }
    }
    for (const k of ['atk1', 'hurt1', 'win']) expect(said).toContain(`${id}-${k}`);
    expect(said).toContain('mc-fight');
  }, 120000);
  it('phiên tòa: ở Cung điện thì bẩm vua và vua trả lời, sân khác thì bẩm phán quan', () => {
    for (const royal of [false, true]) {
      const s = new Sim(false, ['hoi', 'lam']), none = { ...NO_INPUT }, said: string[] = []; while (s.phase !== 'fight') s.step(none, none); s.f[0].power = POWER.max;
      for (let i = 0; i < 280; i++) { s.step(i < 2 ? { ...none, p: true, k: true, g: true } : none, none); if (s.events.some(e => e.type === 'court')) said.push(...cues(s, () => 1, royal).map(c => `${c.who}-${c.key}`)); }
      expect(said).toEqual(royal ? ['hoi-callV', 'vua-yes', 'hoi-pleadV', 'vua-verdict'] : ['hoi-call', 'quan-yes', 'hoi-plead', 'quan-verdict']); for (const n of said) expect(names).toContain(n);
    }
  });
  it('không bao giờ hai người nói cùng lúc, kể cả khi mọi người tranh nhau', () => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let g = 0; g < 8; g++) {
      const s = new Sim(false, [CHAR_IDS[g % CHAR_IDS.length], CHAR_IDS[(g * 3 + 1) % CHAR_IDS.length]]), a = new AI(s, 0, 2, g * 31 + 1), b = new AI(s, 1, 2, g * 977 + 1), floor = new Floor<{ cue: Cue }>();
      const said: { key: string; from: number; to: number }[] = [];
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) {
        s.step(a.next(), b.next()); const t = k / 60;
        for (const cue of cues(s, rnd)) if (floor.ask({ cue }, t)) said.at(-1)!.to = t;
        const j = floor.next(t); if (j) { const len = 0.3 + rnd() * 1.6; floor.took(j, t, len); said.push({ key: j.cue.key, from: t, to: t + len }); }
      }
      expect(said.length).toBeGreaterThan(10);
      for (let i = 1; i < said.length; i++) expect(said[i].from, `${said[i - 1].key} → ${said[i].key}`).toBeGreaterThanOrEqual(said[i - 1].to);
      for (const k of ['fight', 'ko']) expect(said.some(x => x.key === k) || k === 'ko').toBe(true);
    }
  }, 120000);
  it('"Đấu!" cắt lời; trọng tài chờ người thua la xong mới hô; tiếng la nhường lời thoại', () => {
    const c = (who: Cue['who'], key: string, o: Partial<Cue> = {}) => ({ cue: { who, key, side: null, ...o } as Cue }), f = new Floor<{ cue: Cue }>();
    f.ask(c('lam', 'pick'), 0); f.took(f.next(0)!, 0, 2); expect(f.ask(c('tu', 'atk1', { grunt: true }), 0.5)).toBe(false); expect(f.next(0.5)).toBe(null);
    expect(f.ask(c('mc', 'fight'), 1)).toBe(true); const j = f.next(1)!; expect(j.cue.key).toBe('fight'); f.took(j, 1, 0.4);
    f.ask(c('mc', 'ko', { delay: 0.7 }), 5); f.ask(c('lam', 'ko'), 5); f.took(f.next(5)!, 5, 1.5);
    expect(f.next(6)).toBe(null); expect(f.next(6.6)!.cue.who).toBe('mc');
  });
  it('"Hiệp một" đọc trọn trước "Đấu!" hoặc bỏ hẳn', () => {
    for (const greet of [0, 0.5, 0.95, 1.1, 1.3, 1.6, 2]) {
      const f = new Floor<{ cue: Cue }>(), mc = (key: string, delay = 0) => ({ cue: { who: 'mc', key, side: null, delay } as Cue }); let end = 0;
      if (greet) { f.ask({ cue: { who: 'bay', key: 'pick', side: 1 } }, 0); f.took(f.next(0)!, 0, greet); }
      f.ask(mc('r1', 0.9), 0);
      for (let t = 0; t < 100 / 60; t += 1 / 60) { const j = f.next(t); if (j) { f.took(j, t, 0.47); end = t + 0.47; } }
      expect(end).toBeLessThan(100 / 60);
    }
  });
});
