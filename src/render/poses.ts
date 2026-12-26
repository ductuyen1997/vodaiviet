/**
 * Tư thế viết theo vị trí bàn tay / bàn chân (mét, trong hệ tọa độ của võ sĩ: +z là phía trước,
 * +x là bên trái, y hướng lên). Khớp gối và khuỷu do IK tự tính.
 */
import { CHARS } from '../sim/chars';
import { MOVES, total, type MoveId } from '../sim/moves';
import { WHIRL, TRAM, COFFEE, CABLE, CART, HOIST as LEGS, HOOK, HULK, HEADSPIN, HORSE, LASH, SWOOP, ARMBAR, LEGBAR, POUND, BOT, MOB, COURT, RNC, SCISSOR, SCISSOR_ARM, CLIMB, CLINCH, CREW, GARLIC, hasPole, SPEAR, SQUAD, CHOKE, THROW, ZAP, ZEN, type Fighter } from '../sim/sim';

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
  wr: V3;             // bàn phím: lật quanh trục dài (độ), mức đặt nằm trên đùi 0..1 (không cầm gì: duỗi mũi chân); đu dây: dây treo ở chân 0..1
}

const STANCE: Pose = {
  pel: [0, 0.84, 0], hip: [0, -30, 0], chest: [8, -38, 0], head: [2, -6, 0],
  lh: [0.13, 1.34, 0.4], rh: [-0.08, 1.24, 0.24],
  lf: [0.12, 0.08, 0.27], rf: [-0.15, 0.08, -0.27],
  le: [0.6, -1, -0.2], re: [-0.7, -1, -0.2], lk: [0.25, 0, 1], rk: [-0.45, 0, 1],
  body: [0, 0, 0], flip: [0, 0, 0],
  wd: [-0.25, 0.95, -0.15], wg: [0, 0.45, 0], wr: [0, 0, 0],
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
/** ngồi thiền: khoanh chân, hai tay đặt trên gối; người nhấc nhẹ khỏi sàn theo nhịp thở */
const ZAZEN = P({
  pel: [0, 0.2, -0.04], hip: [0, 0, 0], chest: [2, 0, 0], head: [6, 0, 0], lh: [0.3, 0.4, 0.26], rh: [-0.3, 0.4, 0.26], le: [1, -0.4, -0.3], re: [-1, -0.4, -0.3],
  lf: [-0.13, 0.13, 0.27], rf: [0.13, 0.1, 0.33], lk: [1, 0.05, 0.55], rk: [-1, 0.05, 0.55], wd: [-0.12, 1, 0], wg: [0, 0.45, 0],
});
/** low là thế ngồi lúc bắt đầu và lúc đứng dậy, sit là thế thiền */
function meditating(f: Fighter, clock: number, low: Pose, sit: Pose, float = 0.09): Pose {
  const u = ease(Math.min(1, Math.max(0, f.t - ZEN.tap + 1) / 11)) * (1 - ease(Math.min(1, f.stun / ZEN.up))), b = Math.sin(clock * 0.07);
  return mix(low, { ...sit, chest: [sit.chest[0] + b * 1.6, sit.chest[1], sit.chest[2]], body: [sit.body[0], sit.body[1], sit.body[2] + float * (0.8 + b * 0.3)] }, u);
}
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

// ---- cầm bàn phím như cái vợt: tay phải nắm một đầu ----
const DS = P({ chest: [8, -40, 0], rh: [-0.24, 1.18, 0.2], re: [-1, -0.7, -0.2], wd: [-0.1, 0.92, 0.36], wr: [58, 0, 0] });
const DCROUCH = P({ chest: [22, -36, 0], rh: [-0.24, 0.82, 0.22], re: [-1, -0.5, -0.2], wd: [-0.1, 0.8, 0.55], wr: [58, 0, 0] }, CROUCH);
/** các tư thế chung, chỉnh lại cho người cầm bàn phím; thủ thì giơ ngang hai tay làm khiên */
function wield(p: Pose, state: Fighter['state'], low: boolean, cane = false): Pose {
  if (state === 'guard' || state === 'block') return { ...p, chest: [p.chest[0], 0, 0], rh: [-0.21, low ? 0.98 : 1.4, 0.4], re: [-1, -0.8, 0.2], le: [1, -0.8, 0.2], wd: [1, 0.06, 0], wg: [1, 0.36, 0], wr: [82, 0, 0] };
  if (state === 'crouch') return { ...p, chest: DCROUCH.chest, rh: DCROUCH.rh, re: DCROUCH.re, wd: DCROUCH.wd, wr: DCROUCH.wr };
  if (state === 'down') return { ...p, wd: [-0.5, 1, 0.1] };
  const bob = p.chest[0] - 8;
  if (cane) { const tap = state === 'walkF' || state === 'walkB' ? Math.max(0, p.lf[2] - 0.24) : 0; return { ...p, pel: [p.pel[0], p.pel[1] + 0.05, p.pel[2]], hip: GS.hip, chest: [GS.chest[0] + bob, GS.chest[1], p.chest[2]], head: GS.head, rh: [GS.rh[0], GS.rh[1] + tap * 0.5, GS.rh[2] + p.pel[2] + tap * 0.8], re: GS.re, wd: [0.04, -1, 0.12 + tap * 3], lh: [GS.lh[0], GS.lh[1], GS.lh[2] + p.pel[2]], le: GS.le, lf: [p.lf[0], p.lf[1], p.lf[2] * 0.75], rf: [p.rf[0], p.rf[1], p.rf[2] * 0.6] }; }
  return { ...p, chest: [p.chest[0], DS.chest[1], p.chest[2]], rh: [DS.rh[0], DS.rh[1] + bob * 0.006, DS.rh[2] + p.pel[2]], re: DS.re, wd: DS.wd, wr: DS.wr };
}
/** đẩy gọng kính, bàn phím vác vai */
const NERD = P({ pel: [0, 0.92, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [6, 0, 0], lf: [0.13, 0.08, 0.04], rf: [-0.13, 0.08, -0.03], lh: [0.04, 1.545, 0.17], le: [1, -0.6, 0.3], rh: [-0.25, 1.3, 0.16], re: [-1, -0.8, 0.1], wd: [-0.12, 0.75, -0.6], wr: [-30, 0, 0] });
/** ngồi xếp bằng, bàn phím trên đùi */
const LOTUS = P({ pel: [0, 0.17, -0.06], hip: [0, 0, 0], chest: [16, 0, 0], head: [8, 0, 0], lf: [-0.13, 0.09, 0.27], rf: [0.13, 0.12, 0.3], lk: [1, 0.35, 0.35], rk: [-1, 0.35, 0.35], lh: [0.11, 0.42, 0.33], rh: [-0.11, 0.42, 0.33], le: [1, -0.4, -0.2], re: [-1, -0.4, -0.2], wd: [1, 0, 0], wr: [0, 1, 0] });
/** hai tay múa trên bàn phím */
const typing = (t: number): Pose => {
  const tap = (k: number) => Math.max(0, Math.sin(t * 0.8 + k)) * 0.055, slide = (k: number) => Math.sin(t * 0.17 + k) * 0.05;
  return { ...LOTUS, chest: [16 + Math.sin(t * 0.1) * 2, Math.sin(t * 0.17) * 4, 0], head: [10 + Math.sin(t * 0.2) * 3, Math.sin(t * 0.13) * 8, 0], lh: [0.12 + slide(0), 0.405 + tap(0), 0.34], rh: [-0.12 + slide(1.3), 0.405 + tap(3.14), 0.34] };
};
/** gõ mật mã, đập phím Enter, đứng dậy gọi trời, chỉ tay cho robot bắn */
function coding(t: number): Pose {
  const G = BOT.granted, L = BOT.code + BOT.fall, F = BOT.code + BOT.stand + BOT.fire;
  if (t < G - 14) return typing(t);
  const up: Pose = { ...LOTUS, chest: [2, -10, 0], head: [-6, 0, 0], rh: [-0.24, 0.95, 0.2] }, down: Pose = { ...LOTUS, chest: [30, 8, 0], rh: [-0.13, 0.395, 0.34] };
  const sky = P({ pel: [0, 0.91, 0], hip: [0, 0, 0], chest: [-14, 0, 0], head: [-24, 0, 0], lh: [0.36, 1.94, 0.1], le: [1, 0.2, 0], rh: [-0.3, 1.2, 0.18], lf: [0.16, 0.08, 0.05], rf: [-0.16, 0.08, -0.03] }, DS);
  const point = P({ chest: [10, -50, 0], hip: [0, -34, 0], head: [2, 44, 0], lh: [0.1, 1.46, 0.95], le: [0.6, -1, 0] }, DS);
  return keys(t, [[G - 14, typing(G - 14)], [G - 6, up], [G, down, snap], [G + 5, down], [G + 24, sky], [L + 6, sky], [L + 28, NERD], [F - 24, NERD], [F - 10, point, snap], [F + BOT.beat * BOT.shots, point], [F + BOT.beat * BOT.shots + 24, DS]]);
}

// ---- Ông Hội Đồng: đứng chống ba toong, tay kia chắp sau lưng ----
const GS = P({ pel: [0, 0.89, -0.01], hip: [0, -12, 0], chest: [-4, -12, 0], head: [2, 4, 0], rh: [-0.27, 0.98, 0.3], re: [-1, -0.5, -0.3], wd: [0.04, -1, 0.12], lh: [0.12, 0.98, -0.2], le: [1, 0, -0.7], wr: [-90, 0, 0], lf: [0.13, 0.08, 0.14], rf: [-0.14, 0.08, -0.12] });
/** vuốt ria, cười ruồi */
const SMUG = P({ head: [-6, 10, 4], chest: [-8, -8, 0], lh: [0.05, 1.52, 0.17], le: [1, -0.7, 0.2] }, GS);
/** quỳ một gối, hai tay chắp vái, ba toong kẹp dọc tay */
const KOWTOW = P({ pel: [0, 0.44, 0], hip: [16, 0, 0], chest: [40, 0, 0], head: [12, 0, 0], lh: [0.03, 0.92, 0.42], rh: [-0.03, 0.92, 0.42], le: [0.9, -1, 0], re: [-0.9, -1, 0], lf: [0.14, 0.08, 0.26], rf: [-0.14, 0.12, -0.42], wd: [-0.2, -0.75, 0.5] });
/** quỳ xuống vái lia lịa rồi bật lên chọc */
function begging(t: number): Pose {
  const m = MOVES.baS, a = ATTACKS.baS, up: Pose = { ...KOWTOW, chest: [14, 0, 0], head: [-4, 0, 0], lh: [0.03, 1.16, 0.36], rh: [-0.03, 1.16, 0.36] }, end = m.startup + m.active;
  return keys(t, [[0, GS], [8, up], [13, KOWTOW], [18, up], [23, KOWTOW], [28, P({ pel: [0, 0.5, 0.02], chest: [30, -50, 0], hip: [8, -20, 0], head: [-8, 40, 0], rh: [-0.3, 0.9, -0.1], wd: [0.1, 0.05, 1] }, KOWTOW)], [m.startup, a.hit, snap], [end + 4, a.hit], [total(m) - 2, GS]]);
}
/** móc trúng cổ: ngả người giật gậy về bên hông, co chân trái rồi đạp thẳng vào bụng */
function hooking(t: number): Pose {
  const C = HOOK, out = ATTACKS.baH.hit;
  const yank = P({ pel: [0, 0.8, -0.14], hip: [-4, -20, 0], chest: [-16, -34, 0], head: [6, 30, 0], rh: [-0.34, 1.2, -0.04], re: [-0.8, -0.2, -1], lh: [0.3, 1.1, 0.24], le: [1, -0.5, -0.3], lf: [0.12, 0.08, 0.24], rf: [-0.15, 0.08, -0.26] }, out);
  const cock = P({ pel: [0, 0.9, -0.12], hip: [-14, -14, 0], chest: [-10, -30, 0], head: [8, 26, 0], lf: [0.07, 0.98, 0.26], lk: [0.2, 1, 0.7], rf: [-0.08, 0.08, -0.12] }, yank);
  const kick = P({ pel: [0, 0.92, -0.04], hip: [-20, -10, 0], chest: [-26, -18, 0], head: [22, 14, 0], rh: [-0.34, 1.32, 0.02], lf: [0.02, 1.02, 0.7], lk: [0.2, 1, 0.4], rf: [-0.08, 0.1, -0.1], lh: [0.42, 1.2, -0.02] }, yank), push = P({ pel: [0, 0.92, 0.06], lf: [0.02, 1.06, 0.98] }, kick);
  return keys(t, [[0, out], [C.pull - 1, out], [C.near - 4, yank], [C.chamber, cock], [C.kick - 4, cock], [C.kick, kick, snap], [C.kick + 5, push], [C.kick + 11, push], [C.total - 10, P({ rh: [-0.3, 1.24, 0.24], wd: [0.3, 0.8, 0.5] }, GS)], [C.total, GS]]);
}
/** bị móc gáy: chúi đầu lảo đảo bước theo, hai tay vịn lấy cái móc */
function hooked(t: number): Pose {
  const C = HOOK, w = Math.sin(t * 0.55), k = t > C.pull ? 1 : 0, caught = P({ pel: [0, 0.87, 0], hip: [0, 0, 0], chest: [6, 0, 0], head: [-16, 0, 0], lh: [0.18, 1.42, 0.12], rh: [-0.18, 1.42, 0.12], le: [1, -0.6, 0.3], re: [-1, -0.6, 0.3] });
  const drag = P({ pel: [0, 0.82, -0.1], hip: [10, 0, 0], chest: [26, w * 5, 0], head: [-16, 0, 0], lh: [0.17, 1.32, 0.36], rh: [-0.17, 1.32, 0.36], lf: [0.13, 0.08 + k * Math.max(0, w) * 0.14, 0.02 + k * w * 0.2], rf: [-0.13, 0.08 + k * Math.max(0, -w) * 0.14, -0.08 - k * w * 0.2] }, caught);
  return keys(t, [[0, HELD], [4, caught], [C.pull, caught], [C.pull + 6, drag], [C.kick, drag]]);
}
/** trong phiên tòa: cúi chào phán quan, chỉ sang đối thủ mà kể tội, rồi vuốt ria. side: đối thủ bên trái (1) hay bên phải (-1) */
function accusing(t: number, side: number): Pose {
  const E = COURT.enter, bow = P({ chest: [34, 0, 0], hip: [12, 0, 0], head: [6, 0, 0], lh: [0.04, 1.14, 0.42], rh: [-0.04, 1.12, 0.42], re: [-1, -0.6, 0], wd: [-0.3, -1, 0.1] }, GS), j = Math.max(0, Math.sin((t - E) * 0.42)) * 0.07;
  const point = side > 0 ? P({ chest: [4, 26, 0], head: [-4, 8, 0], lh: [0.68, 1.42 + j, 0.2], le: [0.3, -1, 0] }, GS) : P({ chest: [4, -34, 0], head: [-4, 34, 0], rh: [-0.52, 1.36 + j, 0.24], re: [-0.4, -1, -0.2], wd: [-1, 0.12 + j, 0.2] }, GS);
  const go = P({ chest: [8, -44, 0], head: [2, 40, 0], rh: [-0.06, 1.36, 0.52], re: [-1, -0.4, 0], wd: [0.05, 0.1, 1] }, GS), R = E + COURT.trial;
  return keys(t, [[0, GS], [34, GS], [48, bow], [62, bow], [74, GS], [E + 4, point], [E + 58, point], [E + 72, SMUG], [R - 14, SMUG], [R + 2, go, snap], [R + COURT.hit, go], [R + COURT.hit + 18, GS]]);
}
/** đứng xem đánh hèo: vuốt ria, mỗi hèo lại nện ba toong xuống sàn đếm */
function gloating(t: number): Pose {
  const C = COURT, n = (t - C.first) % C.beat, on = t >= C.first && t < C.last, up = on ? Math.max(0, Math.sin(((n + 5) % C.beat) / C.beat * Math.PI)) * 0.1 : 0, ha = on ? Math.sin(t * 0.9) * 2 : 0;
  const p: Pose = { ...SMUG, chest: [SMUG.chest[0] + ha, SMUG.chest[1], 0], rh: [SMUG.rh[0], SMUG.rh[1] + up, SMUG.rh[2]] };
  return keys(t, [[0, GS], [18, p], [C.total - 12, p], [C.total, GS]]);
}
/** đối thủ đứng trước công đường: chắp tay lắc đầu kêu oan, thấy thẻ lệnh thì giật mình */
function accused(t: number): Pose {
  const w = Math.sin(t * 0.3), E = COURT.enter, stand = P({ pel: [0, 0.9, 0], hip: [0, 0, 0], chest: [8, 0, 0], head: [6, 0, 0], lh: [0.04, 1.2, 0.34], rh: [-0.04, 1.2, 0.34], le: [1, -0.8, 0], re: [-1, -0.8, 0], lf: [0.12, 0.08, 0.02], rf: [-0.12, 0.08, -0.02] });
  const plead = P({ chest: [12, w * 5, 0], head: [-4, w * 24, 0], lh: [0.2 + w * 0.05, 1.3, 0.42], rh: [-0.2 + w * 0.05, 1.3, 0.42] }, stand), shock = P({ pel: [0, 0.86, -0.08], chest: [-10, 0, 0], head: [-14, 0, 0], lh: [0.3, 1.5, 0.24], rh: [-0.3, 1.5, 0.24] }, stand);
  return keys(t, [[0, STANCE], [30, stand], [E + 16, stand], [E + 26, plead], [E + COURT.toss - 4, plead], [E + COURT.toss + 10, shock], [E + COURT.back, shock], [E + COURT.trial, STANCE]]);
}
const FLOGGED: Partial<Pose> = { hip: [0, 0, 0], chest: [0, 0, 0], lh: [0.24, 1.66, 0.04], rh: [-0.24, 1.66, 0.04], le: [1, 0.2, 0], re: [-1, 0.2, 0], lf: [0.15, 0.1, -0.02], rf: [-0.15, 0.1, -0.02], lk: [0.2, 0, 1], rk: [-0.2, 0, 1] };
/** bị ấn quỳ, nằm sấp (đầu về phía chủ tọa); mỗi hèo là ngóc đầu, hai cẳng chân giật lên; xong thì lật ngửa ra */
function flogged(t: number): Pose {
  const C = COURT, k = t - C.first, j = k >= 0 && k < C.hits * C.beat ? Math.max(0, 1 - (k % C.beat) / 9) : 0, s = Math.floor(k / C.beat) % 2 ? 1 : -1, turn = Math.min(180, (t / 14) * 180), last = t >= C.last && t < C.last + 14 ? 1 - (t - C.last) / 14 : 0, J = Math.max(j, last);
  const prone = P({ ...FLOGGED, pel: [0, 0.95, 0], head: [-14 - J * 34, s * J * 22, 0], body: [-88, 180, -0.79 + J * 0.03], chest: [-J * 12, 0, 0], lf: [0.15, 0.1 + J * 0.32, -0.02 - J * 0.34], rf: [-0.15, 0.1 + J * 0.24, -0.02 - J * 0.26] });
  const up = P({ body: [0, turn, 0], pel: [0, 0.86, 0], chest: [-6, 0, 0], hip: [0, 0, 0], lh: [0.4, 1.2, 0.2], rh: [-0.4, 1.2, 0.2] }), kneel = P({ body: [0, turn, 0], pel: [0, 0.5, 0], hip: [8, 0, 0], chest: [26, 0, 0], head: [-10, 0, 0], lh: [0.3, 0.7, 0.4], rh: [-0.3, 0.7, 0.4], lf: [0.13, 0.1, -0.4], rf: [-0.13, 0.1, -0.4], lk: [0.2, -0.3, 1], rk: [-0.2, -0.3, 1] });
  return keys(t, [[0, up], [8, up], [15, kneel], [C.press, prone], [C.last + 18, prone], [C.total - 2, LIE]]);
}
/** phán quan: đi khoan thai, nghe kiện vuốt râu, giơ thẻ lệnh ném xuống, đứng nhìn */
export function judging(phase: 'enter' | 'trial' | 'rush' | 'beat' | 'leave', t: number, moving: boolean, ran: number): Pose {
  const s = Math.sin(ran * 5.2), c = Math.cos(ran * 5.2), rest = P({ pel: [0, 0.9, 0], hip: [0, 0, 0], chest: [-3, 0, 0], head: [0, 0, 0], lh: [0.05, 1.14, 0.3], rh: [-0.05, 1.12, 0.3], le: [1, -0.5, -0.1], re: [-1, -0.5, -0.1], lf: [0.13, 0.08, 0.02], rf: [-0.13, 0.08, 0.02] });
  if (moving) return { ...rest, pel: [0, 0.89 + Math.abs(c) * 0.015, 0], chest: [0, s * 4, s * 2], lf: [0.12, 0.08 + Math.max(0, c) * 0.1, s * 0.2], rf: [-0.12, 0.08 + Math.max(0, -c) * 0.1, -s * 0.2] };
  if (phase !== 'trial') return rest;
  const T = COURT.toss, beard = P({ lh: [0.03, 1.4, 0.24], le: [1, -0.8, 0], head: [8 + Math.sin(t * 0.18) * 5, 0, 0] }, rest), raise = P({ chest: [-10, -26, 0], head: [-4, 20, 0], rh: [-0.3, 1.86, 0.02], re: [-1, 0.1, 0], lh: [0.2, 1.06, 0.2] }, rest), flung = P({ chest: [20, 22, 0], head: [6, -10, 0], rh: [-0.04, 1.2, 0.66], re: [-1, -0.2, 0], lh: [0.24, 1.0, 0.06] }, rest);
  return keys(t, [[0, rest], [12, beard], [T - 26, beard], [T - 8, raise], [T - 4, raise], [T + 1, flung, snap], [T + 22, flung], [T + 40, rest]]);
}
/** lính lệ cầm hèo: đứng dựng hèo, chạy, thay phiên quất. i là người thứ mấy */
export function warding(phase: 'enter' | 'trial' | 'rush' | 'beat' | 'leave', i: number, t: number, moving: boolean, ran: number): Pose {
  const rod: Partial<Pose> = { rh: [-0.26, 1.06, 0.2], re: [-1, -0.6, -0.1], wd: [0, 1, 0.08] };
  if (moving) return P({ ...rod, rh: [-0.26, 1.16, 0.2], wd: [0.25, 0.9, 0.3] }, disciple('run', ran));
  const attend = P({ pel: [0, 0.91, 0], hip: [0, 0, 0], chest: [-2, 0, 0], head: [0, 0, 0], lh: [0.25, 0.92, 0.04], le: [0.6, -0.3, -1], lf: [0.14, 0.08, 0], rf: [-0.14, 0.08, 0], ...rod });
  if (phase !== 'beat') return phase === 'rush' && t > 6 ? P({ ...rod, wd: [0.2, 0.8, 0.5] }) : attend;
  const C = COURT, two: Partial<Pose> = { wg: [1, 0.12, 0], le: [1, -0.2, 0], re: [-1, -0.2, 0], lf: [0.17, 0.08, 0.16], rf: [-0.18, 0.08, -0.16] };
  const grip = P({ ...rod, pel: [0, 0.62, 0.08], chest: [44, 0, 0], head: [-10, 0, 0], lh: [0.1, 0.7, 0.52] }), ready = P({ ...two, pel: [0, 0.86, 0], hip: [0, 0, 0], chest: [6, -10, 0], rh: [-0.2, 1.2, 0.2], wd: [0.05, 0.9, 0.5] });
  const up = P({ ...two, pel: [0, 0.92, -0.02], hip: [0, -8, 0], chest: [-16, -18, 0], head: [10, 0, 0], rh: [-0.16, 1.82, -0.04], wd: [0.05, 0.85, -0.55] }), hit = P({ ...two, pel: [0, 0.72, 0.02], hip: [12, 0, 0], chest: [48, 6, 0], head: [-6, 0, 0], rh: [-0.05, 0.62, 0.3], wd: [0.03, -0.32, 1] });
  const ks: Parameters<typeof keys>[1] = [[0, ready], [12, grip], [C.press - 2, grip]];
  for (let n = i; n <= C.hits; n += 2) { const at = n === C.hits ? C.last : C.first + n * C.beat; ks.push([at - 7, up], [at, hit, snap], [at + 3, hit], [at + 9, ready]); }
  if (i === 0) ks.push([C.last + 10, ready]);
  return keys(t, ks);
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

// ---- tấn công DDoS ----
/** bàn phím lơ lửng trước bụng, gõ như mưa, vung tay đập Enter rồi đẩy tay phóng gói tin đi */
function flooding(t: number): Pose {
  const S = MOVES.ddos.startup, T = total(MOVES.ddos), G = S - 14, tap = (k: number) => Math.max(0, Math.sin(t * 0.95 + k)) * 0.06, slide = (k: number) => Math.sin(t * 0.21 + k) * 0.06;
  const desk = P({ pel: [0, 0.82, -0.02], hip: [0, 0, 0], chest: [14, 0, 0], head: [2, 0, 0], lh: [0.13, 1.06, 0.38], rh: [-0.13, 1.06, 0.38], le: [1, -0.4, -0.2], re: [-1, -0.4, -0.2], lf: [0.24, 0.08, 0.12], rf: [-0.24, 0.08, -0.08], wd: [1, 0, 0], wr: [0, 1, 0] }, DS);
  const keysPose: Pose = { ...desk, chest: [14 + Math.sin(t * 0.3) * 2, Math.sin(t * 0.21) * 5, 0], lh: [0.13 + slide(0), 1.055 + tap(0), 0.38], rh: [-0.13 + slide(1.3), 1.055 + tap(3.14), 0.38] };
  const up: Pose = { ...desk, chest: [-4, -16, 0], head: [-4, 10, 0], rh: [-0.3, 1.72, 0.12], re: [-1, 0, -0.4] }, enter: Pose = { ...desk, pel: [0, 0.77, 0], chest: [24, 8, 0], rh: [-0.13, 1.0, 0.38] };
  const send: Pose = { ...desk, pel: [0, 0.8, 0.06], chest: [10, -34, 0], head: [2, 30, 0], lh: [0.05, 1.4, 0.72], le: [1, -0.4, 0], rh: [-0.16, 1.05, 0.32], lf: [0.2, 0.08, 0.3] };
  return keys(t, [[0, DS], [8, keysPose], [G - 9, keysPose], [G - 4, up], [G, enter, snap], [G + 3, enter], [S - 4, send], [S + 8, send], [T, DS]]);
}

// ---- mời ly cà phê nóng ----
/** gài bàn phím ra sau lưng, bưng ly bằng hai tay cúi mời; rồi kéo ly về bên hông, xoay người hất thẳng tới trước */
function serving(t: number): Pose {
  const S = COFFEE.toss, T = total(MOVES.coffee), w = Math.sin(t * 0.36);
  const back = P({ pel: [0, 0.88, 0], hip: [0, 0, 0], chest: [4, 20, 0], head: [4, -14, 0], rh: [-0.3, 1.1, -0.18], re: [-1, 0.2, -0.5], lh: [0.24, 1.08, 0.2], lf: [0.13, 0.08, 0.1], rf: [-0.14, 0.08, -0.1] }, DS);
  const hold = P({ pel: [0, 0.9, 0], hip: [0, 0, 0], chest: [4, 0, 0], head: [2, 0, 6], rh: [-0.05, 1.18, 0.34], re: [-1, -0.7, 0], lh: [0.07, 1.12, 0.33], le: [1, -0.7, 0], lf: [0.13, 0.08 + Math.max(0, w) * 0.05, 0.06 + w * 0.1], rf: [-0.14, 0.08 + Math.max(0, -w) * 0.05, 0.02 - w * 0.1] }, DS);
  const offer = P({ pel: [0, 0.88, -0.03], hip: [6, 0, 0], chest: [20, 0, 0], head: [-10, 0, 8], rh: [-0.05, 1.24, 0.58], lh: [0.07, 1.18, 0.56] }, hold);
  const cock = P({ pel: [0, 0.84, -0.1], hip: [0, -16, 0], chest: [2, -44, 0], head: [2, 40, 0], rh: [-0.34, 1.12, -0.06], re: [-0.8, 0, -1], lh: [0.12, 1.32, 0.42], le: [1, -0.5, 0], lf: [0.14, 0.08, 0.24], rf: [-0.16, 0.08, -0.26] }, DS);
  const fling = P({ pel: [0, 0.82, 0.14], hip: [4, 16, 0], chest: [16, 34, 0], head: [0, -28, 0], rh: [-0.02, 1.42, 0.78], re: [-1, -0.3, 0], lh: [0.34, 1.1, -0.1], le: [0.8, 0, -1], lf: [0.14, 0.08, 0.42], rf: [-0.16, 0.1, -0.3] }, DS);
  return keys(t, [[0, DS], [5, back], [11, hold], [22, hold], [27, offer], [S - 9, offer], [S - 4, cock], [S, fling, snap], [S + 14, fling], [T - 8, back], [T, DS]]);
}

// ---- luyện công cầu điện ----
/** xuống tấn, hai tay vẽ một vòng lớn gom khí, ôm quả cầu trước bụng rồi đẩy nó ra */
function channeling(t: number): Pose {
  const S = MOVES.orb.startup, T = total(MOVES.orb), j = Math.sin(t * 2.1) * 0.01;
  const horse = P({ pel: [0, 0.68, 0], lf: [0.3, 0.08, 0.04], rf: [-0.3, 0.08, 0.04], lk: [0.7, 0, 1], rk: [-0.7, 0, 1] }, ORB);
  const low = P({ chest: [8, 0, 0], lh: [0.34, 0.74, 0.22], rh: [-0.34, 0.74, 0.22] }, horse), wide = P({ chest: [-6, 0, 0], head: [-4, 0, 0], lh: [0.62, 1.32, 0.06], rh: [-0.62, 1.32, 0.06], le: [0.4, -1, -0.3], re: [-0.4, -1, -0.3] }, horse), top = P({ chest: [-10, 0, 0], head: [-14, 0, 0], lh: [0.16, 1.82, 0.12], rh: [-0.16, 1.82, 0.12], le: [1, 0, 0], re: [-1, 0, 0] }, horse);
  const hold = P({ chest: [6, 0, 0], head: [10, 0, 0], lh: [0.17 + j, 1.04 + j, 0.36], rh: [-0.17 - j, 1.04 - j, 0.36] }, horse), push = P({ pel: [0, 0.72, 0.06], chest: [8, 0, 0], head: [-4, 0, 0], lh: [0.2, 1.26, 0.6], rh: [-0.2, 1.26, 0.6] }, horse);
  return keys(t, [[0, HS], [8, low], [15, wide], [21, top], [29, hold], [S - 5, hold], [S, push, snap], [S + 5, push], [T, HS]]);
}

// ---- dây điện dưới sàn ----
const JAB = P({ pel: [0, 0.76, 0.12], hip: [0, 14, 0], chest: [14, 22, 0], head: [-6, -14, 0], rh: [-0.02, 1.2, 0.68], re: [-1, -0.5, 0], lh: [0.02, 1.06, 0.36], le: [1, -0.5, 0], lf: [0.16, 0.08, -0.26], rf: [-0.16, 0.08, 0.42] }, HS);
/** cúi xuống bật nắp hầm bên tay phải, thò tay lôi dây lên, vung ra sau rồi lao tới dí */
function wiring(t: number): Pose {
  const m = MOVES.cable, C = CABLE, end = m.startup + m.active, T = total(m);
  const bend = P({ pel: [0, 0.5, -0.06], hip: [14, -8, 0], chest: [48, -16, -8], head: [-18, 0, 0], rh: [-0.34, 0.12, 0.44], re: [-1, 0.3, -0.3], lh: [0.24, 0.5, 0.26], lf: [0.17, 0.08, 0.18], rf: [-0.14, 0.09, -0.22] }, HS);
  const yank = P({ pel: [0, 0.6, -0.08], chest: [26, -34, -4], rh: [-0.66, 0.62, 0.3] }, bend), dig = P({ pel: [0, 0.46, -0.02], chest: [56, -22, -10], rh: [-0.46, 0.04, 0.46], lh: [-0.2, 0.16, 0.5], le: [1, 0.3, 0] }, bend);
  const haul = P({ pel: [0, 0.8, -0.06], chest: [-6, -26, 0], head: [0, 16, 0], rh: [-0.3, 1.34, 0.26], re: [-1, -0.3, -0.3], lh: [-0.12, 0.92, 0.36], le: [1, -0.4, 0] }, HS), cock = P({ pel: [0, 0.76, -0.1], hip: [0, -24, 0], chest: [4, -50, 0], head: [0, 40, 0], rh: [-0.36, 1.08, -0.06], re: [-1, 0, -0.6], lh: [-0.02, 1.0, 0.3], le: [1, -0.4, 0] }, HS);
  return keys(t, [[0, HS], [C.open - 5, bend], [C.open - 2, bend], [C.open + 2, yank, snap], [C.pull - 2, dig], [C.pull + 1, dig], [C.pull + 7, haul], [C.lunge, cock], [m.startup, JAB, snap], [end + 6, JAB], [T - 14, P({ pel: [0, 0.62, 0], chest: [30, -20, 0], rh: [-0.42, 0.5, 0.36], lh: [0.1, 0.8, 0.34] }, HS)], [T, HS]]);
}
/** ghì đầu dây vào ngực đối thủ, người rung theo; hất ra rồi thả dây xuống hầm */
function wired(t: number): Pose {
  const C = CABLE, j = Math.sin(t * 2.3) * 0.014, on: Pose = { ...JAB, chest: [JAB.chest[0] + j * 90, JAB.chest[1], 0], rh: [JAB.rh[0], JAB.rh[1] + j, JAB.rh[2]], lh: [JAB.lh[0], JAB.lh[1] - j, JAB.lh[2]] };
  return keys(t, [[0, on], [C.blast - 5, P({ pel: [0, 0.78, 0.02], rh: [-0.06, 1.16, 0.54] }, on)], [C.blast, P({ pel: [0, 0.74, 0.2], chest: [20, 30, 0], rh: [0, 1.24, 0.76] }, JAB), snap], [C.blast + 8, JAB], [C.total - 16, P({ pel: [0, 0.66, 0], chest: [28, -20, 0], rh: [-0.42, 0.56, 0.36], lh: [0.1, 0.8, 0.34] }, HS)], [C.total, HS]]);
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
const stanceOf = (f: Fighter): [Pose, Pose] => { const c = CHARS[f.char]; return hasPole(f) ? [TS, TCROUCH] : c.typist ? [DS, DCROUCH] : c.council ? [GS, DCROUCH] : [c.palm ? HS : c.muay ? MS : STANCE, CROUCH]; };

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

// ---- nằm võng: hông trên tấm võng, chân duỗi về phía đối thủ, tay phải cầm gậy ----
/** thế đánh: nửa nằm nửa ngồi */
const CO = P({
  pel: [0, 0.74, -0.2], hip: [-22, 0, 0], chest: [-22, -12, 0], head: [18, 8, 0], rh: [-0.26, 1.1, 0.12], re: [-1, -0.7, -0.2], wd: [0.14, 0.62, 0.8], lh: [0.26, 1.0, 0.1], le: [1, -0.6, -0.2],
  lf: [0.14, 0.8, 0.38], rf: [-0.14, 0.82, 0.32], lk: [0.5, 1, 0.2], rk: [-0.5, 1, 0.2], wg: [0, 0.5, 0],
});
/** nằm dán lưng xuống võng để né */
const CLOW = P({ pel: [0, 0.71, -0.12], hip: [-58, 0, 0], chest: [-62, -6, 0], head: [36, 6, 0], rh: [-0.24, 0.98, 0.02], wd: [0.1, 0.24, 1], lh: [0.24, 0.92, -0.06], lf: [0.13, 0.8, 0.42], rf: [-0.13, 0.82, 0.38] }, CO);
const CBLOCK = P({ hip: [-28, 0, 0], chest: [-26, 0, 0], head: [14, 0, 0], rh: [-0.34, 1.26, 0.1], re: [-1, -0.8, 0], wd: [1, 0.08, 0.02], wg: [1, 0.64, 0], le: [1, -0.8, 0], lf: [0.12, 0.92, 0.26], rf: [-0.12, 0.94, 0.22] }, CO);
const CBLOCKL = P({ rh: [-0.34, 0.98, 0.3], wd: [1, 0.05, 0.02], wg: [1, 0.64, 0] }, CLOW);
const SITUP = P({ hip: [0, 0, 0], chest: [14, 0, 0], head: [2, 0, 0] }, CO);
/** ngả người, vắt chân chữ ngũ, gậy gác dọc người, tay trái phe phẩy quạt */
export function fanning(clock: number): Pose {
  const w = Math.sin(clock * 0.13), b = Math.sin(clock * 0.045);
  return P({
    pel: [0, 0.73 + b * 0.006, -0.2], hip: [-36, 0, b * 1.5], chest: [-42 + b, 6, 0], head: [22 + b * 2, -4 + b * 5, 4], rh: [-0.3, 0.98, -0.12], re: [-1, -0.4, -0.2], wd: [-0.12, 0.62, -0.78],
    lh: [0.23 + w * 0.05, 1.2, -0.2 + w * 0.025], le: [1, -0.7, 0.1], rf: [-0.1, 0.78, 0.36], rk: [-0.15, 1, 0.1], lf: [-0.13, 1.16 + b * 0.012, 0.2], lk: [1, 0.5, 0.25],
  }, CO);
}
/** đang nằm trên võng, chưa bị hất ra ngoài */
export const onCot = (f: Fighter) => !!CHARS[f.char].cot && !f.afoot && !['air', 'down', 'thrown', 'ringout', 'getup'].includes(f.state);
/** đang rảnh tay nên lấy quạt ra */
export const hasFan = (f: Fighter) => onCot(f) && ((f.state === 'idle' && f.t > 34) || (f.state === 'cast' && f.t > 20) || f.state === 'win' || (f.state === 'throwing' && f.move === 'mob' && f.t > 8));
/** các đòn bằng gậy và bằng võng */
const CANES = {
  cane1: { wind: P({ chest: [-14, -34, 0], rh: [-0.36, 1.5, -0.3], re: [-1, 0, -0.4], wd: [-0.1, 1, -0.5] }, CO), hit: P({ chest: [16, 22, 0], rh: [-0.04, 1.32, 0.36], wd: [0.05, 0.12, 1] }, SITUP) },
  cane2: { wind: P({ chest: [6, 44, 0], rh: [0.26, 1.3, 0.08], wd: [1, 0.35, -0.1] }, SITUP), hit: P({ chest: [16, -6, 0], rh: [-0.14, 1.2, 0.36], wd: [0.02, 0, 1] }, SITUP), follow: P({ chest: [10, -44, 0], rh: [-0.46, 1.16, 0.02], wd: [-1, 0, 0.3] }, SITUP) },
  cane3: { wind: P({ hip: [-14, 0, 0], chest: [-18, -10, 0], rh: [-0.16, 1.68, -0.3], re: [-1, 0.2, 0], wd: [0.05, 0.45, -1] }, CO), hit: P({ chest: [34, 10, 0], rh: [-0.05, 1.1, 0.4], wd: [0.03, -0.12, 1] }, SITUP) },
  caneT: { wind: P({ chest: [-10, -40, 0], rh: [-0.32, 1.1, -0.42], re: [-1, 0, -0.5], wd: [0.14, 0.1, 1] }, CO), hit: P({ chest: [24, 26, 0], rh: [-0.05, 1.14, 0.44], wd: [0.03, 0.02, 1] }, SITUP) },
  caneL: { wind: P({ rh: [-0.34, 0.95, -0.1], wd: [0, -0.3, 1] }, CLOW), hit: P({ hip: [-20, 0, 0], chest: [6, 16, 0], rh: [-0.24, 0.86, 0.32], wd: [0.12, -0.52, 1] }, CLOW) },
  caneU: { wind: P({ chest: [30, -20, 0], rh: [-0.38, 0.78, 0.1], wd: [0.05, -0.55, 0.9] }, SITUP), hit: P({ chest: [-4, 14, 0], rh: [-0.1, 1.5, 0.26], wd: [0.05, 0.85, 0.72] }, SITUP), follow: P({ chest: [-16, 18, 0], rh: [-0.1, 1.72, 0.0], re: [-1, 0.2, 0], wd: [0.05, 1, -0.1] }, SITUP) },
  caneS: { wind: P({ chest: [-20, -50, 0], rh: [-0.52, 0.9, -0.16], wd: [-1, -0.45, 0.2] }, CLOW), hit: P({ hip: [-14, 0, 0], chest: [16, 0, 0], rh: [-0.22, 0.86, 0.32], wd: [0.1, -0.54, 1] }, CLOW), follow: P({ hip: [-14, 0, 0], chest: [10, 44, 0], rh: [0.3, 0.92, 0.26], wd: [1, -0.5, 0.35] }, CLOW) },
  caneG: { wind: P({ rh: [-0.2, 1.66, -0.1], re: [-1, 0.2, 0], wd: [0, 1, -0.3] }, SITUP), hit: P({ chest: [48, 14, 0], rh: [-0.06, 0.98, 0.4], wd: [0.02, -0.72, 0.8] }, SITUP) },
  swingK: { wind: P({ body: [15, 0, 0], hip: [-30, 0, 0], chest: [-30, 0, 0], lf: [0.12, 0.98, 0.12], rf: [-0.12, 0.98, 0.1] }, CO), hit: P({ body: [-13, 0, 0], hip: [-44, 0, 0], chest: [-50, 0, 0], head: [34, 0, 0], lf: [0.1, 0.98, 0.64], rf: [-0.1, 0.96, 0.62], rh: [-0.42, 1.0, -0.2], wd: [-0.4, 0.4, 0.8] }, CO) },
  hopK: { wind: P({ body: [12, 0, -0.08], hip: [-20, 0, 0], chest: [-10, 0, 0], lf: [0.12, 0.98, 0.1], rf: [-0.12, 0.98, 0.08] }, CO), hit: P({ body: [-6, 0, 0.04], hip: [-44, 0, 0], chest: [-50, 0, 0], head: [32, 0, 0], lf: [0.09, 0.92, 0.66], rf: [-0.09, 0.9, 0.66], rh: [-0.4, 1.3, -0.3], wd: [-0.3, 1, 0.2], lh: [0.42, 1.2, -0.2] }, CO) },
  ramK: { wind: P({ body: [9, 0, 0], hip: [-10, 0, 0], chest: [10, -20, 0], rh: [-0.42, 1.0, -0.2], re: [-1, 0.2, -0.4], wd: [-0.1, -0.85, -0.55] }, CO), hit: P({ body: [-10, 0, 0], hip: [-36, 0, 0], chest: [-38, 0, 0], head: [30, 0, 0], lf: [0.12, 0.9, 0.6], rf: [-0.12, 0.88, 0.58], rh: [-0.4, 1.12, -0.22], wd: [-0.2, 0.9, 0.4] }, CO) },
  cotK: { wind: CO, hit: CO },
  spinB: { wind: P({ body: [0, 110, 0], chest: [0, -40, 0], rh: [-0.5, 1.12, 0], wd: [-1, 0.05, 0.3] }, SITUP), hit: P({ body: [0, 360, 0], chest: [14, 14, 0], rh: [-0.12, 1.16, 0.38], wd: [0.08, 0, 1] }, SITUP), follow: P({ body: [0, 392, 0], chest: [10, 34, 0], rh: [0.16, 1.16, 0.34], wd: [0.8, 0, 0.8] }, SITUP) },
  lash: { wind: P({ body: [10, 0, 0], hip: [-10, 0, 0], chest: [0, 34, 0], rh: [-0.42, 1.12, -0.12], re: [-1, 0.2, -0.4], wd: [-0.2, 0.7, 0.4], lh: [0.34, 1.2, 0.02] }, CO), hit: P({ body: [-7, 0, 0], hip: [4, 0, 0], chest: [28, -16, 0], head: [-14, 0, 0], lh: [0.16, 1.36, 0.62], le: [1, -0.4, 0], rh: [-0.36, 1.3, 0.2], wd: [0.2, 0.05, 1] }, SITUP) },
  mob: { wind: CO, hit: CO },
};
/** bốn gậy quất luân phiên phải trái, gậy chót bổ từ trên đầu xuống: [vung ra, trúng lưng, vụt qua] */
const WHIP: Record<'r' | 'l' | 'top', [Pose, Pose, Pose]> = {
  r: [
    P({ chest: [-4, -46, 0], rh: [-0.52, 1.44, -0.24], re: [-1, 0.1, -0.5], wd: [-0.75, 0.55, -0.35], lh: [0.3, 1.1, 0.2] }, SITUP),
    P({ chest: [16, 8, 0], rh: [-0.44, 1.22, 0.1], re: [-1, -0.2, -0.3], wd: [0.56, 0, 0.8], lh: [0.34, 1.08, 0.04] }, SITUP),
    P({ chest: [16, 24, 0], rh: [-0.16, 1.14, 0.26], wd: [0.9, -0.14, 0.42], lh: [0.36, 1.06, -0.02] }, SITUP),
  ],
  l: [
    P({ chest: [0, 48, 0], rh: [0.3, 1.42, 0.02], re: [-0.6, 0.3, 0.8], wd: [0.8, 0.6, -0.2], lh: [0.34, 1.0, 0] }, SITUP),
    P({ chest: [16, 14, 0], rh: [0.3, 1.24, 0.06], re: [-1, -0.1, 0.4], wd: [-0.4, 0, 0.9], lh: [0.36, 1.0, -0.04] }, SITUP),
    P({ chest: [14, -16, 0], rh: [-0.22, 1.18, 0.26], wd: [-0.85, -0.1, 0.5], lh: [0.36, 1.04, 0] }, SITUP),
  ],
  top: [
    P({ body: [10, 0, 0], hip: [-14, 0, 0], chest: [-30, -10, 0], head: [16, 0, 0], rh: [-0.1, 1.76, -0.24], re: [-1, 0.3, 0], wd: [0.04, 0.35, -1], lh: [0.04, 1.72, -0.2], le: [1, 0.3, 0] }, CO),
    P({ body: [-7, 0, 0], chest: [20, 4, 0], head: [-8, 0, 0], rh: [-0.06, 1.36, 0.04], wd: [0.03, 0.02, 1], lh: [0.06, 1.34, -0.06], le: [1, -0.3, 0] }, SITUP),
    P({ body: [-5, 0, 0], chest: [34, 4, 0], head: [-12, 0, 0], rh: [-0.06, 1.0, 0.16], wd: [0.03, -0.62, 0.78], lh: [0.06, 1.04, 0.06], le: [1, -0.3, 0] }, SITUP),
  ],
};
function lashing(t: number): Pose {
  const C = LASH, pull = P({ hip: [-6, 0, 0], chest: [4, 30, 0], lh: [0.44, 1.18, 0.16], le: [1, -0.4, -0.4], rh: [-0.18, 1.3, 0.34], wd: [0.5, 0.05, 0.86] }, SITUP);
  const ks: Parameters<typeof keys>[1] = [[0, CANES.lash.hit], [C.grab, CANES.lash.hit], [C.turn - 4, pull]];
  for (let i = 0; i <= C.hits; i++) {
    const last = i === C.hits, at = last ? C.last : C.first + i * C.beat, [wind, hit, past] = WHIP[last ? 'top' : i % 2 ? 'l' : 'r'];
    ks.push([at - (last ? 8 : 5), wind]); if (last) ks.push([at - 4, wind]);
    ks.push([at, hit, snap], [at + 2, hit], [at + (last ? 9 : 5), past]);
  }
  ks.push([C.out, WHIP.top[2]], [C.total, CO]);
  return keys(t, ks);
}
/** bị xoay lưng lại rồi ăn gậy: mỗi gậy là ưỡn người, giậm chân, tay ôm lưng; gậy chót thì dang tay quay tít */
function lashed(t: number): Pose {
  const C = LASH, k = t - C.first, n = Math.max(0, Math.min(C.hits - 1, Math.floor(k / C.beat))), j = t >= C.last ? Math.max(0, 1 - (t - C.last) / 16) : k < 0 ? 0 : Math.max(0, 1 - (k - n * C.beat) / (C.beat - 1)), s = n % 2 ? -1 : 1;
  const spun = P({ pel: [0, 0.84, 0], hip: [0, 0, 0], chest: [2, 0, 8], head: [-6, 20, 0], lh: [0.58, 1.36, 0.1], rh: [-0.58, 1.3, -0.06], lf: [0.2, 0.08, 0.14], rf: [-0.18, 0.12, -0.14], wd: [-1, 0.3, 0] });
  if (t < C.turn) return keys(t, [[0, HELD], [C.grab, HELD], [(C.grab + C.turn) / 2, spun], [C.turn, P({ ...spun, chest: [10, 0, 0], lh: [0.4, 1.2, 0.3], rh: [-0.4, 1.2, 0.3] })]]);
  if (t >= C.last + 6) return spun;
  const rub: V3 = [0.17, 0.98 + j * 0.05, -0.22], grope: V3 = [-0.17, 0.98 + j * 0.05, -0.22], up: V3 = [0.5, 1.5, 0.12], wave: V3 = [-0.5, 1.5, 0.12], held = Math.min(1, Math.max(0, k / 8));
  return P({
    pel: [0, 0.83 + j * 0.05, 0.02 + j * 0.09], hip: [-j * 8, 0, 0], chest: [14 - j * 40, s * j * 14, s * j * 6], head: [6 - j * 34, s * j * 12, 0],
    lh: mix3(mix3([0.36, 1.2, 0.3], rub, held), up, j), rh: mix3(mix3([-0.36, 1.2, 0.3], grope, held), wave, j), le: [1, -0.3, -0.5], re: [-1, -0.3, -0.5],
    lf: [0.15, 0.08 + (s > 0 ? j * 0.16 : 0), 0.12], rf: [-0.15, 0.08 + (s < 0 ? j * 0.16 : 0), -0.1], wd: [-0.4, 1, 0.1],
  });
}
/** chống gậy đứng dậy, vòng ra sau võng, co chân đạp một phát, chờ võng lăn về rồi nhảy lên nằm lại */
const CSTAND = P({ pel: [0, 0.86, 0], hip: [0, -14, 0], chest: [10, -18, 0], head: [0, 12, 0], rh: [-0.34, 1.04, 0.16], re: [-1, -0.4, -0.3], wd: [-0.06, 1, 0.08], lh: [0.24, 1.0, 0.1], le: [1, -0.4, -0.4], lf: [0.13, 0.08, 0.14], rf: [-0.14, 0.08, -0.14] });
function kicking(t: number): Pose {
  const T = total(MOVES.cotK), k = MOVES.cotK.startup;
  return keys(t, [
    [0, CO], [6, P({ hip: [-6, 0, 0], chest: [20, 0, 0], lh: [0.36, 0.96, 0.06], lf: [0.3, 0.3, 0.2], rf: [0.05, 0.6, 0.3] }, CO)],
    [13, P({ flip: [0, 0.52, 0], pel: [0, 0.8, 0], chest: [24, 10, 0], lf: [0.16, 0.08, 0.1], rf: [-0.1, 0.2, 0.1] }, CSTAND)], [k - 9, P({ flip: [0, 0.3, 0], lf: [0.16, 0.08, 0.2] }, CSTAND)],
    [k - 5, P({ pel: [0, 0.88, -0.04], hip: [-8, 0, 0], chest: [-6, -14, 0], rf: [-0.1, 0.72, 0.16], rk: [-0.1, 1, 0.5], lf: [0.1, 0.08, -0.02], rh: [-0.48, 1.12, 0.02] }, CSTAND)],
    [k, P({ body: [-14, 0, 0], pel: [0, 0.9, 0], hip: [-14, 0, 0], chest: [-12, 6, 0], head: [16, 0, 0], rf: [-0.05, 0.86, 0.72], rk: [-0.1, 1, 0.3], lf: [0.1, 0.12, -0.12], rh: [-0.5, 1.24, -0.06], wd: [-0.4, 0.8, 0.3], lh: [0.46, 1.26, 0.06] }, CSTAND), snap],
    [k + 6, P({ body: [-10, 0, 0], pel: [0, 0.9, 0], hip: [-12, 0, 0], chest: [-8, 4, 0], rf: [-0.06, 0.8, 0.66], rk: [-0.1, 1, 0.3], lf: [0.1, 0.1, -0.08], rh: [-0.5, 1.2, 0], lh: [0.44, 1.2, 0.08] }, CSTAND)],
    [k + 18, P({ lh: [0.3, 1.0, 0.02], chest: [4, -8, 0] }, CSTAND)], // tay chống hông nhìn theo
    [T - 24, P({ pel: [0, 0.72, 0], chest: [22, -8, 0], lf: [0.14, 0.08, 0.1], rf: [-0.14, 0.08, -0.08] }, CSTAND)],
    [T - 14, P({ pel: [0, 1.12, 0], hip: [-20, 0, 0], chest: [0, 0, 0], lf: [0.13, 0.86, 0.34], rf: [-0.13, 0.9, 0.3], lk: [0.5, 1, 0.2], rk: [-0.5, 1, 0.2], rh: [-0.4, 1.4, 0.1] }, CSTAND)],
    [T - 5, P({ pel: [0, 0.68, -0.18] }, CO)], [T, CO],
  ]);
}
const CREACH = { wind: P({ chest: [-6, -20, 0], rh: [-0.34, 1.3, -0.1], wd: [-0.3, 0.8, 0.7] }, CO), hit: P({ chest: [24, 10, 0], rh: [-0.14, 1.34, 0.3], wd: [0.22, 0.12, 1], lh: [0.18, 1.3, 0.4] }, SITUP) };
const CLIFT = P({ hip: [-14, 0, 0], chest: [-16, 0, 0], rh: [-0.12, 1.66, 0.06], re: [-1, 0.2, 0], wd: [0.12, 0.85, 0.6], lh: [0.2, 1.45, 0.2] }, CO);
const CTOSS = P({ hip: [-40, 0, 0], chest: [-56, 0, 0], head: [-10, 0, 0], rh: [-0.18, 1.5, -0.56], re: [-1, 0.4, 0], wd: [0.05, 0.35, -1], lh: [0.24, 1.44, -0.5] }, CO);

/** mọi tư thế khi đang nằm trên võng */
function cotPose(f: Fighter, clock: number): Pose {
  const t = f.t;
  switch (f.state) {
    case 'idle': { const b = Math.sin(clock * 0.085 + f.id * 2), on = P({ pel: [0, 0.74 + b * 0.006, -0.2], chest: [-22 + b * 1.5, -12, 0], rh: [-0.26, 1.1 + b * 0.015, 0.12] }, CO); return mix(on, fanning(clock), ease((t - 30) / 20)); }
    case 'walkF': case 'walkB': { // chống gậy xuống sàn mà đẩy
      const d = f.state === 'walkF' ? 1 : -1, u = ((t * 0.045) % 1), push = Math.min(1, u / 0.62), back = Math.max(0, (u - 0.62) / 0.38), z = (push - back) * 2 - 1;
      return P({ body: [d * Math.sin(u * Math.PI * 2) * 2.2, 0, 0], hip: [-16, 0, 0], chest: [-6 + d * z * 7, -16, -4], rh: [-0.44, 1.0 + (back ? Math.sin(back * Math.PI) * 0.14 : 0), -0.02 - d * z * 0.13], re: [-1, 0.2, -0.3], wd: [-0.12, -1, -d * (0.12 + (z + 1) * 0.24)] }, CO);
    }
    case 'zen': return meditating(f, clock, CLOW, P({ hip: [0, 0, 0], chest: [4, 0, 0], head: [4, 0, 0], pel: [0, 0.78, -0.12], lf: [-0.13, 0.8, 0.2], rf: [0.13, 0.77, 0.26], lk: [1, 0.2, 0.5], rk: [-1, 0.2, 0.5], lh: [0.3, 1.02, 0.18], rh: [-0.3, 1.02, 0.18], le: [1, -0.4, -0.3], wd: [-0.1, 1, 0.05] }, CO), 0);
    case 'crouch': return P({ chest: [-62 + Math.sin(clock * 0.085) * 1.2, -6, 0] }, CLOW);
    case 'guard': return f.low ? CBLOCKL : CBLOCK;
    case 'block': { const g = f.low ? CBLOCKL : CBLOCK, k = Math.max(0, 1 - t / 10); return { ...g, body: [-7 * k, 0, 0], chest: [g.chest[0] - 10 * k, 0, 0] }; }
    case 'dash': case 'backdash': { const d = f.state === 'dash' ? 1 : -1, u = Math.sin(Math.min(1, t / (d > 0 ? 16 : 20)) * Math.PI); return mix(CO, P({ body: [-d * 9, 0, 0], chest: [d > 0 ? 6 : -40, 0, 0], rh: [-0.44, 1.0, d > 0 ? -0.24 : 0.16], re: [-1, 0.2, -0.3], wd: [-0.1, -0.85, -d * 0.6] }, CO), u); }
    case 'step': { const u = Math.sin(Math.min(1, t / 24) * Math.PI); return mix(CO, P({ chest: [-14, 0, 12 * f.stepDir], flip: [-9 * f.stepDir, 0, 0], rh: [-0.46, 1.0, 0], wd: [-0.4, -1, 0] }, CO), u); }
    case 'attack': return attackPose(f.move!, t, [CO, CLOW], f.move === 'throwF' || f.move === 'throwB' ? CREACH : undefined);
    case 'hit': {
      if (f.jolt) { const j = shocked(t); return { ...CO, chest: [-26 + j.lh[1] * 6, j.chest[1], j.chest[2]], head: j.head, lh: [j.lh[0], j.lh[1] - 0.12, j.lh[2] - 0.3], rh: [j.rh[0], j.rh[1] - 0.12, j.rh[2] - 0.3] }; }
      const low = f.hitHeight === 'low', mid = f.hitHeight === 'mid', reel = P({ body: [low ? -4 : -12, 0, 0], flip: [low ? 5 : 0, 0, 0], hip: [mid ? -10 : -30, 0, 0], chest: [mid ? 26 : -46, -14, 6], head: [mid ? 26 : -26, 26, 0], lh: [0.42, 1.2, -0.1], rh: [-0.44, 1.16, -0.1], wd: [-0.5, 0.8, 0.3], lf: [0.16, low ? 1.06 : 0.92, 0.42], rf: [-0.16, 0.94, 0.4] }, CO);
      return keys(t, [[0, CO], [3, reel], [Math.max(6, f.stun * 0.55), reel], [Math.max(8, f.stun), CO]]);
    }
    case 'throwing': {
      if (f.move === 'mob') return mix(CO, fanning(clock), ease(t / 14));
      if (f.move === 'lash') return lashing(t);
      const back = f.move === 'throwB', mid = (THROW.escape + THROW.slam) / 2, end = back ? CTOSS : CANES.cane3.hit;
      return keys(t, [[0, CREACH.hit], [THROW.escape, CREACH.hit], [mid, CLIFT], [THROW.slam, end, snap], [THROW.slam + 6, end], [THROW.total, CO]]);
    }
    case 'call': { const w = Math.sin(t * 0.5) * 0.12; return keys(t, [[0, CO], [10, P({ chest: [4, 0, 0], head: [-8, 0, 0], rh: [-0.3 + w, 1.68, -0.06], re: [-1, 0.2, 0], wd: [w * 2, 1, 0.1], lh: [0.16, 1.3, 0.16] }, SITUP)]]); }
    case 'cast': { // trỏ gậy ra lệnh, rồi ngả ra quạt mà xem
      const point = P({ chest: [16, 10, 0], rh: [-0.1, 1.42, 0.3], wd: [0.05, 0.6, 1] }, SITUP), E = MOB.enter;
      return t < E - 22 ? mix(CO, fanning(clock), ease((t - 10) / 16)) : keys(t, [[E - 22, fanning(clock)], [E - 8, point], [E + 26, point], [E + 44, fanning(clock)]]);
    }
    default: return mix(CO, fanning(clock), ease(t / 20));
  }
}

/** chú tiểu: chờ lệnh, rồi mỗi người một kiểu đấm đá không ngừng */
export function brawler(what: 'ready' | 'beat', i: number, t: number): Pose {
  if (what === 'ready') return P({ pel: [0, 0.83 + Math.sin(t * 0.3 + i) * 0.015, 0] });
  const L = 16, k = t + i * 6, n = Math.floor(k / L) + i * 2, u = k % L, a = ATTACKS[(['cross', 'stomp', 'elbow', 'jab', 'roundK', 'groundP', 'upper'] as const)[n % 7]];
  return keys(u, [[0, STANCE], [5, a.wind], [8, a.hit, snap], [10, a.hit], [L, STANCE]]);
}
/** bị vây đánh: co rúm ôm đầu, mỗi cú lại giật một bên */
function mobbed(t: number): Pose {
  const C = MOB, k = Math.max(0, t - C.first), n = Math.floor(k / C.beat), j = Math.max(0, 1 - (k % C.beat) / 6), s = n % 2 ? 1 : -1, q = n % 3 - 1;
  const on = P({ pel: [s * j * 0.05, 0.64 - j * 0.03, q * j * 0.05], hip: [10, s * 8, 0], chest: [44 + q * j * 14, s * (12 + j * 16), s * j * 12], head: [18, s * j * 20, s * j * 10], lh: [0.14, 1.18, 0.3], rh: [-0.14, 1.2, 0.28], le: [1, -0.3, 0.6], re: [-1, -0.3, 0.6], lf: [0.2, 0.08, 0.16], rf: [-0.2, 0.08, -0.12], wd: [-0.8, 0.5, -0.3] });
  return keys(t, [[0, REEL.mid], [C.first, on], [C.last, on]]);
}

// ---- đu dây: hai tay nắm dây trên đầu, chân không chạm sàn ----
const RP = P({
  pel: [0, 1.12, -0.06], hip: [-4, -14, 0], chest: [0, -18, 0], head: [6, 12, 0], rh: [-0.05, 2.04, 0.09], lh: [0.05, 1.86, 0.11], re: [-1, -0.2, 0.3], le: [1, -0.3, 0.3],
  lf: [0.07, 0.46, 0.2], rf: [-0.06, 0.62, -0.2], lk: [0.4, 0, 1], rk: [-0.4, 0.1, 1],
});
/** tụt dây xuống sát sàn, co gối */
const RLOW = P({ pel: [0, 0.52, -0.08], hip: [6, -14, 0], chest: [12, -18, 0], rh: [-0.05, 1.46, 0.09], lh: [0.05, 1.28, 0.12], lf: [0.12, 0.16, 0.26], rf: [-0.12, 0.2, 0.1], lk: [0.6, 0.6, 1], rk: [-0.6, 0.6, 1] }, RP);
/** co gối lên làm khiên */
const RBLOCK = P({ pel: [0, 1.12, -0.12], hip: [-24, 0, 0], chest: [22, 0, 0], head: [10, 0, 0], lf: [0.1, 0.98, 0.34], rf: [-0.1, 0.94, 0.32], lk: [0.3, 1, 0.6], rk: [-0.3, 1, 0.6] }, RP);
const RBLOCKL = P({ hip: [-10, 0, 0], chest: [26, 0, 0], lf: [0.1, 0.34, 0.42], rf: [-0.1, 0.3, 0.4], lk: [0.3, 1, 0.6], rk: [-0.3, 1, 0.6] }, RLOW);
/** đã bước xuống sàn: tay trái vẫn nắm sợi dây treo trên cao, tay phải cầm phần đuôi dây */
const FLOOR = P({ pel: [0, 0.86, 0], hip: [0, -10, 0], chest: [4, -10, 0], head: [2, 4, 0], lh: [0.1, 1.66, 0.3], rh: [-0.12, 1.14, 0.34], lf: [0.13, 0.08, 0.18], rf: [-0.15, 0.08, -0.18] });
/** quăng dây quấn, giật căng, rồi ngả người ra mà quay đối thủ vòng vòng */
function whirling(f: Fighter): Pose {
  const t = f.t, C = WHIRL, m = MOVES.whirl;
  const fling = P({ chest: [16, 24, 0], pel: [0, 0.84, 0.06], rh: [-0.02, 1.36, 0.58], lh: [0.12, 1.62, 0.32], lf: [0.13, 0.08, 0.34] }, FLOOR);
  if (f.state === 'attack') return keys(t, [[0, RP], [m.startup * 0.6, P({ chest: [0, -46, 0], rh: [-0.42, 1.62, -0.12], re: [-1, 0.2, -0.3] }, FLOOR)], [m.startup, fling, snap], [m.startup + 6, fling], [m.startup + 14, FLOOR], [total(m) - 1, RP]]);
  // tay phải vung vòng tròn cho dây quấn, chân đổi bước tại chỗ
  const a = (t - C.wrap) * 0.75, loop = P({ chest: [6, Math.sin(a) * 16, 0], rh: [-0.08 + Math.sin(a) * 0.24, 1.36 + Math.cos(a) * 0.16, 0.46], re: [-1, -0.3, 0], lh: [0.1, 1.7, 0.3] }, FLOOR), pull = P({ body: [-13, 0, 0], pel: [0, 0.8, 0], chest: [6, 0, 0], head: [8, 0, 0], lh: [0.05, 1.42, 0.42], rh: [-0.05, 1.18, 0.54], lf: [0.16, 0.08, 0.3], rf: [-0.16, 0.08, 0.04] }, FLOOR);
  const s = Math.sin(t * 0.55), c = Math.cos(t * 0.55), on = P({ body: [-17, 0, 0], chest: [6, 0, s * 3], lf: [0.15 + c * 0.04, 0.08 + Math.max(0, s) * 0.1, 0.22 + c * 0.1], rf: [-0.15 + c * 0.04, 0.08 + Math.max(0, -s) * 0.1, 0.14 - c * 0.1] }, pull);
  const let_go = P({ chest: [-8, 0, 0], head: [-6, 0, 4], rh: [-0.5, 1.4, 0.2], re: [-1, -0.4, 0] }, FLOOR);
  return keys(t, [[0, fling], [C.wrap - 4, fling], [C.wrap, loop], [C.tight - 5, loop], [C.tight, pull, snap], [C.spin, pull], [C.spin + 8, on], [C.out - 2, on], [C.out + 4, let_go, snap], [C.out + 12, let_go], [C.total, RP]]);
}
/** bị quấn chặt: hai tay ép sát sườn, lảo đảo chạy vòng theo sợi dây */
function wound(t: number): Pose {
  const C = WHIRL, s = Math.sin(t * 0.62), c = Math.cos(t * 0.62), run = ease((t - C.spin) / 12), tied = P({ pel: [0, 0.86, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [-4, 0, 0], lh: [0.25, 0.88, 0.05], rh: [-0.25, 0.88, 0.05], le: [0.6, 0, -1], re: [-0.6, 0, -1], lf: [0.12, 0.08, 0.06], rf: [-0.12, 0.08, -0.04] });
  const go = P({ body: [-14 * run, 0, 0], chest: [-4, s * 8, s * 9], head: [-10, s * 26, c * 24], lf: [0.12 + s * 0.12, 0.08 + Math.max(0, c) * 0.2, 0.12 + s * 0.1], rf: [-0.12 + s * 0.12, 0.08 + Math.max(0, -c) * 0.2, 0.12 - s * 0.1] }, tied);
  return keys(t, [[0, REEL.high], [C.wrap + 6, tied], [C.tight - 2, tied], [C.tight + 2, P({ chest: [18, 0, 0], head: [-16, 0, 0], pel: [0, 0.82, 0.08] }, tied), snap], [C.spin, tied], [C.spin + 8, go], [C.out, go]]);
}
/** buông ra rồi mà trời đất vẫn quay */
function giddy(t: number, stun: number): Pose {
  const k = 1 - ease((t - stun + 16) / 16), a = t * 0.17, s = Math.sin(a), c = Math.cos(a);
  return mix(STANCE, P({ pel: [s * 0.08, 0.8, c * 0.05], hip: [0, s * 14, 0], chest: [6 + c * 10, s * 16, s * 14], head: [10 + c * 14, s * 20, s * 22], lh: [0.42 + s * 0.08, 1.12 + c * 0.1, 0.18], rh: [-0.42 + s * 0.08, 1.16 - c * 0.1, 0.16], le: [1, -0.4, 0], re: [-1, -0.4, 0], lf: [0.2, 0.08 + Math.max(0, s) * 0.09, 0.16 - c * 0.08], rf: [-0.2, 0.08 + Math.max(0, -s) * 0.09, -0.14 + c * 0.08], wd: [-0.4, 0.7, 0.4] }), k);
}
/** treo ngược, móc chân vào dây, dang tay */
const RFLIP = P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [-8, 0, 0], head: [-14, 0, 0], body: [-180, 0, 0.42], lf: [0.02, 0.1, 0.06], rf: [-0.05, 0.42, 0.24], rk: [-0.8, 0, 1], lk: [0.1, 0, 1], lh: [0.62, 1.5, 0.04], rh: [-0.62, 1.5, 0.04], le: [0.3, -1, -0.3], re: [-0.3, -1, -0.3], wr: [0, 0, 1] });
/** một tay một chân bám dây, tay kia đưa ra chào */
const RSHOW = P({ body: [0, 0, -0.17], pel: [0.05, 1.12, -0.05], hip: [0, 0, 8], chest: [-6, 0, 10], head: [-6, 0, 8], rh: [-0.04, 1.98, 0.06], lh: [0.66, 1.6, 0.16], le: [0.4, -1, -0.2], lf: [0.44, 0.5, 0.04], lk: [0.6, 0, 1], rf: [-0.05, 0.42, 0.05], rk: [-0.7, 0.2, 1] }, RP);
/** đang bám dây; bị hất ngã thì rời ra, bật dậy mới bám lại */
/** đang lấy phần đuôi của chính sợi dây đu để quấn đối thủ (0 chưa, 1 đã chuyển tay) */
export const roping = (f: Fighter) => {
  if (f.move !== 'whirl' || (f.state !== 'attack' && f.state !== 'throwing')) return 0;
  const from = MOVES.whirl.startup + 12, off = WHIRL.out + 14;
  return f.state === 'attack' ? ease(f.t / 5) * (1 - ease((f.t - from) / 10)) : 1 - ease((f.t - off) / (WHIRL.total - off));
};
export const onRope = (f: Fighter) => !!CHARS[f.char].rope && !['air', 'down', 'thrown', 'ringout'].includes(f.state) && !(f.state === 'getup' && f.t < 16);
const TOES = {
  toe1: { wind: P({ body: [6, 0, 0], rf: [-0.08, 0.78, -0.16], rk: [-0.3, 0.5, 1] }, RP), hit: P({ body: [-10, 0, 0], pel: [0, 1.1, 0.1], hip: [-20, 14, 0], rf: [-0.02, 1.36, 0.92], rk: [-0.2, 1, 0.3], lf: [0.08, 0.5, -0.12] }, RP) },
  toe2: { wind: P({ body: [2, 0, 0], lf: [0.08, 0.8, -0.1], lk: [0.3, 0.5, 1], rf: [-0.08, 0.8, 0.3] }, RP), hit: P({ body: [-10, 0, 0], pel: [0, 1.1, 0.12], hip: [-18, -30, 0], lf: [0.02, 1.16, 0.96], lk: [0.2, 1, 0.3], rf: [-0.08, 0.52, -0.16] }, RP) },
  toe3: { wind: P({ body: [14, 0, 0.05], hip: [-10, 0, 0], chest: [16, 0, 0], lf: [0.09, 0.9, 0.1], rf: [-0.09, 0.9, 0.08], lk: [0.2, 0.7, 1], rk: [-0.2, 0.7, 1] }, RP), hit: P({ body: [-22, 0, 0.03], pel: [0, 1.08, 0.14], hip: [-34, 0, 0], chest: [-12, 0, 0], head: [24, 0, 0], lf: [0.07, 1.06, 1.0], rf: [-0.07, 1.04, 0.98], lk: [0.2, 1, 0.2], rk: [-0.2, 1, 0.2] }, RP) },
  toeT: { wind: P({ body: [20, 0, 0], lf: [0.08, 0.7, -0.24], rf: [-0.08, 0.74, -0.28] }, RP), hit: P({ body: [-72, 0, 0.14], pel: [0, 1.02, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [40, 0, 0], lf: [0.05, 0.18, 0.06], rf: [-0.05, 0.16, 0.04], rh: [-0.05, 1.98, 0.2], lh: [0.05, 1.8, 0.2] }, RP) },
  toeL: { wind: P({ rf: [-0.3, 0.3, -0.1], rk: [-0.8, 0.6, 0.6] }, RLOW), hit: P({ body: [-6, 0, 0], hip: [-10, 20, 0], rf: [-0.02, 0.2, 0.86], rk: [-0.3, 1, 0.3], lf: [0.16, 0.24, 0.02] }, RLOW) },
  toeU: { // co người lộn ngược, mũi chân móc từ dưới lên
    wind: P({ body: [10, 0, 0], hip: [10, 0, 0], chest: [20, 0, 0], lf: [0.08, 0.2, 0.1], rf: [-0.08, 0.2, 0.06] }, RLOW),
    hit: P({ body: [-86, 0, 0.2], pel: [0, 1.0, 0], hip: [-26, 0, 0], chest: [-6, 0, 0], head: [30, 0, 0], rf: [-0.05, 0.34, 0.44], lf: [0.06, 0.2, 0.1], rk: [-0.2, 0, 1] }, RP),
    follow: P({ body: [-176, 0, 0.34], pel: [0, 1.0, 0], hip: [-10, 0, 0], chest: [0, 0, 0], rf: [-0.05, 0.2, 0.3], lf: [0.06, 0.2, 0.02], rh: [-0.06, 1.9, 0.26], lh: [0.06, 1.75, 0.3] }, RP),
  },
  toeK: { wind: P({ body: [4, 0, 0], flip: [6, 0, 0], hip: [0, -50, 0], rf: [-0.4, 0.86, -0.24], rk: [-1, 0.4, 0.3] }, RP), hit: P({ body: [-14, 0, 0], flip: [8, 0, 0], pel: [0, 1.12, 0.1], hip: [-14, 60, 0], chest: [-6, 20, 0], rf: [0, 1.5, 0.86], rk: [-0.9, 0.5, 0.4], lf: [0.08, 0.5, -0.14] }, RP), follow: P({ body: [-8, 0, 0], flip: [4, 0, 0], hip: [0, 96, 0], chest: [0, 40, 0], rf: [0.6, 1.2, 0.5], rk: [0, 0.8, 1], lf: [0.06, 0.5, -0.1] }, RP) },
  toeJ: { wind: P({ body: [-6, 0, 0.25], hip: [-20, 0, 0], rf: [-0.05, 1.9, 0.36], rk: [-0.3, 0.4, 1], lf: [0.08, 0.5, -0.34] }, RP), hit: P({ body: [-6, 0, 0.06], pel: [0, 1.06, 0.1], hip: [-8, 10, 0], chest: [10, 0, 0], rf: [-0.03, 1.0, 0.92], rk: [-0.2, 1, 0.4], lf: [0.08, 0.6, -0.5] }, RP), follow: P({ pel: [0, 1.0, 0.1], chest: [20, 0, 0], rf: [-0.04, 0.42, 0.7], lf: [0.08, 0.5, -0.4] }, RP) },
  toeS: { wind: P({ hip: [0, -40, 0], rf: [-0.66, 0.2, -0.1], rk: [-0.6, 0.6, 0.6] }, RLOW), hit: P({ body: [-10, 0, 0], hip: [0, 50, 0], chest: [10, 20, 0], rf: [0, 0.16, 0.9], rk: [-0.5, 1, 0.3], lf: [0.12, 0.22, 0] }, RLOW), follow: P({ hip: [0, 90, 0], chest: [10, 40, 0], rf: [0.7, 0.16, 0.44], rk: [0, 1, 0.5], lf: [0.08, 0.22, 0] }, RLOW) },
  toeF: { wind: P({ body: [24, 0, 0.04], hip: [0, 0, 0], lf: [0.08, 0.72, -0.3], rf: [-0.08, 0.8, -0.34] }, RP), hit: P({ body: [-30, 0, 0.06], pel: [0, 1.08, 0.08], hip: [-20, 14, 0], chest: [-6, 0, 0], head: [24, 0, 0], rf: [-0.03, 0.9, 0.9], rk: [-0.2, 1, 0.2], lf: [0.1, 0.86, 0.3], lk: [0.3, 0.7, 1] }, RP) },
  toeB: { wind: P({ body: [0, 170, 0.08], hip: [0, 0, 0], chest: [0, 0, 0], lf: [0.5, 1.0, 0.1], rf: [-0.5, 1.0, -0.1] }, RP), hit: P({ body: [0, 360, 0.08], hip: [0, 10, 0], chest: [0, 0, 0], rf: [-0.02, 1.16, 0.9], rk: [-0.3, 1, 0.3], lf: [0.1, 1.0, -0.84], lk: [0.4, 0, -1] }, RP), follow: P({ body: [0, 470, 0.06], hip: [0, 10, 0], chest: [0, 0, 0], rf: [-0.02, 1.0, 0.8], lf: [0.1, 0.84, -0.7], lk: [0.4, 0, -1] }, RP) },
  toeG: { wind: P({ body: [0, 0, 0.3], lf: [0.08, 0.9, 0.16], rf: [-0.08, 0.92, 0.14], lk: [0.3, 0.6, 1], rk: [-0.3, 0.6, 1] }, RP), hit: P({ body: [-24, 0, 0], pel: [0, 0.82, 0.24], rh: [-0.05, 1.74, 0.2], lh: [0.05, 1.56, 0.22], lf: [0.06, 0.14, 0.72], rf: [-0.06, 0.12, 0.7], hip: [-10, 0, 0] }, RP) },
  toeX: { // leo vọt lên, cuộn mình xoay tít hai vòng rồi duỗi chân khoan tới
    wind: P({ body: [10, 360, 0.6], hip: [-10, 0, 0], chest: [24, 0, 0], head: [16, 0, 0], lf: [0.08, 0.92, 0.16], rf: [-0.08, 0.92, 0.14], lk: [0.3, 0.7, 1], rk: [-0.3, 0.7, 1] }, RP),
    hit: P({ body: [-74, 720, 0.18], pel: [0, 1.02, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [40, 0, 0], lf: [0.03, 0.14, 0.05], rf: [-0.03, 0.12, 0.03], rh: [-0.05, 1.98, 0.2], lh: [0.05, 1.8, 0.2] }, RP),
    follow: P({ body: [-44, 900, 0.14], pel: [0, 1.02, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [30, 0, 0], lf: [0.06, 0.24, 0.1], rf: [-0.06, 0.2, 0.02] }, RP),
  },
  toeH: { // xoạc hai chân rồi kẹp lại ngang hông đối thủ
    wind: P({ body: [14, 0, 0.04], hip: [-10, 0, 0], lf: [0.42, 0.8, 0.12], rf: [-0.42, 0.8, 0.12], lk: [1, 0.6, 0.4], rk: [-1, 0.6, 0.4] }, RP),
    hit: P({ body: [-22, 0, 0.05], pel: [0, 1.08, 0.1], hip: [-26, 0, 0], head: [24, 0, 0], lf: [0.2, 0.86, 0.84], rf: [-0.2, 0.86, 0.84], lk: [1, 0.5, 0.2], rk: [-1, 0.5, 0.2] }, RP),
  },
  swoop: { wind: RP, hit: RP },
};
/** kẹp hông đối thủ mà nhấc: người ngả ra, hai chân đưa lên trước; bàn chân do Rig kéo tới đúng hông */
function hoisting(t: number): Pose {
  const C = LEGS, legs = (b: number, z: number, y: number): Pose => P({ body: [b, 0, 0], pel: [0, 1.1, 0.02], hip: [-24, 0, 0], chest: [-4, 0, 0], head: [-b * 0.6, 0, 0], lf: [0.2, y, z], rf: [-0.2, y, z], lk: [1, 0.5, 0.2], rk: [-1, 0.5, 0.2] }, RP);
  const up = legs(-34, 0.72, 1.3), back = legs(-52, 0.6, 1.4), toss = P({ lk: [0.5, 1, 0.3], rk: [-0.5, 1, 0.3], chest: [8, 0, 0] }, legs(-8, 0.86, 1.3));
  return keys(t, [[0, TOES.toeH.hit], [C.grab, TOES.toeH.hit], [C.up, up], [C.back, back], [C.toss, toss, snap], [C.toss + 8, toss], [C.total, RP]]);
}
/** bị kẹp ngang hông nhấc bổng: tay gỡ hai cẳng chân, chân đạp loạn, rồi bị hất ngửa ra */
function hoisted(t: number): Pose {
  const C = LEGS, w = Math.sin(t * 0.55), v = Math.cos(t * 0.55), k = Math.min(1, Math.max(0, (t - C.grab) / 10));
  const grip = P({ pel: [0, 0.88, 0], hip: [0, 0, 0], chest: [22, 0, 0], head: [14, 0, 0], lh: [0.3, 0.98, 0.2], rh: [-0.3, 0.98, 0.2], le: [1, 0.2, -0.4], re: [-1, 0.2, -0.4], lf: [0.13, 0.08, 0.06], rf: [-0.13, 0.08, -0.06], wd: [-0.6, 0.6, -0.3] });
  const flail = (b: number): Pose => P({ body: [b, 0, 0], chest: [10 + w * 6, w * 10, 0], head: [-6, v * 14, 0], lh: [0.56, 1.3 + w * 0.16, 0.14], rh: [-0.56, 1.3 - w * 0.16, 0.14], lf: [0.13, 0.14 + Math.max(0, w) * 0.2, 0.06 + w * 0.26], rf: [-0.13, 0.14 + Math.max(0, -w) * 0.2, 0.02 - w * 0.26], lk: [0.2, 0.2, 1], rk: [-0.2, 0.2, 1] }, grip);
  return keys(t, [[0, HELD], [C.grab, mix(HELD, grip, 1)], [C.up, mix(grip, flail(6), k)], [C.back, flail(20)], [C.toss, P({ body: [-40, 0, 0], chest: [-14, 0, 0], head: [16, 0, 0], lh: [0.6, 1.5, 0.3], rh: [-0.6, 1.5, 0.3] }, flail(0)), snap]]);
}
/** hai chân kẹp cổ, vặn người quăng đi */
const RGRAB = { wind: P({ body: [10, 0, 0], lf: [0.3, 0.9, 0.1], rf: [-0.3, 0.9, 0.1] }, RP), hit: P({ body: [-26, 0, 0.12], pel: [0, 1.08, 0.1], hip: [-30, 0, 0], head: [30, 0, 0], lf: [0.14, 1.2, 0.8], rf: [-0.14, 1.2, 0.8], lk: [1, 0.6, 0.2], rk: [-1, 0.6, 0.2] }, RP) };
/** lấy đà rồi lao: ra sau thì người chúi, chân duỗi về sau; tới trước thì ngả ra, hai chân đi trước */
function swooping(t: number): Pose {
  const back = P({ body: [30, 0, 0.05], hip: [10, 0, 0], chest: [10, 0, 0], head: [-24, 0, 0], lf: [0.05, 0.42, -0.3], rf: [-0.05, 0.5, -0.36] }, RP), fore = P({ body: [-26, 0, 0.04], hip: [-24, 0, 0], head: [26, 0, 0], lf: [0.05, 0.72, 0.72], rf: [-0.05, 0.68, 0.7], lk: [0.2, 1, 0.4], rk: [-0.2, 1, 0.4] }, RP);
  const cock = P({ body: [36, 0, 0.08], hip: [0, 0, 0], chest: [22, 0, 0], head: [-26, 0, 0], lf: [0.08, 0.86, -0.06], rf: [-0.08, 0.9, -0.1], lk: [0.3, 0.6, 1], rk: [-0.3, 0.6, 1] }, RP), kick = P({ body: [-74, 0, 0.14], pel: [0, 1.02, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [44, 0, 0], lf: [0.05, 0.16, 0.06], rf: [-0.05, 0.13, 0.04], rh: [-0.05, 1.98, 0.2], lh: [0.05, 1.8, 0.2] }, RP);
  const C = SWOOP, F = C.wind + C.fire, L = F + C.fly;
  return keys(t, [[0, RP], [14, back], [34, fore], [58, back], [82, fore], [112, back], [C.wind + 14, back], [F, cock], [F + 10, kick, snap], [L + 4, kick], [L + 26, back], [L + C.leave, RP]]);
}
/** mọi tư thế khi đang bám dây */
function ropePose(f: Fighter, clock: number): Pose {
  const t = f.t, sway = Math.sin(clock * 0.055 + f.id * 2), idle = P({ body: [sway * 7, Math.sin(clock * 0.03) * 6, 0], lf: [0.07, 0.46 + sway * 0.03, 0.2 - sway * 0.1], rf: [-0.06, 0.62, -0.2 - sway * 0.08] }, RP);
  switch (f.state) {
    case 'idle': return t < 150 ? idle : mix(idle, { ...RFLIP, body: [-180 + sway * 8, 0, 0.42] }, ease((t - 150) / 34)); // rảnh lâu thì lộn ngược khoe tài
    case 'walkF': case 'walkB': { const d = f.state === 'walkF' ? 1 : -1, b = Math.sin(t * 0.2); return P({ body: [d * (12 + b * 7), 0, 0], lf: [0.07, 0.48, 0.02 - d * 0.12 + b * 0.14], rf: [-0.07, 0.56, -0.08 - d * 0.14 - b * 0.14] }, RP); }
    case 'zen': return meditating(f, clock, RLOW, P({ pel: [0, 0.86, -0.08], hip: [0, 0, 0], chest: [0, 0, 0], head: [6, 0, 0], lh: [0.3, 1.02, 0.24], le: [1, -0.4, -0.3], rh: [-0.04, 1.86, 0.1], lf: [-0.13, 0.76, 0.22], rf: [0.13, 0.72, 0.28], lk: [1, 0.05, 0.55], rk: [-1, 0.05, 0.55] }, RP));
    case 'crouch': return RLOW;
    case 'guard': return f.low ? RBLOCKL : RBLOCK;
    case 'block': { const g = f.low ? RBLOCKL : RBLOCK, k = Math.max(0, 1 - t / 10); return { ...g, body: [16 * k, 0, 0] }; }
    case 'dash': case 'backdash': { const d = f.state === 'dash' ? 1 : -1, u = Math.sin(Math.min(1, t / (d > 0 ? 16 : 20)) * Math.PI); return mix(RP, P({ body: [d * 28, 0, 0.05], lf: [0.07, 0.5, -d * 0.24], rf: [-0.07, 0.58, -d * 0.32] }, RP), u); }
    case 'step': { const u = Math.sin(Math.min(1, t / 24) * Math.PI); return mix(RP, P({ flip: [-20 * f.stepDir, 0, 0], lf: [0.3, 0.6, 0], rf: [-0.3, 0.6, 0] }, RP), u); }
    case 'attack': return attackPose(f.move!, t, [RP, RLOW], f.move === 'throwF' || f.move === 'throwB' ? RGRAB : undefined);
    case 'hit': {
      if (f.jolt) { const j = shocked(t); return { ...RP, chest: j.chest, head: j.head, lf: [0.16, 0.5 + j.lh[1] * 0.05, 0.1], rf: [-0.16, 0.5 + j.rh[1] * 0.05, -0.1] }; }
      const mid = f.hitHeight === 'mid', reel = P({ body: [f.hitHeight === 'low' ? 18 : 10, 0, 0], hip: [mid ? 14 : -8, 0, 0], chest: [mid ? 34 : -26, -16, 8], head: [mid ? 20 : -28, 24, 0], lh: [0.5, 1.5, 0.1], lf: [0.14, 0.56, 0.3], rf: [-0.12, 0.6, 0.16] }, RP);
      return keys(t, [[0, RP], [3, reel], [Math.max(6, f.stun * 0.55), reel], [Math.max(8, f.stun), RP]]);
    }
    case 'throwing': {
      if (f.move === 'toeH') return hoisting(t);
      const back = f.move === 'throwB', mid = (THROW.escape + THROW.slam) / 2, lift = P({ body: [-60, 0, 0.35], hip: [-30, 0, 0], head: [30, 0, 0], lf: [0.13, 0.7, 0.72], rf: [-0.13, 0.7, 0.72], lk: [1, 0.4, 0.4], rk: [-1, 0.4, 0.4] }, RP), end = back ? P({ body: [-172, 0, 0.36], hip: [-20, 0, 0], lf: [0.12, 0.5, 0.4], rf: [-0.12, 0.5, 0.4] }, RP) : P({ body: [-8, 0, 0], hip: [-6, 0, 0], lf: [0.13, 0.5, 0.66], rf: [-0.13, 0.5, 0.62] }, RP);
      return keys(t, [[0, RGRAB.hit], [THROW.escape, RGRAB.hit], [mid, lift], [THROW.slam, end, snap], [THROW.slam + 6, end], [THROW.total, RP]]);
    }
    case 'call': return keys(t, [[0, RP], [12, P({ body: [-6, 0, -0.1] }, RSHOW)], [24, P({ body: [6, 0, -0.1] }, RSHOW)], [34, RP]]);
    case 'cast': return swooping(t);
    case 'getup': return keys(t, [[0, LIE], [10, CROUCH], [17, P({ pel: [0, 0.8, 0], chest: [-6, 0, 0], head: [-14, 0, 0], rh: [-0.06, 1.8, 0.12], lh: [0.12, 1.66, 0.14] })], [27, RP]]);
    case 'win': { const a = P({ body: [Math.sin(clock * 0.05) * 6, clock * 1.6, 0] }, RSHOW), b: Pose = { ...RFLIP, lf: [0.02, 0.1, 0.06], rf: [-0.62, 0.9, 0.05], rk: [0, 0, 1], body: [-180, clock * 1.6, 0.42] }; return keys(t, [[0, RP], [24, a], [80, a], [116, b]]); }
    default: return mix(RP, idle, ease(t / 20));
  }
}

// ---- trồng chuối: viết như người đứng thẳng giơ tay (đầu y = 1.9 là mặt sàn), rồi lật ngược cả người ----
// body[0] = 180 + độ ngả chân về phía đối thủ; body[1] = 180 là bụng hướng về đối thủ, 0 là quay lưng
const HB = P({
  pel: [0, 0.87, 0], hip: [0, 0, 0], chest: [0, 0, 0], head: [-14, 0, 0], lh: [0.2, 1.87, 0.02], rh: [-0.2, 1.87, 0.02], le: [1, 0, -0.35], re: [-1, 0, -0.35],
  lf: [0.11, 0.07, 0.24], rf: [-0.12, 0.13, -0.2], lk: [0.2, 0, 1], rk: [-0.35, 0, 1], body: [180, 180, 0],
});
const H = (o: Partial<Pose>, tilt = 0, yaw = 180, lift = 0): Pose => ({ ...HB, ...o, body: [180 + tilt, yaw, lift] });
/** hạ người, đầu chạm sàn, co gối */
const HLO: Partial<Pose> = { pel: [0, 1.06, 0], head: [0, 0, 0], lh: [0.27, 1.87, 0.17], rh: [-0.27, 1.87, 0.17], le: [1, -0.6, -0.4], re: [-1, -0.6, -0.4], lf: [0.12, 0.72, 0.3], rf: [-0.12, 0.78, 0.26], lk: [0.3, 0, 1], rk: [-0.3, 0, 1] };
const HGUARD = H({ pel: [0, 0.93, -0.05], hip: [-16, 0, 0], lf: [0.09, 0.56, 0.42], rf: [-0.09, 0.62, 0.4], lk: [0.15, 1, 0.7], rk: [-0.15, 1, 0.7] });
const HGUARDL = H({ ...HLO, lf: [0.1, 1.22, 0.42], rf: [-0.1, 1.18, 0.44], lk: [0.3, 0.2, 1], rk: [-0.3, 0.2, 1] });
/** chống một tay, tay kia vịn hông, hai chân xoạc */
const HFREEZE = H({ pel: [0.03, 0.88, 0], hip: [0, 0, 10], chest: [0, 0, -8], rh: [-0.05, 1.87, 0.02], lh: [0.27, 0.98, 0.04], le: [1, 0.3, -0.3], lf: [0.56, 0.42, 0.05], lk: [0.4, -1, 0.4], rf: [-0.2, 0.32, 0.34], rk: [-0.4, 0, 1] });
/** đầu chống sàn, tay dang, hai chân xoạc ngang */
const HSPIN = H({ pel: [0, 1.06, 0], head: [0, 0, 0], lh: [0.42, 1.52, 0.12], rh: [-0.42, 1.52, -0.12], le: [1, 0.2, -0.6], re: [-1, 0.2, 0.6], lf: [0.78, 0.76, 0.05], rf: [-0.78, 0.72, -0.05], lk: [0.4, -1, 0.3], rk: [-0.4, -1, 0.3] });
type Strike = { wind: Pose; hit: Pose; follow?: Pose };
const HIPS = {
  hip1: { wind: H({ rf: [-0.1, 0.42, -0.2], rk: [-0.3, 0.2, 1] }), hit: H({ hip: [-12, 0, 0], rf: [-0.03, 0.46, 0.92], lf: [0.1, 0.1, -0.3] }) },
  hip2: { wind: H({ lf: [0.1, 0.5, -0.1], lk: [0.3, 0.2, 1] }), hit: H({ hip: [-14, 0, 0], lf: [0.03, 0.7, 0.95], rf: [-0.1, 0.1, -0.3] }) },
  hip3: { wind: H({ pel: [0, 0.98, -0.04], lf: [0.09, 0.62, 0.3], rf: [-0.09, 0.64, 0.28] }, -8), hit: H({ pel: [0, 0.85, 0.04], hip: [-14, 0, 0], lf: [0.07, 0.42, 0.88], rf: [-0.07, 0.42, 0.88] }, 14, 180, 0.05) },
  hipT: { wind: H({ rf: [-0.08, 0.5, 0.2] }, -10), hit: H({ rf: [-0.03, 0.2, 0.7], lf: [0.12, 0.2, -0.2], hip: [-8, 0, 0] }, 24) },
  hipL: { wind: H(HLO), hit: H({ ...HLO, rf: [-0.03, 1.6, 0.84], rk: [-0.3, -0.4, 1] }) },
  hipU: { wind: H({ ...HLO, lf: [0.09, 1.3, 0.4], rf: [-0.09, 1.34, 0.42] }), hit: H({ rf: [-0.03, 0.6, 0.92], lf: [0.1, 0.5, 0.4], hip: [-14, 0, 0] }, 0, 180, 0.08), follow: H({ rf: [-0.04, 0, 0.4], lf: [0.1, 0.02, 0.1] }, -4, 180, 0.2) },
  hipK: { wind: H({ lf: [0.1, 0.3, 0.6], rf: [-0.12, 0.3, -0.6] }, 0, 140), hit: H({ hip: [-6, 10, 0], rf: [-0.02, 0.48, 0.94], lf: [0.06, 0.45, -0.8], lk: [0.3, 0, -1] }), follow: H({ rf: [0.2, 0.5, 0.8], lf: [-0.1, 0.4, -0.7], lk: [0.3, 0, -1] }, 0, 215) },
  hipJ: { wind: H({ rf: [-0.04, 0, -0.3], lf: [0.1, 0.4, 0.2] }, -12), hit: H({ hip: [-16, 0, 0], rf: [-0.03, 0.82, 0.92], lf: [0.1, 0.2, -0.1] }, 6), follow: H({ hip: [-20, 0, 0], rf: [-0.04, 1.3, 0.72], lf: [0.1, 0.3, 0] }, 4) },
  hipS: { wind: H({ ...HLO, rf: [-0.4, 1.4, 0.4], lf: [0.4, 1.0, 0.3] }, 0, 230), hit: H({ ...HLO, rf: [-0.03, 1.66, 0.82], rk: [-0.3, -0.4, 1], lf: [0.4, 1.0, 0.2] }, 0, 540), follow: H({ ...HLO, rf: [-0.1, 1.6, 0.8], rk: [-0.3, -0.4, 1], lf: [0.4, 1.0, 0.2] }, 0, 640) },
  hipF: { wind: H({ pel: [0, 1.0, 0], lf: [0.09, 0.6, 0.2], rf: [-0.09, 0.62, 0.16] }, -22), hit: H({ lf: [0.08, 0.16, 0.62], rf: [-0.08, 0.14, 0.62], hip: [-10, 0, 0] }, 28, 180, 0.06) },
  hipB: { wind: H({ lf: [0.55, 0.5, 0.2], rf: [-0.55, 0.5, 0] }, 0, 240), hit: H({ rf: [-0.02, 0.72, 0.94], lf: [0.05, 0.64, -0.84], lk: [0.3, 0, -1] }, 0, 540), follow: H({ rf: [-0.1, 0.6, 0.86], lf: [0.1, 0.55, -0.8], lk: [0.3, 0, -1] }, 0, 680) },
  hipG: { wind: H({ lf: [0.08, 0.1, 0.1], rf: [-0.08, 0.1, 0.06] }), hit: H({ ...HLO, lf: [0.07, 1.62, 0.8], rf: [-0.07, 1.64, 0.78], lk: [0.3, -0.4, 1], rk: [-0.3, -0.4, 1] }, 8) },
  headS: { wind: HSPIN, hit: HSPIN },
  horse: { wind: HB, hit: HB },
} satisfies Record<string, Strike>;
/** hai chân kẹp cổ */
const HGRAB: Strike = { wind: H({ lf: [0.34, 0.5, 0.5], rf: [-0.34, 0.5, 0.5] }), hit: H({ hip: [-10, 0, 0], lf: [0.12, 0.46, 0.76], rf: [-0.12, 0.46, 0.76], lk: [1, 0, 0.4], rk: [-1, 0, 0.4] }, 4) };
/** ngả nghiêng thế nào thì hai tay vẫn chống đúng một chỗ trên sàn */
function plant(p: Pose): Pose {
  const a = p.body[0] * Math.PI / 180, b = p.body[1] * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), dy = -0.92 * (1 + c), dz = -0.92 * s, y = dy * c + dz * s, w = -dy * s + dz * c, x = -w * Math.sin(b), z = w * Math.cos(b);
  const by = (q: V3): V3 => [q[0] + x, q[1] + y, q[2] + z];
  return { ...p, pel: by(p.pel), lh: by(p.lh), rh: by(p.rh), lf: by(p.lf), rf: by(p.rf) };
}
const turned = (p: Pose, yaw: number): Pose => ({ ...p, body: [p.body[0], yaw, p.body[2]] });
/** góc xoay đầu sau n khung: tăng dần rồi đều; tới khung stop thì hãm lại cho bụng quay về phía đối thủ */
function whirl(n: number, stop = 1e9): number {
  const at = (k: number) => 180 + (k < 14 ? k * k * 0.8 : 156.8 + (k - 14) * 23);
  if (n <= stop) return at(n);
  const from = at(stop), to = 180 + Math.ceil((from - 180 + 150) / 360) * 360, u = Math.min(1, (n - stop) / 24);
  return from + (to - from) * (1 - (1 - u) * (1 - u));
}
/** xoay đầu; người lắc lư như con quay */
const topspin = (n: number, stop?: number): Pose => { const p = HSPIN, w = Math.sin(n * 0.5) * 3; return { ...p, body: [180 + w, whirl(n, stop), 0], lf: [0.78, 0.76 + Math.sin(n * 0.3) * 0.05, 0.05] }; };
/** thế trồng chuối ghi theo kiểu lật ngang 180°, để từ đó đổ hông sang bên mà vào flare */
const onSide = (p: Pose, side = 180): Pose => ({ ...p, body: [180 - p.body[0], p.body[1] - 180, p.body[2]], flip: [side, 0, 0] });
/**
 * Đá ngựa (flare): bụng luôn hướng về trước, cả thân đảo vòng như nón quanh hai bàn tay.
 * Trước mặt thì ngửa người, chân xoạc giơ cao; sang bên thì nằm nghiêng, chân trên chỉ lên trời, chân dưới lướt sát sàn;
 * ra sau thì úp người, ưỡn lưng. Vai luôn ngả ngược phía với chân để giữ thăng bằng.
 * deg là hướng hai chân: 0 là về phía đối thủ, 90 là bên trái. Tính theo tọa độ sân rồi đổi ngược về hệ của thân.
 */
function flare(deg: number): Pose {
  const R = Math.PI / 180, h = deg * R, sh = Math.sin(h), ch = Math.cos(h), front = Math.max(0, ch), back = Math.max(0, -ch), side = Math.abs(sh);
  const T = (72 + 6 * front + 10 * back) * R, al = Math.asin(-Math.sin(T) * ch), ga = Math.atan2(Math.sin(T) * sh, Math.cos(T));
  const local = (x: number, y: number, z: number, at = 0.95): V3 => { // nghịch đảo của Rz(ga)·Rx(al)
    y -= at; const x1 = x * Math.cos(ga) + y * Math.sin(ga), y1 = -x * Math.sin(ga) + y * Math.cos(ga);
    return [x1, y1 * Math.cos(al) + z * Math.sin(al) + at, -y1 * Math.sin(al) + z * Math.cos(al)];
  };
  const out = Math.sin(T) * 0.46 - 0.11, px = out * sh, pz = out * ch, py = 0.65 - Math.cos(T) * 0.46 + 0.03 * back;
  // hướng giữa hai chân, rồi xoạc ra hai bên theo trục ngang của thân
  const el = (30 * front + 27 * side + 10 * back) / (front + side + back) * R, m: V3 = [Math.cos(el) * sh, Math.sin(el), Math.cos(el) * ch], ax: V3 = [Math.cos(ga), Math.sin(ga), 0];
  const d = ax[0] * m[0] + ax[1] * m[1], q: V3 = [ax[0] - d * m[0], ax[1] - d * m[1], -d * m[2]], n = Math.hypot(...q), V = 52 * R;
  const leg = (s: number): V3 => local(...([px, py, pz].map((v, i) => v + ax[i] * 0.1 * s + (m[i] * Math.cos(V) + q[i] / n * Math.sin(V) * s) * 0.97) as V3));
  const hand = (s: number): V3 => { const up = ease(sh * s * 1.5 - 0.15); return local(s * (0.19 + up * 0.12) - sh * 0.05, 0.035 + up * 0.42, -0.05 * ch + up * 0.16); };
  return P({
    pel: local(px, py, pz), hip: [0, 0, 0], chest: [12 * ch, -14 * sh, 0], head: [22 * front - 26 * back, -16 * sh, 0], lh: hand(1), rh: hand(-1), le: [1, 0, -0.5], re: [-1, 0, -0.5],
    lf: leg(1), rf: leg(-1), lk: [0.3, 0, 1], rk: [-0.3, 0, 1], body: [al / R, 0, 0], flip: [ga / R, 0, 0], wr: [0, 1, 0],
  });
}
/** quét chân tới đâu ở khung n, tính từ lúc chân chĩa thẳng vào đối thủ */
const lap = (n: number) => -n * 360 / HORSE.beat;
/** cả màn flare: n từ -17.5 (đổ hông sang trái) tới vòng cuối rồi bật lên lại thế trồng chuối trong up khung */
function flaring(n: number, stop: number, up: number): Pose {
  const from = -1.25 * HORSE.beat, end = stop + 0.75 * HORSE.beat, stand = onSide(plant(HB));
  if (n < from + 4) return mix(stand, flare(lap(Math.max(from, n))), ease((n + MOVES.horse.startup) / (from + 4 + MOVES.horse.startup)));
  return n < end ? flare(lap(n)) : mix(flare(lap(end)), stand, ease((n - end) / up));
}
/** người đang hứng cả loạt đòn: ngật bên này rồi bên kia theo từng nhịp */
function battered(t: number, C: { first: number; beat: number; hits: number; last: number }): Pose {
  const k = Math.max(0, t - C.first), n = Math.min(C.hits - 1, Math.floor(k / C.beat)), j = t < C.first ? 0 : Math.max(0, 1 - (k - n * C.beat) / (C.beat + 2)), s = n % 2 ? 1 : -1, w = Math.sin(t * 0.3) * 4;
  return P({ pel: [s * j * 0.04, 0.84, -0.05 - j * 0.06], hip: [0, s * j * 12, 0], chest: [6 - j * 26, s * (6 + j * 26), w + s * j * 12], head: [-6 - j * 20, s * j * 26, w * 2], lh: [0.36 + j * 0.12, 1.1 + j * 0.2, 0.2], rh: [-0.36 - j * 0.12, 1.06 + j * 0.2, 0.16], le: [1, -0.6, 0], re: [-1, -0.6, 0], lf: [0.17, 0.08, 0.16], rf: [-0.17, 0.08, -0.2], wd: [-0.5, 1, 0.1] });
}
function hipAttack(id: MoveId, t: number): Pose {
  const m = MOVES[id], a: Strike = id === 'throwF' || id === 'throwB' ? HGRAB : HIPS[id as keyof typeof HIPS], end = m.startup + m.active, T = total(m), low = H(HLO), rest0 = m.crouching ? low : HB;
  if (id === 'headS') { const p = topspin(t, end + 6); return t < 12 ? { ...mix(HB, p, ease(t / 12)), body: p.body } : t < T - 14 ? p : { ...mix(p, HB, ease((t - T + 14) / 14)), body: p.body }; }
  const yaw = (a.follow ?? a.hit).body[1], rest = turned(HB, yaw === 0 ? -180 : 180 + Math.round((yaw - 180) / 360) * 360);
  const ks: Parameters<typeof keys>[1] = [[0, rest0], [m.startup * 0.55, a.wind], [m.startup, a.hit, snap], [end + 1, a.hit]];
  if (a.follow) ks.push([end + 6, a.follow]);
  ks.push([T - 2, rest]);
  return keys(t, ks);
}
/** đang chống tay; bị hất ngã, bị vật thì mới rời thế */
export const onHands = (f: Fighter) => !!CHARS[f.char].hand && !['air', 'down', 'thrown', 'ringout', 'getup'].includes(f.state);
/** đang đá ngựa: thân đã tính sẵn chỗ chống tay */
const inFlare = (f: Fighter) => f.move === 'horse' && (f.state === 'attack' || f.state === 'throwing');
function hipRaw(f: Fighter, clock: number): Pose {
  const t = f.t, beat = clock * 0.105 + f.id * 2, bob = Math.abs(Math.sin(beat)), sw = Math.sin(beat);
  // nhún theo nhạc, hai chân đảo trước sau
  const idle = H({ pel: [0, 0.87 + bob * 0.03, 0], hip: [0, sw * 8, 0], lf: [0.11, 0.09 + bob * 0.05, 0.05 + sw * 0.24], rf: [-0.12, 0.11 + bob * 0.05, -0.02 - sw * 0.24] }, sw * 2);
  switch (f.state) {
    case 'idle': return t < 150 ? idle : mix(idle, turned(HFREEZE, 180 + Math.sin(clock * 0.03) * 14), ease((t - 150) / 22)); // rảnh lâu thì chống một tay khoe
    case 'walkF': case 'walkB': {
      const d = f.state === 'walkF' ? 1 : -1, w = t * 0.3 * d, s = Math.sin(w), c = Math.cos(w);
      return H({ lh: [0.2, 1.87 - Math.max(0, c) * 0.1, 0.02 + s * 0.12], rh: [-0.2, 1.87 - Math.max(0, -c) * 0.1, 0.02 - s * 0.12], chest: [0, s * 8, c * 4], lf: [0.12, 0.1, 0.12 - s * 0.2], rf: [-0.12, 0.12, 0.02 + s * 0.2] }, d * 7);
    }
    case 'zen': return meditating(f, clock, H(HLO), H({ lf: [-0.13, 0.78, 0.24], rf: [0.13, 0.74, 0.3], lk: [1, 0.05, 0.55], rk: [-1, 0.05, 0.55] }), 0);
    case 'crouch': return H(HLO);
    case 'guard': return f.low ? HGUARDL : HGUARD;
    case 'block': { const g = f.low ? HGUARDL : HGUARD; return { ...g, body: [180 - 12 * Math.max(0, 1 - t / 10), 180, 0] }; }
    case 'dash': case 'backdash': { const d = f.state === 'dash' ? 1 : -1, u = Math.sin(Math.min(1, t / (d > 0 ? 16 : 20)) * Math.PI); return mix(HB, H({ lf: [0.1, 0.3, 0.1 - d * 0.3], rf: [-0.1, 0.34, -d * 0.34] }, d * 16, 180, 0.16), u); }
    case 'step': { const u = Math.min(1, t / 24), v = Math.sin(u * Math.PI); return turned(mix(HB, H({ lf: [0.4, 0.3, 0], rf: [-0.4, 0.3, 0] }, 0, 180, 0.08), v), 180 - 360 * f.stepDir * ease(u)); } // né bằng một vòng xoay trên tay
    case 'attack': return hipAttack(f.move!, t);
    case 'hit': {
      if (f.jolt) { const j = shocked(t); return H({ chest: j.chest, head: j.head, lf: [0.3, 0.1 + j.lh[1] * 0.06, 0.1], rf: [-0.3, 0.1 + j.rh[1] * 0.06, -0.1] }); }
      const low = f.hitHeight === 'low', reel = low ? H({ pel: [0, 0.98, 0], rh: [-0.34, 1.68, 0.2], lf: [0.2, 0.3, 0.2], rf: [-0.24, 0.24, -0.3], chest: [0, 0, 12] }, -8) : H({ hip: [14, 0, 6], chest: [10, 14, 0], lf: [0.22, 0.2, -0.36], rf: [-0.2, 0.36, -0.46], rh: [-0.26, 1.78, 0.12] }, -24);
      return keys(t, [[0, HB], [3, reel], [Math.max(6, f.stun * 0.55), reel], [Math.max(8, f.stun), HB]]);
    }
    case 'throwing': {
      if (f.move === 'headS') { const n = t + MOVES.headS.startup, C = HEADSPIN, p = topspin(n, MOVES.headS.startup + C.last + 6); return t < C.total - 14 ? p : { ...mix(p, HB, ease((t - C.total + 14) / 14)), body: p.body }; }
      const back = f.move === 'throwB', mid = (THROW.escape + THROW.slam) / 2, g = HGRAB.hit;
      const lift = H({ ...g, pel: [0, 0.87, 0], hip: [0, 0, 0], lf: [0.12, 0.2, 0.4], rf: [-0.12, 0.2, 0.4] }, back ? -20 : 0), end = back ? H({ lf: [0.13, 0.3, -0.5], rf: [-0.13, 0.3, -0.5], pel: [0, 0.98, 0] }, -48) : H({ hip: [-20, 0, 0], pel: [0, 1.0, 0], lf: [0.13, 1.4, 0.8], rf: [-0.13, 1.4, 0.8] }, 6);
      return keys(t, [[0, g], [THROW.escape, g], [mid, lift], [THROW.slam, end, snap], [THROW.slam + 6, end], [THROW.total, HB]]);
    }
    case 'win': { const S = 78; if (t < 14) return { ...mix(HB, topspin(t), ease(t / 14)), body: topspin(t).body }; const p = topspin(t, S); return t < S + 10 ? p : mix(p, turned(HFREEZE, 180 + Math.round((p.body[1] - 180) / 360) * 360), ease((t - S - 10) / 18)); }
    default: return idle;
  }
}
/** mọi tư thế khi đang chống tay; chân dừng ở mặt trước đối thủ thay vì xuyên qua */
function hipPose(f: Fighter, clock: number, foe: Fighter): Pose {
  if (inFlare(f)) return f.state === 'attack' ? flaring(f.t - MOVES.horse.startup, 0, 22) : flaring(f.t, HORSE.last, 24);
  const p = hipRaw(f, clock), T = p.body[0] - 180, yaw = Math.cos(p.body[1] * Math.PI / 180);
  if ((f.state === 'attack' || f.state === 'throwing') && f.move !== 'headS' && f.move !== 'throwF' && f.move !== 'throwB' && Math.abs(yaw) > 0.9 && Math.abs(T) < 32 && foe.state !== 'down' && foe.state !== 'air') {
    const max = Math.max(0.42, Math.hypot(foe.x - f.x, foe.z - f.z) - 0.16), a = T * Math.PI / 180, dir = yaw < 0 ? 1 : -1;
    const cut = (q: V3): V3 => { const far = q[2] * dir * Math.cos(a) + (1.87 - q[1]) * Math.sin(a); return far > max ? [q[0], q[1], q[2] - ((far - max) / Math.cos(a)) * dir] : q; };
    return plant({ ...p, lf: cut(p.lf), rf: cut(p.rf) });
  }
  return plant(p);
}

/** mỗi đòn: lấy đà → trúng → (theo đà) */
interface Anim { wind: Pose; hit: Pose; follow?: Pose }
/** đòn của người cầm vật ngắn một tay: bàn phím của Anh IT, ba toong của Ông Hội Đồng */
const KEYS = {
  key1: {
    wind: P({ chest: [0, -58, 0], rh: [-0.28, 1.5, 0], re: [-1, 0, -0.2], wd: [-0.15, 1, -0.45], wr: [40, 0, 0] }, DS),
    hit: P({ pel: [0, 0.81, 0.14], hip: [0, 10, 0], chest: [14, 26, 0], rh: [-0.02, 1.44, 0.62], re: [-1, -0.4, 0], wd: [0.05, 0.25, 1], wr: [20, 0, 0], lh: [0.22, 1.2, 0.2], lf: [0.12, 0.08, 0.42] }, DS),
    follow: P({ pel: [0, 0.8, 0.14], hip: [0, 18, 0], chest: [22, 36, 0], rh: [0.06, 1.14, 0.56], wd: [0.2, -0.3, 1], wr: [20, 0, 0], lh: [0.24, 1.18, 0.16], lf: [0.12, 0.08, 0.42] }, DS),
  },
  key2: {
    wind: P({ pel: [0, 0.8, 0.02], hip: [0, 20, 0], chest: [8, 58, 0], rh: [0.26, 1.24, 0.24], re: [-0.4, -0.2, 1], wd: [0.95, 0.35, -0.2], wr: [70, 0, 0], lh: [0.32, 1.02, 0.02] }, DS),
    hit: P({ pel: [0, 0.79, 0.16], hip: [0, -16, 0], chest: [12, -20, 0], rh: [-0.06, 1.28, 0.6], re: [-1, -0.3, 0], wd: [0.1, 0.06, 1], wr: [80, 0, 0], lh: [0.26, 1.06, 0.1], lf: [0.12, 0.08, 0.44] }, DS),
    follow: P({ pel: [0, 0.8, 0.14], hip: [0, -34, 0], chest: [10, -66, 0], rh: [-0.5, 1.2, 0.3], re: [-1, -0.4, -0.3], wd: [-0.9, 0.1, 0.55], wr: [80, 0, 0], lh: [0.18, 1.18, 0.3], lf: [0.12, 0.08, 0.44] }, DS),
  },
  key3: {
    wind: P({ pel: [0, 0.89, 0], hip: [0, -8, 0], chest: [-18, -8, 0], rh: [-0.12, 1.78, -0.02], re: [-1, 0.2, 0.2], le: [1, 0.2, 0.2], wd: [0.05, 0.7, -0.75], wg: [1, 0.12, 0], wr: [0, 0, 0] }, DS),
    hit: P({ pel: [0, 0.7, 0.2], hip: [0, 0, 0], chest: [34, 0, 0], rh: [-0.03, 1.12, 0.6], wd: [0.02, 0.05, 1], wg: [1, 0.12, 0], wr: [0, 0, 0], lf: [0.13, 0.08, 0.54] }, DS),
    follow: P({ pel: [0, 0.6, 0.2], hip: [0, 0, 0], chest: [48, 0, 0], rh: [-0.03, 0.74, 0.56], wd: [0.02, -0.4, 1], wg: [1, 0.12, 0], wr: [0, 0, 0], lf: [0.13, 0.08, 0.54] }, DS),
  },
  keyT: {
    wind: P({ chest: [8, -56, 0], rh: [-0.26, 1.16, -0.16], wd: [0.12, 0.08, 1], wg: [1, 0.2, 0], wr: [30, 0, 0] }, DS),
    hit: P({ pel: [0, 0.77, 0.2], hip: [0, -10, 0], chest: [18, 0, 0], rh: [-0.03, 1.24, 0.62], wd: [0.02, 0.06, 1], wg: [1, 0.14, 0], wr: [30, 0, 0], lf: [0.12, 0.08, 0.54] }, DS),
  },
  keyL: {
    wind: P({ chest: [24, -64, 0], rh: [-0.46, 0.74, 0.02], wd: [-0.7, 0.35, -0.1], wr: [80, 0, 0] }, DCROUCH),
    hit: P({ pel: [0, 0.46, 0.1], chest: [34, 10, 0], rh: [-0.06, 0.52, 0.6], re: [-1, 0.2, 0], wd: [0.12, -0.16, 1], wr: [80, 0, 0], lf: [0.14, 0.08, 0.38] }, DCROUCH),
    follow: P({ pel: [0, 0.46, 0.1], chest: [34, 32, 0], rh: [0.16, 0.56, 0.5], re: [-1, 0.2, 0], wd: [0.8, -0.05, 0.6], wr: [80, 0, 0], lf: [0.14, 0.08, 0.38] }, DCROUCH),
  },
  keyU: {
    wind: P({ pel: [0, 0.54, 0], chest: [34, -40, 0], rh: [-0.26, 0.56, 0.06], wd: [0, -0.5, 1], wr: [0, 0, 0], lf: [0.14, 0.08, 0.4] }, DS),
    hit: P({ pel: [0, 0.88, 0.18], hip: [0, 6, 0], chest: [-6, 18, 0], rh: [-0.04, 1.3, 0.58], re: [-1, -0.2, 0], wd: [0, 0.7, 0.75], wr: [0, 0, 0], lf: [0.12, 0.08, 0.44] }, DS),
    follow: P({ pel: [0, 0.95, 0.14], hip: [0, 10, 0], chest: [-18, 24, 0], head: [-12, 0, 0], rh: [-0.04, 1.84, 0.26], re: [-1, 0.1, 0.2], wd: [0, 1, -0.15], wr: [0, 0, 0], lf: [0.12, 0.08, 0.42] }, DS),
  },
  keyB: {
    wind: P({ pel: [0, 0.76, 0], chest: [10, 26, 0], hip: [0, 10, 0], rh: [-0.3, 1.16, 0.34], wd: [-0.6, 0.05, 0.8], wr: [80, 0, 0], body: [0, 175, 0], lf: [0.1, 0.08, 0.16], rf: [-0.14, 0.08, -0.12] }, DS),
    hit: P({ pel: [0, 0.76, 0.14], hip: [0, 10, 0], chest: [14, 16, 0], rh: [-0.04, 1.24, 0.62], re: [-1, -0.2, 0], wd: [0.02, 0.05, 1], wr: [80, 0, 0], lh: [0.42, 1.2, -0.1], body: [0, 360, 0], lf: [0.12, 0.08, 0.4] }, DS),
    follow: P({ pel: [0, 0.76, 0.12], hip: [0, 24, 0], chest: [14, 44, 0], rh: [0.24, 1.2, 0.46], re: [-1, -0.2, 0], wd: [0.85, 0, 0.5], wr: [80, 0, 0], lh: [0.4, 1.15, -0.16], body: [0, 372, 0], lf: [0.12, 0.08, 0.4] }, DS),
  },
  keyG: {
    wind: P({ pel: [0, 0.84, 0.04], chest: [-8, -14, 0], hip: [0, -8, 0], rh: [-0.12, 1.74, 0.02], re: [-1, 0.2, 0], le: [1, 0.2, 0], wd: [0.05, 0.8, -0.6], wg: [1, 0.12, 0], wr: [0, 0, 0] }, DS),
    hit: P({ pel: [0, 0.42, 0.22], hip: [10, 6, 0], chest: [54, 8, 0], rh: [-0.03, 0.42, 0.74], wd: [0.02, -0.28, 1], wg: [1, 0.12, 0], wr: [0, 0, 0], lf: [0.2, 0.08, 0.5], rf: [-0.18, 0.12, -0.2] }, DS),
  },
  keyS: { // nhảy lên, giơ bàn phím quá đầu bằng hai tay rồi nện xuống
    wind: P({ pel: [0, 0.86, 0], hip: [-10, 0, 0], chest: [-26, 0, 0], head: [-4, 0, 0], rh: [-0.12, 1.86, -0.12], re: [-1, 0.3, 0.2], le: [1, 0.3, 0.2], wd: [0.03, 0.35, -1], wg: [1, 0.14, 0], wr: [0, 0, 0], lf: [0.16, 0.32, 0.12], rf: [-0.16, 0.24, -0.34], body: [0, 0, 0.42] }, DS),
    hit: P({ pel: [0, 0.6, 0.24], hip: [8, 0, 0], chest: [46, 0, 0], rh: [-0.03, 1.0, 0.66], wd: [0.02, 0, 1], wg: [1, 0.14, 0], wr: [0, 0, 0], lf: [0.16, 0.08, 0.6], rf: [-0.18, 0.14, -0.32] }, DS),
    follow: P({ pel: [0, 0.48, 0.24], hip: [12, 0, 0], chest: [60, 0, 0], rh: [-0.03, 0.44, 0.66], wd: [0.02, -0.25, 1], wg: [1, 0.14, 0], wr: [0, 0, 0], lf: [0.16, 0.08, 0.6], rf: [-0.18, 0.14, -0.32] }, DS),
  },
} satisfies Record<string, Anim>;

const SEATED: Anim = { wind: STANCE, hit: STANCE };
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
  shinK: { // người phóng thấp gần như nằm ngang, hai bàn chân đạp vào ống đồng, tay chống ra sau
    wind: P({ pel: [0, 0.5, -0.04], chest: [38, -10, 0], lh: [0.34, 0.7, -0.38], rh: [-0.34, 0.7, -0.38] }),
    hit: P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [30, 0, 0], head: [30, 0, 0], lf: [0.09, 0.1, 0.02], rf: [-0.09, 0.1, 0.02], lk: [0.2, 0, 1], rk: [-0.2, 0, 1], lh: [0.46, 1.14, -0.16], rh: [-0.46, 1.14, -0.16], le: [1, 0, -0.4], re: [-1, 0, -0.4], body: [-82, 0, -0.62] }),
    follow: P({ pel: [0, 0.95, 0], hip: [0, 0, 0], chest: [34, 0, 0], head: [30, 0, 0], lf: [0.12, 0.3, 0.3], rf: [-0.12, 0.24, 0.24], lk: [0.3, 0, 1], rk: [-0.3, 0, 1], lh: [0.46, 1.1, -0.1], rh: [-0.46, 1.1, -0.1], le: [1, 0, -0.4], re: [-1, 0, -0.4], body: [-80, 0, -0.76] }),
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
  ma1: SEATED, ma2: SEATED, ma3: SEATED, maT: SEATED, maL: SEATED, maU: SEATED, maB: SEATED, maK: SEATED, maJ: SEATED, maS: SEATED, maF: SEATED, maG: SEATED, maR: SEATED, maX: SEATED, tram: SEATED, // cưỡi ngựa có tư thế riêng, xem riderPose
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
  bot: { wind: DS, hit: DS },
  ...KEYS,
  ba1: KEYS.key1, ba2: KEYS.key2, ba3: KEYS.key3, baT: KEYS.keyT, baL: KEYS.keyL, baU: KEYS.keyU, baB: KEYS.keyB, baG: KEYS.keyG, toa: { wind: GS, hit: GS },
  hulk: { wind: STAND, hit: STAND }, cable: { wind: HS, hit: JAB }, orb: { wind: ORB, hit: ORB }, coffee: { wind: DS, hit: DS }, ddos: { wind: DS, hit: DS },
  baH: {
    wind: P({ pel: [0, 0.86, -0.04], hip: [0, -20, 0], chest: [-4, -40, 0], head: [-2, 34, 0], rh: [-0.3, 1.36, 0.16], re: [-1, -0.4, -0.4], wd: [0.3, 0.8, 0.5], lh: [0.24, 1.2, 0.3], wr: [-90, 0, 0] }, GS),
    hit: P({ pel: [0, 0.82, 0.16], hip: [0, 6, 0], chest: [14, 14, 0], head: [-6, -10, 0], rh: [-0.14, 1.4, 0.56], re: [-1, -0.4, 0], wd: [0.05, 0.1, 1], lh: [0.34, 1.14, 0.1], le: [1, -0.4, -0.4], lf: [0.13, 0.08, 0.44], rf: [-0.15, 0.1, -0.26], wr: [-90, 0, 0] }, GS),
  },
  baS: { wind: KOWTOW, hit: P({ pel: [0, 0.7, 0.26], hip: [6, -14, 0], chest: [16, -6, 0], head: [-6, 0, 0], rh: [-0.03, 1.12, 0.66], re: [-1, -0.3, 0], lh: [0.34, 1.0, -0.08], wd: [0.02, 0.14, 1], lf: [0.13, 0.08, 0.6], rf: [-0.17, 0.12, -0.36] }) },
  ...CANES,
  ...TOES,
  legbar: {
    wind: P({ pel: [0, 0.6, -0.06], hip: [10, 0, 0], chest: [34, 0, 0], head: [-16, 0, 0], lh: [0.24, 0.8, 0.3], rh: [-0.24, 0.76, 0.26] }, CROUCH),
    hit: P({ pel: [0, 0.54, 0.1], hip: [16, 0, 0], chest: [50, 0, 0], head: [-26, 0, 0], lh: [0.12, 0.42, 0.78], rh: [-0.12, 0.4, 0.78], lf: [0.16, 0.08, 0.38], rf: [-0.18, 0.14, -0.4] }, CROUCH),
  },
  ...HIPS,
  armbar: {
    wind: P({ pel: [0, 0.7, 0], chest: [22, -34, 0], lh: [0.24, 1.2, 0.3], rh: [-0.24, 1.1, 0.2] }),
    hit: P({ pel: [0, 0.76, 0.16], hip: [0, -6, 0], chest: [20, -4, 0], lh: [0.02, 1.24, 0.66], rh: [-0.2, 1.2, 0.64], lf: [0.13, 0.08, 0.46], rf: [-0.16, 0.12, -0.24] }),
  },
  rnc: {
    wind: P({ pel: [0, 0.62, 0], chest: [32, -30, 0], lh: [0.3, 1.0, 0.24], rh: [-0.3, 1.0, 0.16] }),
    hit: P({ pel: [0, 0.8, 0.16], hip: [0, 0, 0], chest: [16, 8, 0], lh: [0.24, 1.36, 0.6], rh: [-0.2, 1.42, 0.66], lf: [0.13, 0.08, 0.46], rf: [-0.16, 0.12, -0.24] }),
  },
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
  faceK: {
    // hụp sâu, hai tay che mặt, chân trước bước dài
    wind: P({ pel: [0, 0.5, 0.06], hip: [10, -20, 0], chest: [34, -14, 0], head: [-20, 0, 0], lh: [0.12, 1.02, 0.4], rh: [-0.12, 1.0, 0.36], le: [0.7, -1, 0], re: [-0.7, -1, 0], lf: [0.15, 0.08, 0.42], rf: [-0.16, 0.14, -0.4] }),
    hit: P({ body: [-12, 0, 0.03], pel: [0, 0.92, 0.12], hip: [-28, 26, 0], chest: [-14, 10, 0], head: [24, 0, 0], rf: [-0.02, 1.27, 0.98], rk: [-0.15, 1, 0.2], lf: [0.08, 0.1, -0.02], lh: [0.3, 1.36, 0.22], rh: [-0.4, 1.1, -0.16], le: [0.8, -1, 0], re: [-1, -0.4, -0.5] }),
    follow: P({ body: [-6, 0, 0], pel: [0, 0.9, 0.06], hip: [-14, 10, 0], chest: [0, 0, 0], rf: [-0.08, 0.86, 0.42], rk: [-0.1, 1, 0.6], lf: [0.1, 0.08, 0], lh: [0.14, 1.46, 0.34], rh: [-0.14, 1.44, 0.28] }),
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
  whirl: SEATED,
  throwF: {
    wind: P({ lh: [0.22, 1.3, 0.45], rh: [-0.22, 1.3, 0.45], chest: [10, 0, 0] }),
    hit: P({ pel: [0, 0.8, 0.14], hip: [0, 0, 0], chest: [16, 0, 0], lh: [0.17, 1.32, 0.68], rh: [-0.17, 1.3, 0.68], lf: [0.14, 0.08, 0.38] }),
  },
  gnp: {
    wind: P({ lh: [0.22, 1.3, 0.45], rh: [-0.22, 1.3, 0.45], chest: [10, 0, 0] }),
    hit: P({ pel: [0, 0.76, 0.14], hip: [0, 0, 0], chest: [22, 0, 0], lh: [0.2, 1.22, 0.62], rh: [-0.2, 1.2, 0.62], lf: [0.14, 0.08, 0.38] }),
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
// vặn mình nằm nghiêng: một chân trên, một chân dưới cổ, kéo đối thủ lật theo
const YANK = P({ body: [-80, 70, -0.5], chest: [10, 0, 0], head: [10, 0, 0], lh: [0.42, 1.35, 0.3], rh: [-0.42, 1.35, 0.3] }, GRIP);
const SPRAWL = P({ body: [-80, 88, -0.76], chest: [14, 0, 0], head: [10, 0, 0], lh: [0.4, 1.3, 0.24], rh: [-0.4, 1.3, 0.24] }, GRIP);
// ngồi bệt, chân khóa cổ (Rig giữ bàn chân); lift -0.79 nên y = 0.79 là mặt sàn
const SEAT = P({ body: [-6, 0, -0.79], pel: [0, 0.95, 0], hip: [-14, 0, 0], chest: [12, 0, 0], head: [16, -10, 0], lf: [0.14, 0.88, 0.7], rf: [-0.14, 0.9, 0.7], lk: [0.5, 1, 0], rk: [-0.5, 1, 0], lh: [0.26, 1.22, 0.42], rh: [-0.26, 1.25, 0.36] });
const COCK = P({ chest: [0, -48, 0], head: [22, 30, 0], rh: [-0.36, 1.86, -0.06], re: [-1, 0.2, -0.4], lh: [0.2, 1.14, 0.5] }, SEAT);
const DROP = P({ body: [4, 0, -0.79], chest: [56, 26, 0], head: [6, -10, 0], rh: [-0.15, 1.06, 0.62], re: [-1, 0.6, 0], lh: [0.3, 1.1, 0.3] }, SEAT);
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

// ---- khóa tay: hai bàn tay người đánh và tay trái người bị khóa cùng nắm một điểm, Rig kéo tới ----
const TUG = P({ pel: [0, 0.76, -0.08], hip: [0, -20, 0], chest: [6, -30, 0], lf: [0.14, 0.08, 0.3], rf: [-0.16, 0.08, -0.26] });
const REAP = P({ pel: [0, 0.8, 0], hip: [0, 24, 0], chest: [26, 0, 6], head: [14, 0, 0], lf: [0.12, 0.08, -0.06], rf: [0.3, 0.14, 0.62], rk: [-0.4, 0.2, 1] });
const HAUL = P({ pel: [0, 0.6, 0.02], hip: [10, 0, 0], chest: [40, 0, 0], head: [10, 0, 0], lf: [0.2, 0.08, 0.2], rf: [-0.18, 0.08, -0.12] });
// ngồi xuống sát vai (lift -0.79 nên y = 0.79 là mặt sàn), hai chân vắt qua ngực và cổ
const STRADDLE = P({ body: [0, 0, -0.79], pel: [0, 0.97, 0], hip: [-10, 0, 0], chest: [6, 0, 0], head: [16, 0, 0], lf: [0.17, 1.02, 0.76], rf: [-0.2, 1.0, 0.76], lk: [0.35, 1, 0.1], rk: [-0.35, 1, 0.1] });
const RECLINE = P({ hip: [-52, 0, 0], chest: [-70, 0, 0], head: [6, 0, 0], lf: [0.15, 0.93, 0.8], rf: [-0.19, 0.93, 0.8] }, STRADDLE);
const BRIDGE = P({ body: [0, 0, -0.67], hip: [-84, 0, 0], chest: [-72, 0, 0], head: [-6, 0, 0], lf: [0.14, 0.8, 0.8], rf: [-0.18, 0.8, 0.8] }, RECLINE);

/** chỗ nắm cổ tay, trong hệ của người bẻ (gốc ở chân, z về phía trước) */
export function wrist(t: number): V3 {
  const C = ARMBAR, k = t - C.first, tug = k >= 0 && t < C.snap - 6 ? Math.max(0, 1 - (k % C.beat) / 9) : 0;
  const ks: [number, V3][] = [[0, [-0.14, 1.2, 0.5]], [C.grab, [-0.1, 1.14, 0.36]], [C.slam, [-0.04, 0.66, 0.38]], [C.sit, [0, 0.64, 0.12]], [C.lock, [0, 0.45, -0.2]], [C.snap - 5, [0, 0.47, -0.19]], [C.snap, [0, 0.32, -0.25]]];
  let p = ks[ks.length - 1][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) { p = mix3(ks[i - 1][1], ks[i][1], ease((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]))); break; }
  return [p[0], p[1] - tug * 0.045, p[2] - tug * 0.02];
}
function barring(t: number): Pose {
  const C = ARMBAR, k = t - C.first, b = k >= 0 && t < C.snap - 6 ? Math.max(0, 1 - (k % C.beat) / 9) : 0, back = mix(RECLINE, BRIDGE, b * 0.35);
  return keys(t, [[0, ATTACKS.armbar.hit], [C.grab, TUG], [C.slam - 9, REAP], [C.slam, HAUL], [C.sit, STRADDLE], [C.lock, back], [C.snap - 5, back], [C.snap, BRIDGE, snap], [C.release, BRIDGE], [C.release + 9, STRADDLE], [C.total - 6, CROUCH], [C.total, STANCE]]);
}
/** bị quét chân: đổ nghiêng về bên phải người quét, cổ rơi thẳng xuống, rồi lật ngửa */
function reaped(t: number): Pose {
  const C = ARMBAR, u = Math.max(0, Math.min(1, (t - C.grab) / (C.slam - C.grab))), pulled = P({ pel: [0, 0.84, 0.04], hip: [0, 0, 0], chest: [22, 20, 0], head: [8, 0, 0], rh: [-0.3, 1.2, 0.2] });
  const p = keys(t, [[0, REEL.high], [C.grab, pulled], [C.slam - 6, FLIP], [C.slam, { ...LIE, body: [0, 0, 0] }]]);
  if (!u) return p;
  const roll = -90 * u * u, a = (roll * Math.PI) / 180, neck = 1.4 - 1.26 * Math.pow(u, 1.8), arm = SCISSOR_ARM + p.pel[1] - 0.95;
  return { ...p, body: [0, -90 * ease((t - C.slam + 12) / 12), neck - arm * Math.cos(a) - 0.95], flip: [roll, arm * Math.sin(a), 0] };
}
/** nằm chịu trận: đạp chân, tay còn lại đập sàn; lúc bị bẻ thì ưỡn người lên */
function barred(t: number): Pose {
  const C = ARMBAR, s = Math.sin(t * 0.45), tap = t > C.lock ? Math.max(0, Math.sin(t * 0.8)) * 0.2 : 0;
  const held: Pose = { ...LIE, head: [-6, -20 + s * 10, 0], rh: [-0.52, 1.22, 0.0 + tap], lf: [0.2, 0.2, 0.16 + s * 0.09], rf: [-0.16, 0.26, 0.2 - s * 0.09], lk: [0.3, 0, 1], rk: [-0.3, 0, 1] };
  const arch: Pose = { ...held, chest: [16, 0, 0], hip: [6, 0, 0], head: [-4, 16, 0], rh: [-0.42, 1.5, 0.3], lf: [0.22, 0.34, 0.34], rf: [-0.18, 0.4, 0.36] };
  return keys(t, [[C.slam, LIE], [C.sit, held], [C.snap - 4, held], [C.snap, arch, snap], [C.release, arch], [C.release + 14, LIE]]);
}

// ---- bẻ chân: hai tay người đánh và cổ chân trái người bị khóa cùng nắm một điểm, Rig kéo tới ----
const LSHOOT = P({ pel: [0, 0.56, 0.06], hip: [16, 0, 0], chest: [48, 0, 0], head: [-22, 0, 0], lf: [0.16, 0.08, 0.34], rf: [-0.18, 0.12, -0.36], lh: [0.02, 0.46, 0.7], rh: [-0.2, 0.42, 0.7] });
const LLIFT = P({ pel: [0, 0.82, 0], hip: [0, 0, 0], chest: [6, 0, 0], head: [6, 0, 0], lf: [0.16, 0.08, 0.2], rf: [-0.18, 0.08, -0.2] });
// ngồi bệt (y = 0.79 là mặt sàn), hai đùi kẹp chân đối thủ, bàn chân tì vào hông
const LSIT = P({ body: [0, 0, -0.79], pel: [0, 0.97, 0], hip: [-14, 0, 0], chest: [0, 0, 0], head: [16, 0, 0], lf: [0.12, 1.06, 0.7], rf: [-0.26, 1.04, 0.66], lk: [0.25, 1, 0.05], rk: [-0.35, 1, 0.05] });
const LBACK = P({ hip: [-44, 0, 0], chest: [-54, 0, 0], head: [18, 0, 0], lf: [0.1, 1.04, 0.74], rf: [-0.24, 1.02, 0.7] }, LSIT);
const LBRIDGE = P({ body: [0, 0, -0.71], hip: [-66, 0, 0], chest: [-70, 0, 0], head: [8, 0, 0], lf: [0.17, 0.92, 0.74], rf: [-0.3, 0.9, 0.7], lk: [0.6, 1, 0.05], rk: [-0.7, 1, 0.05] }, LBACK);
/** chỗ ôm cổ chân, trong hệ của người bẻ */
export function ankle(t: number): V3 {
  const C = LEGBAR, k = t - C.first, tug = k >= 0 && t < C.snap - 6 ? Math.max(0, 1 - (k % C.beat) / 9) : 0;
  const ks: [number, V3][] = [[0, [-0.1, 0.22, 0.6]], [C.grab, [-0.1, 0.72, 0.36]], [C.slam, [-0.08, 0.9, 0.3]], [C.sit, [-0.05, 0.56, 0.06]], [C.lock, [-0.04, 0.46, -0.04]], [C.snap - 5, [-0.04, 0.48, -0.03]], [C.snap, [-0.04, 0.5, -0.14]]];
  let p = ks[ks.length - 1][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) { p = mix3(ks[i - 1][1], ks[i][1], ease((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]))); break; }
  return [p[0], p[1] - tug * 0.05, p[2] - tug * 0.02];
}
function legbarring(t: number): Pose {
  const C = LEGBAR, k = t - C.first, b = k >= 0 && t < C.snap - 6 ? Math.max(0, 1 - (k % C.beat) / 9) : 0, back = mix(LBACK, LBRIDGE, b * 0.35);
  return keys(t, [[0, LSHOOT], [C.grab, LLIFT], [C.slam, P({ pel: [0, 0.78, 0.02], chest: [14, 0, 0] }, LLIFT)], [C.sit, LSIT], [C.lock, back], [C.snap - 5, back], [C.snap, LBRIDGE, snap], [C.release, LBRIDGE], [C.release + 9, LSIT], [C.total - 6, CROUCH], [C.total, STANCE]]);
}
/** bị ôm chân: nhảy lò cò, hai tay chới với, rồi ngã ngửa ra sau */
function toppled(t: number): Pose {
  const C = LEGBAR, w = Math.sin(t * 0.7) * 0.12;
  const hop = P({ pel: [0, 0.84, 0], hip: [0, 0, 0], chest: [-8, 0, 0], head: [10, 0, 0], lh: [0.6, 1.4 + w, 0.1], rh: [-0.6, 1.4 - w, 0.1], lf: [0.12, 0.7, 0.4], rf: [-0.1, 0.08, 0], lk: [0.2, 0.6, 1] });
  return keys(t, [[0, REEL.low], [C.grab, hop], [C.slam - 8, P({ body: [-30, 0, -0.06], head: [24, 0, 0], lh: [0.62, 1.6, 0.1], rh: [-0.62, 1.6, 0.1] }, hop)], [C.slam, LIE]]);
}
/** nằm bị khóa chân: chân kia đạp, tay với tới rồi đập sàn; lúc bị bẻ thì bật cả người dậy */
function kneebarred(t: number): Pose {
  const C = LEGBAR, w = Math.sin(t * 0.4), tap = t > C.lock ? Math.max(0, Math.sin(t * 0.8)) * 0.2 : 0;
  const held: Pose = { ...LIE, head: [16, w * 14, 0], chest: [14, 0, 0], lh: [0.26, 1.06, 0.3], rh: [-0.55, 1.1, tap], rf: [-0.3, 0.42 + w * 0.05, 0.3 + w * 0.08], rk: [-0.4, 0, 1] };
  const arch: Pose = { ...held, chest: [46, 0, 0], hip: [10, 0, 0], head: [-16, 0, 0], lh: [0.2, 1.02, 0.52], rh: [-0.2, 1.06, 0.5], rf: [-0.3, 0.5, 0.42] };
  return keys(t, [[C.slam, LIE], [C.sit, held], [C.snap - 4, held], [C.snap, arch, snap], [C.release, arch], [C.release + 14, LIE]]);
}

// ---- vật ngã, ngồi cưỡi lên bụng mà đấm ----
const GSHOOT = P({ pel: [0, 0.52, 0.06], hip: [16, 0, 0], chest: [46, 0, 6], head: [-14, 18, 0], lh: [0.24, 0.6, 0.62], rh: [-0.24, 0.6, 0.62], lf: [0.16, 0.08, 0.34], rf: [-0.18, 0.14, -0.4] });
const GDRIVE = P({ pel: [0, 0.4, 0.14], hip: [20, 0, 0], chest: [58, 0, 0], head: [-24, 0, 0], lh: [0.26, 0.34, 0.66], rh: [-0.26, 0.34, 0.66], lf: [0.2, 0.08, 0.12], rf: [-0.2, 0.1, -0.5] });
const GMOUNT = P({ pel: [0, 0.43, 0], hip: [0, 0, 0], chest: [18, 0, 0], head: [16, 0, 0], lh: [0.16, 0.98, 0.32], rh: [-0.16, 0.98, 0.3], le: [0.8, -1, 0], re: [-0.8, -1, 0], lf: [0.3, 0.08, -0.36], rf: [-0.3, 0.08, -0.36], lk: [0.45, -0.25, 1], rk: [-0.45, -0.25, 1] });
/** cú đấm thứ i từ trên xuống: chẵn tay phải, lẻ tay trái; big là cú chót */
const gpunch = (i: number, big: boolean): [Pose, Pose] => {
  const r = i % 2 === 0, k = r ? 1 : -1, up: V3 = [-k * 0.34, big ? 1.42 : 1.24, -0.16], hit: V3 = [-k * 0.03, 0.27, 0.6], rest: V3 = [k * 0.17, 0.92, 0.3];
  const at = (chest: V3, fist: V3, pel: V3): Pose => P({ pel, chest, ...(r ? { rh: fist, lh: rest } : { lh: fist, rh: rest }) }, GMOUNT);
  return [at([big ? -8 : 4, -k * 34, 0], up, [0, big ? 0.52 : 0.45, -0.02]), at([48, k * 26, 0], hit, [0, 0.42, 0.04])];
};
function pounding(t: number): Pose {
  const C = POUND, ks: Parameters<typeof keys>[1] = [[0, ATTACKS.gnp.hit], [THROW.escape, ATTACKS.gnp.hit], [18, GSHOOT], [C.slam, GDRIVE], [C.mount, GMOUNT]];
  for (let i = 0; i < C.hits; i++) { const [up, hit] = gpunch(i, false), at = C.first + i * C.beat; ks.push([at - 4, up], [at, hit, snap], [at + 2, hit]); }
  const [up, hit] = gpunch(0, true);
  ks.push([C.last - 9, up], [C.last - 4, up], [C.last, hit, snap], [C.last + 5, hit], [C.release, GMOUNT], [C.total - 9, CROUCH], [C.total, STANCE]);
  return keys(t, ks);
}
/** bị ôm hai chân: gập người trên lưng đối thủ rồi ngã ngửa */
function tackled(t: number): Pose {
  const C = POUND, fold = P({ pel: [0, 0.84, -0.04], hip: [6, 0, 0], chest: [30, 0, 0], head: [10, 0, 0], lh: [0.3, 1.0, 0.4], rh: [-0.3, 1.0, 0.4] });
  return keys(t, [[0, HELD], [THROW.escape, HELD], [18, fold], [C.slam - 4, P({ body: [-46, 0, -0.2], chest: [0, 0, 0], head: [20, 0, 0], lh: [0.6, 1.5, 0.2], rh: [-0.6, 1.5, 0.2], lf: [0.16, 0.3, 0.4], rf: [-0.16, 0.34, 0.36] }, fold)], [C.slam, LIE]]);
}
/** nằm che mặt; mỗi cú trúng đầu lại lật sang một bên, cú chót thì buông xuôi hai tay */
function pounded(t: number): Pose {
  const C = POUND, k = t - C.first, n = Math.max(0, Math.floor(k / C.beat)), j = k >= 0 && n < C.hits ? Math.max(0, 1 - (k % C.beat) / 8) : 0, s = n % 2 ? 1 : -1, w = Math.sin(t * 0.35) * 0.05;
  const cover: Pose = { ...LIE, chest: [8 - j * 8, s * j * 8, 0], head: [4, s * j * 46, 0], lh: [0.14 + j * 0.06, 1.52, 0.26], rh: [-0.14 - j * 0.06, 1.5, 0.27], le: [1, -0.4, 0.3], re: [-1, -0.4, 0.3], lf: [0.2, 0.36 + w, 0.1], rf: [-0.2, 0.36 - w, 0.1], lk: [0.3, 0, 1], rk: [-0.3, 0, 1] };
  const limp: Pose = { ...LIE, head: [-4, 56, 0], lh: [0.66, 1.4, 0], rh: [-0.62, 1.3, 0] };
  return keys(t, [[C.slam, LIE], [C.mount, cover], [C.last - 2, cover], [C.last + 2, limp, snap], [C.release, limp], [C.total, LIE]]);
}

// ---- siết cổ sau lưng: tay người đánh do Rig vòng quanh cổ ----
const BACKED = P({ pel: [0, 0.86, 0], hip: [0, 0, 0], chest: [6, 0, 3], head: [12, 0, 22], lf: [0.22, 0.08, 0.2], rf: [-0.22, 0.08, -0.16], lk: [0.4, 0, 1], rk: [-0.4, 0, 1] });
// ngồi bệt sau lưng, hai chân khóa tam giác ngang bụng: ống chân phải vắt ngang, chân trái đè lên cổ chân phải
const HOOKS = P({ body: [0, 0, -0.79], pel: [0, 0.95, 0], hip: [-24, 0, 0], chest: [-24, 0, 5], head: [22, 8, 26], rf: [0.17, 1.17, 0.47], lf: [0.0, 1.13, 0.62], lk: [1, 0.55, 0.1], rk: [-1, 0.55, 0.1] });
const CLUTCH = P({ hip: [-33, 0, 0], chest: [-34, 0, 7], head: [30, 10, 30], rf: [0.17, 1.14, 0.42], lf: [0.0, 1.1, 0.57] }, HOOKS);
const SCOOT = P({ hip: [-10, 0, 0], chest: [-14, 0, 0], head: [16, 0, 0], lh: [0.34, 0.84, -0.24], rh: [-0.34, 0.84, -0.24], le: [1, 0.3, -0.6], re: [-1, 0.3, -0.6], lf: [0.3, 0.87, 0.4], rf: [-0.3, 0.87, 0.36], lk: [0.4, 1, 0.2], rk: [-0.4, 1, 0.2] }, HOOKS);
/** độ siết 0..1: ghì nhanh rồi giữ, nới một chút lấy hơi trước nhịp sau; càng về cuối càng chặt */
const squeeze = (t: number) => {
  const C = RNC, k = t - C.first; if (k < 0 || t >= C.release) return 0;
  const u = (k % C.beat) / C.beat, tight = Math.min(1, 0.55 + (k / (C.last - C.first)) * 0.45);
  return t >= C.last - C.beat ? 1 : tight * (ease(u / 0.3) - 0.55 * ease((u - 0.72) / 0.28));
};
/** run tay vì gồng */
const tremble = (t: number, q: number) => Math.sin(t * 2.3) * q;
function choking(t: number): Pose {
  const C = RNC, q = squeeze(t), j = tremble(t, q), base = mix(HOOKS, CLUTCH, q), on: Pose = { ...base, chest: [base.chest[0] + j * 0.5, base.chest[1], base.chest[2]], head: [base.head[0] + j * 0.8, base.head[1], base.head[2]] };
  return keys(t, [[0, ATTACKS.rnc.hit], [C.spin + 8, P({ pel: [0, 0.8, 0], hip: [0, -20, 0], chest: [10, -30, 0], lh: [0.2, 1.3, 0.4], rh: [-0.2, 1.36, 0.6] })], [C.wrap, BACKED], [C.wrap + 5, { ...BACKED, pel: [0, 0.8, -0.05], chest: [-8, 0, 5] }], [C.fall, on, snap], [C.release, on], [C.release + 14, SCOOT], [C.total - 8, CROUCH], [C.total, STANCE]]);
}
/** bị siết: ngả vào ngực đối thủ, cằm bị hất lên, hai tay gỡ, gót chân cào sàn; rồi đập tay xin thua, cuối cùng lịm đi */
function submitted(t: number): Pose {
  const C = RNC, q = squeeze(t), j = tremble(t, q), s = Math.sin(t * 0.34), weak = 1 - ease((t - C.tap) / (C.last - C.tap)) * 0.8, slap = Math.max(0, Math.sin((t - C.tap) * (Math.PI * 2 / 9) + Math.PI / 2)) * 0.17;
  const kick = (v: number) => Math.max(0, v) * weak;
  const sit: Pose = P({
    body: [0, 0, -0.79], pel: [0, 0.95 + q * 0.025 * weak, 0], hip: [-30 - q * 5, 0, s * 3 * weak], chest: [-37 - q * 5, 0, -4 + s * 3 * weak], head: [-8 - q * 12 + j, -8, -14 - q * 4],
    lh: [0.12, 1.4, -0.06], rh: [-0.14, 1.36, -0.02], le: [1, -0.6, 0.4], re: [-1, -0.6, 0.4],
    lf: [0.2, 0.87 + kick(s) * 0.13, 0.8 - kick(s) * 0.2], rf: [-0.2, 0.87 + kick(-s) * 0.13, 0.8 - kick(-s) * 0.2], lk: [0.4, 1, 0.2], rk: [-0.4, 1, 0.2], wd: [-1, 0.45, 0.35],
  });
  const beg: Pose = { ...sit, lh: [0.46, 0.85 + slap, 0.14], le: [1, 0.25, -0.2] };
  const limp: Pose = { ...sit, pel: [0, 0.95, 0], hip: [-28, 0, 0], chest: [-34, 0, -6], head: [30, -10, -26], lh: [0.42, 0.85, 0.16], rh: [-0.4, 0.85, 0.2], le: [1, 0.2, -0.3], re: [-1, 0.2, -0.3], lf: [0.22, 0.86, 0.84], rf: [-0.2, 0.86, 0.84] };
  return keys(t, [[0, REEL.high], [C.spin + 6, P({ pel: [0, 0.82, 0], hip: [0, 0, 0], chest: [10, 40, 0], lh: [0.4, 1.2, 0.2], rh: [-0.3, 1.2, 0.3] })], [C.turn, { ...BACKED, head: [6, 24, 0], lh: [0.3, 1.2, 0.3], rh: [-0.3, 1.2, 0.3] }],
    [C.wrap, { ...BACKED, pel: [0, 0.77, 0.04], chest: [-12, 0, 0], head: [-14, 0, -10], le: [1, -0.6, 0.4], re: [-1, -0.6, 0.4], wd: [-1, 0.6, 0.35] }], [C.wrap + 5, { ...BACKED, pel: [0, 0.72, 0.03], hip: [-8, 0, 0], chest: [-24, 0, 0], head: [-18, 0, -10], lf: [0.2, 0.08, 0.36], rf: [-0.2, 0.08, 0.2], wd: [-1, 0.6, 0.35] }], [C.fall, sit, snap],
    [C.tap - 8, sit], [C.tap, beg], [C.last - 4, beg], [C.last + 8, limp], [C.release, limp], [C.release + 20, LIE]]);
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
  // cùng một thế trồng chuối có hai cách ghi góc: đổi sang cách của tư thế sắp tới
  const inverted = Math.cos(from.body[0] * Math.PI / 180) < -0.5;
  if (Math.abs(to.flip[0]) > 90 && Math.abs(from.flip[0]) < 1 && inverted) from = onSide(from, Math.sign(to.flip[0]) * 180);
  else if (Math.abs(from.flip[0]) > 150 && Math.abs(to.flip[0]) < 1 && Math.cos(to.body[0] * Math.PI / 180) < -0.5) from = { ...from, body: [180 - from.body[0], from.body[1] + 180, from.body[2]], flip: [0, 0, 0] };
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

function attackPose(id: MoveId, t: number, [stand, low]: [Pose, Pose], own?: { wind: Pose; hit: Pose; follow?: Pose }): Pose {
  const m = MOVES[id], a: { wind: Pose; hit: Pose; follow?: Pose } = own ?? ATTACKS[id], end = m.startup + m.active, T = total(m);
  const sit = m.crouching && !m.rise && id !== 'groundP', rest0 = sit ? low : stand;
  const spin = Math.round((a.follow ?? a.hit).body[1] / 360) * 360;
  const rest: Pose = spin ? { ...rest0, body: [0, spin, 0] } : rest0;
  const ks: Parameters<typeof keys>[1] = [
    [0, rest0], [m.startup * 0.55, a.wind], [m.startup, a.hit, snap], [end + 1, a.hit],
  ];
  if (a.follow) ks.push([end + 6, a.follow]);
  ks.push([T - 2, rest]);
  return keys(t, ks);
}

/** Somchai thụp người đi hai bước (chân sau lên trước, rồi chân trước lên tiếp), bật dậy đạp vào mặt */
function stalking(t: number): Pose {
  const m = MOVES.faceK, a = ATTACKS.faceK as { wind: Pose; hit: Pose; follow: Pose }, end = m.startup + m.active, low = (lz: number, ly: number, rz: number, ry: number, y: number, turn: number): Pose =>
    P({ pel: [0, y, 0.04], hip: [10, turn, 0], chest: [34, turn * 0.6, 0], lf: [0.15, 0.08 + ly, lz], rf: [-0.16, 0.08 + ry, rz] }, a.wind);
  return keys(t, [
    [0, MS], [6, low(0.34, 0, -0.3, 0.04, 0.54, -20)], [12, low(0.08, 0, 0.04, 0.16, 0.58, 0)], [18, low(-0.16, 0, 0.36, 0, 0.5, 20)], // bước một
    [24, low(0.04, 0.16, 0.1, 0, 0.58, 0)], [30, low(0.36, 0, -0.16, 0.03, 0.5, -20)], // bước hai
    [m.startup, a.hit, snap], [end + 1, a.hit], [end + 7, a.follow], [total(m) - 2, MS],
  ]);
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

// ---- Thầy Ông Nội cởi áo gồng cơ bắp ----
const MIGHT = P({ pel: [0, 0.88, 0], hip: [0, 0, 0], chest: [2, 0, 0], head: [4, 0, 0], lh: [0.46, 0.98, 0.14], rh: [-0.46, 0.98, 0.14], le: [1, 0.1, -0.6], re: [-1, 0.1, -0.6], lf: [0.17, 0.08, 0.06], rf: [-0.17, 0.08, -0.06] }, STAND);
/** gồng hai bắp tay lên khoe */
const BICEPS = P({ chest: [-12, 0, 0], head: [2, 0, 0], lh: [0.39, 1.7, 0.03], rh: [-0.39, 1.7, 0.03], le: [1, -0.25, 0], re: [-1, -0.25, 0] }, MIGHT);
/** gồng gập người, hai nắm đấm chụm trước bụng */
const CRAB = P({ pel: [0, 0.8, 0], hip: [8, 0, 0], chest: [22, 0, 0], head: [-14, 0, 0], lh: [0.13, 1.04, 0.36], rh: [-0.13, 1.04, 0.36], le: [1, 0.35, -0.2], re: [-1, 0.35, -0.2], lf: [0.2, 0.08, 0.1], rf: [-0.2, 0.08, -0.1] }, MIGHT);
/** nhảy phóc lên võng, xong đúng ở khung T; đang đứng dưới đất sẵn thì thôi */
const hopIn = (T: number, home: boolean): Parameters<typeof keys>[1] => (home ? [[T - 12, MIGHT], [T, STANCE]] : [
  [T - 26, P({ pel: [0, 0.72, 0], chest: [22, 0, 0] }, MIGHT)], [T - 17, P({ pel: [0, 1.12, 0], hip: [-20, 0, 0], chest: [0, 0, 0], lf: [0.13, 0.86, 0.34], rf: [-0.13, 0.9, 0.3], lk: [0.5, 1, 0.2], rk: [-0.5, 1, 0.2], rh: [-0.4, 1.4, 0.1], lh: [0.4, 1.4, 0.1] }, MIGHT)], [T - 9, P({ pel: [0, 0.68, -0.18] }, CO)], [T, CO]]);
function hulking(t: number, home: boolean): Pose {
  const m = MOVES.hulk, C = HULK, end = m.startup + m.active, j = Math.sin(t * 2.3) * 0.006, s = Math.sin((t - m.startup) * 0.17), c = Math.cos((t - m.startup) * 0.17), shaky = (p: Pose): Pose => ({ ...p, lh: [p.lh[0], p.lh[1] + j, p.lh[2]], rh: [p.rh[0], p.rh[1] - j, p.rh[2]] });
  const grab = P({ chest: [14, 0, 0], head: [6, 0, 0], lh: [0.07, 1.3, 0.24], rh: [-0.07, 1.3, 0.24], le: [1, -0.2, 0.2], re: [-1, -0.2, 0.2] }, MIGHT), tear = P({ chest: [-18, 0, 0], head: [-8, 0, 0], lh: [0.6, 1.36, 0.12], rh: [-0.6, 1.36, 0.12], le: [0.3, -0.4, -1], re: [-0.3, -0.4, -1] }, MIGHT), fling = P({ chest: [-14, -30, 0], head: [4, 24, 0], rh: [-0.42, 1.8, -0.24], re: [-1, 0, 0], lh: [0.4, 1.1, 0.14] }, MIGHT);
  // bước nặng nề, vai đung đưa, hai tay dang ra chờ chộp
  const walk = P({ pel: [s * 0.03, 0.86 + Math.abs(c) * 0.02, 0.03], hip: [0, -s * 8, s * 3], chest: [10, s * 12, -s * 4], head: [-4, -s * 8, 0], lh: [0.5, 1.12 + j, 0.24 - s * 0.1], rh: [-0.42, 1.3 - j, 0.36 + s * 0.08], le: [1, 0.1, -0.3], re: [-1, 0, -0.3], lf: [0.17, 0.08 + Math.max(0, c) * 0.1, s * 0.27], rf: [-0.17, 0.08 + Math.max(0, -c) * 0.1, -s * 0.27] }, MIGHT);
  const start: Parameters<typeof keys>[1] = home ? [[0, STANCE], [C.clear, MIGHT]] : [[0, CO], [7, SITUP], [14, P({ pel: [0, 0.8, 0], chest: [24, 0, 0], lf: [0.16, 0.12, 0.2], rf: [-0.16, 0.08, 0] }, MIGHT)], [C.clear, MIGHT]];
  return keys(t, [...start, [C.rip - 5, grab], [C.rip - 1, grab], [C.rip + 2, tear, snap], [C.fling, fling], [C.flex, shaky(BICEPS), snap], [C.flex + 8, shaky(BICEPS)], [C.flex + 13, shaky(CRAB), snap], [m.startup - 2, shaky(CRAB)], [m.startup + 5, walk], [end, walk], [end + 6, P({ chest: [6, 0, 0], head: [14, 0, 0] }, MIGHT)], ...hopIn(total(m) - C.sit, home)]);
}
/** chỗ hai tay nắm khung võng (cao, trước mặt) và góc lật của võng lúc ông vác võng đập; null: võng đang ở dưới sàn */
export function heaving(t: number): { y: number; z: number; a: number } | null {
  const C = HULK; if (t < C.grab || t >= C.set) return null;
  const K: [number, number, number, number][] = [[C.grab, 0.15, -0.61, 0], [C.scoop, 0.82, -0.5, 26], [C.shoulder, 1.78, -0.16, 68], [C.swing - 6, 1.78, -0.16, 68], [C.swing, 1.92, -0.26, 56], [C.slam, 1.02, 0.5, 160], [C.lift2, 1.02, 0.5, 160], [C.set - 7, 1.9, -0.12, 74], [C.set, 0.15, -0.61, 0]];
  const i = K.findIndex((k, n) => n > 0 && t <= k[0]), p = K[i - 1], q = K[i], u = (t - p[0]) / (q[0] - p[0]), e = q[0] === C.slam ? u * u : u * u * (3 - 2 * u), v = (n: number) => p[n] + (q[n] - p[n]) * e;
  return { y: v(1) + (t > C.shoulder && t < C.swing ? Math.abs(Math.sin((t - C.shoulder) * 0.22)) * 0.03 : 0), z: v(2), a: (v(3) * Math.PI) / 180 };
}
/** quẳng xong gồng một cái, với tay ra sau nắm võng, vác lên vai, bước tới bổ xuống, lật võng về chỗ cũ rồi nằm lại */
function smashing(t: number, out: Pose): Pose {
  const C = HULK, g = heaving(t), s = Math.sin((t - C.shoulder) * 0.22), c = Math.cos((t - C.shoulder) * 0.22);
  const back = P({ pel: [0, 0.74, 0.06], hip: [10, 0, 0], chest: [20, 0, 0], head: [-6, 0, 0], lh: [0.28, 0.72, -0.42], rh: [-0.28, 0.72, -0.42], le: [1, 0.4, 0], re: [-1, 0.4, 0], lf: [0.2, 0.08, 0.16], rf: [-0.2, 0.08, -0.14] }, MIGHT);
  const load = P({ pel: [0, 0.86, 0.02], chest: [12, 0, 0], head: [-10, 0, 0], le: [1, -0.3, 0.4], re: [-1, -0.3, 0.4] }, MIGHT), walk = P({ pel: [0, 0.85 + Math.abs(c) * 0.02, 0.03], hip: [4, 0, s * 3], lf: [0.17, 0.08 + Math.max(0, c) * 0.12, s * 0.28], rf: [-0.17, 0.08 + Math.max(0, -c) * 0.12, -s * 0.28] }, load);
  const wind = P({ pel: [0, 0.92, -0.04], hip: [-6, 0, 0], chest: [-14, 0, 0], head: [6, 0, 0], lf: [0.17, 0.08, 0.28], rf: [-0.17, 0.08, -0.16] }, load), slam = P({ pel: [0, 0.72, 0.1], hip: [14, 0, 0], chest: [34, 0, 0], head: [-14, 0, 0], le: [1, 0.2, 0], re: [-1, 0.2, 0], lf: [0.2, 0.08, 0.36], rf: [-0.2, 0.08, -0.22] }, MIGHT);
  const p = keys(t, [[C.toss, out], [C.toss + 7, out], [C.call + 7, BICEPS, snap], [C.call + 13, BICEPS], [C.grab, back], [C.scoop, P({ pel: [0, 0.7, 0.08], chest: [28, 0, 0] }, back)], [C.shoulder, load], [C.shoulder + 5, walk], [C.swing - 6, walk], [C.swing, wind], [C.slam, slam], [C.lift2, slam], [C.set - 7, load], [C.set, back], ...hopIn(C.bashed - C.sit, false)]);
  return g && t > C.grab + 3 && t < C.set - 2 ? { ...p, lh: [0.29, g.y, g.z], rh: [-0.29, g.y, g.z] } : p;
}
function throttling(t: number, home: boolean, bash: boolean): Pose {
  const C = HULK, k = t - C.first, b = k >= 0 && t < C.wind ? Math.max(0, 1 - (k % C.beat) / 7) : 0, hold = P({ pel: [0, 0.87, 0.04], hip: [0, 10, 0], chest: [4, 26, 0], head: [-14, -16, 0], rh: [-0.06, 1.44, 0.52], re: [-1, -0.5, 0], lh: [0.4, 1.06, 0.06], le: [1, 0, -0.5], lf: [0.17, 0.08, 0.02], rf: [-0.18, 0.08, 0.14] }, MIGHT);
  const up = P({ pel: [0, 0.92, 0.04], chest: [-10 - b * 4, 28, 0], head: [-14, -20, 0], rh: [-0.06, 1.86, 0.5], lh: [0.44, 1.66 + b * 0.03, -0.02], le: [1, -0.25, 0] }, hold), wind = P({ pel: [0, 0.84, -0.06], hip: [0, -14, 0], chest: [-14, -34, 0], head: [-10, 24, 0], rh: [-0.24, 1.8, 0.3], lh: [0.42, 1.2, 0.3] }, up), out = P({ pel: [0, 0.8, 0.2], hip: [6, 24, 0], chest: [28, 40, 0], head: [-10, -26, 0], rh: [0.02, 1.4, 0.72], re: [-1, -0.3, 0], lh: [0.46, 1.0, -0.2], lf: [0.17, 0.08, -0.12], rf: [-0.17, 0.08, 0.36] }, MIGHT);
  if (bash && t >= C.toss) return smashing(t, out);
  return keys(t, [[0, hold], [8, hold], [C.lift, up], [C.wind, up], [C.toss - 5, wind], [C.toss, out, snap], [C.toss + 8, out], [C.toss + 18, MIGHT], ...hopIn(C.total - C.sit, home)]);
}
/** bị nhấc cổ: chân đạp loạn, hai tay bấu cổ tay ông */
function throttled(t: number): Pose {
  const C = HULK, w = Math.sin(t * 0.5), v = Math.cos(t * 0.5), a = Math.min(1, Math.max(0, (t - 12) / 12)) * (t > C.wind - 10 ? 0.45 : 1);
  const hang = P({ pel: [0, 0.92, 0.02], hip: [-6, w * 6, 0], chest: [-4, v * 5, w * 3], head: [-26, v * 8, 0], lh: [0.08, 1.4, 0.24], rh: [-0.08, 1.4, 0.24], le: [1, -0.5, 0.2], re: [-1, -0.5, 0.2], lf: [0.12, 0.1 + Math.max(0, w) * 0.24 * a, 0.02 + w * 0.26 * a], rf: [-0.12, 0.1 + Math.max(0, -w) * 0.24 * a, 0.02 - w * 0.26 * a], lk: [0.2, 0.2, 1], rk: [-0.2, 0.2, 1] });
  return keys(t, [[0, HELD], [6, hang], [C.toss, hang]]);
}

/** tư thế mong muốn của võ sĩ ở khung hình hiện tại */
export function poseFor(f: Fighter, clock: number, foe: Fighter): Pose {
  if (f.state === 'attack' && f.move === 'cotK') return kicking(f.t);
  if (f.state === 'attack' && f.move === 'hulk') return hulking(f.t, f.home);
  if (onCot(f)) return cotPose(f, clock);
  if (onHorse(f)) return riderPose(f, clock, foe);
  if (CHARS[f.char].mount && f.state === 'getup') return keys(f.t, [[0, LIE], [10, CROUCH], [18, P({ pel: [0, 1.3, -0.3], chest: [20, 0, 0], lf: [0.2, 0.9, -0.2], rf: [-0.36, 0.95, -0.4], rk: [-1, 0.3, 0.4] })], [27, RD]]);
  if (onHands(f)) return hipPose(f, clock, foe);
  if (CHARS[f.char].hand && f.state === 'getup') return keys(f.t, [[0, LIE], [12, CROUCH], [27, plant(HB)]]);
  if (f.move === 'whirl' && (f.state === 'attack' || f.state === 'throwing')) return whirling(f);
  if (CHARS[f.char].rope && !(f.state === 'hit' && f.dizzy) && !['air', 'down', 'thrown', 'ringout'].includes(f.state)) return ropePose(f, clock);
  if (CHARS[f.char].cot && !f.afoot && f.state === 'getup') return keys(f.t, [[0, LIE], [10, CROUCH], [17, P({ pel: [0, 0.98, -0.1], chest: [10, 0, 0], lf: [0.16, 0.5, 0.2], rf: [-0.16, 0.4, 0.1] })], [27, CO]]);
  if (f.state === 'idle' && foe.state === 'cast' && CHARS[foe.char].council && foe.t < COURT.enter + COURT.trial) return accused(foe.t);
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
  if ((CHARS[f.char].typist || CHARS[f.char].council) && !['zen', 'attack', 'hit', 'air', 'getup', 'throwing', 'thrown', 'ringout', 'win', 'call', 'cast'].includes(f.state)) return f.state === 'down' && foe.state === 'throwing' ? p : wield(p, f.state, f.low, !!CHARS[f.char].council);
  return hasPole(f) && !['zen', 'pickup', 'attack', 'hit', 'air', 'getup', 'throwing', 'thrown', 'ringout', 'win', 'call', 'mount', 'ride', 'dismount'].includes(f.state) ? arm(p, f.state, f.low) : p;
}
export const saluteOf = (f: Fighter) => (CHARS[f.char].mount ? RD : CHARS[f.char].dance ? { ...STAND, rh: [-0.3, 0.98, 0.05], re: [-1, 0, -0.6], chest: [-5, 0, -3], head: [-8, 0, 5] } as Pose : CHARS[f.char].typist ? NERD : CHARS[f.char].council ? SMUG : CHARS[f.char].rope ? RSHOW : CHARS[f.char].hand ? plant(HFREEZE) : CHARS[f.char].pole ? SWAGGER : CHARS[f.char].palm ? ORB : CHARS[f.char].muay ? WAI : SALUTE);

// ---- Tướng Quân cưỡi ngựa: mông trên yên, chân xỏ bàn đạp, tay trái giữ cương, tay phải cầm đại đao ----
/** đang ngồi trên lưng ngựa; bị quật ngã, hất văng thì rơi khỏi yên */
export const onHorse = (f: Fighter) => !!CHARS[f.char].mount && !['air', 'down', 'thrown', 'ringout', 'getup'].includes(f.state);
const RD = P({
  pel: [0, 1.185, -0.47], hip: [0, 0, 0], chest: [4, -6, 0], head: [4, 6, 0], lh: [0.05, 1.4, -0.14], rh: [-0.4, 1.4, -0.3], le: [1, -0.8, -0.5], re: [-1, -0.7, -0.5],
  lf: [0.32, 0.63, -0.32], rf: [-0.32, 0.63, -0.32], lk: [0.9, 0.3, 1], rk: [-0.9, 0.3, 1], wd: [0.02, 1, 0.34], wg: [0, 0.4, 0],
});
const R = (o: Partial<Pose>, base = RD): Pose => ({ ...base, ...o });
/** rạp người trên cổ ngựa */
const RDLOW = R({ pel: [0, 1.17, -0.5], hip: [22, 0, 0], chest: [52, -8, 0], head: [-36, 6, 0], lh: [0.12, 1.3, 0.02], rh: [-0.4, 1.12, -0.2], wd: [0.05, 0.5, 1] });
/** kéo cương hết cỡ, người chồm tới bám ngựa đang dựng đứng */
const REIN = R({ hip: [18, 0, 0], chest: [30, 0, 0], head: [2, 0, 0], lh: [0.09, 1.52, -0.26], le: [1, -0.2, -0.8], rh: [-0.5, 1.72, -0.24], re: [-1, 0, -0.4], wd: [-0.3, 1, 0.1] });
const RIDER: Partial<Record<MoveId, Anim>> = {
  ma1: { wind: R({ chest: [6, -44, 0], rh: [-0.4, 1.46, -0.62], wd: [0.12, 0.06, 1] }), hit: R({ hip: [8, 10, 0], chest: [28, 26, 0], head: [-14, -14, 0], rh: [-0.24, 1.5, 0.02], wd: [0.1, -0.06, 1] }) },
  ma2: {
    wind: R({ chest: [0, -56, 0], rh: [-0.62, 1.74, -0.52], re: [-1, 0, -0.4], wd: [-0.95, 0.25, -0.2] }), hit: R({ hip: [6, 6, 0], chest: [18, 20, 0], head: [-6, -12, 0], rh: [-0.2, 1.86, -0.06], re: [-1, -0.3, 0], wd: [0.12, -0.24, 1] }),
    follow: R({ hip: [6, 12, 0], chest: [14, 44, 0], head: [-4, -24, 0], rh: [0.1, 1.92, -0.12], re: [-1, -0.4, 0.4], wd: [0.95, 0.06, 0.5] }),
  },
  ma3: {
    wind: R({ chest: [-14, -14, 0], rh: [-0.24, 2.06, -0.44], re: [-1, 0.3, 0.2], wd: [-0.05, 0.75, -0.7], wg: [1, 0.36, 0], le: [1, 0.2, 0.2] }), hit: R({ hip: [16, 0, 0], chest: [36, 8, -6], head: [-22, 0, 0], rh: [-0.3, 1.66, 0], wd: [0.12, -0.12, 1], wg: [0.0, 0.4, 0] }),
    follow: R({ hip: [18, 0, 0], chest: [44, 8, -10], head: [-26, 0, 0], rh: [-0.36, 1.42, 0], wd: [0.12, -0.5, 1] }),
  },
  maT: { wind: R({ hip: [6, 0, 0], chest: [18, -50, 0], rh: [-0.42, 1.4, -0.68], wd: [0.1, 0.02, 1] }), hit: R({ hip: [20, 8, 0], chest: [40, 24, 0], head: [-26, -14, 0], rh: [-0.24, 1.42, 0.08], wd: [0.09, -0.02, 1] }) },
  maL: { wind: R({ hip: [8, 0, -8], chest: [26, -40, -20], rh: [-0.62, 1.06, -0.62], wd: [0, -0.3, 1] }), hit: R({ hip: [16, 6, -12], chest: [44, 14, -26], head: [-20, 0, 14], rh: [-0.5, 1.02, -0.02], wd: [0.24, -0.5, 1] }) },
  maU: {
    wind: R({ hip: [10, 0, -8], chest: [34, -24, -20], rh: [-0.56, 1.06, -0.3], wd: [0.05, -0.5, 1] }), hit: R({ chest: [6, 10, 0], head: [-6, 0, 0], rh: [-0.36, 1.56, -0.04], wd: [0.14, 0.2, 1] }),
    follow: R({ chest: [-8, 14, 0], head: [-8, 0, 0], rh: [-0.34, 1.96, -0.16], re: [-1, 0, 0.2], wd: [0.1, 1, 0.5] }),
  },
  maX: {
    wind: R({ hip: [14, 0, 0], chest: [24, -60, 0], head: [-10, 40, 0], rh: [-0.66, 1.5, -0.72], re: [-1, 0, -0.5], wd: [-0.6, 0.1, -0.9] }), hit: R({ hip: [16, 8, 0], chest: [30, 24, 0], head: [-18, -14, 0], rh: [-0.26, 1.74, 0.02], wd: [0.12, -0.2, 1] }),
    follow: R({ hip: [10, 12, 0], chest: [16, 48, 0], head: [-6, -26, 0], rh: [0.1, 1.94, -0.12], re: [-1, -0.4, 0.4], wd: [0.95, 0.15, 0.4] }),
  },
};
/** múa đao tròn trên đầu rồi quét ngang */
function twirl(t: number): Pose {
  const m = MOVES.maB, u = ease(t / m.startup), a = (-120 + u * 480) * Math.PI / 180, over = Math.min(1, t / 7) * (1 - ease((t - m.startup - m.active) / 12)), end = ease((t - m.startup - m.active) / 12) * 0.9;
  const on = R({ chest: [6, Math.sin(a) * 14, 0], rh: [-0.14, 2.04 - 0.12 * u, -0.34 + 0.2 * u], re: [-1, 0, 0.2], wd: [Math.sin(a + end), 0.12 - 0.36 * u, Math.cos(a + end)] });
  return mix(RD, on, over);
}
/** dùng cán đao xốc đối thủ lên rồi quật xuống trước mặt, hoặc hất qua đầu ra sau mông ngựa */
function pitchfork(f: Fighter, foe: Fighter): Pose {
  const t = f.t, back = f.move === 'throwB', d = Math.hypot(foe.x - f.x, foe.z - f.z), z = foe.state === 'thrown' && back && t > (THROW.escape + THROW.slam) / 2 ? -d : d, y = foe.y + 1.05;
  const at = (hand: V3): Partial<Pose> => ({ rh: hand, wd: [-hand[0], y - hand[1], z - hand[2]], wg: [1, 0.34, 0], le: [1, -0.3, 0.2] });
  const low = R({ hip: [14, 0, 0], chest: [30, 0, 0], head: [-14, 0, 0], ...at([-0.3, 1.4, -0.12]) }), high = R({ chest: [-8, 0, 0], head: [-18, 0, 0], ...at([-0.24, 1.96, -0.3]) }), end = back ? R({ chest: [-10, -40, 0], head: [0, -50, 0], ...at([-0.42, 1.8, -0.7]) }) : R({ hip: [20, 0, 0], chest: [46, 0, 0], head: [-10, 0, 0], ...at([-0.28, 1.5, 0]) });
  return keys(t, [[0, low], [THROW.escape, low], [(THROW.escape + THROW.slam) / 2, high], [THROW.slam, end, snap], [THROW.slam + 6, end], [THROW.total, RD]]);
}
function riderPose(f: Fighter, clock: number, foe: Fighter): Pose {
  const t = f.t, b = Math.sin(clock * 0.07 + f.id);
  switch (f.state) {
    case 'idle': return R({ chest: [4 + b, -6, 0], rh: [-0.4, 1.4 + b * 0.012, -0.3] });
    case 'walkF': case 'walkB': return R({ pel: [0, 1.185 + Math.abs(Math.sin(t * 0.21)) * 0.012, -0.47], chest: [f.state === 'walkF' ? 9 : -2, -6, Math.sin(t * 0.21) * 2] });
    case 'dash': return R({ hip: [16, 0, 0], chest: [28, -10, 0], head: [-18, 6, 0], pel: [0, 1.25, -0.44], lh: [0.05, 1.46, 0] });
    case 'backdash': return R({ hip: [-6, 0, 0], chest: [-10, 0, 0], lh: [0.09, 1.38, -0.28] });
    case 'step': { const u = Math.sin(Math.min(1, t / 24) * Math.PI); return R({ chest: [6, -6, 9 * u * f.stepDir] }); }
    case 'zen': return meditating(f, clock, RD, R({ chest: [0, 0, 0], head: [12, 0, 0], lh: [0.2, 1.3, -0.24], rh: [-0.42, 1.36, -0.34] }), 0);
    case 'crouch': return RDLOW;
    case 'guard': case 'block': { const k = f.state === 'block' ? Math.max(0, 1 - t / 10) : 0; return f.low ? R({ hip: [10, 0, 0], chest: [30 - k * 10, 0, 0], head: [-12, 0, 0], rh: [-0.44, 1.36, -0.08 - k * 0.08], re: [-1, -0.4, 0], wd: [0.36, -0.9, 0.3], wg: [0, 0.4, 0] }) : R({ chest: [-6 - k * 14, 0, 0], rh: [-0.36, 1.68, -0.1 - k * 0.1], re: [-1, -0.4, 0], lh: [0.2, 1.8, -0.1], le: [1, -0.4, 0.1], wd: [0.86, 0.46, 0.1], wg: [1, 0.6, 0] }); }
    case 'hit': {
      if (f.jolt) { const j = shocked(t); return R({ chest: j.chest, head: j.head, rh: [-0.46, 1.56 + (t % 2) * 0.03, -0.2] }); }
      const reel = R({ hip: [-6, 0, 0], chest: f.hitHeight === 'mid' ? [26, 14, 8] : [-26, 20, 8], head: f.hitHeight === 'mid' ? [20, 0, 0] : [-22, 24, 0], rh: [-0.58, 1.5, -0.5], wd: [-0.3, 1, -0.1], lh: [0.14, 1.42, -0.26] });
      return keys(t, [[0, RD], [3, reel], [Math.max(6, f.stun * 0.55), reel], [Math.max(8, f.stun), RD]]);
    }
    case 'attack': {
      const m = MOVES[f.move!], end = m.startup + m.active;
      if (f.move === 'maB') return twirl(t);
      if (f.move === 'tram') { const run = R({ hip: [22, 0, 0], chest: [30, -20, 0], head: [-26, 14, 0], pel: [0, 1.25, -0.42], lh: [0.05, 1.5, 0.04], rh: [-0.52, 1.7, -0.36], re: [-1, 0, -0.5], wd: [-0.1, 0.5, 1] }); return t < end ? keys(t, [[0, RD], [10, R({ chest: [-10, 0, 0], lh: [0.09, 1.42, -0.32] })], [22, REIN], [m.startup - 9, REIN], [m.startup, run, snap]]) : keys(t, [[end, run], [end + 9, R({ chest: [-12, 0, 0], lh: [0.09, 1.42, -0.3] })], [end + 24, RD]]); }
      const own = f.move === 'throwF' || f.move === 'throwB' ? { wind: R({ chest: [10, -20, 0], rh: [-0.4, 1.5, -0.44], wd: [0, 0.3, 1] }), hit: R({ hip: [14, 0, 0], chest: [30, 0, 0], head: [-14, 0, 0], rh: [-0.3, 1.4, -0.12], wd: [0.24, -0.26, 1], wg: [1, 0.34, 0], le: [1, -0.3, 0.2] }) } : RIDER[f.move!];
      if (own) return attackPose(f.move!, t, [RD, RDLOW], own);
      // ngựa ra đòn: người ghì cương, nhấp theo
      const up = f.move === 'maR' || f.move === 'maJ'; return attackPose(f.move!, t, [RD, RDLOW], { wind: up ? REIN : R({ chest: [-4, 0, 0], lh: [0.09, 1.44, -0.24] }), hit: R({ hip: [up ? 6 : 4, 0, 0], chest: [up ? 6 : 14, 0, 0], lh: [0.06, 1.44, -0.12], rh: [-0.46, 1.52, -0.4] }) });
    }
    case 'throwing': {
      if (f.move !== 'tram') return pitchfork(f, foe);
      const C = TRAM, kick = (at: number): [number, Pose, ((t: number) => number)?][] => [[at - 7, R({ hip: [6, 0, 0], chest: [10, -30, 0], head: [0, -56, 0], lh: [0.09, 1.44, -0.26] })], [at, R({ hip: [-16, 0, 0], chest: [-20, -34, 0], head: [6, -60, 0], pel: [0, 1.22, -0.5], lh: [0.09, 1.42, -0.18], rh: [-0.6, 1.72, -0.5], re: [-1, 0, -0.4], wd: [-0.4, 1, -0.2] }), snap]];
      return keys(t, [[0, R({ chest: [-10, 0, 0], lh: [0.09, 1.42, -0.32] })], ...kick(C.first), ...kick(C.first + C.beat), ...kick(C.last), [C.last + 12, R({ chest: [0, -30, 0], head: [0, -50, 0] })], [C.total - 4, RD]]);
    }
    case 'win': return keys(t % 260, [[0, RD], [24, RD], [44, { ...REIN, rh: [-0.3, 2.1, -0.4], wd: [-0.1, 1, 0.1] }], [98, { ...REIN, rh: [-0.3, 2.1, -0.4], wd: [-0.1, 1, 0.1] }], [120, RD]]);
    default: return RD;
  }
}
/** ngựa đứng chếch (để mông không thò khỏi sàn) thì nửa người trên vặn ngược lại, vẫn nhìn về đối thủ */
export function twist(p: Pose, deg: number, z: number): Pose {
  if (Math.abs(deg) < 0.5) return p;
  const a = -deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dir = (v: V3): V3 => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c], at = (v: V3): V3 => { const q = dir([v[0], v[1], v[2] - z]); return [q[0], q[1], q[2] + z]; };
  return { ...p, hip: [p.hip[0], p.hip[1] - deg * 0.3, p.hip[2]], chest: [p.chest[0], p.chest[1] - deg, p.chest[2]], head: [p.head[0], p.head[1] - deg, p.head[2]], lh: at(p.lh), rh: at(p.rh), le: dir(p.le), re: dir(p.re), wd: dir(p.wd) };
}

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
    case 'zen': return meditating(f, clock, CROUCH, ZAZEN);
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
    case 'attack': if (f.move === 'faceK') return stalking(t); if (f.move === 'baS') return begging(t); if (f.move === 'ddos') return flooding(t); if (f.move === 'coffee') return serving(t); if (f.move === 'cable') return wiring(t); if (f.move === 'orb') return channeling(t);
      return attackPose(f.move!, t, stanceOf(f));
    case 'hit': if (f.dizzy) return giddy(t, f.dizzy); if (f.jolt) return keys(t, [[0, shocked(t)], [Math.max(10, f.stun - 8), shocked(t)], [Math.max(14, f.stun), STANCE]]);
      return keys(t, [[0, STANCE], [3, REEL[f.hitHeight]], [Math.max(6, f.stun * 0.55), REEL[f.hitHeight]], [Math.max(8, f.stun), STANCE]]);
    case 'air': {
      const fall = Math.max(0, Math.min(1, 0.5 - f.vy * 9));
      return mix(AIR, { ...LIE, body: [-84, 0, -0.68] }, fall * 0.8);
    }
    case 'down':
      if (foe.state === 'throwing' && foe.move === 'armbar') return barred(foe.t);
      if (foe.state === 'throwing' && foe.move === 'legbar') return kneebarred(foe.t);
      if (foe.state === 'throwing' && foe.move === 'gnp') return pounded(foe.t);
      if (foe.state === 'throwing' && foe.move === 'toa') return flogged(foe.t);
      if (foe.state === 'throwing' && foe.move === 'rnc') return submitted(foe.t);
      return keys(t, [[0, LIE], [4, { ...LIE, body: [-84, 0, -0.74], lf: [0.2, 0.2, 0.2] }], [9, LIE]]);
    case 'lag': return STANCE; // Rig giữ nguyên tư thế lúc bị đứng hình
    case 'getup': return keys(t, [[0, LIE], [13, P({ pel: [0, 0.42, -0.1], chest: [30, 20, 0], rh: [-0.4, 0.1, -0.2], lh: [0.2, 0.7, 0.35] }, CROUCH)], [18, CROUCH], [28, STANCE]]);
    case 'throwing': {
      if (f.move === 'scissor') {
        const K = SCISSOR;
        return keys(t, [[0, GRIP], [K.clamp, GRIP], [K.twist, YANK, snap], [K.slam, SPRAWL], [K.rise, SPRAWL], [K.rise + 14, SEAT], [K.punch - 8, COCK], [K.punch, DROP, snap], [K.release - 2, DROP], [K.release + 6, SEAT], [K.total - 7, CROUCH], [K.total, STANCE]]);
      }
      if (f.move === 'climb') return mauling(t);
      if (f.move === 'clinch') return kneeing(t);
      if (f.move === 'garlic') return feeding(t);
      if (f.move === 'armbar') return barring(t);
      if (f.move === 'legbar') return legbarring(t);
      if (f.move === 'gnp') return pounding(t);
      if (f.move === 'toa') return gloating(t);
      if (f.move === 'baH') return hooking(t);
      if (f.move === 'hulk') return throttling(t, f.home, f.bash);
      if (f.move === 'rnc') return choking(t);
      if (f.move === 'choke') {
        const C = CHOKE, h = ATTACKS.choke.hit, b = Math.max(0, 1 - ((t - C.hold) % C.beat) / 6) * 0.05, pull: Pose = t > C.hold + C.beat && t < C.release ? { ...STRANGLE, pel: [0, 0.8, -0.1 - b], lh: [0.2 + b, 1.36, 0.1 - b], rh: [-0.2 - b, 1.36, 0.1 - b] } : STRANGLE;
        return keys(t, [[0, h], [C.spin, { ...h, lh: [0.12, 1.36, 0.6], rh: [-0.12, 1.36, 0.6] }], [C.hold, pull], [C.release, pull], [C.release + 7, P({ pel: [0, 0.76, 0.1], chest: [10, 60, 0], hip: [0, 24, 0], rh: [0.35, 1.3, 0.4], lh: [0.4, 1.1, 0.1] }, HS), snap], [C.out + 6, P({ chest: [6, 30, 0], rh: [0.1, 1.2, 0.4], lh: [0.2, 1.05, 0.2] }, HS)], [C.total, HS]]);
      }
      if (f.move === 'cable') return wired(t);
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
      if (foe.move === 'lash') return lashed(foe.t);
      if (foe.move === 'toeH') return hoisted(foe.t);
      if (foe.move === 'armbar') return reaped(foe.t);
      if (foe.move === 'legbar') return toppled(foe.t);
      if (foe.move === 'gnp') return tackled(foe.t);
      if (foe.move === 'whirl') return wound(foe.t);
      if (foe.move === 'rnc') return submitted(foe.t);
      if (foe.move === 'zap' || foe.move === 'cable') return shocked(foe.t);
      if (foe.move === 'mob') return mobbed(foe.t);
      if (foe.move === 'toa') return flogged(foe.t);
      if (foe.move === 'baH') return hooked(foe.t);
      if (foe.move === 'hulk') return throttled(foe.t);
      if (foe.move === 'headS') return battered(foe.t, HEADSPIN);
      if (foe.move === 'horse') return battered(foe.t, HORSE);
      if (foe.move === 'tram') return battered(foe.t, TRAM);
      if (foe.move === 'choke') return keys(foe.t, [[0, REEL.high], [CHOKE.spin, YANKED], [CHOKE.hold, strangled(foe.t)], [CHOKE.release, strangled(foe.t)], [CHOKE.out, P({ lh: [0.62, 1.4, 0], rh: [-0.62, 1.4, 0], chest: [0, 0, 8], hip: [0, 0, 0] })]]);
      const back = foe.move === 'throwB', mid = (THROW.escape + THROW.slam) / 2;
      // quăng ra sau: lộn qua đầu người quật rồi rơi ngửa
      const land: Pose = back ? { ...LIE, body: [272, 0, -0.81] } : LIE;
      const fly: Pose = back ? { ...TUMBLE, body: [95, 0, 0.05] } : TUMBLE;
      return keys(foe.t, [[0, HELD], [THROW.escape, HELD], [mid, fly], [THROW.slam, land, snap]]);
    }
    case 'pickup': {
      if (CHARS[f.char].cot) { // bước tới, vịn khung rồi nhảy phóc lên võng
        const T = CART.mount;
        return keys(t, [[0, STANCE], [6, P({ pel: [0, 0.8, 0.03], chest: [20, -10, 0], lh: [0.3, 1, 0.3], lf: [0.14, 0.14, 0.2], rf: [-0.14, 0.08, -0.16] })], [13, P({ pel: [0, 0.7, 0], chest: [24, 0, 0], lh: [0.36, 0.95, 0.2], rh: [-0.36, 0.95, 0.2] })],
          [21, P({ pel: [0, 1.1, 0], hip: [-20, 0, 0], lf: [0.13, 0.86, 0.34], rf: [-0.13, 0.9, 0.3], lk: [0.5, 1, 0.2], rk: [-0.5, 1, 0.2], lh: [0.42, 1.2, 0.1], rh: [-0.42, 1.2, 0.1] })], [T - 3, P({ pel: [0, 0.68, -0.18] }, CO)], [T, CO]]);
      }
      const reach = P({ pel: [0, 0.46, 0.04], hip: [16, -10, 0], chest: [56, 12, 0], head: [-14, 0, 0], rh: [-0.06, 0.14, 0.5], re: [-1, 0.3, -0.2], lh: [0.26, 0.7, 0.24], lf: [0.17, 0.08, 0.3], rf: [-0.19, 0.12, -0.24], wd: [0.9, 0.06, 0.4], wg: [0, 0.45, 0] });
      return keys(t, [[0, CROUCH], [SPEAR.grab - 3, reach], [SPEAR.grab + 1, reach], [SPEAR.pickup, f.armed ? TS : STANCE]]);
    }
    case 'cast': if (CHARS[f.char].dance) return fanDance(t + 34);
      if (CHARS[f.char].typist) return coding(t);
      if (CHARS[f.char].council) return accusing(t, (foe.x - f.x) * Math.cos(f.face) - (foe.z - f.z) * Math.sin(f.face) >= 0 ? 1 : -1);
    { // khớp với các chặng của Squad
      const w = Math.sin(t * 0.25) * 0.05, z = ATTACKS.zap, on: Pose = { ...SUMMON, lh: [0.42 + w, 1.78, 0.12], rh: [-0.42 - w, 1.78, 0.12] }, E = SQUAD.enter;
      return t < E - 14 ? on : keys(t, [[E - 14, on], [E + 6, z.wind], [E + SQUAD.fire - 5, z.wind], [E + SQUAD.fire, z.hit, snap], [E + SQUAD.fire + 12, z.hit], [E + SQUAD.fire + SQUAD.rest, HS]]);
    }
    case 'call': {
      if (CHARS[f.char].dance) return mix(STANCE, fanDance(t), ease(t / 12));
      if (CHARS[f.char].council) return keys(t, [[0, GS], [10, P({ head: [-12, 0, 0], lh: [0.3, 1.86, 0.12], le: [1, -0.2, 0] }, GS)], [30, P({ head: [-12, 0, 0], lh: [0.42, 1.8, 0.1], le: [1, -0.2, 0] }, GS)]]);
      if (CHARS[f.char].typist) return keys(t, [[0, DS], [26, typing(0)], [34, typing(0)]]);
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
      return keys(t, [[0, STANCE], [24, saluteOf(f)], [70, saluteOf(f)], [90, CHARS[f.char].pole || CHARS[f.char].typist ? { ...WIN, wd: [0.1, 1, 0.1], wr: [60, 0, 0] } : CHARS[f.char].palm ? ORB : CHARS[f.char].council ? { ...SMUG, rh: [-0.3, 1.9, 0.1], re: [-1, 0.2, 0], wd: [-0.1, 1, 0.1] } : WIN]]);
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
