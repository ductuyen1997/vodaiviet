/** Dây đai mềm: một dải vải đi qua các điểm tính lại mỗi khung hình. */
import * as THREE from 'three';

const N = 60, UP = new THREE.Vector3(0, 1, 0);
const A = new THREE.Vector3(), B = new THREE.Vector3(), E1 = new THREE.Vector3(), E2 = new THREE.Vector3();
const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

export class Belt {
  private pos = new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3);
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private pts = Array.from({ length: N + 1 }, () => new THREE.Vector3());
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', this.pos); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false;
  }

  /** một đầu ở tay trái, đầu kia bay ra trước: out 0 rủ xuống, 1 căng hết tầm */
  fly(l: THREE.Vector3, r: THREE.Vector3, face: number, out: number, time: number) {
    const s = Math.sin(face), c = Math.cos(face), e = ease(out);
    this.pts.forEach((p, i) => {
      const k = i / N;
      if (k < 0.25) { const u = k / 0.25; p.lerpVectors(l, r, u); p.y -= 0.14 * 4 * u * (1 - u); return; }
      const u = (k - 0.25) / 0.75, wave = Math.sin(u * 9 - time * 22) * 0.07 * u;
      p.set(r.x + s * u * (0.25 + 1.25 * e), r.y - (1 - e) * 0.95 * u + wave + 0.12 * e * Math.sin(u * 3.1), r.z + c * u * (0.25 + 1.25 * e));
      p.y = Math.max(0.03, p.y);
    });
    this.draw();
  }

  /** quấn một vòng quanh cổ, hai đầu trong hai tay; tight 0 chùng, 1 căng */
  loop(l: THREE.Vector3, r: THREE.Vector3, neck: THREE.Vector3, tight: number) {
    E1.addVectors(l, r).multiplyScalar(0.5).sub(neck).setY(0).normalize(); E2.crossVectors(UP, E1);
    const R = 0.1 - 0.03 * tight, sag = 0.16 * (1 - tight);
    const ring = (a: number, out: THREE.Vector3) => out.copy(neck).addScaledVector(E1, Math.cos(a) * R).addScaledVector(E2, Math.sin(a) * R).setY(neck.y + (a / Math.PI - 1) * 0.014);
    this.pts.forEach((p, i) => {
      const k = i / N;
      if (k < 0.3) { const u = k / 0.3; p.lerpVectors(l, ring(0, A), u); p.y -= sag * 4 * u * (1 - u); }
      else if (k > 0.7) { const u = (k - 0.7) / 0.3; p.lerpVectors(ring(Math.PI * 2, A), r, u); p.y -= sag * 4 * u * (1 - u); }
      else ring(((k - 0.3) / 0.4) * Math.PI * 2, p);
    });
    this.draw();
  }

  private draw() {
    this.pts.forEach((p, i) => {
      // bề rộng của dải luôn vuông góc với hướng chạy, ưu tiên dựng đứng
      A.subVectors(this.pts[Math.min(N, i + 1)], this.pts[Math.max(0, i - 1)]).normalize();
      B.copy(UP).addScaledVector(A, -A.y); if (B.lengthSq() < 0.02) B.set(1, 0, 0);
      B.normalize().multiplyScalar(0.024);
      this.pos.setXYZ(i * 2, p.x + B.x, p.y + B.y, p.z + B.z); this.pos.setXYZ(i * 2 + 1, p.x - B.x, p.y - B.y, p.z - B.z);
    });
    this.pos.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
}
