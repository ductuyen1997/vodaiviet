/** Chiếc Exciter và người bạn cầm lái. Gốc toạ độ ở mặt đất giữa hai bánh, +z là đầu xe. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Bike } from '../sim/sim';
import { DRIVE, type Pose } from './poses';
import { Rig } from './rig';
import { join, link, loft, place, smooth } from './shapes';
import { paint, tex } from './textures';

const WHEEL = 0.29, FRONT = 0.64, REAR = -0.6, STEER_Z = 0.46;
type P2 = [number, number];

/** tấm cắt theo hình chiếu cạnh (z, y), dày w, bo mép */
function slab(pts: P2[], w: number, x = 0, bevel = 0.018) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 3 }).translate(0, 0, -(w - bevel * 2) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}

const label = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => tex(paint(w, h, c => { c.clearRect(0, 0, w, h); draw(c); }));

export class BikeModel {
  readonly root = new THREE.Group();
  readonly driver = new Rig({
    suit: '#3a6a4c', trim: '#ffffff', belt: '#222222', badge: '#f0c030', skin: '#c48a60', hair: '#17110e', bun: false,
    street: { tee: '#e8e2d2', ink: '#1f4fa8', jeans: '#3a3d46', top: '#17110e', helmet: '#d23a24' },
  });
  private wheels: THREE.Group[] = [];
  private steer = new THREE.Group();
  private turn = 0;
  private down = 1;

  constructor() {
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
    const blue = new THREE.MeshPhysicalMaterial({ color: 0x1547b8, roughness: 0.28, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 });
    const white = new THREE.MeshPhysicalMaterial({ color: 0xe9edf2, roughness: 0.3, clearcoat: 1 });
    const black = std({ color: 0x17181b, roughness: 0.6 }), rubber = std({ color: 0x141414, roughness: 0.95 }), seat = std({ color: 0x1d1c1e, roughness: 0.85 });
    const alloy = std({ color: 0x3a3d42, metalness: 0.8, roughness: 0.35 }), chrome = std({ color: 0xd4d8dc, metalness: 1, roughness: 0.16 }), gold = std({ color: 0xd9a63a, metalness: 0.9, roughness: 0.28 });
    const lamp = std({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 3 }), tail = std({ color: 0xff2a1a, emissive: 0xff1c0c, emissiveIntensity: 2.4 }), amber = std({ color: 0xff9a2a, emissive: 0xff8a1a, emissiveIntensity: 0.8 });
    const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };

    // bánh: lốp, vành đúc năm chấu, đĩa phanh
    const spokes = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2, r = 0.205; return link([0, Math.sin(a) * 0.03, Math.cos(a) * 0.03], [0, Math.sin(a + 0.16) * r, Math.cos(a + 0.16) * r], 0.014, 6); });
    const wheel = (z: number, fat: number, parent: THREE.Object3D) => {
      const g = new THREE.Group(); g.position.set(0, WHEEL, z); parent.add(g); this.wheels.push(g);
      add(g, new THREE.TorusGeometry(WHEEL - fat, fat, 14, 44).rotateY(Math.PI / 2), rubber);
      add(g, join([new THREE.TorusGeometry(0.212, 0.02, 8, 40).rotateY(Math.PI / 2), ...spokes, new THREE.CylinderGeometry(0.036, 0.036, 0.12, 14).rotateZ(Math.PI / 2)]), gold);
      add(g, new THREE.RingGeometry(0.07, 0.115, 28).rotateY(Math.PI / 2).translate(0.05, 0, 0), chrome).material = std({ color: 0xc8ccd0, metalness: 1, roughness: 0.25, side: THREE.DoubleSide });
    };
    this.steer.position.z = STEER_Z; this.root.add(this.steer);
    wheel(FRONT - STEER_Z, 0.045, this.steer); wheel(REAR, 0.055, this.root);

    // ---- cụm đầu xe quay theo tay lái (toạ độ z tính từ trục lái) ----
    const s = this.steer, fz = FRONT - STEER_Z;
    add(s, join([-1, 1].map(k => link([k * 0.075, WHEEL, fz], [k * 0.07, 0.56, 0.085], 0.024))), chrome);
    add(s, join([-1, 1].map(k => link([k * 0.07, 0.54, 0.09], [k * 0.06, 0.86, 0], 0.019))), black);
    add(s, new THREE.TorusGeometry(WHEEL + 0.03, 0.05, 10, 24, 1.75).scale(1, 1, 1.1).rotateY(-Math.PI / 2).translate(0, WHEEL, fz), blue);
    // mặt nạ nhọn và cặp đèn xếch
    add(s, loft(smooth([[0.8, 0.05, 0.04, 0, 0.17], [0.86, 0.12, 0.09, 0, 0.12], [0.94, 0.135, 0.1, 0, 0.08], [1.01, 0.1, 0.075, 0, 0.03], [1.05, 0.03, 0.03, 0, 0]]), 24), blue);
    add(s, place(new RoundedBoxGeometry(0.12, 0.07, 0.05, 3, 0.02), 0, 0.985, 0.095, -0.7), black);
    for (const k of [-1, 1]) {
      add(s, place(new RoundedBoxGeometry(0.095, 0.038, 0.03, 3, 0.013), k * 0.062, 0.905, 0.182, -0.15, k * 0.42, k * 0.42), lamp);
      add(s, place(new RoundedBoxGeometry(0.05, 0.022, 0.03, 2, 0.008), k * 0.115, 0.85, 0.12, 0, k * 0.6, k * 0.6), amber);
      add(s, link([k * 0.05, 1.0, 0.0], [k * 0.33, 1.02, -0.05], 0.013), black); add(s, link([k * 0.24, 1.013, -0.034], [k * 0.36, 1.022, -0.055], 0.021), rubber);
      add(s, link([k * 0.17, 1.015, -0.01], [k * 0.25, 1.17, -0.02], 0.007), black);
      const mirror = add(s, new THREE.SphereGeometry(1, 18, 12).scale(0.062, 0.042, 0.016), black); mirror.position.set(k * 0.265, 1.2, -0.02);
      const glass = add(s, new THREE.SphereGeometry(1, 18, 12).scale(0.053, 0.034, 0.01), chrome); glass.position.set(k * 0.265, 1.2, -0.03);
      add(s, link([k * 0.2, 1.0, 0.02], [k * 0.34, 1.0, 0.0], 0.006), chrome); // tay phanh
    }

    // ---- thân ----
    const r = this.root;
    add(r, slab([[0.46, 0.9], [0.5, 0.7], [0.34, 0.5], [0.06, 0.48], [-0.3, 0.5], [-0.32, 0.66], [0, 0.68], [0.22, 0.74], [0.36, 0.92]], 0.15, 0, 0.03), blue); // yếm giữa
    for (const k of [-1, 1]) {
      add(r, slab([[0.42, 0.88], [0.52, 0.78], [0.5, 0.62], [0.3, 0.36], [0.02, 0.27], [0.1, 0.4], [0.3, 0.6], [0.36, 0.76]], 0.05, k * 0.115, 0.016), blue);
      add(r, slab([[0.4, 0.7], [0.36, 0.56], [0.16, 0.4], [0.02, 0.36], [0.12, 0.46], [0.3, 0.62]], 0.03, k * 0.14, 0.01), white);
      add(r, slab([[0, 0.68], [-0.16, 0.54], [-0.36, 0.58], [-0.84, 0.86], [-0.86, 0.92], [-0.5, 0.82], [-0.18, 0.75]], 0.05, k * 0.085, 0.016), blue);
      add(r, link([k * 0.05, 0.3, 0.08], [k * 0.24, 0.31, 0.08], 0.016), black); add(r, link([k * 0.08, 0.42, -0.28], [k * 0.22, 0.42, -0.25], 0.014), black); // gác chân
      add(r, link([k * 0.075, WHEEL, REAR], [k * 0.06, 0.36, -0.12], 0.02), alloy);
      add(r, link([k * 0.1, 0.9, -0.48], [k * 0.07, 0.95, -0.86], 0.012), chrome); // tay nắm sau
    }
    add(r, slab([[0.06, 0.73], [-0.02, 0.77], [-0.2, 0.775], [-0.26, 0.84], [-0.62, 0.9], [-0.78, 0.92], [-0.74, 0.86], [-0.25, 0.74], [-0.1, 0.7]], 0.22, 0, 0.03), seat);
    add(r, join([new RoundedBoxGeometry(0.2, 0.2, 0.3, 3, 0.04).translate(0, 0.34, -0.02), place(new RoundedBoxGeometry(0.14, 0.13, 0.2, 3, 0.02), 0, 0.4, 0.18, -0.25), new THREE.CylinderGeometry(0.085, 0.085, 0.25, 22).rotateZ(Math.PI / 2).translate(0, 0.33, -0.05), ...[0, 1, 2, 3, 4].map(i => place(new RoundedBoxGeometry(0.17, 0.15, 0.008, 1, 0.003), 0, 0.41, 0.13 + i * 0.03, -0.25))]), alloy);
    // pô vểnh bên phải
    add(r, join([link([-0.06, 0.32, 0.24], [-0.09, 0.2, 0.08], 0.018), link([-0.09, 0.2, 0.08], [-0.13, 0.26, -0.24], 0.018)]), chrome);
    add(r, link([-0.145, 0.29, -0.32], [-0.165, 0.44, -0.72], 0.048, 14), black); add(r, link([-0.167, 0.45, -0.75], [-0.168, 0.465, -0.785], 0.034, 14), chrome);
    add(r, link([0, 0.4, -0.3], [0, 0.66, -0.4], 0.032), gold); // phuộc sau
    add(r, place(new RoundedBoxGeometry(0.13, 0.04, 0.05, 2, 0.015), 0, 0.885, -0.875), tail);
    add(r, slab([[-0.78, 0.84], [-0.92, 0.6], [-0.9, 0.58], [-0.7, 0.8]], 0.1, 0, 0.008), black);

    // chữ dán và biển số
    const decal = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.35, map: label(512, 128, c => { c.font = 'italic 84px Bungee, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#d42a1c'; c.fillText('EXCITER', 262, 98); c.fillStyle = '#ffffff'; c.fillText('EXCITER', 256, 92); }) });
    for (const k of [-1, 1]) { const d = add(r, new THREE.PlaneGeometry(0.36, 0.09), decal); d.position.set(k * 0.114, 0.705, -0.36); d.rotation.set(0, (k * Math.PI) / 2, 0); d.rotateZ(k * 0.42); d.castShadow = false; }
    const plate = add(r, new THREE.PlaneGeometry(0.17, 0.12), std({ roughness: 0.5, map: label(256, 180, c => { c.fillStyle = '#f4f2ea'; c.fillRect(0, 0, 256, 180); c.strokeStyle = '#222'; c.lineWidth = 8; c.strokeRect(6, 6, 244, 168); c.fillStyle = '#161616'; c.textAlign = 'center'; c.font = '60px Bungee, sans-serif'; c.fillText('PHỐ', 128, 84); c.fillText('150', 128, 152); }) }));
    plate.position.set(0, 0.7, -0.905); plate.rotation.set(0.35, Math.PI, 0, 'YXZ');

    this.root.rotation.order = 'YXZ';
  }

  set visible(v: boolean) { this.root.visible = this.driver.root.visible = v; }

  /** k: số khung logic đã trôi qua, 0 khi tạm dừng */
  update(b: Bike, clock: number, k: number) {
    const still = b.v < 0.03, shiver = still && b.phase !== 'arrive' ? Math.sin(clock * 2.1) * 0.0025 : 0;
    this.root.position.set(b.x, b.y + shiver, b.z); this.root.rotation.set(b.pitch, b.h, b.lean);
    if (k > 0) for (const w of this.wheels) w.rotation.x += (b.v / WHEEL) * k;
    this.turn += (THREE.MathUtils.clamp(-b.lean * 0.45, -0.3, 0.3) + (b.phase === 'mount' ? 0.3 : 0) - this.turn) * Math.min(1, 0.15 * k);
    this.steer.rotation.y = this.turn;
    // dừng xe thì chống một chân, quay đầu lại gọi bạn
    this.down += ((still ? 1 : 0) - this.down) * Math.min(1, 0.2 * k);
    const d = this.down, hand = (x: number): [number, number, number] => [x * Math.cos(this.turn) - 0.03 * Math.sin(this.turn), 1.05, STEER_Z - 0.08 - x * Math.sin(this.turn)];
    const pose: Pose = {
      ...DRIVE, lh: hand(0.3), rh: hand(-0.3), lf: [0.2 + 0.12 * d, 0.39 - 0.31 * d, 0.05],
      head: [b.phase === 'charge' ? -2 : -12, b.phase === 'mount' ? 55 * d : 0, 0], chest: [b.phase === 'charge' ? 34 : 22 - 6 * d, b.phase === 'mount' ? 14 * d : 0, 0],
    };
    this.driver.sit(b.x, b.y + shiver, b.z, b.h, b.pitch, b.lean, pose, k);
  }
}
