import { describe, expect, it } from 'vitest';
import { poseFor } from '../src/render/poses';
import { AI } from '../src/sim/ai';
import { CHAR_IDS, type CharId } from '../src/sim/chars';
import { MOVES, type MoveId } from '../src/sim/moves';
import { BOT, DDOS, MAX_HP, NO_INPUT, POWER, RING, Sim, type Input } from '../src/sim/sim';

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
  }, 120000);
});

describe('Anh IT mời ly cà phê nóng', () => {
  const KG = { k: true, g: true };
  const go = (gap: number, foe: Partial<Input> = {}, who: CharId = 'lam') => {
    const s = new Sim(false, ['dev', who]); while (s.phase !== 'fight') s.step(I(), I()); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; const said: string[] = [];
    for (let i = 0; i < 170 && s.phase === 'fight'; i++) { s.step(I(i < 2 ? KG : {}), I(foe)); for (const e of s.events) if (e.type === 'coffee') said.push(e.what); expect(Object.values(poseFor(s.f[0], i, s.f[1])).flat().every(Number.isFinite)).toBe(true); }
    return { s, said };
  };
  it('mời rồi hất cà phê: mất máu và bẩn áo; Anh IT vẫn đứng', () => {
    for (const who of CHAR_IDS) { const { s, said } = go(1.4, {}, who); expect(said, who).toEqual(['offer', 'toss', 'stain']); expect(s.f[1].hp).toBe(MAX_HP - MOVES.coffee.damage); expect(s.f.map(f => f.stain)).toEqual([false, true]); expect(s.f[0].hp).toBe(MAX_HP); expect(s.f.every(f => s.isNeutral(f))).toBe(true); }
  });
  it('đứng thủ thì che được, không bẩn; ngồi thủ thì vẫn dính; đứng xa thì hụt', () => {
    expect(go(1.4, { g: true }).s.f[1]).toMatchObject({ hp: MAX_HP, stain: false }); expect(go(1.4, { g: true, d: true }).s.f[1].stain).toBe(true);
    expect(go(2.3).said).toEqual(['offer', 'toss', 'stain']); // hất xa hơn tầm chân
    const far = go(3.2); expect(far.said).toEqual(['offer', 'toss']); expect(far.s.f[1]).toMatchObject({ hp: MAX_HP, stain: false });
  });
  it('mất máu lúc cà phê bay tới chứ không phải lúc vung tay; Anh IT không ngã, không bị tính là nằm thấp', () => {
    for (const gap of [0.8, 1.4, 2.2]) { const s = vs(gap); run(s, 2, KG); let slip = 0, burn = 0; for (let i = 0; i < 80 && !burn; i++) { run(s, 1); if (s.events.some(e => e.type === 'coffee' && e.what === 'toss')) slip = i; if (s.f[1].hp < MAX_HP) burn = i; } expect(burn - slip, `cách ${gap}`).toBeGreaterThanOrEqual(6); for (let i = 0; i < 50; i++) { run(s, 1); expect(s.f[0].low || s.f[0].state === 'down').toBe(false); } }
  });
  it('vết bẩn còn sang hiệp sau, trận mới thì áo sạch; tua lại trạng thái vẫn giữ', () => {
    const { s } = go(1.4), snap = s.save(); s.f[1].stain = false; s.load(snap); expect(s.f[1].stain).toBe(true);
    s.f[1].hp = 0; const r = s.round; for (let i = 0; i < 900 && !(s.round > r && s.phase === 'fight'); i++) run(s, 1); expect(s.round).toBe(r + 1); expect(s.f.map(f => f.stain)).toEqual([false, true]);
    expect(new Sim(false, ['dev', 'lam']).f[1].stain).toBe(false);
  });
  it('đang mời mà bị đánh thì chưa kịp hất', () => {
    const s = vs(1); run(s, 2, KG); run(s, 10); run(s, 2, {}, { p: true }); run(s, 60); expect(s.f[0].hp).toBeLessThan(MAX_HP); expect(s.f[1].stain).toBe(false);
  });
});

describe('Anh IT tấn công DDoS', () => {
  const PG = { p: true, g: true }, S = MOVES.ddos.startup;
  const at = (gap: number, who: CharId = 'lam') => { const s = new Sim(false, ['dev', who]); while (s.phase !== 'fight') s.step(I(), I()); s.f[0].x = -gap / 2; s.f[1].x = gap / 2; s.f[0].power = POWER.max / 2; return s; };
  const frozen = (gap = 2, who: CharId = 'lam', foe: Partial<Input> = {}) => { const s = at(gap, who); run(s, 2, PG, foe); for (let i = 0; i < 70 && s.f[1].state !== 'lag'; i++) run(s, 1, {}, foe); return s; };
  it('gần hay xa, đang đứng, ngồi hay thủ đều mất kết nối đúng 4 giây, bấm gì cũng không được; tốn 40% năng lượng', () => {
    for (const who of CHAR_IDS) for (const foe of [{}, { g: true }, { d: true }]) {
      const s = frozen(who === 'tu' ? 4 : 2, who, foe), o = s.f[1]; expect(o.state, who).toBe('lag'); expect(s.f[0].power).toBe(POWER.max / 2 - DDOS.cost);
      const x = o.x; let n = 0; while (o.state === 'lag' && n < 400) { run(s, 1, {}, n % 9 < 4 ? { p: true, r: true } : { k: true, u: true }); n++; if (o.state === 'lag') expect([o.x, o.hp]).toEqual([x, MAX_HP]); }
      expect(n).toBeGreaterThanOrEqual(238); expect(n).toBeLessThanOrEqual(241); run(s, 60); expect(s.isNeutral(o) || s.f[1].state === 'attack', who).toBe(true);
    }
  });
  it('đứng hình thì ăn đòn mà không ngã, không văng: đấm đá, đập bàn phím, quật, cà phê', () => {
    for (const input of [{ p: true }, { p: true, k: true }, { d: true, r: true, p: true }, { k: true }, { k: true, g: true }, { l: true, p: true, g: true }] as Partial<Input>[]) {
      const s = frozen(1), o = s.f[1], x = o.x; s.f[0].power = 0; const states = new Set<string>(); run(s, 24); run(s, 2, input);
      for (let i = 0; i < 90; i++) { run(s, 1); states.add(o.state); } expect([...states], JSON.stringify(input)).toEqual(['lag']); expect(o.hp).toBeLessThan(MAX_HP); expect(o.x).toBe(x);
    }
  });
  it('đánh liên tục 4 giây cũng không hạ được người đầy máu; hết máu thì mới gục', () => {
    for (const input of [{ p: true }, { p: true, k: true }, { k: true }, { d: true, r: true, p: true }] as Partial<Input>[]) { const s = frozen(1); for (let i = 0; i < 400 && s.f[1].state === 'lag'; i++) run(s, 1, i % 6 < 2 ? input : {}); expect(s.f[1].hp, JSON.stringify(input)).toBeGreaterThan(MAX_HP * 0.35); expect(s.f[1].hp).toBeLessThan(MAX_HP * 0.8); }
    const s = frozen(1); s.f[1].hp = 5; run(s, 24); run(s, 2, { p: true }); run(s, 60); expect(s.phase).toBe('over'); expect(s.winner).toBe(0); run(s, 40); expect(s.f[1].state).toBe('down');
  });
  it('bước ngang lúc gói tin bay thì né được; đánh trúng lúc đang gõ thì chiêu bị ngắt', () => {
    for (const gap of [1.6, 3, 5]) { const s = at(gap); run(s, 2, PG); while (s.f[0].t < S - DDOS.lock + 1) run(s, 1); run(s, 2, {}, { u: true }); run(s, 40); expect(s.f[1].state, `${gap}`).not.toBe('lag'); }
    const s = at(1.1); run(s, 2, PG); run(s, 8); run(s, 2, {}, { p: true }); for (let i = 0; i < 80; i++) { run(s, 1); expect(s.f[1].state).not.toBe('lag'); } expect(s.f[0].hp).toBeLessThan(MAX_HP);
  });
  it('thiếu năng lượng thì P+G vẫn là quật; robot bắn người đứng hình cũng không ngã; tua lại cho cùng kết quả', () => {
    const s = at(0.9); s.f[0].power = DDOS.cost - 60; run(s, 2, PG); run(s, 16); expect(s.last?.move ?? s.f[0].move).toBe('throwF'); expect(s.f[1].state).toBe('thrown');
    const q = frozen(3); run(q, 30); const snap = q.save(), play = () => { for (let i = 0; i < 120; i++) run(q, 1, i % 20 < 2 ? { p: true } : { r: true }); return JSON.stringify(q.save()); }; const one = play(); q.load(snap); expect(play()).toBe(one);
    const b = frozen(3); run(b, 26); b.f[0].power = POWER.max; b.f[1].t = -2000; run(b, 2, X); const seen = new Set<string>(); for (let i = 0; i < 500; i++) { run(b, 1); seen.add(b.f[1].state); } expect([...seen]).toEqual(['lag']); expect(b.f[1].hp).toBe(MAX_HP - MOVES.bot.damage);
  });
});
