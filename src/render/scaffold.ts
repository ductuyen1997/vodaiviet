/** "Pháp trường": sàn gỗ giữa bãi đất trống, chiều âm u; hàng rào cọc nhọn, lính canh, đao phủ, đài giám trảm dưới chân thành. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { join, link, loft, place, smooth } from './shapes';
import { FACE, GROUND, HAIR, PANTS, roof, SHIRT, Stage, std } from './stage';
import * as tx from './textures';

export class Scaffold extends Stage {
  constructor(renderer: THREE.WebGLRenderer) {
    super(renderer, {
      sky: { low: [0.72, 0.3, 0.17], mid: [0.55, 0.38, 0.34], high: [0.26, 0.27, 0.33], zenith: [0.12, 0.13, 0.19], glow: [1, 0.38, 0.14], shade: [0.16, 0.15, 0.2], bright: [0.56, 0.42, 0.4], clouds: 1, cover: 0.34, disc: 0.5 },
      below: 0x4a3c34, fog: [0x7d5a50, 18, 80], env: 0.75, hemi: [0xa9b4cc, 0x6a4c3c, 1.15], sun: [0xffc49a, 2.9], rim: [0xff6a38, 2.2], floor: tx.planks, gloss: 0.78, edge: '#6d6258', base: '#574438',
    });
    const soil = tx.tex(tx.earth(), { repeat: [26, 26] });
    this.mesh(new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2), std({ map: soil, color: 0x8d7a70, bumpMap: soil, bumpScale: 1.5, roughness: 1 }), 0, GROUND, 0).castShadow = false;
    this.fence(); this.tribunal(); this.citadel(); this.props(); this.wild(); this.guards();
    this.drift(0x3a3230, 90);
  }

  private fence() {
    const wood = std({ map: tx.tex(tx.wood('#5b4534')), roughness: 0.95 }), r = tx.rng(12), R = 15.6, N = 30;
    for (let i = 0; i < N; i++) { // từng khúc rào riêng để khúc nào chắn máy quay thì ẩn
      const a = (i / N) * Math.PI * 2, parts: THREE.BufferGeometry[] = [], half = Math.PI / N;
      if (Math.abs(Math.atan2(Math.cos(a), Math.sin(a))) < 0.26 || Math.abs(Math.atan2(Math.cos(a), -Math.sin(a))) < 0.36) continue; // cổng vào và chỗ quan ngồi
      const at = (u: number) => [Math.cos(a + u * half) * R, Math.sin(a + u * half) * R] as const;
      for (let k = 0; k < 9; k++) { const [x, z] = at(-1 + (k + 0.5) * (2 / 9)), h = 2 + r() * 0.45, w = (r() - 0.5) * 0.12; parts.push(link([x, GROUND, z], [x + w, GROUND + h, z], 0.085, 7), place(new THREE.ConeGeometry(0.085, 0.34, 7), x + w, GROUND + h + 0.16, z)); }
      const [x0, z0] = at(-1), [x1, z1] = at(1); for (const y of [0.6, 1.5]) parts.push(link([x0, GROUND + y, z0], [x1, GROUND + y, z1], 0.05, 6));
      this.blockers.push({ o: this.mesh(join(parts), wood), x: Math.cos(a) * R, z: Math.sin(a) * R, r: 3 });
    }
    // cờ đen
    const cloth = std({ map: tx.tex(tx.blackFlag()), side: THREE.DoubleSide, roughness: 0.9 }), pole = std({ color: 0x3c2c22, roughness: 0.8 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, x = Math.cos(a) * 11.7, z = Math.sin(a) * 11.7, h = 5.4 + (i % 2) * 0.7;
      this.mesh(join([link([x, GROUND, z], [x, h, z], 0.05, 8), place(new THREE.ConeGeometry(0.08, 0.36, 6), x, h + 0.15, z)]), pole);
      const geo = new THREE.PlaneGeometry(1.5, 1.5, 14, 6); geo.translate(0.77, 0, 0); const f = this.mesh(geo, cloth, x, h - 0.95, z); f.rotation.y = 0.5;
      this.flags.push({ mesh: f, base: Float32Array.from(geo.attributes.position.array), seed: i * 1.7 });
    }
  }

  /** đài giám trảm: sàn gỗ cao, mái che, án thư phủ vải đỏ, quan ngồi giữa, lọng hai bên */
  private tribunal() {
    const g = new THREE.Group(); g.position.set(0, GROUND, -17.6); this.group.add(g); this.blockers.push({ o: g, x: 0, z: -17.6, r: 4 }); // xe chạy vòng ngoài ở bán kính 13
    const wood = std({ map: tx.tex(tx.wood('#4d3426')), roughness: 0.75 }), red = std({ color: 0x8e1c18, roughness: 0.85 }), gold = std({ color: 0xc9962f, metalness: 0.7, roughness: 0.38 }), t = tx.tiles(), tile = std({ map: tx.tex(t.color, { repeat: [1, 1] }), color: 0x8f8580, bumpMap: tx.tex(t.bump, { data: true, repeat: [1, 1] }), bumpScale: 6, side: THREE.DoubleSide });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => this.mesh(new RoundedBoxGeometry(w, h, d, 2, 0.03), m, x, y, z, g);
    box(8, 1.5, 4.4, 0, 0.75, 0, wood); for (let i = 0; i < 4; i++) box(2.4, 0.36, 0.4, 0, 0.18 + i * 0.36, 3.6 - i * 0.38, wood);
    for (const x of [-3.6, 3.6]) for (const z of [-1.9, 1.9]) this.mesh(loft([[0, 0.15, 0.15], [3.7, 0.12, 0.12]], 12), wood, x, 1.5, z, g);
    const top = roof(9.6, 6, 1.7, tile); top.position.y = 5.1; g.add(top);
    box(7.6, 0.3, 0.2, 0, 4.95, 1.9, wood); this.mesh(new RoundedBoxGeometry(3.7, 0.92, 0.1, 2, 0.03), std({ map: tx.tex(tx.plaque('PHÁP TRƯỜNG', '#1d191c', '#d8cdb6')), roughness: 0.55 }), 0, 4.72, 2.1, g);
    box(7.4, 3.4, 0.08, 0, 3.2, -1.9, red);
    // mặt trời và sóng nước sau lưng quan
    this.mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.04, 40).rotateX(Math.PI / 2), gold, 0, 3.5, -1.83, g);
    box(2.7, 0.85, 0.9, 0, 1.92, 0.9, red); box(2.9, 0.08, 1.05, 0, 2.38, 0.9, wood); box(2.72, 0.09, 0.03, 0, 2.12, 1.36, gold);
    // ống thẻ lệnh, ấn, bút
    this.mesh(join([loft([[0, 0.09, 0.09], [0.24, 0.1, 0.1]], 14).translate(-0.8, 2.42, 0.95), ...[-2, -1, 0, 1, 2].map(i => place(new THREE.BoxGeometry(0.035, 0.36, 0.012), -0.8 + i * 0.03, 2.72, 0.95, 0, 0, -i * 0.12)), new RoundedBoxGeometry(0.2, 0.16, 0.2, 2, 0.02).translate(0.75, 2.5, 1)]), gold, 0, 0, 0, g);
    this.lord(g, 0, 1.55, 0.15);
    // hai lọng đen
    for (const s of [-1, 1]) this.mesh(join([link([s * 2.6, 1.5, 0.4], [s * 2.6, 4, 0.4], 0.03), loft([[3.7, 0.72, 0.72], [3.72, 0.74, 0.74], [4.02, 0.6, 0.6], [4.16, 0.02, 0.02]], 26).translate(s * 2.6, 0, 0.4)]), std({ color: 0x241d2c, roughness: 0.7, side: THREE.DoubleSide }), 0, 0, 0, g);
  }
  /** vị quan mặc áo gấm đen, mũ cánh chuồn */
  private lord(g: THREE.Object3D, x: number, y: number, z: number) {
    const put = (geo: THREE.BufferGeometry, color: number, rough = 0.8, metalness = 0) => this.mesh(geo, std({ color, roughness: rough, metalness }), x, y, z, g);
    put(join([SHIRT().scale(1.12, 1, 1.25), new RoundedBoxGeometry(0.6, 0.5, 0.6, 3, 0.12).translate(0, 0.62, 0.12)]), 0x2a2338); put(new RoundedBoxGeometry(0.22, 0.2, 0.02, 2, 0.01).translate(0, 1.26, 0.15), 0xd0a040, 0.4, 0.6);
    put(FACE(), 0xd6a47c, 0.6); put(HAIR(), 0x1b1614, 0.5); put(place(new THREE.ConeGeometry(0.035, 0.22, 8), 0, 1.4, 0.1, Math.PI), 0x2a2422);
    put(OFFICIAL_HAT(), 0x141216, 0.45);
  }

  /** tường thành và cổng thành phía sau */
  private citadel() {
    const brick = tx.tex(tx.stone('#6a4a3e', 8), { repeat: [14, 2] }), wall = std({ map: brick, roughness: 0.95 }), cap = std({ color: 0x4b3a34 }), t = tx.tiles(), tile = std({ map: tx.tex(t.color, { repeat: [1, 1] }), color: 0x8f8580, bumpMap: tx.tex(t.bump, { data: true, repeat: [1, 1] }), bumpScale: 6, side: THREE.DoubleSide }), wood = std({ map: tx.tex(tx.wood('#4a2019')) });
    this.mesh(new THREE.BoxGeometry(90, 6.4, 3), wall, 0, GROUND + 3.2, -29);
    this.mesh(join(Array.from({ length: 45 }, (_, i) => new THREE.BoxGeometry(1.15, 0.9, 0.7).translate(-44 + i * 2, GROUND + 6.8, -27.8))), cap);
    for (const x of [-22, 0, 22]) { // vọng lâu
      const s = x ? 0.75 : 1.15; this.mesh(new THREE.BoxGeometry(9 * s, 7.4, 6 * s), wall, x, GROUND + 3.7, -28.4); this.mesh(new THREE.BoxGeometry(6.4 * s, 3 * s, 3.6 * s), wood, x, GROUND + 7.4 + 1.5 * s, -28.4);
      const a = roof(10 * s, 6.6 * s, 2.3 * s, tile); a.position.set(x, GROUND + 7.4 + 3 * s, -28.4); this.group.add(a);
    }
    this.mesh(join([new THREE.CylinderGeometry(1.7, 1.7, 0.2, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, GROUND + 3, -24.85), new THREE.BoxGeometry(3.4, 3, 0.2).translate(0, GROUND + 1.5, -24.85)]), std({ color: 0x1a1210 }));
  }

  private props() {
    const wood = std({ map: tx.tex(tx.wood('#51382a')), roughness: 0.9 }), iron = std({ color: 0x3a3b40, metalness: 0.8, roughness: 0.45 }), steel = std({ color: 0xc9ced2, metalness: 0.95, roughness: 0.22 });
    this.drum(1, '#2c2422');
    // bệ gỗ cắm thanh đại đao, đao phủ đứng cạnh
    const g = new THREE.Group(); g.position.set(-7.6, GROUND, -7.2); g.rotation.y = 0.75; this.group.add(g);
    this.mesh(join([loft([[0, 0.52, 0.52], [0.06, 0.55, 0.55], [0.62, 0.5, 0.5], [0.66, 0.46, 0.46]], 26), new RoundedBoxGeometry(2.6, 0.12, 1.8, 2, 0.03).translate(0, 0.02, 0)]), wood, 0, 0, 0, g);
    const blade = new THREE.Shape(); blade.moveTo(-0.07, 0); blade.lineTo(-0.1, 0.95); blade.quadraticCurveTo(-0.02, 1.25, 0.2, 1.32); blade.quadraticCurveTo(0.2, 0.7, 0.08, 0);
    const sword = (parent: THREE.Object3D) => { const s = new THREE.Group(); parent.add(s); this.mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.014, bevelEnabled: false }).translate(0, 0, -0.007), steel, 0, 0, 0, s); this.mesh(join([new RoundedBoxGeometry(0.3, 0.04, 0.09, 2, 0.01), link([0, 0, 0], [0, -0.5, 0], 0.025)]), std({ color: 0x7a1a16 }), 0, 0, 0, s); this.mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 18).translate(0, -0.56, 0), iron, 0, 0, 0, s); return s; };
    const stuck = sword(g); stuck.position.set(0.06, 1.78, 0); stuck.rotation.set(0, 0.4, Math.PI - 0.2);
    const man = new THREE.Group(); man.position.set(-1.05, 0.05, 0.2); man.rotation.y = 0.2; man.scale.setScalar(1.14); g.add(man);
    const skin = std({ color: 0xb87c56, roughness: 0.55 }), cloth = std({ color: 0x9c1f19, roughness: 0.85 });
    this.mesh(SHIRT().scale(1.12, 1, 1.12), skin, 0, 0, 0, man); this.mesh(FACE(), skin, 0, 0, 0, man); this.mesh(PANTS(), std({ color: 0x201c20 }), 0, 0, 0, man); this.mesh(HAIR(), std({ color: 0x15110f }), 0, 0, 0, man);
    this.mesh(join([loft([[1.585, 0.09, 0.103], [1.59, 0.098, 0.11], [1.63, 0.096, 0.108], [1.635, 0.08, 0.09]], 20), loft([[0.7, 0.19, 0.15], [0.72, 0.2, 0.16], [0.86, 0.19, 0.15], [0.88, 0.17, 0.13]], 20), link([0.02, 1.61, -0.1], [0.08, 1.38, -0.16], 0.016), link([0.05, 0.8, 0.15], [0.09, 0.42, 0.18], 0.03)]), cloth, 0, 0, 0, man);
    const held = sword(man); held.position.set(0.03, 1.2, 0.3); held.rotation.set(-0.95, 0.2, 0.35);
    // cũi gỗ và cột trói bỏ không
    for (const [x, z, rot] of [[13.8, 4.1, 0.4], [-14.1, 2.7, -0.3]] as const) {
      const c = new THREE.Group(); c.position.set(x, GROUND, z); c.rotation.y = rot; this.group.add(c); this.blockers.push({ o: c, x, z, r: 1.7 }); const p: THREE.BufferGeometry[] = [];
      for (const y of [0.1, 1.75]) p.push(new RoundedBoxGeometry(1.5, 0.12, 1.2, 2, 0.03).translate(0, y, 0));
      for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) p.push(link([-0.68 + i * 0.227, 0.1, s * 0.54], [-0.68 + i * 0.227, 1.75, s * 0.54], 0.032, 6)); for (let i = 1; i < 5; i++) for (const s of [-1, 1]) p.push(link([s * 0.68, 0.1, -0.54 + i * 0.216], [s * 0.68, 1.75, -0.54 + i * 0.216], 0.032, 6));
      this.mesh(join(p), wood, 0, 0, 0, c);
    }
    // chảo lửa: ngọn lửa bập bùng
    const fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.05, 0.22), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), core = fire.clone(); core.color.setRGB(4, 2.6, 0.9);
    const bowl = join([loft([[0.95, 0.06, 0.06], [1, 0.24, 0.24], [1.18, 0.36, 0.36], [1.2, 0.33, 0.33], [1.08, 0.2, 0.2]], 20), ...[0, 1, 2].map(i => link([Math.cos(i * 2.1) * 0.42, 0, Math.sin(i * 2.1) * 0.42], [Math.cos(i * 2.1) * 0.12, 1.02, Math.sin(i * 2.1) * 0.12], 0.028))]), tongue = loft(smooth([[0, 0.16, 0.16], [0.16, 0.2, 0.2], [0.42, 0.11, 0.11], [0.78, 0.005, 0.005]]), 9);
    for (const [x, z] of [[-3.6, -7.3], [3.6, -7.3], [4.6, 7], [-4.6, 7]]) {
      const b = new THREE.Group(); b.position.set(x, GROUND, z); this.group.add(b); this.blockers.push({ o: b, x, z, r: 1 }); this.mesh(bowl, iron, 0, 0, 0, b);
      const f = [0, 1, 2, 3].map(i => { const o = this.mesh(tongue, i ? fire : core, i ? Math.cos(i * 2.1) * 0.13 : 0, 1.1, i ? Math.sin(i * 2.1) * 0.13 : 0, b); o.castShadow = o.receiveShadow = false; return o; });
      this.moving.push(t => f.forEach((o, i) => { o.scale.set(1, 0.8 + Math.sin(t * (9 + i * 2.3) + x + i) * 0.22 + Math.sin(t * 17 + z * i) * 0.1, 1); o.rotation.set(Math.sin(t * 5 + i * 2) * 0.12, t * 2 + i, Math.cos(t * 4 + i) * 0.12); }));
    }
  }

  /** cây khô, đàn quạ, đồi mờ xa */
  private wild() {
    const r = tx.rng(8), parts: THREE.BufferGeometry[] = [];
    const grow = (a: THREE.Vector3, d: THREE.Vector3, len: number, w: number, n: number) => { const b = a.clone().addScaledVector(d, len); parts.push(link([a.x, a.y, a.z], [b.x, b.y, b.z], w, 6)); if (n) for (let i = 0; i < 3; i++) grow(b, d.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.35 - 0.05, r() - 0.5).multiplyScalar(1.5)).normalize(), len * (0.6 + r() * 0.2), w * 0.58, n - 1); };
    for (const [x, z] of [[-18, -15], [19, -13], [-21, 5], [22, 8], [-15, 19], [14, 21], [27, -4]]) grow(new THREE.Vector3(x, GROUND - 0.1, z), new THREE.Vector3((r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4).normalize(), 2.1 + r(), 0.24, 4);
    this.mesh(join(parts), std({ color: 0x2f2622, roughness: 1 }));
    for (const [R, h, hex, seed] of [[150, 34, 0x5c4a4c, 3], [115, 16, 0x3f3638, 15]] as const) {
      const n = tx.noise(256, 6, 5, seed), p: number[] = [], idx: number[] = []; for (let i = 0; i <= 256; i++) { const a = (i / 256) * Math.PI * 2, y = 1 + h * Math.pow(THREE.MathUtils.clamp((n[(i % 256) + 256 * 40] - 0.28) / 0.44, 0, 1), 1.3); p.push(Math.cos(a) * R, -6, Math.sin(a) * R, Math.cos(a) * R, y, Math.sin(a) * R); if (i < 256) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: hex, fog: false, side: THREE.DoubleSide })); o.frustumCulled = false; this.group.add(o);
    }
    const wing = (s: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.14, s * 0.34, 0.02, -0.02, s * 0.34, 0.02, -0.02, 0, 0, -0.14, s * 0.62, 0, -0.16], 3)); g.computeVertexNormals(); return g; }, black = new THREE.MeshBasicMaterial({ color: 0x0d0b0e, side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Group(), L = new THREE.Mesh(wing(1), black), W = new THREE.Mesh(wing(-1), black), R = 13 + r() * 10, y = 7 + r() * 5, v = 0.16 + r() * 0.12, s = r() * 7; b.add(L, W, new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6).scale(1, 0.9, 3.4), black)); this.group.add(b);
      this.moving.push(t => { const a = t * v + s, f = Math.sin(t * 9 + s) * 0.6 * (0.5 + 0.5 * Math.sin(t * 0.7 + s)); b.position.set(Math.cos(a) * R, y + Math.sin(t * 0.6 + s) * 0.6, Math.sin(a) * R - 5); b.rotation.set(0, -a, 0.25); L.rotation.z = f; W.rotation.z = -f; });
    }
  }

  /** hàng đầu là lính cầm giáo, phía sau là dân đứng xem */
  private guards() {
    this.seat((x, z) => z < -7 && Math.abs(x) < 2.4);
    const men = this.all(p => p.row === 0), folk = this.all(p => p.row > 0);
    this.folk(folk, [0x4a4f5c, 0x5e463c, 0x7d7260, 0x3f4d46, 0x57455a, 0x6e5a3c, 0x33363f], [0x232126, 0x2f2a30, 0x3a2f28]);
    this.wear(men, SHIRT(), { roughness: 0.85 }, [0x8a241c, 0x7c1f1a]); this.wear(men, PANTS(), { roughness: 0.9 }, [0x1f2632]); this.heads(men);
    this.wear(men, join([new THREE.CylinderGeometry(0.085, 0.085, 0.012, 20).rotateX(Math.PI / 2).translate(0, 1.27, 0.118), loft([[0.88, 0.178, 0.13], [0.89, 0.186, 0.138], [0.95, 0.184, 0.136], [0.96, 0.172, 0.124]], 18)]), { color: 0xd9b25a, roughness: 0.7 });
    this.wear(men, join([loft([[1.625, 0.2, 0.2], [1.63, 0.205, 0.205], [1.72, 0.1, 0.1], [1.8, 0.012, 0.012]], 22), link([0, 1.79, 0], [0, 1.88, 0], 0.012, 6)]), { color: 0xb8862f, roughness: 0.6, side: THREE.DoubleSide }); // nón dấu
    this.wear(men, link([0.02, 0, 0.31], [0.02, 2.25, 0.31], 0.017, 6), { color: 0x4d3322 });
    this.wear(men, join([loft([[2.24, 0.012, 0.012], [2.32, 0.042, 0.01], [2.6, 0.003, 0.003]], 8).translate(0.02, 0, 0.31)]), { color: 0xc8cdd2, metalness: 0.9, roughness: 0.25 });
    this.wear(men, loft([[2.12, 0.035, 0.035], [2.2, 0.045, 0.045], [2.25, 0.012, 0.012]], 8).translate(0.02, 0, 0.31), { color: 0xa8231b });
  }
}

/** mũ cánh chuồn của quan */
export const OFFICIAL_HAT = () => join([loft(smooth([[1.6, 0.096, 0.108], [1.61, 0.102, 0.114], [1.68, 0.1, 0.11], [1.72, 0.07, 0.08, 0, -0.01], [1.73, 0.01, 0.01, 0, -0.01]]), 20), loft(smooth([[1.64, 0.07, 0.04, 0, -0.07], [1.78, 0.066, 0.04, 0, -0.07], [1.83, 0.02, 0.015, 0, -0.07]]), 16), ...[-1, 1].map(s => place(new THREE.SphereGeometry(1, 14, 8).scale(0.15, 0.036, 0.007), s * 0.235, 1.665, -0.075, 0, s * 0.25, s * 0.1))]);
