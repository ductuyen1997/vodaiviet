/** Võ sĩ: thân, tay áo và ống quần là lưới liền uốn theo khớp; tay chân điều khiển bằng IK hai đốt. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MOVES } from '../sim/moves';
import { HOIST, LEGBAR, ARMBAR, GARLIC, RNC, SCISSOR, type Fighter } from '../sim/sim';
import { blendFrames, jam, mix, poseFor, SALUTE, saluteOf, unwind, type Pose, type V3, fanning, hasFan, onCot, onRope, wrist, ankle } from './poses';
import { buildCane, buildFan, CANE_TIP, Cot } from './cot';
import { buildGarlic } from './props';
import { Rope } from './rope';
import { BOARD_TIP, buildBoard, buildCable } from './robot';
import { join, link, loft, skin as bind, smooth, type Ring } from './shapes';
import { sequins, baba, checkered, cloth, face, type Mood, jacket, jeans, rankBelt, badgeCard, sleeve, strands, torso, trunks, waistband, tattoo, tee, tex } from './textures';

export interface Look { suit: string; trim: string; belt: string; badge: string; skin: string; hair: string; bun: boolean; /** võ phục Vovinam: chữ trên bảng tên ngực phải, kèm phù hiệu và đai trắng sọc xanh đỏ */ tag?: string; /** không quấn khăn đầu */ plain?: boolean; /** chú tiểu: người nhỏ, đầu cạo chừa chỏm, đeo tràng hạt */ novice?: boolean; /** Thầy Ông Nội: áo bà ba, khăn rằn, kính râm tròn, nằm võng cầm gậy */ grandpa?: boolean; /** có thêm bàn tay xòe để múa */ dance?: boolean; /** nghệ sĩ xiếc: áo liền thân kim sa, váy xòe ngắn, vương miện lông vũ; màu áo, viền, quần tất */ circus?: { dress: string; trim: string; tights: string }; /** dân hiphop: mũ len, quần thụng, bàn tay xòe chống sàn; màu mũ */ hiphop?: string; /** Anh IT: kính cận, tai nghe, thẻ nhân viên, cầm bàn phím */ nerd?: boolean; /** thầy già: búi tóc, râu dài, bàn tay mở */ elder?: boolean; /** bàn tay mở */ palm?: boolean; /** võ sĩ Muay Thái: cởi trần, quần đấu; màu quần, viền, băng quấn */ muay?: { shorts: string; trim: string; wrap: string }; back?: [string, string]; street?: { tee: string; ink: string; jeans: string; top: string; /** đội mũ bảo hiểm thì là người lái xe, không cầm dao */ helmet?: string; /** tay không, mặt không dán băng */ unarmed?: boolean; print?: [string, string]; /** cởi trần, ngực và tay xăm kín */ shirtless?: boolean; /** mái ngắn, cạo hai bên, đuôi tóc dài sau gáy */ mullet?: boolean; /** màu dây chuyền */ chain?: string } }

const D = Math.PI / 180;
const HIP_W = 0.1, THIGH = 0.44, SHIN = 0.43, UPPER = 0.28, FORE = 0.27;
const PIVOT = 0.95;
const step = THREE.MathUtils.smoothstep;

const v = () => new THREE.Vector3();
const A = v(), B = v(), C = v(), T = v(), POLE = v(), X = v(), Y = v(), Z = v(), M = new THREE.Matrix4(), E = new THREE.Euler();

interface Limb { upper: THREE.Group; lower: THREE.Group; end: THREE.Group; l1: number; l2: number }
/** dải vải đung đưa: góc và vận tốc góc theo hai trục */
interface Tail { node: THREE.Object3D; rest: THREE.Euler; x: number; z: number; vx: number; vz: number; k: number; /** rủ tự do mọi phía */ free?: boolean }

const TORSO: Ring[] = smooth([
  [-0.17, 0.2, 0.152], [-0.08, 0.188, 0.142], [0.03, 0.168, 0.124], [0.12, 0.153, 0.112], [0.2, 0.163, 0.116], [0.3, 0.19, 0.127],
  [0.4, 0.21, 0.13], [0.47, 0.196, 0.118], [0.52, 0.15, 0.098], [0.555, 0.092, 0.08], [0.585, 0.066, 0.066],
]);
const SLEEVE: Ring[] = smooth([
  [0.062, 0.003, 0.003], [0.056, 0.03, 0.03], [0.03, 0.06, 0.06], [-0.02, 0.075, 0.074], [-0.08, 0.074, 0.074], [-0.15, 0.069, 0.07], [-0.26, 0.066, 0.068],
  [-0.32, 0.069, 0.07], [-0.39, 0.081, 0.08], [-0.45, 0.094, 0.09], [-0.452, 0.084, 0.08], [-0.41, 0.062, 0.06],
]);
/** ống tay võ phục Jujitsu: gọn, hở cổ tay để khóa cho chắc */
const SLIM_SLEEVE: Ring[] = smooth([
  [0.062, 0.003, 0.003], [0.056, 0.03, 0.03], [0.03, 0.06, 0.06], [-0.02, 0.073, 0.072], [-0.08, 0.07, 0.07], [-0.15, 0.063, 0.064], [-0.26, 0.056, 0.058],
  [-0.32, 0.056, 0.056], [-0.38, 0.057, 0.055], [-0.42, 0.058, 0.055], [-0.422, 0.052, 0.049], [-0.39, 0.046, 0.044],
]);
const TROUSER: Ring[] = smooth([
  [0.07, 0.003, 0.003], [0.062, 0.05, 0.05], [0.035, 0.084, 0.086], [-0.02, 0.105, 0.107], [-0.12, 0.106, 0.113], [-0.28, 0.091, 0.098], [-0.4, 0.081, 0.088],
  [-0.47, 0.08, 0.086], [-0.57, 0.087, 0.092], [-0.7, 0.1, 0.102], [-0.8, 0.111, 0.111], [-0.803, 0.1, 0.1], [-0.74, 0.075, 0.075],
]);

// Tú Phố: áo thun rộng tay ngắn, quần jean ống ôm
const TEE: Ring[] = smooth([
  [-0.15, 0.2, 0.15], [-0.148, 0.208, 0.158], [-0.05, 0.198, 0.148], [0.08, 0.186, 0.134], [0.2, 0.187, 0.13], [0.3, 0.202, 0.133],
  [0.4, 0.214, 0.132], [0.47, 0.198, 0.118], [0.52, 0.15, 0.098], [0.555, 0.092, 0.08], [0.575, 0.072, 0.07],
]);
const TEE_SLEEVE: Ring[] = smooth([[0.066, 0.003, 0.003], [0.06, 0.034, 0.034], [0.032, 0.066, 0.066], [-0.02, 0.081, 0.08], [-0.1, 0.082, 0.082], [-0.17, 0.086, 0.086], [-0.172, 0.077, 0.077], [-0.12, 0.06, 0.06]]);
const BARE_ARM: Ring[] = smooth([[-0.02, 0.05, 0.052], [-0.12, 0.055, 0.059], [-0.2, 0.049, 0.052], [-0.28, 0.041, 0.043], [-0.34, 0.047, 0.045], [-0.42, 0.041, 0.037], [-0.5, 0.03, 0.026], [-0.56, 0.029, 0.026]]);
const JEANS: Ring[] = smooth([[0.07, 0.003, 0.003], [0.062, 0.05, 0.05], [0.035, 0.088, 0.09], [-0.02, 0.107, 0.11], [-0.14, 0.099, 0.106], [-0.3, 0.083, 0.09], [-0.44, 0.071, 0.077], [-0.56, 0.072, 0.082], [-0.7, 0.061, 0.068], [-0.8, 0.057, 0.063], [-0.81, 0.06, 0.066], [-0.835, 0.059, 0.065], [-0.836, 0.05, 0.055]]);

// Somchai: thân trần vai rộng eo thon, quần đấu ống rộng tới giữa đùi
const BODY: Ring[] = smooth([
  [-0.17, 0.17, 0.13], [-0.08, 0.166, 0.126], [0.03, 0.153, 0.112], [0.12, 0.146, 0.105], [0.2, 0.158, 0.112], [0.3, 0.188, 0.13, 0, 0.004],
  [0.38, 0.206, 0.134, 0, 0.006], [0.45, 0.196, 0.118], [0.5, 0.152, 0.094], [0.535, 0.098, 0.074], [0.57, 0.064, 0.062], [0.585, 0.058, 0.058],
]);
const NAKED_ARM: Ring[] = smooth([[0.056, 0.003, 0.003], [0.05, 0.032, 0.034], [0.026, 0.056, 0.058], [-0.03, 0.065, 0.066], [-0.1, 0.055, 0.058], [-0.16, 0.055, 0.061], [-0.23, 0.045, 0.049], [-0.28, 0.041, 0.043], [-0.34, 0.048, 0.046], [-0.42, 0.041, 0.037], [-0.5, 0.03, 0.026], [-0.56, 0.029, 0.026]]);
// Cô Mây: vai hẹp, eo thon, tay thon
const LEOTARD: Ring[] = smooth([
  [-0.17, 0.16, 0.128], [-0.08, 0.17, 0.132], [0.0, 0.158, 0.118], [0.09, 0.132, 0.1], [0.16, 0.127, 0.097], [0.24, 0.143, 0.112, 0, 0.004], [0.31, 0.158, 0.126, 0, 0.012],
  [0.37, 0.166, 0.114, 0, 0.006], [0.43, 0.17, 0.098], [0.48, 0.152, 0.086], [0.52, 0.112, 0.072], [0.55, 0.07, 0.06], [0.585, 0.048, 0.048],
]);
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
function headShape(hair: boolean, bun: boolean, top?: THREE.Color, side?: THREE.Color, mullet = false) {
  const g = new THREE.SphereGeometry(1, 96, 64), p = g.attributes.position, uv = g.attributes.uv, tint = new Float32Array(p.count * 3).fill(1), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i), ny = p.getY(i), nz = p.getZ(i), t = step(-ny, 0, 1);
    let x = nx * 0.078 * (1 - 0.3 * t), y = ny * 0.118, z = nz * 0.097;
    z *= z < 0 ? 1 - 0.4 * t : 1 - 0.06 * step(nz, 0.6, 1);
    if (hair) {
      const line = nz > 0 && mullet ? THREE.MathUtils.lerp(-0.005, 0.046, step(nz, 0.2, 0.5)) : nz > 0 ? THREE.MathUtils.lerp(-0.005, 0.066, step(nz, 0.25, 0.8)) : THREE.MathUtils.lerp(-0.005, bun ? -0.03 : -0.07, -nz);
      const k = step(y, line - 0.007, line + 0.007), clump = 1 + 0.018 * Math.sin(nx * 26 + ny * 5) * k;
      const s = THREE.MathUtils.lerp(0.86, 1.085, k) * clump;
      x *= s; y *= s; z *= s;
      if (mullet && top && side) { // chỏm úp xuống trán, hai bên cạo sát, sau gáy để dài
        const up = Math.max(step(ny, 0.36, 0.44), step(-nz, 0.5, 0.66)) * k, lock = Math.sin(nx * 34 + nz * 7);
        x *= 1 - 0.012 * (1 - up) + up * 0.05; y += up * (0.008 + 0.004 * lock); z += up * (nz > 0 ? 0.012 + 0.003 * lock : -0.006);
        c.copy(side).lerp(top, up); tint.set([c.r, c.g, c.b], i * 3);
      } else if (top && side) { // hai bên cạo ngắn, chỏm nhuộm vuốt dựng
        const up = step(ny, 0.52, 0.66) * k;
        x *= 1 - 0.035 * (1 - up); z += up * 0.012;
        y += up * (0.026 + 0.012 * Math.sin(nx * 21 + nz * 6) + 0.02 * step(nz, -0.2, 0.8));
        c.copy(side).lerp(top, up); tint.set([c.r, c.g, c.b], i * 3);
      }
      uv.setXY(i, uv.getX(i) * 6, uv.getY(i));
    } else {
      if (nz > 0) {
        const b = (x0: number, y0: number, sx: number, sy: number) => Math.exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2);
        const two = (x0: number, y0: number, sx: number, sy: number) => b(x0, y0, sx, sy) + b(-x0, y0, sx, sy);
        z += 0.01 * b(0, -0.002, 0.008, 0.022) + 0.019 * b(0, -0.024, 0.011, 0.012) + 0.006 * two(0.011, -0.027, 0.006, 0.006)
          - 0.009 * two(0.03, 0.01, 0.015, 0.011) + 0.005 * two(0.03, 0.033, 0.02, 0.008) + 0.004 * two(0.044, -0.02, 0.014, 0.014)
          + 0.006 * b(0, -0.056, 0.017, 0.008) + 0.009 * b(0, -0.094, 0.02, 0.014);
      }
      // nửa sau đầu lấy vùng da trơn phía trên ảnh, để mắt môi không in ra gáy
      uv.setXY(i, 0.5 + x / 0.2, THREE.MathUtils.lerp(0.5 + y / 0.28, 0.95, step(-nz, 0, 0.35)));
    }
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
  private tails: Tail[] = [];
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
  /** sợi dây xiếc, View đặt vào cảnh */
  rope: Rope | null = null;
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
    for (const m of ['strain', 'choke', 'out'] as const) this.faces[m] ??= tex(face(look.skin, look.hair, look.bun || !!look.novice, !!st && !st.unarmed, !!look.elder || !!look.grandpa, m));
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

  constructor(readonly look: Look) {
    const keep = <M extends THREE.MeshStandardMaterial>(m: M) => { this.mats.push(m); return m; };
    const fabric = (FABRIC ??= cloth()), st = look.street, mt = look.muay, cs = look.circus, gi = !st && !mt && !cs, rep: [number, number] = [2, 2];
    const bump = tex(fabric.bump, { data: true, repeat: rep }), shade = tex(fabric.shade, { repeat: rep });
    const cotton = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial({ roughness: 0.82, bumpMap: bump, bumpScale: 2.2, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide, ...o }));
    const suit = cotton({ color: look.suit, map: shade }), trim = cotton({ color: look.trim, map: shade }), belt = cotton({ color: look.belt, map: shade, roughness: 0.6 });
    const coat = cotton({ map: tex(cs ? sequins(cs.dress, cs.trim, look.skin) : look.grandpa ? baba(look.suit, look.skin, fabric.shade) : st ? tee(st.tee, st.ink, look.skin, fabric.shade, st.print, !!look.hiphop) : jacket(look.suit, look.trim, look.badge, look.skin, fabric.shade, look.back, look.tag)) });
    // đai Vovinam: vòng quanh hông và hai đầu đai có hoa văn riêng
    const sash = look.tag ? cotton({ map: tex(rankBelt(false)), roughness: 0.6 }) : belt, ends = look.tag ? cotton({ map: tex(rankBelt(true)), roughness: 0.6 }) : belt;
    const flesh = (o: THREE.MeshPhysicalMaterialParameters) => keep(new THREE.MeshPhysicalMaterial({ roughness: 0.52, sheen: 0.25, sheenColor: new THREE.Color(0xff8a60), sheenRoughness: 0.5, ...o }));
    const bare = flesh({ color: look.skin }), facial = flesh({ map: tex(face(look.skin, look.hair, look.bun || !!look.novice, !!st && !st.unarmed, !!look.elder || !!look.grandpa)) });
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
    this.inner.add(this.pelvis, this.chest, this.head);

    // thân áo
    this.inner.add(bind(loft(cs ? LEOTARD : nude || mt ? BODY : st ? TEE : TORSO, 40), skinny ?? coat, this.pelvis, this.chest, 0.2, y => step(y, 0.05, 0.2)));
    add(this.chest, loft(look.bun ? [[0.33, 0.06, 0.06], [0.4, 0.042, 0.044], [0.52, 0.041, 0.045]] : [[0.33, 0.062, 0.062], [0.4, 0.049, 0.051], [0.52, 0.047, 0.051]], 18), bare);

    if (mt) add(this.pelvis, loft([[-0.17, 0.168, 0.135], [-0.12, 0.183, 0.143], [-0.02, 0.176, 0.134], [0.06, 0.163, 0.122], [0.078, 0.161, 0.12], [0.08, 0.15, 0.108]], 40), satin({ map: tex(waistband(mt.shorts, mt.trim)) }));
    if (nude) { // cạp quần jean, thắt lưng da và khóa
      add(this.pelvis, loft([[-0.17, 0.168, 0.135], [-0.12, 0.183, 0.143], [-0.03, 0.176, 0.134], [0.03, 0.166, 0.124], [0.034, 0.155, 0.112]], 40), cotton({ color: st!.jeans, map: shade }));
      add(this.pelvis, loft([[-0.004, 0.172, 0.13], [0, 0.177, 0.134], [0.032, 0.17, 0.128], [0.036, 0.163, 0.12]], 40), keep(new THREE.MeshPhysicalMaterial({ color: 0x17120f, roughness: 0.4, clearcoat: 0.4 })));
      add(this.pelvis, new RoundedBoxGeometry(0.052, 0.04, 0.012, 2, 0.005), keep(new THREE.MeshStandardMaterial({ color: st!.chain ?? '#f0bb3c', metalness: 0.9, roughness: 0.25 })), 0, 0.016, 0.137);
    }
    if (cs) { // váy xòe hai lớp gợn sóng
      const net = keep(new THREE.MeshPhysicalMaterial({ color: cs.trim, roughness: 0.5, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color(0xffffff) })), silk = keep(new THREE.MeshPhysicalMaterial({ color: cs.dress, roughness: 0.35, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color(0xffd0e0) }));
      for (const [m, r, y, n] of [[net, 0.262, -0.075, 13], [silk, 0.235, -0.035, 11]] as const) {
        const g = loft([[0.075, 0.139, 0.106], [0.05, 0.158, 0.125], [0.01, r * 0.86, r * 0.76], [y, r, r * 0.92]], 78), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const f = Math.max(0, 0.05 - p.getY(i)) / 0.125, a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + Math.sin(a * n) * 0.016 * f); const k = 1 + Math.cos(a * n) * 0.05 * f; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
        g.computeVertexNormals(); add(this.pelvis, g, m);
      }
      add(this.pelvis, loft([[0.066, 0.139, 0.106], [0.07, 0.146, 0.112], [0.092, 0.139, 0.107], [0.096, 0.13, 0.1]], 40), keep(new THREE.MeshStandardMaterial({ color: cs.trim, metalness: 0.7, roughness: 0.3 })));
      this.rope = new Rope(cs.dress, cs.trim);
    }
    const belted = gi && !look.grandpa;
    if (belted) {
      // đai quấn hai vòng, nút thắt và hai đầu đai
    for (const [y, r] of [[0.108, 0.163], [0.13, 0.159]]) this.sash.push(add(this.pelvis, loft([[y - 0.017, r - 0.004, r * 0.735 - 0.004], [y - 0.012, r, r * 0.735], [y + 0.012, r, r * 0.735], [y + 0.017, r - 0.004, r * 0.735 - 0.004]], 36), sash));
    this.sash.push(add(this.pelvis, new RoundedBoxGeometry(0.056, 0.046, 0.036, 3, 0.014), belt, 0.012, 0.118, 0.128));
    }
    const strip = (parent: THREE.Object3D, m: THREE.Material, w: number, len: number, at: V3, rot: V3, k: number) => {
      const node = new THREE.Group(); node.position.set(...at); parent.add(node);
      const g = new THREE.BoxGeometry(w, len, 0.007, 1, 8, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin((p.getY(i) / len) * 5) * 0.006);
      g.computeVertexNormals();
      add(node, g, m, 0, -len / 2, 0);
      this.tails.push({ node, rest: new THREE.Euler(...rot), x: 0, z: 0, vx: 0, vz: 0, k });
    };
    if (belted) strip(this.pelvis, ends, look.tag ? 0.046 : 0.036, look.tag ? 0.31 : 0.27, [-0.004, 0.108, 0.14], [-0.12, 0, -0.17], 1);
    if (belted) strip(this.pelvis, ends, look.tag ? 0.046 : 0.036, look.tag ? 0.28 : 0.23, [0.03, 0.108, 0.14], [-0.12, 0, 0.2], 1.15);
    if (belted) this.sash.push(...this.tails.map(t => t.node));

    // đầu
    add(this.head, headShape(false, look.bun), facial);
    // nhà sư thì cạo trọc: thầy và các chú tiểu
    if (!look.novice && !look.grandpa) add(this.head, headShape(true, look.bun || !!look.elder, st && !st.helmet ? new THREE.Color(st.top) : undefined, st && (st.mullet ? new THREE.Color(look.skin).lerp(new THREE.Color(look.hair), 0.5) : new THREE.Color(look.hair)), !!st?.mullet), hair);
    if (st?.mullet) { // đuôi tóc xõa tới vai
      const tail = loft(smooth([[0.2, 0.04, 0.012, 0, -0.07], [0.15, 0.066, 0.03, 0, -0.078], [0.07, 0.067, 0.032, 0, -0.082], [0, 0.063, 0.03, 0, -0.082], [-0.06, 0.056, 0.024, 0, -0.088], [-0.1, 0.04, 0.012, 0, -0.096], [-0.112, 0.012, 0.004, 0, -0.1]]), 28), p = tail.attributes.position, col = new Float32Array(p.count * 3), hue = new THREE.Color(st.top);
      for (let i = 0; i < p.count; i++) { const lock = Math.sin(p.getX(i) * 190 + p.getY(i) * 9); p.setZ(i, p.getZ(i) - 0.004 * lock); if (p.getY(i) < -0.05) p.setY(i, p.getY(i) - 0.012 * lock); col.set([hue.r * (0.9 + lock * 0.12), hue.g * (0.9 + lock * 0.12), hue.b * (0.9 + lock * 0.12)], i * 3); }
      tail.setAttribute('color', new THREE.BufferAttribute(col, 3)); tail.computeVertexNormals(); add(this.head, tail, hair);
    }
    for (const s of [-1, 1]) { const ear = add(this.head, new THREE.SphereGeometry(1, 14, 10), bare, s * 0.077, 0.096, 0.004); ear.scale.set(0.009, 0.026, 0.016); ear.rotation.set(-0.15, s * 0.35, 0); }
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
      add(this.chest, loft(smooth([[0.4, 0.105, 0.1, 0, 0.01], [0.41, 0.125, 0.12, 0, 0.012], [0.44, 0.118, 0.112, 0, 0.008], [0.465, 0.09, 0.088, 0, 0.004], [0.468, 0.07, 0.07]]), 32), scarf);
      strip(this.chest, end, 0.075, 0.3, [0.07, 0.42, 0.125], [-0.05, 0, 0.06], 0.9); strip(this.chest, end, 0.075, 0.26, [-0.07, 0.42, 0.125], [-0.05, 0, -0.06], 1);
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
      this.fan = buildFan(); this.fan.visible = false; this.inner.add(this.fan); this.cot = new Cot();
    } else if (look.bun || look.elder) {
      const bun = add(this.head, new THREE.SphereGeometry(0.05, 20, 14), hair, 0, 0.215, -0.068); bun.scale.set(1, 0.85, 1);
      const tie = add(this.head, new THREE.TorusGeometry(0.036, 0.009, 8, 20), trim, 0, 0.193, -0.054); tie.rotation.x = Math.PI / 2 - 0.5;
      if (look.elder) {
        // râu dài tới ngực, ria rủ hai bên
        const beard = add(this.head, loft(smooth([[0.032, 0.03, 0.012, 0, 0.082], [0.008, 0.043, 0.026, 0, 0.074], [-0.03, 0.038, 0.024, 0, 0.084], [-0.09, 0.027, 0.016, 0, 0.1], [-0.15, 0.012, 0.008, 0, 0.108], [-0.18, 0.002, 0.002, 0, 0.11]]), 20), hair); beard.castShadow = true;
        add(this.head, join([-1, 1].flatMap(k => [link([k * 0.004, 0.054, 0.108], [k * 0.026, 0.044, 0.1], 0.0048, 6), link([k * 0.026, 0.044, 0.1], [k * 0.036, -0.01, 0.096], 0.0036, 6)])), hair);
      } else for (const s of [-1, 1]) add(this.head, link([s * 0.074, 0.13, 0.05], [s * 0.071, 0.05, 0.048], 0.0055, 6), hair); // tóc mai
    } else if (look.tag || look.plain) { // không quấn khăn: tóc ngắn, tóc mai gọn
      for (const s of [-1, 1]) add(this.head, link([s * 0.074, 0.13, 0.05], [s * 0.072, 0.075, 0.046], 0.0045, 6), hair);
    } else {
      const band = add(this.head, loft([[-0.015, 0.0855, 0.104], [-0.01, 0.0885, 0.108], [0.01, 0.0875, 0.107], [0.015, 0.084, 0.103]], 36), belt, 0, 0.155, 0.01); band.rotation.x = -0.12;
      add(this.head, new RoundedBoxGeometry(0.03, 0.026, 0.02, 2, 0.008), belt, 0, 0.143, -0.098);
      strip(this.head, belt, 0.022, 0.2, [0.008, 0.143, -0.104], [0.3, 0, 0.14], 1.6);
      strip(this.head, belt, 0.022, 0.17, [-0.008, 0.143, -0.104], [0.35, 0, -0.16], 1.9);
    }

    if (cs) { // vương miện, lông vũ và khuyên tai
      const gem = keep(new THREE.MeshStandardMaterial({ color: cs.trim, metalness: 0.85, roughness: 0.22 })), plume = keep(new THREE.MeshPhysicalMaterial({ color: cs.dress, roughness: 0.6, side: THREE.DoubleSide, sheen: 1 }));
      add(this.head, join(Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - 0.5) * 2.5, h = 0.02 + 0.03 * Math.cos(a * 1.25) ** 2 * (i % 2 ? 0.55 : 1); return link([Math.sin(a) * 0.084, 0.172, Math.cos(a) * 0.101 + 0.01], [Math.sin(a) * 0.088, 0.172 + h, Math.cos(a) * 0.104 + 0.006], 0.0045, 6); })), gem);
      for (const k of [-1, 0, 1]) { const f = add(this.head, new THREE.SphereGeometry(1, 14, 10).scale(0.018, 0.085, 0.006).translate(0, 0.075, 0), plume, k * 0.018, 0.2, 0.02); f.rotation.set(-0.35, 0, -k * 0.42); }
      for (const k of [-1, 1]) add(this.head, new THREE.OctahedronGeometry(0.011).scale(0.7, 1.6, 0.7), gem, k * 0.082, 0.052, 0.006);
    }

    const limb = (l1: number, l2: number): Limb => {
      const l: Limb = { upper: new THREE.Group(), lower: new THREE.Group(), end: new THREE.Group(), l1, l2 };
      this.inner.add(l.upper, l.lower, l.end);
      return l;
    };
    const ink = st && look.nerd ? bare : st && flesh({ map: tex(st.shirtless ? sleeve(look.skin) : tattoo(look.skin)) }), denim = st && cotton({ map: tex(jeans(st.jeans, look.skin)) });
    const arm = (side: number) => {
      const l = limb(UPPER, FORE);
      const claw = add(l.end, gripShape(side), mt ? wrap! : bare); claw.visible = false; this.claws[side < 0 ? 0 : 1] = claw;
      const elbow = (y: number) => step(-y, UPPER - 0.06, UPPER + 0.06);
      if (cs) {
        this.inner.add(bind(loft(thin(NAKED_ARM, 0.76), 22), bare, l.upper, l.lower, -UPPER, elbow));
        add(l.lower, loft(smooth([[-0.17, 0.034, 0.034], [-0.172, 0.04, 0.039], [-0.22, 0.036, 0.034], [-0.262, 0.033, 0.03], [-0.264, 0.027, 0.025]]), 20), suit);
        add(l.end, fistShape(side), bare).scale.setScalar(0.84);
        return l;
      }
      if (mt) {
        this.inner.add(bind(loft(NAKED_ARM, 24), bare, l.upper, l.lower, -UPPER, elbow));
        // prajioud ở bắp tay, băng quấn từ cổ tay tới nắm đấm
        add(l.upper, loft([[-0.105, 0.058, 0.061], [-0.107, 0.063, 0.066], [-0.133, 0.063, 0.067], [-0.135, 0.058, 0.062]], 22), satin({ color: mt.trim })); add(l.upper, link([side * 0.062, -0.12, 0], [side * 0.075, -0.2, 0.01], 0.006, 6), satin({ color: mt.trim }));
        const turns: Ring[] = []; for (let i = 0; i < 7; i++) { const y = -0.16 - i * 0.016, r = 0.043 - i * 0.0017; turns.push([y, r + 0.002, r - 0.002], [y - 0.013, r + 0.001, r - 0.003], [y - 0.0145, r - 0.002, r - 0.006]); }
        add(l.lower, loft(turns, 20), wrap!); add(l.end, fistShape(side), wrap!);
        return l;
      }
      if (st) {
        if (!nude) this.inner.add(bind(loft(TEE_SLEEVE, 24), cotton({ color: st.tee, map: shade }), l.upper, l.lower, -UPPER, elbow));
        this.inner.add(bind(loft(nude ? NAKED_ARM : BARE_ARM, 22), ink!, l.upper, l.lower, -UPPER, elbow));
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
      this.inner.add(bind(loft(look.plain ? SLIM_SLEEVE : SLEEVE, 24), suit, l.upper, l.lower, -UPPER, y => step(-y, UPPER - 0.06, UPPER + 0.06)));
      if (!look.plain) add(l.lower, loft([[-0.147, 0.0905, 0.087], [-0.15, 0.0945, 0.0905], [-0.168, 0.0965, 0.0925], [-0.172, 0.092, 0.088]], 24), look.tag ? suit : trim);
      add(l.lower, loft(smooth([[-0.05, 0.045, 0.045], [-0.12, 0.046, 0.043], [-0.2, 0.036, 0.032], [-0.26, 0.029, 0.025], [-0.29, 0.03, 0.026]]), 16), bare);
      add(l.end, look.elder || look.palm ? palmShape(side) : fistShape(side), bare);
      return l;
    };
    const sneaker = st && cotton({ color: 0xe9e6df, map: shade, roughness: 0.6 }), rubber = st && keep(new THREE.MeshStandardMaterial({ color: 0xc8321f, roughness: 0.7 }));
    const tights = cs && keep(new THREE.MeshPhysicalMaterial({ color: cs.tights, roughness: 0.42, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffffff) }));
    const silk = mt && satin({ map: tex(trunks(mt.shorts, mt.trim)) });
    const leg = () => {
      const l = limb(THIGH, SHIN);
      if (cs) {
        this.inner.add(bind(loft(thin(JEANS, 0.86), 28), tights!, l.upper, l.lower, -THIGH, y => step(-y, THIGH - 0.07, THIGH + 0.07)));
        add(l.end, footShape(), suit).scale.setScalar(0.9);
        for (const y of [-0.33, -0.375]) add(l.lower, new THREE.TorusGeometry(0.046, 0.006, 6, 24).rotateX(Math.PI / 2 + (y > -0.35 ? 0.25 : -0.25)), suit, 0, y, 0);
        return l;
      }
      if (mt) {
        this.inner.add(bind(loft(NAKED_LEG, 26), bare, l.upper, l.lower, -THIGH, y => step(-y, THIGH - 0.07, THIGH + 0.07)));
        add(l.upper, loft(TRUNK_LEG, 32), silk!);
        add(l.lower, loft([[-0.31, 0.041, 0.047], [-0.313, 0.046, 0.052], [-0.4, 0.04, 0.047], [-0.403, 0.034, 0.041]], 20), wrap!); add(l.end, footShape(), bare);
        return l;
      }
      if (st) {
        this.inner.add(bind(loft(look.hiphop ? TROUSER : JEANS, 28), look.hiphop ? cotton({ color: st.jeans, map: shade }) : denim!, l.upper, l.lower, -THIGH, y => step(-y, THIGH - 0.07, THIGH + 0.07)));
        const shoe = shoeShape(); add(l.end, shoe.upper, sneaker!); add(l.end, shoe.sole, rubber!);
        return l;
      }
      this.inner.add(bind(loft(TROUSER, 28), suit, l.upper, l.lower, -THIGH, y => step(-y, THIGH - 0.075, THIGH + 0.075)));
      add(l.lower, loft(smooth([[-0.2, 0.05, 0.055], [-0.32, 0.038, 0.042], [-0.4, 0.031, 0.036], [-0.45, 0.034, 0.042]]), 16), bare);
      add(l.end, footShape(), bare);
      return l;
    };
    this.arms = [arm(-1), arm(1)];
    this.legs = [leg(), leg()];
    this.bones();
    this.paint = this.mats.map(m => m.color.clone());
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
  shock(xray: boolean, soot: number) {
    const k = xray ? 9 : Math.round(soot * 8) / 10;
    if (k === this.shade) return;
    this.shade = k;
    for (const b of this.skeleton) b.visible = xray;
    this.mats.forEach((m, i) => { if (xray) m.color.setRGB(0.012, 0.03, 0.12); else m.color.copy(this.paint[i]).multiplyScalar(1 - k); });
  }

  /** đầu mút của tay/chân đang ra đòn, để vẽ vệt */
  tip(which: 'lh' | 'rh' | 'lf' | 'rf' | 'wp', end: THREE.Vector3, mid: THREE.Vector3) {
    if (which === 'wp') {
      if (!this.weapon?.visible) return;
      this.weapon.updateWorldMatrix(true, false);
      this.weapon.localToWorld(end.set(0, this.reach, 0)); this.weapon.localToWorld(mid.set(0, this.look.nerd ? 0.08 : 0.75, 0));
      return;
    }
    const l = (which[1] === 'h' ? this.arms : this.legs)[which[0] === 'l' ? 0 : 1];
    l.end.updateWorldMatrix(true, false); l.lower.updateWorldMatrix(true, false);
    l.end.localToWorld(end.set(0, which[1] === 'h' ? -0.06 : -0.05, 0.03));
    l.lower.localToWorld(mid.set(0, -l.l2 * 0.35, 0));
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
      const wantX = THREE.MathUtils.clamp(Math.atan2(local.z, Math.max(0.012, local.y)), front || t.free ? -1.5 : -0.25, front && !t.free ? 0.12 : 1.5) * 0.9; // không đâm vào người
      const wantZ = THREE.MathUtils.clamp(-Math.atan2(local.x, Math.max(0.012, local.y)), -1.2, 1.2) * 0.8;
      t.vx = (t.vx + (wantX - t.x) * 0.09 * t.k * dt) * Math.pow(0.84, dt); t.vz = (t.vz + (wantZ - t.z) * 0.09 * t.k * dt) * Math.pow(0.84, dt);
      t.x += t.vx * dt; t.z += t.vz * dt;
      t.node.rotation.set(t.rest.x + t.x, 0, t.rest.z + t.z);
    }
  }

  /** chớp sáng khi trúng đòn */
  flash(amount: number) {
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
    // đứng dưới đất đánh tay không thì giắt gậy ra sau lưng
    const slung = !!this.slung && f.afoot && f.move !== 'cotK';
    if (this.weapon) this.weapon.visible = f.armed && !slung;
    if (this.slung) this.slung.visible = slung;
    this.blend += advance;
    let to = poseFor(f, clock, foe);
    const relaxed = this.cot && (salute > 0.5 || hasFan(f)), beat = performance.now() * 0.06;
    if (salute > 0) to = mix(to, this.cot ? fanning(beat) : saluteOf(f), salute);
    if (this.fan) this.fan.visible = !!relaxed;
    // đòn dừng ở mặt trước thân đối thủ thay vì xuyên qua
    if (f.state === 'attack' && Math.abs(to.body[0]) < 20 && foe.state !== 'down') {
      const max = Math.max(0.45, Math.hypot(foe.x - f.x, foe.z - f.z) - (foeRig.cot && onCot(foe) ? -0.12 : 0.14));
      const cut = (p: V3): V3 => (p[2] > max ? [p[0], p[1], max] : p);
      to = { ...to, lh: cut(to.lh), rh: cut(to.rh), lf: cut(to.lf), rf: cut(to.rf) };
      if (this.weapon?.visible && f.move !== 'hurl' && MOVES[f.move!].startup <= f.t + 6) { // rụt cán lại để mũi dao dừng ở mặt trước đối thủ
        const n = this.reach * to.wd[2] / Math.hypot(...to.wd), room = Math.hypot(foe.x - f.x, foe.z - f.z) - 0.16;
        if (n > 0) to = { ...to, rh: [to.rh[0], to.rh[1], Math.max(-0.42, Math.min(to.rh[2], room - n))] };
      }
    }
    const n = blendFrames(f), k = Math.min(1, this.blend / n);
    this.pose = k < 1 ? mix(unwind(this.from, to), to, k * k * (3 - 2 * k)) : to;
    this.root.position.set(f.x, f.y, f.z);
    this.root.rotation.set(f.pitch, f.face, f.lean, 'YXZ');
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
      this.rope.update(f.x, f.z, on, path, advance > 0 ? advance : salute > 0 ? 1 : 0, clock);
    }
    this.sway(advance);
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
    this.head.position.set(0, 0.46, 0).applyQuaternion(this.chest.quaternion).add(this.chest.position);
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
    // khớp giữa nằm về phía vectơ pole
    POLE.fromArray(pole);
    POLE.addScaledVector(C, -POLE.dot(C));
    if (POLE.lengthSq() < 1e-6) POLE.set(0, 0, 1);
    POLE.normalize();
    const a = (l.l1 * l.l1 - l.l2 * l.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l.l1 * l.l1 - a * a));
    B.copy(A).addScaledVector(C, a).addScaledVector(POLE, h);
    const fwd = POLE.clone();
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
