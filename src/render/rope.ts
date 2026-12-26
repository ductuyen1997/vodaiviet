/** Sợi dây xiếc của Cô Mây: treo từ trên trời, căng tới tay đang nắm, phần dưới vắt qua người rồi rủ xuống. */
import * as THREE from 'three';
import { tex } from './textures';

const TOP = 9.5, N = 26, SIDES = 9;
export const R = 0.019;
const UPV = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3();

export class Rope {
  readonly mesh: THREE.Mesh;
  /** chỗ buộc dây trên cao; lúc lấy đà thì View ghim lại một chỗ */
  pin: { x: number; z: number } | null = null;
  /** chỉ vẽ từ trên cao tới tay nắm: phần dưới đang quấn đối thủ */
  cut = false;
  private top = new THREE.Vector3(0, TOP, 0);
  private pts = [0, 1, 2, 3, 4].map(i => new THREE.Vector3(0, 2 - i * 0.4, 0));
  private curve = new THREE.CatmullRomCurve3(this.pts, false, 'centripetal');
  private held = 0;
  private fresh = true;
  private pos = new THREE.BufferAttribute(new Float32Array((N + 1) * (SIDES + 1) * 3), 3);
  private nor = new THREE.BufferAttribute(new Float32Array((N + 1) * (SIDES + 1) * 3), 3);
  private uv = new THREE.BufferAttribute(new Float32Array((N + 1) * (SIDES + 1) * 2), 2);

  constructor(color: string, stripe: string) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
    x.fillStyle = color; x.fillRect(0, 0, 128, 128); x.fillStyle = stripe; x.beginPath(); x.moveTo(0, 0); x.lineTo(128, 64); x.lineTo(128, 108); x.lineTo(0, 44); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = 5; for (let i = -1; i < 4; i++) { x.beginPath(); x.moveTo(0, i * 42); x.lineTo(128, i * 42 + 64); x.stroke(); }
    const map = tex(c, { repeat: [1, 1] }), g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', this.uv); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.7, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }

  /** on: đang có người bám; path: các điểm dây đi qua, từ tay nắm trên cùng trở xuống */
  update(x: number, z: number, on: boolean, path: THREE.Vector3[], k: number, clock: number) {
    const a = this.pin ?? { x, z };
    if (this.fresh || Math.hypot(a.x - this.top.x, a.z - this.top.z) > 8) { this.top.set(a.x, TOP, a.z); this.held = on ? 1 : 0; for (const q of this.pts) q.set(a.x, 1, a.z); this.fresh = false; }
    const e = this.pin ? 1 - Math.pow(0.8, k) : 1 - Math.pow(on ? 0.94 : 0.985, k); // chỗ treo trôi theo người, chậm hơn một nhịp
    this.top.x += (a.x - this.top.x) * e; this.top.z += (a.z - this.top.z) * e;
    this.held = on ? Math.min(1, this.held + k / 9) : Math.max(0, this.held - k / 12);
    this.pts.forEach((q, i) => {
      if (this.cut) { q.copy(path[0]); return; }
      const s = Math.sin(clock * 0.05 + i * 0.35) * 0.05 * i;
      p.set(this.top.x + s, 2.4 - i * 0.55, this.top.z + s * 0.6).lerp(path[i], this.held);
      // đang bám thì dính sát tay; đoạn đuôi và lúc thả thì đung đưa trễ lại
      q.lerp(p, i < 3 && this.held === 1 ? 1 : 1 - Math.pow(i === 4 ? 0.86 : 0.8, k)); q.y = Math.max(0.03, q.y);
    });
    let len = 0;
    const L = this.pts[0].distanceTo(this.top), at = (i: number, out: THREE.Vector3) => (i === 0 ? out.copy(this.top) : this.curve.getPoint((i - 1) / (N - 1), out)), was = new THREE.Vector3(), now = new THREE.Vector3(), nxt = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      at(i, now); at(Math.min(N, i + 1), nxt); t.copy(nxt).sub(i ? was : now); if (t.lengthSq() < 1e-8) t.set(0, -1, 0); t.normalize();
      if (i) len += now.distanceTo(was); was.copy(now);
      u.crossVectors(t, Math.abs(t.y) > 0.95 ? w.set(1, 0, 0) : UPV).normalize(); w.crossVectors(t, u);
      for (let j = 0; j <= SIDES; j++) {
        const an = (j / SIDES) * Math.PI * 2, n = i * (SIDES + 1) + j, cs = Math.cos(an), sn = Math.sin(an), r = this.cut ? R : i === N ? 0.004 : i === N - 1 ? R * 1.5 : R;
        p.copy(u).multiplyScalar(cs).addScaledVector(w, sn); this.nor.setXYZ(n, p.x, p.y, p.z); this.pos.setXYZ(n, now.x + p.x * r, now.y + p.y * r, now.z + p.z * r); this.uv.setXY(n, j / SIDES, (len - L) * 7);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = this.uv.needsUpdate = true;
  }
}
