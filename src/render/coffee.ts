/** Ly cà phê nóng của Anh IT: cầm mời rồi hất, cà phê tạt ra và vũng cà phê trên sàn. */
import * as THREE from 'three';
import { loft } from './shapes';

const N = 90, G = 0.0031, BROWN = 0x8f4e1e;

export class Coffee {
  readonly root = new THREE.Group();
  /** miệng ly, chỗ bốc khói */
  readonly rim = new THREE.Vector3();
  private cup = new THREE.Group();
  private fill = new THREE.Group();
  private drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: BROWN, roughness: 0.15, clearcoat: 1 }), N);
  private pool = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: BROWN, roughness: 0.12, clearcoat: 1, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  /** chỗ ly lúc hất */
  readonly from = new THREE.Vector3(); private face = 0; private left = 0; private stop = 9;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3();

  constructor() {
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xe6f4ff, roughness: 0.04, transparent: true, opacity: 0.14, clearcoat: 0.6, depthWrite: false, side: THREE.DoubleSide });
    const put = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = m !== glass; g.add(o); return o; };
    put(this.cup, loft([[-0.075, 0.002, 0.002], [-0.075, 0.034, 0.034], [0.075, 0.046, 0.046], [0.077, 0.044, 0.044], [-0.062, 0.031, 0.031]], 28), glass).renderOrder = 3;
    // sữa đặc nằm đáy, cà phê ở trên, lớp bọt mỏng
    put(this.fill, loft([[-0.064, 0.002, 0.002], [-0.064, 0.031, 0.031], [-0.032, 0.0335, 0.0335], [-0.031, 0.002, 0.002]], 24), new THREE.MeshStandardMaterial({ color: 0xf1ddb4, roughness: 0.5 }));
    put(this.fill, loft([[-0.031, 0.002, 0.002], [-0.031, 0.0335, 0.0335], [0.052, 0.0405, 0.0405], [0.053, 0.002, 0.002]], 24), new THREE.MeshStandardMaterial({ color: 0x6b3210, roughness: 0.9, envMapIntensity: 0.1, emissive: 0x5a2606, emissiveIntensity: 0.7 }));
    put(this.fill, new THREE.CylinderGeometry(0.0405, 0.0405, 0.006, 24).translate(0, 0.054, 0), new THREE.MeshStandardMaterial({ color: 0xa8713a, roughness: 0.9, envMapIntensity: 0.4 }));
    this.cup.add(this.fill); this.drops.frustumCulled = false; this.drops.castShadow = true;
    const v = this.pool.geometry.attributes.position; for (let i = 1; i < v.count; i++) { const a = Math.atan2(v.getZ(i), v.getX(i)), k = 1 + 0.22 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 7); v.setX(i, v.getX(i) * k); v.setZ(i, v.getZ(i) * k); }
    this.root.add(this.cup, this.drops, this.pool); this.root.visible = false;
  }

  /** t: số khung từ lúc hất, âm là đang mời; null: không dùng chiêu. room: đối thủ đứng cách bao xa */
  update(t: number | null, hand: THREE.Vector3, face: number, room: number, k: number) {
    if (t !== null && t <= 0) { this.left = 0; this.from.copy(hand); this.face = face; this.stop = 9; }
    if (t !== null && t > 0) { this.stop = Math.min(this.stop, room); this.left = 150; } else this.left = Math.max(0, this.left - k);
    this.root.visible = t !== null || this.left > 0; if (!this.root.visible) return;
    const s = Math.sin(this.face), c = Math.cos(this.face), held = t !== null && t <= 0, u = held ? 0 : t ?? 999;
    this.fill.visible = held || u < 2;
    if (t !== null) { // hất thì miệng ly chúc về phía trước, sau đó dựng lại
      const tip = t < -4 ? 0 : t < 0 ? -0.5 : 1.75 * Math.min(1, (t + 1) / 3) * (1 - Math.min(1, Math.max(0, (t - 18) / 10)));
      this.cup.position.copy(hand).y += 0.045; this.cup.rotation.set(tip, face, 0, 'YXZ'); this.rim.copy(this.cup.position).y += 0.08;
    }
    this.drops.visible = !held && u < 48; this.pool.visible = !held && u > 14;
    if (this.drops.visible) for (let i = 0; i < N; i++) {
      const r = (n: number) => { const x = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return x - Math.floor(x); }, v = Math.min(2.4, this.stop) * (0.05 + r(1) * 0.075), d = Math.min(v * u, this.stop - 0.12), hit = v * u >= this.stop - 0.12, side = (r(2) - 0.5) * 0.034 * Math.min(u, 14);
      const y = this.from.y + (-0.016 + r(3) * 0.036) * u - 0.5 * G * u * u, z = (0.016 + r(4) * 0.026) * (1 - 0.25 * r(1));
      this.p.set(this.from.x + s * d + c * side, y, this.from.z + c * d - s * side); this.q.setFromAxisAngle(this.s.set(0, 1, 0), this.face);
      this.m.compose(this.p, this.q, this.s.set(z, z, hit ? z : z * 1.7)); if (y < 0.02 || hit && y > 0.4) this.m.makeScale(0, 0, 0); this.drops.setMatrixAt(i, this.m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    const far = Math.min(0.95, this.stop - 0.15), g = Math.min(1, (u - 14) / 22);
    this.pool.position.set(this.from.x + s * far, 0.012, this.from.z + c * far); this.pool.rotation.y = this.face; this.pool.scale.setScalar(Math.max(0.01, g)); (this.pool.material as THREE.Material).opacity = Math.min(1, this.left / 50) * 0.9;
    this.cup.visible = t !== null; // ly vẫn cầm trong tay, xong đòn thì cất
  }
}
