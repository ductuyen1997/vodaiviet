/** Đồ nghề của phiên tòa: ba toong của Ông Hội Đồng, hèo của lính lệ, thẻ lệnh, khăn đóng, nón dấu, áo gấm. */
import * as THREE from 'three';
import { join, link, loft, place, smooth, type Ring } from './shapes';
import { paint } from './textures';

export const BATON_TIP = 0.86, ROD_TIP = 1.0;
const put = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); };

/** tâm phần móc cong: cách thân gậy CROOK[0] về phía +x, ở phía trên nắm tay */
export const CROOK = [0.082, -0.17] as const;
/** gốc ở nắm tay, thân chạy theo +y; đầu trên uốn thành móc, khoen và chóp móc bọc vàng, mũi bịt đồng */
export function buildBaton() {
  const g = new THREE.Group(), wood = new THREE.MeshPhysicalMaterial({ color: 0x4a2010, roughness: 0.25, clearcoat: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: 0xe0ac3e, metalness: 0.9, roughness: 0.24 }), [r, y] = CROOK;
  const bend = Array.from({ length: 19 }, (_, i) => { const a = Math.PI * i / 18; return new THREE.Vector3(r - Math.cos(a) * r, y - Math.sin(a) * r, 0); });
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, -0.12, 0), ...bend, new THREE.Vector3(r * 2 + 0.002, y + 0.05, 0)]);
  put(g, join([loft([[-0.06, 0.016, 0.016], [0.1, 0.0155, 0.0155], [BATON_TIP - 0.07, 0.012, 0.012]], 14), new THREE.TubeGeometry(path, 48, 0.0165, 12)]), wood);
  put(g, join([loft([[-0.078, 0.0165, 0.0165], [-0.075, 0.021, 0.021], [-0.052, 0.021, 0.021], [-0.049, 0.0165, 0.0165]], 16), new THREE.CapsuleGeometry(0.02, 0.022, 6, 14).translate(r * 2 + 0.002, y + 0.052, 0),
    loft([[BATON_TIP - 0.075, 0.0125, 0.0125], [BATON_TIP - 0.07, 0.0155, 0.0155], [BATON_TIP - 0.01, 0.0135, 0.0135], [BATON_TIP, 0.004, 0.004]], 14)]), gold);
  return g;
}
/** cây hèo: thanh tre dẹt, đầu sơn đỏ */
export function buildRod() {
  const g = new THREE.Group(), bamboo = new THREE.MeshStandardMaterial({ color: 0xc89a4e, roughness: 0.5 }), red = new THREE.MeshStandardMaterial({ color: 0xa3211a, roughness: 0.6 });
  put(g, loft([[-0.24, 0.018, 0.016], [0.16, 0.019, 0.016], [0.34, 0.036, 0.013], [ROD_TIP - 0.25, 0.042, 0.012]], 14), bamboo); put(g, loft([[ROD_TIP - 0.25, 0.043, 0.013], [ROD_TIP - 0.01, 0.044, 0.013], [ROD_TIP, 0.03, 0.006]], 14), red);
  return g;
}
/** thẻ lệnh sơn son, chữ LỆNH thếp vàng */
export function buildTablet() {
  const map = new THREE.CanvasTexture(paint(128, 384, c => { c.fillStyle = '#a81c16'; c.fillRect(0, 0, 128, 384); c.strokeStyle = '#f0c04a'; c.lineWidth = 9; c.strokeRect(10, 10, 108, 364); c.fillStyle = '#f0c04a'; c.font = '900 62px "Be Vietnam Pro", system-ui, sans-serif'; c.textAlign = 'center'; [...'LỆNH'].forEach((x, i) => c.fillText(x, 64, 92 + i * 82)); })); map.colorSpace = THREE.SRGBColorSpace;
  const o = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.014), new THREE.MeshStandardMaterial({ map, roughness: 0.45 })); o.castShadow = true; return o;
}
/** khăn đóng: nhiều vành xếp chồng, trước trán vắt chữ nhân */
export function turban() {
  const rings: Ring[] = [[0.112, 0.086, 0.106]]; for (let i = 0; i < 6; i++) { const y = 0.116 + i * 0.013, r = 0.1 + Math.sin((i + 1) / 7 * Math.PI) * 0.008; rings.push([y, r - 0.004, r * 1.18 - 0.004], [y + 0.006, r, r * 1.18], [y + 0.012, r - 0.004, r * 1.18 - 0.004]); }
  rings.push([0.196, 0.08, 0.098], [0.192, 0.01, 0.012]);
  return join([loft(rings, 40), ...[-1, 1].map(s => link([s * 0.052, 0.118, 0.108], [0, 0.182, 0.118], 0.0075, 8))]);
}
/** nón dấu của lính lệ: nón nhỏ đội trên đỉnh đầu */
export const guardHat = () => loft([[0.15, 0.15, 0.158], [0.153, 0.155, 0.163], [0.2, 0.09, 0.096], [0.245, 0.02, 0.022], [0.262, 0.012, 0.012], [0.266, 0.002, 0.002]], 32);
export const guardTassel = () => join([new THREE.SphereGeometry(0.02, 12, 8).translate(0, 0.27, 0), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return link([0, 0.27, 0], [Math.sin(a) * 0.06, 0.212, Math.cos(a) * 0.064], 0.004, 5); }), ...[-1, 1].map(s => link([s * 0.083, 0.155, 0.02], [s * 0.05, 0, 0.07], 0.003, 5))]);

/** áo gấm: hoa văn chữ thọ tròn, cổ đứng cài khuy bên phải; rank là bổ tử vuông trước ngực và sau lưng */
export function brocade(suit: string, gold: string, shade: HTMLCanvasElement, rank: boolean) {
  return paint(1024, 1024, (c, w, h) => {
    c.fillStyle = suit; c.fillRect(0, 0, w, h);
    const seal = (x: number, y: number, r: number) => {
      c.lineWidth = r * 0.12; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, r * 0.74, 0, 7); c.stroke();
      c.beginPath(); for (const k of [-0.4, 0, 0.4]) { c.moveTo(x - r * 0.5, y + k * r); c.lineTo(x + r * 0.5, y + k * r); } c.moveTo(x, y - r * 0.62); c.lineTo(x, y + r * 0.62); c.stroke();
    };
    c.strokeStyle = gold; c.globalAlpha = 0.5; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) seal(i * 128 + (j % 2) * 64, 80 + j * 150, 40);
    c.globalAlpha = 1; c.globalCompositeOperation = 'multiply'; c.drawImage(shade, 0, 0, w, h); c.globalCompositeOperation = 'source-over';
    if (rank) for (const x of [512, 0, 1024]) {
      c.fillStyle = '#1b2a55'; c.fillRect(x - 105, 330, 210, 250); c.strokeStyle = gold; c.lineWidth = 12; c.strokeRect(x - 105, 330, 210, 250);
      c.fillStyle = '#d8402c'; c.beginPath(); c.arc(x + 45, 390, 26, 0, 7); c.fill(); c.strokeStyle = '#e9e4d4'; c.lineWidth = 11; c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(x - 80 + i * 8, 470 + Math.sin(i * 0.9) * 24); c.stroke();
      c.strokeStyle = '#4fa0c8'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x - 60 + k * 60, 575, 32, Math.PI, 0); c.stroke(); }
    } else { // vạt cài chéo sang phải, năm khuy vàng
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 9; c.beginPath(); c.moveTo(512, 60); c.lineTo(512, 190); c.quadraticCurveTo(430, 260, 330, 280); c.lineTo(310, h); c.stroke();
      c.fillStyle = gold; for (const [x, y] of [[512, 120], [500, 205], [405, 268], [322, 330], [316, 520], [312, 720]]) { c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); }
    }
    c.fillStyle = rank ? gold : suit; c.fillRect(0, 0, w, 46); c.strokeStyle = gold; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 48); c.lineTo(w, 48); c.stroke();
  });
}
/** vạt áo dài và thân áo thụng của quan, gắn vào hông */
export const skirt = () => loft(smooth([[0.13, 0.168, 0.128], [0, 0.2, 0.17], [-0.3, 0.235, 0.225], [-0.62, 0.275, 0.285], [-0.74, 0.285, 0.3]]), 40);
export const goldBelt = () => join([new THREE.TorusGeometry(1, 0.09, 8, 40).rotateX(Math.PI / 2).scale(0.19, 0.17, 0.152).translate(0, 0.06, 0), ...[-2, -1, 0, 1, 2].map(i => place(new THREE.BoxGeometry(0.05, 0.042, 0.014), Math.sin(i * 0.42) * 0.196, 0.06, Math.cos(i * 0.42) * 0.158, 0, i * 0.42))]);
