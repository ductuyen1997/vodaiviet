/** Võng xếp có bánh xe của Thầy Ông Nội: khung sắt lăn theo người, tấm võng đung đưa theo thân, dây treo nối hai thứ. Cả cây gậy tre và quạt nan. */
import * as THREE from 'three';
import { RING } from '../sim/sim';
import { join, link, loft, smooth, type Ring } from './shapes';
import { netting, tex, weave } from './textures';

type P3 = [number, number, number];
/** đường võng của tấm vải nhìn ngang: z, y, nửa bề rộng */
const SAG: P3[] = [[-1.02, 1.5, 0.04], [-0.9, 1.36, 0.15], [-0.76, 1.18, 0.27], [-0.6, 0.98, 0.33], [-0.44, 0.7, 0.36], [-0.26, 0.5, 0.37], [-0.04, 0.45, 0.36], [0.18, 0.51, 0.33], [0.36, 0.65, 0.25], [0.46, 0.78, 0.14], [0.52, 0.87, 0.04]];
const HOOKS: P3[] = [[0, 1.72, -1.2], [0, 1.2, 0.64]];
const WHEEL = 0.08;

function sheet() {
  const curve = new THREE.CatmullRomCurve3(SAG.map(([z, y, w]) => new THREE.Vector3(w, y, z))), M = 48, N = 12, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= M; i++) {
    const p = curve.getPoint(i / M);
    for (let j = 0; j <= N; j++) { const u = (j / N) * 2 - 1; pos.push(u * p.x, p.y + u * u * p.x * 0.5 + Math.sin(i * 1.7 + j * 2.1) * 0.003, p.z); uv.push(j / N, i / M); }
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** thanh ngang phía đầu võng, chỗ ông nắm để vác */
const BAR = { y: 0.15, z: 0.44 };

export class Cot {
  readonly root = new THREE.Group();
  private frame = new THREE.Group();
  private sling = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private ropes: { o: THREE.Mesh; hook: THREE.Vector3; end: THREE.Vector3 }[] = [];
  private spin = 0;
  private rock = 0;
  private yaw = 0;
  private from = new THREE.Vector3();
  private slid = 0;
  /** đang ở ngoài sàn một mình, View đặt chỗ */
  parked = false;
  /** hướng về phía máy quay; bị hất khỏi võng thì võng lăn ra phía ngược lại, nhường chỗ cho hai người */
  view = { x: 0, z: 1 };

  constructor() {
    this.root.rotation.order = 'YXZ';
    const steel = new THREE.MeshStandardMaterial({ color: 0x2f7d8c, metalness: 0.55, roughness: 0.38 }), rubber = new THREE.MeshStandardMaterial({ color: 0x17161a, roughness: 0.85 }), hub = new THREE.MeshStandardMaterial({ color: 0xe0862a, roughness: 0.5 });
    const put = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    const R = 0.019, bars: THREE.BufferGeometry[] = [], X = 0.35, y = 0.15;
    for (const s of [-1, 1]) bars.push(link([s * X, y, -1.02], [s * X, y, 0.46], R, 10), link([s * X, y, -1.0], [s * 0.02, 1.72, -1.2], R, 10), link([s * X, y, 0.44], [s * 0.02, 1.2, 0.64], R, 10), link([s * X, y, -0.62], [s * 0.2, 0.92, -1.1], R * 0.8, 8));
    for (const z of [-1.0, 0.44]) bars.push(link([-X, y, z], [X, y, z], R, 10));
    bars.push(link([-0.2, 0.92, -1.1], [0.2, 0.92, -1.1], R * 0.8, 8));
    put(this.frame, join(bars), steel);
    for (const s of [-1, 1]) for (const z of [-0.96, 0.4]) {
      const w = new THREE.Group(); w.position.set(s * (X + 0.045), WHEEL, z); this.frame.add(w); this.wheels.push(w);
      put(w, new THREE.TorusGeometry(WHEEL - 0.022, 0.022, 10, 24).rotateY(Math.PI / 2), rubber);
      put(w, join([0, 1, 2].map(i => { const a = (i * Math.PI) / 3; return link([0, Math.sin(a) * 0.055, Math.cos(a) * 0.055], [0, -Math.sin(a) * 0.055, -Math.cos(a) * 0.055], 0.009, 6); })), hub);
      put(this.frame, link([s * X, y, z], [s * (X + 0.05), WHEEL, z], 0.012, 6), steel);
    }
    // nón lá treo ở cột sau
    const hat = put(this.frame, loft([[0, 0.2, 0.2], [0.004, 0.2, 0.2], [0.15, 0.012, 0.012], [0.155, 0.002, 0.002]], 32), new THREE.MeshStandardMaterial({ map: tex(weave('#e2cd93', '#a98742')), roughness: 0.8, side: THREE.DoubleSide }));
    hat.position.set(0.05, 1.3, -1.2); hat.rotation.set(-1.35, 0, 0.15);
    put(this.sling, sheet(), new THREE.MeshStandardMaterial({ map: tex(netting()), roughness: 0.85, side: THREE.DoubleSide }));
    const cord = new THREE.MeshStandardMaterial({ color: 0xe9dfc4, roughness: 0.8 });
    HOOKS.forEach((h, i) => { for (const x of [-1, 0, 1]) this.ropes.push({ o: put(this.root, new THREE.CylinderGeometry(0.006, 0.006, 1, 6), cord), hook: new THREE.Vector3(...h), end: new THREE.Vector3(x * 0.035, i ? 0.86 : 1.49, i ? 0.51 : -1.01) }); });
    this.root.add(this.frame, this.sling);
  }

  /** đang có người nằm: bám sát người; body là khung xương thân để tấm võng nghiêng theo */
  carry(x: number, y: number, z: number, yaw: number, body: THREE.Object3D, pivot: number, spin: number) {
    const dx = x - this.root.position.x, dz = z - this.root.position.z, d = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if (Math.abs(d) < 0.6) this.spin += d / WHEEL;
    this.root.position.set(x, y, z); this.root.rotation.set(0, yaw, 0); this.yaw = yaw; this.rock = this.slid = 0;
    // xoay võng quật gậy: khung quay cùng người
    this.frame.rotation.set(0, spin, 0);
    this.sling.position.copy(body.position); this.sling.quaternion.copy(body.quaternion);
    this.sling.translateY(-pivot);
    this.tie();
  }

  private clear = 0;
  /** võng trống chắn giữa máy quay và hai người thì mờ đi */
  fade(on: boolean, dt: number) {
    const to = on ? 1 : 0; if (this.clear === to) return;
    this.clear = on ? Math.min(1, this.clear + dt * 6) : Math.max(0, this.clear - dt * 6);
    this.root.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = o.material as THREE.Material, see = this.clear > 0; if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
      m.opacity = 1 - this.clear * 0.8; m.depthWrite = !see; o.castShadow = !see;
    });
  }

  /** ông đã đứng dậy: võng trống lăn theo chỗ trận đấu tính ra */
  roll(x: number, z: number, yaw: number, time: number) {
    const p = this.root.position, d = (x - p.x) * Math.sin(yaw) + (z - p.z) * Math.cos(yaw), s = Math.sin(time * 0.45) * Math.min(1, Math.abs(d) * 9);
    this.spin += d / WHEEL; p.set(x, 0, z); this.yaw = yaw; this.rock = this.slid = 0;
    this.root.rotation.set(0, yaw, 0); this.frame.rotation.set(0, 0, 0);
    // vải võng bị quán tính kéo lại phía sau
    this.sling.position.set(0, 0, 0); this.sling.rotation.set(Math.max(-0.12, Math.min(0.12, d * 0.7)), 0, s * 0.12);
    this.tie();
  }

  /** ông nắm thanh ngang phía đầu võng mà vác: (y, z) là chỗ nắm tính từ chân ông, a là góc lật (0 nằm sau lưng, 90 dựng đứng, 180 úp ngược phía trước) */
  heave(x: number, z: number, yaw: number, grip: { y: number; z: number; a: number }) {
    const c = Math.cos(grip.a), s = Math.sin(grip.a), fy = grip.y - (BAR.y * c - BAR.z * s), fz = grip.z - (BAR.y * s + BAR.z * c);
    this.root.position.set(x + Math.sin(yaw) * fz, fy, z + Math.cos(yaw) * fz); this.root.rotation.set(grip.a, yaw, 0); this.yaw = yaw; this.rock = this.slid = 0;
    this.frame.rotation.set(0, 0, 0); this.sling.position.set(0, 0, 0); this.sling.rotation.set(0, 0, 0); this.tie();
  }

  /** người đã văng ra: võng đứng lại, lắc lư; near 0..1: đang lăn về đón chủ */
  wait(x: number, z: number, yaw: number, near: number, k: number, time: number) {
    const p = this.root.position; if (this.rock === 0) { this.rock = 1; this.from.copy(p); }
    this.rock = Math.max(0.001, this.rock * Math.pow(0.975, k));
    if (near > 0) { const u = 1 - Math.pow(1 - near, k); this.spin += Math.hypot((x - p.x) * u, (z - p.z) * u) / WHEEL; p.x += (x - p.x) * u; p.z += (z - p.z) * u; this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * u; }
    else if (this.slid < 1) {
      this.slid = Math.min(1, this.slid + k / 34); const e = 1 - (1 - this.slid) ** 3, keep = (v: number) => Math.max(-RING + 0.5, Math.min(RING - 0.5, v)), nx = keep(this.from.x - this.view.x * 1.95 * e), nz = keep(this.from.z - this.view.z * 1.95 * e);
      this.spin -= Math.hypot(nx - p.x, nz - p.z) / WHEEL; p.x = nx; p.z = nz;
    }
    p.y = Math.max(0, p.y - 0.03 * k);
    const s = Math.sin(time * 0.16) * this.rock;
    this.root.rotation.set(0, this.yaw, 0); this.frame.rotation.set(0, 0, 0);
    this.sling.position.set(s * 0.1, 0, 0); this.sling.rotation.set(s * 0.05, 0, s * 0.22);
    this.tie();
  }

  private tie() {
    for (const w of this.wheels) w.rotation.x = this.spin;
    this.sling.updateMatrix(); this.frame.updateMatrix();
    for (const r of this.ropes) {
      A.copy(r.hook).applyMatrix4(this.frame.matrix); B.copy(r.end).applyMatrix4(this.sling.matrix);
      r.o.position.addVectors(A, B).multiplyScalar(0.5); B.sub(A); r.o.scale.y = B.length(); r.o.quaternion.setFromUnitVectors(UP, B.normalize());
    }
  }
}

/** gậy tre: đốt nổi, gốc cầm quấn dây; chạy theo +y */
export const CANE_TIP = 1.02;
export function buildCane() {
  const g = new THREE.Group(), rings: Ring[] = [[-0.24, 0.004, 0.004], [-0.236, 0.019, 0.019]];
  for (let y = -0.12; y < 0.98; y += 0.17) { const r = 0.0185 - (y + 0.12) * 0.004; rings.push([y - 0.012, r, r], [y - 0.004, r + 0.005, r + 0.005], [y + 0.004, r + 0.005, r + 0.005], [y + 0.012, r - 0.001, r - 0.001]); }
  rings.push([CANE_TIP - 0.004, 0.014, 0.014], [CANE_TIP, 0.004, 0.004]);
  const put = (geo: THREE.BufferGeometry, color: number, roughness: number) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness })); o.castShadow = true; g.add(o); };
  put(loft(rings, 14), 0xc79a4a, 0.42);
  const wrap: Ring[] = []; for (let y = -0.1; y < 0.09; y += 0.02) wrap.push([y, 0.0225, 0.0225], [y + 0.016, 0.0215, 0.0215]);
  put(loft(wrap, 14), 0x7a2018, 0.8);
  return g;
}

/** quạt nan: cán ở gốc, mặt quạt hướng ±z, chạy theo +y */
export function buildFan() {
  const g = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(-0.03, 0.07); s.bezierCurveTo(-0.17, 0.09, -0.19, 0.25, -0.12, 0.33); s.quadraticCurveTo(0, 0.4, 0.12, 0.33); s.bezierCurveTo(0.19, 0.25, 0.17, 0.09, 0.03, 0.07); s.closePath();
  const face = new THREE.ShapeGeometry(s, 24), p = face.attributes.position, uv = face.attributes.uv;
  for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / 0.38 + 0.5, p.getY(i) / 0.4); p.setZ(i, p.getX(i) * p.getX(i) * 0.5); }
  face.computeVertexNormals();
  const m = new THREE.Mesh(face, new THREE.MeshStandardMaterial({ map: tex(weave('#d9b56a', '#8f5f28')), roughness: 0.8, side: THREE.DoubleSide }));
  const pts = s.getPoints(14), rim = join(pts.slice(1).map((q, i) => link([pts[i].x, pts[i].y, pts[i].x ** 2 * 0.5], [q.x, q.y, q.x ** 2 * 0.5], 0.006, 5)));
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a2a1c, roughness: 0.6 });
  g.add(m, new THREE.Mesh(rim, wood), new THREE.Mesh(loft(smooth([[-0.07, 0.009, 0.009], [0.06, 0.011, 0.011], [0.2, 0.006, 0.006], [0.34, 0.003, 0.003]]), 10), wood));
  g.traverse(o => { o.castShadow = true; });
  return g;
}
