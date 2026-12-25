/** Tia điện: mỗi tia là dải mảnh gấp khúc luôn quay mặt về máy quay. Tất cả nằm trong một lưới. */
import * as THREE from 'three';

const MAX = 52, SEG = 12;
const D = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3(), P = new THREE.Vector3();

export class Bolts {
  private pos = new THREE.BufferAttribute(new Float32Array(MAX * (SEG + 1) * 6), 3);
  private col = new THREE.BufferAttribute(new Float32Array(MAX * (SEG + 1) * 6), 3);
  private n = 0;
  readonly mesh: THREE.Mesh;
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let b = 0; b < MAX; b++) for (let i = 0; i < SEG; i++) { const a = (b * (SEG + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  clear() { this.n = 0; }
  /** rough: độ lệch lớn nhất so với đường thẳng (mét) */
  add(a: THREE.Vector3, b: THREE.Vector3, eye: THREE.Vector3, width: number, rough: number, glow: number) {
    if (this.n >= MAX) return;
    const o = this.n++ * (SEG + 1) * 2, r = () => (Math.random() - 0.5) * 2 * rough;
    D.subVectors(b, a); S.crossVectors(D, T.subVectors(eye, a)).normalize();
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, k = Math.min(1, 4 * u * (1 - u) + 0.1);
      P.copy(a).addScaledVector(D, u); if (i && i < SEG) P.add(T.set(r() * k, r() * k, r() * k));
      const w = width * (0.35 + 0.65 * k);
      this.pos.setXYZ(o + i * 2, P.x + S.x * w, P.y + S.y * w, P.z + S.z * w); this.pos.setXYZ(o + i * 2 + 1, P.x - S.x * w, P.y - S.y * w, P.z - S.z * w);
      for (const j of [0, 1]) this.col.setXYZ(o + i * 2 + j, 0.5 * glow, 0.85 * glow, 1.7 * glow);
    }
  }
  done() {
    this.mesh.visible = this.n > 0;
    this.mesh.geometry.setDrawRange(0, this.n * SEG * 6);
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}
