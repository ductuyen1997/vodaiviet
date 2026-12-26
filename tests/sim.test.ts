import { describe, expect, it } from 'vitest';
import { AI } from '../src/sim/ai';
import type { CharId } from '../src/sim/chars';
import { MOVES, total, type MoveId } from '../src/sim/moves';
import { CLIMB, CLINCH, JOLT, MAX_HP, NO_INPUT, POWER, RING, SCISSOR, SCISSOR_ARM, Sim, SQUAD, type Input } from '../src/sim/sim';

const I = (o: Partial<Input> = {}): Input => ({ ...NO_INPUT, ...o });

/** hai võ sĩ sát nhau, P1 bên trái, sẵn sàng đánh */
function ready(gap = 1, chars: [CharId, CharId] = ['lam', 'som']) {
  const s = new Sim(false, chars);
  while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
  s.f[0].x = -gap / 2; s.f[1].x = gap / 2;
  return s;
}
function run(s: Sim, n: number, a: Partial<Input> = {}, b: Partial<Input> = {}) {
  for (let i = 0; i < n; i++) s.step(I(a), I(b));
}
/** P1 bấm một lần rồi thả, P2 giữ nguyên */
function tap(s: Sim, a: Partial<Input>, b: Partial<Input> = {}, after = 40) {
  run(s, 2, {}, b); run(s, 2, a, b); run(s, after, {}, b);
}

const CMDS: [MoveId, Partial<Input>][] = [
  ['jab', { p: true }], ['elbow', { r: true, p: true }], ['lowP', { d: true, p: true }],
  ['upper', { d: true, r: true, p: true }], ['highK', { k: true }], ['sideK', { r: true, k: true }],
  ['spinK', { l: true, k: true }], ['sweep', { d: true, k: true }], ['flyK', { u: true, k: true }],
];

describe('đòn đánh', () => {
  it.each(CMDS)('%s: lệnh ra đúng đòn, trúng và trừ máu', (id, input) => {
    const s = ready(); tap(s, input);
    expect(s.last?.move).toBe(id);
    expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage);
  });

  it.each(CMDS)('%s: đỡ đúng thế thì không mất máu, sai thế thì trúng', (id, input) => {
    const low = MOVES[id].height === 'low';
    const ok = ready(); tap(ok, input, { g: true, d: low });
    expect(ok.f[1].hp).toBe(MAX_HP);
    if (MOVES[id].height === 'high') return; // ngồi thì đòn cao hụt, xét riêng
    const bad = ready(); tap(bad, input, { g: true, d: !low });
    expect(bad.f[1].hp).toBeLessThan(MAX_HP);
  });

  it('đòn cao đánh hụt người ngồi', () => {
    const s = ready(); tap(s, { p: true }, { d: true });
    expect(s.last).toBeNull();
  });

  it('lợi thế khung thực tế khớp bảng đòn', () => {
    for (const [cmd, guard, want] of [
      [{ p: true }, false, MOVES.jab.onHit], [{ p: true }, true, MOVES.jab.onGuard],
      [{ r: true, p: true }, false, MOVES.elbow.onHit], [{ r: true, p: true }, true, MOVES.elbow.onGuard],
    ] as const) {
      const s = ready();
      run(s, 1, cmd, { g: guard });
      let freeA = 0, freeB = 0;
      for (let i = 1; i < 90 && !(freeA && freeB); i++) {
        run(s, 1, {}, { g: guard });
        if (!s.last) continue;
        if (!freeA && s.isNeutral(s.f[0])) freeA = i;
        if (!freeB && s.isNeutral(s.f[1])) freeB = i;
      }
      expect(freeB - freeA).toBe(want);
    }
  });

  it('P P K nối thành chuỗi và trúng cả ba', () => {
    const s = ready();
    const moves = new Set<string>();
    for (let i = 0; i < 120; i++) {
      s.step(I({ p: i === 0 || i === 10, k: i === 34 }), I());
      if (s.f[0].move) moves.add(s.f[0].move);
    }
    expect([...moves]).toEqual(['jab', 'cross', 'finishK']);
    expect(s.f[1].hp).toBeLessThanOrEqual(MAX_HP - 10 - 12 - 15);
  });

  it('móc lên hất tung rồi đánh tiếp được trên không', () => {
    const s = ready();
    let air = false;
    for (let i = 0; i < 120; i++) {
      s.step(I(i === 0 ? { d: true, r: true, p: true } : { p: i % 12 === 0 }), I());
      if (s.last?.result === 'air') air = true;
    }
    expect(air).toBe(true);
  });
});

describe('phản đòn, vật, bước ngang', () => {
  it('đánh trúng lúc đối thủ ra đòn là phản đòn, sát thương cao hơn', () => {
    const s = ready();
    run(s, 1, { p: true }, { k: true }); run(s, 20);
    expect(s.last?.result).toBe('counter');
    expect(s.f[1].hp).toBeLessThan(MAX_HP - MOVES.jab.damage);
  });

  it('vật thắng thủ', () => {
    const s = ready(0.9); tap(s, { p: true, g: true }, { g: true }, 80);
    expect(s.f[1].hp).toBe(MAX_HP - MOVES.throwF.damage);
  });

  it('đòn đánh thắng vật', () => {
    const s = ready(0.9);
    run(s, 2, { p: true, g: true }, { p: true }); run(s, 30);
    expect(s.f[0].hp).toBeLessThan(MAX_HP);
    expect(s.f[1].hp).toBe(MAX_HP);
  });

  it('gỡ vật phải đúng hướng', () => {
    const attempt = (atk: Partial<Input>, esc: Partial<Input>) => {
      const s = ready(0.9);
      run(s, 2, atk);
      for (let i = 0; i < 90; i++) s.step(I(), I(s.f[1].state === 'thrown' && s.f[0].t === 3 ? esc : {}));
      return s.f[1].hp;
    };
    const front = { p: true, g: true }, back = { l: true, p: true, g: true };
    expect(attempt(front, { p: true, g: true })).toBe(MAX_HP);
    expect(attempt(front, { l: true, p: true, g: true })).toBeLessThan(MAX_HP);
    expect(attempt(back, { l: true, p: true, g: true })).toBe(MAX_HP);
    expect(attempt(back, { p: true, g: true })).toBeLessThan(MAX_HP);
  });

  it('bước ngang né đòn thẳng nhưng thua đòn vòng', () => {
    const linear = ready(1.1); run(linear, 1, { r: true, k: true }, { u: true }); run(linear, 40);
    expect(linear.f[1].hp).toBe(MAX_HP);
    const round = ready(1.1); run(round, 1, { l: true, k: true }, { u: true }); run(round, 40);
    expect(round.f[1].hp).toBeLessThan(MAX_HP);
  });
});

describe('tuyệt chiêu đạp ống đồng', () => {
  const S = { p: true, k: true };
  it('P+K: đạp trúng cẳng chân, ngã; đứng thủ không đỡ được, ngồi thủ thì đỡ, bước ngang thì né', () => {
    for (const def of [{}, { g: true }]) { const s = ready(1.5); tap(s, S, def, 100); expect(s.last?.move).toBe('shinK'); expect(s.f[1].hp).toBe(MAX_HP - MOVES.shinK.damage); }
    const g = ready(1.5); tap(g, S, { g: true, d: true }, 100); expect(g.f[1].hp).toBe(MAX_HP); expect(g.last?.result).toBe('guard');
    const u = ready(1.5); run(u, 14, S); run(u, 1, {}, { u: true }); run(u, 90); expect(u.f[1].hp).toBe(MAX_HP);
    expect(MOVES.shinK.damage).toBeLessThan(MOVES.scissor.damage);
  });
});

describe('tuyệt chiêu kẹp cổ', () => {
  const S = { p: true, k: true, g: true };
  it('quật ngã rồi tự đấm bồi đúng một cú khi đối thủ còn nằm; bấm dậy sớm cũng không thoát; mỗi hiệp một lần', () => {
    for (const [x, z] of [[0, 0], [-4, 3], [3, -4]]) {
      const s = ready(1.5); for (const f of s.f) { f.x += x; f.z += z; }
      const pounds: string[] = []; run(s, 2, S);
      for (let i = 0; i < 260; i++) { s.step(I(), I({ g: i % 4 < 2, p: i % 6 === 0 && s.f[1].state === 'down' })); for (const e of s.events) if (e.type === 'pound') pounds.push(s.f[1].state); if (s.f[0].t === SCISSOR.punch - 1 && s.f[0].state === 'throwing') expect(s.f[1].hp).toBe(MAX_HP - MOVES.scissor.damage + SCISSOR.extra); }
      expect(pounds, `${x},${z}`).toEqual(['down']); expect(s.f[1].hp).toBe(MAX_HP - MOVES.scissor.damage); expect(s.f[0].power).toBe(0);
    }
  });
  it('trúng người đứng: quật ngã, cả hai trở lại bình thường', () => {
    const s = ready(1.5); tap(s, S, {}, 170);
    expect(s.last).toMatchObject({ move: 'scissor', result: 'throw' });
    expect(s.f[1].hp).toBe(MAX_HP - MOVES.scissor.damage);
    expect(s.f[0].y).toBe(0);
    run(s, 80);
    expect(s.f.every(f => s.isNeutral(f))).toBe(true);
  });
  it('bấm lệch nhau 2 khung vẫn ra', () => {
    for (const [a, b] of [[{ p: true }, S], [{ k: true }, S], [{ p: true, k: true }, S]]) {
      const s = ready(1.5); run(s, 2, a); run(s, 2, b); run(s, 90);
      expect(s.last?.move).toBe('scissor');
    }
  });
  it('bị khắc chế bởi thủ đứng, ngồi và bước ngang; bị đỡ thì hở nhiều', () => {
    for (const d of [{ g: true }, { d: true }]) { const s = ready(1.5); tap(s, S, d, 100); expect(s.f[1].hp).toBe(MAX_HP); }
    const s = ready(1.5); run(s, 14, S); run(s, 1, {}, { u: true }); run(s, 90);
    expect(s.f[1].hp).toBe(MAX_HP);
    expect(-MOVES.scissor.onGuard).toBeGreaterThan(MOVES.upper.startup);
  });
  it('hai người cùng tung thì không ai bị kẹt', () => {
    const s = ready(2, ['lam', 'lam']); run(s, 2, S, S); run(s, 200);
    expect(s.f.every(f => s.isNeutral(f))).toBe(true);
    expect(s.f[0].hp).toBe(s.f[1].hp);
  });
  it('sát mép: cổ bị khóa nên không văng thẳng ra, nhưng thân đổ ngang qua mép thì rơi', () => {
    const s = ready(); s.f[0].x = RING - 1.7; s.f[1].x = RING - 0.3;
    tap(s, S, {}, 170);
    expect(s.overReason).toBe(null); expect(s.f[1].hp).toBe(MAX_HP - MOVES.scissor.damage);
    const e = ready(1.5); for (const f of e.f) f.z = -RING + 0.3;
    tap(e, S, {}, 110);
    expect(e.overReason).toBe('ringout');
  });
  it('hai chân khóa cổ từ lúc vật tới hết cú đấm: người đánh ở yên sát cổ đối thủ', () => {
    const s = ready(1.5); run(s, 2, S); let n = 0;
    for (let i = 0; i < 170; i++) {
      run(s, 1); const [a, o] = s.f;
      if (a.state !== 'throwing' || o.state !== 'down' || a.t > SCISSOR.release) continue;
      n++; expect(Math.hypot(o.x - Math.sin(o.face) * SCISSOR_ARM - a.x, o.z - Math.cos(o.face) * SCISSOR_ARM - a.z)).toBeLessThan(0.75);
    }
    expect(n).toBeGreaterThan(40);
  });
});

describe('Tú Phố', () => {
  const vs = (gap: number) => {
    const s = new Sim(false, ['tu', 'lam']);
    while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
    s.f[0].x = -gap / 2; s.f[1].x = gap / 2;
    return s;
  };
  const cmds: [MoveId, Partial<Input>][] = [
    ['thrust', { p: true }], ['lunge', { r: true, p: true }], ['poke', { d: true, p: true }], ['poleUp', { d: true, r: true, p: true }],
    ['stomp', { k: true }], ['poleSpin', { l: true, k: true }], ['poleSweep', { d: true, k: true }], ['rush', { p: true, k: true }],
  ];
  it.each(cmds)('%s: ra đúng đòn, trúng, và đỡ được', (id, input) => {
    const s = vs(1.2); tap(s, input, {}, 70);
    expect(s.last?.move).toBe(id);
    expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage);
    const g = vs(1.2); tap(g, input, { g: true, d: MOVES[id].height === 'low' }, 70);
    expect(g.f[1].hp).toBe(MAX_HP);
  });
  describe('gọi Exciter', () => {
    const X = { p: true, k: true, g: true };
    const call = (gap = 1.8, foe: (s: Sim) => Partial<Input> = () => ({})) => {
      const s = vs(gap), seen = new Set<string>(), time = s.timer;
      let maxR = 0, sweep = 0, last: number | null = null, frozen = 0, used = 0;
      for (let i = 0; i < 1200 && (i < 60 || s.bike || !s.isNeutral(s.f[0])); i++) {
        s.step(I(i < 2 ? X : {}), I(foe(s))); used++;
        if (s.bike) {
          seen.add(s.bike.phase); if (s.cutscene) frozen++;
          if (s.bike.phase === 'lap') {
            const r = Math.hypot(s.bike.x, s.bike.z), a = Math.atan2(s.bike.z, s.bike.x); maxR = Math.max(maxR, r);
            if (r > 11.5) { if (last !== null) sweep += Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last))); last = a; }
            if (r > 8 && r < 11) expect(Math.abs(s.bike.x)).toBeLessThan(1.6); // chỉ băng qua khán giả ở lối cổng
          }
        }
        for (const f of s.f) if (![f.x, f.y, f.z, f.face].every(Number.isFinite)) throw new Error('NaN');
      }
      return { s, seen, maxR, sweep, frozen, used, lost: time - s.timer };
    };
    it('đủ các chặng, chạy gần trọn vòng ngoài khán đài rồi tông trúng người đứng yên', () => {
      const r = call();
      expect([...r.seen]).toEqual(['arrive', 'mount', 'lap', 'horn', 'charge']);
      expect(r.sweep).toBeGreaterThan(Math.PI * 1.6);
      expect(r.maxR).toBeLessThan(13.6);
      expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.ride.damage);
      expect(r.s.dist()).toBeGreaterThan(1); // không đáp xuống ngay trên người đối thủ
      expect(r.s.f[0].state).toBe('idle'); expect(r.s.f[0].y).toBe(0);
      expect(r.lost).toBeLessThan(r.used - r.frozen + 3); // đồng hồ đứng khi chiếu cảnh chạy xe
      console.log(`Cảnh chạy xe dài ${(r.frozen / 60).toFixed(1)} giây`);
    });
    it('bước ngang đúng lúc thì né được', () => {
      const r = call(1.8, s => ({ u: s.bike?.phase === 'charge' && s.bike.target - s.bike.s < 5 }));
      expect(r.s.f[1].hp).toBe(MAX_HP);
    });
    it('đấm trúng lúc đang huýt sáo thì xe không tới', () => {
      const s = vs(1); run(s, 2, X); run(s, 2, {}, { p: true }); run(s, 60);
      expect(s.bike).toBeNull(); expect(s.f[0].hp).toBeLessThan(MAX_HP);
    });
    it('mỗi hiệp một lần; bấm lệch vài khung vẫn ra; Lam không gọi được', () => {
      const s = vs(1.8); run(s, 1, { p: true }); run(s, 2, { p: true, k: true }); run(s, 2, X); run(s, 3);
      expect(s.f[0].state).toBe('call'); expect(s.f[0].power).toBe(0);
      const l = ready(1.8); run(l, 2, X); run(l, 4);
      expect(l.f[0].state).not.toBe('call');
    });
    it('đứng ở góc hay mép nào cũng chạy trọn chiêu và xuống xe trong đài', () => {
      for (const [ax, az, bx, bz] of [[-4.8, -4.8, 4.8, 4.8], [4.8, 4.8, 3.5, 4.8], [0, 4.9, 0, -4.9], [-4.9, 0, -3.5, 0], [4.9, -4.9, 4.9, -3]]) {
        const s = vs(1); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz });
        run(s, 2, X);
        let n = 0; while (n++ < 1200 && (n < 60 || s.bike)) s.step(I(), I());
        expect(s.bike).toBeNull(); expect(s.f[0].state).not.toBe('ringout');
        expect(Math.max(Math.abs(s.f[0].x), Math.abs(s.f[0].z))).toBeLessThanOrEqual(RING);
        expect(s.f[1].hp).toBe(MAX_HP - MOVES.ride.damage);
      }
    });
  });
  it('với tới chỗ Lam đánh không tới', () => {
    const far = vs(1.9); tap(far, { p: true });
    expect(far.f[1].hp).toBeLessThan(MAX_HP);
    const lam = ready(1.9); tap(lam, { p: true });
    expect(lam.f[1].hp).toBe(MAX_HP);
  });
  it('áp sát thì đấm nhanh của Lam luôn tới trước', () => {
    const s = vs(1); run(s, 2, { p: true }, { p: true }); run(s, 30);
    expect(s.f[0].hp).toBeLessThan(MAX_HP);
    expect(s.f[1].hp).toBe(MAX_HP);
  });
  it('giữ nguyên nhân vật qua các hiệp; đấu cân với Lam khi cùng độ khó', () => {
    let tu = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const flip = i % 2, s = new Sim(false, flip ? ['tu', 'lam'] : ['lam', 'tu']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      const f = s.f.find(f => f.char === 'tu')!;
      expect(s.phase).toBe('matchEnd');
      if (f.wins === 2) tu++;
    }
    console.log(`Tú thắng Lam ${tu}/${n}`);
    expect(tu / n).toBeGreaterThan(0.35); expect(tu / n).toBeLessThan(0.65);
  }, 120000);
});

describe('Somchai', () => {
  const vs = (gap: number, foe: 'lam' | 'bay' = 'lam') => {
    const s = new Sim(false, ['som', foe]); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
    s.f[0].x = -gap / 2; s.f[1].x = gap / 2; return s;
  };
  const X = { p: true, k: true, g: true };
  it('thụp người đi hai bước rồi đạp mặt: luồn dưới đòn cao, đạp ngã người đứng; ngồi thì né, đứng thủ thì đỡ, bước ngang thì thoát', () => {
    const KG = { k: true, g: true }, go = (gap: number, foe: Partial<Input>) => { const s = vs(gap); s.f[0].power = 0; run(s, 2, KG, foe); run(s, 56, {}, foe); return s; };
    for (const gap of [0.8, 1.6, 2.9]) { const s = go(gap, {}); expect(s.last, `cách ${gap}`).toMatchObject({ move: 'faceK', result: 'hit' }); expect(s.f[1].hp).toBe(MAX_HP - MOVES.faceK.damage); }
    expect(go(1.6, { d: true }).f[1].hp).toBe(MAX_HP);
    const g = go(1.6, { g: true }); expect(g.last?.result).toBe('guard'); expect(g.f[1].hp).toBe(MAX_HP);
    const u = vs(1.6); run(u, 26, KG); run(u, 1, {}, { u: true }); run(u, 50); expect(u.f[1].hp).toBe(MAX_HP);
    const j = vs(1.4); run(j, 2, KG, { p: true }); run(j, 56); expect(j.f[0].hp).toBe(MAX_HP); expect(j.f[1].hp).toBeLessThan(MAX_HP); expect(j.f[0].low).toBe(false);
  });
  it.each([['roundK', { k: true }], ['lowK', { d: true, k: true }], ['teep', { r: true, k: true }], ['backElbow', { l: true, k: true }], ['clinch', { p: true, k: true }]] as [MoveId, Partial<Input>][])('%s: ra đúng đòn, trúng, và đỡ được', (id, input) => {
    const s = vs(1); tap(s, input, {}, 200); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage);
    const g = vs(1); tap(g, input, { g: true, d: MOVES[id].height === 'low' }, 70); expect(g.f[1].hp).toBe(MAX_HP);
  });
  it('ôm đầu lên gối: 5 cú rồi cú chót, đủ sát thương, sát mép không ai bị kéo ra ngoài', () => {
    for (const [x, dir] of [[-0.6, 1], [RING - 1.3, 1], [1.3 - RING, -1]]) {
      const s = vs(1.2); s.f[0].x = x; s.f[1].x = x + 1.2 * dir; run(s, 40); let n = 0, end = 0;
      run(s, 2, { p: true, k: true });
      for (let i = 0; i < 200; i++) { s.step(I(), I()); for (const e of s.events) if (e.type === 'pound') e.last ? end++ : n++; if (s.f[1].state === 'thrown') expect(Math.abs(s.f[1].x)).toBeLessThanOrEqual(RING); }
      expect([n, end]).toEqual([CLINCH.hits, 1]); expect(s.f[1].hp).toBe(MAX_HP - MOVES.clinch.damage); expect(s.f[0].state).toBe('idle');
    }
    const d = vs(1); run(d, 2, { p: true, k: true }, { d: true }); run(d, 70, {}, { d: true }); expect(d.f[1].hp).toBe(MAX_HP);
  });
  it('mưa chỏ: leo lên, nện 7 cái rồi cú chót, đủ sát thương, tiếp đất trong đài', () => {
    for (const x of [-0.7, -4.95]) {
      const s = vs(1.4); s.f[0].x = x; s.f[1].x = x + 1.4; let n = 0, top = 0, end = 0;
      run(s, 2, X);
      for (let i = 0; i < 330; i++) { s.step(I(), I()); for (const e of s.events) if (e.type === 'pound') e.last ? end++ : n++; top = Math.max(top, s.f[0].state === 'throwing' && s.f[1].state === 'thrown' ? s.f[0].y : 0); }
      expect([n, end]).toEqual([CLIMB.hits, 1]); expect(top).toBeCloseTo(CLIMB.lift, 2);
      expect(s.f[1].hp).toBe(MAX_HP - MOVES.climb.damage); expect(s.f[0].state).toBe('idle'); expect(s.f[0].y).toBe(0); expect(s.f[0].power).toBe(0);
    }
  });
  it('mưa chỏ: thủ không đỡ được (kể cả thế thủ có điện), ngồi hoặc bước ngang thì né được, mỗi hiệp một lần', () => {
    for (const foe of ['lam', 'bay'] as const) { const g = vs(1.4, foe); run(g, 2, X, { g: true }); run(g, 160, {}, { g: true }); expect(g.f[1].hp).toBe(MAX_HP - MOVES.climb.damage); }
    const d = vs(1.4); run(d, 2, X, { d: true }); run(d, 80, {}, { d: true }); expect(d.f[1].hp).toBe(MAX_HP);
    const u = vs(1.8); run(u, 12, X); run(u, 2, {}, { u: true }); run(u, 80); expect(u.f[1].hp).toBe(MAX_HP);
    run(u, 2, X); run(u, 3); expect(u.f[0].move).not.toBe('climb');
  });
  it('bị đánh trúng cùng lúc thì không leo lên được', () => {
    const s = vs(1); run(s, 2, X); run(s, 2, {}, { p: true }); run(s, 60); expect(s.f[1].hp).toBe(MAX_HP); expect(s.f[0].hp).toBeLessThan(MAX_HP);
  });
  it.each(['lam', 'tu', 'bay'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['som', foe] : [foe, 'som']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'som')!.wins === 2) won++;
    }
    console.log(`Somchai thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
});

describe('Thầy Bảy', () => {
  const vs = (gap: number) => {
    const s = new Sim(false, ['bay', 'lam']);
    while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
    s.f[0].x = -gap / 2; s.f[1].x = gap / 2;
    return s;
  };
  const Z = { p: true, k: true }, X = { ...Z, g: true };
  it('chưởng và đẩy khí ra đúng đòn, trúng, và đỡ được', () => {
    for (const [id, input, gap] of [['palm', { p: true }, 1], ['qi', { r: true, p: true }, 2.1]] as const) {
      const s = vs(gap); tap(s, input); expect(s.last?.move).toBe(id); expect(s.f[1].hp).toBe(MAX_HP - MOVES[id].damage);
      const g = vs(gap); tap(g, input, { g: true }); expect(g.f[1].hp).toBe(MAX_HP);
    }
  });
  it('siết đai: quấn cổ, xoay lưng đối thủ lại, trừ đủ máu rồi hất ra', () => {
    const s = vs(1.4); let beats = 0, back = false, last = MAX_HP;
    run(s, 2, Z);
    for (let i = 0; i < 300; i++) {
      s.step(I(), I()); beats += s.events.filter(e => e.type === 'choke' && e.what === 'beat').length;
      if (s.f[1].state === 'thrown' && s.f[0].t === 50) { back = Math.cos(s.f[1].face - s.f[0].face) > 0.99; expect(s.dist()).toBeCloseTo(0.4, 1); }
      expect(s.f[1].hp).toBeLessThanOrEqual(last); last = s.f[1].hp;
    }
    expect(back).toBe(true); expect(beats).toBe(5);
    expect(s.f[1].hp).toBe(MAX_HP - MOVES.choke.damage);
    expect(s.isNeutral(s.f[0]) && s.isNeutral(s.f[1])).toBe(true);
  });
  it('siết đai: thủ đứng đỡ được, ngồi né được, không làm ai rơi đài khi đứng sát mép', () => {
    for (const def of [{ g: true }, { d: true }]) { const g = vs(1.4); run(g, 2, {}, def); run(g, 2, Z, def); run(g, 60, {}, def); expect(g.f[1].hp).toBe(MAX_HP); }
    const e = vs(1); e.f[0].x = -4.9; e.f[1].x = -3.6; run(e, 2, Z); run(e, 170); expect(e.f[0].state).not.toBe('ringout'); expect(e.last?.move).toBe('choke');
  });
  describe('gọi hai đồ đệ', () => {
    const call = (s: Sim, foe: (s: Sim) => Partial<Input> = () => ({}), n = 460) => {
      const seen = new Set<string>(); let beats = 0, onStage = false;
      run(s, 2, X);
      for (let i = 0; i < n; i++) {
        s.step(I(), I(foe(s)));
        if (s.squad) seen.add(s.squad.phase);
        if (s.squad?.phase === 'charge') onStage = s.squad.men.every(m => m.y === 0 && Math.max(Math.abs(m.x), Math.abs(m.z)) < RING && Math.hypot(m.x - s.squad!.ax, m.z - s.squad!.az) > 0.8);
        beats += s.events.filter(e => e.type === 'zap' && e.what === 'beat').length;
      }
      return { s, seen: [...seen], beats, onStage };
    };
    it('lên đài, vây lại, giật đủ sát thương rồi rút về', () => {
      const r = call(vs(1.8));
      expect(r.seen).toEqual(['enter', 'charge', 'shock', 'leave']); expect(r.onStage).toBe(true); expect(r.beats).toBe(8);
      expect(r.s.f[1].hp).toBe(MAX_HP - MOVES.zap.damage); expect(r.s.squad).toBeNull();
      expect(r.s.isNeutral(r.s.f[0]) && r.s.isNeutral(r.s.f[1])).toBe(true); expect(r.s.f[0].power).toBe(0);
    });
    it('vòng điện chốt rồi mới bước ngang thì né được; bấm sớm trong lúc diễn cảnh thì vô ích', () => {
      const r = call(vs(1.8), s => ({ u: s.squad?.phase === 'charge' && s.squad.t >= SQUAD.lock + 2 }));
      expect(r.s.f[1].hp).toBe(MAX_HP); expect(r.seen).not.toContain('shock');
      expect(call(vs(1.8), s => ({ u: s.squad?.phase === 'enter' })).s.f[1].hp).toBe(MAX_HP - MOVES.zap.damage);
    });
    it('đấm trúng lúc Thầy đang gọi thì đồ đệ không lên', () => {
      const s = vs(1); run(s, 2, X); run(s, 2, {}, { p: true }); run(s, 60);
      expect(s.squad).toBeNull(); expect(s.f[0].hp).toBeLessThan(MAX_HP);
    });
    it('đứng góc nào đồ đệ cũng có chỗ đứng trên đài', () => {
      for (const [ax, az, bx, bz] of [[-4.8, -4.8, -3.8, -4.8], [3, 3, 4.9, 4.9], [0, 4.9, 0, 3.5], [4.9, 0, 4.9, -2], [-2, 0, -4.9, 0]]) {
        const s = vs(1); Object.assign(s.f[0], { x: ax, z: az }); Object.assign(s.f[1], { x: bx, z: bz });
        const r = call(s); expect(r.onStage).toBe(true); expect(s.f[1].hp).toBe(MAX_HP - MOVES.zap.damage);
      }
    });
  });
  it('là đòn gây sát thương cao nhất trong game', () => {
    for (const [id, m] of Object.entries(MOVES)) if (id !== 'zap') expect(m.damage).toBeLessThan(MOVES.zap.damage);
  });
  describe('nội công hộ thân: đánh vào lúc đang thủ thì bị giật ngược', () => {
    const back = (foe: 'lam' | 'tu' | 'bay', input: Partial<Input>, guard: Partial<Input>, gap = 1) => {
      const s = new Sim(false, [foe, 'bay']); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
      s.f[0].x = -gap / 2; s.f[1].x = gap / 2; let jolts = 0;
      for (let i = 0; i < 90; i++) { s.step(I(i > 1 && i < 4 ? input : {}), I(guard)); jolts += s.events.filter(e => e.type === 'zap' && e.what === 'jolt').length; }
      return { s, jolts };
    };
    it.each([['lam', { p: true }, false], ['lam', { u: true, k: true }, false], ['lam', { d: true, k: true }, true], ['tu', { p: true }, false]] as const)('%s %o', (foe, input, low) => {
      const { s, jolts } = back(foe, input, { g: true, d: low });
      expect(jolts).toBe(1); expect(s.f[1].hp).toBe(MAX_HP); expect(s.f[0].hp).toBe(MAX_HP - JOLT.damage);
      expect(s.isNeutral(s.f[0])).toBe(true); expect(s.f[0].y).toBe(0);
    });
    it('không giật khi Thầy không thủ, khi bị vật, khi thủ sai thế, hay khi đánh từ xa', () => {
      expect(back('lam', { p: true }, {}).jolts).toBe(0);
      const t = back('lam', { p: true, g: true }, { g: true }, 0.9); expect(t.jolts).toBe(0); expect(t.s.f[1].hp).toBeLessThan(MAX_HP);
      expect(back('lam', { d: true, k: true }, { g: true }).jolts).toBe(0);
      expect(back('bay', { r: true, p: true }, { g: true }, 2).jolts).toBe(0);
    });
    it('không làm gục, và người khác thủ thì không giật', () => {
      const s = new Sim(false, ['lam', 'bay']); while (s.phase !== 'fight') s.step(I(), I()); s.f.forEach(f => (f.power = POWER.max));
      s.f[0].x = -0.5; s.f[1].x = 0.5; s.f[0].hp = 2; run(s, 2, {}, { g: true }); run(s, 2, { p: true }, { g: true }); run(s, 60, {}, { g: true });
      expect(s.f[0].hp).toBe(1); expect(s.phase).toBe('fight');
      const l = ready(); tap(l, { p: true }, { g: true }); expect(l.f[0].hp).toBe(MAX_HP);
    });
  });
  it('giật chết thì chỉ gục ở cú cuối', () => {
    const s = vs(2); s.f[1].hp = 12; run(s, 2, X);
    for (let i = 0; i < 400 && s.phase === 'fight'; i++) { s.step(I(), I()); if (s.f[1].state === 'thrown') expect(s.f[1].hp).toBeGreaterThan(0); }
    expect(s.overReason).toBe('ko'); expect(s.f[0].wins).toBe(1);
  });
  it.each(['lam', 'tu'] as const)('đấu cân với %s khi cùng độ khó', foe => {
    let won = 0; const n = 360;
    for (let i = 1; i <= n; i++) {
      const s = new Sim(false, i % 2 ? ['bay', foe] : [foe, 'bay']), a = new AI(s, 0, 1, i * 31), b = new AI(s, 1, 1, i * 977 + 5);
      for (let k = 0; k < 60000 && s.phase !== 'matchEnd'; k++) s.step(a.next(), b.next());
      expect(s.phase).toBe('matchEnd');
      if (s.f.find(f => f.char === 'bay')!.wins === 2) won++;
    }
    console.log(`Bảy thắng ${foe} ${won}/${n}`);
    expect(won / n).toBeGreaterThan(0.35); expect(won / n).toBeLessThan(0.65);
  }, 120000);
});

describe('võ đài và hiệp đấu', () => {
  it('tự đi thì dừng ở mép', () => {
    const s = ready(); run(s, 400, { l: true });
    expect(s.f[0].x).toBe(-RING);
    expect(s.phase).toBe('fight');
  });

  it('bị đá văng khỏi mép là thua hiệp', () => {
    const s = ready(); s.f[0].x = RING - 1.2; s.f[1].x = RING - 0.2;
    tap(s, { r: true, k: true }, {}, 60);
    expect(s.overReason).toBe('ringout');
    expect(s.f[0].wins).toBe(1);
  });

  it('hết giờ thì người nhiều máu hơn thắng', () => {
    const s = ready(); s.f[1].hp = 50; s.timer = 3; run(s, 5);
    expect(s.overReason).toBe('time');
    expect(s.f[0].wins).toBe(1);
  });

  it('máy đấu máy: trận nào cũng kết thúc, số liệu hợp lệ, tái lập được', () => {
    const wins = [0, 0], reasons: Record<string, number> = {};
    const play = (seed: number, a: 0 | 1 | 2, b: 0 | 1 | 2) => {
      const s = new Sim(), p = new AI(s, 0, a, seed), q = new AI(s, 1, b, seed * 7919 + 3);
      let n = 0;
      while (s.phase !== 'matchEnd' && n++ < 60000) {
        s.step(p.next(), q.next());
        for (const e of s.events) if (e.type === 'over') reasons[e.reason] = (reasons[e.reason] ?? 0) + 1;
        for (const f of s.f) if (![f.x, f.y, f.z, f.face, f.hp].every(Number.isFinite)) throw new Error('NaN ' + f.state);
      }
      expect(s.phase).toBe('matchEnd');
      return { n, w: s.f[0].wins > s.f[1].wins ? 0 : 1, hp: s.f.map(f => f.hp).join() };
    };
    for (let i = 1; i <= 40; i++) wins[play(i, 2, 0).w]++;
    console.log('Khó thắng Dễ:', wins, 'cách kết hiệp:', reasons);
    expect(wins[0]).toBeGreaterThan(28);
    expect(play(5, 1, 1)).toEqual(play(5, 1, 1));
  });
});

it('đòn bị đỡ âm nhiều khung thì trừng phạt được', () => {
  expect(-MOVES.upper.onGuard).toBeGreaterThanOrEqual(MOVES.jab.startup);
  for (const m of Object.values(MOVES)) expect(total(m)).toBeGreaterThan(m.startup);
});
