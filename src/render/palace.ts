/** "Cung điện triều đình": trong chính điện, thảm rồng, cột sơn son rồng quấn, ngai vàng trên bệ, trăm quan đứng chầu. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { OFFICIAL_HAT } from './scaffold';
import { join, link, loft, place, smooth } from './shapes';
import { FACE, GROUND, HAIR, SHIRT, Stage, std } from './stage';
import * as tx from './textures';

const HALF = 20, TOP = 10.6;

export class Palace extends Stage {
  private gold = std({ color: 0xe0a83a, roughness: 0.42, metalness: 0.7 });
  private lacquer = std({ map: tx.tex(tx.wood('#8d1a14')), roughness: 0.32 });

  constructor(renderer: THREE.WebGLRenderer) {
    super(renderer, {
      sky: { low: [0.34, 0.16, 0.08], mid: [0.62, 0.34, 0.16], high: [0.7, 0.46, 0.24], zenith: [0.95, 0.72, 0.42], glow: [1, 0.6, 0.25], shade: [0, 0, 0], bright: [0, 0, 0], clouds: 0, cover: 0.5, disc: 0 },
      below: 0x5a2418, fog: [0x4a2114, 20, 85], env: 0.8, hemi: [0xffe2b4, 0x7a3020, 1.15], sun: [0xffe0b0, 3], rim: [0xffa850, 1.5], floor: tx.carpet, gloss: 0.85, edge: '#d9cfba', base: '#8e2a20',
    });
    this.dome.visible = false;
    this.shell(); this.columns(); this.throne(); this.treasures(); this.court();
    this.drift(0xffd070, 60, 0x6a3a08);
  }

  /** nền, bốn bức vách quay mặt vào trong (nhìn từ ngoài thì xuyên qua, không che máy quay), trần */
  private shell() {
    const slab = tx.tex(tx.slabs(), { repeat: [10, 10] }); this.mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2), std({ map: slab, roughness: 0.72 }), 0, GROUND, 0).castShadow = false;
    const door = tx.tex(tx.door(), { repeat: [10, 1] }), doors = std({ map: door, emissiveMap: door, emissive: 0xffa040, emissiveIntensity: 0.4, roughness: 0.5 }), frieze = tx.tex(tx.coffer(), { repeat: [18, 1.6] }), upper = std({ map: frieze, roughness: 0.5 }), H = 6;
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Group(); w.rotation.y = (i * Math.PI) / 2; this.group.add(w);
      const flat = (h: number, y: number, m: THREE.Material) => { this.mesh(new THREE.PlaneGeometry(HALF * 2, h), m, 0, y, -HALF, w).castShadow = false; };
      flat(H, GROUND + H / 2, doors); flat(TOP - GROUND - H, (GROUND + H + TOP) / 2, upper);
      for (const y of [GROUND + H, GROUND + 0.2, TOP - 0.25]) { const p = new THREE.PlaneGeometry(HALF * 2, 0.3); this.mesh(p, this.gold, 0, y, -HALF + 0.03, w).castShadow = false; }
    }
    const lid = this.mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(Math.PI / 2), std({ map: tx.tex(tx.coffer(), { repeat: [20, 20] }), roughness: 0.55, emissive: 0x3a1208, emissiveIntensity: 0.6 }), 0, TOP, 0); lid.castShadow = false;
  }

  private columns() {
    const art = tx.tex(tx.dragonColumn()), shaft = std({ map: art, roughness: 0.3, metalness: 0.12 }), h = TOP - GROUND, R = 15.4;
    const body = new THREE.CylinderGeometry(0.46, 0.5, h, 28, 1, true).translate(0, h / 2, 0), foot = join([loft(smooth([[0, 0.8, 0.8], [0.12, 0.84, 0.84], [0.3, 0.72, 0.72], [0.42, 0.56, 0.56], [0.5, 0.52, 0.52]]), 24)]), ring = join([0.62, h - 1.5].map(y => loft([[y, 0.5, 0.5], [y + 0.03, 0.55, 0.55], [y + 0.18, 0.55, 0.55], [y + 0.21, 0.48, 0.48]], 24))), marble = std({ map: tx.tex(tx.stone('#cfc4ad', 1)), roughness: 0.4 });
    const spots: [number, number][] = [];
    for (let i = 0; i < 6; i++) { const u = -R + (i * 2 * R) / 5; spots.push([u, -R], [u, R]); if (i && i < 5) spots.push([-R, u], [R, u]); }
    for (const [x, z] of spots) {
      if (Math.abs(x) < 4 && z < 0) continue; // chừa chỗ ngai vàng
      const g = new THREE.Group(); g.position.set(x, GROUND, z); g.rotation.y = x * 1.7 + z; this.group.add(g); this.blockers.push({ o: g, x, z, r: 1.3 });
      this.mesh(body, shaft, 0, 0, 0, g); this.mesh(foot, marble, 0, 0, 0, g); this.mesh(ring, this.gold, 0, 0, 0, g);
    }
    // xà ngang nối đầu cột
    const beams: THREE.BufferGeometry[] = [], trims: THREE.BufferGeometry[] = [];
    for (const s of [-R, R]) { beams.push(new THREE.BoxGeometry(R * 2 + 1, 0.8, 0.5).translate(0, TOP - 1.1, s), new THREE.BoxGeometry(0.5, 0.8, R * 2 + 1).translate(s, TOP - 1.1, 0)); for (const y of [0.42, -0.42]) trims.push(new THREE.BoxGeometry(R * 2 + 1, 0.08, 0.56).translate(0, TOP - 1.1 + y, s), new THREE.BoxGeometry(0.56, 0.08, R * 2 + 1).translate(s, TOP - 1.1 + y, 0)); }
    for (const x of [-9, -3, 3, 9]) beams.push(new THREE.BoxGeometry(0.45, 0.6, R * 2).translate(x, TOP - 0.3, 0));
    this.mesh(join(beams), this.lacquer).castShadow = false; this.mesh(join(trims), this.gold).castShadow = false;
    // đèn lồng thả từ trần, dây dài ngắn so le
    const cords: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2, d = i % 2 ? 12.4 : 9.6, x = Math.cos(a) * d, z = Math.sin(a) * d, y = i % 2 ? 4.2 : 5.1; if (z < -7 && Math.abs(x) < 3.4) continue; for (const k of [0, 0.8]) this.lanternAt.push(new THREE.Vector3(x, y - k, z)); cords.push(link([x, y, z], [x, TOP, z], 0.014, 5)); }
    this.mesh(join(cords), std({ color: 0x5a1a10 })).castShadow = false; this.hangLanterns();
  }

  private throne() {
    const g = new THREE.Group(); g.position.set(0, GROUND, -16.9); this.group.add(g); this.blockers.push({ o: g, x: 0, z: -16.9, r: 4.2 }); // xe chạy vòng ngoài ở bán kính 13
    const marble = std({ map: tx.tex(tx.stone('#d6cbb4', 1), { repeat: [4, 1] }), roughness: 0.4 }), red = std({ color: 0x9c1c1c, roughness: 0.85 }), { gold, lacquer } = this;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, r = 0.03) => this.mesh(new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z, g);
    // bệ sáu bậc, thảm đỏ chạy lên tới ngai
    for (let i = 0; i < 6; i++) { box(9.4 - i * 0.9, 0.3, 5.6 - i * 0.5, 0, 0.15 + i * 0.3, 0, i % 2 ? marble : lacquer); box(1.9, 0.02, 5.62 - i * 0.5, 0, 0.31 + i * 0.3, 0, red, 0.005); box(1.9, 0.3, 0.02, 0, 0.16 + i * 0.3, 2.81 - i * 0.25, red, 0.005); }
    this.mesh(new THREE.PlaneGeometry(1.9, 7).rotateX(-Math.PI / 2), red, 0, 0.02, 6.2, g).castShadow = false;
    const Y = 1.8;
    // ngai: bệ, tay vịn, lưng tựa chạm rồng và mặt trời
    box(1.9, 0.5, 1.2, 0, Y + 0.25, -0.3, lacquer); box(2, 0.1, 1.3, 0, Y + 0.53, -0.3, gold); box(1.5, 0.12, 0.95, 0, Y + 0.6, -0.22, red);
    const back = new THREE.Shape(); back.moveTo(-0.9, 0); back.lineTo(-0.95, 1.2); back.quadraticCurveTo(-0.8, 1.7, -0.42, 1.72); back.quadraticCurveTo(-0.25, 2.15, 0, 2.2); back.quadraticCurveTo(0.25, 2.15, 0.42, 1.72); back.quadraticCurveTo(0.8, 1.7, 0.95, 1.2); back.lineTo(0.9, 0);
    this.mesh(new THREE.ExtrudeGeometry(back, { depth: 0.12, bevelSize: 0.03, bevelThickness: 0.03 }), gold, 0, Y + 0.55, -0.92, g);
    this.mesh(new RoundedBoxGeometry(1.45, 1.05, 0.03, 2, 0.01), std({ map: tx.tex(tx.paint(512, 384, c => { c.fillStyle = '#7d1414'; c.fillRect(0, 0, 512, 384); tx.dragon(c, u => [420 - u * 330, 130 + u * 90 + Math.sin(u * 13) * 74], 26, '#e6b03e', '#5c0f10'); })), roughness: 0.5 }), 0, Y + 1.2, -0.74, g);
    for (const s of [-1, 1]) this.mesh(join([link([s * 0.88, Y + 0.95, -0.85], [s * 0.88, Y + 0.95, 0.2], 0.06), place(new THREE.SphereGeometry(0.11, 14, 10).scale(1, 1, 1.3), s * 0.88, Y + 0.98, 0.28), link([s * 0.88, Y + 0.55, 0.2], [s * 0.88, Y + 0.95, 0.2], 0.045)]), gold, 0, 0, 0, g);
    // bửu tán: bốn trụ mảnh, tán vàng rủ tua
    for (const x of [-1.9, 1.9]) for (const z of [-1.3, 1.1]) this.mesh(join([link([x, Y, z], [x, Y + 4, z], 0.055), place(new THREE.SphereGeometry(0.12, 12, 8), x, Y + 0.1, z)]), gold, 0, 0, 0, g);
    box(4.5, 0.22, 3.1, 0, Y + 4.1, -0.1, gold); box(4, 0.3, 2.6, 0, Y + 4.34, -0.1, lacquer); box(3, 0.24, 1.9, 0, Y + 4.58, -0.1, gold);
    const fringe: THREE.BufferGeometry[] = []; for (let i = 0; i < 30; i++) for (const z of [-1.62, 1.42]) fringe.push(place(new THREE.ConeGeometry(0.06, 0.34, 6), -2.17 + i * 0.15, Y + 3.84, z, Math.PI)); this.mesh(join(fringe), red, 0, 0, 0, g);
    this.mesh(new RoundedBoxGeometry(4.6, 1.15, 0.14, 2, 0.04), std({ map: tx.tex(tx.plaque('ĐIỆN THÁI HÒA', '#7a1210')), roughness: 0.4 }), 0, 7.6, 1.3, g);
    // vua ngồi trên ngai
    const king = (geo: THREE.BufferGeometry, m: THREE.Material) => this.mesh(geo, m, 0, Y - 0.05, -0.22, g), silk = std({ color: 0xe2a81e, roughness: 0.45 }), skin = std({ color: 0xdcae88, roughness: 0.6 });
    king(join([SHIRT().scale(1.18, 1, 1.3), new RoundedBoxGeometry(0.62, 0.24, 0.62, 3, 0.1).translate(0, 0.8, 0.2), loft(smooth([[0, 0.36, 0.17, 0, 0.5], [0.4, 0.31, 0.15, 0, 0.47], [0.85, 0.27, 0.13, 0, 0.42]]), 18)]), silk);
    king(FACE(), skin); king(HAIR(), std({ color: 0x17120f })); king(place(new THREE.ConeGeometry(0.03, 0.2, 8), 0, 1.4, 0.1, Math.PI), std({ color: 0x1c1614 }));
    king(join([loft(smooth([[1.6, 0.1, 0.112], [1.61, 0.107, 0.12], [1.7, 0.1, 0.112], [1.77, 0.07, 0.08], [1.84, 0.01, 0.01]]), 20), ...[-1, 1].map(s => place(new THREE.SphereGeometry(1, 12, 8).scale(0.09, 0.03, 0.008), s * 0.17, 1.74, -0.05, 0, 0, s * 0.6)), new THREE.SphereGeometry(0.02, 10, 8).translate(0, 1.7, 0.115)]), gold);
    king(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 24).rotateX(Math.PI / 2).translate(0, 1.22, 0.165), std({ color: 0xb3221a, roughness: 0.5 }));
    // hai thị vệ cầm quạt lông
    for (const s of [-1, 1]) {
      const m = new THREE.Group(); m.position.set(s * 1.65, Y, -0.55); g.add(m); const blue = std({ color: 0x23507c, roughness: 0.8 });
      this.mesh(ROBE(), blue, 0, 0, 0, m); this.mesh(FACE(), skin, 0, 0, 0, m); this.mesh(HAIR(), std({ color: 0x17120f }), 0, 0, 0, m); this.mesh(loft([[1.6, 0.095, 0.106], [1.61, 0.1, 0.112], [1.7, 0.09, 0.1], [1.71, 0.01, 0.01]], 18), blue, 0, 0, 0, m);
      this.mesh(join([link([0, 0.7, 0.29], [-s * 0.3, 2.35, 0.1], 0.022)]), lacquer, 0, 0, 0, m);
      const fan = this.mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 36).rotateX(Math.PI / 2).scale(0.85, 1.15, 1), std({ map: tx.tex(tx.paint(128, 128, c => { c.fillStyle = '#e9d9a8'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#a33a1a'; for (let i = 0; i < 40; i++) { c.beginPath(); c.moveTo(64, 128); c.lineTo(i * 6.4 - 64, 0); c.stroke(); } })) }), -s * 0.38, 2.75, 0.06, m);
      this.moving.push(t => { fan.rotation.set(Math.sin(t * 1.1 + s) * 0.12, Math.sin(t * 1.1 + s) * 0.25, s * 0.18); });
    }
  }

  /** hạc đứng lưng rùa ở hai góc sau đài, đỉnh đồng hai bên bệ */
  private treasures() {
    const bronze = std({ color: 0x8a6032, metalness: 0.55, roughness: 0.62 });
    const crane = join([
      loft(smooth([[0, 0.5, 0.62], [0.1, 0.62, 0.78], [0.3, 0.52, 0.66], [0.46, 0.22, 0.3], [0.5, 0.02, 0.02]]), 24), place(new THREE.SphereGeometry(0.15, 14, 10).scale(1, 0.8, 1.4), 0, 0.24, 0.86), ...[-1, 1].flatMap(s => [0.45, -0.45].map(z => place(new THREE.SphereGeometry(0.15, 10, 8).scale(1.2, 0.55, 1), s * 0.55, 0.08, z))),
      link([-0.09, 0.45, 0], [-0.09, 1.5, 0], 0.028), link([0.09, 0.45, 0], [0.09, 1.5, 0], 0.028), place(new THREE.SphereGeometry(1, 22, 16).scale(0.24, 0.24, 0.42), 0, 1.72, -0.03, 0.35), ...[-1, 1].map(s => place(new THREE.SphereGeometry(1, 16, 10).scale(0.06, 0.2, 0.44), s * 0.2, 1.74, -0.14, 0.4)),
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.84, 0.24], [0, 2.12, 0.42], [0, 2.42, 0.3], [0, 2.66, 0.34]].map(p => new THREE.Vector3(...(p as [number, number, number])))), 20, 0.055, 10), place(new THREE.SphereGeometry(0.09, 14, 10).scale(0.85, 0.9, 1.15), 0, 2.71, 0.38), place(new THREE.ConeGeometry(0.03, 0.36, 8), 0, 2.68, 0.62, Math.PI / 2 + 0.12),
    ]);
    for (const s of [-1, 1]) {
      this.mesh(crane, bronze, s * 7.6, GROUND, -7.2).rotation.y = -s * 0.75;
      const x = s * 6.3, z = -13.9; this.mesh(join([loft(smooth([[0.55, 0.3, 0.3], [0.7, 0.52, 0.52], [1.05, 0.6, 0.6], [1.3, 0.5, 0.5], [1.36, 0.58, 0.58], [1.42, 0.56, 0.56], [1.3, 0.44, 0.44]]), 28), ...[0, 1, 2].map(i => link([Math.cos(i * 2.1) * 0.46, 0, Math.sin(i * 2.1) * 0.46], [Math.cos(i * 2.1) * 0.34, 0.72, Math.sin(i * 2.1) * 0.34], 0.07)), ...[-1, 1].map(k => place(new THREE.TorusGeometry(0.17, 0.035, 8, 20), k * 0.5, 1.56, 0))]), bronze, x, GROUND, z);
    }
  }

  /** trăm quan: áo thụng đủ phẩm, mũ cánh chuồn, tay cầm hốt */
  private court() {
    this.seat((x, z) => z < -6 && Math.abs(x) < 2.5);
    const who = this.all(), ranks = [[0x8c1c22, 0x7a1820], [0x1f4a7a, 0x25406e], [0x23604a, 0x5a2a66]];
    ranks.forEach((c, row) => this.wear(this.all(p => p.row === row), ROBE(), { roughness: 0.7 }, c));
    this.heads(who); this.wear(who, OFFICIAL_HAT(), { color: 0x151317, roughness: 0.4 });
    this.wear(who, join([new RoundedBoxGeometry(0.2, 0.17, 0.012, 2, 0.005).translate(0, 1.26, 0.122), loft([[0.9, 0.2, 0.15], [0.91, 0.215, 0.165], [0.95, 0.215, 0.165], [0.96, 0.2, 0.15]], 20)]), { color: 0xd9a63a, metalness: 0.55, roughness: 0.4 });
    this.wear(who, place(new RoundedBoxGeometry(0.055, 0.34, 0.012, 2, 0.005), 0, 1.27, 0.315, -0.12), { color: 0xf0e6cf, roughness: 0.4 });
  }
}

/** áo thụng dài chấm đất, tay rộng */
const ROBE = () => join([loft(smooth([[0, 0.27, 0.24], [0.02, 0.28, 0.25], [0.5, 0.225, 0.18], [0.92, 0.19, 0.14], [1.12, 0.2, 0.135], [1.29, 0.21, 0.125], [1.37, 0.13, 0.09], [1.4, 0.05, 0.05]]), 18), ...[-1, 1].flatMap(s => [link([s * 0.19, 1.29, 0], [s * 0.26, 1.05, 0.07], 0.068), link([s * 0.26, 1.04, 0.07], [s * 0.07, 1.1, 0.24], 0.07), place(new RoundedBoxGeometry(0.05, 0.42, 0.2, 2, 0.02), s * 0.13, 0.9, 0.2, 0, -s * 0.6)])]);
