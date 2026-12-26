/** Hào quang quanh võ sĩ đã đủ năng lượng: vòng sáng xoay dưới chân, màn sáng bốc lên và tia lửa bay. */
import * as THREE from 'three';

const N = 26, BLUE = new THREE.Color(0.35, 1.25, 2.3);
export const GOLD = new THREE.Color(2.2, 1.15, 0.25);
const glow = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o });

export class Aura {
  readonly group = new THREE.Group();
  private ring: THREE.Mesh; private veil: THREE.Mesh; private bits: THREE.InstancedMesh;
  private seeds = Array.from({ length: N }, (_, i) => ({ a: i * 2.4, r: 0.36 + ((i * 37) % 11) * 0.022, v: 0.5 + ((i * 53) % 13) * 0.045, o: ((i * 29) % N) / N }));
  private k = 0; private m = new THREE.Matrix4();
  /** đủ năng lượng thì màu xanh, đang ngồi thiền thì màu vàng */
  constructor(color = BLUE) {
    // vòng tròn đứt đoạn để thấy nó đang xoay
    const arcs = [0, 1, 2].map(i => new THREE.RingGeometry(0.6, 0.66, 20, 1, i * 2.094, 1.5)), whole = new THREE.RingGeometry(0.5, 0.525, 48);
    this.ring = new THREE.Mesh(arcs[0], glow({ color })); this.ring.add(...[arcs[1], arcs[2], whole].map(g => new THREE.Mesh(g, this.ring.material)));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.025;
    const tube = new THREE.CylinderGeometry(0.64, 0.56, 1, 28, 1, true).translate(0, 0.5, 0), p = tube.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.5) c.set([color.r, color.g, color.b], i * 3); // tắt dần lên trên
    tube.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.veil = new THREE.Mesh(tube, glow({ vertexColors: true })); this.veil.position.y = 0.02;
    this.bits = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.014).scale(1, 3.2, 1), glow({ color: color.clone().multiplyScalar(1.6) }), N);
    this.bits.frustumCulled = false; this.group.add(this.ring, this.veil, this.bits); this.group.visible = false;
  }
  update(on: boolean, x: number, z: number, time: number, dt: number) {
    this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (on ? 7 : 14)));
    this.group.visible = this.k > 0.02; if (!this.group.visible) return;
    const beat = 0.5 + 0.5 * Math.sin(time * 6);
    this.group.position.set(x, 0, z); this.ring.rotation.z = time * 1.6; this.ring.scale.setScalar(0.7 + 0.3 * this.k + beat * 0.05);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = this.k * (0.6 + beat * 0.4);
    this.veil.scale.set(1, (0.6 + beat * 0.2) * this.k, 1); (this.veil.material as THREE.MeshBasicMaterial).opacity = this.k * (0.11 + beat * 0.07);
    this.seeds.forEach((s, i) => { const u = (time * s.v + s.o) % 1, a = s.a + time * 0.7, z = Math.sin(u * Math.PI) * this.k; this.bits.setMatrixAt(i, this.m.makeScale(z, z, z).setPosition(Math.sin(a) * s.r * 1.4, 0.05 + u * 1.75, Math.cos(a) * s.r * 1.4)); });
    this.bits.instanceMatrix.needsUpdate = true;
  }
}
