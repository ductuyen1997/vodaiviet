/** Dựng cảnh, camera bám hai võ sĩ, tia lửa và bụi. Chỉ đọc trạng thái trận đấu, không sửa. */
import * as THREE from 'three';
import { WHIRL, TRAM, CABLE, COFFEE, DDOS, ORB, HOIST, HOOK, HULK, HORSE, LASH, SWOOP, ARMBAR, LEGBAR, POUND, BOT, MOB, COURT, CHOKE, CLIMB, CLINCH, CREW, GARLIC, RNC, SCISSOR, SPEAR, SQUAD, ZAP, ZEN, type Sim } from '../sim/sim';
import { CHARS, type CharId } from '../sim/chars';
import { Rig, type Look } from './rig';
import { PLACES, type PlaceId } from './places';
import type { Stage } from './stage';
import { MOVES, total, type MoveId } from '../sim/moves';
import { Post } from './post';
import { BikeModel } from './bike';
import { Aura, GOLD } from './aura';
import { Bolts } from './bolts';
import { Cable } from './cable';
import { VISAGE } from './visage';
import { Orb } from './orb';
import { Coffee } from './coffee';
import { Lag } from './lag';
import { Belt } from './belt';
import { Dizzy, Lasso } from './lasso';
import { heaving, brawler, disciple, henchman, judging, warding } from './poses';
import { Robot, Terminal } from './robot';
import { buildTablet } from './court';
import { buildBottle, buildGarlic } from './props';
import { puff, star, tex } from './textures';

/** mỗi võ sĩ hai bộ màu; bộ thứ hai dùng khi hai bên chọn trùng người */
const LOOKS: Record<CharId, [Look, Look]> = {
  lam: [
    { suit: '#1f63cf', trim: '#f1ece0', belt: '#f1ece0', badge: '#f2c61f', skin: '#cf9064', hair: '#1a1412', bun: false, tag: 'LAM', back: ['VOVINAM', 'VIỆT'] },
    { suit: '#17408f', trim: '#f1ece0', belt: '#f1ece0', badge: '#f2c61f', skin: '#cf9064', hair: '#1a1412', bun: false, tag: 'LAM', back: ['VOVINAM', 'VIỆT'] },
  ],
  som: [
    { suit: '#b52a24', trim: '#f0c030', belt: '#b52a24', badge: '#f0c030', skin: '#cc9062', hair: '#120d0b', bun: false, muay: { shorts: '#c01f2a', trim: '#f0b92e', wrap: '#efe8da' } },
    { suit: '#1d3f8f', trim: '#e8e8ee', belt: '#1d3f8f', badge: '#f0c030', skin: '#cc9062', hair: '#120d0b', bun: false, muay: { shorts: '#1d3f9f', trim: '#e9e9f0', wrap: '#c9372c' } },
  ],
  tu: [
    { suit: '#222226', trim: '#f1ece0', belt: '#b3271d', badge: '#f0c030', skin: '#d39a70', hair: '#1c1512', bun: false, street: { tee: '#2b2b31', ink: '#f2ede2', jeans: '#4c6f9e', top: '#e2b04c' } },
    { suit: '#dddddd', trim: '#222222', belt: '#b3271d', badge: '#f0c030', skin: '#d39a70', hair: '#1c1512', bun: false, street: { tee: '#e9e4d8', ink: '#25211f', jeans: '#33353c', top: '#c8402e' } },
  ],
  bay: [
    { suit: '#d99a1c', trim: '#2a1a14', belt: '#b01c1c', badge: '#f4ead0', skin: '#c98f66', hair: '#e6e2da', bun: false, elder: true, back: ['NAM HUỲNH', 'ĐẠO'] },
    { suit: '#26242a', trim: '#e0a52c', belt: '#e0a52c', badge: '#f0c030', skin: '#c98f66', hair: '#e6e2da', bun: false, elder: true, back: ['NAM HUỲNH', 'ĐẠO'] },
  ],
  kha: [
    { suit: '#eeeae0', trim: '#222222', belt: '#b3271d', badge: '#f0c030', skin: '#dba57c', hair: '#15100e', bun: false, dance: true, street: { tee: '#f1ede2', ink: '#b3221a', jeans: '#23252c', top: '#4a2c20', unarmed: true, shirtless: true, mullet: true, chain: '#d9dce0' } },
    { suit: '#5a1a6a', trim: '#222222', belt: '#b3271d', badge: '#f0c030', skin: '#dba57c', hair: '#15100e', bun: false, dance: true, street: { tee: '#6a2383', ink: '#f6d04a', jeans: '#e8e4da', top: '#b98a4a', unarmed: true, shirtless: true, mullet: true, chain: '#f0bb3c' } },
  ],
  ken: [
    { suit: '#efece4', trim: '#d6d0c2', belt: '#1c1b1f', badge: '#c3261d', skin: '#dcaa82', hair: '#16110f', bun: false, plain: true, back: ['JU', 'JITSU'] },
    { suit: '#2a2a30', trim: '#e6e1d5', belt: '#6a3aa0', badge: '#c3261d', skin: '#dcaa82', hair: '#16110f', bun: false, plain: true, back: ['JU', 'JITSU'] },
  ],
  ong: [
    { suit: '#5d3a26', trim: '#2a1a12', belt: '#2a1a12', badge: '#f0c030', skin: '#c48a62', hair: '#e8e5de', bun: false, grandpa: true },
    { suit: '#26262b', trim: '#111114', belt: '#111114', badge: '#f0c030', skin: '#c48a62', hair: '#e8e5de', bun: false, grandpa: true },
  ],
  dev: [
    { suit: '#26324a', trim: '#f1ece0', belt: '#b3271d', badge: '#f0c030', skin: '#e0b28a', hair: '#1a1412', bun: false, nerd: true, street: { tee: '#1f3a5f', ink: '#8dffc6', jeans: '#3d4654', top: '#241b17', unarmed: true, print: ['404', 'KHÔNG THẤY LỖI'], chain: '#e8662c' } },
    { suit: '#e8e4da', trim: '#222222', belt: '#b3271d', badge: '#f0c030', skin: '#e0b28a', hair: '#1a1412', bun: false, nerd: true, street: { tee: '#7a2036', ink: '#ffe08a', jeans: '#2a2d35', top: '#3a261c', unarmed: true, print: ['SUDO', 'MÁY TÔI VẪN CHẠY'], chain: '#3aa0ff' } },
  ],
  may: [
    { suit: '#d8231f', trim: '#f0c030', belt: '#f0c030', badge: '#f0c030', skin: '#f0cbb0', hair: '#141824', bun: true, circus: { dress: '#d8231f', trim: '#f2c23a', iris: '#c8202a' } },
    { suit: '#1c7f9c', trim: '#e9edf2', belt: '#e9edf2', badge: '#f0c030', skin: '#f0cbb0', hair: '#1d1626', bun: true, circus: { dress: '#1c7f9c', trim: '#e6ebf2', iris: '#1f7fb4' } },
  ],
  hip: [
    { suit: '#f0a81e', trim: '#222222', belt: '#b3271d', badge: '#f0c030', skin: '#c08a5e', hair: '#17110e', bun: false, hiphop: '#d8362a', street: { tee: '#f0a81e', ink: '#1d1c22', jeans: '#2f5f8f', top: '#17110e', unarmed: true, print: ['HIP HOP', 'TRỒNG CHUỐI'], chain: '#f0bb3c' } },
    { suit: '#7a3fc0', trim: '#222222', belt: '#b3271d', badge: '#f0c030', skin: '#c08a5e', hair: '#17110e', bun: false, hiphop: '#38c6a0', street: { tee: '#7a3fc0', ink: '#f4f0e4', jeans: '#c9b48a', top: '#17110e', unarmed: true, print: ['HIP HOP', 'TRỒNG CHUỐI'], chain: '#dfe3e8' } },
  ],
  tuong: [
    { suit: '#7a1712', trim: '#b8221a', belt: '#e2ac3a', badge: '#f0c030', skin: '#c98d62', hair: '#17110e', bun: false, plain: true, pants: '#2a2024', general: { metal: '#c98a2a', ground: '#4a140e', coat: { hide: '#7a3a1c', dark: '#1c100a', sock: '#f0e6d8', mane: '#1a100c', cloth: '#a81c16', trim: '#f0c24a' } } },
    { suit: '#1b3a6a', trim: '#2a5aa8', belt: '#e2ac3a', badge: '#f0c030', skin: '#c98d62', hair: '#17110e', bun: false, plain: true, pants: '#23262e', general: { metal: '#a9b4be', ground: '#1a2434', coat: { hide: '#e6e2da', dark: '#77716c', sock: '#e6e2da', mane: '#d8d2c6', cloth: '#1f4f9c', trim: '#f0c24a' } } },
  ],
  hoi: [
    { suit: '#3b1d5e', trim: '#e6b442', belt: '#e6b442', badge: '#f0c030', skin: '#d9a57c', hair: '#1a1412', bun: false, plain: true, council: true, pants: '#efeadd' },
    { suit: '#0f4a45', trim: '#e6b442', belt: '#e6b442', badge: '#f0c030', skin: '#d9a57c', hair: '#8d8780', bun: false, plain: true, council: true, pants: '#efeadd' },
  ],
};
for (const id of Object.keys(LOOKS) as CharId[]) for (const l of LOOKS[id]) l.visage = VISAGE[id];
/** phán quan và hai lính lệ của Ông Hội Đồng */
const JUDGE: Look = { suit: '#5c1220', trim: '#e6b442', belt: '#e6b442', badge: '#f0c030', skin: '#d6a47c', hair: '#1c1614', bun: false, judge: true, pants: '#1d1a22', visage: VISAGE.quan };
const WARDS: Look[] = [['LÍNH', '#c98f66'], ['LỆ', '#d6a078']].map(([n, skin]) => ({ suit: '#24507a', trim: '#b5231a', belt: '#b5231a', badge: '#f0c030', skin, hair: '#17110e', bun: false, guard: true, visage: n === 'LỆ' ? VISAGE.linh2 : VISAGE.linh1, back: ['LÍNH LỆ', n === 'LỆ' ? 'HAI' : 'MỘT'] as [string, string] }));
/** bốn chú tiểu của Thầy Ông Nội */
const JUNIORS: Look[] = [['MỘT', '#e0ab80'], ['HAI', '#e8b88e'], ['BA', '#cf9468'], ['TƯ', '#dca57a']].map(([n, skin]) => ({ suit: '#d9a320', trim: '#8a4a16', belt: '#6b3514', badge: '#f0c030', skin, hair: '#17110e', bun: false, novice: true, visage: VISAGE.tieu, back: ['CHÚ TIỂU', n] as [string, string] }));
/** đệ của Khá Bảnh */
const HENCHMAN: Look = { suit: '#1c1c20', trim: '#222222', belt: '#b3271d', badge: '#f0c030', skin: '#c98f68', hair: '#1a1210', bun: false, street: { tee: '#1f2126', ink: '#f2c12e', jeans: '#5b7ba6', top: '#c9682c', unarmed: true, print: ['ĐỆ', 'CÓ EM ĐÂY ANH'] }, visage: VISAGE.de };

/** hai đồ đệ của Thầy Bảy */
const PUPILS: [Look, Look] = [
  { suit: '#e7b23c', trim: '#7a1515', belt: '#2a1a14', badge: '#f4ead0', skin: '#d6a078', hair: '#17110e', bun: false, palm: true, back: ['ĐỒ ĐỆ', 'MỘT'], visage: VISAGE.tro1 },
  { suit: '#e7b23c', trim: '#7a1515', belt: '#2a1a14', badge: '#f4ead0', skin: '#e2ad86', hair: '#20140e', bun: true, palm: true, back: ['ĐỒ ĐỆ', 'HAI'], visage: VISAGE.tro2 },
];

export type Quality = 0 | 1 | 2;
/** chi vẽ vệt trong lúc đòn đang vung */
const LIMB: Record<MoveId, 'lh' | 'rh' | 'lf' | 'rf' | 'wp'> = {
  jab: 'lh', cross: 'rh', finishP: 'lh', finishK: 'rf', elbow: 'rh', lowP: 'lh', upper: 'rh', highK: 'rf', sideK: 'lf', spinK: 'rf',
  sweep: 'rf', flyK: 'lf', groundP: 'rh', throwF: 'rh', throwB: 'rh', gnp: 'rh', scissor: 'lf', shinK: 'lf',
  thrust: 'wp', slash: 'wp', chop: 'wp', lunge: 'wp', poke: 'wp', poleUp: 'wp', poleSpin: 'wp', poleSweep: 'wp', rush: 'wp', hurl: 'rh', ride: 'wp', stomp: 'rf',
  palm: 'lh', palm2: 'rh', twinPalm: 'rh', qi: 'rh', zap: 'rh', choke: 'rh', roundK: 'rf', lowK: 'rf', teep: 'lf', faceK: 'rf', backElbow: 'rh', clinch: 'rh', climb: 'rh', fanSlap: 'rh', garlic: 'rh', fan: 'rh', armbar: 'rh', legbar: 'rh', rnc: 'rh',
  cane1: 'wp', cane2: 'wp', cane3: 'wp', caneT: 'wp', caneL: 'wp', caneU: 'wp', caneS: 'wp', caneG: 'wp', spinB: 'wp', lash: 'wp', mob: 'wp',
  ba1: 'wp', ba2: 'wp', ba3: 'wp', baT: 'wp', baL: 'wp', baU: 'wp', baB: 'wp', baG: 'wp', baH: 'wp', hulk: 'rh', cable: 'rh', orb: 'rh', coffee: 'rh', ddos: 'rh', baS: 'wp', toa: 'wp', swingK: 'lf', hopK: 'lf', ramK: 'lf', cotK: 'rf',
  key1: 'wp', key2: 'wp', key3: 'wp', keyT: 'wp', keyL: 'wp', keyU: 'wp', keyB: 'wp', keyG: 'wp', keyS: 'wp', bot: 'wp',
  toe1: 'rf', toe2: 'lf', toe3: 'lf', toeT: 'lf', toeL: 'rf', toeU: 'rf', toeK: 'rf', toeJ: 'rf', toeS: 'rf', toeF: 'rf', toeB: 'rf', toeG: 'lf', toeX: 'lf', toeH: 'lf', swoop: 'lf', whirl: 'rh',
  hip1: 'rf', hip2: 'lf', hip3: 'lf', hipT: 'rf', hipL: 'rf', hipU: 'rf', hipK: 'rf', hipJ: 'rf', hipS: 'rf', hipF: 'lf', hipB: 'rf', hipG: 'lf', headS: 'lf', horse: 'rf',
  ma1: 'wp', ma2: 'wp', ma3: 'wp', maT: 'wp', maL: 'wp', maU: 'wp', maB: 'wp', maX: 'wp', maK: 'wp', maJ: 'wp', maS: 'wp', maF: 'wp', maG: 'wp', maR: 'wp', tram: 'wp',
};

/** vệt sáng theo tay chân */
class Trail {
  private static N = 14;
  private pts: { a: THREE.Vector3; b: THREE.Vector3; k: number }[] = [];
  private pos = new THREE.BufferAttribute(new Float32Array(Trail.N * 6), 3);
  private col = new THREE.BufferAttribute(new Float32Array(Trail.N * 6), 3);
  readonly mesh: THREE.Mesh;
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < Trail.N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false;
  }
  push(a: THREE.Vector3, b: THREE.Vector3, on: boolean, dt: number) {
    for (const p of this.pts) p.k -= dt * 6.5;
    if (on) this.pts.unshift({ a: a.clone(), b: b.clone().lerp(a, 0.35), k: 1 });
    this.pts = this.pts.filter(p => p.k > 0).slice(0, Trail.N);
    this.mesh.visible = this.pts.length > 1;
    if (!this.mesh.visible) return;
    for (let i = 0; i < Trail.N; i++) {
      const p = this.pts[Math.min(i, this.pts.length - 1)], k = i < this.pts.length ? p.k * p.k * 0.85 : 0;
      this.pos.setXYZ(i * 2, p.a.x, p.a.y, p.a.z); this.pos.setXYZ(i * 2 + 1, p.b.x, p.b.y, p.b.z);
      this.col.setXYZ(i * 2, k, k * 0.82, k * 0.55); this.col.setXYZ(i * 2 + 1, 0, 0, 0);
    }
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}

interface Bit { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number; max: number; size: number; grav: number }

/** góc nhìn (độ) và quãng lùi xa nhất của camera (mét) */
const LENS = 38, FAR = 14;
const UP = new THREE.Vector3(0, 1, 0);
/** cuống tỏi quay ra ngoài miệng */
const LAY = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
export class View {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(LENS, 1, 0.1, 260);
  private stage!: Stage;
  private places = new Map<PlaceId, Stage>();
  place!: PlaceId;
  private rigs: [Rig, Rig];
  private bits: Bit[] = [];
  private angle = 0;
  private dist = 5;
  private focus = new THREE.Vector3(0, 1, 0);
  private shake = 0;
  private flash = [0, 0];
  private rings: { mesh: THREE.Mesh; life: number }[] = [];

  private sprites: { s: THREE.Sprite; hot: boolean; life: number; max: number; size: number; vx: number; vz: number; vy: number }[] = [];
  private bolts = new Bolts();
  private wires = [new Cable(), new Cable()];
  private balls = [new Orb(), new Orb()];
  private cups = [new Coffee(), new Coffee()];
  private lags = [new Lag(), new Lag()];
  private glow = new THREE.PointLight(0x86b8ff, 0, 12, 1.4);
  private belts = [new Belt(), new Belt()];
  private lassos: Lasso[] = []; private dizzies = [new Dizzy(), new Dizzy()];
  private stuck = [buildGarlic(), buildGarlic()];
  /** vòng sáng quanh cây dao đang nằm chờ nhặt */
  private halos = [0, 1].map(() => new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2c12e, transparent: true, depthWrite: false })));
  private pupils: [Rig, Rig] | null = null;
  private crew: { rig: Rig; whole: THREE.Group; broken: THREE.Group; fly: THREE.Group; mark: THREE.Mesh } | null = null;
  private bot: { robot: Robot; term: Terminal; lane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; laser: THREE.Mesh; tracers: { mesh: THREE.Mesh; life: number }[] } | null = null;
  /** đường lao của Cô Mây trên sàn */
  private dive = new THREE.Mesh(new THREE.PlaneGeometry(MOVES.swoop.width * 2, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xf2c12e, transparent: true, depthWrite: false }));
  private boltT = 0;
  private dark = 0;
  private soot = [0, 0];
  private trails = [new Trail(), new Trail()];
  private post: Post | null = null;
  quality: Quality = 2;

  private w = 0; private h = 0;

  constructor(private host: HTMLElement, quality: Quality, place: PlaceId) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    host.append(this.renderer.domElement);
    this.setPlace(place);
    this.rigs = [this.rig('lam', 0), this.rig('som', 0)];

    const shard = new THREE.TetrahedronGeometry(1, 0);
    for (let i = 0; i < 90; i++) {
      const mesh = new THREE.Mesh(shard, new THREE.MeshBasicMaterial({ transparent: true }));
      mesh.visible = false; this.scene.add(mesh);
      this.bits.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, grav: 0 });
    }
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      mesh.visible = false; this.scene.add(mesh); this.rings.push({ mesh, life: 0 });
    }
    const flash = tex(star()), smoke = tex(puff());
    for (let i = 0; i < 26; i++) {
      const hot = i < 6, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: hot ? flash : smoke, transparent: true, depthWrite: false, blending: hot ? THREE.AdditiveBlending : THREE.NormalBlending }));
      s.visible = false; this.scene.add(s); this.sprites.push({ s, hot, life: 0, max: 1, size: 1, vx: 0, vz: 0, vy: 0 });
    }
    this.scene.add(this.bolts.mesh, this.wires[0].root, this.wires[1].root, this.balls[0].root, this.balls[1].root, this.cups[0].root, this.cups[1].root, this.lags[0].root, this.lags[1].root, this.glow, this.belts[0].mesh, this.belts[1].mesh, ...this.stuck, ...this.halos, this.dive, ...[...this.auras, ...this.calm].map(u => u.group)); this.dive.visible = false;
    for (const h of this.halos) h.visible = false;
    for (const g of this.stuck) { g.visible = false; g.scale.setScalar(0.68); }
    this.trails.forEach(t => this.scene.add(t.mesh));
    this.setQuality(quality);
    // khung vẽ đổi cỡ: xoay máy, thanh địa chỉ ẩn hiện, vào trận khi cầm dọc. Vẽ lại ngay để không chớp đen
    new ResizeObserver(() => { if (host.clientWidth !== this.w || host.clientHeight !== this.h) { this.resize(); this.draw(); } }).observe(host);
  }

  /** đổi sân; mỗi sân chỉ dựng lần đầu dùng tới */
  setPlace(id: PlaceId) {
    if (id === this.place) return;
    let s = this.places.get(id);
    if (!s) { s = new PLACES[id].make(this.renderer); this.places.set(id, s); }
    this.stage?.leave(); this.stage = s; this.place = id; s.enter(this.scene); s.setShadow([1024, 2048, 2048][this.quality]);
  }

  private bike: BikeModel | null = null;
  private fresh = false;
  private made = new Map<string, Rig>();
  private rig(id: CharId, alt: 0 | 1) {
    const key = id + alt;
    let r = this.made.get(key);
    if (!r) {
      r = new Rig(LOOKS[id][alt]); this.made.set(key, r); this.scene.add(r.root); this.fresh = true;
      if (r.loose) this.scene.add(r.loose);
      if (r.cot) this.scene.add(r.cot.root);
      if (r.rope) this.scene.add(r.rope.mesh);
      if (r.horse) this.scene.add(r.horse.root);
    }
    return r;
  }
  setCharacters([a, b]: readonly [CharId, CharId]) {
    this.rigs = [this.rig(a, 0), this.rig(b, a === b ? 1 : 0)];
    for (const r of this.made.values()) { r.root.visible = this.rigs.includes(r); if (r.cot) r.cot.root.visible = r.root.visible; if (r.rope) r.rope.mesh.visible = r.root.visible; if (r.horse) r.horse.root.visible = r.root.visible; }
    if (this.fresh) { // vẽ trước bộ xương một khung để lúc bị giật không khựng
      this.fresh = false;
      for (const r of this.rigs) r.shock(true, 0);
      this.draw();
      for (const r of this.rigs) r.shock(false, 0);
    }
    if (!this.bike && (a === 'tu' || b === 'tu')) { // dựng và vẽ trước một khung để lúc gọi xe không bị khựng
      this.bike = new BikeModel(); this.scene.add(this.bike.root, this.bike.driver.root);
      this.draw(); this.bike.visible = false;
    }
    if (!this.crew && (a === 'kha' || b === 'kha')) {
      const rig = new Rig(HENCHMAN), whole = buildBottle(false), broken = buildBottle(true), fly = buildBottle(true);
      for (const o of [whole, broken]) { o.position.set(0.01, -0.05, 0.02); o.rotation.z = -2.2; rig.hold('rh', o); }
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.42, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, depthWrite: false }));
      this.crew = { rig, whole, broken, fly, mark }; this.scene.add(rig.root, fly, mark);
      this.draw(); rig.root.visible = fly.visible = mark.visible = false;
    }
    if (!this.bot && (a === 'dev' || b === 'dev')) {
      const robot = new Robot(), term = new Terminal(), light = (color: THREE.Color, opacity: number) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(MOVES.bot.width * 2, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xff3a22, transparent: true, depthWrite: false }));
      const beam = (r: number) => new THREE.CylinderGeometry(r, r, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
      const laser = new THREE.Mesh(beam(0.005), light(new THREE.Color(3, 0.2, 0.15), 0.8)), tracers = [0, 1, 2].map(() => ({ mesh: new THREE.Mesh(beam(0.013), light(new THREE.Color(4, 2.8, 1), 0.9)), life: 0 }));
      this.bot = { robot, term, lane, laser, tracers }; const all = [robot.root, term.mesh, lane, laser, ...tracers.map(t => t.mesh)];
      this.scene.add(...all); term.mesh.visible = true; this.draw(); for (const o of all) o.visible = false;
    }
    if (a === 'ken' || b === 'ken') for (const r of this.rigs) for (const t of r.moods()) this.renderer.initTexture(t);
    if (!this.juniors && (a === 'ong' || b === 'ong')) {
      this.juniors = JUNIORS.map(l => new Rig(l)); for (const r of this.juniors) this.scene.add(r.root);
      this.draw(); for (const r of this.juniors) r.root.visible = false;
    }
    if (!this.bench && (a === 'hoi' || b === 'hoi')) {
      const judge = new Rig(JUDGE), wards = WARDS.map(l => new Rig(l)), tablet = buildTablet(), all = [judge.root, ...wards.map(w => w.root), tablet];
      this.bench = { judge, wards, tablet }; this.scene.add(...all); this.draw(); for (const o of all) o.visible = false;
    }
    if (!this.pupils && (a === 'bay' || b === 'bay')) {
      this.pupils = [new Rig(PUPILS[0]), new Rig(PUPILS[1])]; this.scene.add(this.pupils[0].root, this.pupils[1].root);
      this.draw(); for (const p of this.pupils) p.root.visible = false;
    }
  }

  setQuality(q: Quality) {
    this.quality = q;
    this.post?.dispose();
    this.post = q ? new Post(q === 2) : null;
    this.stage.setShadow([1024, 2048, 2048][q]);
    this.resize();
    // vẽ trước một khung có đủ mọi hiệu ứng để lần trúng đòn đầu tiên không bị khựng
    const fx = [...this.bits.map(b => b.mesh), ...this.rings.map(r => r.mesh), ...this.sprites.map(p => p.s), ...this.trails.map(t => t.mesh), ...this.belts.map(b => b.mesh), this.bolts.mesh], was = fx.map(o => o.visible);
    fx.forEach(o => (o.visible = true)); this.draw(); fx.forEach((o, i) => (o.visible = was[i]));
  }

  private draw() {
    if (this.post) this.post.render(this.renderer, this.scene, this.cam); else this.renderer.render(this.scene, this.cam);
  }

  private sprite(hot: boolean, x: number, y: number, z: number, size: number, life: number, color: number, vx = 0, vz = 0, vy = 0) {
    const f = this.sprites.find(p => p.hot === hot && p.life <= 0);
    if (!f) return;
    Object.assign(f, { life, max: life, size, vx, vz, vy });
    f.s.visible = true; f.s.position.set(x, y, z); f.s.material.rotation = Math.random() * 6; f.s.material.color.setHex(color);
    if (hot) f.s.material.color.multiplyScalar(2.6);
  }

  private resize() {
    const w = (this.w = Math.max(1, this.host.clientWidth)), h = (this.h = Math.max(1, this.host.clientHeight));
    // màn hình điện thoại nhỏ nhưng dày điểm ảnh: ít điểm hơn hẳn máy tính nên vẽ nét hơn được
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.35, 1.7][this.quality] * (Math.min(innerWidth, innerHeight) < 600 ? 1.5 : 1)));
    const px = this.renderer.getPixelRatio(); this.post?.setSize(Math.floor(w * px), Math.floor(h * px));
    this.renderer.setSize(w, h);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  private burst(n: number, x: number, y: number, z: number, color: number, speed: number, size: number, grav: number, up = 0) {
    for (const b of this.bits) {
      if (n <= 0) break;
      if (b.life > 0) continue;
      n--;
      const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e), s = speed * (0.4 + Math.random() * 0.8);
      b.vx = Math.cos(a) * r * s; b.vy = e * s * (up ? 0.3 : 1) + up; b.vz = Math.sin(a) * r * s;
      b.life = b.max = 0.22 + Math.random() * 0.22; b.size = size * (0.5 + Math.random()); b.grav = grav;
      b.mesh.position.set(x, y, z); b.mesh.visible = true;
      (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(color).multiplyScalar(1.8);
    }
  }

  private pulse(x: number, y: number, z: number, color: number) {
    const r = this.rings.find(r => r.life <= 0);
    if (!r) return;
    r.life = 1; r.mesh.visible = true; r.mesh.position.set(x, y, z);
    (r.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
  }

  /** gọi sau mỗi bước logic */
  handle(sim: Sim) {
    for (const e of sim.events) {
      if (e.type === 'hit' && sim.last?.move?.startsWith('key')) for (const c of [0xece7da, 0x5d6b7c, 0xe8662c]) this.burst(3 + Math.round(e.power / 6), e.x, e.y, e.z, c, 3.4, 0.034, 9, 1.6); // phím văng tung tóe
      if (e.type === 'hit') {
        const p = e.power / 24;
        this.burst(10 + Math.round(p * 10), e.x, e.y, e.z, e.counter ? 0xff7a2a : 0xffe08a, 3 + p * 2.5, 0.035 + p * 0.02, 6);
        this.pulse(e.x, e.y, e.z, e.counter ? 0xff6a2a : 0xfff1c0);
        this.shake = Math.max(this.shake, 0.025 + p * 0.045);
        this.sprite(true, e.x, e.y, e.z, 0.55 + p * 0.5, 0.16, e.counter ? 0xff8a3a : 0xffe0a0);
        this.flash[1 - e.who] = 1;
        this.stage.cheer(Math.min(1, p * 0.5));
      } else if (e.type === 'guard') {
        this.burst(7, e.x, e.y, e.z, 0x9fd8ff, 2.4, 0.03, 4);
        this.pulse(e.x, e.y, e.z, 0x86c5ff);
        this.sprite(true, e.x, e.y, e.z, 0.5, 0.13, 0x8ac8ff);
      } else if (e.type === 'land') {
        this.burst(12, e.x, 0.08, e.z, 0xb58a62, 1.7, 0.02, 1.5, 0.5);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; this.sprite(false, e.x + Math.cos(a) * 0.3, 0.14, e.z + Math.sin(a) * 0.3, 0.75, 0.7, 0xd9b78e, Math.cos(a) * 1.1, Math.sin(a) * 1.1); }
        this.shake = Math.max(this.shake, 0.05);
      } else if (e.type === 'super') {
        this.pulse(e.x, e.y, e.z, 0xf2c12e); this.burst(24, e.x, e.y, e.z, 0xf2c12e, 4.5, 0.05, 3);
        this.shake = Math.max(this.shake, 0.06); this.stage.cheer(1.2);
      } else if (e.type === 'pound') {
        this.flash[1 - e.who] = 0.8; this.pulse(e.x, e.y, e.z, 0xffe08a); this.burst(e.last ? 22 : 8, e.x, e.y, e.z, 0xffe08a, e.last ? 5 : 3.2, e.last ? 0.045 : 0.028, 6);
        this.sprite(true, e.x, e.y, e.z, e.last ? 1.1 : 0.5, 0.14, 0xffe0a0); this.shake = Math.max(this.shake, e.last ? 0.09 : 0.035); this.stage.cheer(e.last ? 2 : 0.7);
      } else if (e.type === 'spear') {
        if (e.what === 'throw') { this.pulse(e.x, e.y, e.z, 0xf2c12e); this.stage.cheer(1.2); }
        else if (e.what === 'pick') this.pulse(e.x, 0.6, e.z, 0xf2c12e);
        else { this.burst(e.what === 'stick' ? 16 : 8, e.x, 0.08, e.z, 0xffc070, 2.6, 0.022, 6, 0.8); this.sprite(false, e.x, 0.14, e.z, 0.6, 0.6, 0xd9b78e); if (e.what === 'stick') this.shake = Math.max(this.shake, 0.04); }
      } else if (e.type === 'ddos') {
        if (e.what === 'cut') { this.pulse(e.x, e.y, e.z, 0x4dffc3); this.burst(30, e.x, e.y, e.z, 0x4dffc3, 3, 0.03, 2); this.flash[1 - e.who] = 1; this.shake = Math.max(this.shake, 0.06); this.stage.cheer(1.8); }
        else if (e.what === 'send') this.pulse(e.x, e.y, e.z, 0x4dffc3); else if (e.what === 'back') this.burst(16, e.x, e.y, e.z, 0x9fe3ff, 2, 0.022, 3);
      } else if (e.type === 'coffee') {
        if (e.what === 'stain') { this.burst(26, e.x, e.y, e.z, 0x5a2f14, 2.6, 0.026, 7); this.stage.cheer(1.6); for (let i = 0; i < 7; i++) this.sprite(false, e.x, e.y, e.z, 0.3, 1.1, 0xffffff, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0.6); }
      } else if (e.type === 'orb') {
        if (e.what === 'born') { this.pulse(e.x, e.y, e.z, 0x9fd0ff); this.stage.cheer(1.2); }
        else if (e.what === 'charge') this.pulse(e.x, 0.9, e.z, 0x9fd0ff);
        else { this.burst(e.what === 'hit' ? 14 : 7, e.x, e.y, e.z, 0x9fd0ff, e.what === 'hit' ? 3.4 : 2, 0.026, 5); if (e.what === 'hit') { const v = 1 - e.who; this.soot[v] = Math.max(this.soot[v], 0.35); this.shake = Math.max(this.shake, 0.045); this.sprite(true, e.x, e.y, e.z, 0.8, 0.14, 0x8abfff); } }
      } else if (e.type === 'hatch') {
        this.sprite(false, e.x, 0.12, e.z, 0.5, 0.6, 0xb9a58c); if (e.what !== 'pull') this.shake = Math.max(this.shake, 0.03);
      } else if (e.type === 'buff') {
        this.stage.cheer(e.what === 'flex' || e.what === 'bash' ? 2 : 1.2);
        if (e.what === 'bash') { this.flash[1 - e.who] = 1; this.shake = Math.max(this.shake, 0.13); this.burst(22, e.x, 0.15, e.z, 0xffc070, 4, 0.03, 6); for (let i = 0; i < 8; i++) this.sprite(false, e.x, 0.14, e.z, 0.7, 0.7, 0xd9b78e, Math.sin(i * 0.785) * 1.3, Math.cos(i * 0.785) * 1.3, 0.3); } if (e.what === 'flex') { this.pulse(e.x, 1.2, e.z, 0xffa040); this.shake = Math.max(this.shake, 0.05); }
      } else if (e.type === 'hoist') {
        this.pulse(e.x, e.y, e.z, 0xf2c12e); this.stage.cheer(e.what === 'toss' ? 1.6 : 0.7);
      } else if (e.type === 'cart') {
        if (e.what === 'sit') this.pulse(e.x, 0.6, e.z, 0xf2c12e); else this.sprite(false, e.x, 0.14, e.z, 0.6, 0.6, 0xd9b78e);
      } else if (e.type === 'garlic') {
        const fx = Math.sin(sim.f[e.who].face), fz = Math.cos(sim.f[e.who].face);
        if (e.what === 'jam') { this.flash[1 - e.who] = 0.7; this.burst(9, e.x, e.y, e.z, 0xf6efdf, 2.4, 0.022, 7); this.shake = Math.max(this.shake, 0.04); this.stage.cheer(0.9); }
        else if (e.what === 'cough') for (let i = 0; i < 5; i++) this.sprite(false, e.x - fx * 0.08, e.y - 0.12, e.z - fz * 0.08, 0.28 + i * 0.05, 0.8, 0x9fcf5a, -fx * (0.3 + i * 0.16) + (Math.random() - 0.5) * 0.4, -fz * (0.3 + i * 0.16) + (Math.random() - 0.5) * 0.4, 0.25);
        else { this.burst(16, e.x, e.y, e.z, 0xf6efdf, 3.6, 0.034, 7, 1); for (let i = 0; i < 7; i++) this.sprite(false, e.x, e.y, e.z, 0.5, 0.9, 0x9fcf5a, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, 0.5); this.stage.cheer(2); }
      } else if (e.type === 'lock') {
        if (e.what === 'snap') { this.flash[1 - e.who] = 1; this.pulse(e.x, e.y, e.z, 0xff5a3a); this.burst(20, e.x, e.y, e.z, 0xfff1d8, 4.2, 0.03, 6); this.sprite(true, e.x, e.y, e.z, 1.1, 0.16, 0xffe0c0); this.shake = Math.max(this.shake, 0.1); this.stage.cheer(2.2); }
        else if (e.what === 'tap') { this.stage.cheer(0.5); this.shake = Math.max(this.shake, 0.012); }
        else { this.flash[1 - e.who] = 0.35; this.burst(5, e.x, e.y, e.z, 0xfff1c0, 1.7, 0.018, 3); this.shake = Math.max(this.shake, 0.028); this.stage.cheer(0.6); }
      } else if (e.type === 'choke') {
        if (e.what === 'beat') { this.shake = Math.max(this.shake, 0.025); this.burst(4, e.x, e.y, e.z, 0xfff1c0, 1.6, 0.018, 3); }
        else this.stage.cheer(1.4);
      } else if (e.type === 'court') {
        if (e.what === 'enter') this.stage.cheer(2.2); else if (e.what === 'verdict') { this.stage.cheer(2.4); this.shake = Math.max(this.shake, 0.05); } else if (e.what === 'rush') this.stage.cheer(1.6); else if (e.what === 'lock') this.pulse(e.x, 0.9, e.z, 0xff8a3a); else if (e.what === 'call') this.stage.cheer(1.2);
      } else if (e.type === 'mob') {
        if (e.what === 'enter') this.stage.cheer(2.4); else if (e.what === 'rush') this.stage.cheer(1.6); else if (e.what === 'lock') this.pulse(e.x, 0.9, e.z, 0xff8a3a); else if (e.what === 'call') this.stage.cheer(1.2);
      } else if (e.type === 'crew') {
        if (e.what === 'call') this.stage.cheer(1.4);
        else if (e.what === 'enter') this.stage.cheer(2.4);
        else if (e.what === 'smash' || e.what === 'break') {
          this.burst(22, e.x, e.y + 0.05, e.z, 0x4fd07a, 3.4, 0.03, 8, 1.2); this.burst(10, e.x, e.y + 0.05, e.z, 0xe6fff0, 2.6, 0.02, 8, 1);
          this.sprite(true, e.x, e.y + 0.05, e.z, 0.6, 0.14, 0xb8ffd0); this.shake = Math.max(this.shake, 0.045);
        } else if (e.what === 'lock') this.pulse(e.x, 1.1, e.z, 0xff5a3a);
      } else if (e.type === 'cane') {
        if (e.what === 'turn') this.sprite(false, e.x, 0.12, e.z, 0.7, 0.5, 0xd9b78e);
        else for (let i = 0; i < (e.last ? 6 : 3); i++) this.sprite(false, e.x, e.y, e.z, 0.3, 0.5, 0xe9dcc0, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, 0.3); // bụi áo bay ra
      } else if (e.type === 'hip') {
        const w = sim.f[e.who]; this.sprite(false, w.x, 0.12, w.z, 0.7, 0.5, 0xd9b78e);
      } else if (e.type === 'swoop') {
        if (e.what === 'call') this.stage.cheer(1.4); else if (e.what === 'sway') this.stage.cheer(0.9); else if (e.what === 'lock') this.pulse(e.x, e.y, e.z, 0xf2c12e);
        else if (e.what === 'go') { this.stage.cheer(2.4); this.pulse(e.x, e.y, e.z, 0xffffff); for (let i = 0; i < 5; i++) this.sprite(false, e.x + Math.random() * 0.6 - 0.3, e.y - 0.3 + Math.random() * 0.6, e.z + Math.random() * 0.6 - 0.3, 0.8, 0.6, 0xe8e2d8); }
      } else if (e.type === 'bot') {
        if (e.what === 'call') this.stage.cheer(1);
        else if (e.what === 'granted') { this.stage.cheer(2); this.pulse(e.x, 0.6, e.z, 0x46ffa0); }
        else if (e.what === 'enter') {
          this.shake = 0.15; this.stage.cheer(2.6); this.burst(26, e.x, 0.1, e.z, 0xffc070, 4.2, 0.035, 6, 1.4); this.sprite(true, e.x, 0.3, e.z, 1.6, 0.2, 0xffd090);
          for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; this.sprite(false, e.x + Math.cos(a) * 0.4, 0.16, e.z + Math.sin(a) * 0.4, 1, 0.9, 0xd9b78e, Math.cos(a) * 2, Math.sin(a) * 2); }
        } else if (e.what === 'lock') this.pulse(e.x, 1.2, e.z, 0xff3a22);
        else if (e.what === 'shot') this.tracer(sim, e.d!);
        else for (let i = 0; i < 6; i++) this.sprite(false, e.x, 0.14, e.z, 0.9, 0.9, 0xcfc4b8, Math.cos(i * 1.05) * 1.3, Math.sin(i * 1.05) * 1.3);
      } else if (e.type === 'squad') {
        if (e.what === 'enter') this.stage.cheer(2.4);
        else if (e.what === 'lock') this.pulse(e.x, 0.9, e.z, 0x9fd0ff);
      } else if (e.type === 'zap') {
        const v = 1 - e.who;
        if (e.what === 'beat') { this.shake = Math.max(this.shake, 0.022); this.burst(5, e.x, e.y + Math.random() * 0.5 - 0.25, e.z, 0x9fd0ff, 2.6, 0.022, 5); this.soot[v] = Math.min(1, this.soot[v] + 0.1); }
        else if (e.what === 'jolt') { this.shake = Math.max(this.shake, 0.03); this.burst(9, e.x, e.y, e.z, 0x9fd0ff, 2.8, 0.024, 5); this.soot[v] = Math.max(this.soot[v], 0.35); }
        else if (e.what === 'blast') { this.soot[v] = 1; this.pulse(e.x, e.y, e.z, 0x9fd0ff); this.burst(26, e.x, e.y, e.z, 0x9fd0ff, 5, 0.04, 5); this.sprite(true, e.x, e.y, e.z, 1.5, 0.22, 0x8abfff); this.shake = 0.1; this.stage.cheer(2); }
      } else if (e.type === 'bike') {
        if (e.what === 'go') { this.stage.cheer(2.4); for (let i = 0; i < 8; i++) this.sprite(false, e.x + Math.random() * 0.6 - 0.3, e.y + 0.15, e.z + Math.random() * 0.6 - 0.3, 0.9, 0.8, 0xcfc4b8); }
        else if (e.what === 'jump') this.stage.cheer(2);
        else if (e.what === 'land') { this.shake = Math.max(this.shake, 0.07); this.burst(16, e.x, 0.08, e.z, 0xffc070, 2.6, 0.025, 4, 0.8); for (let i = 0; i < 8; i++) this.sprite(false, e.x, 0.14, e.z, 0.9, 0.7, 0xd9b78e, Math.cos(i * 0.785) * 1.4, Math.sin(i * 0.785) * 1.4); }
      } else if (e.type === 'escape') this.pulse(e.x, e.y, e.z, 0xffffff);
      else if (e.type === 'over') this.stage.cheer(2);
      else if (e.type === 'round') { this.angle = 0; this.soot = [0, 0]; }
    }
  }

  render(sim: Sim, dt: number, time: number, speed: number, shot: 'fight' | 'orbit' | 'select') {
    const [a, b] = sim.f;
    const salute = shot === 'select' ? 1 : sim.phase === 'intro' ? 1 - THREE.MathUtils.smoothstep(sim.phaseT, 58, 84) : 0;
    // người bị kẹp cập nhật trước, để chân người đánh bám đúng vị trí cổ mới nhất
    this.rigs.forEach((r, i) => { if (r.rope) r.rope.pin = sim.swoop?.owner === i ? { x: sim.swoop.ox, z: sim.swoop.oz } : null; });
    const order = a.state === 'throwing' ? [1, 0] : [0, 1];
    for (const i of order) {
      const r = this.rigs[i];
      this.flash[i] = Math.max(0, this.flash[i] - dt * 9);
      r.flash(this.flash[i] * 0.13);
      r.update(sim.f[i], sim.frame, sim.f[1 - i], salute, sim.hitstop > 0 ? 0 : dt * 60 * speed, this.rigs[1 - i]);
    }

    this.auras.forEach((u, i) => u.update(shot === 'fight' && sim.canSuper(i as 0 | 1), sim.f[i].x, sim.f[i].z, time, dt));
    this.calm.forEach((u, i) => { const f = sim.f[i]; u.update(shot === 'fight' && f.state === 'zen' && f.t >= ZEN.start && !f.stun && !sim.canSuper(i as 0 | 1), f.x, f.z, time * 1.5, dt); });
    const bk = sim.bike;
    if (this.bike) {
      this.bike.visible = !!bk;
      if (bk) {
        this.bike.update(bk, sim.frame, sim.hitstop > 0 ? 0 : dt * 60 * speed);
        this.puffT += speed > 0 ? dt : 0;
        if (this.puffT > 0.07 && bk.v > 0.05 && bk.y < 0.05) { this.puffT = 0; this.sprite(false, bk.x - Math.sin(bk.h) * 0.8, bk.y + 0.16, bk.z - Math.cos(bk.h) * 0.8, 0.55 + bk.v, 0.85, bk.y < -0.5 ? 0xcfa27a : 0xc9c4be); }
      }
    }
    this.squad(sim, sim.hitstop > 0 ? 0 : dt * 60 * speed);
    this.rigs.forEach((r, i) => { if (!r.cot) return; r.cot.view = sim.view; const q = sim.carts[i]; r.cot.parked = !!q;
      const cx = this.cam.position.x, cz = this.cam.position.z;
      r.cot.fade(q?.phase === 'rest' && sim.f.some(f => { const dx = f.x - cx, dz = f.z - cz, n = Math.hypot(dx, dz) || 1, u = ((q.x - cx) * dx + (q.z - cz) * dz) / n; return u < n - 0.35 && Math.abs((q.x - cx) * dz - (q.z - cz) * dx) / n < 1.15; }), dt);
      const f = sim.f[i], g = q && f.state === 'throwing' && f.move === 'hulk' && f.bash ? heaving(f.t) : null;
      if (g) r.cot.heave(f.x, f.z, f.face, g); else if (q) r.cot.roll(q.x, q.z, q.h, sim.frame); });
    for (const r of this.rigs) if (r.horse) r.horse.view = sim.view;
    this.mob(sim, sim.hitstop > 0 ? 0 : dt * 60 * speed);
    this.trial(sim, sim.hitstop > 0 ? 0 : dt * 60 * speed);
    this.belt(sim, time); this.lasso(sim, time);
    sim.f.forEach((f, i) => { const o = sim.f[1 - i], on = f.move === 'ddos' && f.state === 'attack'; this.lags[i].update(on ? f.t - MOVES.ddos.startup : null, f, on && f.t >= MOVES.ddos.startup && !f.connected ? 7 : Math.min(7, sim.dist()), o, o.state === 'lag' ? DDOS.hold - o.t : 0, DDOS.hold, sim.frame, this.cam); });
    this.serve(sim, sim.hitstop > 0 ? 0 : dt * 60 * speed);
    this.wire(sim, sim.hitstop > 0 ? 0 : dt * 60 * speed);
    this.spears(sim, time);
    this.agony(sim);
    this.gang(sim, sim.hitstop > 0 ? 0 : dt * 60 * speed);
    this.diving(sim);
    this.army(sim, sim.hitstop > 0 ? 0 : dt * 60 * speed, dt * speed);
    // camera: vuông góc với đường nối hai võ sĩ, lùi ra khi họ xa nhau
    const target = Math.atan2(sim.view.x, sim.view.z);
    let d = target - this.angle; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.angle += d * (1 - Math.exp(-dt * 6));
    const over = sim.phase === 'over' || sim.phase === 'matchEnd';
    const gap = Math.hypot(a.x - b.x, a.z - b.z);
    const narrow = Math.max(1, 1.5 / this.cam.aspect);
    let want = Math.max(3.9, gap * 1.05 + 2.6) * narrow, height = 1.35, extra = 0;
    let fx = (a.x + b.x) / 2, fz = (a.z + b.z) / 2, fy = 0.98 + Math.max(a.y, b.y, 0) * 0.25;
    if (sim.phase === 'intro') { const u = 1 - THREE.MathUtils.smoothstep(sim.phaseT, 0, 90); want += u * 3.5; extra = u * 0.7; height += u * 1.6; }
    if (over) {
      const w = a.state === 'win' ? a : b.state === 'win' ? b : null;
      if (w) { fx = w.x; fz = w.z; want = 3.4 * narrow; extra = -0.55 * Math.min(1, w.t / 60); fy = 1.1; }
    }
    const sc = sim.f.find(f => f.state === 'throwing' && f.move === 'scissor');
    if (sc) { if (sc.t > SCISSOR.rise) { fy = 0.7; height = 1.55; } extra = 0.6 * Math.sin(Math.PI * Math.min(1, sc.t / SCISSOR.total)); want = 3.7 * narrow; }
    const zp = sim.f.find(f => f.state === 'throwing' && f.move === 'zap');
    const ck = sim.f.find(f => f.state === 'throwing' && f.move === 'choke');
    if (ck) { extra = 0.75 * Math.sin(Math.PI * Math.min(1, ck.t / CHOKE.total)); want = 2.75 * narrow; fy = 1.16; height = 1.5; }
    const cl = sim.f.find(f => f.state === 'throwing' && f.move === 'climb');
    if (cl) { const u = Math.min(1, cl.t / CLIMB.total); extra = (sim.onLeft(cl.id) ? 1 : -1) * 0.8 * Math.sin(Math.PI * u); want = 3.9 * narrow; fy = cl.t < CLIMB.last ? 1.28 : 1.05; height = 1.75; }
    const kn = sim.f.find(f => f.state === 'throwing' && f.move === 'clinch');
    if (kn) { extra = (sim.onLeft(kn.id) ? 1 : -1) * 0.35 * Math.sin(Math.PI * Math.min(1, kn.t / CLINCH.total)); want = 3.4 * narrow; fy = 1.08; height = 1.4; }
    const hr = sim.f.find(f => f.state === 'throwing' && f.move === 'horse');
    if (hr) { extra = (sim.onLeft(hr.id) ? 1 : -1) * 0.45 * Math.sin(Math.PI * Math.min(1, hr.t / HORSE.total)); want = 3.7 * narrow; fy = 0.88; height = 1.75; }
    if (sim.f.some(f => CHARS[f.char].mount)) { want = Math.max(want, 4.3 * narrow); fy = Math.max(fy, 1.16); height = Math.max(height, 1.6); }
    const tr = sim.f.find(f => f.move === 'tram' && (f.state === 'attack' || f.state === 'throwing'));
    if (tr) { const on = tr.state === 'throwing'; want = Math.max(want, (on ? 4.6 : 5) * narrow); fy = 1.22; height = 1.45; extra = (sim.onLeft(tr.id) ? 1 : -1) * (on ? 0.3 * Math.sin(Math.PI * Math.min(1, tr.t / TRAM.total)) : 0.1); }
    const wh = sim.f.find(f => f.state === 'throwing' && f.move === 'whirl');
    if (wh && wh.t < WHIRL.out + 6) { fx = wh.x; fz = wh.z; want = 4.4 * narrow; height = 2.05; fy = 0.95; }
    const ho = sim.f.find(f => f.state === 'throwing' && f.move === 'toeH');
    if (ho && ho.t < HOIST.toss + 6) { extra = (sim.onLeft(ho.id) ? 1 : -1) * 0.3 * Math.sin(Math.PI * Math.min(1, ho.t / HOIST.total)); const up = THREE.MathUtils.smoothstep(ho.t, HOIST.grab, HOIST.up); want = (4 + up * 1.4) * narrow; fy = 1.05 + up * 0.65; height = 1.5 + up * 0.2; }
    const hk = sim.f.find(f => f.state === 'throwing' && f.move === 'hulk' && f.t < HULK.toss);
    if (hk) { const up = THREE.MathUtils.smoothstep(hk.t, 4, HULK.lift); want = (3.7 + up * 0.7) * narrow; fy = 1.05 + up * 0.42; height = 1.4 - up * 0.1; extra = (sim.onLeft(hk.id) ? 1 : -1) * 0.3 * up; }
    const hb = sim.f.find(f => f.state === 'throwing' && f.move === 'hulk' && f.bash && f.t >= HULK.grab);
    if (hb) { const up = THREE.MathUtils.smoothstep(hb.t, HULK.grab, HULK.shoulder) * (1 - THREE.MathUtils.smoothstep(hb.t, HULK.set, HULK.bashed)); want = Math.max(want, (3.8 + up * 2) * narrow); fy = 1.05 + up * 0.62; height = 1.5 + up * 0.1; }
    const cb = sim.f.find(f => f.state === 'throwing' && f.move === 'cable');
    if (cb) { extra = (sim.onLeft(cb.id) ? 1 : -1) * 0.3 * Math.sin(Math.PI * Math.min(1, cb.t / CABLE.total)); want = Math.max(want, 3.3 * narrow); fy = 1; height = 1.55; }
    const la = sim.f.find(f => f.state === 'throwing' && f.move === 'lash');
    if (la) { extra = (sim.onLeft(la.id) ? 1 : -1) * 0.38 * Math.sin(Math.PI * Math.min(1, la.t / LASH.total)); want = (la.t < LASH.last ? 3 : 3.6) * narrow; fy = 1.02; height = 1.6; }
    const gl = sim.f.find(f => f.state === 'throwing' && f.move === 'garlic');
    if (gl) { extra = (sim.onLeft(gl.id) ? 1 : -1) * 0.3 * Math.sin(Math.PI * Math.min(1, gl.t / GARLIC.total)); want = (gl.t < GARLIC.out ? 2.2 : 3.2) * narrow; fy = gl.t < GARLIC.out ? 1.3 : 1.05; height = 1.5; }
    const gp = sim.f.find(f => f.state === 'throwing' && f.move === 'gnp');
    if (gp) { const u = THREE.MathUtils.smoothstep(gp.t, POUND.slam, POUND.mount + 6) * (1 - THREE.MathUtils.smoothstep(gp.t, POUND.release, POUND.total)); want = (3.7 - u * 0.6) * narrow; fy = 0.98 - u * 0.24; height = 1.4 + u * 0.15; extra = (sim.onLeft(gp.id) ? 1 : -1) * 0.4 * u; }
    const lb = sim.f.find(f => f.state === 'throwing' && f.move === 'legbar');
    if (lb) { const u = THREE.MathUtils.smoothstep(lb.t, LEGBAR.slam - 2, LEGBAR.sit + 6) * (1 - THREE.MathUtils.smoothstep(lb.t, LEGBAR.release, LEGBAR.total)); want = (3.7 - u * 0.7) * narrow; fy = 0.98 - u * 0.55; height = 1.4 + u * 0.1; extra = (sim.onLeft(lb.id) ? 1 : -1) * 0.35 * u; }
    const ab = sim.f.find(f => f.state === 'throwing' && f.move === 'armbar');
    if (ab) { const u = THREE.MathUtils.smoothstep(ab.t, ARMBAR.grab, ARMBAR.sit) * (1 - THREE.MathUtils.smoothstep(ab.t, ARMBAR.release, ARMBAR.total)); want = (3.7 - u * 0.5) * narrow; fy = 0.98 - u * 0.5; height = 1.4 + u * 0.35; extra = 0.45 * u; }
    const rn = sim.f.find(f => f.state === 'throwing' && f.move === 'rnc');
    if (rn) { const u = THREE.MathUtils.smoothstep(rn.t, RNC.turn, RNC.fall) * (1 - THREE.MathUtils.smoothstep(rn.t, RNC.release, RNC.total)); want = (3.7 - u * 1.35) * narrow; fy = 1.05 - u * 0.5; height = 1.4 - u * 0.3; extra = (sim.onLeft(rn.id) ? 1 : -1) * 1.02 * u; }
    if (sim.squad && (sim.squad.phase === 'charge' || zp)) { want = Math.max(want, 5.4 * narrow); height = 2.15; }
    if (sim.mob && (sim.mob.phase === 'rush' || sim.mob.phase === 'beat')) {
      const q = sim.mob, w = sim.f[q.owner], beat = q.phase === 'beat', u = beat ? 0.3 : 0.5; want = Math.max(4.6, gap * 0.9 + 2.4) * narrow; height = beat ? 1.9 : 2.1; fx = q.ax + (w.x - q.ax) * u; fz = q.az + (w.z - q.az) * u; fy = 0.9; if (beat) extra = (sim.onLeft(w.id) ? -0.3 : 0.3) * Math.min(1, q.t / 30);
    }
    if (sim.court?.phase === 'rush') { want = Math.max(5.6, gap * 0.9 + 3) * narrow; height = 2.1; fy = 0.9; }
    if (sim.crew?.phase === 'aim' || sim.crew?.phase === 'fly') { want = Math.max(want, 5.2 * narrow); height = 1.9; }
    if (sim.swoop) { const q = sim.swoop, o = sim.f[1 - q.owner]; want = 8.2 * narrow; height = 2; fx = (q.ox + o.x) / 2 + (a.x + b.x - o.x - q.ox) * 0.3; fz = (q.oz + o.z) / 2 + (a.z + b.z - o.z - q.oz) * 0.3; fy = 1.25; }
    if (sim.bot?.phase === 'aim' || sim.bot?.phase === 'fire') { want = Math.max(want, 5.1 * narrow); height = 1.85; extra = (sim.onLeft(sim.bot.owner) ? -0.3 : 0.3) * (sim.bot.phase === 'fire' ? 1 : Math.min(1, sim.bot.t / 30)); }
    if (zp) { height = 2.4; extra = (sim.onLeft(zp.id) ? -0.24 : 0.24) * Math.sin(Math.PI * Math.min(1, zp.t / ZAP.total)); want = Math.max(5, gap * 0.95 + 1.5) * narrow; }
    if (shot === 'select') { this.angle = 0; fx = fz = 0; fy = 0.6; want = 5.4 * narrow; height = 1.3; }
    if (shot === 'orbit') { extra = time * 0.12; want = Math.max(want, 5.4); height = 1.7; }
    const film = this.film(sim), cut = (film?.name ?? '') !== this.scenes;
    this.scenes = film?.name ?? '';
    const k = cut && !film ? 1 : 1 - Math.exp(-dt * 7);
    this.dist += (want - this.dist) * k;
    this.focus.x += (fx - this.focus.x) * k; this.focus.z += (fz - this.focus.z) * k; this.focus.y += (fy - this.focus.y) * k;
    this.camH += (height - this.camH) * k;
    this.shake *= Math.exp(-dt * 11);
    const sh = () => (Math.random() - 0.5) * 2 * this.shake;
    if (film) {
      const u = cut ? 1 : 1 - Math.exp(-dt * film.tight);
      this.eye.lerp(film.eye, u); this.aim.lerp(film.at, u);
      this.cam.position.set(this.eye.x + sh(), this.eye.y + sh(), this.eye.z + sh());
      this.cam.lookAt(this.aim);
    } else {
      const an = this.angle + extra, back = Math.min(this.dist, FAR);
      this.cam.position.set(this.focus.x + Math.sin(an) * back + sh(), this.camH + sh(), this.focus.z + Math.cos(an) * back + sh());
      this.cam.lookAt(this.focus);
    }
    // cầm dọc mà hai người đứng thật xa: không lùi thêm nữa kẻo xuyên vào cây, vào nhà, mở rộng góc nhìn thay vào
    const fov = film ? LENS : (2 * Math.atan(Math.tan((LENS * Math.PI) / 360) * Math.max(1, this.dist / FAR)) * 180) / Math.PI;
    if (Math.abs(fov - this.cam.fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    if (bk && bk.y < -0.3) this.stage.shadeAt(bk.x, bk.z); else this.stage.shadeAt(0, 0);

    this.electric(sim, dt, speed, shot === 'select' || salute > 0);
    for (const p of this.bits) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vy -= p.grav * dt;
      p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
      const u = p.life / p.max;
      p.mesh.scale.setScalar(p.size * u); p.mesh.rotation.x += dt * 14; p.mesh.rotation.y += dt * 11;
    }
    for (const p of this.sprites) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      const u = p.life / p.max;
      p.s.scale.setScalar(p.hot ? p.size * (1.25 - u * 0.45) : p.size * (1.5 - u)); p.s.material.opacity = p.hot ? u : u * u * 0.5;
      p.s.position.x += p.vx * u * dt; p.s.position.z += p.vz * u * dt; p.s.position.y += p.vy * dt;
    }
    if (speed > 0) sim.f.forEach((f, i) => {
      const m = f.state === 'attack' ? MOVES[f.move!] : null;
      const dancing = !!CHARS[f.char].dance && (f.state === 'cast' || f.state === 'call');
      const diving = sim.swoop?.owner === i && (sim.swoop.phase === 'fly' || sim.swoop.phase === 'wind');
      this.rigs[i].tip(diving ? 'lf' : m ? LIMB[f.move!] : 'lh', this.v1, this.v2);
      this.trails[i].push(this.v1, this.v2, dancing || diving || f.state === 'throwing' && f.move === 'lash' && f.t > LASH.turn && f.t < LASH.last + 8 || !!m && !m.throwDir && f.move !== 'coffee' && f.move !== 'ddos' && f.t >= m.startup * 0.6 && f.t <= m.startup + m.active + 4, dt * speed);
    });
    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt * 5;
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(0.1 + (1 - r.life) * 0.5); r.mesh.quaternion.copy(this.cam.quaternion);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = r.life * 0.8;
    }
    this.stage.update(time, dt, this.cam.position);
    this.draw();
  }
  /** hai đồ đệ */
  private squad(sim: Sim, k: number) {
    const q = sim.squad;
    if (!this.pupils) return;
    this.pupils.forEach((r, i) => {
      r.root.visible = !!q;
      if (!q) return;
      const m = q.men[i], moving = q.phase === 'enter' ? q.t > 12 && q.t < 80 : q.phase === 'leave' && q.t > 26;
      const pose = moving ? disciple('run', m.run) : q.phase === 'enter' ? disciple(q.t < 13 ? 'bow' : 'charge', q.t) : q.phase === 'charge' ? disciple('charge', q.t) : q.phase === 'shock' || q.t < 8 ? disciple('fire', q.t + sim.frame) : disciple('bow', 0);
      r.sit(m.x, m.y, m.z, m.face, 0, 0, pose, k, 0.3);
    });
  }

  private bench: { judge: Rig; wards: Rig[]; tablet: THREE.Mesh } | null = null;
  /** chỗ chủ tọa ngồi sẵn ở Pháp trường và Cung điện (ngang đầu); Sân đình không có nên phán quan phải lên đài */
  private seat() { return this.place === 'phap' ? new THREE.Vector3(0, 2, -17.35) : this.place === 'cung' ? new THREE.Vector3(0, 2.2, -17.05) : null; }
  /** phán quan, lính lệ và thẻ lệnh */
  private trial(sim: Sim, k: number) {
    if (!this.bench) return;
    const { judge, wards, tablet } = this.bench, q = sim.court, seat = this.seat();
    // lúc máy quay đứng ở chỗ chủ tọa nhìn xuống hai người thì ẩn phán quan và lính cho khỏi chắn
    const dock = !!q && (q.phase === 'enter' && q.t >= 50 || q.phase === 'trial' && q.t < COURT.back - 6 && !(q.t > COURT.toss - 30 && q.t < COURT.toss + 10));
    judge.root.visible = !!q && !seat && !dock; for (const w of wards) w.root.visible = !!q && !dock;
    tablet.visible = !!q && (q.phase === 'trial' && q.t >= COURT.toss || q.phase === 'rush' || q.phase === 'beat');
    if (!q) return;
    const j = q.judge, back = q.phase === 'leave' && q.t > 26;
    if (!seat) judge.sit(j.x, j.y, j.z, j.face, 0, 0, judging(q.phase, q.t, q.phase === 'enter' ? q.t < 72 : back, j.run), k, 0.4);
    wards.forEach((r, i) => { const m = q.men[i]; r.sit(m.x, m.y, m.z, m.face, 0, 0, warding(q.phase, i, q.t, q.phase === 'enter' ? q.t > 8 + i * 4 && q.t < 70 + i * 4 : q.phase === 'rush' ? q.t > 6 && q.t < COURT.hit - 2 : back, m.run), k, q.phase === 'beat' ? 0.8 : 0.4); });
    if (tablet.visible) { // bay từ tay chủ tọa xuống sàn trước mặt hai người
      const [a, b] = sim.f, u = q.phase === 'trial' ? Math.min(1, (q.t - COURT.toss) / (COURT.land - COURT.toss)) : 1; if (q.phase === 'trial') this.fallen.set((a.x + b.x) / 2, 0.012, Math.max(-4.6, Math.min(a.z, b.z) - 0.75));
      const from = seat ? this.v1.copy(seat).add(this.v2.set(0, -0.2, 0.7)) : this.v1.set(j.x, 1.3, j.z + 0.65);
      tablet.position.lerpVectors(from, this.fallen, u); tablet.position.y += Math.sin(u * Math.PI) * 0.5; tablet.rotation.set(-Math.PI / 2 + (1 - u) * 14, 0, 0.35 + (1 - u) * 3);
    }
  }
  private fallen = new THREE.Vector3();

  private juniors: Rig[] | null = null;
  /** chú tiểu của Thầy Ông Nội: chạy lên, xông vào, đấm đá túi bụi rồi rút */
  private mob(sim: Sim, k: number) {
    if (!this.juniors) return;
    const q = sim.mob;
    this.juniors.forEach((r, i) => {
      r.root.visible = !!q; if (!q) return;
      const m = q.men[i], run = q.phase === 'enter' ? q.t > 6 + i * 4 && q.t < 68 + i * 4 : q.phase === 'rush' ? q.t > 8 && q.t < MOB.hit - 2 : q.phase === 'leave' && q.t > 26;
      r.sit(m.x, m.y, m.z, m.face, 0, 0, run ? disciple('run', m.run) : q.phase === 'leave' ? disciple('bow', 0) : q.phase === 'beat' && q.t < MOB.last + 4 ? brawler('beat', i, q.t) : brawler('ready', i, sim.frame), k, q.phase === 'beat' ? 0.75 : 0.35);
    });
    // bụi mù quanh đám đánh nhau
    if (q?.phase === 'beat' && k > 0 && q.t < MOB.last && (this.dustT -= k) <= 0) { this.dustT = 5; const a = Math.random() * 6.3; this.sprite(false, q.ax + Math.sin(a) * 0.55, 0.12, q.az + Math.cos(a) * 0.55, 0.5, 0.7, 0xd9b78e, Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.35); }
  }
  private auras = [new Aura(), new Aura()]; private calm = [new Aura(GOLD), new Aura(GOLD)];
  private dustT = 0;

  /** nét mặt và bàn tay của hai người lúc đang khóa nhau */
  private agony(sim: Sim) {
    const S = THREE.MathUtils.smoothstep;
    sim.f.forEach((f, i) => {
      const r = this.rigs[i], o = sim.f[1 - i], doing = f.state === 'throwing', a = doing ? f : o, v = doing ? o : f, t = a.t;
      const tied = a.state === 'throwing' && (v.state === 'thrown' || v.state === 'down');
      if (tied && a.move === 'rnc') {
        if (doing) { r.feel(t > RNC.wrap && t < RNC.release ? 'strain' : 'calm', 0.3 * S(t, RNC.first, RNC.last) * (1 - S(t, RNC.release, RNC.total))); r.clasp(t > RNC.turn && t < RNC.release + 5, t > RNC.turn && t < RNC.release + 5); }
        else { r.feel(t < RNC.turn ? 'calm' : t < RNC.first ? 'strain' : t < RNC.last ? 'choke' : 'out', S(t, RNC.wrap, RNC.tap) * (1 - 0.75 * S(t, RNC.last, RNC.release + 20))); r.clasp(t > RNC.turn && t < RNC.last + 30, t > RNC.turn && t < RNC.last + 30); }
      } else if (tied && a.move === 'gnp') {
        r.feel(t < POUND.slam ? 'calm' : doing ? (t < POUND.release ? 'strain' : 'calm') : v.hp <= 0 ? 'out' : t < POUND.last ? 'strain' : 'choke', 0); r.clasp(false, false);
      } else if (f.state === 'attack' && f.move === 'hulk') {
        r.feel(f.t > HULK.flex - 4 ? 'strain' : 'calm', 0.25 * S(f.t, HULK.flex, HULK.flex + 12)); r.clasp(false, false);
      } else if (tied && a.move === 'hulk') {
        r.feel(doing ? 'strain' : t < 12 ? 'strain' : 'choke', doing ? 0.2 : 0.8 * S(t, 12, HULK.wind)); r.clasp(false, doing && t < HULK.toss);
      } else if (f.state === 'throwing' && f.move === 'hulk' && f.bash) {
        r.feel('strain', 0.2); r.clasp(f.t > HULK.grab && f.t < HULK.set, f.t > HULK.grab && f.t < HULK.set);
      } else if (tied && a.move === 'cable') {
        r.feel(doing ? 'strain' : 'choke', 0); r.clasp(doing, doing);
      } else if (tied && a.move === 'baH') {
        r.feel(doing ? 'calm' : t < HOOK.kick ? 'strain' : 'choke', 0); r.clasp(false, false);
      } else if (tied && a.move === 'legbar') {
        r.feel(t < LEGBAR.slam ? 'calm' : doing ? (t < LEGBAR.release ? 'strain' : 'calm') : t < LEGBAR.snap ? 'strain' : 'choke', doing ? 0 : 0.35 * S(t, LEGBAR.lock, LEGBAR.snap));
        r.clasp(doing && t > 3 && t < LEGBAR.release, doing && t > 3 && t < LEGBAR.release);
      } else if (tied && a.move === 'armbar') {
        r.feel(t < ARMBAR.slam ? 'calm' : doing ? (t < ARMBAR.release ? 'strain' : 'calm') : t < ARMBAR.snap ? 'strain' : 'choke', doing ? 0 : 0.35 * S(t, ARMBAR.lock, ARMBAR.snap));
        r.clasp(doing && t > 3 && t < ARMBAR.release, doing && t > 3 && t < ARMBAR.release);
      } else { r.feel(f.state === 'down' && f.hp <= 0 ? 'out' : 'calm', 0); r.clasp(false, false); }
    });
  }

  /** bàn tay xòe của Khá Bảnh lúc múa, đệ của anh và cái chai */
  private gang(sim: Sim, k: number) {
    sim.f.forEach((f, i) => {
      const on = f.state === 'call' || f.state === 'cast' || (f.state === 'win' && f.t > 8) || (f.state === 'attack' && f.move === 'fanSlap');
      if (!CHARS[f.char].dance) return;
      const feeding = f.state === 'throwing' && f.move === 'garlic', o = sim.f[1 - i], foe = this.rigs[1 - i], stuck = this.stuck[i];
      this.rigs[i].openHands(on || (feeding && f.t > GARLIC.release + 6));
      this.rigs[i].holdGarlic((f.state === 'attack' && f.move === 'garlic' && f.t > 5) || (feeding && f.t < GARLIC.release));
      // buông tay ra thì củ tỏi nằm lại trong miệng đối thủ cho tới lúc phun ra
      stuck.visible = feeding && f.t >= GARLIC.release && o.state === 'thrown';
      if (stuck.visible) { foe.mouth(stuck.position, 0.092); foe.turn(stuck.quaternion).multiply(LAY); }
    });
    if (!this.crew) return;
    const { rig, whole, broken, fly, mark } = this.crew, q = sim.crew;
    rig.root.visible = !!q; fly.visible = !!q?.bottle; mark.visible = q?.phase === 'aim' || q?.phase === 'fly';
    if (!q) return;
    const m = q.man, moving = q.phase === 'enter' ? q.t > CREW.come && q.t < CREW.stand : q.phase === 'leave' && q.t > 26, cracked = q.phase === 'smash' && q.t >= CREW.crack;
    whole.visible = q.phase === 'enter' || (q.phase === 'smash' && !cracked); broken.visible = cracked || q.phase === 'aim';
    rig.sit(m.x, m.y, m.z, m.face, 0, 0, henchman(q.phase, q.t, moving, m.run), k, 0.55);
    if (q.bottle) { const b = q.bottle; fly.position.set(b.x, b.y, b.z); fly.rotation.set(b.s * 7, b.h, 0, 'YXZ'); }
    if (mark.visible) { mark.position.set(q.ax, 0.03, q.az); const lock = q.phase === 'fly' || q.t >= CREW.lock; (mark.material as THREE.MeshBasicMaterial).opacity = lock ? 0.95 : 0.4; mark.scale.setScalar(lock ? 1 : 1.35 - 0.3 * (q.t / CREW.lock)); }
  }

  private diving(sim: Sim) {
    const q = sim.swoop, on = q?.phase === 'aim' || q?.phase === 'fly';
    this.dive.visible = on; if (!q || !on) return;
    const s = Math.sin(q.h), c = Math.cos(q.h), edge = 5.1, len = Math.min(...([[q.ox, s], [q.oz, c]] as const).map(([p, d]) => (Math.abs(d) < 1e-4 ? 99 : ((d > 0 ? edge : -edge) - p) / d)));
    const lock = q.phase === 'fly' || q.t >= SWOOP.lock;
    this.dive.position.set(q.ox, 0.021, q.oz); this.dive.rotation.y = q.h; this.dive.scale.set(1, 1, Math.max(0.3, len)); this.dive.material.opacity = lock ? 0.5 + 0.14 * Math.sin(sim.frame * 0.8) : 0.2;
  }
  private tracer(sim: Sim, d: number) {
    const b = this.bot, q = sim.bot; if (!b || !q) return;
    b.robot.update(q, sim.frame, 0); const from = b.robot.muzzle(this.v1), t = b.tracers.reduce((a, c) => (c.life < a.life ? c : a));
    t.life = 0.07; t.mesh.position.copy(from); this.v2.set(q.x + Math.sin(q.face) * d, d < 11 ? 1.2 : 1, q.z + Math.cos(q.face) * d);
    t.mesh.lookAt(this.v2); t.mesh.scale.set(1, 1, Math.max(0.2, from.distanceTo(this.v2) - 0.1));
    this.shake = Math.max(this.shake, 0.03); this.sprite(true, from.x, from.y, from.z, 0.5, 0.07, 0xffd080);
    this.burst(1, q.x, 1.25, q.z, 0xf0b840, 1.6, 0.03, 9, 2.4); // vỏ đạn
  }
  /** robot của Anh IT, màn hình gõ mật mã và làn đạn */
  private army(sim: Sim, k: number, dt: number) {
    const b = this.bot; if (!b) return;
    const q = sim.bot, S = THREE.MathUtils.smoothstep;
    for (const t of b.tracers) { t.life -= dt; t.mesh.visible = t.life > 0; }
    const f = q ? sim.f[q.owner] : null, coding = q?.phase === 'code' || (q?.phase === 'drop' && q.t < 10);
    b.robot.root.visible = !!q && q.phase !== 'code'; b.term.mesh.visible = !!coding;
    b.lane.visible = b.laser.visible = q?.phase === 'aim' || (q?.phase === 'fire' && q.t <= BOT.beat * BOT.shots);
    if (!q || !f) return;
    if (coding) {
      const t = q.phase === 'code' ? q.t : BOT.code, u = S(t, 0, 14) * (q.phase === 'code' ? 1 : 1 - q.t / 10), fx = Math.sin(f.face), fz = Math.cos(f.face);
      // màn hình nổi trước mặt, hơi chếch, chữ quay về phía người gõ
      b.term.draw(Math.min(1, t / (BOT.granted - 8)), t >= BOT.granted);
      b.term.mesh.position.set(f.x + fx * 1.05, 1.02, f.z + fz * 1.05); b.term.mesh.rotation.set(-0.12, f.face + Math.PI, 0, 'YXZ'); b.term.mesh.scale.set(u, Math.max(0.02, u * u), 1); b.term.mesh.material.opacity = 0.95;
      return;
    }
    b.robot.update(q, sim.frame, k);
    if (b.lane.visible) {
      const lock = q.phase === 'fire' || q.t >= BOT.lock, from = b.robot.muzzle(this.v1);
      // làn đạn trên sàn: mờ khi còn bám theo, rực lên khi đã chốt
      const s = Math.sin(q.face), c = Math.cos(q.face), edge = 5.1, len = Math.max(0.5, Math.min(...([[q.x, s], [q.z, c]] as const).map(([p, d]) => (Math.abs(d) < 1e-4 ? 99 : ((d > 0 ? edge : -edge) - p) / d))));
      b.lane.position.set(q.x, 0.022, q.z); b.lane.rotation.y = q.face; b.lane.scale.set(1, 1, len); b.lane.material.opacity = lock ? 0.42 + 0.14 * Math.sin(sim.frame * 0.8) : 0.16;
      b.laser.position.copy(from); b.laser.lookAt(this.v2.set(from.x + s, from.y - (q.phase === 'aim' ? 0.01 : 0), from.z + c)); b.laser.scale.set(1, 1, q.phase === 'fire' || q.t > 16 ? 9 : 0.01);
    }
  }

  /** cây dao đã phóng đi: bay, chúi xuống cắm sàn, hoặc văng ra nằm lăn lóc */
  private spears(sim: Sim, time: number) {
    for (const r of this.made.values()) if (r.loose) r.loose.visible = false;
    sim.f.forEach((f, i) => {
      const q = sim.spears[i], o = this.rigs[i].loose, halo = this.halos[i];
      halo.visible = q?.phase === 'rest' && sim.phase === 'fight';
      const c = sim.carts[i];
      if (c?.phase === 'rest' && sim.phase === 'fight' && f.state !== 'pickup') { halo.visible = true; halo.position.set(c.x, 0.025, c.z); halo.scale.setScalar(2.2 + Math.sin(time * 5) * 0.12); (halo.material as THREE.MeshBasicMaterial).opacity = sim.canPick(f) ? 0.95 : 0.45; }
      if (!q || !o) return;
      o.visible = true;
      const sx = Math.sin(q.h), sz = Math.cos(q.h), T = SPEAR.tip, tip = this.v1, dir = this.v2;
      const lay = (pitch: number, turn = 0) => dir.set(Math.sin(q.h + turn) * Math.cos(pitch), -Math.sin(pitch), Math.cos(q.h + turn) * Math.cos(pitch));
      if (q.phase === 'fly' || q.stuck) {
        const s = q.phase === 'fly' ? q.s : q.end, u = Math.max(0, Math.min(1, (s - q.end + SPEAR.dive) / SPEAR.dive)), ox = q.phase === 'fly' ? q.x : q.x - sx * q.end, oz = q.phase === 'fly' ? q.z : q.z - sz * q.end;
        const quiver = q.phase === 'rest' ? Math.sin(q.t * 1.5) * 0.05 * Math.max(0, 1 - q.t / 24) : 0;
        lay(u * 0.95 + quiver); tip.set(ox + sx * s, 1.45 - u * u * 1.5, oz + sz * s);
        o.position.copy(tip).addScaledVector(dir, -T);
      } else {
        const u = q.phase === 'fall' ? Math.min(1, q.t / SPEAR.fall) : 1;
        lay((1 - u) * 5, 1.1 * u); // văng lộn trên không rồi nằm bẹp
        o.position.set(q.x, 0.03 + (1 - u) * 1.2 + Math.sin(u * Math.PI) * 0.5, q.z).addScaledVector(dir, -0.42);
      }
      o.quaternion.setFromUnitVectors(UP, dir);
      if (halo.visible) { const near = sim.canPick(f); halo.position.set(q.x, 0.025, q.z); halo.scale.setScalar(1 + Math.sin(time * 5) * 0.08); (halo.material as THREE.MeshBasicMaterial).opacity = near ? 0.95 : 0.45; }
    });
  }

  /** dây đai rời khỏi hông khi Thầy Bảy dùng chiêu siết đai */
  /** dây quấn của Cô Mây và sao bay quanh đầu người chóng mặt */
  private lasso(sim: Sim, time: number) {
    const C = WHIRL, S = THREE.MathUtils.smoothstep, m = MOVES.whirl;
    sim.f.forEach((f, i) => {
      const d = this.dizzies[i]; if (!d.root.parent) this.scene.add(d.root); d.root.visible = f.state === 'hit' && f.dizzy > 0;
      if (d.root.visible) { this.rigs[i].neck(this.v1, 0.7); d.update(this.v1, time, Math.min(1, f.t / 6, (f.dizzy - f.t) / 8)); }
      const rig = this.rigs[i], foe = this.rigs[1 - i], on = !!rig.rope?.cut && rig.root.visible;
      if (on && !this.lassos[i]) { const n = this.lassos[i] = new Lasso(rig.rope!.mesh.material); this.scene.add(n.mesh); }
      const o = this.lassos[i]; if (!o) return; o.mesh.visible = on; if (!on) return; o.mesh.material = rig.rope!.mesh.material;
      const hit = f.state === 'throwing', r = this.v1; rig.tip('rh', r, this.v3);
      const sx = Math.sin(f.face), cz = Math.cos(f.face), far = hit ? 0 : S(f.t, m.startup * 0.6, m.startup) * (1 - S(f.t, m.startup + 2, m.startup + 10)), back = hit ? S(f.t, C.out, C.out + 12) : 1, u = hit ? S(f.t, C.wrap - 4, C.tight) * (1 - back) : 0;
      // chưa quấn (hoặc đã tuột ra) thì đuôi dây rủ dưới tay phải; quăng thì bung thành vòng về phía đối thủ
      const loose = (h: number, a: number, out: THREE.Vector3) => out.set(r.x + sx * (0.04 + far * 0.7) + Math.sin(a) * 0.12 * far * cz, r.y - 0.25 - (1 - h) * (1 - far) * 2.6 + far * 0.2 + Math.cos(a) * 0.06 * far, r.z + cz * (0.04 + far * 0.7) - Math.sin(a) * 0.12 * far * sx);
      const p = this.v2;
      o.draw(rig.grip, r, (h, a, out) => { loose(h, a, out); if (back >= 1) return out; p.copy(out); foe.coil(h, a, out); return out.lerp(p, back); }, Math.max(hit ? 0.12 : 0.25, u), hit ? (1 - S(f.t, C.tight - 4, C.tight)) + back * 0.5 : 0.4 * far, time);
    });
  }

  private belt(sim: Sim, time: number) {
    sim.f.forEach((f, i) => {
      const b = this.belts[i].mesh, rig = this.rigs[i], M = MOVES.choke, hit = f.state === 'throwing';
      const on = f.move === 'choke' && (hit || (f.state === 'attack' && f.t > 7 && f.t < M.startup + M.active + M.recovery - 5));
      rig.wearBelt(!on); b.visible = on;
      if (!on) return;
      b.material.color.set(rig.look.belt);
      rig.tip('lh', this.v1, this.v3); rig.tip('rh', this.v2, this.v3);
      if (hit && f.t < CHOKE.release + 3) { this.belts[i].loop(this.v1, this.v2, this.rigs[1 - i].neck(this.v3, 0.385), Math.min(1, Math.max(0, (f.t - 4) / 14))); return; }
      const out = hit ? 1 - (f.t - CHOKE.release) / 30 : f.t < M.startup + M.active ? (f.t - 15) / (M.startup - 15) : 1 - (f.t - M.startup - M.active) / 18;
      this.belts[i].fly(this.v1, this.v2, f.face, out, time);
    });
  }

  /** Anh IT bưng ly cà phê mời, rồi hất thẳng cà phê đi */
  private serve(sim: Sim, k: number) {
    sim.f.forEach((f, i) => {
      const on = f.move === 'coffee' && f.state === 'attack' && f.t > 7, o = sim.f[1 - i], c = this.cups[i];
      if (on) { this.rigs[i].tip('rh', this.v1, this.v3); this.v1.x += Math.sin(f.face) * 0.05; this.v1.z += Math.cos(f.face) * 0.05; }
      // cà phê dừng ở thân đối thủ nếu người đó đứng trong đường hắt
      const s = Math.sin(f.face), n = Math.cos(f.face), dx = o.x - (f.t < COFFEE.toss ? this.v1.x : c.from.x), dz = o.z - (f.t < COFFEE.toss ? this.v1.z : c.from.z), room = dx * s + dz * n;
      const inWay = Math.abs(dx * n - dz * s) < MOVES.coffee.width && room < 2.6 && o.y < 0.7 && !['down', 'getup'].includes(o.state);
      c.update(on ? f.t - COFFEE.toss : null, this.v1, f.face, inWay ? Math.max(0.3, room) : 9, k);
      if (on && k > 0 && f.t < COFFEE.toss && sim.frame % 4 === 0) this.sprite(false, c.rim.x, c.rim.y, c.rim.z, 0.13, 0.75, 0xffffff, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, 0.42);
    });
  }

  /** Thầy Bảy lật nắp hầm dưới sàn, lôi dây điện lên */
  private wire(sim: Sim, k: number) {
    sim.f.forEach((f, i) => {
      const w = this.wires[i], hit = f.state === 'throwing', on = f.move === 'cable' && (hit || f.state === 'attack'), S = THREE.MathUtils.smoothstep, end = hit ? CABLE.total : total(MOVES.cable), o = sim.f[1 - i];
      if (on && !hit && f.t <= CABLE.open) w.place(f.x, f.z, f.face);
      const out = on ? (hit ? 1 : S(f.t, CABLE.pull - 3, CABLE.pull + 7)) * (1 - S(f.t, end - 20, end - 8)) : 0;
      this.rigs[i].tip('rh', this.v1, this.v3); this.rigs[i].tip('lh', this.v2, this.v3);
      w.update(on && f.t >= CABLE.open - 3 + (hit ? -CABLE.open : 0) && f.t < end - 7, out, this.v1, this.v2, f.face, hit && o.state === 'thrown' ? this.v4.set(o.x - Math.sin(f.face) * 0.12, o.y + 1.16, o.z - Math.cos(f.face) * 0.12) : null, k);
    });
  }

  /** tia điện, ánh sáng xanh, trời tối lại, xương lóe lên và khói cháy sém */
  private electric(sim: Sim, dt: number, speed: number, calm: boolean) {
    let dark = 0, light = 0;
    const redraw = speed > 0 && (this.boltT += dt) > 0.035;
    if (redraw) { this.boltT = 0; this.bolts.clear(); }
    const eye = this.cam.position, R = (r: number) => (Math.random() - 0.5) * 2 * r, L = this.v1, Q = this.v2, H = this.v3, K = this.v4;
    let lit = false;
    sim.f.forEach((f, i) => { // quả cầu điện: lớn dần giữa hai lòng bàn tay, rồi bay quanh người
      const q = sim.orbs[i], b = this.balls[i], m = MOVES.orb, forming = f.move === 'orb' && f.state === 'attack' && f.t < m.startup && f.t > 12;
      if (!q && !forming) { b.root.visible = false; return; }
      if (q) b.set(q.x, 1.15 + Math.sin(q.t * 0.07) * 0.14, q.z, Math.min(1, (ORB.life - q.t) / 30) * (1 - q.hits * 0.12), sim.frame);
      else { this.rigs[i].tip('lh', L, H); this.rigs[i].tip('rh', Q, H); H.addVectors(L, Q).multiplyScalar(0.5); b.set(H.x + Math.sin(f.face) * 0.06, H.y, H.z + Math.cos(f.face) * 0.06, 0.15 + 0.85 * Math.min(1, (f.t - 12) / (m.startup - 14)), sim.frame); }
      lit = true; light = Math.max(light, 1.6); this.glow.position.copy(b.root.position); if (!redraw) return;
      const p = b.root.position, r = b.size;
      for (let k = 0; k < 6; k++) { const a = Math.random() * 6.3, y = R(1), c = Math.sqrt(1 - y * y); H.set(p.x + Math.cos(a) * c * r, p.y + y * r, p.z + Math.sin(a) * c * r); K.set(p.x + R(r * 1.7), p.y + R(r * 1.7), p.z + R(r * 1.7)); this.bolts.add(H, K, eye, 0.005, 0.05, 1.8); }
      if (forming) for (const h of [L, Q]) this.bolts.add(h, p, eye, 0.006, 0.05, 1.8);
      else if (Math.random() < 0.3) this.bolts.add(p, K.set(p.x + R(0.3), 0.02, p.z + R(0.3)), eye, 0.005, 0.1, 1.2);
    });
    sim.f.forEach((f, i) => {
      const rig = this.rigs[i], o = sim.f[1 - i], other = this.rigs[1 - i];
      const wired = f.move === 'cable' && f.state === 'throwing' && o.state === 'thrown', live = f.move === 'cable' && f.state === 'attack' && f.t > CABLE.pull + 2 && f.t < total(MOVES.cable) - 16;
      const hold = wired || f.state === 'throwing' && f.move === 'zap' && o.state === 'thrown', sq = sim.squad?.owner === i ? sim.squad : null, charge = sq?.phase === 'charge', m = f.state === 'attack' ? MOVES[f.move!] : null;
      if (hold) dark = wired ? 0.32 : 0.5; else if (charge) dark = Math.max(dark, 0.5 * Math.min(1, sq!.t / 24));
      // xương lóe chậm (khoảng 3 lần mỗi giây) để không gây chói mắt
      const jolt = o.state === 'hit' && o.jolt > 0 && o.t < Math.min(24, o.stun - 4);
      other.shock((hold && f.t % 20 < 10) || (jolt && o.t < 9), this.soot[1 - i], o.state === 'lag');
      const palm = f.char === 'bay' && ((calm && f.state === 'idle') || f.state === 'win'), push = !!m && (f.move === 'qi' || f.move === 'twinPalm') && f.t >= m.startup - 2 && f.t < m.startup + m.active + 5;
      if (!hold && !charge && !palm && !push && !jolt && !live) return;
      if (wired || live) { L.copy(this.wires[i].tip); Q.copy(L); } else if (jolt && sim.last?.move === 'orb') { const n = Math.hypot(o.x - f.x, o.z - f.z) || 1; L.set(o.x - (o.x - f.x) / n * 0.25, 1.15, o.z - (o.z - f.z) / n * 0.25); Q.copy(L); } else { rig.tip('lh', L, H); rig.tip('rh', Q, H); } H.addVectors(L, Q).multiplyScalar(0.5);
      if (hold) { light = wired ? 6 : 9; this.glow.position.set((H.x + o.x) / 2, 1.5, (H.z + o.z) / 2); } else if (charge) { light = Math.max(light, 5 * Math.min(1, sq!.t / 24)); this.glow.position.copy(H); } else if (push || jolt || live) { light = Math.max(light, live ? 2 : 3); this.glow.position.copy(H); }
      lit = true;
      if (!redraw) return;
      const s = Math.sin(f.face), c = Math.cos(f.face);
      if ((hold || charge) && sq && this.pupils) for (const p of this.pupils) {
        p.tip('lh', H, K); this.v5.copy(H); p.tip('rh', H, K); this.v6.copy(H);
        this.bolts.add(this.v5, this.v6, eye, 0.007, 0.07, 1.4);
        if (hold) for (const h of [this.v5, this.v6]) for (let k = 0; k < 2; k++) this.bolts.add(h, K.set(o.x + R(0.16), o.y + 1.15 + R(0.45), o.z + R(0.16)), eye, k ? 0.007 : 0.012, 0.17, k ? 1.1 : 2.2);
        else this.bolts.add(this.v5, this.v6, eye, 0.005, 0.12, 1);
      }
      H.addVectors(L, Q).multiplyScalar(0.5);
      if (hold) {
        for (const h of [L, Q]) for (let k = 0; k < 3; k++) this.bolts.add(h, K.set(o.x + R(0.16), o.y + 1.2 + R(0.4), o.z + R(0.16)), eye, k ? 0.007 : 0.013, 0.17, k ? 1.1 : 2.4);
        for (let k = 0; k < 8; k++) { const a = Math.random() * 6.3, y = o.y + 0.2 + Math.random() * 1.4; H.set(o.x + Math.cos(a) * 0.24, y, o.z + Math.sin(a) * 0.24); K.set(o.x + Math.cos(a + 1.6) * 0.3, y + R(0.45), o.z + Math.sin(a + 1.6) * 0.3); this.bolts.add(H, K, eye, 0.006, 0.08, 1.3); }
        for (let k = 0; k < 2; k++) this.bolts.add(H.set(o.x + R(0.1), o.y + 0.1, o.z + R(0.1)), K.set(o.x + R(0.8), 0.02, o.z + R(0.8)), eye, 0.006, 0.08, 1.2);
      } else if (charge) {
        const u = Math.min(1, sq!.t / 24);
        for (let k = 0; k < 2 + u * 5; k++) this.bolts.add(L, Q, eye, 0.006 + u * 0.006, 0.05 + u * 0.1, 1 + u * 0.6);
        for (let k = 0; k < u * 4; k++) this.bolts.add(H, K.set(f.x + R(0.7), 0.02, f.z + R(0.7)), eye, 0.006, 0.12, 2);
        // vòng điện trên sàn: mờ khi còn bám theo, rực lên khi đã chốt
        const locked = sq!.t >= SQUAD.lock, r = MOVES.zap.width;
        for (let k = 0; k < 14; k++) {
          const a0 = (k / 14) * 6.2832, a1 = ((k + 1) / 14) * 6.2832;
          this.bolts.add(H.set(sq!.ax + Math.cos(a0) * r, 0.04, sq!.az + Math.sin(a0) * r), K.set(sq!.ax + Math.cos(a1) * r, 0.04, sq!.az + Math.sin(a1) * r), eye, locked ? 0.018 : 0.008, 0.035, locked ? 2.4 : 1.1);
        }
      } else if (push) {
        const reach = m!.reach * 0.75;
        for (const h of [L, Q]) this.bolts.add(h, K.set(f.x + s * reach + R(0.12), 1.2 + R(0.15), f.z + c * reach + R(0.12)), eye, 0.007, 0.09, 2.2);
      } else if (jolt) {
        for (const h of [L, Q]) this.bolts.add(h, K.set(o.x + R(0.14), o.y + 1.2 + R(0.3), o.z + R(0.14)), eye, 0.007, 0.1, 1.4);
        for (let k = 0; k < 4; k++) { const a = Math.random() * 6.3, y = o.y + 0.4 + Math.random() * 1.1; H.set(o.x + Math.cos(a) * 0.24, y, o.z + Math.sin(a) * 0.24); K.set(o.x + Math.cos(a + 1.4) * 0.28, y + R(0.35), o.z + Math.sin(a + 1.4) * 0.28); this.bolts.add(H, K, eye, 0.005, 0.07, 1.2); }
      } else if (live) for (let k = 0; k < 4; k++) this.bolts.add(L, K.set(L.x + R(0.2), L.y + R(0.2), L.z + R(0.2)), eye, 0.005, 0.05, 2);
      else if (palm) for (let k = 0; k < 2; k++) this.bolts.add(L, Q, eye, 0.005, 0.05, 1.8);
    });
    if (redraw || !lit) { if (!lit) this.bolts.clear(); this.bolts.done(); }
    const k = 1 - Math.exp(-dt * 8);
    this.dark += (dark - this.dark) * k; this.glow.intensity += (light - this.glow.intensity) * Math.min(1, k * 2);
    this.renderer.toneMappingExposure = 1.22 * (1 - this.dark);
    // khói bốc lên từ người vừa bị giật
    sim.f.forEach((f, i) => {
      if (!this.soot[i] || speed <= 0 || f.state === 'thrown') return;
      this.soot[i] = Math.max(0, this.soot[i] - dt * 0.3);
      if (this.soot[i] > 0.25 && Math.random() < dt * 11) this.sprite(false, f.x + R(0.35), f.y + 0.35 + Math.random() * 0.3, f.z + R(0.35), 0.45, 1.1, 0x4a4644, 0, 0, 0.7);
    });
  }

  /** góc máy riêng cho từng chặng của tuyệt chiêu gọi xe; null là trở về máy quay thường */
  private film(sim: Sim): { name: string; eye: THREE.Vector3; at: THREE.Vector3; tight: number } | null {
    const b = sim.bike, q = sim.squad;
    if (q?.phase === 'enter') {
      const wideQ = Math.max(1, 1.4 / this.cam.aspect), W = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
      // chạy theo sau một đồ đệ từ khán đài lên đài, rồi lùi ra nhìn cả ba thầy trò
      const near = q.men[0].tx * sim.view.x + q.men[0].tz * sim.view.z > q.men[1].tx * sim.view.x + q.men[1].tz * sim.view.z ? 0 : 1, m = q.men[near];
      const dx = m.tx - m.sx, dz = m.tz - m.sz, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
      if (q.t < 60) return { name: 'pupil', eye: W(m.x - ux * 2.9 * wideQ + uz * 0.9, Math.max(m.y, -0.7) + 1.95, m.z - uz * 2.9 * wideQ - ux * 0.9), at: W(m.x + ux * 1.6, Math.max(m.y, -0.6) + 1.05, m.z + uz * 1.6), tight: 14 };
      const vx = sim.view.x, vz = sim.view.z;
      return { name: 'trio', eye: W(q.ax + (vx * 5.6 + vz * 1.6) * wideQ, 2.5, q.az + (vz * 5.6 - vx * 1.6) * wideQ), at: W(q.ax, 0.85, q.az), tight: 9 };
    }
    const mb = sim.mob;
    if (mb?.phase === 'enter') { // chú tiểu ùa lên hai bên võng
      const wide = Math.max(1, 1.4 / this.cam.aspect), w = sim.f[mb.owner], vx = sim.view.x, vz = sim.view.z, fx = Math.sin(w.face), fz = Math.cos(w.face);
      return { name: 'mob', eye: new THREE.Vector3(w.x + (fx * 1.7 + vx * 3.9) * wide, 1.8, w.z + (fz * 1.7 + vz * 3.9) * wide), at: new THREE.Vector3(w.x - fx * 0.1, 0.85, w.z - fz * 0.1), tight: 9 };
    }
    const ct = sim.court;
    if (ct && (ct.phase === 'enter' || ct.phase === 'trial' && ct.t < COURT.back - 6 || ct.phase === 'beat' && ct.t < COURT.last + 26)) {
      const wide = Math.max(1, 1.4 / this.cam.aspect), W = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), k = sim.f[ct.owner], o = sim.f[1 - ct.owner], j = ct.judge, seat = this.seat(), mx = (k.x + o.x) / 2, front = Math.min(k.z, o.z), gap = Math.abs(k.x - o.x);
      if (ct.phase === 'beat') { const s = k.x > o.x ? -1 : 1; return { name: 'flog', eye: W(o.x + s * 1.5 * wide, 2.25, o.z + 4.3 * wide), at: W(o.x - s * 0.2, 0.8, o.z - 0.3), tight: 9 }; }
      // chủ tọa ra công đường, nhìn hai người đứng chịu xử, rồi cận cảnh ném thẻ lệnh
      const lord = seat ? { name: 'lord' + ct.phase, eye: W(1.1, seat.y + 0.15, seat.z + 4.6 * wide), at: W(0, seat.y - 0.15, seat.z), tight: 9 } : null;
      if (ct.phase === 'enter' && ct.t < 50) return lord ?? { name: 'judge', eye: W(j.tx + 1.5 * wide, 1.5, j.tz + 3.4 * wide), at: W(j.x, Math.max(j.y, -0.8) + 1.1, j.z), tight: 9 };
      if (ct.phase === 'trial' && ct.t > COURT.toss - 30 && ct.t < COURT.toss + 10) return lord ?? { name: 'verdict', eye: W(j.x + 0.9 * wide, 1.45, j.z + 2.5 * wide), at: W(j.x, 1.3, j.z), tight: 9 };
      const d = Math.max(3.6, gap * 0.95 + 2.6) * wide;
      return { name: ct.phase === 'trial' && ct.t > COURT.toss ? 'guilty' : 'dock', eye: W(mx + 0.9, 1.95, front - d), at: W(mx, 0.95, front), tight: 9 };
    }
    const g = sim.crew;
    if (g?.phase === 'enter' || g?.phase === 'smash') {
      const wide = Math.max(1, 1.4 / this.cam.aspect), W = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), k = sim.f[g.owner], m = g.man, vx = sim.view.x, vz = sim.view.z;
      const fx = Math.sin(k.face), fz = Math.cos(k.face), ux = Math.sin(m.face), uz = Math.cos(m.face);
      // Khá múa, đệ chạy từ khán đài lên, rồi cận cảnh đập chai
      if (g.phase === 'enter' && g.t < CREW.come + 8) return { name: 'dance', eye: W(k.x + (vx * 2.3 + fx * 2.6) * wide, 1.3, k.z + (vz * 2.3 + fz * 2.6) * wide), at: W(k.x, 1.02, k.z), tight: 9 };
      if (g.phase === 'enter' && g.t < CREW.stand - 8) return { name: 'henchman', eye: W(m.x - ux * 2.9 * wide + uz * 0.9, Math.max(m.y, -0.7) + 1.95, m.z - uz * 2.9 * wide - ux * 0.9), at: W(m.x + ux * 1.6, Math.max(m.y, -0.6) + 1.05, m.z + uz * 1.6), tight: 14 };
      return { name: 'smash', eye: W(m.tx + (vx * 2.9 + fx * 2.5) * wide, 1.35, m.tz + (vz * 2.9 + fz * 2.5) * wide), at: W((m.tx * 2 + k.x) / 3, 1.08, (m.tz * 2 + k.z) / 3), tight: 9 };
    }
    const r = sim.bot;
    if (r?.phase === 'code' || r?.phase === 'drop') {
      const wide = Math.max(1, 1.4 / this.cam.aspect), W = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), k = sim.f[r.owner], fx = Math.sin(k.face), fz = Math.cos(k.face), vx = sim.view.x, vz = sim.view.z;
      // ngồi gõ nhìn từ trước mặt, nhìn qua vai vào màn hình, rồi ngước lên xem robot rơi xuống
      if (r.phase === 'code' && r.t < 54) return { name: 'type', eye: W(k.x + fx * 1.15 * wide + vx * 1.75 * wide, 1.0, k.z + fz * 1.15 * wide + vz * 1.75 * wide), at: W(k.x + fx * 0.25, 0.58, k.z + fz * 0.25), tight: 9 };
      if (r.phase === 'code' && r.t < BOT.granted + 16) return { name: 'screen', eye: W(k.x - fx * 1.25 * wide + vx * 0.62, 1.3, k.z - fz * 1.25 * wide + vz * 0.62), at: W(k.x + fx * 0.9, 0.86, k.z + fz * 0.9), tight: 9 };
      const ux = Math.sin(r.face), uz = Math.cos(r.face), mx = (r.x * 2 + k.x) / 3, mz = (r.z * 2 + k.z) / 3, h = r.phase === 'drop' ? Math.min(r.y, 2.8) : 2.8;
      return { name: 'drop', eye: W(mx + (ux * 3 + vx * 2.6) * wide, 0.75, mz + (uz * 3 + vz * 2.6) * wide), at: W(mx, 1.02 + h * 0.5, mz), tight: 9 };
    }
    if (!b) return null;
    const f = sim.f[b.owner], o = sim.f[1 - b.owner], V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const sx = Math.sin(b.h), sz = Math.cos(b.h), wide = Math.max(1, 1.4 / this.cam.aspect);
    // điểm lệch theo hướng xe: tới trước, sang trái, lên cao
    const by = (fwd: number, left: number, up: number) => V(b.x + (sx * fwd + sz * left) * wide, b.y + up, b.z + (sz * fwd - sx * left) * wide);
    if (b.phase === 'arrive') return { name: 'arrive', eye: V(f.x + (f.x > 0 ? -1.7 : 1.7) * wide, 1.15, f.z - 2.7 * wide), at: V((f.x + b.x * 0.6) / 1.6, 0.95, (f.z + b.z * 0.6) / 1.6), tight: 9 };
    if (b.phase === 'mount') return { name: 'mount', eye: by(2.7 - b.t * 0.012, 1.9, 1.15), at: by(-0.15, 0, 0.98), tight: 9 };
    if (b.phase === 'lap') {
      const u = b.s / b.path.len;
      if (u < 0.17) return { name: 'out', eye: by(-3.9, 0.7, 1.75), at: by(1.2, 0, 1), tight: 1e9 };
      if (u < 0.46) return { name: 'front', eye: by(3.5, 0.75, 0.85), at: by(0, -0.35, 1.05), tight: 1e9 };
      if (u < 0.74) return { name: 'side', eye: by(2.5, -2.05, 1.15), at: by(-0.15, 0.25, 1.05), tight: 1e9 };
      return { name: 'chase', eye: by(-3.8, 0.9, 2.05), at: by(2, -0.6, 1), tight: 1e9 };
    }
    if (b.phase === 'horn' && b.t < 26) return { name: 'horn', eye: by(2.9, 0.8, 0.75), at: by(0, 0, 1.05), tight: 9 };
    // nhìn qua vai người đang bị nhắm tới để còn kịp né
    if (!b.hit && b.s < b.target) return { name: 'dodge', eye: V(o.x + sx * 2.9 * wide + sz * 1.15, 1.75, o.z + sz * 2.9 * wide - sx * 1.15), at: V(o.x - sx * 3, 0.95, o.z - sz * 3), tight: 5 };
    return null;
  }
  private scenes = '';
  private eye = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private puffT = 0;
  private camH = 1.35;
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private v3 = new THREE.Vector3();
  private v4 = new THREE.Vector3();
  private v5 = new THREE.Vector3();
  private v6 = new THREE.Vector3();
}
