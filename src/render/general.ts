/** Đồ của Tướng Quân: đại đao, mũ trụ, giáp vảy, hộ vai, áo choàng. */
import * as THREE from 'three';
import { join, link, loft, smooth } from './shapes';
import { paint } from './textures';

/** mũi đao cách tay cầm bao xa */
export const GLAIVE_TIP = 1.52;
export function buildGlaive() {
  const g = new THREE.Group(), put = (geo: THREE.BufferGeometry, o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(o)); m.castShadow = true; g.add(m); };
  const Y = 1.0;
  put(loft([[-0.6, 0.004, 0.004], [-0.596, 0.0165, 0.0165], [Y - 0.03, 0.0155, 0.0155], [Y, 0.012, 0.012]], 14), { color: 0x7a1712, roughness: 0.4 });
  put(join([loft([[-0.7, 0.002, 0.002], [-0.64, 0.014, 0.014], [-0.6, 0.022, 0.022], [-0.575, 0.018, 0.018]], 12), ...[-0.2, 0.22, 0.62].map(y => loft([[y - 0.016, 0.0165, 0.0165], [y - 0.012, 0.021, 0.021], [y + 0.012, 0.021, 0.021], [y + 0.016, 0.0165, 0.0165]], 14)),
    loft(smooth([[Y - 0.07, 0.016, 0.016], [Y - 0.035, 0.03, 0.026], [Y, 0.02, 0.04], [Y + 0.03, 0.008, 0.03]]), 14)]), { color: 0xe2ac3a, metalness: 0.9, roughness: 0.26 });
  // lưỡi: sống dày có mấu móc, bụng cong lớn, mũi hất ra sau
  const s = new THREE.Shape(); s.moveTo(-0.022, Y); s.lineTo(-0.034, Y + 0.12); s.lineTo(-0.078, Y + 0.15); s.lineTo(-0.036, Y + 0.2); s.quadraticCurveTo(-0.03, Y + 0.37, -0.066, GLAIVE_TIP); s.quadraticCurveTo(0.052, Y + 0.44, 0.092, Y + 0.24); s.quadraticCurveTo(0.11, Y + 0.1, 0.026, Y); s.closePath();
  put(new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.008, bevelSegments: 2, curveSegments: 18 }).translate(0, 0, -0.0015).rotateY(-Math.PI / 2), { color: 0xe6ecf0, metalness: 0.95, roughness: 0.15 });
  put(join(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return link([Math.sin(a) * 0.016, Y - 0.07, Math.cos(a) * 0.016], [Math.sin(a) * 0.036, Y - 0.17 - (i % 3) * 0.012, Math.cos(a) * 0.036], 0.0075, 5); })), { color: 0xc41f18, roughness: 0.8 });
  return g;
}

/** giáp vảy: từng hàng vảy đồng chồng nhau trên nền da */
export const scales = (metal: string, ground: string) => paint(1024, 512, (c, w, h) => {
  c.fillStyle = ground; c.fillRect(0, 0, w, h); const sw = 32, sh = 30;
  for (let r = Math.ceil(h / sh); r >= -1; r--) for (let i = -1; i <= w / sw; i++) {
    const x = i * sw + (r % 2 ? sw / 2 : 0), y = r * sh, g = c.createLinearGradient(0, y, 0, y + sh * 1.5); g.addColorStop(0, metal); g.addColorStop(0.55, metal); g.addColorStop(1, '#fff0c0');
    c.fillStyle = 'rgba(20,6,2,.75)'; c.beginPath(); c.ellipse(x + sw / 2, y + sh * 0.76, sw * 0.52, sh * 0.8, 0, 0, 7); c.fill();
    c.fillStyle = g; c.beginPath(); c.ellipse(x + sw / 2, y + sh * 0.62, sw * 0.46, sh * 0.74, 0, 0, 7); c.fill(); c.fillStyle = '#5a1a12'; c.beginPath(); c.arc(x + sw / 2, y + sh * 0.86, 2.6, 0, 7); c.fill();
  }
});

/** thân giáp (theo thân trên), cổ giáp, hộ tâm kính */
export const cuirass = () => loft(smooth([[0.055, 0.172, 0.128], [0.06, 0.182, 0.138], [0.14, 0.177, 0.135], [0.22, 0.188, 0.142], [0.32, 0.206, 0.15], [0.41, 0.21, 0.146], [0.47, 0.188, 0.132], [0.51, 0.15, 0.114], [0.515, 0.13, 0.1]]), 48);
export const chestGold = () => join([
  ...[-1, 1].map(k => new THREE.CylinderGeometry(0.047, 0.05, 0.014, 28).rotateX(Math.PI / 2).rotateY(k * 0.42).translate(k * 0.074, 0.18, 0.138)), ...[-1, 1].map(k => new THREE.TorusGeometry(0.05, 0.006, 8, 28).rotateY(k * 0.42).translate(k * 0.075, 0.18, 0.142)),
  loft([[0.302, 0.128, 0.1], [0.305, 0.137, 0.11], [0.325, 0.122, 0.1], [0.345, 0.1, 0.09], [0.348, 0.09, 0.08]], 40),
]);
/** đai lưng bản to, mặt đai hình đầu hổ */
export const lionBelt = () => join([loft([[0.056, 0.17, 0.126], [0.062, 0.186, 0.142], [0.112, 0.184, 0.14], [0.118, 0.168, 0.124]], 48), new THREE.SphereGeometry(1, 22, 16).scale(0.044, 0.042, 0.022).translate(0, 0.088, 0.142),
  ...[-1, 1].flatMap(k => [new THREE.SphereGeometry(0.0125, 10, 8).translate(k * 0.036, 0.122, 0.143), new THREE.SphereGeometry(0.0085, 10, 8).translate(k * 0.017, 0.098, 0.163)]), new THREE.TorusGeometry(0.017, 0.0045, 6, 16, Math.PI).rotateZ(Math.PI).translate(0, 0.082, 0.163)]);
/** hộ vai ba lớp úp lên bắp tay, đầu vai nhô */
export const pauldron = () => join([0, 1, 2].map(i => loft([[0.066 - i * 0.052, 0.03 + i * 0.03, 0.036 + i * 0.026], [0.052 - i * 0.052, 0.066 + i * 0.012, 0.074 + i * 0.008], [-0.012 - i * 0.052, 0.089 + i * 0.002, 0.095], [-0.03 - i * 0.052, 0.092 + i * 0.002, 0.098], [-0.034 - i * 0.052, 0.084, 0.09]], 26)));
/** mũ trụ chỏm nhọn, vành, diềm che gáy, tai mũ */
export const helmet = () => join([
  loft(smooth([[0.148, 0.095, 0.115, 0, 0.002], [0.19, 0.094, 0.113, 0, 0], [0.235, 0.074, 0.088, 0, -0.004], [0.268, 0.036, 0.042, 0, -0.006], [0.29, 0.014, 0.014, 0, -0.006], [0.33, 0.008, 0.008, 0, -0.006], [0.352, 0.002, 0.002, 0, -0.006]]), 40),
]);
export const helmetGold = () => join([
  loft([[0.138, 0.094, 0.114, 0, 0.002], [0.141, 0.102, 0.123, 0, 0.002], [0.163, 0.101, 0.122, 0, 0.002], [0.167, 0.093, 0.112, 0, 0.002]], 40), new THREE.SphereGeometry(0.017, 14, 10).translate(0, 0.297, -0.006),
  // trước trán: mặt trời và hai cánh
  new THREE.CylinderGeometry(0.021, 0.021, 0.008, 22).rotateX(Math.PI / 2).translate(0, 0.186, 0.12), ...[-1, 1].flatMap(k => [link([k * 0.022, 0.18, 0.12], [k * 0.056, 0.2, 0.106], 0.006, 6), link([k * 0.056, 0.2, 0.106], [k * 0.076, 0.238, 0.09], 0.004, 6)]),
]);
export const neckGuard = () => { const g = loft([[0.15, 0.098, 0.116], [0.1, 0.106, 0.122], [0.04, 0.122, 0.136], [0.036, 0.12, 0.134]], 40), i = g.index!, p = g.attributes.position, keep: number[] = []; for (let k = 0; k < i.count; k += 3) { const t = [0, 1, 2].map(q => i.getX(k + q)); if (t.every(q => p.getZ(q) < 0.035)) keep.push(...t); } g.setIndex(keep); g.computeVertexNormals(); return g; };
/** chòm lông đỏ trên chỏm mũ */
export const plume = () => loft(smooth([[0.02, 0.006, 0.006], [0, 0.022, 0.016], [-0.07, 0.034, 0.022, 0, -0.02], [-0.17, 0.028, 0.018, 0, -0.03], [-0.26, 0.003, 0.003, 0, -0.03]]), 16);
/** râu ba chòm: ria và râu cằm dài tới ngực */
export const beard = () => join([loft(smooth([[0.03, 0.03, 0.012, 0, 0.082], [0.008, 0.038, 0.024, 0, 0.077], [-0.035, 0.03, 0.02, 0, 0.087], [-0.085, 0.018, 0.012, 0, 0.098], [-0.12, 0.002, 0.002, 0, 0.104]]), 20),
  ...[-1, 1].flatMap(k => [link([k * 0.004, 0.0545, 0.108], [k * 0.028, 0.047, 0.1], 0.0054, 6), link([k * 0.028, 0.047, 0.1], [k * 0.043, 0.005, 0.094], 0.0038, 6)])]);
