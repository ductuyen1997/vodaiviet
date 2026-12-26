/** Nặn hình khối cơ thể: đẩy mặt lưới ra vào theo từng nhóm cơ, xương và nếp vải; kèm hình dạng lúc gập khớp.
 * Góc a: 0 là phía trước (+z), +π/2 là bên trái (+x), ±π là phía sau. Ở cánh tay, +z là phía cùi chỏ nên bắp tay trước nằm ở ±π. */
import * as THREE from 'three';
import { loft, smooth, type Ring } from './shapes';

export type Field = (a: number, y: number) => number;
const PI = Math.PI, G = (d: number, w: number) => Math.exp(-(d / w) * (d / w));
const at = (a: number, c: number, w: number) => { let d = a - c; if (d > PI) d -= 2 * PI; else if (d < -PI) d += 2 * PI; return G(d, w); };
/** hai bên đối xứng */
const two = (a: number, c: number, w: number) => at(a, c, w) + at(a, -c, w);
const S = THREE.MathUtils.smoothstep, band = (y: number, lo: number, hi: number, e = 0.03) => S(y, lo - e, lo + e) * (1 - S(y, hi - e, hi + e));

/** chia lưới dày thêm để đủ chỗ cho chi tiết */
export const dense = (rings: Ring[], n = 2) => smooth(rings, n);

function normals(g: THREE.BufferGeometry) {
  g.computeVertexNormals();
  // hai mép khép lại ở phía sau phải chung pháp tuyến
  const n = g.attributes.normal, W = g.userData.sides + 1, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < n.count; i += W) { v.fromBufferAttribute(n, i).add(w.fromBufferAttribute(n, i + W - 1)).normalize(); n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i + W - 1, v.x, v.y, v.z); }
}

/** đẩy từng đỉnh theo pháp tuyến; bend là phần đẩy thêm khi khớp gập hết cỡ */
export function carve(g: THREE.BufferGeometry, field: Field, bend?: Field) {
  const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv, n0 = g.attributes.normal.clone(), at0 = Array.from({ length: p.count }, (_, i) => [(uv.getX(i) - 0.5) * 2 * PI, p.getY(i)]);
  const push = (f: Field, n: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | THREE.GLBufferAttribute) => { const q = n as THREE.BufferAttribute; at0.forEach(([a, y], i) => {
    const k = f(a, y), sx = Math.sin(a), sz = Math.cos(a), inside = q.getX(i) * sx + q.getZ(i) * sz < 0; // mép gấp vào trong đi cùng chiều với mặt ngoài
    p.setXYZ(i, p.getX(i) + (inside ? sx : q.getX(i)) * k, p.getY(i) + (inside ? 0 : q.getY(i)) * k * 0.3, p.getZ(i) + (inside ? sz : q.getZ(i)) * k);
  }); };
  push(field, n0 as THREE.BufferAttribute); normals(g);
  if (!bend) return g;
  const p1 = (p.array as Float32Array).slice(), n1 = (g.attributes.normal.array as Float32Array).slice();
  push(bend, g.attributes.normal.clone() as THREE.BufferAttribute); normals(g);
  const dp = (p.array as Float32Array).map((v, i) => v - p1[i]), dn = (g.attributes.normal.array as Float32Array).map((v, i) => v - n1[i]);
  (p.array as Float32Array).set(p1); (g.attributes.normal.array as Float32Array).set(n1);
  g.morphAttributes.position = [new THREE.BufferAttribute(dp, 3)]; g.morphAttributes.normal = [new THREE.BufferAttribute(dn, 3)]; g.morphTargetsRelative = true;
  return g;
}

// ---------- cơ bắp ----------
/** thân trần; k là độ cuồn cuộn */
export const torsoFlesh = (k = 1): Field => (a, y) => k * (
  0.015 * two(a, 0.62, 0.44) * G(y - 0.372, 0.052) - 0.007 * two(a, 0.62, 0.5) * G(y - 0.302, 0.014) - 0.008 * at(a, 0, 0.1) * band(y, 0.31, 0.45)
  + [0.262, 0.207, 0.152].reduce((s, q) => s + 0.0068 * two(a, 0.22, 0.15) * G(y - q, 0.021), 0) - 0.005 * at(a, 0, 0.06) * band(y, 0.09, 0.29) + 0.004 * two(a, 0.2, 0.2) * G(y - 0.06, 0.04)
  + 0.006 * two(a, 1.05, 0.26) * G(y - 0.1, 0.05) + [0.3, 0.262, 0.224].reduce((s, q, i) => s + 0.0048 * two(a, 1.12 - i * 0.05, 0.13) * G(y - q, 0.013), 0)
  + 0.013 * two(a, 1.9, 0.4) * G(y - 0.31, 0.08) + 0.01 * two(a, 2.42, 0.28) * G(y - 0.4, 0.055) - 0.01 * at(a, PI, 0.11) * band(y, 0.02, 0.5) + 0.008 * two(a, 2.84, 0.16) * G(y - 0.1, 0.09)
  + 0.01 * two(a, 2.75, 0.36) * G(y - 0.49, 0.045)) + 0.0055 * two(a, 0.72, 0.55) * G(y - 0.492, 0.011) - 0.0055 * two(a, 0.55, 0.4) * G(y - 0.518, 0.014) + 0.013 * two(a, 2.6, 0.42) * G(y + 0.1, 0.06);
/** thân nữ tập xiếc: vóc dáng nữ vừa phải dưới áo thể thao, săn, xương quai xanh, xương bả vai, rãnh lưng */
export const torsoLean: Field = (a, y) => 0.024 * two(a, 0.56, 0.46) * G(y - 0.325, y > 0.325 ? 0.075 : 0.045) + 0.004 * two(a, 0.72, 0.55) * G(y - 0.492, 0.011) - 0.004 * two(a, 0.55, 0.4) * G(y - 0.516, 0.014) - 0.003 * at(a, 0, 0.09) * band(y, 0.1, 0.27)
  + 0.003 * two(a, 0.85, 0.25) * G(y - 0.17, 0.06) + 0.006 * two(a, 2.42, 0.28) * G(y - 0.4, 0.05) - 0.007 * at(a, PI, 0.12) * band(y, 0.03, 0.48) + 0.004 * two(a, 1.35, 0.3) * G(y - 0.02, 0.03);

export const armFlesh = (k = 1): Field => (a, y) => k * (
  0.008 * G(y + 0.015, 0.04) * (0.55 + 0.45 * Math.abs(Math.sin(a))) - 0.005 * two(a, 1.5, 0.7) * G(y + 0.088, 0.016)
  + 0.006 * at(a, PI, 0.75) * G(y + 0.155, 0.05) + 0.0065 * two(a, 0.5, 0.36) * G(y + 0.115, 0.045) - 0.004 * at(a, 0, 0.18) * G(y + 0.175, 0.04)
  + 0.0075 * two(a, 1.75, 0.5) * G(y + 0.335, 0.042) - 0.003 * at(a, PI, 0.3) * G(y + 0.41, 0.05)) + 0.0045 * at(a, 0, 0.35) * G(y + 0.28, 0.016) + 0.003 * two(a, 1.5, 0.4) * G(y + 0.515, 0.014);
export const armBend = (k = 1): Field => (a, y) => k * (0.017 * at(a, PI, 0.75) * G(y + 0.14, 0.046) + 0.004 * two(a, 0.6, 0.4) * G(y + 0.1, 0.05) + 0.006 * two(a, 1.9, 0.5) * G(y + 0.335, 0.035)) + 0.01 * at(a, 0, 0.45) * G(y + 0.28, 0.022) + 0.003 * two(a, PI / 2, 0.5) * G(y + 0.28, 0.03);

export const legFlesh = (k = 1): Field => (a, y) => k * (
  0.007 * two(a, 0.62, 0.36) * G(y + 0.24, 0.09) + 0.008 * two(a, 0.72, 0.3) * G(y + 0.365, 0.03) - 0.003 * at(a, 0, 0.12) * band(y, -0.38, -0.14) + 0.007 * two(a, 2.55, 0.42) * G(y + 0.2, 0.09)
  + 0.012 * two(a, 2.62, 0.4) * G(y + 0.565, 0.045) - 0.004 * at(a, PI, 0.13) * G(y + 0.59, 0.05) - 0.004 * two(a, 0.55, 0.3) * G(y + 0.7, 0.07)) + 0.006 * at(a, 0, 0.36) * G(y + 0.44, 0.02) - 0.003 * at(a, 0, 0.5) * G(y + 0.475, 0.01)
  - 0.004 * at(a, PI, 0.3) * G(y + 0.44, 0.03) + 0.0025 * at(a, 0, 0.16) * band(y, -0.78, -0.52) + 0.005 * two(a, PI / 2, 0.32) * G(y + 0.843, 0.012);
export const legBend = (k = 1): Field => (a, y) => 0.012 * at(a, 0, 0.55) * G(y + 0.44, 0.03) + k * (0.006 * two(a, 0.6, 0.4) * G(y + 0.3, 0.07) + 0.007 * two(a, 2.6, 0.4) * G(y + 0.57, 0.045));

/** cổ: cơ ức đòn chũm chạy chéo từ tai xuống giữa xương đòn, yết hầu; y tính theo ngực */
export const neckFlesh = (apple: boolean): Field => (a, y) => 0.0048 * two(a, 0.28 + (y - 0.33) * 5.2, 0.22) * band(y, 0.33, 0.52) - 0.003 * at(a, 0, 0.16) * G(y - 0.335, 0.014) + (apple ? 0.005 * at(a, 0, 0.2) * G(y - 0.432, 0.011) : 0);

// ---------- vai và hông liền mạch ----------
/** hướng cánh tay lúc dựng (trong hệ ngực), chọn giữa tầm vận động để ít bị méo nhất */
export const ARM_REST = (side: number) => new THREE.Vector3(side * 0.66, -0.62, 0.42).normalize();
/** phần nối từ thân ra cánh tay: cơ đen-ta, bờ vai, nách. r là bán kính cánh tay ở gần vai; hai xương: ngực và xương vai phụ */
export function shoulder(side: number, at3: THREE.Vector3, r: number, chest: THREE.Object3D, cap: THREE.Object3D, m: THREE.Material, folds = 0) {
  const rest = ARM_REST(side), g = loft(smooth([[0.125, 0.02, 0.02], [0.115, r * 0.78, r * 0.8], [0.07, r * 0.98, r * 0.98], [0.02, r * 1.05, r * 1.05], [-0.03, r * 1.04, r * 1.05], [-0.075, r * 0.98, r * 1.0], [-0.105, r * 0.92, r * 0.93], [-0.12, r * 0.8, r * 0.8]], 3), 28);
  if (folds) carve(g, (a, y) => folds * 0.0035 * crease(y * 70 + 2 * Math.sin(a * 2 + side)) * G(y - 0.03, 0.05));
  // đầu trong của ống đi ngang vào thân, nằm chìm dưới bờ vai
  const p = g.attributes.position, y0 = Array.from({ length: p.count }, (_, i) => p.getY(i)), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), rest), v = new THREE.Vector3(), into = new THREE.Vector3(-side * 0.95, 0.16, -0.05).add(rest);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyQuaternion(turn).add(at3); v.addScaledVector(into, Math.max(0, y0[i])); p.setXYZ(i, v.x, v.y, v.z); }
  normals(g);
  return rigged(g, m, [chest, cap], [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(-at3.x, -at3.y, -at3.z)], i => { const k = 1 - S(y0[i], -0.045, 0.085); return [1 - k, k, 0, 0]; });
}
/** thân dưới bám theo hai đùi để vạt áo, cạp quần không bị đùi đâm thủng */
export function hips(g: THREE.BufferGeometry, m: THREE.Material, pelvis: THREE.Object3D, chest: THREE.Object3D, caps: [THREE.Object3D, THREE.Object3D], hip: THREE.Vector3, by: number, up: (y: number) => number, most = 0.8) {
  const p = g.attributes.position, T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(-x, -y, -z);
  return rigged(g, m, [pelvis, chest, ...caps], [new THREE.Matrix4(), T(0, by, 0), T(-hip.x, hip.y, 0), T(hip.x, hip.y, 0)], i => {
    const y = p.getY(i), c = up(y), t = most * (1 - S(y, -0.15, 0.06)), l = S(p.getX(i), -0.07, 0.07); return [Math.max(0, 1 - c - t), c, t * (1 - l), t * l];
  });
}
function rigged(g: THREE.BufferGeometry, m: THREE.Material, bones: THREE.Object3D[], inverse: THREE.Matrix4[], w: (i: number) => number[]) {
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const k = w(i), s = k[0] + k[1] + k[2] + k[3]; for (let j = 0; j < bones.length; j++) { si[i * 4 + j] = j; sw[i * 4 + j] = k[j] / s; } }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(g, m); mesh.bind(new THREE.Skeleton(bones as unknown as THREE.Bone[], inverse), new THREE.Matrix4());
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

// ---------- nếp vải ----------
/** gờ nếp: đỉnh hẹp, lòng rộng như vải thật */
const crease = (x: number) => { const s = 0.5 + 0.5 * Math.sin(x); return s * s * 1.4 - 0.45; };
/** áo: k là phần cơ lộ qua vải, loose là độ rộng */
export const shirtFolds = (k: number, loose: number, seed = 0): Field => { const under = torsoFlesh(k); return (a, y) => under(a, y) + loose * (
  0.0042 * crease(Math.abs(a) * 8 + y * 46 + seed) * two(a, 1.12, 0.42) * G(y - 0.34, 0.075) // từ nách kéo chéo vào ngực
  + 0.0036 * crease(Math.abs(a) * 7 - y * 52 + seed) * two(a, 2.2, 0.5) * G(y - 0.3, 0.09)
  + 0.0046 * crease(y * 88 + 1.7 * Math.sin(a * 2 + seed)) * G(y - 0.17, 0.05) * (0.45 + 0.55 * Math.abs(Math.sin(a)))  // vải dồn trên eo
  + 0.0055 * Math.sin(a * 8 + seed + 1.2 * Math.sin(a * 3)) * (1 - S(y, -0.12, 0.04))); };
export const sleeveFolds = (loose: number, seed = 0): Field => (a, y) => { const inner = 0.3 + 0.7 * at(a, PI, 1.2); return 0.006 * G(y + 0.01, 0.04) + loose * (
  0.0052 * crease(y * 105 + 1.5 * Math.sin(a + seed)) * inner * G(y + 0.27, 0.06) + 0.004 * crease(a * 2 + y * 34 + seed) * band(y, -0.22, -0.05) + 0.0045 * Math.sin(a * 5 + seed) * (1 - S(y, -0.42, -0.32))); };
export const sleeveBend = (loose: number, seed = 0): Field => (a, y) => 0.009 * at(a, 0, 0.6) * G(y + 0.28, 0.035) + loose * 0.009 * crease(y * 125 + 1.8 * Math.sin(a + seed)) * at(a, PI, 1.25) * G(y + 0.28, 0.055) + 0.005 * at(a, PI, 0.8) * G(y + 0.14, 0.05);
/** quần: hem là độ xòe gợn ở gấu */
export const pantsFolds = (loose: number, k: number, hem: number, seed = 0): Field => { const under = legFlesh(k); return (a, y) => under(a, y) + loose * (
  0.0056 * crease(Math.abs(a) * 5 + y * 40 + seed) * at(a, 0, 1.1) * G(y + 0.09, 0.07) // xòe ra từ háng
  + 0.0052 * crease(y * 92 + 1.6 * Math.sin(a + seed)) * (0.35 + 0.65 * at(a, PI, 1.1)) * G(y + 0.45, 0.07) + 0.0035 * crease(a * 2 - y * 24 + seed) * band(y, -0.4, -0.18))
  + hem * (0.008 * Math.sin(a * 6 + seed + Math.sin(a * 2)) * (1 - S(y, -0.76, -0.5))) + (hem ? 0 : loose * 0.0048 * crease(y * 118 + 1.4 * Math.sin(a * 2 + seed)) * G(y + 0.745, 0.05)); };
export const pantsBend = (loose: number, seed = 0): Field => (a, y) => 0.012 * at(a, 0, 0.62) * G(y + 0.44, 0.045) + loose * 0.011 * crease(y * 105 + 1.8 * Math.sin(a + seed)) * at(a, PI, 1.2) * G(y + 0.44, 0.065);
export const shortsFolds = (hem: number, k = 1): Field => (a, y) => k * (0.007 * Math.sin(a * 7 + Math.sin(a * 2)) * (1 - S(y, hem, hem + 0.16)) + 0.004 * crease(Math.abs(a) * 5 + y * 42) * at(a, 0, 1.1) * G(y + 0.05, 0.05));
