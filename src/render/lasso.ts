/** Phần đuôi sợi dây đu của Cô Mây khi quấn đối thủ: nối liền từ tay cô tới các vòng quấn quanh thân người bị bắt; và chùm sao quay trên đầu người chóng mặt. */
import * as THREE from 'three';
import { R } from './rope';

const N = 150, SIDES = 9, COILS = 4.5, UP = new THREE.Vector3(0, 1, 0);
const t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();

export class Lasso {
  readonly mesh: THREE.Mesh;
  private pos = new THREE.BufferAttribute(new Float32Array((N + 1) * (SIDES + 1) * 3), 3); private nor = new THREE.BufferAttribute(new Float32Array((N + 1) * (SIDES + 1) * 3), 3); private uv = new THREE.BufferAttribute(new Float32Array((N + 1) * (SIDES + 1) * 2), 2);
  private pts = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  /** skin: chất liệu của chính sợi dây đu, để hai đoạn liền một màu */
  constructor(skin: THREE.Material | THREE.Material[]) {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', this.uv); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, skin); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }

  /** top: tay giữ dây trên cao; tail: tay cầm đuôi; ring(cao 0..1, góc) là điểm trên vòng quấn; wound 0..1: đã quấn tới đâu; loose: dây chùng */
  draw(top: THREE.Vector3, tail: THREE.Vector3, ring: (h: number, a: number, out: THREE.Vector3) => THREE.Vector3, wound: number, loose: number, time: number) {
    const A = 8, B = 46, turns = Math.max(0.02, COILS * wound), start = ring(1, 0, q.clone());
    for (let i = 0; i <= N; i++) {
      const o = this.pts[i];
      if (i <= A) o.lerpVectors(top, tail, i / A);
      else if (i <= B) { const k = (i - A) / (B - A); o.lerpVectors(tail, start, k); o.y -= loose * 0.3 * 4 * k * (1 - k); o.y += loose * Math.sin(k * 10 - time * 20) * 0.05 * Math.sin(k * Math.PI); }
      else { const k = (i - B) / (N - B); ring(1 - k * wound, k * turns * Math.PI * 2, o); }
      o.y = Math.max(0.03, o.y);
    }
    let len = 0;
    for (let i = 0; i <= N; i++) {
      t.subVectors(this.pts[Math.min(N, i + 1)], this.pts[Math.max(0, i - 1)]); if (t.lengthSq() < 1e-10) t.copy(UP); t.normalize(); u.crossVectors(t, Math.abs(t.y) > 0.95 ? w.set(1, 0, 0) : UP).normalize(); w.crossVectors(t, u); const o = this.pts[i]; if (i) len += o.distanceTo(this.pts[i - 1]);
      for (let j = 0; j <= SIDES; j++) { const a = j / SIDES * Math.PI * 2, n = i * (SIDES + 1) + j; p.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); this.nor.setXYZ(n, p.x, p.y, p.z); this.pos.setXYZ(n, o.x + p.x * R, o.y + p.y * R, o.z + p.z * R); this.uv.setXY(n, j / SIDES, len * 7); }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = this.uv.needsUpdate = true;
  }
}

/** sao vàng quay vòng quanh đầu */
export class Dizzy {
  readonly root = new THREE.Group();
  constructor() {
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.02 : 0.046; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }).translate(0, 0, -0.005), m = new THREE.MeshStandardMaterial({ color: 0xffc928, emissive: 0xffa000, emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.4 });
    for (let i = 0; i < 5; i++) this.root.add(new THREE.Mesh(g, m)); this.root.visible = false;
  }
  update(at: THREE.Vector3, time: number, k: number) {
    this.root.position.copy(at); this.root.scale.setScalar(k);
    this.root.children.forEach((o, i) => { const a = time * 6 + i / 5 * Math.PI * 2; o.position.set(Math.sin(a) * 0.2, Math.sin(a + time * 2) * 0.035, Math.cos(a) * 0.2); o.rotation.set(0, a, time * 3 + i); });
  }
}
