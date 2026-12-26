/** Võ sĩ: thân, tay áo và ống quần là lưới liền uốn theo khớp; tay chân điều khiển bằng IK hai đốt. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MOVES, total } from '../sim/moves';
import { HOIST, HOOK, HULK, LEGBAR, ARMBAR, GARLIC, RNC, SCISSOR, type Fighter } from '../sim/sim';
import { blendFrames, jam, mix, poseFor, SALUTE, saluteOf, unwind, type Pose, type V3, fanning, hasFan, onCot, onHorse, onRope, roping, twist, wrist, ankle } from './poses';
import { beard, buildGlaive, chestGold, cuirass, GLAIVE_TIP, helmet, helmetGold, lionBelt, neckGuard, pauldron, plume, scales } from './general';
import { Horse, OFF as HORSE_REST, SEAT, type Coat } from './horse';
import { buildCane, buildFan, CANE_TIP, Cot } from './cot';
import { buildGarlic } from './props';
import { Rope } from './rope';
import { BATON_TIP, CROOK, brocade, buildBaton, buildRod, goldBelt, guardHat, guardTassel, ROD_TIP, skirt, turban } from './court';
import { OFFICIAL_HAT } from './scaffold';
import { BOARD_TIP, buildBoard, buildCable } from './robot';
import { PLAIN, type Visage } from './visage';
import { ARM_REST, hips, shoulder, armBend, armFlesh, carve, dense, legBend, legFlesh, neckFlesh, pantsBend, pantsFolds, shirtFolds, shortsFolds, sleeveBend, sleeveFolds, torsoFlesh, torsoLean } from './anatomy';
import { join, link, loft, skin as bind, smooth, type Ring } from './shapes';
import { sequins, baba, checkered, cloth, face, type Mood, jacket, jeans, rankBelt, badgeCard, sleeve, strands, torso, trunks, waistband, tattoo, tee, tex } from './textures';

export interface Look { /** Tướng Quân: giáp vảy, mũ trụ, đại đao, cưỡi ngựa; màu vảy, nền giáp, màu ngựa */ general?: { metal: string; ground: string; coat: Coat }; /** nét mặt riêng */ visage?: Visage; /** Ông Hội Đồng: áo dài gấm, khăn đóng, kính gọng vàng, ria mép, cầm ba toong */ council?: boolean; /** phán quan: áo thụng, mũ cánh chuồn */ judge?: boolean; /** lính lệ: nón dấu, cầm hèo */ guard?: boolean; /** quần khác màu áo, đi giày */ pants?: string; suit: string; trim: string; belt: string; badge: string; skin: string; hair: string; bun: boolean; /** võ phục Vovinam: chữ trên bảng tên ngực phải, kèm phù hiệu và đai trắng sọc xanh đỏ */ tag?: string; /** không quấn khăn đầu */ plain?: boolean; /** chú tiểu: người nhỏ, đầu cạo chừa chỏm, đeo tràng hạt */ novice?: boolean; /** Thầy Ông Nội: áo bà ba, khăn rằn, kính râm tròn, nằm võng cầm gậy */ grandpa?: boolean; /** có thêm bàn tay xòe để múa */ dance?: boolean; /** nghệ sĩ xiếc: áo liền thân kim sa, váy xòe ngắn, vương miện lông vũ; màu áo, viền, quần tất */ circus?: { dress: string; trim: string; /** màu mắt */ iris: string }; /** dân hiphop: mũ len, quần thụng, bàn tay xòe chống sàn; màu mũ */ hiphop?: string; /** Anh IT: kính cận, tai nghe, thẻ nhân viên, cầm bàn phím */ nerd?: boolean; /** thầy già: búi tóc, râu dài, bàn tay mở */ elder?: boolean; /** bàn tay mở */ palm?: boolean; /** võ sĩ Muay Thái: cởi trần, quần đấu; màu quần, viền, băng quấn */ muay?: { shorts: string; trim: string; wrap: string }; back?: [string, string]; street?: { tee: string; ink: string; jeans: string; top: string; /** đội mũ bảo hiểm thì là người lái xe, không cầm dao */ helmet?: string; /** tay không, mặt không dán băng */ unarmed?: boolean; print?: [string, string]; /** cởi trần, ngực và tay xăm kín */ shirtless?: boolean; /** mái ngắn, cạo hai bên, đuôi tóc dài sau gáy */ mullet?: boolean; /** màu dây chuyền */ chain?: string } }

const D = Math.PI / 180;
const HIP_W = 0.1, THIGH = 0.44, SHIN = 0.43, UPPER = 0.28, FORE = 0.27;
const PIVOT = 0.95;
const step = THREE.MathUtils.smoothstep;

const v = () => new THREE.Vector3();
const A = v(), B = v(), C = v(), T = v(), POLE = v(), X = v(), Y = v(), Z = v(), M = new THREE.Matrix4(), E = new THREE.Euler();

interface Limb { upper: THREE.Group; lower: THREE.Group; end: THREE.Group; l1: number; l2: number; /** lưới có hình dạng riêng lúc gập khớp */ skins: THREE.Mesh[]; /** xương phụ ở gốc chi: chỉ xoay theo hướng, không vặn */ cap: THREE.Object3D; rest: THREE.Vector3 }
/** dải vải đung đưa: góc và vận tốc góc theo hai trục */
interface Tail { node: THREE.Object3D; rest: THREE.Euler; x: number; z: number; vx: number; vz: number; k: number; /** rủ tự do mọi phía */ free?: boolean; /** tung lên cao nhất bấy nhiêu radian */ most?: number; /** tóc dài: lộn ngược người thì xõa hẳn xuống */ mane?: boolean }

const TORSO: Ring[] = smooth([
  [-0.17, 0.2, 0.152], [-0.08, 0.188, 0.142], [0.03, 0.168, 0.124], [0.12, 0.153, 0.112], [0.2, 0.163, 0.116], [0.3, 0.19, 0.127],
  [0.4, 0.21, 0.13], [0.47, 0.198, 0.12], [0.515, 0.162, 0.102], [0.55, 0.112, 0.086], [0.585, 0.071, 0.071],
]);
const SLEEVE: Ring[] = smooth([
  [0.052, 0.003, 0.003], [0.046, 0.028, 0.028], [0.02, 0.053, 0.053], [-0.03, 0.067, 0.067], [-0.09, 0.071, 0.071], [-0.15, 0.069, 0.07], [-0.26, 0.066, 0.068],
  [-0.32, 0.069, 0.07], [-0.39, 0.081, 0.08], [-0.45, 0.094, 0.09], [-0.452, 0.084, 0.08], [-0.41, 0.062, 0.06],
]);
/** ống tay võ phục Jujitsu: gọn, hở cổ tay để khóa cho chắc */
const SLIM_SLEEVE: Ring[] = smooth([
  [0.052, 0.003, 0.003], [0.046, 0.028, 0.028], [0.02, 0.053, 0.053], [-0.03, 0.066, 0.066], [-0.09, 0.068, 0.068], [-0.15, 0.063, 0.064], [-0.26, 0.056, 0.058],
  [-0.32, 0.056, 0.056], [-0.38, 0.057, 0.055], [-0.42, 0.058, 0.055], [-0.422, 0.052, 0.049], [-0.39, 0.046, 0.044],
]);
const TROUSER: Ring[] = smooth([
  [0.06, 0.003, 0.003], [0.052, 0.045, 0.045], [0.02, 0.076, 0.08], [-0.04, 0.094, 0.1], [-0.14, 0.103, 0.111], [-0.28, 0.091, 0.098], [-0.4, 0.081, 0.088],
  [-0.47, 0.08, 0.086], [-0.57, 0.087, 0.092], [-0.7, 0.1, 0.102], [-0.8, 0.111, 0.111], [-0.803, 0.1, 0.1], [-0.74, 0.075, 0.075],
]);

// Tú Phố: áo thun rộng tay ngắn, quần jean ống ôm
const TEE: Ring[] = smooth([
  [-0.15, 0.2, 0.15], [-0.148, 0.208, 0.158], [-0.05, 0.198, 0.148], [0.08, 0.186, 0.134], [0.2, 0.187, 0.13], [0.3, 0.202, 0.133],
  [0.4, 0.214, 0.132], [0.47, 0.2, 0.12], [0.515, 0.162, 0.102], [0.55, 0.112, 0.086], [0.575, 0.079, 0.075],
]);
const TEE_SLEEVE: Ring[] = smooth([[0.052, 0.003, 0.003], [0.046, 0.03, 0.03], [0.02, 0.055, 0.055], [-0.03, 0.069, 0.069], [-0.1, 0.077, 0.077], [-0.17, 0.086, 0.086], [-0.172, 0.077, 0.077], [-0.12, 0.06, 0.06]]);
const BARE_ARM: Ring[] = smooth([[-0.02, 0.05, 0.052], [-0.12, 0.055, 0.059], [-0.2, 0.049, 0.052], [-0.28, 0.041, 0.043], [-0.34, 0.047, 0.045], [-0.42, 0.041, 0.037], [-0.5, 0.03, 0.026], [-0.56, 0.029, 0.026]]);
const JEANS: Ring[] = smooth([[0.06, 0.003, 0.003], [0.052, 0.046, 0.046], [0.02, 0.08, 0.084], [-0.04, 0.097, 0.103], [-0.14, 0.098, 0.106], [-0.3, 0.083, 0.09], [-0.44, 0.071, 0.077], [-0.56, 0.072, 0.082], [-0.7, 0.061, 0.068], [-0.8, 0.057, 0.063], [-0.81, 0.06, 0.066], [-0.835, 0.059, 0.065], [-0.836, 0.05, 0.055]]);

// Somchai: thân trần vai rộng eo thon, quần đấu ống rộng tới giữa đùi
const BODY: Ring[] = smooth([
  [-0.17, 0.17, 0.13], [-0.08, 0.166, 0.126], [0.03, 0.153, 0.112], [0.12, 0.146, 0.105], [0.2, 0.158, 0.112], [0.3, 0.188, 0.13, 0, 0.004],
  [0.38, 0.206, 0.134, 0, 0.006], [0.45, 0.2, 0.12], [0.5, 0.168, 0.1], [0.535, 0.122, 0.082], [0.57, 0.08, 0.068], [0.585, 0.066, 0.063],
]);
const NAKED_ARM: Ring[] = smooth([[0.056, 0.003, 0.003], [0.05, 0.032, 0.034], [0.026, 0.056, 0.058], [-0.03, 0.065, 0.066], [-0.1, 0.055, 0.058], [-0.16, 0.055, 0.061], [-0.23, 0.045, 0.049], [-0.28, 0.041, 0.043], [-0.34, 0.048, 0.046], [-0.42, 0.041, 0.037], [-0.5, 0.03, 0.026], [-0.56, 0.029, 0.026]]);
// Thầy Ông Nội lúc cởi áo: vai u thịt bắp
const BUFF_BODY: Ring[] = smooth([
  [-0.17, 0.09, 0.07], [-0.05, 0.14, 0.1], [0.06, 0.15, 0.112], [0.14, 0.155, 0.116], [0.22, 0.182, 0.13, 0, 0.004], [0.3, 0.216, 0.148, 0, 0.012],
  [0.37, 0.238, 0.156, 0, 0.012], [0.43, 0.23, 0.14, 0, 0.004], [0.48, 0.19, 0.116], [0.52, 0.135, 0.1], [0.56, 0.085, 0.08], [0.585, 0.062, 0.062],
]);
const BUFF_ARM: Ring[] = smooth([[0.062, 0.003, 0.003], [0.056, 0.042, 0.044], [0.03, 0.075, 0.078], [-0.03, 0.09, 0.092], [-0.09, 0.07, 0.076], [-0.15, 0.079, 0.09], [-0.21, 0.066, 0.075], [-0.28, 0.048, 0.05], [-0.34, 0.066, 0.061], [-0.42, 0.055, 0.049], [-0.5, 0.035, 0.031], [-0.56, 0.031, 0.028]]);
// Cô Mây: vai hẹp, eo thon, tay thon
const LEOTARD: Ring[] = smooth([
  [-0.17, 0.164, 0.13], [-0.08, 0.175, 0.135], [0.0, 0.161, 0.12], [0.09, 0.129, 0.098], [0.16, 0.123, 0.094], [0.24, 0.143, 0.112, 0, 0.004], [0.31, 0.158, 0.126, 0, 0.012],
  [0.37, 0.166, 0.114, 0, 0.006], [0.43, 0.17, 0.098], [0.48, 0.152, 0.086], [0.52, 0.112, 0.072], [0.55, 0.07, 0.06], [0.585, 0.048, 0.048],
]);
/** ống quần ngắn của Cô Mây */
const SHORT_LEG: Ring[] = smooth([[0.075, 0.003, 0.003], [0.068, 0.05, 0.05], [0.035, 0.088, 0.092], [-0.03, 0.104, 0.11], [-0.12, 0.103, 0.11], [-0.122, 0.095, 0.102]]);
const thin = (rings: Ring[], k: number): Ring[] => rings.map(([y, a, b, c, d]) => [y, a * k, b * k, c, d]);
const TRUNK_LEG: Ring[] = smooth([[0.075, 0.003, 0.003], [0.068, 0.05, 0.05], [0.035, 0.093, 0.096], [-0.03, 0.115, 0.12], [-0.13, 0.121, 0.13], [-0.235, 0.128, 0.14], [-0.237, 0.12, 0.132], [-0.18, 0.1, 0.11]]);
const NAKED_LEG: Ring[] = smooth([[-0.04, 0.085, 0.09], [-0.16, 0.084, 0.092], [-0.3, 0.068, 0.076], [-0.4, 0.055, 0.06], [-0.44, 0.054, 0.061], [-0.5, 0.05, 0.056], [-0.58, 0.056, 0.066, 0, -0.012], [-0.68, 0.045, 0.052, 0, -0.008], [-0.78, 0.034, 0.039], [-0.84, 0.032, 0.039], [-0.88, 0.034, 0.045]]);

/** gốc toạ độ ở tay phải, thân cán chạy theo +y */
export const POLE_TIP = 1.27;
const GRIP_BACK = 0.42;
function buildPole(steel: THREE.Material, blade: THREE.Material, tape: THREE.Material, wood: THREE.Material) {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); };
  add(loft([[-GRIP_BACK, 0.004, 0.004], [-GRIP_BACK + 0.004, 0.016, 0.016], [0.9, 0.016, 0.016], [0.905, 0.012, 0.012]], 12), steel);
  // băng keo quấn chỗ cầm và chỗ hàn
  for (const [a, b] of [[-0.12, 0.12], [0.3, 0.62], [0.82, 0.93]]) { const rings: Ring[] = []; for (let y = a; y < b; y += 0.024) rings.push([y, 0.0195, 0.0195], [y + 0.02, 0.0185, 0.0185]); add(loft(rings, 12), tape); }
  add(loft([[0.9, 0.012, 0.017], [0.92, 0.015, 0.022], [0.99, 0.013, 0.02], [1, 0.006, 0.012]], 12), wood);
  // lưỡi dao bầu: sống thẳng, bụng cong, mũi nhọn
  const s = new THREE.Shape(); s.moveTo(-0.016, 0.98); s.lineTo(-0.022, 1.14); s.quadraticCurveTo(-0.018, 1.22, 0.012, POLE_TIP); s.quadraticCurveTo(0.052, 1.17, 0.034, 1.02); s.lineTo(0.02, 0.98); s.closePath();
  add(new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.006, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -0.001).rotateY(-Math.PI / 2), blade);
  return g;
}

/** giày thể thao cổ thấp */
function shoeShape() {
  const upper = loft(smooth([
    [-0.075, 0.01, 0.01, 0, 0.03], [-0.068, 0.036, 0.046, 0, 0.026], [-0.01, 0.044, 0.056, 0, 0.022], [0.05, 0.048, 0.042, 0, 0.036], [0.11, 0.053, 0.03, 0, 0.048], [0.155, 0.047, 0.022, 0, 0.055], [0.175, 0.012, 0.01, 0, 0.058],
  ]), 20).rotateX(Math.PI / 2);
  const sole = loft([[-0.082, 0.05, 0.03], [-0.08, 0.055, 0.032], [-0.058, 0.055, 0.032], [-0.056, 0.05, 0.03]], 24).scale(1, 1, 4.05).translate(0, 0, 0.05);
  return { upper, sole };
}

/** độ cao của miệng so với gốc đầu */
const MOUTH_Y = 0.044;
/** đầu nặn từ khối cầu: hàm thon, hốc mắt, sống mũi, môi, cằm */
function headShape(hair: boolean, bun: boolean, top?: THREE.Color, side?: THREE.Color, mullet = false, f: Visage = PLAIN) {
  const g = new THREE.SphereGeometry(1, 96, 64), p = g.attributes.position, uv = g.attributes.uv, tint = new Float32Array(p.count * 3).fill(1), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i), ny = p.getY(i), nz = p.getZ(i), t = step(-ny, 0, 1);
    let x = nx * 0.078 * (1 - 0.3 * t), y = ny * 0.118, z = nz * 0.097;
    z *= z < 0 ? 1 - 0.4 * t : 1 - 0.06 * step(nz, 0.6, 1);
    if (hair) {
      const line = nz > 0 && mullet ? THREE.MathUtils.lerp(-0.005, 0.046, step(nz, 0.2, 0.5)) : nz > 0 ? THREE.MathUtils.lerp(-0.005, 0.066, step(nz, 0.25, 0.8)) : THREE.MathUtils.lerp(-0.005, bun ? -0.03 : -0.07, -nz);
      const jag = nz > 0 ? step(nz, 0.35, 0.8) * (f.recede - f.fringe * (0.45 + 0.55 * Math.sin(nx * 23 + 1.2) * Math.sin(nx * 9 + 2))) : 0; // mái rủ hay trán hói
      const k = step(y, line + jag - 0.007, line + jag + 0.007), clump = 1 + 0.018 * Math.sin(nx * 26 + ny * 5) * k;
      const s = THREE.MathUtils.lerp(0.86, 1.085, k) * clump;
      x *= s; y *= s; z *= s;
      if (mullet && top && side) { // chỏm úp xuống trán, hai bên cạo sát, sau gáy để dài
        const up = Math.max(step(ny, 0.36, 0.44), step(-nz, 0.5, 0.66)) * k, lock = Math.sin(nx * 34 + nz * 7);
        x *= 1 - 0.012 * (1 - up) + up * 0.05; y += up * (0.008 + 0.004 * lock); z += up * (nz > 0 ? 0.012 + 0.003 * lock : -0.006);
        c.copy(side).lerp(top, up); tint.set([c.r, c.g, c.b], i * 3);
      } else if (top && side) { // hai bên cạo ngắn, chỏm nhuộm vuốt dựng
        const up = bun ? 0 : step(ny, 0.52, 0.66) * k; // đội mũ thì tóc nằm ép xuống
        x *= 1 - 0.035 * (1 - up); z += up * 0.012;
        y += up * (0.026 + 0.012 * Math.sin(nx * 21 + nz * 6) + 0.02 * step(nz, -0.2, 0.8));
        c.copy(side).lerp(top, up); tint.set([c.r, c.g, c.b], i * 3);
      }
      uv.setXY(i, uv.getX(i) * 6, uv.getY(i));
    } else {
      if (nz > 0) {
        const b = (x0: number, y0: number, sx: number, sy: number) => Math.exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);
        const two = (x0: number, y0: number, sx: number, sy: number) => b(x0, y0, sx, sy) + b(-x0, y0, sx, sy);
        const e = 0.03 + f.gap, w = f.noseW, tip = -0.024 - f.noseLow;
        z += 0.01 * f.bridge * b(0, -0.002, 0.008, 0.022) + 0.019 * f.noseOut * b(0, tip, 0.011 * (0.5 + 0.5 * w), 0.012) + 0.006 * w * two(0.011 * w, tip - 0.003, 0.006 * w, 0.006)
          - 0.009 * (1 - 0.6 * f.soft) * two(e, 0.01, 0.015, 0.011) + 0.005 * f.ridge * two(e, 0.033, 0.02, 0.008) + 0.004 * f.cheek * two(0.044, -0.018, 0.014, 0.012)
          + 0.006 * (0.4 + 0.6 * f.lips) * b(0, -0.056, 0.017 * f.mouthW, 0.008) + 0.009 * (1 - 0.55 * f.soft) * b(0, -0.094, 0.02, 0.014) + 0.004 * f.jowl * two(0.036, -0.05, 0.016, 0.022);
        x += Math.sign(nx) * (0.0035 * f.jowl * two(0.05, -0.055, 0.02, 0.026) + 0.0018 * (f.cheek - 1) * two(0.062, -0.012, 0.02, 0.014));
      }
      // nửa sau đầu lấy vùng da trơn phía trên ảnh, để mắt môi không in ra gáy
      uv.setXY(i, 0.5 + x / 0.2, THREE.MathUtils.lerp(0.5 + y / 0.28, 0.95, step(-nz, 0, 0.35)));
    }
    // khuôn mặt: rộng hẹp, hàm bạnh hay thon, cằm dài ngắn. Ảnh da bám theo nên mắt môi giãn cùng
    x *= f.wide * (1 + f.jaw * step(-ny, 0.05, 0.75)); if (ny < 0) y -= f.chin * step(-y, 0.062, 0.115);
    p.setXYZ(i, x, y + 0.1, z + 0.012);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  g.computeVertexNormals();
  return g;
}

function fistShape(side: number) {
  const parts: THREE.BufferGeometry[] = [new RoundedBoxGeometry(0.076, 0.078, 0.05, 3, 0.02).translate(0, -0.042, 0)];
  for (let i = 0; i < 4; i++) {
    const x = -0.0275 + i * 0.0183, d = i === 0 || i === 3 ? 0.003 : 0;
    parts.push(link([x, -0.08 + d, -0.008], [x, -0.084 + d, 0.03], 0.0112), link([x, -0.08 + d, 0.034], [x, -0.05, 0.038], 0.0104));
  }
  parts.push(link([side * 0.036, -0.03, 0.018], [side * 0.032, -0.05, 0.046], 0.0125), link([side * 0.03, -0.054, 0.05], [-side * 0.004, -0.06, 0.053], 0.0115));
  return join(parts);
}

/** bàn tay chưởng: lòng tay hướng theo cẳng tay, ngón dựng lên (−z của cẳng tay) */
function palmShape(side: number) {
  const parts: THREE.BufferGeometry[] = [link([0, 0.01, 0.004], [0, -0.03, -0.004], 0.026), new RoundedBoxGeometry(0.076, 0.028, 0.084, 3, 0.012).translate(0, -0.042, -0.02)];
  for (let i = 0; i < 4; i++) { const x = -0.0275 + i * 0.0183, len = [0.058, 0.07, 0.066, 0.05][side > 0 ? i : 3 - i]; parts.push(link([x, -0.042, -0.058], [x * 1.12, -0.036, -0.06 - len], 0.0092)); }
  parts.push(link([side * 0.034, -0.044, -0.004], [side * 0.062, -0.05, -0.042], 0.0115));
  return join(parts);
}

/** bàn tay ôm: ngón khum về −z (phía trong khuỷu), để bám vào bắp tay, gáy hoặc cổ tay đối thủ */
function gripShape(side: number) {
  const parts: THREE.BufferGeometry[] = [link([0, 0.01, 0], [0, -0.03, 0], 0.026), new RoundedBoxGeometry(0.078, 0.072, 0.032, 3, 0.014).translate(0, -0.05, 0)];
  for (let i = 0; i < 4; i++) {
    const x = -0.0285 + i * 0.019, k = [0.92, 1, 0.97, 0.8][side > 0 ? i : 3 - i], a: V3 = [x, -0.082, -0.002], b: V3 = [x * 1.06, -0.082 - 0.034 * k, -0.013], d: V3 = [x * 1.06, -0.082 - 0.047 * k, -0.041 * k], e: V3 = [x, -0.082 - 0.036 * k, -0.062 * k];
    parts.push(link(a, b, 0.0108), link(b, d, 0.01), link(d, e, 0.0092));
  }
  parts.push(link([side * 0.034, -0.03, -0.004], [side * 0.056, -0.058, -0.022], 0.0125), link([side * 0.056, -0.058, -0.022], [side * 0.046, -0.082, -0.044], 0.0108));
  return join(parts);
}

function footShape() {
  const sole = loft(smooth([
    [-0.06, 0.006, 0.006, 0, 0.05], [-0.052, 0.027, 0.026, 0, 0.05], [-0.01, 0.036, 0.046, 0, 0.033], [0.05, 0.039, 0.035, 0, 0.044],
    [0.1, 0.045, 0.023, 0, 0.056], [0.135, 0.046, 0.016, 0, 0.063], [0.15, 0.036, 0.01, 0, 0.068], [0.153, 0.006, 0.004, 0, 0.068],
  ]), 18).rotateX(Math.PI / 2);
  const toes = [0, 1, 2, 3, 4].map(i => new THREE.SphereGeometry(1, 10, 8).scale(0.0125 - i * 0.0012 + (i ? 0 : 0.003), 0.011, 0.018).translate(-0.032 + i * 0.0165, -0.069, 0.155 - i * 0.004));
  return join([sole, ...toes]);
}

let FABRIC: ReturnType<typeof cloth> | undefined;

/** màu người bị mất kết nối */
const ICE = new THREE.Color(0.3, 0.52, 0.72);

export class Rig {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private inner = new THREE.Group();
  private pelvis = new THREE.Group();
  private chest = new THREE.Group();
  private head = new THREE.Group();
  private arms: [Limb, Limb];
  private legs: [Limb, Limb];
  private pose: Pose = SALUTE;
  private from: Pose = SALUTE;
  private key = '';
  private blend = 99;
  private mats: THREE.MeshStandardMaterial[] = [];
  /** vết cà phê trên áo: 0 sạch, 1 loang hết; bàn phím đeo tạm sau lưng lúc bưng ly */
  private stain = { value: 0 }; private tote: THREE.Object3D | null = null;
  private tails: Tail[] = [];
  /** hai đuôi khăn rằn */
  private ends: THREE.Group[] = [];
  private was = new THREE.Vector3();
  private weapon: THREE.Group | null = null;
  private slung: THREE.Group | null = null;
  /** bản sao của cây dao để vẽ lúc đã rời tay; View đặt vào cảnh */
  loose: THREE.Group | null = null;

  /** các phần của dây đai quấn ở hông */
  private sash: THREE.Object3D[] = [];
  /** mũi binh khí cách tay cầm bao xa */
  private reach = POLE_TIP;
  /** chiếc võng, View đặt vào cảnh; quạt nan trong tay trái */
  cot: Cot | null = null;
  private fan: THREE.Group | null = null;
  /** áo đang mặc, thân trần cơ bắp, và chiếc áo vừa xé ra; swell là cơ phồng tới đâu (âm là xẹp) */
  private dressed: THREE.Object3D[] = []; private buff: THREE.Object3D[] = []; private swell = { value: -0.02 };
  private shirt: THREE.Mesh | null = null; private drop = new THREE.Vector3();
  /** con ngựa chiến, View đặt vào cảnh; rise là đã ngồi hẳn lên yên tới đâu */
  horse: Horse | null = null; private rise = 1;
  /** sợi dây xiếc, View đặt vào cảnh */
  rope: Rope | null = null;
  /** chỗ tay đang giữ dây trên cao */
  readonly grip = new THREE.Vector3();
  /** bàn tay ôm của tay trái, tay phải */
  private claws: THREE.Object3D[] = [];
  /** các bàn tay bình thường đang tạm giấu khi tay ôm */
  private tucked: [THREE.Object3D[], THREE.Object3D[]] = [[], []];
  /** chọn tay nào đang ôm; tay cầm dao thì giữ nguyên */
  clasp(l: boolean, r: boolean) {
    if (this.weapon?.visible) r = false;
    [l, r].forEach((on, i) => {
      const claw = this.claws[i]; if (!claw || claw.visible === on) return;
      if (on) { this.tucked[i] = this.arms[i].end.children.filter(o => o !== claw && o.visible); for (const o of this.tucked[i]) o.visible = false; } else for (const o of this.tucked[i]) o.visible = true;
      claw.visible = on;
    });
  }

  private skin!: THREE.MeshStandardMaterial;
  private faces: Partial<Record<Mood, THREE.Texture>> = {};
  private mood: Mood = 'calm';
  /** vẽ sẵn các nét mặt để giữa trận không khựng */
  moods() {
    const { look } = this, st = look.street;
    for (const m of ['strain', 'choke', 'out'] as const) this.faces[m] ??= tex(face(look.skin, look.hair, look.bun || !!look.novice, !!st && !st.unarmed, !!look.elder || !!look.grandpa, m, look.circus?.iris, look.visage));
    return Object.values(this.faces);
  }
  /** đổi nét mặt; flush 0..1: máu dồn đỏ mặt */
  feel(m: Mood, flush: number) {
    const map = this.faces[m]; if (!map || (m === 'calm' && this.mood === 'calm')) return;
    if (m !== this.mood) { this.mood = m; this.skin.map = map; }
    this.skin.color.setRGB(1 - flush * 0.08, 1 - flush * 0.5, 1 - flush * 0.46);
  }

  /** cặp nắm đấm / bàn tay xòe */
  private hands: [THREE.Object3D, THREE.Object3D][] = [];
  /** xương phụ: vai phải, vai trái, hông phải, hông trái */
  private caps = [0, 1, 2, 3].map(() => new THREE.Group());

  constructor(readonly look: Look) {
    const keep = <M extends THREE.MeshStandardMaterial>(m: M) => { this.mats.push(m); return m; };
    const fabric = (FABRIC ??= cloth()), st = look.street, mt = look.muay, cs = look.circus, gi = !st && !mt && !cs, rep: [number, number] = [2, 2];
    const bump = tex(fabric.bump, { data: true, repeat: rep }), shade = tex(fabric.shade, { repeat: rep });
    const cotton = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial({ roughness: 0.82, bumpMap: bump, bumpScale: 1.3, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide, ...o }));
    const suit = cotton({ color: look.suit, map: shade }), trim = cotton({ color: look.trim, map: shade }), belt = cotton({ color: look.belt, map: shade, roughness: 0.6 });
    const coat = cotton({ map: tex(cs ? sequins(cs.dress, cs.trim, look.skin) : look.council || look.judge ? brocade(look.suit, look.trim, fabric.shade, !!look.judge) : look.grandpa ? baba(look.suit, look.skin, fabric.shade) : st ? tee(st.tee, st.ink, look.skin, fabric.shade, st.print, !!look.hiphop) : jacket(look.suit, look.trim, look.badge, look.skin, fabric.shade, look.back, look.tag)) });
    // đai Vovinam: vòng quanh hông và hai đầu đai có hoa văn riêng
    const sash = look.tag ? cotton({ map: tex(rankBelt(false)), roughness: 0.6 }) : belt, ends = look.tag ? cotton({ map: tex(rankBelt(true)), roughness: 0.6 }) : belt;
    const flesh = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial({ roughness: 0.52, sheen: 0.25, sheenColor: new THREE.Color(0xff8a60), sheenRoughness: 0.5, ...o }));
    const bare = flesh({ color: look.skin }), facial = flesh({ map: tex(face(look.skin, look.hair, look.bun || !!look.novice, !!st && !st.unarmed, !!look.elder || !!look.grandpa, 'calm', look.circus?.iris, look.visage)) }), vis = look.visage ?? PLAIN;
    this.skin = facial; this.faces.calm = facial.map!;
    const nude = !!st?.shirtless, skinny = mt ? flesh({ map: tex(torso(look.skin)) }) : nude ? flesh({ map: tex(torso(look.skin, 'wings')) }) : undefined, satin = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial({ roughness: 0.34, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide, ...o }));
    const wrap = mt && cotton({ color: mt.wrap, map: shade });
    const strand = tex(strands(), { data: true, repeat: [1, 1] });
    const hair = keep(new THREE.MeshPhysicalMaterial({ color: st && !st.helmet ? 0xffffff : look.hair, vertexColors: true, roughness: 0.42, bumpMap: strand, bumpScale: 3, sheen: 0.3, sheenColor: new THREE.Color(0x9a7a60) }));

    const add = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      // chất liệu tóc nhân với màu đỉnh, thiếu thì thành đen
      if (m === hair && !geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    this.root.add(this.body); this.body.add(this.inner);
    this.inner.add(this.pelvis, this.chest, this.head, ...this.caps);
    const hipCaps: [THREE.Object3D, THREE.Object3D] = [this.caps[2], this.caps[3]], HIP = new THREE.Vector3(HIP_W, -0.03, 0), waist = (y: number) => step(y, 0.05, 0.2);

    // chất liệu riêng cho áo để loang vết cà phê: thân trước lan sang hai sườn và chảy xuống, tay áo dính đốm
    const soil = <M extends THREE.MeshStandardMaterial>(from: M, sleeve: boolean) => {
      const m = keep(from.clone() as M);
      m.customProgramCacheKey = () => (sleeve ? 'soil-sleeve' : 'soil-body');
      m.onBeforeCompile = s => {
        s.uniforms.uStain = this.stain;
        s.vertexShader = 'varying vec3 vBody;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBody = position;');
        s.fragmentShader = 'uniform float uStain; varying vec3 vBody; float soiled = 0.0;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          if (uStain > 0.0) {
            float turn = atan(vBody.x, vBody.z), rim = 0.0;
            ${sleeve ? `for (int i = 0; i < 7; i++) {
              float f = float(i); vec2 q = vec2(turn * 0.07 - 0.17 * sin(f * 2.3 + 0.4), vBody.y + 0.1 + 0.022 * f); float a = atan(q.y, q.x);
              soiled = max(soiled, smoothstep(0.006, -0.004, length(q * vec2(1.0, 0.7)) - (0.016 + 0.022 * fract(f * 0.618)) * (1.0 + 0.2 * sin(a * 3.0 + f)) * uStain));
            }` : `vec2 p = vec2(turn * 0.17, vBody.y), q = (p - vec2(0.02, 0.33)) * vec2(0.55, 1.0); float a = atan(q.y, q.x), d = length(q);
            soiled = smoothstep(0.01, -0.006, d - (0.115 + 0.016 * sin(a * 5.0 + 1.0) + 0.01 * sin(a * 11.0)) * uStain); rim = soiled * smoothstep(-0.03, 0.0, d - 0.108);
            for (int i = 0; i < 11; i++) { // vệt chảy xuống và đốm văng
              float f = float(i), x = -0.19 + f * 0.04, len = (0.12 + 0.16 * fract(sin(f * 7.3 + 2.0) * 43.7)) * uStain, y = 0.27 - p.y;
              soiled = max(soiled, smoothstep(0.004, -0.002, abs(p.x - x - 0.004 * sin(p.y * 40.0 + f)) - 0.011 * (1.0 - 0.45 * clamp(y / len, 0.0, 1.0))) * step(0.0, y + 0.03) * step(y, len));
              soiled = max(soiled, smoothstep(0.004, -0.004, length(p - vec2(0.3 * sin(f * 2.4 + 0.6), 0.25 + 0.2 * cos(f * 3.7))) - (0.013 + 0.012 * fract(f * 0.37)) * uStain));
            }`}
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.17, 0.068, 0.02), vec3(0.06, 0.022, 0.006), rim), 0.95 * soiled);
          }`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          #ifdef USE_SHEEN
            material.sheenColor *= 1.0 - soiled;
          #endif`);
      };
      return m;
    };
    const shirt = soil(skinny ?? coat, false);
    const top = hips(carve(loft(dense(cs ? LEOTARD : nude || mt ? BODY : st ? TEE : TORSO), 54), cs ? torsoLean : nude || mt ? torsoFlesh(mt ? 1.5 : 1.15) : st ? shirtFolds(0.4, 1.7, 2) : shirtFolds(0.42, look.council || look.judge ? 0.8 : 1.5)), shirt, this.pelvis, this.chest, hipCaps, HIP, 0.2, waist, look.council || look.judge ? 0.1 : 0.8); this.inner.add(top);
    const brawn = look.grandpa && [flesh({ map: tex(torso(look.skin, 'plain')) }), flesh({ color: look.skin })];
    if (brawn) {
      for (const m of brawn) m.onBeforeCompile = s => { s.uniforms.uSwell = this.swell; s.vertexShader = 'uniform float uSwell;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += objectNormal * uSwell;'); };
      const body = hips(carve(loft(dense(BUFF_BODY), 54), torsoFlesh(1.6)), brawn[0], this.pelvis, this.chest, hipCaps, HIP, 0.2, waist, 0); this.inner.add(body); this.dressed.push(top);
      const band = add(this.pelvis, loft([[-0.17, 0.168, 0.135], [-0.12, 0.183, 0.143], [-0.02, 0.176, 0.134], [0.05, 0.166, 0.127], [0.054, 0.154, 0.112]], 40), suit);
      this.buff.push(body, band);
      this.shirt = new THREE.Mesh(loft(smooth([[-0.3, 0.17, 0.02], [-0.28, 0.19, 0.035], [-0.1, 0.16, 0.05, 0.02, 0.02], [0.08, 0.17, 0.035, 0, -0.02], [0.2, 0.2, 0.04], [0.26, 0.12, 0.03], [0.28, 0.03, 0.01]]), 26), suit); this.shirt.castShadow = true; this.shirt.visible = false;
    }
    const slim = look.circus ? 0.76 : look.bun ? 0.84 : 1; // cổ loe dần xuống cơ cầu vai
    add(this.chest, carve(loft(dense(smooth([[0.3, 0.094 * slim, 0.07, 0, -0.014], [0.345, 0.079 * slim, 0.065 * slim, 0, -0.01], [0.39, 0.062 * slim, 0.058 * slim, 0, -0.004], [0.44, 0.05 * slim, 0.053 * slim], [0.475, 0.048 * slim, 0.051 * slim], [0.498, 0.036 * slim, 0.038 * slim], [0.508, 0.008, 0.008]])), 40), neckFlesh(!look.bun)), bare);

    if (mt) this.inner.add(hips(loft(dense([[-0.17, 0.168, 0.135], [-0.12, 0.183, 0.143], [-0.02, 0.176, 0.134], [0.06, 0.163, 0.122], [0.078, 0.161, 0.12], [0.08, 0.15, 0.108]], 5), 56), satin({ map: tex(waistband(mt.shorts, mt.trim)) }), this.pelvis, this.chest, hipCaps, HIP, 0.2, () => 0));
    if (nude) { // cạp quần jean, thắt lưng da và khóa
      this.inner.add(hips(loft(dense([[-0.17, 0.168, 0.135], [-0.12, 0.183, 0.143], [-0.03, 0.176, 0.134], [0.03, 0.166, 0.124], [0.034, 0.155, 0.112]], 5), 56), cotton({ color: st!.jeans, map: shade }), this.pelvis, this.chest, hipCaps, HIP, 0.2, () => 0));
      add(this.pelvis, loft([[-0.004, 0.172, 0.13], [0, 0.177, 0.134], [0.032, 0.17, 0.128], [0.036, 0.163, 0.12]], 40), keep(new THREE.MeshPhysicalMaterial({ color: 0x17120f, roughness: 0.4, clearcoat: 0.4 })));
      add(this.pelvis, new RoundedBoxGeometry(0.052, 0.04, 0.012, 2, 0.005), keep(new THREE.MeshStandardMaterial({ color: st!.chain ?? '#f0bb3c', metalness: 0.9, roughness: 0.25 })), 0, 0.016, 0.137);
    }
    if (cs) { // thắt lưng vàng, nơ buộc hai bên hông (dải nơ bay theo người, gắn ở dưới)
      const silk = keep(new THREE.MeshPhysicalMaterial({ color: cs.dress, roughness: 0.4, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color(0xffd0c0) }));
      add(this.pelvis, loft([[0.066, 0.139, 0.106], [0.07, 0.146, 0.112], [0.084, 0.141, 0.109], [0.088, 0.13, 0.1]], 40), keep(new THREE.MeshStandardMaterial({ color: cs.trim, metalness: 0.7, roughness: 0.3 })));
      for (const k of [-1, 1]) add(this.pelvis, join([new THREE.SphereGeometry(0.014, 12, 10), ...[-1, 1].map(q => new THREE.TorusGeometry(0.026, 0.0065, 8, 22).scale(0.7, 1.25, 1).translate(0, 0.034, 0).rotateZ(q * 1.15))]).rotateY(k * Math.PI / 2), silk, k * 0.172, -0.005, 0.012);
      this.rope = new Rope(cs.dress, cs.trim);
    }
    const belted = gi && !look.grandpa && !look.council && !look.judge && !look.general;
    if (belted) {
      // đai quấn hai vòng, nút thắt và hai đầu đai
    for (const [y, r] of [[0.108, 0.163], [0.13, 0.159]]) this.sash.push(add(this.pelvis, loft([[y - 0.017, r - 0.004, r * 0.735 - 0.004], [y - 0.012, r, r * 0.735], [y + 0.012, r, r * 0.735], [y + 0.017, r - 0.004, r * 0.735 - 0.004]], 36), sash));
    this.sash.push(add(this.pelvis, new RoundedBoxGeometry(0.056, 0.046, 0.036, 3, 0.014), belt, 0.012, 0.118, 0.128));
    }
    const strip = (parent: THREE.Object3D, m: THREE.Material, w: number, len: number, at: V3, rot: V3, k: number) => {
      const node = new THREE.Group(); node.position.set(...at); parent.add(node);
      const wide = w > 0.2 ? Math.sign(at[2]) : 0, g = new THREE.BoxGeometry(w, len, 0.007, wide ? 10 : 1, 8, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const flare = wide ? 1 + (0.5 - p.getY(i) / len) * 0.22 : 1; p.setX(i, p.getX(i) * flare); p.setZ(i, p.getZ(i) + Math.sin((p.getY(i) / len) * 5) * 0.006 - wide * p.getX(i) ** 2 * 2.4); }
      g.computeVertexNormals();
      add(node, g, m, 0, -len / 2, 0);
      this.tails.push({ node, rest: new THREE.Euler(...rot), x: 0, z: 0, vx: 0, vz: 0, k });
      return node;
    };
    if (cs) for (const k of [-1, 1]) for (const q of [0, 1]) strip(this.pelvis, suit, 0.02, 0.2 + q * 0.05, [k * 0.178, -0.01, 0.022 - q * 0.02], [q ? 0.12 : -0.1, 0, k * (0.16 + q * 0.12)], 1.5 + q * 0.3);
    if (belted) strip(this.pelvis, ends, look.tag ? 0.046 : 0.036, look.tag ? 0.31 : 0.27, [-0.004, 0.108, 0.14], [-0.12, 0, -0.17], 1);
    if (belted) strip(this.pelvis, ends, look.tag ? 0.046 : 0.036, look.tag ? 0.28 : 0.23, [0.03, 0.108, 0.14], [-0.12, 0, 0.2], 1.15);
    if (belted) this.sash.push(...this.tails.map(t => t.node));

    if (look.council) { // vạt trước, vạt sau áo dài; dây đồng hồ quả quýt vắt ngang bụng
      const flap = cotton({ map: tex(brocade(look.suit, look.trim, fabric.shade, false), { repeat: [0.42, 0.7] }) }), gold = keep(new THREE.MeshStandardMaterial({ color: 0xe6b442, metalness: 0.9, roughness: 0.24 }));
      add(this.pelvis, loft(smooth([[0.13, 0.168, 0.128], [0.02, 0.198, 0.152], [-0.1, 0.205, 0.158], [-0.19, 0.2, 0.155]]), 40), flap);
      strip(this.pelvis, flap, 0.33, 0.6, [0, -0.08, 0.155], [-0.07, 0, 0], 0.7); strip(this.pelvis, flap, 0.33, 0.62, [0, -0.08, -0.152], [0.07, 0, 0], 0.7);
      add(this.chest, join(Array.from({ length: 15 }, (_, i): THREE.BufferGeometry => { const u = i / 14 * 2 - 1; return new THREE.TorusGeometry(0.0085, 0.0028, 6, 10).rotateY(i % 2 ? 0.8 : -0.8).translate(u * 0.085, 0.13 - (1 - u * u) * 0.045, 0.121 - Math.abs(u) * 0.012); }).concat(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 22).rotateX(Math.PI / 2).translate(0.09, 0.125, 0.115))), gold);
    }
    if (look.judge) { add(this.pelvis, skirt(), suit); add(this.pelvis, goldBelt(), keep(new THREE.MeshStandardMaterial({ color: 0xd9a63a, metalness: 0.8, roughness: 0.3 }))); }

    // đầu
    add(this.head, headShape(false, look.bun, undefined, undefined, false, vis), facial);
    // nhà sư thì cạo trọc: thầy và các chú tiểu
    if (!look.novice && !look.grandpa) add(this.head, headShape(true, look.bun || !!look.elder || !!look.hiphop, st && !st.helmet ? new THREE.Color(st.top) : undefined, st && (st.mullet ? new THREE.Color(look.skin).lerp(new THREE.Color(look.hair), 0.5) : new THREE.Color(look.hair)), !!st?.mullet, vis), hair);
    if (vis.knot) { const k = add(this.head, new THREE.SphereGeometry(1, 20, 14), hair, 0, 0.205, -0.068); k.scale.set(0.03, 0.027, 0.03); }
    if (st?.mullet) { // đuôi tóc xõa tới vai
      const tail = loft(smooth([[0.2, 0.04, 0.012, 0, -0.07], [0.15, 0.066, 0.03, 0, -0.078], [0.07, 0.067, 0.032, 0, -0.082], [0, 0.063, 0.03, 0, -0.082], [-0.06, 0.056, 0.024, 0, -0.088], [-0.1, 0.04, 0.012, 0, -0.096], [-0.112, 0.012, 0.004, 0, -0.1]]), 28), p = tail.attributes.position, col = new Float32Array(p.count * 3), hue = new THREE.Color(st.top);
      for (let i = 0; i < p.count; i++) { const lock = Math.sin(p.getX(i) * 190 + p.getY(i) * 9); p.setZ(i, p.getZ(i) - 0.004 * lock); if (p.getY(i) < -0.05) p.setY(i, p.getY(i) - 0.012 * lock); col.set([hue.r * (0.9 + lock * 0.12), hue.g * (0.9 + lock * 0.12), hue.b * (0.9 + lock * 0.12)], i * 3); }
      tail.setAttribute('color', new THREE.BufferAttribute(col, 3)); tail.computeVertexNormals(); add(this.head, tail, hair);
    }
    for (const s of [-1, 1]) { const ear = add(this.head, new THREE.SphereGeometry(1, 14, 10), bare, s * 0.077 * vis.wide, 0.096, 0.004); ear.scale.set(0.009, 0.026, 0.016); ear.rotation.set(-0.15, s * 0.35, 0); }
    if (st) {
      const gold = keep(new THREE.MeshStandardMaterial({ color: st.chain ?? '#f0bb3c', metalness: 0.9, roughness: 0.24 }));
      // dây chuyền mắt xích và mặt vuông, khuyên tai
      const links: THREE.BufferGeometry[] = [];
      for (let i = 0; i <= 34; i++) { const u = i / 34, a = (u - 0.5) * 4.6, y = 0.385 - 0.13 * Math.pow(Math.cos(a / 2), 2); links.push((nude ? new THREE.TorusGeometry(0.0095, 0.0048, 6, 10).rotateY(i % 2 ? 0.9 : -0.9) : new THREE.SphereGeometry(0.0085, 8, 6)).translate(Math.sin(a) * 0.092, y, 0.02 + Math.cos(a) * (0.085 + (0.385 - y) * 0.26))); }
      if (!nude) links.push(new RoundedBoxGeometry(0.036, 0.044, 0.01, 2, 0.003).translate(0, 0.232, 0.146));
      if (!look.nerd) { add(this.chest, join(links), gold); add(this.head, new THREE.TorusGeometry(0.009, 0.0024, 6, 14), gold, 0.081, 0.068, 0.006); }
      if (nude) add(this.head, new THREE.TorusGeometry(0.009, 0.0024, 6, 14), gold, -0.081, 0.068, 0.006);
      if (look.hiphop) { // mũ len gập vành, băng cổ tay; đũng quần thụng lấp kín gấu áo khi lộn ngược
        add(this.pelvis, new THREE.SphereGeometry(1, 32, 20).scale(0.186, 0.125, 0.14), cotton({ color: st.jeans, map: shade }), 0, -0.085, 0);
        const wool = cotton({ color: look.hiphop, map: shade }), cuff = cotton({ color: st.top, map: shade });
        add(this.head, new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.101, 0.128, 0.124), wool, 0, 0.14, -0.002).rotation.x = -0.12;
        add(this.head, loft([[-0.022, 0.092, 0.113], [-0.024, 0.104, 0.126], [0, 0.107, 0.129], [0.022, 0.105, 0.127], [0.024, 0.096, 0.118]], 40), cuff, 0, 0.152, 0).rotation.x = -0.12;
      }
      if (look.nerd) {
        // kính cận gọng đen, tròng ánh xanh màn hình
        const frame = keep(new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.25, clearcoat: 1 })), lens = new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, roughness: 0.05, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false });
        for (const k of [-1, 1]) {
          const w = 0.025, h = 0.0185, c: V3[] = [[-w, -h * 0.8, 0], [-w * 0.8, -h, 0], [w * 0.8, -h, 0], [w, -h * 0.8, 0], [w, h * 0.8, 0], [w * 0.8, h, 0], [-w * 0.8, h, 0], [-w, h * 0.8, 0]];
          const rim = add(this.head, join(c.map((p, i) => link(p, c[(i + 1) % c.length], 0.0032, 6))), frame, k * 0.031, 0.108, 0.111), glass = add(this.head, new RoundedBoxGeometry(w * 2, h * 2, 0.003, 2, 0.001), lens, k * 0.031, 0.108, 0.111);
          rim.rotation.y = glass.rotation.y = k * 0.16; glass.castShadow = false; add(this.head, link([k * 0.056, 0.113, 0.104], [k * 0.081, 0.108, 0.002], 0.003, 6), frame);
        }
        add(this.head, link([-0.007, 0.113, 0.115], [0.007, 0.113, 0.115], 0.003, 6), frame);
        // tai nghe vắt cổ, dây đeo thẻ nhân viên
        const pad = keep(new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: 0.6 })), hue = keep(new THREE.MeshPhysicalMaterial({ color: st.chain ?? '#e8662c', roughness: 0.35, clearcoat: 0.6 }));
        const arc: V3[] = Array.from({ length: 17 }, (_, i) => { const a = (i / 16 - 0.5) * 3.5; return [Math.sin(a) * 0.1, 0.415 + Math.cos(a) * 0.012, -Math.cos(a) * 0.1 + 0.01]; });
        add(this.chest, join(arc.slice(1).map((p, i) => link(arc[i], p, 0.0095, 8))), pad);
        for (const k of [-1, 1]) { const cup = add(this.chest, new THREE.CylinderGeometry(0.036, 0.04, 0.028, 24), hue, k * 0.093, 0.388, 0.075), soft = add(this.chest, new THREE.TorusGeometry(0.029, 0.01, 8, 24).rotateX(Math.PI / 2), pad, k * 0.079, 0.388, 0.082); cup.rotation.set(0.3, 0, -k * 1.25); soft.rotation.copy(cup.rotation); }
        const strap = keep(new THREE.MeshStandardMaterial({ color: 0x2f6fd0, roughness: 0.7 })), y0 = 0.4;
        add(this.chest, join([-1, 1].flatMap(k => [link([k * 0.075, y0, 0.085], [k * 0.05, 0.28, 0.134], 0.0045, 6), link([k * 0.05, 0.28, 0.134], [0, 0.15, 0.124], 0.0045, 6)])), strap);
        add(this.chest, new RoundedBoxGeometry(0.056, 0.075, 0.005, 2, 0.002), keep(new THREE.MeshStandardMaterial({ map: tex(badgeCard()), roughness: 0.4 })), 0, 0.108, 0.126);
        // bàn phím là binh khí; dây cáp lủng lẳng ở đuôi
        this.weapon = buildBoard(); this.reach = BOARD_TIP; this.inner.add(this.weapon);
        const node = buildCable(); node.position.y = -0.095; this.weapon.add(node);
        this.tails.push({ node, rest: new THREE.Euler(), x: 0, z: 0, vx: 0, vz: 0, k: 1.2, free: true });
      } else if (st.helmet) {
        const shell = keep(new THREE.MeshPhysicalMaterial({ color: st.helmet, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide })), dark = keep(new THREE.MeshPhysicalMaterial({ color: 0x0e0f12, roughness: 0.12, clearcoat: 1 }));
        add(this.head, new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.53).scale(0.104, 0.124, 0.128), shell, 0, 0.134, 0.004).rotation.x = -0.1;
        add(this.head, new RoundedBoxGeometry(0.15, 0.012, 0.075, 2, 0.005), shell, 0, 0.158, 0.135).rotation.x = 0.16; // lưỡi trai
        for (const k of [-1, 1]) { add(this.head, new RoundedBoxGeometry(0.058, 0.034, 0.012, 3, 0.006), dark, k * 0.034, 0.108, 0.106).rotation.y = k * 0.22; add(this.head, link([k * 0.062, 0.114, 0.1], [k * 0.08, 0.11, 0.01], 0.003, 6), dark); add(this.head, link([k * 0.086, 0.12, 0.02], [k * 0.02, -0.012, 0.055], 0.004, 6), dark); }
        add(this.head, link([-0.01, 0.113, 0.113], [0.01, 0.113, 0.113], 0.003, 6), dark);
      } else if (!st.unarmed) {
      const tape = cotton({ color: 0xb3271d, map: shade }), steel = keep(new THREE.MeshStandardMaterial({ color: 0x8d949a, metalness: 0.85, roughness: 0.38 }));
      this.weapon = buildPole(steel, keep(new THREE.MeshStandardMaterial({ color: 0xe4eaee, metalness: 0.95, roughness: 0.16 })), tape, keep(new THREE.MeshStandardMaterial({ color: 0x4e4a46, metalness: 0.6, roughness: 0.6 })));
      this.inner.add(this.weapon); this.loose = this.weapon.clone(); this.loose.visible = false;
      }
    } else if (mt) {
      // mongkol: vòng bện quấn đầu, đuôi thắt phía sau; vòng cổ hoa
      const cord = cotton({ color: mt.trim, map: shade }), red = cotton({ color: mt.shorts, map: shade });
      const ringOf = (n: number, off: number) => join(Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * Math.PI * 2, b = a + 0.2; return link([Math.sin(a) * 0.089, 0.011, Math.cos(a) * 0.108], [Math.sin(b) * 0.089, -0.011, Math.cos(b) * 0.108], 0.0105, 6); }));
      for (const [m, off] of [[cord, 0], [red, 0.5]] as const) { const o = add(this.head, ringOf(18, off), m, 0, 0.162, 0.01); o.rotation.x = -0.14; }
      add(this.head, link([0, 0.15, -0.1], [0, 0.165, -0.16], 0.012, 8), red);
      strip(this.head, cord, 0.018, 0.16, [0.01, 0.16, -0.16], [0.5, 0, 0.16], 1.6); strip(this.head, red, 0.018, 0.14, [-0.01, 0.16, -0.16], [0.55, 0, -0.18], 1.9);
    } else if (look.council || look.judge || look.guard) {
      const gold = keep(new THREE.MeshStandardMaterial({ color: 0xe6b442, metalness: 0.9, roughness: 0.22 }));
      if (look.council) {
        const silk = keep(new THREE.MeshPhysicalMaterial({ color: 0x16141c, roughness: 0.5, sheen: 0.8, sheenColor: new THREE.Color(0x8a86b0) })), hat = add(this.head, turban(), silk, 0, 0.012, 0.004); hat.rotation.x = -0.1; hat.scale.setScalar(1.05);
        for (const k of [-1, 1]) { // kính tròn gọng vàng, ria mép cong vểnh
          const rim = add(this.head, new THREE.TorusGeometry(0.0215, 0.0024, 8, 28), gold, k * 0.031, 0.107, 0.112); rim.rotation.y = k * 0.16; add(this.head, link([k * 0.053, 0.11, 0.105], [k * 0.08, 0.108, 0.004], 0.002, 6), gold);
          add(this.head, join([link([k * 0.003, 0.0545, 0.108], [k * 0.022, 0.05, 0.103], 0.0052, 6), link([k * 0.022, 0.05, 0.103], [k * 0.037, 0.058, 0.093], 0.0036, 6), link([k * 0.037, 0.058, 0.093], [k * 0.041, 0.068, 0.088], 0.0022, 6)]), hair);
        }
        add(this.head, link([-0.01, 0.111, 0.115], [0.01, 0.111, 0.115], 0.0022, 6), gold);
        this.weapon = buildBaton(); this.reach = BATON_TIP; this.inner.add(this.weapon);
      } else if (look.judge) {
        add(this.head, OFFICIAL_HAT().translate(0, -1.462, 0).scale(1.06, 1.05, 1.04), keep(new THREE.MeshPhysicalMaterial({ color: 0x131116, roughness: 0.4, clearcoat: 0.4 })), 0, 0, 0.004);
        add(this.head, join([new THREE.CylinderGeometry(0.014, 0.014, 0.008, 16).rotateX(Math.PI / 2).translate(0, 0.19, 0.12), link([-0.06, 0.158, 0.115], [0.06, 0.158, 0.115], 0.004, 6)]), gold);
        add(this.head, loft(smooth([[0.032, 0.03, 0.012, 0, 0.082], [0.008, 0.04, 0.024, 0, 0.076], [-0.04, 0.034, 0.02, 0, 0.088], [-0.1, 0.022, 0.012, 0, 0.102], [-0.15, 0.002, 0.002, 0, 0.11]]), 20), hair);
        add(this.head, join([-1, 1].flatMap(k => [link([k * 0.004, 0.054, 0.108], [k * 0.028, 0.046, 0.1], 0.005, 6), link([k * 0.028, 0.046, 0.1], [k * 0.044, -0.03, 0.094], 0.0034, 6)])), hair);
      } else {
        const straw = keep(new THREE.MeshStandardMaterial({ color: 0xcaa35a, roughness: 0.8 })), red = keep(new THREE.MeshStandardMaterial({ color: 0xb5231a, roughness: 0.7 })); add(this.head, guardHat(), straw); add(this.head, guardTassel(), red);
        this.weapon = buildRod(); this.reach = ROD_TIP; this.inner.add(this.weapon);
      }
    } else if (look.general) {
      const { metal, ground, coat: hide } = look.general, brass = keep(new THREE.MeshStandardMaterial({ color: 0xe2ac3a, metalness: 0.88, roughness: 0.27 })), plate = (rep: [number, number]) => keep(new THREE.MeshStandardMaterial({ map: tex(scales(metal, ground), { repeat: rep }), metalness: 0.55, roughness: 0.4, side: THREE.DoubleSide }));
      const red = cotton({ color: look.trim, map: shade }), mail = plate([1, 1]);
      // giáp ôm theo cả hông lẫn ngực như lớp áo; hộ tâm kính và cổ giáp gắn vào ngực
      this.inner.add(hips(carve(cuirass(), () => 0.004), mail, this.pelvis, this.chest, hipCaps, HIP, 0.2, waist, 0)); add(this.chest, chestGold(), brass, 0, 0.0, 0); add(this.pelvis, lionBelt(), brass);
      for (const k of [-1, 1]) { const cap = this.caps[k < 0 ? 1 : 0]; add(cap, pauldron(), plate([0.8, 0.5]), 0, 0, 0); add(cap, new THREE.TorusGeometry(0.1, 0.0075, 6, 30).rotateX(Math.PI / 2).scale(0.98, 1, 1.02).translate(0, -0.136, 0), brass); }
      // vạt giáp trước sau và hai bên đùi, áo choàng
      const skirt = plate([0.35, 0.45]);
      strip(this.pelvis, skirt, 0.15, 0.3, [0, 0.06, 0.142], [-0.5, 0, 0], 0.35); for (const k of [-1, 1]) { const s = strip(this.pelvis, skirt, 0.19, 0.36, [k * 0.17, 0.06, 0.05], [-0.62, 0, k * 0.3], 0.3); s.children[0].rotation.y = k * 0.9; }
      strip(this.chest, red, 0.42, 0.62, [0, 0.335, -0.15], [0.3, 0, 0], 1.1); this.tails[this.tails.length - 1].most = 0.55;
      const cap = add(this.head, helmet(), keep(new THREE.MeshStandardMaterial({ color: 0x8a1a14, metalness: 0.6, roughness: 0.32 }))), rim = add(this.head, helmetGold(), brass), guard = add(this.head, neckGuard(), plate([1, 0.4])); for (const o of [cap, rim, guard]) { o.rotation.x = -0.08; o.scale.setScalar(1.04); }
      const node = new THREE.Group(); node.position.set(0, 0.36, 0.022); this.head.add(node); add(node, plume(), keep(new THREE.MeshPhysicalMaterial({ color: 0xc41f18, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color(0xff8a60) }))); this.tails.push({ node, rest: new THREE.Euler(0.5, 0, 0), x: 0, z: 0, vx: 0, vz: 0, k: 1.5 });
      add(this.head, beard(), hair);
      this.weapon = buildGlaive(); this.reach = GLAIVE_TIP; this.inner.add(this.weapon); this.horse = new Horse(hide);
    } else if (look.novice) {
      this.root.scale.setScalar(0.74); this.head.scale.setScalar(1.3); // trẻ con: người bé, đầu to
      // chỏm tóc trước trán và lọn tóc rủ xuống
      const tuft = add(this.head, new THREE.SphereGeometry(1, 24, 16), hair, 0, 0.2, 0.05); tuft.scale.set(0.034, 0.026, 0.036); tuft.rotation.x = 0.45;
      add(this.head, join([-0.014, -0.004, 0.007, 0.016].map((x, i) => link([x, 0.212, 0.07], [x * 1.5 + 0.004, 0.158 - (i % 2) * 0.008, 0.105], 0.0062, 6))), hair);
      const wood = keep(new THREE.MeshPhysicalMaterial({ color: 0x4a1f12, roughness: 0.3, clearcoat: 0.7 })), beads: THREE.BufferGeometry[] = [];
      for (let i = 0; i <= 30; i++) { const u = i / 15 - 1, x = Math.sin(u * 1.7) * 0.105, y = 0.2 + 0.25 * Math.abs(u) ** 1.4; beads.push(new THREE.SphereGeometry(i === 15 ? 0.016 : 0.0115, 10, 8).translate(x, y, Math.sqrt(1 - (x / 0.19) ** 2) * 0.127 + 0.012)); }
      add(this.chest, join(beads), wood);
    } else if (look.grandpa) {
      const scarf = cotton({ map: tex(checkered(), { repeat: [6, 1] }) }), end = cotton({ map: tex(checkered()) });
      // quấn hai vòng quanh chân cổ, nằm trên vai, phía trước trễ xuống ngực; không được chạm cằm
      const wrap = (rings: Ring[], tilt: number, seed: number) => { const g = carve(loft(smooth(rings, 5), 48), (a, y) => 0.004 * Math.sin(a * 3 + y * 150 + seed) + 0.002 * Math.sin(a * 7 - y * 90 + seed)); add(this.chest, g.translate(0, -0.35, 0).rotateX(tilt).translate(0, 0.35, 0), scarf); };
      wrap([[0.322, 0.118, 0.1, 0, 0.004], [0.318, 0.146, 0.122, 0, 0.006], [0.338, 0.154, 0.13, 0, 0.006], [0.362, 0.136, 0.118, 0, 0.004], [0.37, 0.1, 0.092]], 0.2, 0);
      wrap([[0.352, 0.09, 0.084], [0.354, 0.112, 0.102, 0, 0.002], [0.372, 0.114, 0.104, 0, 0.002], [0.39, 0.096, 0.09], [0.392, 0.072, 0.07]], 0.14, 2);
      this.ends = [strip(this.chest, end, 0.075, 0.3, [0.062, 0.325, 0.146], [-0.05, 0, 0.06], 0.9), strip(this.chest, end, 0.075, 0.26, [-0.058, 0.325, 0.146], [-0.05, 0, -0.06], 1)];
      // râu cằm ngắn, ria bạc, kính râm tròn
      add(this.head, loft(smooth([[0.034, 0.032, 0.014, 0, 0.082], [0.012, 0.038, 0.024, 0, 0.076], [-0.02, 0.028, 0.018, 0, 0.084], [-0.05, 0.004, 0.003, 0, 0.09]]), 20), hair);
      add(this.head, join([-1, 1].map(k => link([k * 0.004, 0.055, 0.107], [k * 0.03, 0.046, 0.098], 0.0055, 6))), hair);
      const dark = keep(new THREE.MeshPhysicalMaterial({ color: 0x0b0c10, roughness: 0.08, clearcoat: 1 })), wire = keep(new THREE.MeshStandardMaterial({ color: 0xd8a93a, metalness: 0.9, roughness: 0.25 }));
      for (const k of [-1, 1]) {
        const lens = add(this.head, new THREE.CylinderGeometry(0.0235, 0.0235, 0.005, 26).rotateX(Math.PI / 2), dark, k * 0.031, 0.109, 0.112), rim = add(this.head, new THREE.TorusGeometry(0.0238, 0.0026, 8, 28), wire, k * 0.031, 0.109, 0.113);
        lens.rotation.y = rim.rotation.y = k * 0.16; add(this.head, link([k * 0.055, 0.112, 0.105], [k * 0.08, 0.108, 0.004], 0.0022, 6), wire);
      }
      add(this.head, link([-0.009, 0.113, 0.116], [0.009, 0.113, 0.116], 0.0024, 6), wire);
      this.weapon = buildCane(); this.reach = CANE_TIP; this.inner.add(this.weapon);
      this.slung = this.weapon.clone(); this.slung.visible = false; this.slung.position.set(0.2, -0.12, -0.17); this.slung.rotation.set(0.04, 0, 0.6); this.chest.add(this.slung);
      this.fan = buildFan(); this.fan.visible = false; this.inner.add(this.fan); this.cot = new Cot(); this.cot.root.add(this.shirt!);
    } else if (cs) {
      this.mane(hair, suit, add);
    } else if (look.bun || look.elder) {
      const bun = add(this.head, new THREE.SphereGeometry(0.05, 20, 14), hair, 0, 0.215, -0.068); bun.scale.set(1, 0.85, 1);
      const tie = add(this.head, new THREE.TorusGeometry(0.036, 0.009, 8, 20), trim, 0, 0.193, -0.054); tie.rotation.x = Math.PI / 2 - 0.5;
      if (look.elder) {
        // râu dài tới ngực, ria rủ hai bên
        const beard = add(this.head, loft(smooth([[0.032, 0.03, 0.012, 0, 0.082], [0.008, 0.043, 0.026, 0, 0.074], [-0.03, 0.038, 0.024, 0, 0.084], [-0.09, 0.027, 0.016, 0, 0.1], [-0.15, 0.012, 0.008, 0, 0.108], [-0.18, 0.002, 0.002, 0, 0.11]]), 20), hair); beard.castShadow = true;
        add(this.head, join([-1, 1].flatMap(k => [link([k * 0.004, 0.054, 0.108], [k * 0.026, 0.044, 0.1], 0.0048, 6), link([k * 0.026, 0.044, 0.1], [k * 0.036, -0.01, 0.096], 0.0036, 6)])), hair);
      } else for (const s of [-1, 1]) add(this.head, link([s * 0.074, 0.13, 0.05], [s * 0.071, 0.05, 0.048], 0.0055, 6), hair).scale.x = vis.wide; // tóc mai
    } else if (look.tag || look.plain) { // không quấn khăn: tóc ngắn, tóc mai gọn
      for (const s of [-1, 1]) add(this.head, link([s * 0.074, 0.13, 0.05], [s * 0.072, 0.075, 0.046], 0.0045, 6), hair).scale.x = vis.wide;
    } else {
      const band = add(this.head, loft([[-0.015, 0.0855, 0.104], [-0.01, 0.0885, 0.108], [0.01, 0.0875, 0.107], [0.015, 0.084, 0.103]], 36), belt, 0, 0.155, 0.01); band.rotation.x = -0.12;
      add(this.head, new RoundedBoxGeometry(0.03, 0.026, 0.02, 2, 0.008), belt, 0, 0.143, -0.098);
      strip(this.head, belt, 0.022, 0.2, [0.008, 0.143, -0.104], [0.3, 0, 0.14], 1.6);
      strip(this.head, belt, 0.022, 0.17, [-0.008, 0.143, -0.104], [0.35, 0, -0.16], 1.9);
    }

    if (cs) { // sừng rồng vàng, dây chuyền và khuyên tai tua đỏ
      const gem = keep(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(cs.trim).lerp(new THREE.Color(0xffe9b0), 0.3), metalness: 0.45, roughness: 0.3, clearcoat: 0.5 }));
      const horn: [V3, V3, number][] = [[[0.04, 0.2, 0.035], [0.062, 0.245, 0.025], 0.0115], [[0.062, 0.245, 0.025], [0.1, 0.282, 0.012], 0.0095], [[0.1, 0.282, 0.012], [0.118, 0.335, 0.0], 0.007], [[0.118, 0.335, 0.0], [0.112, 0.372, -0.004], 0.0045], [[0.072, 0.256, 0.022], [0.066, 0.302, 0.03], 0.0065], [[0.1, 0.284, 0.012], [0.142, 0.3, 0.012], 0.006]];
      add(this.head, join([-1, 1].flatMap(k => horn.map(([a, b, w]) => link([a[0] * k, a[1], a[2]], [b[0] * k, b[1], b[2]], w, 10)))), gem);
      for (const k of [-1, 1]) { add(this.head, new THREE.OctahedronGeometry(0.01).scale(0.8, 1.3, 0.8), gem, k * 0.082, 0.056, 0.006); add(this.head, loft([[0, 0.003, 0.003], [-0.01, 0.007, 0.007], [-0.055, 0.01, 0.01], [-0.057, 0.002, 0.002]], 12), suit, k * 0.083, 0.044, 0.006); }
      const chain = add(this.chest, new THREE.TorusGeometry(0.066, 0.0035, 8, 40).rotateX(Math.PI / 2).scale(1, 1, 0.95), gem, 0, 0.402, 0.016); chain.rotation.x = 0.34; add(this.chest, new THREE.OctahedronGeometry(0.013).scale(0.8, 1.2, 0.5), gem, 0, 0.372, 0.09);
    }

    const limb = (l1: number, l2: number, side: number): Limb => {
      const l: Limb = { upper: new THREE.Group(), lower: new THREE.Group(), end: new THREE.Group(), l1, l2, skins: [], cap: this.caps[(l1 === THIGH ? 2 : 0) + (side < 0 ? 1 : 0)], rest: l1 === THIGH ? new THREE.Vector3(0, -1, 0) : ARM_REST(-side) }; // tay, chân số -1 nằm ở phía +x
      this.inner.add(l.upper, l.lower, l.end);
      return l;
    };
    const ink = st && look.nerd ? bare : st && flesh({ map: tex(st.shirtless ? sleeve(look.skin) : tattoo(look.skin)) }), denim = st && cotton({ map: tex(jeans(st.jeans, look.skin)) });
    /** lưới liền qua khớp, có thêm hình dạng lúc gập */
    const wear = (l: Limb, g: THREE.BufferGeometry, m: THREE.Material, joint: number, w: (y: number) => number) => { const o = bind(g, m, l.upper, l.lower, -joint, w); this.inner.add(o); if (o.morphTargetInfluences) l.skins.push(o); return o; };
    let teeCloth: THREE.Material | undefined; const suitOf = () => (teeCloth ??= cotton({ color: st!.tee, map: shade }));
    const arm = (side: number) => {
      const l = limb(UPPER, FORE, side), joint = (r: number, m: THREE.Material, folds = 0) => { const o = shoulder(-side, new THREE.Vector3(-side * 0.215, 0.29, 0), r, this.chest, l.cap, m, folds); this.inner.add(o); return o; };
      const claw = add(l.end, gripShape(side), mt ? wrap! : bare); claw.visible = false; this.claws[side < 0 ? 0 : 1] = claw;
      const elbow = (y: number) => step(-y, UPPER - 0.06, UPPER + 0.06);
      if (cs) {
        wear(l, carve(loft(dense(thin(NAKED_ARM, 0.76)), 36), armFlesh(0.5), armBend(0.45)), bare, UPPER, elbow); joint(0.05, bare);
        add(l.lower, loft(smooth([[-0.17, 0.034, 0.034], [-0.172, 0.04, 0.039], [-0.22, 0.036, 0.034], [-0.262, 0.033, 0.03], [-0.264, 0.027, 0.025]]), 20), suit);
        add(l.end, fistShape(side), bare).scale.setScalar(0.84);
        return l;
      }
      if (mt) {
        wear(l, carve(loft(dense(NAKED_ARM), 32), armFlesh(1.1), armBend(1.1)), bare, UPPER, elbow); joint(0.07, bare);
        // prajioud ở bắp tay, băng quấn từ cổ tay tới nắm đấm
        add(l.upper, loft([[-0.105, 0.058, 0.061], [-0.107, 0.063, 0.066], [-0.133, 0.063, 0.067], [-0.135, 0.058, 0.062]], 22), satin({ color: mt.trim })); add(l.upper, link([side * 0.062, -0.12, 0], [side * 0.075, -0.2, 0.01], 0.006, 6), satin({ color: mt.trim }));
        const turns: Ring[] = []; for (let i = 0; i < 7; i++) { const y = -0.16 - i * 0.016, r = 0.043 - i * 0.0017; turns.push([y, r + 0.002, r - 0.002], [y - 0.013, r + 0.001, r - 0.003], [y - 0.0145, r - 0.002, r - 0.006]); }
        add(l.lower, loft(turns, 20), wrap!); add(l.end, fistShape(side), wrap!);
        return l;
      }
      if (st) {
        if (!nude) wear(l, carve(loft(dense(TEE_SLEEVE), 40), (a, y) => 0.005 * Math.sin(a * 5 + side) * step(-y, 0.05, 0.16) + 0.0035 * Math.sin(a * 2 + y * 60) * step(-y, -0.02, 0.05)), soil(cotton({ color: st.tee, map: shade }), true), UPPER, elbow);
        joint(nude ? 0.067 : 0.07, nude ? ink! : suitOf(), nude ? 0 : 1);
        wear(l, carve(loft(dense(nude ? NAKED_ARM : BARE_ARM), 32), armFlesh(look.nerd ? 0.5 : 0.9), armBend(look.nerd ? 0.5 : 0.85)), ink!, UPPER, elbow);
        if (look.hiphop) {
          add(l.end, palmShape(side), bare);
          add(l.lower, loft([[-0.19, 0.036, 0.034], [-0.192, 0.042, 0.04], [-0.24, 0.041, 0.038], [-0.242, 0.032, 0.03]], 22), cotton({ color: look.hiphop, map: shade }));
          return l;
        }
        const fist = add(l.end, fistShape(side), bare);
        if (look.dance) { // bàn tay xòe, ngón duỗi theo cẳng tay
          const open = add(l.end, palmShape(side).rotateX(-Math.PI / 2).translate(0, -0.03, -0.04), bare); open.visible = false;
          this.hands.push([fist, open]);
          if (side > 0) { this.bulb = buildGarlic(); this.bulb.rotation.x = Math.PI; this.bulb.position.set(0, -0.122, 0.012); this.bulb.visible = false; l.end.add(this.bulb); }
        }
        return l;
      }
      const cover = wear(l, carve(loft(dense(look.plain ? SLIM_SLEEVE : SLEEVE), 32), sleeveFolds(look.plain ? 1.1 : 1.5, side), sleeveBend(1, side)), soil(suit, true), UPPER, elbow), yoke = joint(look.plain ? 0.067 : 0.068, suit, 1);
      if (brawn) { const big = wear(l, carve(loft(dense(BUFF_ARM), 32), armFlesh(1.4), armBend(1.4)), brawn[1], UPPER, elbow); const cap = joint(0.093, brawn[1]); this.buff.push(big, cap); this.dressed.push(cover, yoke); }
      const cuff = look.plain ? null : add(l.lower, loft([[-0.147, 0.0905, 0.087], [-0.15, 0.0945, 0.0905], [-0.168, 0.0965, 0.0925], [-0.172, 0.092, 0.088]], 24), look.tag ? suit : trim); if (brawn && cuff) this.dressed.push(cuff);
      add(l.lower, carve(loft(smooth([[-0.05, 0.045, 0.045], [-0.12, 0.046, 0.043], [-0.2, 0.036, 0.032], [-0.26, 0.029, 0.025], [-0.29, 0.03, 0.026]], 6), 28), (a, y) => armFlesh(0.8)(a, y - UPPER)), bare);
      add(l.end, look.elder || look.palm ? palmShape(side) : fistShape(side), bare);
      return l;
    };
    const sneaker = st && cotton({ color: 0xe9e6df, map: shade, roughness: 0.6 }), rubber = st && keep(new THREE.MeshStandardMaterial({ color: 0xc8321f, roughness: 0.7 }));
    const trousers = look.pants ? cotton({ color: look.pants, map: shade }) : suit, leather = !look.pants ? undefined : keep(new THREE.MeshPhysicalMaterial({ color: 0x17120f, roughness: 0.3, clearcoat: 0.7 }));
    const silk = mt && satin({ map: tex(trunks(mt.shorts, mt.trim)) });
    const leg = (side: number) => {
      const knee = (y: number) => step(-y, THIGH - 0.075, THIGH + 0.075);
      const l = limb(THIGH, SHIN, side);
      if (cs) {
        wear(l, carve(loft(dense(thin(JEANS, 0.86)), 34), legFlesh(0.6), legBend(0.6)), bare, THIGH, knee);
        add(l.upper, carve(loft(dense(SHORT_LEG), 44), shortsFolds(-0.12, 0.4)), suit); add(l.end, footShape(), suit).scale.setScalar(0.9);
        for (const y of [-0.33, -0.375]) add(l.lower, new THREE.TorusGeometry(0.046, 0.006, 6, 24).rotateX(Math.PI / 2 + (y > -0.35 ? 0.25 : -0.25)), suit, 0, y, 0);
        return l;
      }
      if (mt) {
        wear(l, carve(loft(dense(NAKED_LEG), 34), legFlesh(1.1), legBend(1.1)), bare, THIGH, knee);
        add(l.upper, carve(loft(dense(TRUNK_LEG), 56), shortsFolds(-0.235)), silk!);
        add(l.lower, loft([[-0.31, 0.041, 0.047], [-0.313, 0.046, 0.052], [-0.4, 0.04, 0.047], [-0.403, 0.034, 0.041]], 20), wrap!); add(l.end, footShape(), bare);
        return l;
      }
      if (st) {
        wear(l, carve(loft(dense(look.hiphop ? TROUSER : JEANS), 38), look.hiphop ? pantsFolds(1.3, 0.2, 0.8, side) : pantsFolds(1.2, 0.5, 0, side), pantsBend(look.hiphop ? 1.2 : 0.9, side)), look.hiphop ? cotton({ color: st.jeans, map: shade }) : denim!, THIGH, knee);
        const shoe = shoeShape(); add(l.end, shoe.upper, sneaker!); add(l.end, shoe.sole, rubber!);
        return l;
      }
      wear(l, carve(loft(dense(TROUSER), 38), pantsFolds(1.5, 0.3, 1, side), pantsBend(1, side)), trousers, THIGH, knee);
      add(l.lower, carve(loft(smooth([[-0.2, 0.05, 0.055], [-0.32, 0.038, 0.042], [-0.4, 0.031, 0.036], [-0.45, 0.034, 0.042]], 6), 28), (a, y) => legFlesh(0.8)(a, y - THIGH)), bare);
      if (look.pants) { const shoe = shoeShape(); add(l.end, shoe.upper, leather!); add(l.end, shoe.sole, leather!); } else add(l.end, footShape(), bare);
      return l;
    };
    this.arms = [arm(-1), arm(1)];
    this.legs = [leg(-1), leg(1)];
    this.bones();
    if (look.nerd && this.weapon) { this.tote = this.weapon.clone(); this.tote.visible = false; this.tote.position.set(0.02, 0.0, -0.17); this.tote.rotation.set(0.05, 0, 0.5); this.chest.add(this.tote); }
    this.paint = this.mats.map(m => m.color.clone());
  }

  /** tóc dài đen ngả xanh: mái thưa, hai lọn trước vai, chùm lọn xõa sau lưng, nơ đỏ hai bên */
  private mane(hair: THREE.Material, red: THREE.Material, add: (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x?: number, y?: number, z?: number) => THREE.Mesh) {
    const lock = (len: number, w: number, bend: number, seed: number) => {
      const g = loft(smooth(Array.from({ length: 9 }, (_, i): Ring => { const u = i / 8, k = Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.78)) ** 0.7; return [0.02 - u * len, Math.max(0.002, w * k), Math.max(0.002, w * 0.36 * k), bend * u * u + Math.sin(u * 5 + seed) * 0.03 * u, -Math.sin(u * 4 + seed) * 0.02 * u]; })), 14);
      const p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const u = step((0.02 - p.getY(i)) / len, 0.35, 1); c.set([1 + u * 1.6, 1 + u * 3.4, 1 + u * 5.2], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
    };
    const hang = (at: V3, rot: V3, g: THREE.BufferGeometry, k: number) => { const node = new THREE.Group(); node.position.set(...at); this.head.add(node); add(node, g, hair); this.tails.push({ node, rest: new THREE.Euler(...rot), x: 0, z: 0, vx: 0, vz: 0, k, mane: true }); };
    for (let i = 0; i < 9; i++) { const q = (i - 4) / 4, far = Math.abs(q); hang([q * 0.07, 0.15 - far * 0.025, -0.088 + far * 0.045], [0.2 + (i % 2) * 0.1, 0, q * 0.42], lock(0.7 - far * 0.1 + (i % 3) * 0.05, 0.062, q * 0.2, i * 1.7), 0.7 + (i % 3) * 0.15); }
    for (const k of [-1, 1]) { hang([k * 0.079, 0.13, 0.045], [0.02, 0, k * 0.1], lock(0.3, 0.016, k * 0.03, k), 1.1); }
    // mái: các lọn nhọn ôm trán, chừa giữa
    for (const [x, len, tilt] of [[-0.062, 0.075, -0.25], [-0.04, 0.062, -0.12], [-0.017, 0.05, 0.12], [0.012, 0.052, -0.1], [0.036, 0.062, 0.1], [0.06, 0.076, 0.25]]) {
      const f = add(this.head, loft([[0.016, 0.004, 0.003], [0, 0.0155, 0.007], [-len * 0.55, 0.0115, 0.005], [-len, 0.001, 0.001]], 10), hair, x, 0.176, 0.112 - x * x * 9); f.rotation.set(-0.22, x * 7, tilt * 0.6);
      const n = f.geometry.attributes.position.count; f.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    }
    for (const k of [-1, 1]) { const b = add(this.head, join([-1, 1].map(q => new THREE.SphereGeometry(1, 12, 8).scale(0.026, 0.012, 0.007).translate(0.024, 0, 0).rotateZ(q * 0.55 + (q < 0 ? Math.PI : 0) * 0))), red, k * 0.074, 0.185, 0.02); b.rotation.set(0, k > 0 ? 0 : Math.PI, 0); }
  }

  // ---------- bị điện giật ----------
  private skeleton: THREE.Mesh[] = [];
  private paint: THREE.Color[] = [];
  private shade = -1;
  /** bộ xương hoạt hình, chỉ lóe lên khi bị giật */
  private bones() {
    const ivory = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 1.1, 1.3), transparent: true, depthTest: false, depthWrite: false, fog: false });
    const hole = new THREE.MeshBasicMaterial({ color: 0x0a1230, transparent: true, depthTest: false, depthWrite: false, fog: false });
    const put = (g: THREE.Object3D, geo: THREE.BufferGeometry, m = ivory, order = 20) => { const o = new THREE.Mesh(geo, m); o.renderOrder = order; o.visible = false; g.add(o); this.skeleton.push(o); };
    const bone = (len: number, r: number) => join([link([0, -0.02, 0], [0, -len + 0.02, 0], r), ...[-0.012, -len + 0.012].flatMap(y => [-1, 1].map(k => new THREE.SphereGeometry(r * 1.45, 10, 8).translate(k * r * 0.9, y, 0)))]);
    for (const l of this.arms) { put(l.upper, bone(l.l1, 0.014)); put(l.lower, bone(l.l2, 0.012)); put(l.end, join([-1.5, -0.5, 0.5, 1.5].map(i => link([i * 0.009, -0.01, 0], [i * 0.017, -0.085, 0.01], 0.0055, 6)))); }
    for (const l of this.legs) { put(l.upper, bone(l.l1, 0.019)); put(l.lower, bone(l.l2, 0.016)); put(l.end, join([-1, 0, 1].map(i => link([i * 0.01, -0.04, -0.02], [i * 0.022, -0.06, 0.13], 0.008, 6)))); }
    const ribs: THREE.BufferGeometry[] = [link([0, -0.08, -0.02], [0, 0.4, -0.02], 0.014), link([-0.19, 0.31, 0.02], [0.19, 0.31, 0.02], 0.011), link([0, 0.1, 0.09], [0, 0.29, 0.085], 0.011)];
    for (let i = 0; i < 5; i++) ribs.push(new THREE.TorusGeometry(1, 0.075, 6, 28).rotateX(Math.PI / 2 + 0.12).scale(0.105 + Math.sin(i * 0.7 + 0.6) * 0.03, 0.12, 0.085).translate(0, 0.06 + i * 0.05, 0.01));
    put(this.chest, join(ribs));
    put(this.pelvis, join([new THREE.TorusGeometry(0.075, 0.02, 8, 24).scale(1.25, 0.8, 1).translate(0, 0.03, 0.02), link([0, 0, -0.02], [0, 0.14, -0.02], 0.014)]));
    put(this.head, join([new THREE.SphereGeometry(1, 24, 18).scale(0.068, 0.076, 0.08).translate(0, 0.13, 0.01), new RoundedBoxGeometry(0.066, 0.05, 0.06, 3, 0.016).translate(0, 0.048, 0.045)]));
    put(this.head, join([...[-1, 1].map(k => new THREE.SphereGeometry(1, 14, 10).scale(0.019, 0.021, 0.02).translate(k * 0.028, 0.118, 0.075)), new THREE.ConeGeometry(0.009, 0.02, 3).translate(0, 0.085, 0.088), ...[-2, -1, 0, 1, 2].map(i => new RoundedBoxGeometry(0.0035, 0.022, 0.012, 1, 0.001).translate(i * 0.0105, 0.05, 0.076))]), hole, 21);
  }
  /** xray: hiện xương trên nền thân tối; soot 0..1: độ cháy sém */
  shock(xray: boolean, soot: number, lag = false) {
    const k = xray ? 9 : lag ? 7 : Math.round(soot * 8) / 10;
    if (k === this.shade) return;
    this.shade = k;
    for (const b of this.skeleton) b.visible = xray;
    this.mats.forEach((m, i) => { if (xray) m.color.setRGB(0.012, 0.03, 0.12); else if (lag) m.color.copy(this.paint[i]).lerp(ICE, 0.62); else m.color.copy(this.paint[i]).multiplyScalar(1 - k); });
  }

  /** đầu mút của tay/chân đang ra đòn, để vẽ vệt */
  tip(which: 'lh' | 'rh' | 'lf' | 'rf' | 'wp', end: THREE.Vector3, mid: THREE.Vector3) {
    if (which === 'wp') {
      if (!this.weapon?.visible) return;
      this.weapon.updateWorldMatrix(true, false);
      this.weapon.localToWorld(end.set(0, this.crook.u > 0.5 ? CROOK[1] - 0.08 : this.reach, 0)); this.weapon.localToWorld(mid.set(0, this.look.nerd ? 0.08 : this.look.council ? 0.3 : 0.75, 0));
      return;
    }
    const l = (which[1] === 'h' ? this.arms : this.legs)[which[0] === 'l' ? 0 : 1];
    l.end.updateWorldMatrix(true, false); l.lower.updateWorldMatrix(true, false);
    l.end.localToWorld(end.set(0, which[1] === 'h' ? -0.06 : -0.05, 0.03));
    l.lower.localToWorld(mid.set(0, -l.l2 * 0.35, 0));
  }

  /** điểm trên vòng dây quấn quanh thân và hai cánh tay: h 0 ngang hông, 1 ngang ngực (tọa độ thế giới) */
  coil(h: number, a: number, out: THREE.Vector3) {
    const g = h > 0.35 ? this.chest : this.pelvis, y = h > 0.35 ? 0.02 + (h - 0.35) * 0.36 : 0.02 + h * 0.5; return g.localToWorld(out.set(Math.sin(a) * 0.305, y, Math.cos(a) * 0.185));
  }

  /** đai và băng đầu trễ theo chuyển động, luôn muốn rủ xuống */
  private sway(advance: number) {
    const dt = Math.min(2, advance);
    if (dt <= 0) return;
    this.pelvis.updateWorldMatrix(true, false);
    const now = this.pelvis.getWorldPosition(A), move = B.subVectors(now, this.was).divideScalar(dt);
    if (move.length() > 0.3) move.set(0, 0, 0); // vừa đặt lại vị trí
    this.was.copy(now);
    for (const t of this.tails) {
      const front = t.node.position.z > 0;
      const local = C.copy(move).add(T.set(0, 0.035, 0)); // hướng "gió" cộng trọng lực, trong hệ của nút thắt
      local.applyQuaternion(t.node.parent!.getWorldQuaternion(FLAT).invert());
      let wantX = THREE.MathUtils.clamp(Math.atan2(local.z, Math.max(0.012, local.y)), front || t.free ? -1.5 : -0.25, front && !t.free ? 0.12 : 1.5) * 0.9; // không đâm vào người
      let wantZ = THREE.MathUtils.clamp(-Math.atan2(local.x, Math.max(0.012, local.y)), -1.2, 1.2) * 0.8;
      if (t.mane) { let a = Math.atan2(local.z, local.y); if (a < -1.2) a += Math.PI * 2; wantX = THREE.MathUtils.clamp(a, -0.12, 2.9); wantZ = local.y > 0 ? THREE.MathUtils.clamp(wantZ, -0.5, 0.5) : 0; }
      if (t.most) { wantX = Math.min(wantX, t.most); wantZ *= 0.4; }
      t.vx = (t.vx + (wantX - t.x) * 0.09 * t.k * dt) * Math.pow(0.84, dt); t.vz = (t.vz + (wantZ - t.z) * 0.09 * t.k * dt) * Math.pow(0.84, dt);
      t.x += t.vx * dt; t.z += t.vz * dt;
      t.node.rotation.set(t.rest.x + t.x, 0, t.rest.z + t.z);
    }
  }

  /** chớp sáng khi trúng đòn */
  flash(amount: number) {
    if (this.horse) for (const m of this.horse.mats) m.emissive.setRGB(amount * 0.8, amount * 0.7, amount * 0.5);
    for (const m of this.mats) m.emissive.setRGB(amount, amount * 0.85, amount * 0.6);
  }

  update(f: Fighter, clock: number, foe: Fighter, salute: number, advance: number, foeRig: Rig) {
    const key = f.state === 'attack' || f.state === 'throwing' ? f.state + f.move : f.state + (f.state === 'guard' ? f.low : '');
    // cùng một đòn lặp lại cũng phải hòa trộn lại từ đầu
    if (key !== this.key || (f.state === 'attack' && f.t < this.lastT)) { this.key = key; this.from = this.pose; this.blend = 0; }
    // cú lật ngang kết thúc đúng ở thế nằm, chỉ khác cách ghi góc: không hòa trộn
    if (f.state === 'down' && this.from.flip[0]) this.blend = 99;
    // vừa bị lật xuống đã rơi khỏi mép: bắt đầu từ thế nằm, đừng xoay ngược cú lật
    if (f.state === 'ringout' && this.from.flip[0]) this.from = poseFor({ ...f, state: 'down', t: 0 }, clock, foe);
    this.lastT = f.t;
    const lag = f.state === 'lag'; if (lag) advance = 0; // đứng hình: giữ nguyên tư thế đang có, vải cũng đứng yên
    // đứng dưới đất đánh tay không thì giắt gậy ra sau lưng
    const strip = f.move === 'hulk' && (f.state === 'attack' || f.state === 'throwing'), slung = !!this.slung && f.afoot && f.move !== 'cotK' && !strip;
    const serving = f.move === 'coffee' && f.state === 'attack' && f.t > 5 && f.t < total(MOVES.coffee) - 8; if (this.tote) this.tote.visible = serving;
    this.stain.value = f.stain ? Math.min(1, this.stain.value + 0.12 * Math.max(advance, this.stain.value ? 0 : 1)) : 0;
    if (this.weapon) this.weapon.visible = f.armed && !slung && !serving && !(strip && f.afoot);
    if (this.slung) this.slung.visible = slung;
    this.blend += advance;
    let to = lag ? this.pose : poseFor(f, clock, foe);
    const relaxed = this.cot && (salute > 0.5 || hasFan(f)), beat = performance.now() * 0.06;
    if (salute > 0) to = mix(to, this.cot ? fanning(beat) : saluteOf(f), salute);
    if (this.fan) this.fan.visible = !!relaxed;
    // đòn dừng ở mặt trước thân đối thủ thay vì xuyên qua
    if (f.state === 'attack' && Math.abs(to.body[0]) < 20 && foe.state !== 'down') {
      const max = Math.max(0.45, Math.hypot(foe.x - f.x, foe.z - f.z) - (foeRig.cot && onCot(foe) ? -0.12 : foeRig.horse && onHorse(foe) ? 0.3 : 0.14));
      const cut = (p: V3): V3 => (p[2] > max ? [p[0], p[1], max] : p);
      to = { ...to, lh: cut(to.lh), rh: cut(to.rh), lf: cut(to.lf), rf: cut(to.rf) };
      if (this.weapon?.visible && f.move !== 'hurl' && MOVES[f.move!].startup <= f.t + 6) { // rụt cán lại để mũi dao dừng ở mặt trước đối thủ
        const n = this.reach * to.wd[2] / Math.hypot(...to.wd), room = Math.hypot(foe.x - f.x, foe.z - f.z) - 0.16;
        if (n > 0) to = { ...to, rh: [to.rh[0], to.rh[1], Math.max(-0.42, Math.min(to.rh[2], room - n))] };
      }
    }
    const riding = !!this.horse && (onHorse(f) || salute > 0);
    if (riding) to = twist(to, this.horse!.carry(f, clock, advance, salute > 0), SEAT);
    const n = blendFrames(f), k = Math.min(1, this.blend / n);
    this.pose = k < 1 ? mix(unwind(this.from, to), to, k * k * (3 - 2 * k)) : to;
    this.root.position.set(f.x, f.y, f.z);
    this.root.rotation.set(f.pitch, f.face, f.lean, 'YXZ');
    if (this.horse) { if (!riding) this.horse.wait(f, f.state === 'getup' && f.t > 3 ? 0.24 : 0, advance, clock); this.rise = riding ? Math.min(1, this.rise + Math.max(advance, salute > 0 ? 1 : 0) / 5) : Math.max(0, this.rise - advance / 4); }
    if (this.look.council) this.aimCrook(f, foe, foeRig);
    this.apply(f.state === 'throwing' && f.move === 'scissor' ? this.gripLegs(this.pose, f, foeRig, foe.state === 'ringout' ? foe.t : 0) : f.state === 'throwing' && f.move === 'garlic' ? this.feed(this.pose, f, foeRig) : this.locks(this.pose, f, foe, foeRig));
    if (this.fan?.visible) { // quạt trong nắm tay trái, phe phẩy về phía mặt
      const hand = this.arms[0].end, w = Math.sin((salute > 0.5 ? beat : clock) * 0.13 + 0.7);
      this.fan.position.set(0, -0.05, 0.02).applyQuaternion(hand.quaternion).add(hand.position);
      this.fan.rotation.set(-0.5 + w * 0.4, -0.35, 0.3 + w * 0.12);
    }
    if (this.cot) {
      if (this.cot.parked || f.afoot && f.state === 'attack') { /* võng đang lăn một mình, View đặt chỗ */ }
      else if (onCot(f) || salute > 0) this.cot.carry(f.x, f.y, f.z, f.face, this.body, PIVOT, this.pose.body[1] * D);
      else this.cot.wait(f.x, f.z, f.face, f.state === 'getup' && f.t > 4 || f.afoot && (f.state === 'hit' || f.state === 'block') ? 0.2 : 0, advance, clock);
    }
    if (this.rope) {
      const at = (o: THREE.Object3D, x: number, y: number, z: number) => { o.updateWorldMatrix(true, false); return o.localToWorld(new THREE.Vector3(x, y, z)); };
      const on = salute > 0.5 || onRope(f), [L, R] = this.arms, up = at(R.end, 0, -0.05, 0.03), mid = at(this.pose.lh[0] < 0.2 ? L.end : R.end, 0, -0.06, 0.03), hip = at(this.pelvis, 0.02, 0.02, 0.17), foot = at(this.legs[0].end, -0.03, 0, 0.03);
      const path = this.pose.wr[2] > 0.5 ? [foot, at(this.legs[1].end, 0.02, 0, 0.05), hip, hip.clone().add(new THREE.Vector3(0, -0.5, 0)), hip.clone().add(new THREE.Vector3(0, -0.95, 0))] : [up, mid, hip, foot, new THREE.Vector3(foot.x, Math.max(0.03, foot.y - 0.75), foot.z)];
      const w = salute > 0.5 ? 0 : roping(f);
      if (w > 0) up.lerp(at(L.end, 0, -0.06, 0.03), w); // tay trái giữ dây thay tay phải
      this.rope.cut = w >= 1; this.grip.copy(up); // phần dưới tay do Lasso vẽ tiếp, vẫn là sợi dây này
      this.rope.update(f.x, f.z, on, path, advance > 0 ? advance : salute > 0 ? 1 : 0, clock);
    }
    if (this.horse) { const hand = this.arms[0].end; hand.updateWorldMatrix(true, false); this.horse.hold(riding && this.pose.wg[0] < 0.5 && !(f.state === 'guard' && !f.low) ? hand.localToWorld(new THREE.Vector3(0, -0.05, 0.02)) : null); }
    if (this.shirt) this.undress(strip && salute <= 0 ? f : null);
    this.sway(advance);
  }
  /** Thầy Ông Nội xé áo, quăng lên võng, cơ bắp phồng lên theo nhịp gồng */
  private undress(f: Fighter | null) {
    const C = HULK, S = THREE.MathUtils.smoothstep, t = !f ? 0 : f.state === 'throwing' ? 999 : f.t, bare = !!f && f.afoot && t >= C.rip;
    for (const o of this.dressed) o.visible = !bare; for (const o of this.buff) o.visible = bare;
    for (const o of this.ends) { o.position.z = bare ? 0.186 : 0.146; o.scale.y = bare ? 0.5 : 1; } // ngực nở ra thì đuôi khăn nằm ngoài và vắt ngắn lại, đừng lún vào
    this.swell.value = -0.022 + 0.022 * S(t, C.rip + 4, C.flex + 6) + (bare && t < 999 ? Math.max(0, Math.sin((t - C.flex) * 0.35)) * 0.006 * S(t, C.flex, C.flex + 6) : 0);
    const cloth = this.shirt!, home = this.cot!.root; cloth.visible = bare; if (!bare) return;
    const u = S(t, C.fling, C.fling + 16); home.updateWorldMatrix(true, false);
    if (t <= C.fling) { this.arms[1].end.updateWorldMatrix(true, false); this.drop.copy(home.worldToLocal(this.arms[1].end.localToWorld(new THREE.Vector3(0, -0.12, 0)))); }
    cloth.position.lerpVectors(this.drop, A.set(0, 0.72, -0.05), u); cloth.position.y += Math.sin(u * Math.PI) * 0.7; cloth.rotation.set(-1.35 * u, u * 5.6, (1 - u) * 0.5);
  }
  private lastT = 0;

  /** đặt thẳng vào một tư thế trên xe, không qua trạng thái trận đấu */
  sit(x: number, y: number, z: number, h: number, pitch: number, lean: number, pose: Pose, advance: number, hands = 1) {
    const k = Math.min(1, 0.25 * advance), hk = Math.min(1, hands < 1 ? hands * advance : 1), was = this.pose;
    this.pose = mix(this.pose, pose, k); const at = mix(was, pose, hk); this.pose = { ...this.pose, lh: at.lh, rh: at.rh, lf: at.lf, rf: at.rf };
    this.root.position.set(x, y, z); this.root.rotation.set(pitch, h, lean, 'YXZ');
    this.apply(this.pose);
  }

  openHands(on: boolean) { if (this.claws.some(c => c.visible)) return; for (const [fist, open] of this.hands) { fist.visible = !on; open.visible = on; } }

  /** củ tỏi trong tay phải, chỉ Khá Bảnh có */
  private bulb?: THREE.Object3D;
  holdGarlic(on: boolean) { if (this.bulb) this.bulb.visible = on; }

  /** đặt đồ vật vào nắm tay */
  hold(which: 'lh' | 'rh', o: THREE.Object3D) { this.arms[which === 'lh' ? 0 : 1].end.add(o); }

  /** tháo hoặc thắt lại đai */
  wearBelt(on: boolean) { for (const o of this.sash) o.visible = on; }

  /** vị trí cổ trong thế giới, để đòn kẹp cổ bám vào */
  neck(out: THREE.Vector3, y = 0.4) {
    this.chest.updateWorldMatrix(true, false);
    return this.chest.localToWorld(out.set(0, y, 0));
  }

  /** vị trí miệng trong thế giới */
  mouth(out: THREE.Vector3, z = 0.1) {
    this.head.updateWorldMatrix(true, false);
    return this.head.localToWorld(out.set(0, MOUTH_Y, z));
  }
  turn(out: THREE.Quaternion) { return this.head.getWorldQuaternion(out); }

  /** đưa củ tỏi tới đúng miệng đối thủ, tay trái giữ bên má và gáy */
  private feed(p: Pose, f: Fighter, foe: Rig): Pose {
    const S = THREE.MathUtils.smoothstep, w = S(f.t, 2, GARLIC.pull) * (1 - S(f.t, GARLIC.release, GARLIC.release + 9));
    if (w <= 0) return p;
    this.placeBody(p);
    this.inner.updateWorldMatrix(true, false);
    const m = this.inner.worldToLocal(foe.mouth(new THREE.Vector3())), j = jam(f.t);
    const go = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
    return { ...p, rh: go(p.rh, [m.x - 0.02 - (1 - j) * 0.07, m.y - 0.052 - (1 - j) * 0.045, m.z - 0.088 - (1 - j) * 0.22]), lh: go(p.lh, [m.x + 0.125, m.y - 0.05, m.z + 0.03]) };
  }

  /** đầu móc của ba toong: u là đã quay ra trước tới đâu, at là chỗ tâm móc nhắm tới (theo người cầm) */
  private crook = { u: 0, at: new THREE.Vector3() };
  private aimCrook(f: Fighter, foe: Fighter, foeRig: Rig) {
    const S = THREE.MathUtils.smoothstep, m = MOVES.baH, t = f.t, c = this.crook, hooked = f.state === 'throwing' && f.move === 'baH';
    if (f.state === 'attack' && f.move === 'baH') { // vung ngang từ bên trái vào ngang cổ
      c.u = S(t, 2, 13) * (1 - S(t, m.startup + m.active + 5, total(m) - 4));
      c.at.set(0.5 * (1 - S(t, 12, m.startup)), 1.5, Math.min(1.5, Math.max(0.8, Math.hypot(foe.x - f.x, foe.z - f.z) - 0.02)));
    } else if (hooked) {
      c.u = 1 - S(t, HOOK.kick + 8, HOOK.total - 6);
      if (foe.state === 'thrown') { this.placeBody(this.pose); c.at.lerp(this.inner.worldToLocal(foeRig.neck(new THREE.Vector3(), 0.415)), S(t, 0, 4)); }
      else c.at.lerp(A.set(0.1, 1.62, 0.7), 0.12); // đạp văng rồi thì móc tuột ra
    } else c.u = 0;
  }

  /** đòn khóa của Kenji: kéo bàn tay tới đúng chỗ nắm trên người kia */
  private locks(p: Pose, f: Fighter, foe: Fighter, foeRig: Rig): Pose {
    const S = THREE.MathUtils.smoothstep, on = f.state === 'throwing', a = on ? f : foe, o = on ? foe : f;
    if (a.state !== 'throwing' || (o.state !== 'thrown' && o.state !== 'down')) return p;
    const pull = (from: V3, world: THREE.Vector3, w: number): V3 => { const b = this.inner.worldToLocal(world); return [from[0] + (b.x - from[0]) * w, from[1] + (b.y - from[1]) * w, from[2] + (b.z - from[2]) * w]; };
    if (a.move === 'legbar') {
      const w = S(a.t, 0, 9) * (1 - S(a.t, LEGBAR.release, LEGBAR.release + 8)); if (w <= 0) return p;
      this.placeBody(p);
      const at = (dx: number, dy: number, dz: number) => { const q = ankle(a.t), x = q[0] + dx, z = q[2] + dz, s = Math.sin(a.face), c = Math.cos(a.face); return new THREE.Vector3(a.x + x * c + z * s, a.y + q[1] + dy, a.z - x * s + z * c); };
      return on ? { ...p, lh: pull(p.lh, at(0.05, 0.05, 0.03), w), rh: pull(p.rh, at(-0.05, 0.03, 0.12), w), le: [1, -0.3, 0], re: [-1, -0.3, 0] } : { ...p, lf: pull(p.lf, at(0, 0, 0), w), lk: [0, 0, 1] };
    }
    if (a.move === 'toeH') {
      const w = S(a.t, 0, HOIST.grab) * (1 - S(a.t, HOIST.toss - 3, HOIST.toss)); if (w <= 0 || !on) return p;
      this.placeBody(p); foeRig.pelvis.updateWorldMatrix(true, false);
      // hai người quay mặt vào nhau nên chân trái kẹp bên phải đối thủ
      const side = (x: number) => foeRig.pelvis.localToWorld(new THREE.Vector3(x, 0.14, -0.02));
      return { ...p, lf: pull(p.lf, side(-0.2), w), rf: pull(p.rf, side(0.2), w) };
    }
    if (a.move === 'hulk') { // một tay bóp ngang cổ; người bị bóp bấu vào cổ tay
      const w = S(a.t, 0, 5) * (1 - S(a.t, HULK.toss - 1, HULK.toss + 1)); if (w <= 0) return p;
      this.placeBody(p);
      if (on) return { ...p, rh: pull(p.rh, foeRig.neck(new THREE.Vector3(), 0.4).add(new THREE.Vector3(-Math.sin(a.face) * 0.05, -0.02, -Math.cos(a.face) * 0.05)), w) };
      const arm = foeRig.arms[1].lower; arm.updateWorldMatrix(true, false); const hold = (y: number) => arm.localToWorld(new THREE.Vector3(0, y, 0));
      return { ...p, lh: pull(p.lh, hold(-0.16), w * 0.9), rh: pull(p.rh, hold(-0.21), w * 0.9) };
    }
    if (a.move === 'armbar') {
      const w = S(a.t, 1, 9) * (1 - S(a.t, ARMBAR.release, ARMBAR.release + 8)); if (w <= 0) return p;
      this.placeBody(p);
      const at = (dx: number, dy: number, dz: number) => { const q = wrist(a.t), x = q[0] + dx, z = q[2] + dz, s = Math.sin(a.face), c = Math.cos(a.face); return new THREE.Vector3(a.x + x * c + z * s, a.y + q[1] + dy, a.z - x * s + z * c); };
      return on ? { ...p, lh: pull(p.lh, at(0.03, -0.01, 0.0), w), rh: pull(p.rh, at(-0.03, 0.0, 0.09), w), le: [1, -0.2, 0], re: [-1, -0.2, 0] } : { ...p, lh: pull(p.lh, at(0, 0, 0.03), w) };
    }
    if (a.move === 'rnc') {
      const C = RNC, gone = 1 - S(a.t, C.release, C.release + 9);
      this.placeBody(p);
      const mine = (x: number, y: number, z: number) => { this.chest.updateWorldMatrix(true, false); return this.chest.localToWorld(new THREE.Vector3(x, y, z)); };
      if (on) {
        // tay phải luồn dưới cằm, bám vào bắp tay trái của chính mình; tay trái gập lên ôm sau gáy đối thủ mà đẩy tới
        const r = S(a.t, C.turn - 6, C.wrap) * gone, l = S(a.t, C.wrap - 2, C.wrap + 12) * gone, first = 1 - S(a.t, C.turn, C.wrap + 4);
        foeRig.head.updateWorldMatrix(true, false);
        const nape = foeRig.head.localToWorld(new THREE.Vector3(0.125, 0.125, -0.075));
        return { ...p, rh: pull(p.rh, mine(0.16 - first * 0.1, 0.33 + first * 0.06, 0.2 + first * 0.1), r), lh: pull(p.lh, nape, l), re: [-0.15, -0.12 - first * 0.4, 1], le: [0.75, 0.05, 1] };
      }
      // hai tay cố gỡ cẳng tay đang siết; tay trái buông ra đập sàn, sau cùng cả hai rũ xuống
      const w = S(a.t, C.turn + 2, C.wrap + 2) * (1 - S(a.t, C.last - 2, C.last + 8)), arm = foeRig.arms[1].lower; if (w <= 0) return p;
      arm.updateWorldMatrix(true, false);
      const hold = (y: number) => arm.localToWorld(new THREE.Vector3(0, y, 0.045)).add(new THREE.Vector3(0, -0.095, 0)), slap = S(a.t, C.tap - 8, C.tap);
      return { ...p, rh: pull(p.rh, hold(-0.03), w), lh: pull(p.lh, hold(-0.17), w * (1 - slap)), re: [-1, -0.9, 0.3], le: slap > 0.5 ? p.le : [1, -0.9, 0.3] };
    }
    return p;
  }

  /** kéo hai cổ chân tới hai bên cổ đối thủ (xoay theo thân người đánh), gối mở ra ngoài để vòng qua */
  private gripLegs(p: Pose, f: Fighter, foe: Rig, fallen: number): Pose {
    const open = 1 - THREE.MathUtils.smoothstep(f.t, 0, 9);
    const w = (1 - THREE.MathUtils.smoothstep(f.t, SCISSOR.release, SCISSOR.release + 8)) * (1 - THREE.MathUtils.smoothstep(fallen, 0, 8)); // đối thủ rơi đài thì buông chân
    if (w <= 0) return p;
    this.placeBody(p);
    const neck = foe.neck(new THREE.Vector3()), axis = new THREE.Vector3(1, 0, 0).transformDirection(this.inner.matrixWorld);
    // đối thủ đã nằm: chân phải vắt ngang trên cổ, chân trái luồn dưới gáy, dù thân đã ngồi dậy
    const lain = THREE.MathUtils.smoothstep(f.t, SCISSOR.slam - 8, SCISSOR.slam);
    axis.lerp(new THREE.Vector3(0.25 * Math.cos(f.face), -1, -0.25 * Math.sin(f.face)), lain).normalize();
    const local = (side: number): V3 => {
      const at = neck.clone().addScaledVector(axis, side).add(new THREE.Vector3(Math.sin(f.face) * 0.13, 0, Math.cos(f.face) * 0.13));
      at.y = Math.max(at.y, 0.07);
      return this.inner.worldToLocal(at).toArray() as V3;
    };
    const mix = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
    const s = 0.09 + open * 0.3;
    return { ...p, lf: mix(p.lf, local(s)), rf: mix(p.rf, local(-s)), lk: mix(p.lk, [1, 0, 0.35 + lain]), rk: mix(p.rk, [-1, 0, 0.35 + lain]) };
  }

  private placeBody(p: Pose) {
    this.body.position.set(p.flip[1], PIVOT + p.body[2], 0);
    this.body.rotation.set(p.body[0] * D, p.body[1] * D, p.flip[0] * D, 'ZXY');
    this.inner.position.y = -PIVOT;
    if (this.horse && this.rise > 0) { // đi theo lưng ngựa: chồm, nhổng, xoay
      const t = this.horse.trunk, u = this.rise; FLAT.identity().slerp(t.quaternion, u); C.copy(t.position).sub(A.set(0, 0, HORSE_REST).applyQuaternion(t.quaternion)).multiplyScalar(u);
      this.body.position.applyQuaternion(FLAT).add(C); this.body.quaternion.premultiply(FLAT);
    }
    this.inner.updateWorldMatrix(true, false);
  }

  private apply(p: Pose) {
    this.placeBody(p);

    const rot = (g: THREE.Object3D, r: V3) => g.quaternion.setFromEuler(E.set(r[0] * D, r[1] * D, r[2] * D, 'XZY'));
    this.pelvis.position.fromArray(p.pel);
    rot(this.pelvis, p.hip);
    rot(this.chest, p.chest);
    // thắt lưng nằm giữa hông và ngực nên nghiêng theo cả hai
    A.set(0, 0.1, 0).applyQuaternion(this.pelvis.quaternion).add(this.pelvis.position);
    this.chest.position.copy(A).add(B.set(0, 0.1, 0).applyQuaternion(this.chest.quaternion));
    this.head.position.set(0, 0.447, 0).applyQuaternion(this.chest.quaternion).add(this.chest.position);
    this.head.quaternion.setFromEuler(E.set((p.head[0] + p.chest[0] * 0.35) * D, p.head[1] * D, (p.head[2] + p.chest[2] * 0.4) * D, 'XZY'));

    this.solve(this.arms[1], this.chest, -0.215, 0.29, p.rh, p.re, false);
    let lh = p.lh;
    if (this.weapon?.visible) {
      // cán đi qua nắm tay phải theo hướng wd; tay trái bám vào cán
      const dir = X.fromArray(p.wd).normalize().clone(), hand = this.arms[1].end;
      this.weapon.position.set(0, -0.05, 0.02).applyQuaternion(hand.quaternion).add(hand.position);
      Z.set(0, 1, 0).addScaledVector(dir, -dir.y); if (Z.lengthSq() < 0.01) Z.set(0, 0, -1).addScaledVector(dir, dir.z);
      Z.normalize(); X.crossVectors(dir, Z);
      this.weapon.quaternion.setFromRotationMatrix(M.makeBasis(X, dir, Z));
      if (p.wr[0]) this.weapon.quaternion.multiply(FLAT.setFromAxisAngle(UP, p.wr[0] * D));
      if (this.crook.u > 0) { // quay đầu móc ra trước: tay trượt về phía mũi gậy, tâm móc nằm đúng ở at
        const { u, at } = this.crook, grip = this.weapon.position.clone(), way = new THREE.Vector3().subVectors(at, grip).normalize(), side = new THREE.Vector3();
        for (let i = 0; i < 2; i++) { side.crossVectors(UP, way).normalize(); way.copy(at).addScaledVector(side, -CROOK[0]).sub(grip); if (i === 0) way.normalize(); }
        const slide = CROOK[1] + way.length(); way.normalize(); side.addScaledVector(way, -side.dot(way)).normalize();
        const q = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(side, way.clone().negate(), new THREE.Vector3().crossVectors(side, way.clone().negate())));
        this.weapon.quaternion.slerp(q, u); this.weapon.position.copy(grip).addScaledVector(A.set(0, 1, 0).applyQuaternion(this.weapon.quaternion), -slide * u);
      }
      if (p.wr[1]) { // đặt nằm ngang trên đùi, mặt phím ngửa lên
        this.weapon.position.lerp(A.set(-0.166, p.pel[1] + 0.175, p.pel[2] + 0.37), p.wr[1]);
        this.weapon.quaternion.slerp(FLAT.setFromRotationMatrix(M.makeBasis(A.set(0, 0, 1), B.set(1, 0, 0), C.set(0, 1, 0))), p.wr[1]);
      }
      const g = this.weapon.position, k = p.wg[0], d = p.wg[1];
      lh = [0, 1, 2].map(i => p.lh[i] + (g.getComponent(i) + dir.getComponent(i) * d - p.lh[i]) * k) as V3;
    }
    this.solve(this.arms[0], this.chest, 0.215, 0.29, lh, p.le, false);
    this.point = this.weapon ? 0 : p.wr[1];
    this.solve(this.legs[0], this.pelvis, HIP_W, -0.03, p.lf, p.lk, true);
    this.solve(this.legs[1], this.pelvis, -HIP_W, -0.03, p.rf, p.rk, true);
  }

  private aim(g: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, fwd: THREE.Vector3) {
    Y.subVectors(from, to).normalize();
    X.crossVectors(Y, fwd);
    if (X.lengthSq() < 1e-6) X.set(1, 0, 0);
    X.normalize();
    Z.crossVectors(X, Y);
    g.position.copy(from);
    g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  }

  private solve(l: Limb, parent: THREE.Object3D, x: number, y: number, target: V3, pole: V3, isLeg: boolean) {
    A.set(x, y, 0).applyQuaternion(parent.quaternion).add(parent.position);
    T.fromArray(target);
    C.subVectors(T, A);
    const d = Math.min(Math.max(C.length(), Math.abs(l.l1 - l.l2) + 0.05), l.l1 + l.l2 - 0.004);
    C.normalize();
    T.copy(A).addScaledVector(C, d);
    // gập càng sâu, bắp thịt càng phồng và vải càng dồn nếp
    const bend = Math.min(1, Math.max(0, 1 - d / (l.l1 + l.l2)) / 0.5); for (const o of l.skins) o.morphTargetInfluences![0] = bend;
    // khớp giữa nằm về phía vectơ pole
    POLE.fromArray(pole);
    POLE.addScaledVector(C, -POLE.dot(C));
    if (POLE.lengthSq() < 1e-6) POLE.set(0, 0, 1);
    POLE.normalize();
    const a = (l.l1 * l.l1 - l.l2 * l.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l.l1 * l.l1 - a * a));
    B.copy(A).addScaledVector(C, a).addScaledVector(POLE, h);
    const fwd = POLE.clone();
    // gốc chi: xoay theo hướng xương đùi, cánh tay so với thân
    Y.subVectors(B, A).normalize().applyQuaternion(FLAT.copy(parent.quaternion).invert());
    l.cap.position.copy(A); l.cap.quaternion.setFromUnitVectors(l.rest, Y); if (isLeg) l.cap.quaternion.slerp(FLAT.identity(), 0.2); l.cap.quaternion.premultiply(parent.quaternion);
    this.aim(l.upper, A, B, fwd);
    this.aim(l.lower, B, T, fwd);
    l.end.position.copy(T);
    if (!isLeg) { l.end.quaternion.copy(l.lower.quaternion); return; }
    // chân chạm đất thì bàn chân nằm phẳng, đá lên thì vuông góc ống chân
    const up = THREE.MathUtils.smoothstep(T.y, 0.13, 0.4);
    const flat = FLAT.setFromAxisAngle(UP, Math.atan2(pole[0], Math.max(0.2, pole[2])));
    l.end.quaternion.copy(flat).slerp(l.lower.quaternion, Math.max(up, this.point));
    if (this.point) l.end.quaternion.multiply(FLAT.setFromAxisAngle(SIDE, this.point * 1.1));
  }
  /** duỗi mũi chân 0..1 */
  private point = 0;
}
const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), FLAT = new THREE.Quaternion();
