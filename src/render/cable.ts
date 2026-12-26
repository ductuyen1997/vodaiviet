/** Nắp hầm điện dưới sàn đấu và sợi dây điện Thầy Bảy lôi lên. */
import * as THREE from 'three';
import { RING } from '../sim/sim';
import { link } from './shapes';
import { tex } from './textures';

const W = 0.6, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** mặt nắp sắt: gân chống trượt, viền vàng đen, tia sét cảnh báo */
function lidArt() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!;
  x.fillStyle = '#5b636b'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#7d868f'; x.lineWidth = 4; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const s = (i + j) % 2 ? 1 : -1; x.beginPath(); x.moveTo(i * 30 + 2, j * 30 + 8 - s * 6); x.lineTo(i * 30 + 16, j * 30 + 8 + s * 6); x.stroke(); }
  x.save(); x.beginPath(); x.rect(0, 0, 256, 256); x.rect(228, 28, -200, 200); x.clip('evenodd'); x.fillStyle = '#e8b51e'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#17161a'; for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(i * 36, 0); x.lineTo(i * 36 + 18, 0); x.lineTo(i * 36 + 274, 256); x.lineTo(i * 36 + 256, 256); x.fill(); } x.restore();
  x.fillStyle = '#e8b51e'; x.strokeStyle = '#17161a'; x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); x.moveTo(128, 52); x.lineTo(206, 190); x.lineTo(50, 190); x.closePath(); x.stroke(); x.fill();
  x.fillStyle = '#17161a'; x.beginPath(); x.moveTo(136, 82); x.lineTo(104, 142); x.lineTo(126, 142); x.lineTo(116, 180); x.lineTo(152, 126); x.lineTo(130, 126); x.closePath(); x.fill();
  return c;
}
/** lòng hầm: vách tối dần, ánh xanh leo lét dưới đáy */
function pitArt() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = '#26211f'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#3a3431'; x.fillRect(0, 0, 128, 26);
  const g = x.createRadialGradient(64, 74, 4, 64, 74, 56); g.addColorStop(0, '#2f7fd0'); g.addColorStop(0.35, '#0f2a4a'); g.addColorStop(1, '#050507'); x.fillStyle = g; x.fillRect(12, 26, 104, 92);
  return c;
}

export class Cable {
  readonly root = new THREE.Group();
  /** đầu dây đang có điện, tính lại mỗi khung hình */
  readonly tip = V();
  private hatch = new THREE.Group();
  private lid = new THREE.Group();
  private prod = new THREE.Group();
  private tube: THREE.Mesh;
  private open = 0;
  private hole = V();

  constructor() {
    const steel = new THREE.MeshStandardMaterial({ color: 0x4a5158, metalness: 0.7, roughness: 0.45 }), copper = new THREE.MeshStandardMaterial({ color: 0xe08a45, metalness: 0.85, roughness: 0.3 }), rubber = new THREE.MeshStandardMaterial({ color: 0x17161a, roughness: 0.6 }), grip = new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.55 });
    const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    put(this.hatch, new THREE.PlaneGeometry(W, W).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(pitArt()) }), 0, 0.012).castShadow = false;
    for (const s of [-1, 1]) { put(this.hatch, new THREE.BoxGeometry(W + 0.08, 0.03, 0.04), steel, 0, 0.015, s * (W / 2 + 0.02)); put(this.hatch, new THREE.BoxGeometry(0.04, 0.03, W + 0.08), steel, s * (W / 2 + 0.02), 0.015, 0); }
    // bản lề ở phía sau, nắp ngả ra sau nên máy quay vẫn thấy miệng hầm
    this.lid.position.set(-W / 2, 0.03, 0); this.hatch.add(this.lid);
    const top = new THREE.MeshStandardMaterial({ map: tex(lidArt()), metalness: 0.35, roughness: 0.5 }); put(this.lid, new THREE.BoxGeometry(W, 0.025, W), [steel, steel, top, steel, steel, steel], W / 2, 0.01, 0);
    put(this.lid, new THREE.TorusGeometry(0.04, 0.008, 8, 18, Math.PI), steel, W - 0.08, 0.02, 0);
    put(this.prod, new THREE.CylinderGeometry(0.024, 0.02, 0.16, 14).rotateX(Math.PI / 2), grip, 0, 0, 0.02);
    for (const s of [-1, 1]) { put(this.prod, link([s * 0.008, 0, 0.09], [s * 0.03, 0, 0.15], 0.007, 8), copper); put(this.prod, link([s * 0.03, 0, 0.15], [s * 0.024, 0, 0.24], 0.006, 8), copper); }
    this.tube = put(this.root, new THREE.BufferGeometry(), rubber) as THREE.Mesh; this.tube.frustumCulled = false;
    this.root.add(this.hatch, this.prod); this.root.visible = false;
  }

  /** đặt nắp hầm bên tay phải, chếch trước mặt Thầy; sát mép đài thì nhích vào */
  place(x: number, z: number, face: number) {
    const s = Math.sin(face), c = Math.cos(face), k = (v: number) => Math.max(-RING + 0.4, Math.min(RING - 0.4, v)), lx = -0.5, lz = 0.42;
    this.hatch.position.set(k(x + lx * c + lz * s), 0, k(z - lx * s + lz * c)); this.hatch.rotation.y = face - 1.05; this.hole.copy(this.hatch.position).setY(-0.05);
  }

  /** open: nắp nên mở hay đóng; out 0..1: dây lôi ra tới tay; target: chỗ đang dí vào, null là chĩa theo hướng mặt */
  update(open: boolean, out: number, near: THREE.Vector3, far: THREE.Vector3, face: number, target: THREE.Vector3 | null, k: number) {
    this.open += ((open ? 1 : 0) - this.open) * (1 - Math.pow(open ? 0.72 : 0.8, k)); if (!open && this.open < 0.01) this.open = 0;
    this.root.visible = open || this.open > 0; if (!this.root.visible) return;
    this.lid.rotation.z = this.open * 1.95;
    this.tube.visible = this.prod.visible = out > 0; if (out <= 0) return;
    const hand = near.clone().lerp(this.hole, 1 - out), dir = target ? target.clone().sub(hand).normalize() : V(Math.sin(face), -0.1, Math.cos(face)).normalize();
    this.prod.position.copy(hand); this.prod.lookAt(this.tip.copy(hand).add(dir)); this.tip.copy(hand).addScaledVector(dir, 0.24);
    // dây từ miệng hầm vồng lên, chùng xuống rồi qua tay sau tới tay trước
    const mid = far.clone().lerp(this.hole, 1 - out), up = this.hole.clone().lerp(mid, 0.12); up.y = 0.22 * out;
    const sag = this.hole.clone().lerp(mid, 0.62); sag.y = Math.max(0.05, mid.y * 0.42);
    const pts = [this.hole, up, sag, mid, hand.clone().addScaledVector(dir, -0.05)];
    this.tube.geometry.dispose(); this.tube.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 40, 0.015, 8);
  }
}
