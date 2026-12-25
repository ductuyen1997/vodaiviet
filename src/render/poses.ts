/**
 * Tư thế viết theo vị trí bàn tay / bàn chân (mét, trong hệ tọa độ của võ sĩ: +z là phía trước,
 * +x là bên trái, y hướng lên). Khớp gối và khuỷu do IK tự tính.
 */
import { CHARS } from '../sim/chars';
import { MOVES, total, type MoveId } from '../sim/moves';
import { SCISSOR, SCISSOR_ARM, CLIMB, CLINCH, CREW, GARLIC, hasPole, SPEAR, SQUAD, CHOKE, THROW, ZAP, type Fighter } from '../sim/sim';

export type V3 = [number, number, number];
export interface Pose {
  pel: V3;            // vị trí hông
  hip: V3;            // góc hông (độ): cúi, xoay, nghiêng
  chest: V3;          // góc ngực (độ)
  head: V3;           // góc đầu (độ)
  lh: V3; rh: V3;     // bàn tay
  lf: V3; rf: V3;     // cổ chân
  le: V3; re: V3;     // hướng khuỷu
  lk: V3; rk: V3;     // hướng gối
  body: V3;           // cả người: ngả (âm = ngửa ra sau), xoay (độ), nâng (mét)
  flip: V3;           // lật ngang (độ), dời ngang (mét), bỏ trống
  wd: V3;             // hướng cây binh khí, xuất phát từ tay phải
  wg: V3;             // tay trái nắm cán: mức bám 0..1, cách tay phải (mét), bỏ trống
}

const STANCE: Pose = {
  pel: [0, 0.84, 0], hip: [0, -30, 0], chest: [8, -38, 0], head: [2, -6, 0],
  lh: [0.13, 1.34, 0.4], rh: [-0.08, 1.24, 0.24],
  lf: [0.12, 0.08, 0.27], rf: [-0.15, 0.08, -0.27],
  le: [0.6, -1, -0.2], re: [-0.7, -1, -0.2], lk: [0.25, 0, 1], rk: [-0.45, 0, 1],
  body: [0, 0, 0], flip: [0, 0, 0],
  wd: [-0.25, 0.95, -0.15], wg: [0, 0.45, 0],
};
const P = (o: Partial<Pose>, base = STANCE): Pose => ({ ...base, ...o });

const CROUCH = P({
  pel: [0, 0.5, -0.05], chest: [22, -34, 0], lh: [0.13, 0.98, 0.42], rh: [-0.08, 0.9, 0.26],
  lf: [0.16, 0.08, 0.24], rf: [-0.18, 0.1, -0.24],
});
// ---- thế cầm dao phóng lợn: tay phải giữ gốc cán, tay trái đỡ giữa cán ----
const ARMED: Partial<Pose> = { hip: [0, -40, 0], chest: [10, -48, 0], rh: [-0.2, 1.0, -0.02], re: [-1, -0.6, -0.4], wd: [0.16, 0.2, 1], wg: [1, 0.5, 0] };
const TS = P(ARMED);
const TCROUCH = P({ ...ARMED, rh: [-0.2, 0.62, 0], chest: [22, -44, 0] }, CROUCH);
/** vác cán trên vai, tay kia đút túi */
const SWAGGER = P({
  pel: [0.03, 0.92, 0], hip: [0, 8, 3], chest: [-5, 6, -3], head: [-6, 8, 6], lf: [0.17, 0.08, 0.06], rf: [-0.13, 0.08, -0.04],
  rh: [-0.2, 1.22, 0.2], re: [-1, -0.7, 0.3], wd: [-0.16, 0.5, -0.85], lh: [0.2, 0.9, 0.06], le: [1, 0.1, -0.5],
});
/** các tư thế chung, chỉnh lại cho người cầm cán dài */
function arm(p: Pose, state: Fighter['state'], low: boolean): Pose {
  if (state === 'guard' || state === 'block') return { ...p, rh: [-0.27, low ? 0.72 : 1.08, 0.34], re: [-1, -0.5, 0.2], wd: [0.62, 0.78, 0.06], wg: [1, 0.62, 0] };
  if (state === 'crouch') return { ...p, rh: TCROUCH.rh, re: TCROUCH.re, chest: TCROUCH.chest, wd: TS.wd, wg: TS.wg };
  if (state === 'down') return { ...p, wd: [-0.25, 1, 0] };
  const bob = p.chest[0] - 8;
  return { ...p, hip: TS.hip, chest: [TS.chest[0] + bob, TS.chest[1], p.chest[2]], rh: [TS.rh[0], TS.rh[1] + bob * 0.006, TS.rh[2] + p.pel[2]], re: TS.re, wd: TS.wd, wg: TS.wg };
}

// ---- gọi xe ----
const WHISTLE = P({ pel: [0, 0.88, 0], hip: [0, -8, 0], chest: [-4, -8, 0], head: [-6, 0, 0], lh: [0.03, 1.56, 0.17], le: [1, -0.25, 0.2], rh: [-0.3, 1.0, 0.06], re: [-1, -0.4, -0.4], wd: [-0.12, 1, 0.05], lf: [0.14, 0.08, 0.12], rf: [-0.15, 0.08, -0.12] });
const WAVE = P({ lh: [0.3, 1.86, 0.12], le: [1, -0.2, 0], head: [-8, 12, 0] }, WHISTLE);
/** ngồi yên sau: một tay vịn vai bạn, một tay dựng dao như cờ */
const PILLION = P({
  pel: [0, 1.0, -0.4], hip: [6, 0, 0], chest: [8, 0, 0], head: [-4, -10, 0], lh: [0.17, 1.4, -0.1], le: [1, -0.4, -0.2], rh: [-0.36, 1.3, -0.26], re: [-1, -0.5, -0.3], wd: [-0.2, 1, -0.22],
  lf: [0.21, 0.5, -0.24], rf: [-0.21, 0.5, -0.24], lk: [0.55, 0.1, 1], rk: [-0.55, 0.1, 1],
});
const LANCE = P({ chest: [20, -14, 0], head: [-6, 8, 0], rh: [-0.34, 1.16, -0.12], wd: [0.02, -0.06, 1] }, PILLION);
/** người bạn cầm lái; hai tay và chân chống do BikeModel đặt */
export const DRIVE = P({
  pel: [0, 0.9, -0.05], hip: [10, 0, 0], chest: [22, 0, 0], head: [-12, 0, 0], le: [0.9, -0.5, -0.4], re: [-0.9, -0.5, -0.4],
  lf: [0.2, 0.39, 0.05], rf: [-0.2, 0.39, 0.05], lk: [0.5, 0.1, 1], rk: [-0.5, 0.1, 1],
});

// ---- chưởng pháp: hai lòng bàn tay mở, thân đứng thẳng ----
const HS = P({ pel: [0, 0.85, 0], chest: [2, -30, 0], lh: [0.1, 1.38, 0.47], rh: [-0.08, 1.1, 0.32] });
/** hai tay ôm một quả cầu điện trước bụng */
const ORB = P({ pel: [0, 0.9, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [4, 0, 0], lh: [0.17, 1.16, 0.32], rh: [-0.17, 1.16, 0.32], le: [1, -0.5, -0.1], re: [-1, -0.5, -0.1], lf: [0.16, 0.08, 0.02], rf: [-0.16, 0.08, 0.02] });
/** người bị giật: tay chân duỗi cứng, giật theo từng nhịp */
function shocked(t: number): Pose {
  const a = Math.sin(t * 1.9), b = Math.sin(t * 2.7 + 1), c = Math.sin(t * 2.3 + 2);
  return P({
    pel: [a * 0.015, 0.93, -0.02], hip: [-6, b * 5, a * 4], chest: [-14 + b * 6, a * 7, c * 5], head: [-22 + c * 8, a * 12, b * 8],
    lh: [0.52 + a * 0.04, 1.42 + b * 0.09, 0.1 + c * 0.06], rh: [-0.52 + b * 0.04, 1.36 + c * 0.09, 0.12 + a * 0.06], le: [0.6, -1, -0.4], re: [-0.6, -1, -0.4],
    lf: [0.2 + c * 0.025, 0.07 + Math.max(0, a) * 0.05, 0.04], rf: [-0.2 + a * 0.025, 0.07 + Math.max(0, -a) * 0.05, -0.02],
  });
}

// ---- siết đai ----
/** ngả người ra sau, hai tay ghì hai đầu đai */
const STRANGLE = P({ pel: [0, 0.8, -0.1], hip: [-4, 0, 0], chest: [-10, 0, 0], head: [6, 0, 0], lh: [0.2, 1.36, 0.1], rh: [-0.2, 1.36, 0.1], le: [1, -0.1, -0.7], re: [-1, -0.1, -0.7], lf: [0.17, 0.08, 0.2], rf: [-0.19, 0.08, -0.28] });
const YANKED = P({ pel: [0, 0.82, 0.14], hip: [10, 0, 0], chest: [30, 0, 0], head: [-18, 0, 0], lh: [0.1, 1.38, 0.3], rh: [-0.1, 1.38, 0.3], lf: [0.12, 0.08, 0.34], rf: [-0.15, 0.12, -0.24] });
/** bị siết từ phía sau: tay bấu cổ, chân đạp loạn */
function strangled(t: number): Pose {
  const a = Math.sin(t * 0.55), b = Math.sin(t * 0.37 + 1);
  return P({
    pel: [a * 0.03, 0.85, 0.05], hip: [-10, a * 8, 0], chest: [-20 + b * 4, a * 9, b * 4], head: [-14 + b * 6, a * 12, a * 5],
    lh: [0.07 + a * 0.02, 1.43, 0.1], rh: [-0.07 + b * 0.02, 1.43, 0.1], le: [1, -0.5, 0.3], re: [-1, -0.5, 0.3],
    lf: [0.13, 0.08 + Math.max(0, a) * 0.28, 0.16 + Math.max(0, a) * 0.2], rf: [-0.13, 0.08 + Math.max(0, -a) * 0.28, 0.12 + Math.max(0, -a) * 0.2],
  });
}
// ---- gọi đồ đệ ----
const SUMMON = P({ pel: [0, 0.92, 0], hip: [0, 0, 0], chest: [-8, 0, 0], head: [-12, 0, 0], lh: [0.42, 1.78, 0.12], rh: [-0.42, 1.78, 0.12], le: [1, -0.6, -0.1], re: [-1, -0.6, -0.1], lf: [0.17, 0.08, 0.02], rf: [-0.17, 0.08, 0.02] });
const BOW = P({ pel: [0, 0.9, -0.05], hip: [14, 0, 0], chest: [38, 0, 0], head: [10, 0, 0], lh: [0.04, 1.12, 0.4], rh: [-0.04, 1.12, 0.4], lf: [0.1, 0.08, 0], rf: [-0.1, 0.08, 0] });
/** tư thế của đồ đệ: chạy (theo quãng đường), vận điện, phóng, cúi chào */
export function disciple(what: 'run' | 'charge' | 'fire' | 'bow', x: number): Pose {
  if (what === 'bow') return BOW;
  if (what !== 'run') { const p = what === 'fire' ? ATTACKS.zap.hit : ATTACKS.zap.wind, j = Math.sin(x * 2.1) * 0.012; return { ...p, lh: [p.lh[0], p.lh[1] + j, p.lh[2]], rh: [p.rh[0], p.rh[1] - j, p.rh[2]] }; }
  const s = Math.sin(x * 4.2), c = Math.cos(x * 4.2);
  return P({
    pel: [0, 0.86 + Math.abs(c) * 0.05, 0.04], hip: [8, s * 10, 0], chest: [20, -s * 16, 0], head: [-8, 0, 0],
    lh: [0.24, 1.1 - s * 0.12, 0.1 - s * 0.28], rh: [-0.24, 1.1 + s * 0.12, 0.1 + s * 0.28], le: [0.5, -0.4, -1], re: [-0.5, -0.4, -1],
    lf: [0.1, 0.1 + Math.max(0, c) * 0.32, s * 0.42], rf: [-0.1, 0.1 + Math.max(0, -c) * 0.32, -s * 0.42],
  });
}

// ---- múa quạt ----
/** đường cong mượt đi qua mọi mốc rồi lặp lại từ đầu (Catmull-Rom) */
function flow(t: number, ks: [number, Pose][], len: number): Pose {
  t = ((t % len) + len) % len;
  const n = ks.length; let i = n - 1;
  while (i > 0 && ks[i][0] > t) i--;
  const at = (k: number) => ks[(k + n) % n][0] + Math.floor(k / n) * len, get = (k: number) => ks[(k + n) % n][1];
  const [ta, tb, tc, td] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = tc - tb, u = (t - tb) / h, u2 = u * u, u3 = u2 * u, o = {} as Pose;
  for (const k in STANCE) {
    const key = k as keyof Pose, a = get(i - 1)[key], b = get(i)[key], c = get(i + 1)[key], d = get(i + 2)[key];
    o[key] = [0, 1, 2].map(x => {
      const m = ((c[x] - a[x]) / (tc - ta)) * h, q = ((d[x] - b[x]) / (td - tb)) * h;
      return (2 * u3 - 3 * u2 + 1) * b[x] + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * c[x] + (u3 - u2) * q;
    }) as V3;
  }
  return o;
}
/** một mốc của điệu múa: hai bàn tay, hướng xoay thân (âm = quay sang phải), độ nghiêng (dương = ngả sang phải), dời hông */
const D = (rh: V3, lh: V3, yaw: number, lean = 0, shift = 0, more: Partial<Pose> = {}): Pose => P({
  pel: [shift, 0.875, 0], hip: [0, yaw * 0.4, lean * 0.4], chest: [4, yaw * 0.6, lean * 0.6], head: [-2, -yaw * 0.3, -lean * 0.4], rh, lh,
  re: [-1, -0.45, -0.2], le: [1, -0.45, -0.2], lf: [0.27, 0.08, -0.05], rf: [-0.27, 0.08, 0.1], lk: [0.55, 0, 1], rk: [-0.55, 0, 1], ...more,
});
const HIGH_L: Partial<Pose> = { le: [1, 0.35, -0.35] }, HIGH_R: Partial<Pose> = { re: [-1, 0.35, -0.35] }, HIGH = { ...HIGH_L, ...HIGH_R };
const DANCE: [number, Pose][] = [
  // tay phải quạt ra ngang, tay trái vuốt từ bụng qua đỉnh đầu ra sau gáy
  [0, D([-0.16, 1.32, 0.34], [-0.04, 1.2, 0.36], -34)],
  [8, D([-0.52, 1.36, 0.26], [0, 1.02, 0.34], -36, 3, -0.03)],
  [15, D([-0.4, 1.5, 0.3], [0.1, 1.08, 0.38], -26)],
  [23, D([-0.6, 1.24, 0.2], [0.16, 1.62, 0.34], -10, -3, 0.03, HIGH_L)],
  [31, D([-0.58, 1.18, 0.2], [0.28, 1.82, 0.08], -6, -5, 0.05, HIGH_L)],
  [40, D([-0.5, 1.12, 0.26], [0.3, 1.64, -0.04], -4, -3, 0.04, HIGH_L)],
  // tay phải vơ vào bụng, tay trái quạt ra
  [48, D([-0.18, 0.98, 0.36], [0.4, 1.56, 0.12], -4, 2, 0, HIGH_L)],
  [55, D([0.04, 1.1, 0.36], [0.42, 1.38, 0.3], 4, 0, 0.02)],
  [62, D([0, 1.14, 0.34], [0.62, 1.28, 0.2], 10, -5, 0.05)],
  [70, D([-0.06, 1.04, 0.36], [0.2, 1.04, 0.36], -4, 6, -0.03)],
  // hai cẳng tay cuộn quanh nhau ba vòng, người ngả theo
  ...Array.from({ length: 24 }, (_, i): [number, Pose] => {
    const a = (i / 8) * Math.PI * 2, at = (b: number, z: number): V3 => [-0.14 - Math.cos(b) * 0.05 - Math.sin(b) * 0.19, 1.2 - Math.cos(b) * 0.21, z - Math.abs(Math.cos(b)) * 0.03];
    return [76 + i * 4, D(at(a, 0.42), at(a - 2.3, 0.33), -26 - Math.sin(a) * 8, 7 + Math.sin(a) * 5, -0.04 - Math.sin(a) * 0.03)];
  }),
  // bắt chéo cổ tay đưa dọc ngực lên quá đầu, mở ra hai bên
  [174, D([0.05, 1.14, 0.36], [-0.05, 1.18, 0.4], -10)],
  [182, D([0.04, 1.46, 0.36], [-0.06, 1.48, 0.41], -8, 0, 0, { head: [-6, 0, 0] })],
  [190, D([-0.12, 1.8, 0.22], [0.12, 1.84, 0.2], -4, 0, 0, { ...HIGH, head: [-10, 0, 0] })],
  [198, D([-0.34, 1.72, 0.1], [0.36, 1.72, 0.08], 0, 0, 0, { ...HIGH, head: [-6, 0, 0] })],
  [206, D([-0.42, 1.58, 0.14], [0.54, 1.5, 0.12], 0, -4, 0.03, HIGH_R)],
  [215, D([-0.4, 1.62, 0.2], [0.5, 1.28, 0.16], 2, -4, 0.04, HIGH_R)],
  // ngả người vẩy tay phải ra xa, tay trái buông; rồi đổi bên
  [224, D([-0.28, 1.6, 0.24], [0.42, 1.02, 0.16], -14, 2, 0, HIGH_R)],
  [232, D([-0.6, 1.66, 0.16], [0.34, 0.92, 0.14], -26, 9, -0.05)],
  [241, D([-0.54, 1.56, 0.2], [0.3, 0.92, 0.18], -14, 5, -0.02)],
  [250, D([-0.66, 1.32, 0.14], [0.44, 1.28, 0.24], 0, -2, 0.02)],
  [259, D([-0.62, 1.24, 0.18], [0.44, 1.54, 0.22], 6, -6, 0.05)],
  [268, D([-0.4, 1.3, 0.28], [0.3, 1.46, 0.3], -14, 0, 0.02)],
];
export const DANCE_LEN = 276;
/** ta lăng tà lăng: tay không quạt vòng, cuộn cẳng tay, mở tay quá đầu rồi vẩy sang bên; gối nhún theo nhịp */
export function fanDance(t: number): Pose {
  const p = flow(t, DANCE, DANCE_LEN), b = (t / 23) * Math.PI, s = Math.sin(b), dip = Math.abs(Math.cos(b));
  return { ...p, pel: [p.pel[0] + s * 0.035, p.pel[1] - dip * 0.05, p.pel[2]], hip: [p.hip[0], p.hip[1] + s * 5, p.hip[2] - s * 4], head: [p.head[0] + dip * 6, p.head[1], p.head[2]],
    lf: [p.lf[0], 0.08 + Math.max(0, -s) ** 3 * 0.05, p.lf[2]], rf: [p.rf[0], 0.08 + Math.max(0, s) ** 3 * 0.05, p.rf[2]] };
}
const STAND = P({ pel: [0, 0.9, 0], hip: [0, -10, 0], chest: [4, -10, 0], lh: [0.27, 0.98, 0.12], rh: [-0.3, 1.02, 0.16], le: [0.6, -0.3, -1], re: [-0.6, -0.3, -1], lf: [0.13, 0.08, 0.08], rf: [-0.15, 0.08, -0.08] });
/** đệ: chạy lên, đập chai xuống sàn, ngắm, ném, đứng nhìn */
export function henchman(phase: 'enter' | 'smash' | 'aim' | 'fly' | 'leave', t: number, moving: boolean, ran: number): Pose {
  if (moving) return disciple('run', ran);
  const cocked = P({ pel: [0, 0.82, -0.08], hip: [0, -40, 0], chest: [-4, -58, 0], head: [2, 40, 0], lh: [0.12, 1.42, 0.52], rh: [-0.34, 1.66, -0.26], re: [-1, -0.1, -0.5], lf: [0.13, 0.08, 0.32], rf: [-0.16, 0.08, -0.3] });
  const flung = P({ pel: [0, 0.78, 0.16], hip: [0, 30, 0], chest: [20, 44, 0], rh: [0.04, 1.34, 0.86], lh: [0.28, 1.05, 0.02], lf: [0.12, 0.08, 0.46], rf: [-0.15, 0.16, -0.3] });
  if (phase === 'enter') return STAND;
  if (phase === 'smash') {
    const up = P({ pel: [0, 0.92, 0], chest: [-10, -20, 0], rh: [-0.3, 1.88, 0.02], re: [-1, 0.2, 0], lh: [0.32, 1.2, 0.2] }), down = P({ pel: [0, 0.44, 0.06], hip: [14, 0, 0], chest: [52, 26, 0], head: [-10, 0, 0], rh: [-0.24, 0.32, 0.5], re: [-1, 0.3, -0.2], lh: [0.3, 0.72, 0.3], lf: [0.18, 0.08, 0.34], rf: [-0.2, 0.12, -0.26] });
    return keys(t, [[0, STAND], [13, up], [CREW.crack, down, snap], [CREW.crack + 7, down], [CREW.smash, cocked]]);
  }
  if (phase === 'aim') { const j = t > CREW.lock ? Math.sin(t * 1.3) * 0.012 : 0; return keys(t, [[0, cocked], [CREW.fire - 6, { ...cocked, rh: [-0.36, 1.68 + j, -0.32] }], [CREW.fire, flung, snap]]); }
  return phase === 'fly' || t < 10 ? flung : STAND;
}

// ---- Muay Thái: thủ cao, đứng thẳng, trọng tâm dồn chân sau ----
const MS = P({ pel: [0, 0.87, -0.02], hip: [0, -22, 0], chest: [6, -24, 0], head: [6, 0, 0], lh: [0.12, 1.5, 0.38], rh: [-0.12, 1.5, 0.28], le: [0.5, -1, 0.1], re: [-0.5, -1, 0.1], lf: [0.12, 0.1, 0.2], rf: [-0.16, 0.08, -0.2] });
/** chắp tay vái (wai) */
const WAI = P({ pel: [0, 0.93, 0], hip: [0, 0, 0], chest: [8, 0, 0], head: [16, 0, 0], lh: [0.036, 1.44, 0.27], rh: [-0.036, 1.44, 0.27], le: [1, -0.5, 0.1], re: [-1, -0.5, 0.1], lf: [0.1, 0.08, 0], rf: [-0.1, 0.08, 0] });
/** ngồi trên ngực đối thủ, hai chân quặp sau lưng */
const PERCH = P({ pel: [0, 0.88, 0.02], hip: [8, 0, 0], chest: [22, 0, 0], head: [22, 0, 0], lh: [0.2, 1.42, 0.3], rh: [-0.2, 1.42, 0.3], lf: [0.07, 0.62, 0.52], rf: [-0.07, 0.56, 0.5], lk: [1, 0.25, 0.25], rk: [-1, 0.25, 0.25] });
const chop = (right: boolean, down: boolean): Pose => {
  const s = right ? -1 : 1, hand: V3 = down ? [s * 0.12, 1.4, 0.24] : [s * 0.26, 1.86, 0.02], pole: V3 = down ? [-s * 0.25, -0.2, 1] : [s * 0.7, 0.9, 0.5], rest: V3 = [-s * 0.13, 1.34, 0.34];
  return { ...PERCH, chest: [down ? 48 : 6, s * (down ? 26 : -20), 0], ...(right ? { rh: hand, re: pole, lh: rest } : { lh: hand, le: pole, rh: rest }) };
};
/** loạt chỏ hai tay thay phiên; cú chót giáng cả hai */
function mauling(t: number): Pose {
  const C = CLIMB, k = (t - C.first) / C.beat, i = Math.floor(k), u = k - i;
  if (t < C.first - C.beat) return keys(t, [[0, ATTACKS.climb.hit], [C.up, PERCH]]);
  if (k < C.hits - 1) { // u = 0 là lúc chạm
    const now = chop(((i % 2) + 2) % 2 === 0, true), next = chop((((i + 1) % 2) + 2) % 2 === 0, false), hit = { ...chop((((i + 1) % 2) + 2) % 2 === 0, true) };
    return u < 0.55 ? mix(i < 0 ? PERCH : now, next, ease(u / 0.55)) : mix(next, hit, snap((u - 0.55) / 0.45));
  }
  const both: Pose = { ...PERCH, pel: [0, 0.94, 0], chest: [-16, 0, 0], head: [6, 0, 0], lh: [0.16, 1.95, 0], rh: [-0.16, 1.95, 0], le: [0.5, 1, 0.5], re: [-0.5, 1, 0.5] };
  const slam: Pose = { ...PERCH, pel: [0, 0.82, 0.04], chest: [54, 0, 0], lh: [0.1, 1.34, 0.28], rh: [-0.1, 1.34, 0.28], le: [0.2, -0.3, 1], re: [-0.2, -0.3, 1] };
  const tuck = P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [30, 0, 0], lf: [0.12, 0.6, 0.3], rf: [-0.12, 0.6, 0.3], body: [-200, 0, 0.05] }), end = C.first + C.beat * (C.hits - 1);
  return keys(t, [[end, chop(true, true)], [C.last - 7, both], [C.last, slam, snap], [C.last + 2, slam], [C.last + 11, tuck, x => x], [C.last + 20, { ...CROUCH, body: [-360, 0, 0] }], [C.total, { ...MS, body: [-360, 0, 0] }]]);
}
/** đang cõng người đánh mình: loạng choạng, đầu gục theo từng cú chỏ */
function mauled(t: number): Pose {
  const C = CLIMB, k = t - C.first, hit = k >= 0 && t < C.last ? Math.max(0, 1 - (k % C.beat) / 6) : 0, a = Math.sin(t * 0.22), up = Math.min(1, t / C.up);
  return P({
    pel: [a * 0.05, 0.84 - 0.08 * up - hit * 0.03, 0], hip: [-4, 0, a * 5], chest: [-10 * up, 0, a * 7], head: [-4 + hit * 34, a * 10, a * 6],
    lh: [0.4, 1.22 + a * 0.08, 0.3], rh: [-0.4, 1.22 - a * 0.08, 0.3], le: [1, -0.4, 0], re: [-1, -0.4, 0], lf: [0.2, 0.08 + Math.max(0, a) * 0.06, 0.12], rf: [-0.2, 0.08 + Math.max(0, -a) * 0.06, -0.12],
  });
}
/** thế đứng của từng người: đứng và ngồi */
const stanceOf = (f: Fighter): [Pose, Pose] => { const c = CHARS[f.char]; return hasPole(f) ? [TS, TCROUCH] : [c.palm ? HS : c.muay ? MS : STANCE, CROUCH]; };

/** ôm gáy ghì xuống; đứng kiễng, chân sắp thúc co ra sau */
const PLUM = P({ pel: [0, 0.88, 0], hip: [4, 0, 0], chest: [10, 0, 0], head: [14, 0, 0], lh: [0.06, 1.36, 0.41], rh: [-0.06, 1.36, 0.41], le: [1, -0.5, 0], re: [-1, -0.5, 0], lf: [0.13, 0.08, 0.02], rf: [-0.13, 0.08, -0.06] });
const knee = (right: boolean, up: boolean, big = 0): Pose => {
  const s = right ? -1 : 1;
  const leg: V3 = up ? [s * 0.05, 0.74 + big * 0.1, 0.3] : [s * 0.15, 0.2, -0.46], pole: V3 = up ? [0, 0.7, 1] : [s * 0.2, 0, 1], base: V3 = [-s * 0.1, up ? 0.12 : 0.08, -0.04];
  const body: Pose = up
    ? { ...PLUM, pel: [0, 0.96 + big * 0.03, 0.2], hip: [-26, s * -14, 0], chest: [-12 - big * 8, 0, 0], lh: [0.06, 1.38, 0.43], rh: [-0.06, 1.38, 0.43] }
    : { ...PLUM, pel: [0, 0.85, -0.08], hip: [10, s * 14, 0], chest: [18, 0, 0] };
  return right ? { ...body, rf: leg, rk: pole, lf: base } : { ...body, lf: leg, lk: pole, rf: base };
};
/** loạt gối, hai chân thay phiên; cú chót mạnh nhất */
function kneeing(t: number): Pose {
  const C = CLINCH, right = (i: number) => i % 2 === 0;
  const ks: Parameters<typeof keys>[1] = [[0, ATTACKS.clinch.hit], [C.pull, PLUM]];
  for (let i = 0; i < C.hits; i++) {
    const at = C.first + i * C.beat;
    ks.push([at - 5, knee(right(i), false)], [at, knee(right(i), true), snap], [at + 2, knee(right(i), true)]);
  }
  const r = right(C.hits);
  ks.push([C.last - 8, knee(r, false)], [C.last, knee(r, true, 1), snap], [C.last + 5, { ...knee(r, true, 1), lh: [0.24, 1.4, 0.3], rh: [-0.24, 1.4, 0.3] }], [C.total, MS]);
  return keys(t, ks);
}
/** bị ghì gáy: gập người, mỗi cú gối nhấc bổng cả hông lên */
function kneed(t: number): Pose {
  const C = CLINCH, k = t - C.first, hit = k >= 0 ? Math.max(0, 1 - (k % C.beat) / 7) : 0, sway = Math.sin(t * 0.26) * 0.03;
  const bent = P({
    pel: [sway, 0.86 + hit * 0.09, 0.04 - hit * 0.07], hip: [22 - hit * 8, 0, 0], chest: [62 - hit * 8, 0, sway * 90], head: [6 + hit * 16, 0, 0],
    lh: [0.2, 1.0 + hit * 0.08, 0.62], rh: [-0.2, 1.0 + hit * 0.08, 0.62], le: [0.6, -1, 0], re: [-0.6, -1, 0], lf: [0.15, 0.08 + hit * 0.09, 0.04], rf: [-0.15, 0.08 + hit * 0.07, -0.16],
  });
  return t < C.pull ? mix(HELD, bent, ease(t / C.pull)) : bent;
}
/** củ tỏi đang ấn vào miệng tới đâu: 0 là rụt tay ra, 1 là ngập vào miệng */
export function jam(t: number): number {
  const C = GARLIC, k = t - C.first + C.beat, i = Math.floor(k / C.beat), u = (k % C.beat) / C.beat;
  if (t < C.first - C.beat || i > C.jams) return 0;
  if (i === C.jams) return 1; // nhát cuối ấn giữ cho tới lúc buông
  return u < 0.45 ? (i ? 1 - ease(u / 0.45) : 0) : u < 0.6 ? 0 : snap((u - 0.6) / 0.4);
}
/** Khá nhét tỏi: tay trái giữ gáy (Rig đặt đúng chỗ), tay phải tọng, xong đứng phủi tay */
function feeding(t: number): Pose {
  const C = GARLIC, j = jam(t), clap = Math.sin(t * 0.55);
  const shove = P({ pel: [0, 0.86 + j * 0.02, 0.02 + j * 0.07], hip: [0, -20 + j * 16, 0], chest: [6 + j * 6, -36 + j * 48, 0], head: [6, 16 - j * 14, 0], lh: [0.1, 1.54, 0.6], le: [1, -0.5, -0.1], rh: [-0.2, 1.48, 0.3], re: [-1, -0.35, -0.2], lf: [0.15, 0.08, 0.24], rf: [-0.17, 0.08, -0.26] });
  const dust = { ...STAND, chest: [-4, -14, 0], head: [-6, 6, 6], lh: [0.05, 1.2 + clap * 0.06, 0.34], rh: [-0.05, 1.2 - clap * 0.06, 0.34], le: [1, -0.5, -0.2], re: [-1, -0.5, -0.2] } as Pose;
  return keys(t, [[0, ATTACKS.garlic.hit], [C.pull, shove], [C.release, shove], [C.release + 14, dust], [C.out + 4, dust], [C.total, STANCE]]);
}
/** bị nhét tỏi: ngửa đầu, níu tay đối thủ; buông ra thì gập người ôm cổ ho sặc */
function stuffed(t: number): Pose {
  const C = GARLIC, j = jam(t), w = Math.sin(t * 0.5) * 0.03, c = t - C.release, cough = c > 0 ? Math.max(0, 1 - (c % C.cough) / 8) : 0;
  const fed = P({ pel: [0, 0.84, -0.02 - j * 0.04], hip: [0, 0, 0], chest: [-6 - j * 8, 0, w * 120], head: [-12 - j * 12, 0, w * 100], lh: [0.2, 1.36 + w, 0.36], rh: [-0.2, 1.34 - w, 0.36], le: [1, -0.6, 0], re: [-1, -0.6, 0], lf: [0.17, 0.08, 0.1], rf: [-0.17, 0.08, -0.2] });
  const gag = P({ pel: [0, 0.8 - cough * 0.03, -0.04], hip: [6, 0, 0], chest: [20 + cough * 20, 0, w * 90], head: [4 + cough * 14, 0, w * 200], lh: [0.06, 1.32 - cough * 0.05, 0.2 + cough * 0.1], rh: [-0.06, 1.3 - cough * 0.05, 0.21 + cough * 0.1], le: [1, -0.4, 0.1], re: [-1, -0.4, 0.1], lf: [0.2, 0.08, 0.08], rf: [-0.2, 0.08, -0.14] });
  const rear = P({ pel: [0, 0.86, -0.06], hip: [-6, 0, 0], chest: [-26, 0, 0], head: [-26, 0, 0], lh: [0.4, 1.3, 0.12], rh: [-0.4, 1.3, 0.12], lf: [0.17, 0.08, 0.14], rf: [-0.17, 0.08, -0.2] });
  return keys(t, [[0, HELD], [C.pull, fed], [C.release, fed], [C.release + 10, gag], [C.out - 10, gag], [C.out, rear]]);
}
/** nhịp chân Muay: u từ 0 tới 1 rồi về 0, cao nhất khi gối ngang hông */
const HOIST: V3 = [0.13, 0.56, 0.3];
const hoist = (u: number, rest: V3): V3 => mix3(rest, HOIST, u);
/** thủ Muay: co chân trước lên cao, ống quyển che thân, cùi chỏ hạ xuống gặp gối */
const CHECK = P({ pel: [0, 0.9, -0.05], hip: [-8, -26, 0], chest: [16, -16, 0], head: [12, 0, 0], lh: [0.1, 1.52, 0.3], rh: [-0.1, 1.5, 0.27], le: [0.45, -1, 0.35], re: [-0.45, -1, 0.35], lf: [0.15, 0.6, 0.3], lk: [0.35, 0.8, 1], rf: [-0.1, 0.08, -0.08] });

const GUARD = P({
  pel: [0, 0.8, -0.05], chest: [12, -18, 0], head: [10, 0, 0], lh: [0.08, 1.5, 0.34], rh: [-0.09, 1.47, 0.32],
  le: [0.35, -1, 0.35], re: [-0.35, -1, 0.35],
});
const CGUARD = P({
  pel: [0, 0.48, -0.08], chest: [26, -16, 0], head: [8, 0, 0], lh: [0.08, 1.08, 0.42], rh: [-0.09, 1.04, 0.4],
  le: [0.35, -1, 0.35], re: [-0.35, -1, 0.35], lf: CROUCH.lf, rf: CROUCH.rf,
});
/** chào Vovinam: tay thép đặt lên tim */
export const SALUTE = P({
  pel: [0, 0.93, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [6, 0, 0], lh: [0.3, 0.86, 0.04], rh: [0.07, 1.3, 0.2],
  re: [-1, -0.35, 0.1], le: [1, 0, -0.4], lf: [0.11, 0.08, 0], rf: [-0.11, 0.08, 0],
});
const WIN = P({ rh: [-0.24, 2.0, 0.1], re: [-1, 0.2, 0.2], lh: [0.24, 0.98, 0.08], le: [1, 0, -0.3], chest: [-6, 0, 0], head: [-10, 0, 0], hip: [0, 0, 0] }, SALUTE);

const LIE = P({
  pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [-6, 25, 0], lh: [0.62, 1.2, -0.02], rh: [-0.55, 1.05, -0.04],
  lf: [0.2, 0.14, 0.05], rf: [-0.16, 0.24, 0.28], body: [-88, 0, -0.81], le: [0.4, -1, -0.1], re: [-0.4, -1, -0.1],
});
const AIR = P({
  pel: [0, 0.95, 0], hip: [-14, 0, 0], chest: [-12, 6, 0], head: [22, 0, 0], lh: [0.5, 1.5, 0.35], rh: [-0.45, 1.62, 0.3],
  lf: [0.17, 0.26, 0.42], rf: [-0.15, 0.34, 0.2], body: [-62, 0, -0.35],
});
const REEL: Record<'high' | 'mid' | 'low', Pose> = {
  high: P({ pel: [0, 0.84, -0.08], chest: [-24, -10, 6], head: [-30, 28, 0], lh: [0.3, 1.2, 0.3], rh: [-0.32, 1.12, 0.12] }),
  mid: P({ pel: [0, 0.78, -0.2], chest: [42, -14, 0], head: [22, 0, 0], lh: [0.12, 0.98, 0.26], rh: [-0.1, 0.94, 0.24] }),
  low: P({ pel: [0, 0.68, -0.06], chest: [34, -30, 8], head: [16, 0, 0], lh: [0.2, 0.8, 0.4], rh: [-0.16, 1.05, 0.24] }),
};

/** mỗi đòn: lấy đà → trúng → (theo đà) */
interface Anim { wind: Pose; hit: Pose; follow?: Pose }
const ATTACKS: Record<MoveId, Anim> = {
  jab: {
    wind: P({ lh: [0.14, 1.36, 0.26], chest: [8, -22, 0] }),
    hit: P({ pel: [0, 0.82, 0.12], chest: [10, -72, 0], hip: [0, -48, 0], lh: [0.02, 1.47, 0.98], rh: [-0.05, 1.42, 0.24], lf: [0.12, 0.08, 0.4], le: [0.5, -1, 0] }),
  },
  cross: {
    wind: P({ rh: [-0.2, 1.36, 0.1], chest: [8, -58, 0] }),
    hit: P({ pel: [0, 0.8, 0.16], chest: [14, 48, 0], hip: [0, 30, 0], rh: [0, 1.46, 1.02], lh: [0.12, 1.42, 0.26], lf: [0.12, 0.08, 0.42], rf: [-0.14, 0.12, -0.24], re: [-0.5, -1, 0] }),
  },
  finishP: {
    wind: P({ pel: [0, 0.76, 0.02], chest: [14, 34, 0], lh: [0.3, 1.25, 0.12] }),
    hit: P({ pel: [0, 0.76, 0.24], chest: [16, -70, 0], hip: [0, -55, 0], lh: [-0.1, 1.3, 0.34], le: [0.35, 0.1, 1], rh: [-0.2, 1.05, 0.05], lf: [0.1, 0.08, 0.62], rf: [-0.15, 0.1, -0.24] }),
  },
  elbow: {
    wind: P({ pel: [0, 0.76, 0], chest: [10, -66, 0], rh: [-0.3, 1.2, 0.02] }),
    hit: P({ pel: [0, 0.74, 0.26], chest: [18, 62, 0], hip: [0, 44, 0], rh: [0.1, 1.32, 0.4], re: [-0.3, 0.1, 1], lh: [0.24, 1.05, 0.08], lf: [0.12, 0.08, 0.6], rf: [-0.15, 0.12, -0.26] }),
  },
  lowP: {
    wind: P({ lh: [0.16, 0.9, 0.2] }, CROUCH),
    hit: P({ pel: [0, 0.48, 0.1], chest: [30, -66, 0], lh: [0.02, 0.72, 0.98], rh: [-0.06, 1.04, 0.32], lf: [0.14, 0.08, 0.4] }, CROUCH),
  },
  upper: {
    wind: P({ pel: [0, 0.5, 0], chest: [30, -52, -8], rh: [-0.22, 0.55, 0.14], lh: [0.16, 1.05, 0.34], lf: [0.14, 0.08, 0.4], rf: [-0.18, 0.12, -0.24] }),
    hit: P({ pel: [0, 0.9, 0.2], chest: [-12, 50, 0], hip: [0, 34, 0], head: [-12, 0, 0], rh: [-0.02, 1.86, 0.62], re: [-0.3, -1, 0.5], lh: [0.24, 1.08, 0.12], lf: [0.12, 0.08, 0.44], rf: [-0.14, 0.16, -0.16] }),
    follow: P({ pel: [0, 0.92, 0.18], chest: [-16, 58, 0], hip: [0, 38, 0], head: [-14, 0, 0], rh: [0.06, 2.02, 0.42], re: [-0.3, -1, 0.5], lh: [0.26, 1.02, 0.08], lf: [0.12, 0.08, 0.42], rf: [-0.14, 0.16, -0.16] }),
  },
  highK: {
    wind: P({ pel: [0, 0.88, 0.05], chest: [0, -20, -6], hip: [0, 10, 0], rf: [-0.3, 0.72, 0.12], rk: [-0.8, 0.5, 0.8], lf: [0.05, 0.08, 0.12] }),
    hit: P({ pel: [0.02, 0.92, 0.12], chest: [-26, 30, 14], hip: [-14, 70, 10], head: [12, -10, 0], rf: [0.02, 1.5, 0.92], rk: [-1, 0.4, 0.3], lf: [0.04, 0.08, 0.06], rh: [-0.42, 1.08, -0.16], lh: [0.2, 1.42, 0.3] }),
    follow: P({ pel: [0.02, 0.9, 0.1], chest: [-14, 52, 6], hip: [-6, 90, 6], rf: [0.55, 1.15, 0.6], rk: [-0.4, 0.8, 0.8], lf: [0.04, 0.08, 0.06], rh: [-0.4, 1.1, -0.1], lh: [0.24, 1.38, 0.2] }),
  },
  finishK: {
    wind: P({ pel: [0, 0.88, 0.05], chest: [0, 10, -6], hip: [0, 20, 0], rf: [-0.34, 0.8, 0.1], rk: [-0.8, 0.5, 0.8], lf: [0.05, 0.08, 0.12] }),
    hit: P({ pel: [0.02, 0.92, 0.14], chest: [-26, 40, 16], hip: [-14, 80, 10], head: [12, -10, 0], rf: [0, 1.54, 0.92], rk: [-1, 0.4, 0.3], lf: [0.04, 0.08, 0.06], rh: [-0.45, 1.05, -0.18], lh: [0.2, 1.4, 0.3] }),
    follow: P({ pel: [0.02, 0.9, 0.1], chest: [-12, 70, 6], hip: [-4, 100, 6], rf: [0.6, 1.0, 0.5], rk: [-0.2, 0.8, 0.8], lf: [0.04, 0.08, 0.06] }),
  },
  sideK: {
    wind: P({ pel: [0, 0.86, 0], hip: [0, -70, 0], chest: [-6, -70, 0], lf: [0.05, 0.85, 0.28], lk: [0.4, 0.8, 0.8], rf: [-0.08, 0.08, -0.05] }),
    hit: P({ pel: [0, 0.94, 0.12], hip: [-22, -88, 0], chest: [-44, -84, 0], head: [26, 0, 0], lf: [0, 1.14, 1.04], lk: [0.3, 1, 0.2], rf: [-0.06, 0.08, -0.06], rh: [-0.22, 1.2, -0.42], lh: [0.12, 1.12, 0.12] }),
  },
  spinK: {
    wind: P({ pel: [0, 0.82, 0.05], chest: [10, 40, 0], hip: [0, 20, 0], rf: [-0.12, 0.45, 0.16], lf: [0.06, 0.08, 0.04], body: [0, 170, 0], lh: [0.1, 1.25, 0.26], rh: [-0.1, 1.25, 0.26] }),
    hit: P({ pel: [0, 0.92, 0.1], hip: [-20, 90, 0], chest: [-42, 70, 0], head: [20, -10, 0], rf: [0, 1.2, 1.0], rk: [-0.4, 1, 0.3], lf: [0.05, 0.08, -0.02], lh: [0.35, 1.2, -0.2], rh: [-0.2, 1.05, 0.05], body: [0, 360, 0] }),
    follow: P({ pel: [0, 0.9, 0.06], hip: [-8, 110, 0], chest: [-18, 90, 0], rf: [0.5, 0.8, 0.6], rk: [-0.4, 1, 0.5], lf: [0.05, 0.08, -0.02], body: [0, 385, 0] }),
  },
  sweep: {
    wind: P({ pel: [0, 0.46, -0.02], chest: [40, 10, 0], rf: [-0.7, 0.1, -0.1], rk: [-0.6, 0.5, 0.6], lf: [0.1, 0.08, 0.1], lh: [0.3, 0.3, 0.42] }, CROUCH),
    hit: P({ pel: [0, 0.4, 0], chest: [28, 60, 14], hip: [0, 60, 0], rf: [0, 0.12, 1.02], rk: [-0.4, 1, 0.3], lf: [0.1, 0.08, 0.02], lh: [0.42, 0.1, 0.1], rh: [-0.3, 0.8, 0.1] }, CROUCH),
    follow: P({ pel: [0, 0.42, 0], chest: [28, 80, 10], hip: [0, 90, 0], rf: [0.72, 0.12, 0.6], rk: [0, 1, 0.5], lf: [0.05, 0.08, 0.02], lh: [0.42, 0.1, -0.1], rh: [-0.2, 0.85, 0.2] }, CROUCH),
  },
  flyK: {
    wind: P({ pel: [0, 0.6, 0], chest: [30, -20, 0], lh: [0.35, 0.9, -0.3], rh: [-0.35, 0.9, -0.3] }),
    hit: P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [14, 14, 0], head: [34, 0, 0], lf: [0.3, 0.1, 0.14], rf: [-0.24, 0.1, -0.12], lh: [0.42, 1.1, 0.05], rh: [-0.42, 1.0, -0.05], body: [-80, 70, 0.05], lk: [0, 0, 1], rk: [0, 0, 1] }),
    follow: P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [20, 24, 0], head: [34, 0, 0], lf: [0.04, 0.12, 0.14], rf: [-0.04, 0.12, -0.12], lh: [0.42, 1.1, 0.05], rh: [-0.42, 1.0, -0.05], body: [-84, 160, -0.3], lk: [0, 0, 1], rk: [0, 0, 1] }),
  },
  scissor: {
    wind: P({ pel: [0, 0.56, 0], chest: [34, -10, 0], lh: [0.35, 0.8, -0.35], rh: [-0.35, 0.8, -0.35] }),
    hit: P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [20, 0, 0], head: [36, 0, 0], lf: [0.4, 0.13, 0.12], rf: [-0.4, 0.13, 0.12], lh: [0.55, 1.2, -0.15], rh: [-0.55, 1.2, -0.15], lk: [1, 0, 0.6], rk: [-1, 0, 0.6], body: [-78, 12, 0] }),
    follow: P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [24, 0, 0], head: [36, 0, 0], lf: [0.12, 0.2, 0.2], rf: [-0.12, 0.2, 0.2], lh: [0.5, 1.2, -0.1], rh: [-0.5, 1.2, -0.1], body: [-84, 0, -0.5] }),
  },
  thrust: {
    wind: P({ chest: [8, -62, 0], rh: [-0.24, 1.16, -0.26], wd: [0.1, 0.1, 1] }, TS),
    hit: P({ pel: [0, 0.78, 0.16], hip: [0, -20, 0], chest: [16, -8, 0], rh: [-0.06, 1.24, 0.38], wd: [0.02, 0.1, 1], wg: [1, 0.4, 0], lf: [0.12, 0.08, 0.46] }, TS),
  },
  slash: {
    wind: P({ chest: [0, -60, 6], rh: [-0.24, 1.45, -0.12], wd: [-0.35, 0.95, -0.1], re: [-1, 0, -0.3] }, TS),
    hit: P({ pel: [0, 0.76, 0.16], hip: [0, 10, 0], chest: [20, 16, 0], rh: [0, 1.16, 0.34], wd: [0.12, 0, 1], wg: [1, 0.42, 0], lf: [0.12, 0.08, 0.46] }, TS),
    follow: P({ pel: [0, 0.74, 0.16], hip: [0, 22, 0], chest: [28, 40, 0], rh: [0.06, 0.95, 0.28], wd: [0.8, -0.35, 0.6], wg: [1, 0.42, 0], lf: [0.12, 0.08, 0.46] }, TS),
  },
  chop: {
    wind: P({ pel: [0, 0.88, 0], hip: [0, -10, 0], chest: [-14, -14, 0], rh: [-0.1, 1.66, 0], wd: [0.05, 0.75, -0.7], wg: [1, 0.36, 0], re: [-1, 0.2, 0.2], le: [1, 0.2, 0.2] }, TS),
    hit: P({ pel: [0, 0.7, 0.18], hip: [0, 0, 0], chest: [32, 0, 0], rh: [0, 1.1, 0.4], wd: [0, 0, 1], wg: [1, 0.38, 0], lf: [0.13, 0.08, 0.52] }, TS),
    follow: P({ pel: [0, 0.62, 0.18], hip: [0, 0, 0], chest: [44, 0, 0], rh: [0, 0.8, 0.38], wd: [0, -0.34, 1], wg: [1, 0.38, 0], lf: [0.13, 0.08, 0.52] }, TS),
  },
  lunge: {
    wind: P({ pel: [0, 0.7, -0.12], chest: [14, -66, 0], rh: [-0.25, 1.02, -0.34], wd: [0.08, 0.1, 1] }, TS),
    hit: P({ pel: [0, 0.68, 0.3], hip: [0, 0, 0], chest: [26, 8, 0], rh: [-0.02, 1.1, 0.52], wd: [0, 0.12, 1], wg: [1, 0.36, 0], lf: [0.12, 0.08, 0.7], rf: [-0.15, 0.12, -0.42] }, TS),
  },
  poke: {
    wind: P({ rh: [-0.24, 0.74, -0.2], wd: [0.1, -0.1, 1] }, TCROUCH),
    hit: P({ pel: [0, 0.5, 0.12], hip: [0, -10, 0], chest: [34, -6, 0], rh: [-0.08, 0.7, 0.34], wd: [0, -0.32, 1], wg: [1, 0.4, 0], lf: [0.14, 0.08, 0.44] }, TCROUCH),
  },
  poleUp: {
    wind: P({ pel: [0, 0.58, 0], chest: [32, -40, 0], rh: [-0.2, 0.76, 0], wd: [0.05, -0.35, 1], lf: [0.14, 0.08, 0.4] }, TS),
    hit: P({ pel: [0, 0.86, 0.16], hip: [0, 0, 0], chest: [-4, 6, 0], rh: [-0.05, 1.12, 0.3], wd: [0, 0.75, 0.85], wg: [1, 0.42, 0], lf: [0.12, 0.08, 0.44] }, TS),
    follow: P({ pel: [0, 0.92, 0.12], hip: [0, 6, 0], chest: [-16, 12, 0], rh: [-0.04, 1.36, 0.24], wd: [0, 1, 0.15], wg: [1, 0.42, 0], lf: [0.12, 0.08, 0.42] }, TS),
  },
  stomp: {
    wind: P({ pel: [0, 0.88, 0.02], rf: [-0.12, 0.66, 0.3], rk: [-0.3, 0.6, 1], lf: [0.05, 0.08, 0.08], rh: [-0.28, 1.1, 0], wd: [0.15, 0.9, 0.2] }, TS),
    hit: P({ pel: [0, 0.92, 0.12], hip: [-16, 10, 0], chest: [-24, -10, 0], head: [14, 0, 0], rf: [-0.02, 1.02, 1.0], rk: [-0.3, 1, 0.3], lf: [0.05, 0.08, 0], rh: [-0.3, 1.12, 0], wd: [0.2, 0.95, 0.1] }, TS),
  },
  hurl: {
    wind: P({ pel: [0, 0.82, -0.14], hip: [0, -54, 0], chest: [-12, -74, 0], head: [4, 58, 0], rh: [-0.3, 1.64, -0.36], re: [-1, -0.2, -0.4], wd: [0.1, 0.04, 1], lh: [0.14, 1.52, 0.52], le: [1, -0.3, 0.2], wg: [0, 0.45, 0], lf: [0.13, 0.12, 0.36], rf: [-0.18, 0.08, -0.36] }, TS),
    hit: P({ pel: [0, 0.8, 0.22], hip: [0, 18, 0], chest: [22, 30, 0], head: [-10, -20, 0], rh: [-0.06, 1.5, 0.66], re: [-1, 0.1, 0], wd: [0, 0, 1], lh: [0.34, 1.1, -0.1], wg: [0, 0.45, 0], lf: [0.12, 0.08, 0.6], rf: [-0.16, 0.16, -0.34] }, TS),
    follow: P({ pel: [0, 0.76, 0.24], hip: [0, 34, 0], chest: [36, 50, 0], head: [-20, -34, 0], rh: [0.12, 1.02, 0.6], re: [-1, 0.1, 0], lh: [0.36, 1.1, -0.2], lf: [0.12, 0.08, 0.6], rf: [-0.16, 0.18, -0.3] }),
  },
  poleSpin: {
    wind: P({ pel: [0, 0.78, 0], chest: [10, 20, 0], hip: [0, 10, 0], rh: [-0.12, 1.12, 0.22], wd: [-0.3, 0.05, 1], wg: [1, 0.38, 0], body: [0, 175, 0], lf: [0.1, 0.08, 0.16], rf: [-0.14, 0.08, -0.12] }, TS),
    hit: P({ pel: [0, 0.76, 0.1], hip: [0, 10, 0], chest: [16, 14, 0], rh: [0, 1.14, 0.38], wd: [0, 0, 1], wg: [1, 0.38, 0], body: [0, 360, 0], lf: [0.12, 0.08, 0.36] }, TS),
    follow: P({ pel: [0, 0.76, 0.1], hip: [0, 24, 0], chest: [16, 40, 0], rh: [0.05, 1.08, 0.32], wd: [0.75, -0.1, 0.65], wg: [1, 0.38, 0], body: [0, 372, 0], lf: [0.12, 0.08, 0.36] }, TS),
  },
  poleSweep: {
    wind: P({ chest: [26, -70, 0], rh: [-0.2, 0.56, 0.02], wd: [-0.9, -0.12, 0.35], wg: [1, 0.36, 0] }, TCROUCH),
    hit: P({ pel: [0, 0.46, 0.04], hip: [0, 0, 0], chest: [38, 4, 0], rh: [-0.03, 0.54, 0.32], wd: [0, -0.26, 1], wg: [1, 0.38, 0] }, TCROUCH),
    follow: P({ pel: [0, 0.46, 0.04], hip: [0, 24, 0], chest: [36, 46, 0], rh: [0.08, 0.5, 0.26], wd: [0.95, -0.2, 0.35], wg: [1, 0.38, 0] }, TCROUCH),
  },
  rush: {
    wind: P({ pel: [0, 0.64, -0.08], chest: [26, -64, 0], rh: [-0.26, 0.98, -0.36], wd: [0.05, 0.12, 1], lf: [0.12, 0.16, 0.5], rf: [-0.15, 0.1, -0.3] }, TS),
    hit: P({ pel: [0, 0.66, 0.32], hip: [0, 10, 0], chest: [30, 14, 0], rh: [0, 1.14, 0.56], wd: [0, 0.08, 1], wg: [1, 0.36, 0], lf: [0.12, 0.08, 0.78], rf: [-0.15, 0.12, -0.44] }, TS),
    follow: P({ pel: [0, 0.7, 0.28], hip: [0, 10, 0], chest: [16, 14, 0], rh: [-0.02, 1.2, 0.48], wd: [0, 0.3, 1], wg: [1, 0.36, 0], lf: [0.12, 0.08, 0.72], rf: [-0.15, 0.12, -0.4] }, TS),
  },
  ride: { wind: P({}, TS), hit: P({}, TS) }, // có tư thế riêng theo từng chặng, xem WHISTLE và PILLION
  palm: {
    wind: P({ lh: [0.12, 1.32, 0.24], chest: [4, -14, 0] }, HS),
    hit: P({ pel: [0, 0.82, 0.14], hip: [0, -44, 0], chest: [8, -64, 0], lh: [0.02, 1.46, 0.94], rh: [-0.12, 1.08, 0.24], lf: [0.12, 0.08, 0.42] }, HS),
  },
  palm2: {
    wind: P({ rh: [-0.2, 1.2, 0.06], chest: [6, -56, 0] }, HS),
    hit: P({ pel: [0, 0.8, 0.18], hip: [0, 28, 0], chest: [10, 44, 0], rh: [0, 1.45, 0.98], lh: [0.14, 1.14, 0.26], lf: [0.12, 0.08, 0.46] }, HS),
  },
  twinPalm: {
    wind: P({ pel: [0, 0.74, -0.06], hip: [0, 0, 0], chest: [6, 0, 0], lh: [0.2, 1.08, 0.1], rh: [-0.2, 1.08, 0.1], le: [1, -0.4, -0.6], re: [-1, -0.4, -0.6] }, HS),
    hit: P({ pel: [0, 0.74, 0.26], hip: [0, 0, 0], chest: [18, 0, 0], lh: [0.11, 1.26, 0.9], rh: [-0.11, 1.26, 0.9], lf: [0.13, 0.08, 0.6], rf: [-0.15, 0.1, -0.28] }, HS),
  },
  qi: {
    wind: P({ pel: [0, 0.7, -0.08], chest: [4, -56, 0], lh: [0.02, 1.02, 0.2], rh: [-0.26, 1.0, 0.0], re: [-1, -0.3, -0.6] }, HS),
    hit: P({ pel: [0, 0.74, 0.12], hip: [0, 6, 0], chest: [8, 6, 0], lh: [0.12, 1.36, 0.78], rh: [-0.1, 1.2, 0.84], lf: [0.13, 0.08, 0.44] }, HS),
  },
  choke: {
    wind: P({ pel: [0, 0.8, 0], chest: [6, -34, 0], head: [8, 0, 0], lh: [0.12, 1.0, 0.22], rh: [-0.3, 1.62, -0.1], re: [-1, 0.2, -0.3] }, HS),
    hit: P({ pel: [0, 0.78, 0.18], hip: [0, 10, 0], chest: [14, 16, 0], lh: [0.14, 1.18, 0.36], rh: [-0.06, 1.42, 0.82], lf: [0.13, 0.08, 0.5] }, HS),
  },
  zap: {
    wind: P({ pel: [0, 0.72, -0.04], chest: [2, -40, 0], lh: [0.0, 1.14, 0.3], rh: [-0.3, 1.1, 0.2], le: [1, -0.4, -0.2], re: [-1, -0.4, -0.2] }, ORB),
    hit: P({ pel: [0, 0.76, 0.14], hip: [0, 0, 0], chest: [10, 0, 0], head: [-4, 0, 0], lh: [0.13, 1.36, 0.8], rh: [-0.13, 1.36, 0.8], lf: [0.15, 0.08, 0.44], rf: [-0.17, 0.08, -0.3] }, HS),
  },
  fanSlap: {
    wind: P({ pel: [0, 0.8, 0], chest: [4, -70, 0], rh: [-0.52, 1.5, -0.12], re: [-1, -0.2, -0.4], lh: [0.2, 1.3, 0.3] }),
    hit: P({ pel: [0, 0.8, 0.22], chest: [8, 44, 0], hip: [0, 36, 0], rh: [0.02, 1.36, 0.72], re: [-1, -0.2, 0.2], lh: [0.3, 1.08, -0.04], lf: [0.12, 0.08, 0.56], rf: [-0.15, 0.12, -0.26] }),
    follow: P({ pel: [0, 0.8, 0.2], chest: [8, 70, 0], hip: [0, 46, 0], rh: [0.4, 1.3, 0.42], re: [-0.8, 0, 0.6], lh: [0.32, 1.0, -0.12], lf: [0.12, 0.08, 0.54], rf: [-0.15, 0.12, -0.26] }),
  },
  garlic: {
    wind: P({ pel: [0, 0.8, 0], chest: [4, -56, 0], rh: [-0.36, 1.3, -0.14], re: [-1, -0.3, -0.5], lh: [0.24, 1.5, 0.34] }),
    hit: P({ pel: [0, 0.85, 0.16], hip: [0, -16, 0], chest: [10, -34, 0], lh: [0.08, 1.54, 0.62], le: [1, -0.4, 0], rh: [-0.3, 1.4, 0.06], re: [-1, -0.2, -0.4], lf: [0.13, 0.08, 0.42], rf: [-0.16, 0.1, -0.24] }),
  },
  fan: { wind: STANCE, hit: STANCE },
  roundK: {
    wind: P({ pel: [0, 0.9, 0.05], chest: [0, -10, -6], hip: [0, 10, 0], rf: [-0.36, 0.6, 0.0], rk: [-0.8, 0.5, 0.8], lf: [0.08, 0.1, 0.12], rh: [-0.3, 1.2, -0.1] }, MS),
    hit: P({ pel: [0.02, 0.95, 0.14], chest: [-18, 34, 14], hip: [-10, 74, 8], head: [10, -14, 0], rf: [0.04, 1.2, 0.95], rk: [-1, 0.4, 0.3], lf: [0.04, 0.12, 0.05], rh: [-0.42, 1.0, -0.3], lh: [0.14, 1.52, 0.3] }, MS),
    follow: P({ pel: [0.02, 0.92, 0.1], chest: [-6, 60, 6], hip: [-4, 96, 6], rf: [0.55, 0.85, 0.5], rk: [-0.2, 0.8, 0.8], lf: [0.04, 0.1, 0.05] }, MS),
  },
  lowK: {
    wind: P({ pel: [0, 0.84, 0.04], chest: [8, -30, -4], rf: [-0.36, 0.35, -0.12], rk: [-0.8, 0.4, 0.8], lf: [0.1, 0.08, 0.14] }, MS),
    hit: P({ pel: [0.02, 0.84, 0.14], chest: [4, 30, 10], hip: [-4, 66, 6], rf: [0.04, 0.5, 0.92], rk: [-1, 0.5, 0.3], lf: [0.08, 0.08, 0.08], rh: [-0.4, 1.0, -0.22], lh: [0.14, 1.5, 0.3] }, MS),
    follow: P({ pel: [0.02, 0.84, 0.1], chest: [8, 52, 4], hip: [0, 86, 4], rf: [0.5, 0.36, 0.55], rk: [-0.2, 0.8, 0.8], lf: [0.08, 0.08, 0.06] }, MS),
  },
  teep: {
    wind: P({ pel: [0, 0.9, 0], chest: [2, -20, 0], lf: [0.08, 0.78, 0.26], lk: [0.2, 0.7, 1], rf: [-0.08, 0.08, -0.05] }, MS),
    hit: P({ pel: [0, 0.94, 0.12], hip: [-18, -14, 0], chest: [-26, -20, 0], head: [18, 0, 0], lf: [0.02, 1.08, 1.06], lk: [0.2, 1, 0.3], rf: [-0.07, 0.12, -0.04], lh: [0.26, 1.25, 0.1], rh: [-0.14, 1.42, 0.22] }, MS),
  },
  backElbow: {
    wind: P({ pel: [0, 0.82, 0.05], chest: [10, 30, 0], hip: [0, 16, 0], body: [0, 170, 0], lh: [0.12, 1.42, 0.2], rh: [-0.14, 1.4, 0.14], lf: [0.1, 0.08, 0.1], rf: [-0.14, 0.08, -0.1] }, MS),
    hit: P({ pel: [0, 0.84, 0.2], hip: [0, 30, 0], chest: [6, 56, 0], body: [0, 360, 0], rh: [0.06, 1.48, 0.32], re: [-0.35, 0.15, 1], lh: [0.2, 1.36, 0.16], lf: [0.12, 0.08, 0.42] }, MS),
    follow: P({ pel: [0, 0.84, 0.18], hip: [0, 44, 0], chest: [8, 86, 0], body: [0, 372, 0], rh: [0.16, 1.42, 0.2], re: [0, 0.1, 1], lh: [0.24, 1.3, 0.1], lf: [0.12, 0.08, 0.4] }, MS),
  },
  clinch: {
    wind: P({ pel: [0, 0.84, 0.04], chest: [4, -8, 0], lh: [0.3, 1.5, 0.16], rh: [-0.3, 1.5, 0.12], lf: [0.12, 0.2, 0.34], rf: [-0.15, 0.08, -0.26] }, MS),
    hit: P({ pel: [0, 0.86, 0.14], hip: [0, 0, 0], chest: [14, 0, 0], lh: [0.09, 1.52, 0.6], rh: [-0.09, 1.52, 0.6], le: [1, -0.5, 0], re: [-1, -0.5, 0], lf: [0.12, 0.08, 0.36], rf: [-0.15, 0.1, -0.22] }, MS),
  },
  climb: {
    wind: P({ pel: [0, 0.64, 0], chest: [26, -6, 0], lh: [0.3, 1.2, 0.1], rh: [-0.3, 1.2, 0.1], lf: [0.13, 0.08, 0.28], rf: [-0.16, 0.12, -0.3] }, MS),
    hit: P({ pel: [0, 0.92, 0.12], hip: [0, 0, 0], chest: [10, 0, 0], lh: [0.16, 1.5, 0.52], rh: [-0.16, 1.5, 0.52], lf: [0.2, 0.42, 0.34], rf: [-0.16, 0.24, -0.12], lk: [0.6, 0.6, 0.8] }, MS),
  },
  groundP: {
    wind: P({ pel: [0, 0.8, 0.05], chest: [6, -50, 0], rh: [-0.3, 1.75, 0.0], re: [-1, 0.2, 0], lh: [0.2, 1.2, 0.4] }),
    hit: P({ pel: [0, 0.42, 0.24], chest: [58, 24, 0], hip: [10, 20, 0], rh: [0, 0.2, 0.86], lh: [0.24, 0.75, 0.4], lf: [0.2, 0.08, 0.5], rf: [-0.18, 0.12, -0.2] }),
  },
  throwF: {
    wind: P({ lh: [0.22, 1.3, 0.45], rh: [-0.22, 1.3, 0.45], chest: [10, 0, 0] }),
    hit: P({ pel: [0, 0.8, 0.14], hip: [0, 0, 0], chest: [16, 0, 0], lh: [0.17, 1.32, 0.68], rh: [-0.17, 1.3, 0.68], lf: [0.14, 0.08, 0.38] }),
  },
  throwB: {
    wind: P({ lh: [0.22, 1.2, 0.45], rh: [-0.22, 1.2, 0.45], chest: [14, 0, 0] }),
    hit: P({ pel: [0, 0.74, 0.14], hip: [0, 0, 0], chest: [20, 0, 0], lh: [0.17, 1.16, 0.68], rh: [-0.17, 1.14, 0.68], lf: [0.14, 0.08, 0.38] }),
  },
};

// ---- quật: người đánh / người bị quật ----
const LIFT = P({ pel: [0, 0.82, 0], hip: [0, 0, 0], chest: [-14, 0, 0], lh: [0.2, 1.72, 0.4], rh: [-0.2, 1.72, 0.4], head: [-14, 0, 0] });
const SLAM = P({ pel: [0, 0.56, 0.12], hip: [10, 0, 0], chest: [58, 0, 0], lh: [0.2, 0.5, 0.72], rh: [-0.2, 0.5, 0.72], lf: [0.18, 0.08, 0.42], rf: [-0.18, 0.12, -0.26] });
const OVER = P({ pel: [0, 0.8, 0.02], hip: [-14, 0, 0], chest: [-46, 0, 0], head: [-26, 0, 0], lh: [0.2, 1.72, -0.42], rh: [-0.2, 1.72, -0.42] });
const TOSS = P({ pel: [0, 0.7, 0.06], hip: [-20, 0, 0], chest: [-66, 20, 0], head: [-30, 30, 0], lh: [0.3, 1.15, -0.72], rh: [-0.3, 1.15, -0.72] });
const HELD = P({ pel: [0, 0.86, 0], hip: [0, 0, 0], chest: [-8, 0, 0], head: [-14, 0, 0], lh: [0.3, 1.25, 0.3], rh: [-0.3, 1.2, 0.3] });
const TUMBLE = P({ body: [-60, 0, 0.1] }, AIR);

// ---- kẹp cổ: bàn chân người đánh do Rig kéo thẳng tới cổ đối thủ ----
const GRIP = P({ body: [-80, 14, 0], lh: [0.5, 1.3, -0.25], rh: [-0.5, 1.3, -0.25] }, ATTACKS.scissor.hit);
// vặn mình quanh trục dọc: ngửa → úp, kéo cổ đối thủ xoay theo
const YANK = P({ body: [-78, 165, -0.5], chest: [6, 0, 0], head: [-10, 0, 0], lh: [0.42, 1.35, 0.3], rh: [-0.42, 1.35, 0.3] }, GRIP);
const SPRAWL = P({ body: [-84, 200, -0.76], chest: [0, 0, 0], head: [-20, 0, 0], lf: [0.18, 0.12, 0], rf: [-0.2, 0.2, 0.1], lk: [0.3, 0, 1], rk: [-0.3, 0, 1], lh: [0.4, 1.3, 0.24], rh: [-0.4, 1.3, 0.24] }, GRIP);
const CHOKED = P({ pel: [0, 0.82, 0.02], hip: [0, 0, 0], chest: [16, 0, 0], head: [20, 0, 0], lh: [0.13, 1.4, 0.24], rh: [-0.13, 1.4, 0.24], le: [1, -0.5, 0.2], re: [-1, -0.5, 0.2] });
const FLIP = P({ pel: [0, 0.95, 0], lh: [0.5, 1.6, 0.2], rh: [-0.5, 1.55, 0.2], lf: [0.32, 0.14, 0.1], rf: [-0.3, 0.3, 0.2] }, CHOKED);

/** đối thủ bị kẹp lật ngang 270° quanh chính điểm cổ đang bị khóa, rồi rơi ngửa */
function flipped(t: number): Pose {
  const S = SCISSOR, u = Math.max(0, Math.min(1, (t - S.clamp) / (S.slam - S.clamp)));
  const p = keys(t, [[0, CHOKED], [S.clamp, CHOKED], [S.clamp + 9, FLIP], [S.slam - 7, FLIP], [S.slam, { ...LIE, body: [0, 0, 0] }]]);
  if (!u) return p;
  const roll = 270 * (u + ease(u)) / 2, a = (roll * Math.PI) / 180;
  const neck = 1.4 - 1.26 * Math.pow(u, 1.4), arm = SCISSOR_ARM + p.pel[1] - 0.95;
  const turn = -90 * ease((t - S.slam + 12) / 12);
  return { ...p, body: [0, turn, neck - arm * Math.cos(a) - 0.95], flip: [roll, arm * Math.sin(a), 0] };
}

// ---------- nội suy ----------
const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function mix(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const o = {} as Pose;
  for (const k in b) o[k as keyof Pose] = mix3(a[k as keyof Pose], b[k as keyof Pose], t);
  return o;
}
/** bỏ bớt vòng xoay nguyên để khi chuyển tư thế không quay ngược lại */
export function unwind(from: Pose, to: Pose): Pose {
  const turns = (i: 0 | 1) => Math.round((from.body[i] - to.body[i]) / 360) * 360;
  const x = turns(0), y = turns(1);
  return x || y ? { ...from, body: [from.body[0] - x, from.body[1] - y, from.body[2]] } : from;
}
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const snap = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t; };
const keys = (t: number, ks: [number, Pose, ((t: number) => number)?][]): Pose => {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) return mix(ks[i - 1][1], ks[i][1], (ks[i][2] ?? ease)((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  }
  return ks[ks.length - 1][1];
};

function attackPose(id: MoveId, t: number, [stand, low]: [Pose, Pose]): Pose {
  const m = MOVES[id], a = ATTACKS[id], end = m.startup + m.active, T = total(m);
  const sit = m.crouching && id !== 'groundP', rest0 = sit ? low : stand;
  const spin = Math.round((a.follow ?? a.hit).body[1] / 360) * 360;
  const rest: Pose = spin ? { ...rest0, body: [0, spin, 0] } : rest0;
  const ks: Parameters<typeof keys>[1] = [
    [0, rest0], [m.startup * 0.55, a.wind], [m.startup, a.hit, snap], [end + 1, a.hit],
  ];
  if (a.follow) ks.push([end + 6, a.follow]);
  ks.push([T - 2, rest]);
  return keys(t, ks);
}

function walkPose(f: Fighter, phase: number): Pose {
  if (CHARS[f.char].muay) {
    // bước diễu: chân nào bước thì gối nhấc ngang hông, thân đung đưa theo
    const dir = f.state === 'walkF' ? 1 : -1, w = phase * 0.2, s = -Math.cos(w) * dir, up = Math.sin(w), L = ease(up * 1.15), R = ease(-up * 1.15);
    return P({
      pel: [(R - L) * 0.035, 0.85 + Math.abs(up) * 0.03, 0.02 * dir], chest: [8, 0, (R - L) * 4],
      lf: [0.12, 0.08 + L * 0.42, 0.2 + s * 0.12 + L * 0.06], rf: [-0.14, 0.08 + R * 0.4, -0.2 - s * 0.12 + R * 0.3], lk: [0.25, 0.4, 1], rk: [-0.25, 0.4, 1],
    });
  }
  const dir = f.state === 'walkF' ? 1 : -1, s = Math.sin(phase * 0.3 * dir), c = Math.cos(phase * 0.3 * dir);
  return P({
    pel: [0, 0.84 + Math.abs(s) * 0.015, 0.02 * dir],
    lf: [0.12, 0.08 + Math.max(0, c) * 0.07, 0.24 + s * 0.13], rf: [-0.15, 0.08 + Math.max(0, -c) * 0.07, -0.24 - s * 0.13],
  });
}

/** tư thế mong muốn của võ sĩ ở khung hình hiện tại */
export function poseFor(f: Fighter, clock: number, foe: Fighter): Pose {
  const p = basePose(f, clock, foe);
  if (CHARS[f.char].muay && ['idle', 'walkF', 'walkB', 'dash', 'backdash', 'step'].includes(f.state)) {
    const b = Math.sin(clock * 0.16), idle = f.state === 'idle';
    // đứng: nhịp chân trước, cứ ba nhịp lại co gối lên cao một lần; đi: mỗi bước đều nhấc gối cao
    const n = clock * 0.08 / Math.PI, beat = Math.max(0, Math.sin(n * Math.PI)), high = Math.floor(n) % 6 === 4;
    return { ...p, pel: [p.pel[0], p.pel[1] + 0.03 + b * 0.012, p.pel[2] - 0.02], hip: MS.hip, chest: [p.chest[0] - 2, MS.chest[1], p.chest[2]], head: MS.head, lh: [MS.lh[0], MS.lh[1] + b * 0.018, MS.lh[2] + p.pel[2]], rh: [MS.rh[0], MS.rh[1] - b * 0.018, MS.rh[2] + p.pel[2]], le: MS.le, re: MS.re, ...(idle ? { lf: high ? hoist(beat, [0.12, 0.09, 0.2]) : [0.12, 0.09 + beat * 0.07, 0.2] as V3, rf: MS.rf } : {}) };
  }
  if (CHARS[f.char].palm && ['idle', 'walkF', 'walkB', 'dash', 'backdash', 'step'].includes(f.state)) {
    const b = Math.sin(clock * 0.06) * 0.03; // hai tay đảo chậm như vờn khí
    return { ...p, chest: [p.chest[0] - 6, HS.chest[1], p.chest[2]], lh: [HS.lh[0], HS.lh[1] + b, HS.lh[2] + p.pel[2]], rh: [HS.rh[0], HS.rh[1] - b, HS.rh[2] + p.pel[2]] };
  }
  return hasPole(f) && !['pickup', 'attack', 'hit', 'air', 'getup', 'throwing', 'thrown', 'ringout', 'win', 'call', 'mount', 'ride', 'dismount'].includes(f.state) ? arm(p, f.state, f.low) : p;
}
export const saluteOf = (f: Fighter) => (CHARS[f.char].dance ? { ...STAND, rh: [-0.3, 0.98, 0.05], re: [-1, 0, -0.6], chest: [-5, 0, -3], head: [-8, 0, 5] } as Pose : CHARS[f.char].pole ? SWAGGER : CHARS[f.char].palm ? ORB : CHARS[f.char].muay ? WAI : SALUTE);

function basePose(f: Fighter, clock: number, foe: Fighter): Pose {
  const t = f.t;
  switch (f.state) {
    case 'idle': {
      const b = Math.sin(clock * 0.085 + f.id * 2);
      return P({
        pel: [0, 0.835 + b * 0.012, 0], chest: [8 + b * 1.5, -38, 0],
        lh: [0.13, 1.34 + b * 0.02, 0.4], rh: [-0.08, 1.24 + b * 0.025, 0.24],
      });
    }
    case 'walkF': case 'walkB': return walkPose(f, t);
    case 'crouch': return CROUCH;
    case 'guard': {
      if (!CHARS[f.char].muay || f.low) return f.low ? CGUARD : GUARD;
      const b = Math.sin(clock * 0.14) * 0.02;
      return { ...CHECK, pel: [0, CHECK.pel[1] + b * 0.6, CHECK.pel[2]], lf: [CHECK.lf[0], CHECK.lf[1] + b, CHECK.lf[2]] };
    }
    case 'block': {
      const g = f.low ? CGUARD : CHARS[f.char].muay ? CHECK : GUARD, k = Math.max(0, 1 - t / 8);
      return { ...g, pel: [0, g.pel[1] - 0.03 * k, g.pel[2] - 0.1 * k], chest: [g.chest[0] - 12 * k, g.chest[1], 0] };
    }
    case 'dash': {
      const u = Math.sin(Math.min(1, t / 16) * Math.PI);
      return mix(STANCE, P({ pel: [0, 0.78, 0.1], chest: [22, -34, 0], lf: [0.12, 0.13, 0.46], rf: [-0.15, 0.18, -0.4] }), u);
    }
    case 'backdash': {
      const u = Math.sin(Math.min(1, t / 20) * Math.PI);
      return mix(STANCE, P({ pel: [0, 0.8, -0.08], chest: [-2, -40, 0], lf: [0.12, 0.2, 0.36], rf: [-0.15, 0.1, -0.42] }), u);
    }
    case 'step': {
      const u = Math.sin(Math.min(1, t / 24) * Math.PI), s = f.stepDir * (Math.cos(f.face) > 0 ? 1 : 1);
      return mix(STANCE, P({ pel: [0, 0.76, 0], chest: [14, -30, 10 * s], lf: [0.26, 0.12, 0.2], rf: [-0.28, 0.12, -0.2] }), u);
    }
    case 'attack': return attackPose(f.move!, t, stanceOf(f));
    case 'hit': if (f.jolt) return keys(t, [[0, shocked(t)], [Math.max(10, f.stun - 8), shocked(t)], [Math.max(14, f.stun), STANCE]]);
      return keys(t, [[0, STANCE], [3, REEL[f.hitHeight]], [Math.max(6, f.stun * 0.55), REEL[f.hitHeight]], [Math.max(8, f.stun), STANCE]]);
    case 'air': {
      const fall = Math.max(0, Math.min(1, 0.5 - f.vy * 9));
      return mix(AIR, { ...LIE, body: [-84, 0, -0.68] }, fall * 0.8);
    }
    case 'down': return keys(t, [[0, LIE], [4, { ...LIE, body: [-84, 0, -0.74], lf: [0.2, 0.2, 0.2] }], [9, LIE]]);
    case 'getup': return keys(t, [[0, LIE], [13, P({ pel: [0, 0.42, -0.1], chest: [30, 20, 0], rh: [-0.4, 0.1, -0.2], lh: [0.2, 0.7, 0.35] }, CROUCH)], [18, CROUCH], [28, STANCE]]);
    case 'throwing': {
      if (f.move === 'scissor') return keys(t, [[0, GRIP], [SCISSOR.clamp, GRIP], [SCISSOR.twist, YANK, snap], [SCISSOR.slam, SPRAWL], [SCISSOR.slam + 8, SPRAWL], [SCISSOR.slam + 22, { ...CROUCH, body: [0, 360, 0] }], [SCISSOR.total, { ...STANCE, body: [0, 360, 0] }]]);
      if (f.move === 'climb') return mauling(t);
      if (f.move === 'clinch') return kneeing(t);
      if (f.move === 'garlic') return feeding(t);
      if (f.move === 'choke') {
        const C = CHOKE, h = ATTACKS.choke.hit, b = Math.max(0, 1 - ((t - C.hold) % C.beat) / 6) * 0.05, pull: Pose = t > C.hold + C.beat && t < C.release ? { ...STRANGLE, pel: [0, 0.8, -0.1 - b], lh: [0.2 + b, 1.36, 0.1 - b], rh: [-0.2 - b, 1.36, 0.1 - b] } : STRANGLE;
        return keys(t, [[0, h], [C.spin, { ...h, lh: [0.12, 1.36, 0.6], rh: [-0.12, 1.36, 0.6] }], [C.hold, pull], [C.release, pull], [C.release + 7, P({ pel: [0, 0.76, 0.1], chest: [10, 60, 0], hip: [0, 24, 0], rh: [0.35, 1.3, 0.4], lh: [0.4, 1.1, 0.1] }, HS), snap], [C.out + 6, P({ chest: [6, 30, 0], rh: [0.1, 1.2, 0.4], lh: [0.2, 1.05, 0.2] }, HS)], [C.total, HS]]);
      }
      if (f.move === 'zap') {
        const j = Math.sin(t * 2.1) * 0.012, h = ATTACKS.zap.hit, on: Pose = { ...h, lh: [h.lh[0], h.lh[1] + j, h.lh[2]], rh: [h.rh[0], h.rh[1] - j, h.rh[2]] };
        return keys(t, [[0, on], [ZAP.blast, on], [ZAP.blast + 4, ATTACKS.twinPalm.hit], [ZAP.blast + 12, ATTACKS.twinPalm.hit], [ZAP.total, HS]]);
      }
      const back = f.move === 'throwB', mid = (THROW.escape + THROW.slam) / 2;
      return keys(t, [
        [0, ATTACKS[f.move!].hit], [THROW.escape, ATTACKS[f.move!].hit], [mid, back ? OVER : LIFT],
        [THROW.slam, back ? TOSS : SLAM, snap], [THROW.slam + 6, back ? TOSS : SLAM], [THROW.total, STANCE],
      ]);
    }
    case 'thrown': {
      if (foe.move === 'scissor') return flipped(foe.t);
      if (foe.move === 'climb') return mauled(foe.t);
      if (foe.move === 'clinch') return kneed(foe.t);
      if (foe.move === 'garlic') return stuffed(foe.t);
      if (foe.move === 'zap') return shocked(foe.t);
      if (foe.move === 'choke') return keys(foe.t, [[0, REEL.high], [CHOKE.spin, YANKED], [CHOKE.hold, strangled(foe.t)], [CHOKE.release, strangled(foe.t)], [CHOKE.out, P({ lh: [0.62, 1.4, 0], rh: [-0.62, 1.4, 0], chest: [0, 0, 8], hip: [0, 0, 0] })]]);
      const back = foe.move === 'throwB', mid = (THROW.escape + THROW.slam) / 2;
      // quăng ra sau: lộn qua đầu người quật rồi rơi ngửa
      const land: Pose = back ? { ...LIE, body: [272, 0, -0.81] } : LIE;
      const fly: Pose = back ? { ...TUMBLE, body: [95, 0, 0.05] } : TUMBLE;
      return keys(foe.t, [[0, HELD], [THROW.escape, HELD], [mid, fly], [THROW.slam, land, snap]]);
    }
    case 'pickup': {
      const reach = P({ pel: [0, 0.46, 0.04], hip: [16, -10, 0], chest: [56, 12, 0], head: [-14, 0, 0], rh: [-0.06, 0.14, 0.5], re: [-1, 0.3, -0.2], lh: [0.26, 0.7, 0.24], lf: [0.17, 0.08, 0.3], rf: [-0.19, 0.12, -0.24], wd: [0.9, 0.06, 0.4], wg: [0, 0.45, 0] });
      return keys(t, [[0, CROUCH], [SPEAR.grab - 3, reach], [SPEAR.grab + 1, reach], [SPEAR.pickup, f.armed ? TS : STANCE]]);
    }
    case 'cast': if (CHARS[f.char].dance) return fanDance(t + 34);
    { // khớp với các chặng của Squad
      const w = Math.sin(t * 0.25) * 0.05, z = ATTACKS.zap, on: Pose = { ...SUMMON, lh: [0.42 + w, 1.78, 0.12], rh: [-0.42 - w, 1.78, 0.12] }, E = SQUAD.enter;
      return t < E - 14 ? on : keys(t, [[E - 14, on], [E + 6, z.wind], [E + SQUAD.fire - 5, z.wind], [E + SQUAD.fire, z.hit, snap], [E + SQUAD.fire + 12, z.hit], [E + SQUAD.fire + SQUAD.rest, HS]]);
    }
    case 'call': {
      if (CHARS[f.char].dance) return mix(STANCE, fanDance(t), ease(t / 12));
      if (CHARS[f.char].palm) return keys(t, [[0, HS], [12, ORB], [24, SUMMON, snap], [40, SUMMON]]);
      const w = Math.sin(t * 0.32) * 0.14, wave = P({ lh: [0.3 + w, 1.86, 0.12] }, WAVE);
      return t < 26 ? WHISTLE : keys(t, [[26, WHISTLE], [36, wave]]);
    }
    case 'mount': return keys(t, [[0, WAVE], [12, P({ pel: [0, 0.98, -0.2], lf: [0.2, 0.4, -0.05], rf: [-0.38, 0.75, -0.45], rk: [-1, 0.3, 0.4], lh: [0.2, 1.4, 0] }, PILLION)], [26, PILLION]]);
    case 'ride': {
      const b = Math.sin(clock * 0.21) * 0.012, p = f.aim ? LANCE : PILLION;
      return { ...p, pel: [p.pel[0], p.pel[1] + b, p.pel[2]], rh: [p.rh[0], p.rh[1] + (f.aim ? 0 : Math.max(0, Math.sin(clock * 0.13)) * 0.22), p.rh[2]] };
    }
    case 'dismount': return keys(t, [[0, PILLION], [7, P({ pel: [0, 0.8, 0], lf: [0.2, 0.2, 0.25], rf: [-0.22, 0.2, -0.25] }, TS)], [14, TCROUCH], [26, TS]]);
    case 'ringout': return { ...AIR, body: [-50 - t * 0.6, 0, -0.2], lh: [0.6, 1.6 + Math.sin(t * 0.4) * 0.15, 0.1], rh: [-0.6, 1.6 - Math.sin(t * 0.4) * 0.15, 0.1] };
    case 'win': if (CHARS[f.char].dance) return mix(STANCE, fanDance(t), ease(t / 20));
      return keys(t, [[0, STANCE], [24, saluteOf(f)], [70, saluteOf(f)], [90, CHARS[f.char].pole ? { ...WIN, wd: [0.1, 1, 0.1] } : CHARS[f.char].palm ? ORB : WIN]]);
  }
}

/** số khung hòa trộn khi vừa đổi trạng thái */
export function blendFrames(f: Fighter): number {
  switch (f.state) {
    case 'attack': return 3;
    case 'hit': case 'block': case 'air': case 'thrown': case 'throwing': return 3;
    case 'down': return 5;
    case 'guard': return 4;
    default: return 8;
  }
}
