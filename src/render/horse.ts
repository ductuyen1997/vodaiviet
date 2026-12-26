/** Con ngựa chiến của Tướng Quân: thân liền một khối uốn được ở cổ, bốn chân tự tìm chỗ đặt vó, bước theo quãng đường thật; tư thế theo đòn đang ra. */
import * as THREE from 'three';
import { MOVES, total, type MoveId } from '../sim/moves';
import { RING, TRAM, type Fighter } from '../sim/sim';
import { join, link, loft, smooth, type Ring } from './shapes';
import { paint, strands, tex } from './textures';

type V3 = [number, number, number];
const D = Math.PI / 180, S = THREE.MathUtils.smoothstep;
/** chỗ ngồi trên yên, trong hệ của người cưỡi: +z là phía trước */
export const SEAT = -0.47;
/** ngựa đứng lùi lại bấy nhiêu so với chỗ dựng hình */
export const OFF = -0.12;

// ---------- tư thế ----------
/** pitch: chồm lên (+), nhổng mông (−); neck: gập cổ xuống (+); head: thu cằm (+); vó tính lệch từ chỗ đứng; fold: vó trước / vó sau đi theo thân (co lên) 0..1; pull: ghì cương, há miệng */
export interface Gait { body: V3; yaw: V3; neck: V3; fold: V3; fl: V3; fr: V3; hl: V3; hr: V3 }
const O: Gait = { body: [0, 0, 0], yaw: [0, 0, 0], neck: [0, 0, 0], fold: [0, 0, 0], fl: [0, 0, 0], fr: [0, 0, 0], hl: [0, 0, 0], hr: [0, 0, 0] };
const G = (p: Partial<Gait>, base = O): Gait => ({ ...base, ...p });
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, snap = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t; };
function mix(a: Gait, b: Gait, t: number): Gait {
  if (t <= 0) return a; if (t >= 1) return b;
  const o = {} as Gait; for (const k in b) o[k as keyof Gait] = [0, 1, 2].map(i => a[k as keyof Gait][i] + (b[k as keyof Gait][i] - a[k as keyof Gait][i]) * t) as V3; return o;
}
function keys(t: number, ks: [number, Gait, ((t: number) => number)?][]): Gait {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return mix(ks[i - 1][1], ks[i][1], (ks[i][2] ?? ease)((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}
// body: [chồm, nhấc, tới]; neck: [cổ, đầu, ngoảnh]; fold: [vó trước, vó sau, ghì cương]
/** hai chân trước co lên trước ngực */
const TUCK: Partial<Gait> = { fold: [1, 0, 1], fl: [0, 0.36, 0.2], fr: [0, 0.3, 0.26] };
const REAR = G({ ...TUCK, body: [46, 0, 0.42], neck: [-6, 26, 0], hl: [0.03, 0, 0.3], hr: [-0.03, 0, 0.36] });
const rearing = (k: number, paw = 0): Gait => G({ ...TUCK, body: [46 * k, 0, 0.42 * k], neck: [-6 * k, 26 * k, 0], fl: [0, 0.36 + Math.sin(paw) * 0.13, 0.22 + Math.cos(paw) * 0.12], fr: [0, 0.34 - Math.sin(paw) * 0.13, 0.22 - Math.cos(paw) * 0.12], hl: [0.03, 0, 0.3 * k], hr: [-0.03, 0, 0.36 * k] });
/** quay mông lại; co hai chân sau, rồi duỗi thẳng ra đá */
const COIL = (yaw: number) => G({ body: [-7, -0.05, 0.05], yaw: [yaw, 0, 0], neck: [10, 6, 0], fold: [0, 0.4, 0.3], hl: [0, 0.16, 0.24], hr: [0, 0.16, 0.24], fl: [0, 0, -0.06], fr: [0, 0, 0.04] });
const KICK = (yaw: number, far = 0) => G({ body: [-25 - far * 5, 0.02, -0.24 - far * 0.06], yaw: [yaw, 0, 0], neck: [34, -6, 0], fold: [0, 0, 0.4], hl: [-0.02, 1.02 + far * 0.08, -0.72], hr: [0.02, 0.98 + far * 0.08, -0.72], fl: [0, 0, -0.16], fr: [0, 0, -0.1] });
const POSES: Partial<Record<MoveId, [Gait, Gait, Gait?]>> = {
  maK: [G({ body: [7, 0, -0.03], neck: [-4, 10, 0], fr: [0, 0.42, 0.04] }), G({ body: [12, 0, 0.06], neck: [-6, 14, 0], fr: [0, 0.82, 0.62] })],
  maJ: [G({ ...TUCK, body: [36, 0, 0.3], neck: [-4, 22, 0], hl: [0, 0, 0.2], hr: [0, 0, 0.26] }), G({ body: [21, 0, 0.3], neck: [2, 14, 0], fold: [0, 0, 0.5], fl: [0, 1.0, 0.72], fr: [0, 0.86, 0.64], hl: [0, 0, 0.16], hr: [0, 0, 0.22] })],
  maS: [G({ body: [3, -0.03, 0], neck: [12, 0, 0], fl: [0.16, 0.2, 0.1] }), G({ body: [-2, -0.05, 0.05], neck: [20, 0, 0], fl: [-0.12, 0.1, 0.72] }), G({ body: [0, -0.03, 0.02], neck: [14, 0, 0], fl: [-0.3, 0.12, 0.5] })],
  maF: [G({ body: [4, -0.04, -0.16], neck: [16, 22, 0], hl: [0, 0, 0.12], hr: [0, 0, 0.12] }), G({ body: [-3, -0.03, 0.26], neck: [30, 30, 0] })],
  maG: [G({ body: [12, 0, 0.02], neck: [6, 10, 0], fl: [0, 0.6, 0.34], fr: [0, 0.3, 0.1] }), G({ body: [-3, -0.03, 0.12], neck: [26, 0, 0], fl: [0, 0.13, 0.72], fr: [0, 0, 0.1] })],
  maR: [REAR, G({ body: [-4, -0.05, 0.3], neck: [24, 8, 0], fold: [0, 0, 0.2], fl: [0, 0.03, 0.6], fr: [0, 0.03, 0.52] })],
  maT: [G({ body: [2, -0.02, -0.08], neck: [6, 14, 0] }), G({ body: [-2, -0.02, 0.14], neck: [12, -4, 0] })],
  maX: [G({ body: [14, 0, -0.04], neck: [-4, 20, 0], fold: [0.6, 0, 0.6], fl: [0, 0.2, 0.1], fr: [0, 0.12, 0.06] }), G({ body: [-3, 0, 0.14], neck: [16, -10, 0] })],
  maL: [G({ neck: [6, 0, -16] }), G({ body: [0, -0.04, 0.05], neck: [16, 0, -20] })],
};
/** ngựa làm gì ở khung này; bước chân đi đứng cộng thêm ở Horse */
function gaitFor(f: Fighter, clock: number): Gait {
  const t = f.t;
  switch (f.state) {
    case 'crouch': return G({ body: [0, -0.07, 0], neck: [30, 10, 0] });
    case 'guard': return f.low ? G({ body: [0, -0.07, 0], neck: [24, 18, 0] }) : G({ body: [2, 0, -0.03], neck: [-3, 16, 0], fold: [0, 0, 0.3] });
    case 'block': { const k = Math.max(0, 1 - t / 12); return G({ body: [3 + k * 5, -0.02 * k, -0.03 - k * 0.07], neck: [-3 - k * 6, 18 + k * 6, k * 10], fold: [0, 0, 0.5], ...(f.low ? { neck: [22, 18, 0] as V3 } : {}) }); }
    case 'hit': { const b = G({ body: [9, -0.02, -0.1], neck: [-10, 4, f.t % 2 ? 14 : 18], fold: [0, 0, 0.8], fr: [0, 0.16, 0.04] }); return keys(t, [[0, O], [4, b], [Math.max(7, f.stun * 0.6), b], [Math.max(9, f.stun), O]]); }
    case 'zen': return G({ neck: [34, 14, 0], body: [0, -0.02, 0], hl: [0, 0.03, 0.05] });
    case 'backdash': return G({ body: [5, 0, -0.04], neck: [-4, 18, 0], fold: [0, 0, 0.6] });
    case 'win': { const w = t % 260; return w < 24 ? O : w < 130 ? keys(w, [[24, O], [44, rearing(1, t * 0.2)], [98, rearing(1, t * 0.2)], [118, O, snap]]) : O; }
    case 'throwing':
      if (f.move === 'tram') {
        const C = TRAM, n = C.first + C.beat, back = (at: number, far = 0): [number, Gait, ((t: number) => number)?][] => [[at - 7, COIL(180)], [at, KICK(180, far), snap], [at + 3, KICK(180, far)]];
        return keys(t, [[0, G({ body: [6, -0.05, -0.05], neck: [-4, 24, 0], fold: [0, 0, 1] })], [C.turn - 1, COIL(180)], ...back(C.first), ...back(n), ...back(C.last, 1), [C.last + 8, KICK(180, 1)], [C.last + 16, G({ yaw: [180, 0, 0] })], [C.total - 2, G({ yaw: [360, 0, 0] })]]);
      }
      return G({ body: [f.move === 'throwB' ? 6 : 0, 0, -0.03], neck: [-2, 16, 22], fold: [0, 0, 0.5] });
    case 'attack': {
      const m = MOVES[f.move!], end = m.startup + m.active, T = total(m);
      if (f.move === 'tram') {
        const run = G({ neck: [20, -16, 0], body: [-2, 0, 0.05] });
        if (t < m.startup) return keys(t, [[0, O], [10, G({ body: [-2, -0.07, -0.08], neck: [-8, 30, 0], fold: [0, 0, 1] })], [23, rearing(1, t * 0.36)], [m.startup - 9, rearing(1, t * 0.36)], [m.startup, run, snap]]);
        return keys(t, [[end - 1, run], [end + 8, G({ body: [9, -0.08, -0.06], neck: [-6, 24, 0], fold: [0, 0, 1], fl: [0, 0, 0.24], fr: [0, 0, 0.3], hl: [0, 0, 0.26], hr: [0, 0, 0.2] })], [end + 22, O]]);
      }
      const p = POSES[f.move!]; if (!p) return m.crouching ? G({ body: [0, -0.05, 0], neck: [16, 6, 0] }) : G({ neck: [4, 8, f.move === 'maB' ? 0 : -10] });
      return keys(t, [[0, O], [m.startup * 0.6, p[0]], [m.startup, p[1], snap], [end + 1, p[1]], ...(p[2] ? [[end + 6, p[2]] as [number, Gait]] : []), [T - 2, O]]);
    }
  }
  const w = Math.sin(clock * 0.021 + f.id); // đứng yên: gật gù, thỉnh thoảng ngoảnh đầu
  return f.state === 'idle' ? G({ neck: [2 + Math.sin(clock * 0.05) * 2, 4 + Math.max(0, Math.sin(clock * 0.034)) ** 6 * 14, Math.max(0, w - 0.6) * 30] }) : O;
}

// ---------- hình khối ----------
/** đường viền nhìn ngang: điểm trên (z, y), điểm dưới (z, y), nửa bề rộng; đi từ mông tới mõm */
const SIDE: [number, number, number, number, number][] = [
  [-1.235, 0.93, -1.235, 0.84, 0.02], [-1.21, 1.0, -1.225, 0.74, 0.11], [-1.12, 1.075, -1.16, 0.66, 0.185], [-0.98, 1.115, -1.0, 0.615, 0.222], [-0.82, 1.118, -0.82, 0.615, 0.232], [-0.64, 1.09, -0.64, 0.6, 0.238],
  [-0.46, 1.068, -0.46, 0.578, 0.245], [-0.28, 1.075, -0.27, 0.57, 0.238], [-0.12, 1.122, -0.08, 0.585, 0.212], [0, 1.175, 0.11, 0.64, 0.182], [0.07, 1.255, 0.225, 0.755, 0.15], [0.125, 1.36, 0.285, 0.9, 0.117], [0.19, 1.47, 0.33, 1.06, 0.094],
  [0.275, 1.57, 0.385, 1.2, 0.08], [0.36, 1.635, 0.425, 1.32, 0.073], [0.435, 1.662, 0.462, 1.385, 0.071], [0.505, 1.645, 0.505, 1.36, 0.077], [0.565, 1.594, 0.56, 1.325, 0.075], [0.63, 1.516, 0.615, 1.29, 0.063], [0.695, 1.433, 0.672, 1.255, 0.052],
  [0.755, 1.365, 0.722, 1.215, 0.047], [0.8, 1.31, 0.757, 1.193, 0.046], [0.82, 1.265, 0.785, 1.198, 0.034], [0.818, 1.235, 0.8, 1.21, 0.012],
];
const STEPS = 5, SIDES = 34;
/** vòng thứ j (có thể lẻ) của đường viền */
function ringAt(j: number) {
  const at = (i: number) => SIDE[Math.max(0, Math.min(SIDE.length - 1, i))], i = Math.min(SIDE.length - 2, Math.floor(j)), t = j - i;
  return [0, 1, 2, 3, 4].map(k => { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)].map(q => q[k]); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); });
}
const bell = (x: number, w: number) => Math.exp(-(x * x) / (2 * w * w));
/** điểm trên da ngựa: a = 0 là sống lưng, π là bụng; out: phồng thêm */
function skinAt(j: number, a: number, out = 0): V3 {
  const [tz, ty, bz, by, w] = ringAt(j), c = Math.cos(a), s = Math.sin(a), cz = (tz + bz) / 2, cy = (ty + by) / 2, uz = (tz - bz) / 2, uy = (ty - by) / 2, len = Math.hypot(uz, uy) || 1;
  const flat = Math.sign(s) * Math.abs(s) ** (j > 15 ? 0.85 : 0.92), low = 1 + (j < 9 ? 0.05 : 0) * -c, rise = j > 9 && j < 15 ? 1 - 0.32 * Math.max(0, c) ** 2 : 1; // cổ thon về phía bờm
  let x = flat * w * low * rise, z = cz + uz * c, y = cy + uy * c;
  // bắp vai, bắp mông, hõm hông, gờ xương má
  const side = Math.abs(s);
  x += Math.sign(s) * side * (0.028 * bell(z + 0.02, 0.1) * bell(y - 0.86, 0.14) + 0.03 * bell(z + 0.98, 0.12) * bell(y - 0.86, 0.13) - 0.014 * bell(z + 0.72, 0.06) * bell(y - 0.92, 0.09) + 0.012 * bell(z - 0.53, 0.05) * bell(y - 1.42, 0.05) - 0.007 * bell(z - 0.66, 0.05) * bell(y - 1.4, 0.04));
  const k = out / (Math.hypot(w * c, len * s) || 1), nx = flat * len, ny = c * w * uy / len, nz = c * w * uz / len; x += nx * k; y += ny * k; z += nz * k;
  return [x, y, z];
}
/** khớp cổ: gốc cổ, giữa cổ, gáy */
const JOINTS: V3[] = [[0, 0.98, -0.02], [0, 1.27, 0.18], [0, 1.55, 0.43]];
const HOOFS: V3[] = [[0.125, 0, 0], [-0.125, 0, 0], [0.135, 0, -1.12], [-0.135, 0, -1.12]];
/** gốc chân trên thân */
const ROOTS: V3[] = [[0.128, 0.7, -0.04], [-0.128, 0.7, -0.04], [0.142, 0.75, -0.93], [-0.142, 0.75, -0.93]];
const LEN = [[0.335, 0.275], [0.4, 0.31]], PASTERN = 0.115;

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

export interface Coat { hide: string; dark: string; sock: string; mane: string; cloth: string; trim: string }

/** tấm phủ yên: gấm viền vàng, hoa văn sóng nước */
const housing = (base: string, gold: string) => paint(512, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); c.strokeStyle = gold;
  c.globalAlpha = 0.5; c.lineWidth = 3; for (let y = 40; y < h; y += 44) for (let x = (y / 44) % 2 ? 0 : 32; x < w; x += 64) for (const r of [26, 17, 8]) { c.beginPath(); c.arc(x, y + 20, r, Math.PI, 0); c.stroke(); }
  c.globalAlpha = 1; for (const [d, l] of [[10, 14], [34, 5]]) { c.lineWidth = l; c.strokeRect(d, d, w - d * 2, h - d * 2); }
});

interface Leg { upper: THREE.Group; lower: THREE.Group; end: THREE.Group; l1: number; l2: number }

/** ngựa đứng chếch thì nhích lên trước bấy nhiêu mét: lúc xoay ngang, sườn ngựa mỏng nên không chạm đối thủ */
const ahead = (deg: number) => 0.5 * Math.min(1, Math.abs(deg) / 60);

export class Horse {
  readonly root = new THREE.Group();
  /** thân ngựa so với chỗ võ sĩ đứng; người cưỡi gắn vào đây */
  readonly trunk = new THREE.Group();
  readonly mats: THREE.MeshStandardMaterial[] = [];
  private joints = JOINTS.map(() => new THREE.Group());
  private legs: Leg[] = [];
  private tail: THREE.Group[] = []; private locks: THREE.Group[] = []; private tassels: THREE.Group[] = []; private ears: THREE.Group[] = [];
  private reins: THREE.Mesh[] = []; private bits: THREE.Object3D[] = [];
  private pose: Gait = O; private from: Gait = O; private key = ''; private blend = 99; private lastT = 0;
  private phase = 0; private pace = 0; private side = 0; private was = new THREE.Vector3(); private heading = 0;
  private slid = 1; private away = false; private start = new THREE.Vector3(); private clock = 0; private jaw = new THREE.Group();
  /** hướng tới camera, để biết phía nào là phía sau */
  view = { x: 0, z: 1 };
  /** vó sau trái, phải trong thế giới: để bụi tung đúng chỗ */
  readonly hoof = [0, 1, 2, 3].map(() => new THREE.Vector3());

  constructor(coat: Coat) {
    const mat = (o: THREE.MeshPhysicalMaterialParameters) => { const m = new THREE.MeshPhysicalMaterial(o); this.mats.push(m); return m; };
    const hide = mat({ color: 0xffffff, vertexColors: true, roughness: 0.46, sheen: 0.5, sheenRoughness: 0.4, sheenColor: new THREE.Color(coat.hide).lerp(new THREE.Color('#ffd9a8'), 0.5) }), hair = mat({ color: coat.mane, roughness: 0.5, side: THREE.DoubleSide, bumpMap: tex(strands(), { data: true }), bumpScale: 3 });
    const gold = mat({ color: 0xe2ac3a, metalness: 0.9, roughness: 0.26 }), leather = mat({ color: 0x4a1a12, roughness: 0.45, clearcoat: 0.3 }), horn = mat({ color: 0x231c19, roughness: 0.4 }), red = mat({ color: coat.cloth, roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color('#ff9a70'), side: THREE.DoubleSide });
    const put = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const hue = new THREE.Color(coat.hide), dark = new THREE.Color(coat.dark), sock = new THREE.Color(coat.sock), col = new THREE.Color();
    const dye = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => void) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i)); col.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
    this.root.add(this.trunk); this.trunk.position.z = OFF;
    // khớp cổ nối nhau, mỗi khớp đặt ở vị trí tính từ khớp trước
    this.joints.forEach((j, i) => { const [x, y, z] = JOINTS[i], p = i ? JOINTS[i - 1] : [0, 0, 0]; j.position.set(x - p[0], y - p[1], z - p[2]); (i ? this.joints[i - 1] : this.trunk).add(j); });
    /** gắn vào khớp i một thứ vẽ theo tọa độ của cả con ngựa */
    const on = (i: number, geo: THREE.BufferGeometry, m: THREE.Material) => { if (i < 0) return put(this.trunk, geo, m); const [x, y, z] = JOINTS[i]; return put(this.joints[i], geo.translate(-x, -y, -z), m); };

    // thân, cổ, đầu liền một tấm da
    const N = (SIDE.length - 1) * STEPS, pos: number[] = [], idx: number[] = [], si: number[] = [], sw: number[] = [], W = SIDES + 1, hues: number[] = [];
    for (let i = 0; i <= N; i++) for (let k = 0; k <= SIDES; k++) {
      const j = i / STEPS, a = (k / SIDES) * Math.PI * 2 + Math.PI, p = skinAt(j, a); pos.push(...p);
      const w1 = S(j, 8.4, 11), w2 = S(j, 10.8, 13.4), w3 = S(j, 13.8, 15.6); si.push(0, 1, 2, 3); sw.push(1 - w1, w1 - w2, w2 - w3, w3);
      const up = -Math.cos(a - Math.PI), belly = Math.max(0, up) ** 3 * (j < 10 ? 0.14 : 0), muzzle = S(j, 18.6, 21), blaze = j > 16.2 && j < 20.6 && Math.cos(a) > 0.86 ? 1 : 0;
      col.copy(hue).lerp(dark, 0.18 * Math.max(0, Math.cos(a)) ** 4).lerp(sock, belly).lerp(dark, muzzle * 0.75).lerp(sock, blaze * 0.9 * (coat.sock === coat.hide ? 0 : 1)); hues.push(col.r, col.g, col.b);
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < SIDES; k++) { const a = i * W + k, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(hues, 3)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; for (let i = 0; i <= N; i++) { const a = i * W, b = a + SIDES; A.fromBufferAttribute(n, a).add(B.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, A.x, A.y, A.z); n.setXYZ(b, A.x, A.y, A.z); }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const body = new THREE.SkinnedMesh(g, hide); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; this.trunk.add(body);
    body.bind(new THREE.Skeleton([this.trunk, ...this.joints] as unknown as THREE.Bone[], [new THREE.Matrix4(), ...JOINTS.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z))]), new THREE.Matrix4());

    // bắp đùi, bắp vai trùm lên gốc chân
    const meat = (x: number, r: V3, y: number, z: number, tilt: number) => dye(new THREE.SphereGeometry(1, 26, 18).scale(...r).rotateX(tilt).translate(x, y, z), () => { col.copy(hue); });
    for (const k of [-1, 1]) { put(this.trunk, meat(k * 0.142, [0.088, 0.225, 0.165], 0.82, -0.975, 0.22), hide); put(this.trunk, meat(k * 0.13, [0.07, 0.2, 0.115], 0.79, -0.03, -0.3), hide); }

    // mắt, lỗ mũi, tai, hàm dưới
    const eye = mat({ color: 0x120a06, roughness: 0.05, clearcoat: 1 });
    for (const k of [-1, 1]) {
      const e = skinAt(17.05, k * 1.02, -0.004), s = skinAt(20.9, k * 1.0, -0.002); on(2, new THREE.SphereGeometry(0.0165, 16, 12).scale(0.7, 0.85, 1.15).translate(...e), eye);
      on(2, dye(link([e[0] * 1.02, e[1] + 0.017, e[2] - 0.018], [e[0] * 1.02, e[1] + 0.013, e[2] + 0.02], 0.006, 6), () => { col.copy(dark); }), hide); on(2, new THREE.SphereGeometry(0.0125, 12, 10).scale(0.55, 1.2, 0.8).translate(...s), horn);
      const ear = new THREE.Group(); ear.position.set(k * 0.04, 1.645 - JOINTS[2][1], 0.445 - JOINTS[2][2]); this.joints[2].add(ear); this.ears.push(ear);
      put(ear, dye(loft(smooth([[-0.02, 0.018, 0.016], [0.02, 0.025, 0.015], [0.06, 0.021, 0.012, 0, 0.004], [0.105, 0.003, 0.003, 0, 0.012]]), 14), (_x, y, z) => { col.copy(hue).lerp(dark, z > 0.006 ? 0.8 : S(y, 0.05, 0.1) * 0.7); }), hide);
    }
    this.jaw.position.set(0, 1.33 - JOINTS[2][1], 0.56 - JOINTS[2][2]); this.joints[2].add(this.jaw);
    put(this.jaw, dye(loft(smooth([[0, 0.012, 0.012], [0.05, 0.03, 0.022], [0.15, 0.028, 0.02], [0.2, 0.024, 0.018], [0.225, 0.006, 0.006]]), 14).rotateX(Math.PI / 2 + 0.5), (_x, _y, z) => { col.copy(hue).lerp(dark, S(z, 0.08, 0.18) * 0.8); }), hide);

    // dây cương, khớp miệng, đai ngực, đai bụng: vòng dây ôm sát da
    const band = (i: number, j: number, r: number, m: THREE.Material, a0 = 0, a1 = Math.PI * 2, slope = 0) => { const pts = Array.from({ length: 41 }, (_, q) => { const a = a0 + (a1 - a0) * q / 40; return new THREE.Vector3(...skinAt(j + slope * Math.cos(a), a, r * 0.6)); }); return on(i, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, r, 6), m); };
    band(2, 19.1, 0.007, leather); band(2, 16.4, 0.007, leather, -2.2, 2.2);
    for (const k of [-1, 1]) {
      const cheek = [16.4, 17.3, 18.2, 19.1, 20.3].map(j => new THREE.Vector3(...skinAt(j, k * 1.75, 0.004))); on(2, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cheek), 24, 0.006, 6), leather);
      const bit = new THREE.Object3D(), p = skinAt(20.3, k * 1.8, 0.008); on(2, new THREE.TorusGeometry(0.018, 0.004, 8, 20).rotateY(Math.PI / 2).translate(...p), gold); bit.position.set(p[0] - JOINTS[2][0], p[1] - JOINTS[2][1], p[2] - JOINTS[2][2]); this.joints[2].add(bit); this.bits.push(bit);
    }
    // mặt nạ trán bằng vàng, ngù đỏ giữa hai tai
    const plate: number[] = [], pi: number[] = []; for (let q = 0; q <= 12; q++) for (let r = 0; r <= 8; r++) { const u = q / 12, w = 0.62 * Math.sin(Math.PI * (0.16 + u * 0.8)); plate.push(...skinAt(16.1 + u * 3.6, (r / 8 * 2 - 1) * w, 0.006)); }
    for (let q = 0; q < 12; q++) for (let r = 0; r < 8; r++) { const a = q * 9 + r; pi.push(a, a + 9, a + 1, a + 1, a + 9, a + 10); }
    const face = new THREE.BufferGeometry(); face.setAttribute('position', new THREE.Float32BufferAttribute(plate, 3)); face.setIndex(pi); face.computeVertexNormals(); on(2, face, mat({ color: 0xe2ac3a, metalness: 0.9, roughness: 0.28, side: THREE.DoubleSide }));
    on(2, join([new THREE.SphereGeometry(0.03, 16, 12).translate(0, 1.695, 0.455), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return link([Math.sin(a) * 0.012, 1.7, 0.455 + Math.cos(a) * 0.012], [Math.sin(a) * 0.05, 1.735 - (i % 2) * 0.03, 0.455 + Math.cos(a) * 0.05], 0.007, 5); })]), red);

    // tấm phủ gấm, yên gỗ sơn son thếp vàng
    const cloth: number[] = [], uv: number[] = [], ci: number[] = [], cn = 22, cm = 26; for (let q = 0; q <= cn; q++) for (let r = 0; r <= cm; r++) { const u = q / cn, v = r / cm; cloth.push(...skinAt(4.1 + u * 3.7, (v * 2 - 1) * 1.98, 0.014 + 0.004 * Math.sin(u * 19) * Math.abs(v * 2 - 1))); uv.push(u, v); }
    for (let q = 0; q < cn; q++) for (let r = 0; r < cm; r++) { const a = q * (cm + 1) + r, b = a + cm + 1; ci.push(a, a + 1, b, a + 1, b + 1, b); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cloth, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(ci); cg.computeVertexNormals();
    put(this.trunk, cg, mat({ map: tex(housing(coat.cloth, coat.trim)), roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#ffb080'), side: THREE.DoubleSide }));
    const sz = SEAT - OFF; // giữa yên, trong hệ thân ngựa
    put(this.trunk, loft(smooth([[-0.25, 0.1, 0.02, 0, 0.012], [-0.2, 0.135, 0.028], [0, 0.125, 0.026, 0, -0.022], [0.17, 0.115, 0.03], [0.22, 0.07, 0.03, 0, 0.02]]), 26).rotateX(Math.PI / 2).translate(0, 1.092, sz), leather);
    const arch = (z: number, y: number, r: number, lean: number) => new THREE.TorusGeometry(r, 0.018, 8, 26, Math.PI).scale(1, 0.75, 1).rotateX(lean).translate(0, y, z);
    put(this.trunk, join([arch(sz + 0.2, 1.09, 0.105, 0.3), arch(sz - 0.24, 1.09, 0.13, -0.35), new THREE.SphereGeometry(0.026, 14, 10).translate(0, 1.18, sz + 0.23)]), gold);
    band(-1, 5.9, 0.011, leather); band(-1, 8.2, 0.011, red, 0.9, Math.PI * 2 - 0.9, -1.1); band(-1, 2.4, 0.009, red, -1.9, 1.9, -0.9);
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * 0.3, node = new THREE.Group(); node.position.set(...skinAt(8.2 - 1.1 * Math.cos(a), a, 0.014)); this.trunk.add(node); this.tassels.push(node); put(node, new THREE.SphereGeometry(0.013, 10, 8), gold); put(node, loft([[0, 0.006, 0.006], [-0.015, 0.012, 0.012], [-0.085, 0.016, 0.016], [-0.087, 0.003, 0.003]], 10), red); }
    for (const k of [-1, 1]) put(this.trunk, join([link([k * 0.25, 0.98, sz + 0.05], [k * 0.31, 0.625, sz + 0.17], 0.007, 6), new THREE.TorusGeometry(0.058, 0.0075, 8, 24).rotateY(0.15).translate(k * 0.313, 0.572, sz + 0.17)]), gold);

    // bờm, chùm lông trán, đuôi ba đốt
    const lock = (len: number, w: number, thick: number, sway: number) => loft(smooth([[0.015, w * 0.5, thick * 0.6], [-len * 0.2, w, thick, sway * 0.2], [-len * 0.6, w * 0.8, thick * 0.8, sway * 0.7], [-len, 0.002, 0.002, sway]]), 10);
    for (let i = 0; i < 17; i++) { const j = 9.1 + i * 0.4, b = j < 10.7 ? 0 : j < 13.6 ? 1 : 2, node = new THREE.Group(), p = skinAt(j, 0, 0), q = JOINTS[b]; node.position.set(p[0] - q[0], p[1] - q[1] + 0.004, p[2] - q[2]); node.rotation.set(0, Math.PI / 2, 0); this.joints[b].add(node); this.locks.push(node);
      const o = put(node, lock(0.2 + (i % 3) * 0.035 - Math.abs(i - 8) * 0.004, 0.042, 0.016, (i % 2 ? 1 : -1) * 0.02), hair); o.rotation.x = i % 5 === 2 ? -0.75 : 0.62; }
    for (const x of [-0.018, 0.004, 0.024]) { const o = on(2, lock(0.13, 0.017, 0.009, x * 0.8), hair); o.position.set(x, 1.665 - JOINTS[2][1], 0.485 - JOINTS[2][2]); o.rotation.x = -0.72; }
    let parent: THREE.Object3D = this.trunk;
    for (let i = 0; i < 3; i++) { const node = new THREE.Group(); node.position.set(0, i ? -0.24 : 0.99, i ? 0 : -1.215); parent.add(node); this.tail.push(node); parent = node; put(node, i === 0 ? loft(smooth([[0.03, 0.02, 0.02], [0, 0.036, 0.036], [-0.12, 0.05, 0.045], [-0.26, 0.068, 0.056]]), 16) : i === 1 ? loft(smooth([[0.02, 0.062, 0.05], [0, 0.068, 0.056], [-0.12, 0.076, 0.058], [-0.26, 0.066, 0.05]]), 16) : loft(smooth([[0.02, 0.06, 0.046], [0, 0.066, 0.05], [-0.13, 0.05, 0.038], [-0.24, 0.024, 0.018], [-0.3, 0.003, 0.003]]), 16), hair); }

    // chân
    const segment = (l: number, rings: Ring[], top: number) => dye(loft(smooth(rings, 4), 20), (_x, y) => { col.copy(hue).lerp(dark, S(-y + top, 0.22, 0.5)); if (-y + top > 0.5) col.lerp(sock, S(-y + top, 0.5, 0.56)); void l; });
    for (let i = 0; i < 4; i++) {
      const hind = i > 1, [l1, l2] = LEN[hind ? 1 : 0], leg: Leg = { upper: new THREE.Group(), lower: new THREE.Group(), end: new THREE.Group(), l1, l2 }; this.root.add(leg.upper, leg.lower, leg.end); this.legs.push(leg);
      put(leg.upper, segment(l1, hind ? [[0.1, 0.05, 0.08], [0.02, 0.082, 0.122], [-0.1, 0.074, 0.104], [-0.22, 0.05, 0.064], [-0.33, 0.036, 0.043], [-0.4, 0.037, 0.046, 0, -0.006], [-0.43, 0.026, 0.03]] : [[0.1, 0.045, 0.06], [0.02, 0.066, 0.088], [-0.08, 0.06, 0.077], [-0.2, 0.042, 0.052], [-0.29, 0.035, 0.04], [-0.335, 0.038, 0.043, 0, 0.004], [-0.37, 0.028, 0.03]], 0), hide);
      put(leg.lower, segment(l2, [[0.03, 0.028, 0.033], [-0.01, 0.034, 0.038], [-0.06, 0.027, 0.031], [-0.16, 0.022, 0.028], [-l2 + 0.03, 0.026, 0.032], [-l2, 0.03, 0.035, 0, -0.004], [-l2 - 0.025, 0.022, 0.025]], 0.34), hide);
      // cổ vó chếch về trước, móng loe
      put(leg.end, dye(loft(smooth([[0.012, 0.024, 0.027, 0, -0.034], [-0.03, 0.022, 0.024, 0, -0.02], [-0.062, 0.029, 0.032, 0, 0]]), 18), () => { col.copy(sock); }), hide);
      put(leg.end, loft([[-0.058, 0.03, 0.034, 0, 0], [-0.064, 0.036, 0.041, 0, 0.002], [-0.112, 0.045, 0.053, 0, 0.012], [-0.115, 0.042, 0.05, 0, 0.012], [-0.1151, 0.002, 0.002, 0, 0.012]], 24), horn);
    }
    const rein = new THREE.CylinderGeometry(0.0055, 0.0055, 1, 6), brown = mat({ color: 0x6a2418, roughness: 0.6 });
    for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(rein, brown); o.castShadow = true; o.frustumCulled = false; this.root.add(o); this.reins.push(o); }
  }

  /** góc xoay thân để mông ngựa không thò ra ngoài sàn khi người cưỡi quay lưng về mép đài */
  private fit(f: Fighter) {
    const out = (deg: number) => { const y = f.face + deg * D, at = SEAT + ahead(deg), sx = f.x + Math.sin(f.face) * at, sz = f.z + Math.cos(f.face) * at, lim = RING + 0.1; let o = 0; for (const [dz, w] of [[-0.85, 0], [-0.8, 0.16], [-0.8, -0.16]]) { const x = sx + Math.sin(y) * dz + Math.cos(y) * w, z = sz + Math.cos(y) * dz - Math.sin(y) * w; o = Math.max(o, Math.abs(x) - lim, Math.abs(z) - lim); } return o; };
    if (out(0) <= 0) return 0;
    const first = this.side < 0 ? -1 : 1; let best = 0, least = out(0);
    for (let a = 6; a <= 84; a += 6) for (const k of [first, -first]) { const o = out(a * k); if (o <= 0) return a * k; if (o < least - 1e-3) { least = o; best = a * k; } }
    return best;
  }

  /** người đang ngồi trên lưng. Trả về góc xoay thân thêm (độ) để người cưỡi vặn ngược lại mà vẫn nhìn về đối thủ */
  carry(f: Fighter, clock: number, advance: number, show: boolean) {
    const key = f.state + (f.move ?? '') + (f.state === 'guard' ? f.low : '');
    if (key !== this.key || f.state === 'attack' && f.t < this.lastT) { this.key = key; this.from = this.pose; this.blend = 0; } this.lastT = f.t;
    if (this.away) { this.away = false; this.slid = 1; this.was.set(f.x, 0, f.z); }
    this.blend += advance; const to = f.state === 'lag' ? this.pose : show ? gaitFor({ ...f, state: 'idle', move: null }, clock) : gaitFor(f, clock), k = Math.min(1, this.blend / (f.state === 'attack' ? 4 : 9));
    if (k < 1) { const y = this.from.yaw[0], near = y + Math.round((to.yaw[0] - y) / 360) * 360; this.from = { ...this.from, yaw: [near, 0, 0] }; }
    this.pose = k < 1 ? mix(this.from, to, ease(k)) : to;
    const want = show || f.state === 'throwing' && f.move === 'tram' ? 0 : this.fit(f); this.side += (want - this.side) * (1 - Math.pow(0.86, Math.min(3, advance)));
    this.root.position.set(f.x, f.y, f.z); this.root.rotation.set(0, f.face, 0); this.heading = f.face;
    this.stride(advance, clock); this.settle(this.pose, this.side);
    return this.side;
  }

  /** người đã rơi khỏi yên: ngựa né ra phía sau đứng chờ; near 0..1: đang quay lại đón chủ */
  wait(f: Fighter, near: number, k: number, clock: number) {
    if (!this.away) { this.away = true; this.slid = 0; this.start.copy(this.root.position); this.from = this.pose; this.blend = 0; this.key = 'away'; }
    this.blend += k; const p = this.root.position, keep = (v: number) => Math.max(-RING + 0.7, Math.min(RING - 0.7, v)); let want = this.heading;
    if (near > 0) { const u = 1 - Math.pow(1 - near, k); p.x += (f.x - p.x) * u; p.z += (f.z - p.z) * u; want = f.face; }
    else if (this.slid < 1) { this.slid = Math.min(1, this.slid + k / 40); const e = ease(this.slid); p.x = this.start.x + (keep(this.start.x - this.view.x * 2) - this.start.x) * e; p.z = this.start.z + (keep(this.start.z - this.view.z * 2) - this.start.z) * e; }
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * (1 - Math.pow(0.88, k)); this.side *= Math.pow(0.9, k);
    p.y = Math.max(0, p.y - 0.03 * k); this.root.rotation.set(0, this.heading, 0);
    this.pose = mix({ ...this.from, yaw: [0, 0, 0] }, G({ neck: [8 + Math.sin(clock * 0.05) * 4, 8, 0], fold: [0, 0, 0] }), ease(this.blend / 14));
    this.stride(k, clock); this.settle(this.pose, this.side);
  }

  /** quãng đường vừa đi → nhịp chân */
  private stride(advance: number, clock: number) {
    const p = this.root.position, dt = Math.min(4, advance); this.clock = clock;
    if (dt > 0) {
      const dx = p.x - this.was.x, dz = p.z - this.was.z, fwd = dx * Math.sin(this.heading) + dz * Math.cos(this.heading), lat = Math.abs(dx * Math.cos(this.heading) - dz * Math.sin(this.heading)), far = Math.hypot(dx, dz) > 0.8;
      const v = far ? 0 : (Math.abs(fwd) + lat * 0.8) / dt, run = S(this.pace, 0.07, 0.11); this.pace += (v - this.pace) * (1 - Math.pow(0.72, dt));
      if (!far) this.phase += (Math.abs(fwd) < lat ? lat * 0.8 : fwd) / (0.85 + run * 1.35);
    }
    this.was.copy(p);
  }

  /** đặt thân, cổ, rồi tìm chỗ cho bốn vó; quất đuôi, tung bờm */
  private settle(p: Gait, side: number) {
    const t = this.clock, go = S(this.pace, 0.004, 0.02), run = S(this.pace, 0.07, 0.11), ph = this.phase * Math.PI * 2, still = 1 - go;
    const pitch = (p.body[0] - Math.sin(ph) * 6 * run) * D, lift = p.body[1] + (Math.abs(Math.sin(ph)) * 0.02 * (1 - run) + Math.cos(ph) * 0.045 * run) * go + Math.sin(t * 0.06) * 0.004 * still, pz = pitch > 0 ? -1.12 : 0;
    // xoay quanh chỗ ngồi, rồi chồm quanh vó sau hoặc nhổng quanh vó trước
    const yaw = (p.yaw[0] + side) * D, seat = SEAT, far = ahead(side);
    Q.setFromAxisAngle(X.set(1, 0, 0), -pitch); A.set(0, 0, -pz).applyQuaternion(Q); A.z += pz + OFF + p.body[2]; A.y += lift;
    A.z -= seat; B.set(Math.sin(yaw) * A.z, A.y, Math.cos(yaw) * A.z + seat + far); this.trunk.position.copy(B); this.trunk.quaternion.setFromAxisAngle(UP, yaw).multiply(Q); this.trunk.updateMatrix();
    const bend = [0.45, 0.3], nod = Math.sin(ph) * 3 * go; this.joints[0].rotation.set((p.neck[0] + nod) * bend[0] * D, p.neck[2] * 0.3 * D, 0); this.joints[1].rotation.set((p.neck[0] + nod) * bend[1] * 1.8 * D, p.neck[2] * 0.4 * D, 0); this.joints[2].rotation.set((p.neck[1] - p.neck[0] * 0.55) * D, p.neck[2] * 0.5 * D, 0);
    this.jaw.rotation.x = p.fold[2] * 0.2; this.ears.forEach((e, i) => { const k = i ? 1 : -1; e.rotation.set(-0.1 - p.fold[2] * 0.7 - run * 0.5 + Math.max(0, Math.sin(t * 0.07 + i * 2.6)) ** 12 * 0.5, k * 0.5, -k * 0.18); });

    const start = [0.45, 0.55, 0, 0.12], amble = [0.25, 0.75, 0.0, 0.5];
    this.legs.forEach((l, i) => {
      const hind = i > 1, off = [p.fl, p.fr, p.hl, p.hr][i], home = HOOFS[i], fold = p.fold[hind ? 1 : 0];
      // nhịp: phần đầu vó bám đất trôi về sau, phần còn lại nhấc lên đưa ra trước
      const c = this.phase + amble[i] + (start[i] - amble[i]) * run, u = c - Math.floor(c), beta = 0.6 - 0.28 * run, len = (0.85 + run * 1.35) * beta, s = u < beta ? 0.5 - u / beta : -0.5 + ease((u - beta) / (1 - beta)), up = u < beta ? 0 : Math.sin((u - beta) / (1 - beta) * Math.PI);
      const g = T.set(home[0] + off[0], off[1] + up * (0.08 + 0.2 * run) * go, home[2] + off[2] + s * len * go + OFF);
      g.z -= seat; g.set(Math.cos(yaw) * g.x + Math.sin(yaw) * g.z, g.y, -Math.sin(yaw) * g.x + Math.cos(yaw) * g.z + seat + far);
      if (fold > 0) { A.set(home[0] + off[0], home[1] + off[1] + (hind ? 0 : 0.0), home[2] + off[2]).applyMatrix4(this.trunk.matrix); if (A.y < 0) A.y = 0; g.lerp(A, fold); }
      const root = A.set(...ROOTS[i]).applyMatrix4(this.trunk.matrix), fwd = Z.set(0, 0, 1).applyQuaternion(this.trunk.quaternion).clone();
      const high = S(g.y, 0.05, 0.32), ankle = B.copy(g); ankle.y += PASTERN; ankle.addScaledVector(fwd, -0.034 * (1 - high)); if (high > 0) ankle.y -= high * PASTERN * 0.45;
      this.solve(l, root.clone(), ankle.clone(), fwd, hind, high);
    });

    // đuôi: rủ xuống, phi thì tung ngang, thỉnh thoảng quất
    const flick = Math.max(0, Math.sin(t * 0.027)) ** 8, raise = run * 1.15 + S(Math.abs(pitch), 0.2, 0.7) * 0.5; this.tail.forEach((n, i) => { n.rotation.set((i ? 0.12 - raise * 0.12 : 0.3 + raise) + pitch * (i ? 0 : 0.7) + Math.sin(t * 0.09 - i) * 0.04, 0, Math.sin(t * 0.05 - i * 0.8) * 0.1 + Math.sin(t * 0.3 - i * 0.9) * 0.3 * flick); });
    this.locks.forEach((n, i) => { n.rotation.x = Math.sin(t * 0.08 + i * 0.7) * 0.05; n.rotation.z = -run * 0.5 + Math.sin(ph * 2 + i * 0.6) * 0.16 * go - pitch * 0.35; });
    this.tassels.forEach((n, i) => { n.rotation.x = pitch + Math.sin(ph * 2 + i) * 0.35 * go + Math.sin(t * 0.07 + i) * 0.04; });
    this.root.updateMatrixWorld(true); this.legs.forEach((l, i) => l.end.localToWorld(this.hoof[i].set(0, -0.11, 0)));
  }

  private bone(g: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, fwd: THREE.Vector3) {
    Y.subVectors(from, to).normalize(); X.crossVectors(Y, fwd).normalize(); C.crossVectors(X, Y); g.position.copy(from); g.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, C));
  }
  private solve(l: Leg, a: THREE.Vector3, t: THREE.Vector3, fwd: THREE.Vector3, hind: boolean, high: number) {
    const dir = t.clone().sub(a), d = Math.min(Math.max(dir.length(), Math.abs(l.l1 - l.l2) + 0.06), l.l1 + l.l2 - 0.002); dir.normalize(); const e = a.clone().addScaledVector(dir, d);
    const pole = fwd.clone().multiplyScalar(hind ? -1 : 1); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, hind ? -1 : 1, 0); pole.normalize();
    const q = (l.l1 * l.l1 - l.l2 * l.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l.l1 * l.l1 - q * q)), k = a.clone().addScaledVector(dir, q).addScaledVector(pole, h);
    this.bone(l.upper, a, k, fwd); this.bone(l.lower, k, e, fwd);
    // vó chạm đất thì móng nằm phẳng, nhấc lên thì gập theo ống chân
    l.end.position.copy(e); Y.copy(UP); X.crossVectors(Y, Z.copy(fwd).setY(0).normalize()).normalize(); C.crossVectors(X, Y); l.end.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, C)); if (high > 0) l.end.quaternion.slerp(l.lower.quaternion, high).multiply(Q.setFromAxisAngle(X.set(1, 0, 0), high * (hind ? 0.25 : 0.35)));
  }

  /** hai dây cương từ hàm thiếc qua cổ về tay người cưỡi (tọa độ thế giới); buông tay thì vắt lên mũi yên */
  hold(hand: THREE.Vector3 | null) {
    const end = hand ? this.root.worldToLocal(hand.clone()) : this.root.worldToLocal(this.trunk.localToWorld(new THREE.Vector3(0, 1.2, SEAT - OFF + 0.24)));
    this.bits.forEach((b, i) => {
      const from = this.root.worldToLocal(b.getWorldPosition(new THREE.Vector3())), mid = from.clone().lerp(end, 0.5); mid.x += (i ? 1 : -1) * 0.05; mid.y -= 0.05 * (1 - this.pose.fold[2]);
      const [p, q] = [this.reins[i * 2], this.reins[i * 2 + 1]]; for (const [o, a, c] of [[p, from, mid], [q, mid, end]] as const) { o.position.copy(a).add(c).multiplyScalar(0.5); B.copy(c).sub(a); o.scale.y = B.length(); o.quaternion.setFromUnitVectors(UP, B.normalize()); }
    });
  }
}
