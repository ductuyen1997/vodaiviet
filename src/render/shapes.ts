import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** một vòng tiết diện: độ cao, bán kính ngang, bán kính trước-sau, lệch x, lệch z */
export type Ring = [number, number, number, number?, number?];

/** bọc mặt liền qua các vòng elip; u = 0.5 là chính giữa phía trước (+z) */
export function loft(rings: Ring[], sides = 20) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], W = sides + 1;
  const lo = Math.min(...rings.map(r => r[0])), hi = Math.max(...rings.map(r => r[0]));
  const down = rings[rings.length - 1][0] < rings[0][0];
  for (const [y, rx, rz, ox = 0, oz = 0] of rings) for (let i = 0; i <= sides; i++) {
    const u = i / sides, a = (u - 0.5) * Math.PI * 2;
    pos.push(Math.sin(a) * rx + ox, y, Math.cos(a) * rz + oz); uv.push(u, (y - lo) / (hi - lo));
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    if (down) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); g.userData.sides = sides;
  // hai mép khép lại ở phía sau phải chung pháp tuyến
  const n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let j = 0; j < rings.length; j++) {
    const a = j * W, b = a + sides;
    v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

/** chèn thêm vòng ở giữa (Catmull-Rom) cho đường cong mượt */
export function smooth(rings: Ring[], steps = 3): Ring[] {
  const out: Ring[] = [], at = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))];
  for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < steps; s++) {
    const t = s / steps, r = [0, 1, 2, 3, 4].map(k => {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)].map(q => q[k] ?? 0);
      return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    });
    out.push([r[0], Math.max(0.002, r[1]), Math.max(0.002, r[2]), r[3], r[4]]);
  }
  out.push(rings[rings.length - 1]);
  return out;
}

/** lưới bám hai khớp a và b; w(y) là phần thuộc về khớp b, by là độ cao của khớp b lúc dựng */
export function skin(g: THREE.BufferGeometry, m: THREE.Material, a: THREE.Object3D, b: THREE.Object3D, by: number, w: (y: number) => number) {
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const k = w(g.attributes.position.getY(i)); si[i * 4 + 1] = 1; sw[i * 4] = 1 - k; sw[i * 4 + 1] = k; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(g, m);
  mesh.bind(new THREE.Skeleton([a, b] as unknown as THREE.Bone[], [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(0, -by, 0)]), new THREE.Matrix4());
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function place(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)));
}
/** thanh tròn đầu nối hai điểm */
export function link(a: [number, number, number], b: [number, number, number], r: number, sides = 8) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CapsuleGeometry(r, d.length(), 3, sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(...p.add(q).multiplyScalar(0.5).toArray());
}
export function join(list: THREE.BufferGeometry[]) {
  return mergeGeometries(list.map(g => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    return n;
  }))!;
}
