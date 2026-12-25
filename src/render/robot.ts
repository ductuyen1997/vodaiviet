/** Đồ nghề của Anh IT: bàn phím cơ, màn hình gõ mật mã, và con robot cầm súng. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BOT, type Bot } from '../sim/sim';
import { join, link, loft } from './shapes';
import { tex } from './textures';

// ---------- bàn phím ----------
const U = 0.032, COLS = 16, ROWS = 6, BACK = -0.09;
/** đầu xa của bàn phím cách nắm tay bao xa */
export const BOARD_TIP = BACK + COLS * U + 0.012;
/** các hàng phím từ trên xuống: [chữ, rộng mấy ô, nhóm màu]; ô trống thì chữ rỗng */
const LAYOUT: [string, number, number][][] = [
  [['Esc', 1, 2], ['', 1, -1], ...['F1', 'F2', 'F3', 'F4'].map((k): [string, number, number] => [k, 1, 0]), ...['F5', 'F6', 'F7', 'F8'].map((k): [string, number, number] => [k, 1, 1]), ...['F9', 'F10', 'F11', 'F12'].map((k): [string, number, number] => [k, 1, 0]), ['Prt', 1, 1], ['Del', 1, 2]],
  [...'`1234567890-='.split('').map((k): [string, number, number] => [k, 1, 0]), ['⌫', 2, 1], ['Home', 1, 1]],
  [['Tab', 1.5, 1], ...'QWERTYUIOP[]'.split('').map((k): [string, number, number] => [k, 1, 0]), ['\\', 1.5, 1], ['PgUp', 1, 1]],
  [['Caps', 1.75, 1], ...'ASDFGHJKL;\''.split('').map((k): [string, number, number] => [k, 1, 0]), ['Enter', 2.25, 2], ['PgDn', 1, 1]],
  [['Shift', 2.25, 1], ...'ZXCVBNM,./'.split('').map((k): [string, number, number] => [k, 1, 0]), ['Shift', 1.75, 1], ['↑', 1, 2], ['End', 1, 1]],
  [['Ctrl', 1.25, 1], ['Alt', 1.25, 1], ['', 1.25, 1], ['', 6.25, 0], ['Alt', 1.5, 1], ['Ctrl', 1.5, 1], ['←', 1, 2], ['↓', 1, 2], ['→', 1, 2]],
];
const CAPS = ['#ece7da', '#5d6b7c', '#e8662c'];

/** bàn phím cơ: tay nắm ở gốc tọa độ, thân dài theo +y, mặt phím quay về +z, hàng phím số ở phía +x */
export function buildBoard() {
  const g = new THREE.Group(), W = ROWS * U, L = COLS * U, px = 64;
  const canvas = (lit: boolean) => {
    const c = document.createElement('canvas'); c.width = COLS * px; c.height = ROWS * px;
    const x = c.getContext('2d')!; x.fillStyle = lit ? '#000' : '#14161b'; x.fillRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.textBaseline = 'middle';
    LAYOUT.forEach((row, r) => { let at = 0; for (const [k, w, tone] of row) {
      if (tone >= 0) {
        if (!lit) { x.fillStyle = CAPS[tone]; x.fillRect(at * px, r * px, w * px, px); }
        x.fillStyle = lit ? `hsl(${(at / COLS) * 300}, 90%, 45%)` : tone ? '#fff' : '#22252c';
        x.font = `700 ${k.length > 2 ? 17 : 27}px "Be Vietnam Pro", sans-serif`; x.fillText(k, (at + w / 2) * px, (r + 0.47) * px);
      }
      at += w;
    } });
    return c;
  };
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const body = new THREE.MeshPhysicalMaterial({ color: 0x23272f, roughness: 0.35, metalness: 0.5, clearcoat: 0.5 });
  mesh(new RoundedBoxGeometry(W + 0.022, L + 0.022, 0.022, 3, 0.007).translate(0, BACK + L / 2, -0.004), body);
  // mặt lưng dán nhãn, bốn chân cao su
  const back = document.createElement('canvas'); back.width = 512; back.height = 192;
  const b = back.getContext('2d')!; b.fillStyle = '#e8662c'; b.fillRect(0, 0, 512, 192); b.fillStyle = '#fff'; b.textAlign = 'center'; b.font = '58px Bungee, sans-serif'; b.fillText('BÌNH THIÊN HẠ', 256, 92, 470); b.font = '700 30px "Be Vietnam Pro", sans-serif'; b.fillText('BÀN PHÍM CƠ CỦA ANH IT', 256, 146, 450);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.112).rotateZ(-Math.PI / 2).rotateY(Math.PI).translate(0, BACK + L / 2, -0.0156), new THREE.MeshStandardMaterial({ map: tex(back), roughness: 0.5 })); g.add(label);
  mesh(join([-1, 1].flatMap(i => [-1, 1].map(k => new THREE.CylinderGeometry(0.008, 0.008, 0.005, 12).rotateX(Math.PI / 2).translate(i * W * 0.4, BACK + L / 2 + k * L * 0.44, -0.016)))), new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.9 }));
  // đèn nền bảy màu lọt qua khe phím
  const glow = new THREE.PlaneGeometry(W, L, 1, 16), col = new Float32Array(glow.attributes.position.count * 3), c = new THREE.Color();
  for (let i = 0; i < glow.attributes.position.count; i++) { c.setHSL(((glow.attributes.position.getY(i) / L + 0.5) * 0.85), 1, 0.5); col.set([c.r * 1.5, c.g * 1.5, c.b * 1.5], i * 3); }
  glow.setAttribute('color', new THREE.BufferAttribute(col, 3)); glow.translate(0, BACK + L / 2, 0.0078);
  const lamp = new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true })); g.add(lamp);
  const caps: THREE.BufferGeometry[] = [];
  LAYOUT.forEach((row, r) => { let at = 0; for (const [, w, tone] of row) {
    if (tone >= 0) {
      const cap = new RoundedBoxGeometry(U - 0.005, w * U - 0.005, 0.014, 1, 0.003).toNonIndexed(), p = cap.attributes.position, uv = cap.attributes.uv;
      // nhìn từ người gõ: bên phải là −y, phía trước là +x; mặt trên lấy đúng ô của phím trong ảnh
      const cx = W / 2 - (r + 0.5) * U, cy = BACK + L - (at + w / 2) * U;
      for (let i = 0; i < p.count; i++) {
        const k = p.getZ(i) > 0 ? 0.86 : 1; p.setXYZ(i, p.getX(i) * k + cx, p.getY(i) * (1 - (1 - k) / w) + cy, p.getZ(i) + 0.0155);
        uv.setXY(i, (BACK + L - p.getY(i)) / L, 0.5 + p.getX(i) / W);
      }
      caps.push(cap);
    }
    at += w;
  } });
  mesh(join(caps), new THREE.MeshStandardMaterial({ map: tex(canvas(false)), emissiveMap: tex(canvas(true)), emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.55 }));
  return g;
}

/** dây cáp xoắn với đầu cắm USB, treo ở (0,0,0) thả xuống −y */
export function buildCable() {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 150; i++) { const u = i / 150, coil = u > 0.12 && u < 0.62 ? 0.011 : 0.002, a = u * 95; pts.push(new THREE.Vector3(Math.cos(a) * coil, -u * 0.34, Math.sin(a) * coil)); }
  const wire = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.0035, 5);
  const g = new THREE.Group(), dark = new THREE.Mesh(join([wire, new RoundedBoxGeometry(0.018, 0.03, 0.01, 1, 0.003).translate(0, -0.352, 0)]), new THREE.MeshStandardMaterial({ color: 0xe8662c, roughness: 0.6 }));
  const plug = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.005).translate(0, -0.375, 0), new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.3 }));
  dark.castShadow = true; g.add(dark, plug);
  return g;
}

// ---------- màn hình ảo ----------
const CODE = ['$ ssh anh-it@thien-ha', 'password: ', '> import robot', '> robot.sung = true', '> robot.dan = VO_HAN', '> robot.goi(ngay)', '> dang ket noi ve tinh…'];
/** màn hình xanh hiện chữ theo từng nhịp gõ */
export class Terminal {
  private cv = document.createElement('canvas');
  private map: THREE.CanvasTexture;
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private shown = '';
  constructor() {
    this.cv.width = 640; this.cv.height = 400; this.map = new THREE.CanvasTexture(this.cv); this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.mesh.visible = false; this.draw(0, false);
  }
  /** u: đã gõ được bao nhiêu phần */
  draw(u: number, ok: boolean) {
    const all = CODE.map((l, i) => (i === 1 ? l + '•'.repeat(12) : l)).join('\n'), n = Math.round(u * all.length), key = n + String(ok);
    if (key === this.shown) return; this.shown = key;
    const c = this.cv.getContext('2d')!; c.clearRect(0, 0, 640, 400);
    c.fillStyle = 'rgba(4,22,16,.84)'; c.fillRect(0, 0, 640, 400); c.strokeStyle = '#46ffa0'; c.lineWidth = 5; c.strokeRect(3, 3, 634, 394);
    c.fillStyle = '#46ffa0'; c.fillRect(0, 0, 640, 40); c.fillStyle = '#04160f'; c.font = '700 22px ui-monospace, Menlo, monospace'; c.fillText('TERMINAL — goi_robot.sh', 16, 28);
    if (ok) { c.fillStyle = '#46ffa0'; c.textAlign = 'center'; c.font = '66px Bungee, sans-serif'; c.fillText('ĐÚNG MẬT MÃ', 320, 210, 600); c.font = '700 34px "Be Vietnam Pro", sans-serif'; c.fillText('Robot đang tới!', 320, 280); c.textAlign = 'left'; }
    else { c.fillStyle = '#8dffc6'; c.font = '700 29px ui-monospace, Menlo, monospace'; (all.slice(0, n) + '█').split('\n').forEach((l, i) => c.fillText(l, 24, 84 + i * 45)); }
    this.map.needsUpdate = true;
  }
}

// ---------- robot ----------
const std = (color: number, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, ...o });
const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z);
const tube = (r: number, len: number) => new THREE.CylinderGeometry(r, r, len, 20);
const THIGH = 0.4, SHIN = 0.42, HIP = 0.88;

export class Robot {
  readonly root = new THREE.Group();
  /** phần trên hông, nhún xuống khi chạm đất */
  private torso = new THREE.Group();
  private head = new THREE.Group();
  /** hai tay và khẩu súng xoay cùng nhau quanh vai */
  private guns = new THREE.Group();
  private barrels = new THREE.Group();
  private legs: { upper: THREE.Group; lower: THREE.Group; foot: THREE.Group; s: number }[] = [];
  private flames: THREE.Mesh[] = [];
  private blast: THREE.Mesh;
  private eye: THREE.MeshBasicMaterial;
  private kick = 0;

  constructor() {
    const white = std(0xe9ecef), orange = std(0xe8662c), dark = std(0x2a2f38, { roughness: 0.5, metalness: 0.6 }), steel = std(0x9aa3ad, { metalness: 0.9, roughness: 0.28 });
    this.eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 1.3) });
    const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    this.root.add(this.torso);
    // hông, bụng, ngực
    add(this.torso, join([box(0.3, 0.15, 0.24, 0, 0, 0, 0.04), tube(0.095, 0.2).translate(0, 0.13, 0)]), dark);
    add(this.torso, join([box(0.52, 0.36, 0.34, 0, 0.42, 0, 0.07), box(0.36, 0.1, 0.28, 0, 0.23, 0, 0.03)]), white);
    add(this.torso, join([box(0.3, 0.2, 0.05, 0, 0.45, 0.165, 0.02), box(0.18, 0.09, 0.27, 0, 0.0, 0, 0.02)]), orange);
    add(this.torso, tube(0.045, 0.03).rotateX(Math.PI / 2).translate(0, 0.45, 0.2), this.eye);
    // ba lô phản lực
    add(this.torso, join([box(0.34, 0.32, 0.12, 0, 0.42, -0.21, 0.03), ...[-1, 1].map(s => loft([[0.2, 0.06, 0.06], [0.1, 0.065, 0.065], [0.04, 0.085, 0.085]], 18).translate(s * 0.12, 0.02, -0.25))]), dark);
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 14, 1, true).rotateX(Math.PI).translate(0, -0.3, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.5, 0.5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      f.position.set(s * 0.12, 0.06, -0.25); this.torso.add(f); this.flames.push(f);
    }
    // đầu: mặt kính đen với hai mắt sáng, hai ăng-ten
    this.head.position.set(0, 0.68, 0.02); this.torso.add(this.head);
    add(this.head, join([box(0.26, 0.21, 0.24, 0, 0.09, 0, 0.06), tube(0.05, 0.1).translate(0, -0.04, 0)]), white);
    add(this.head, box(0.21, 0.11, 0.03, 0, 0.1, 0.115, 0.014), std(0x0b0f14, { roughness: 0.1 }));
    add(this.head, join([-1, 1].map(s => box(0.05, 0.028, 0.012, s * 0.048, 0.104, 0.131, 0.005))), this.eye);
    add(this.head, join([-1, 1].flatMap(s => [tube(0.035, 0.03).rotateZ(Math.PI / 2).translate(s * 0.14, 0.09, 0), link([s * 0.145, 0.1, 0], [s * 0.165, 0.27, -0.03], 0.006)])), orange);
    // vai, tay và súng máy sáu nòng
    this.guns.position.set(0, 0.5, 0); this.torso.add(this.guns);
    add(this.guns, join([-1, 1].map(s => new THREE.SphereGeometry(0.115, 24, 16).translate(s * 0.33, 0.02, 0))), orange);
    const R: [number, number, number] = [-0.33, 0, 0], RE: [number, number, number] = [-0.42, -0.24, 0.02], RH: [number, number, number] = [-0.16, -0.2, 0.24], L: [number, number, number] = [0.33, 0, 0], LE: [number, number, number] = [0.36, -0.2, 0.2], LH: [number, number, number] = [0.0, -0.12, 0.5];
    add(this.guns, join([link(R, RE, 0.045, 12), link(L, LE, 0.045, 12)]), dark); add(this.guns, join([link(RE, RH, 0.06, 14), link(LE, LH, 0.06, 14)]), white);
    add(this.guns, join([new THREE.SphereGeometry(0.062, 16, 12).translate(...RE), new THREE.SphereGeometry(0.062, 16, 12).translate(...LE), new THREE.SphereGeometry(0.06, 16, 12).translate(...RH), new THREE.SphereGeometry(0.06, 16, 12).translate(...LH)]), dark);
    add(this.guns, join([box(0.13, 0.15, 0.36, -0.1, -0.12, 0.34, 0.025), box(0.03, 0.05, 0.2, -0.1, -0.02, 0.32, 0.01)]), dark);
    add(this.guns, join([tube(0.085, 0.12).rotateX(Math.PI / 2).translate(-0.19, -0.2, 0.34), box(0.135, 0.03, 0.2, -0.1, -0.1, 0.34, 0.01)]), orange); // hộp đạn
    this.barrels.position.set(-0.1, -0.12, 0.52); this.guns.add(this.barrels);
    add(this.barrels, join([...Array.from({ length: 6 }, (_, i) => tube(0.013, 0.46).rotateX(Math.PI / 2).translate(Math.cos(i * 1.047) * 0.036, Math.sin(i * 1.047) * 0.036, 0.23)), ...[0.06, 0.26, 0.42].map(z => tube(0.056, 0.025).rotateX(Math.PI / 2).translate(0, 0, z))]), steel);
    this.blast = new THREE.Mesh(join([0, 1, 2].map(i => new THREE.PlaneGeometry(0.16, 0.5).translate(0, 0.2, 0).rotateX(Math.PI / 2).rotateZ(i * 1.047))), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 0.9), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.blast.position.set(-0.1, -0.12, 0.98); this.guns.add(this.blast);
    // chân
    for (const s of [-1, 1]) {
      const upper = new THREE.Group(), lower = new THREE.Group(), foot = new THREE.Group();
      add(upper, join([link([0, 0, 0], [0, -THIGH, 0], 0.05, 12), new THREE.SphereGeometry(0.075, 18, 12)]), dark); add(upper, box(0.15, 0.24, 0.17, 0, -0.19, 0.01, 0.04), white);
      add(lower, join([link([0, 0, 0], [0, -SHIN, 0], 0.045, 12), tube(0.07, 0.15).rotateZ(Math.PI / 2)]), dark); add(lower, box(0.16, 0.28, 0.18, 0, -0.23, 0.01, 0.045), white); add(lower, box(0.09, 0.14, 0.04, 0, -0.08, 0.09, 0.015), orange);
      add(foot, box(0.17, 0.08, 0.32, 0, -0.02, 0.05, 0.03), dark); add(foot, box(0.13, 0.05, 0.16, 0, 0.035, 0.1, 0.02), orange);
      this.root.add(upper, lower, foot); this.legs.push({ upper, lower, foot, s });
    }
  }

  /** đầu nòng súng trong thế giới */
  muzzle(out: THREE.Vector3) { this.guns.updateWorldMatrix(true, false); return this.guns.localToWorld(out.set(-0.1, -0.12, 0.98)); }

  update(q: Bot, frame: number, advance: number) {
    const S = THREE.MathUtils.smoothstep, air = q.y > 0.02, t = q.t;
    this.root.position.set(q.x, q.y, q.z); this.root.rotation.y = q.face;
    // chạm đất thì khuỵu gối rồi đứng thẳng dậy; sắp bay thì nhún lấy đà
    const land = q.phase === 'drop' && t >= BOT.fall ? Math.sin(Math.min(1, (t - BOT.fall) / 26) * Math.PI) : 0, crouch = q.phase === 'leave' && t < 24 ? Math.sin((t / 24) * Math.PI) * 0.6 : 0;
    const firing = q.phase === 'fire' && t <= BOT.beat * BOT.shots, shot = firing && (t - 1) % BOT.beat < 2;
    this.kick += ((shot ? 1 : 0) - this.kick) * Math.min(1, 0.6 * advance);
    const hip = HIP - land * 0.3 - crouch * 0.24 - (q.phase === 'aim' || q.phase === 'fire' ? 0.05 : 0), stance = air ? 0.05 : 0.17;
    this.torso.position.set(0, hip, -this.kick * 0.025); this.torso.rotation.x = land * 0.35 + (q.phase === 'fire' ? 0.08 : 0) - (air && q.phase === 'leave' ? 0.08 : 0);
    const up = q.phase === 'aim' ? S(t, 0, 20) : q.phase === 'fire' ? 1 : q.phase === 'leave' ? 1 - S(t, 0, 18) : 0;
    this.guns.rotation.x = 0.75 * (1 - up) - this.torso.rotation.x * up - this.kick * 0.05 + (up === 1 ? 0.03 : 0); this.guns.position.z = -this.kick * 0.035;
    this.head.rotation.set(-this.torso.rotation.x, q.phase === 'drop' && t > BOT.fall + 14 ? Math.sin((t - BOT.fall - 14) * 0.22) * 0.5 : 0, 0);
    if (firing || (q.phase === 'aim' && t > BOT.lock)) this.barrels.rotation.z += 0.55 * advance;
    this.blast.visible = shot; this.blast.rotation.z = frame * 1.7; this.blast.scale.setScalar(0.8 + ((frame * 7) % 5) * 0.12);
    const jets = q.phase === 'drop' ? t < BOT.fall : q.phase === 'leave' && t > 14;
    for (const f of this.flames) { f.visible = jets; f.scale.set(1, 0.8 + ((frame * 13) % 7) * 0.08, 1); }
    const hot = q.phase === 'aim' || q.phase === 'fire'; this.eye.color.setRGB(hot ? 3 : 0.4, hot ? 0.35 : 2.2, hot ? 0.2 : 1.3);
    // chân: từ hông tới bàn chân, gối đưa ra trước
    for (const l of this.legs) {
      const fx = l.s * (0.13 + stance * 0.35), fz = air ? -0.12 : l.s * stance * 0.9, fy = air ? 0.1 : 0.06, hx = l.s * 0.12, dy = hip - 0.02 - fy, dz = fz, dx = fx - hx, d = Math.min(THIGH + SHIN - 0.003, Math.hypot(dx, dy, dz));
      const a = Math.acos(Math.min(1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d))), tilt = Math.atan2(dz, dy), side = Math.atan2(dx, dy);
      l.upper.position.set(hx, hip - 0.02, 0); l.upper.rotation.set(-(tilt + a), 0, side, 'ZXY');
      l.upper.updateMatrix(); const knee = new THREE.Vector3(0, -THIGH, 0).applyMatrix4(l.upper.matrix); l.lower.position.copy(knee);
      const b = Math.asin(Math.min(1, (THIGH * Math.sin(a)) / SHIN)); l.lower.rotation.set(b - tilt, 0, side, 'ZXY');
      l.lower.updateMatrix(); l.foot.position.copy(new THREE.Vector3(0, -SHIN, 0).applyMatrix4(l.lower.matrix)); l.foot.rotation.set(air ? 0.5 : 0, l.s * 0.18, 0);
    }
  }
}
