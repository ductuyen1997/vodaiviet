/** Khung chung của mọi sân đấu (trời, đèn, sàn đài, khán giả) và sân đầu tiên: "Sân đình". */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RING } from '../sim/sim';
import { join, link, loft, place, smooth } from './shapes';
import * as tx from './textures';

export const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
const SUN = new THREE.Vector3(-0.55, 0.3, -0.78).normalize();
export const GROUND = -1.05;

const SKY = `varying vec3 p; uniform float time; uniform float clouds; uniform float disc; uniform float cover; uniform vec3 low; uniform vec3 mid; uniform vec3 high; uniform vec3 zenith; uniform vec3 glow; uniform vec3 shade; uniform vec3 bright;
float h(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 v){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(v); v=v*2.03+vec2(17.,9.); a*=.5; } return s; }
void main(){ vec3 d=normalize(p); float y=d.y, s=max(0.,dot(d,vec3(${SUN.toArray().map(v => v.toFixed(4)).join(',')})));
  vec3 c=mix(low,mid,smoothstep(-.02,.13,y)); c=mix(c,high,smoothstep(.09,.5,y)); c=mix(c,zenith,smoothstep(.45,1.,y));
  c+=glow*(pow(s,7.)*.2+pow(s,60.)*.3)+vec3(1.,.85,.6)*smoothstep(.9992,.9996,s)*3.*disc;
  if(clouds>0.&&y>.015){ vec2 q=d.xz/(y+.12)*1.3+time*.006; float f=fbm(q), k=smoothstep(cover,cover+.28,f)*smoothstep(.015,.16,y);
    float lit=smoothstep(0.,.25,f-fbm(q+vec2(.12,.16))+.1); c=mix(c,mix(shade,bright,lit)+glow*.5*pow(s,6.),k*.85); }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** mái bốn phía, bốn góc hất cong lên, có toạ độ để lợp ngói */
export function roof(w: number, d: number, h: number, mat: THREE.Material) {
  const N = 28, R = 10, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const side = (ax: number, az: number, bx: number, bz: number, rx0: number, rx1: number) => {
    const base = pos.length / 3, len = Math.hypot(bx - ax, bz - az);
    for (let r = 0; r <= R; r++) for (let i = 0; i <= N; i++) {
      const u = i / N, k = r / R, corner = Math.pow(Math.abs(u * 2 - 1), 5), out = 1 + corner * 0.07 * (1 - k);
      const ex = ax + (bx - ax) * u, ez = az + (bz - az) * u, tx = rx0 + (rx1 - rx0) * u;
      pos.push(ex * out * (1 - k) + tx * k, h * Math.pow(k, 1.4) + corner * 0.9 * Math.pow(1 - k, 2), ez * out * (1 - k));
      uv.push((u * len) / 2.4, (k * Math.hypot(d / 2, h)) / 2.4);
    }
    for (let r = 0; r < R; r++) for (let i = 0; i < N; i++) { const a = base + r * (N + 1) + i; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  };
  const W = w / 2, Z = d / 2, Q = w * 0.32;
  side(-W, Z, W, Z, -Q, Q); side(W, -Z, -W, -Z, Q, -Q); side(W, Z, W, -Z, Q, Q); side(-W, -Z, -W, Z, -Q, -Q);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true;
  return m;
}

interface Person { x: number; y: number; z: number; rot: number; s: number; seed: number; row: number }
type RGB = [number, number, number];
/** bầu trời, đèn và chất liệu đài của một sân */
export interface Mood {
  sky: { low: RGB; mid: RGB; high: RGB; zenith: RGB; glow: RGB; shade: RGB; bright: RGB; clouds: number; cover: number; disc: number };
  below: number; fog: [number, number, number]; env: number;
  hemi: [number, number, number]; sun: [number, number]; rim: [number, number];
  floor: () => { color: HTMLCanvasElement; height: HTMLCanvasElement }; gloss: number; edge: string; base: string;
}

/** các phần của một người đứng xem, tay chắp trước ngực */
export const SHIRT = () => join([loft(smooth([[0.72, 0.18, 0.13], [0.9, 0.17, 0.12], [1.12, 0.185, 0.12], [1.28, 0.2, 0.115], [1.37, 0.13, 0.085], [1.4, 0.05, 0.05]]), 14), ...[-1, 1].flatMap(s => [link([s * 0.185, 1.29, 0], [s * 0.24, 1.05, 0.06], 0.058), link([s * 0.24, 1.05, 0.06], [s * 0.07, 1.12, 0.25], 0.05)])]);
export const PANTS = () => join([-1, 1].map(s => loft([[0, 0.075, 0.1], [0.4, 0.07, 0.075], [0.78, 0.1, 0.11]], 10).translate(s * 0.09, 0, 0)));
export const FACE = () => join([loft(smooth([[1.36, 0.05, 0.05], [1.43, 0.045, 0.05], [1.47, 0.062, 0.075], [1.56, 0.082, 0.095], [1.64, 0.074, 0.088], [1.69, 0.02, 0.02]]), 14), place(new THREE.SphereGeometry(0.016, 6, 5), 0, 1.54, 0.1), ...[-1, 1].map(s => new THREE.SphereGeometry(0.042, 8, 6).translate(s * 0.035, 1.13, 0.28))]);
export const HAIR = () => join([loft(smooth([[1.5, 0.086, 0.06, 0, -0.045], [1.58, 0.092, 0.085, 0, -0.025], [1.66, 0.082, 0.092, 0, -0.008], [1.715, 0.02, 0.02, 0, -0.01]]), 14), ...[-1, 1].map(s => new THREE.SphereGeometry(0.009, 6, 5).translate(s * 0.03, 1.565, 0.092))]);

export abstract class Stage {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  protected dome: THREE.Mesh;
  private sky: THREE.ShaderMaterial;
  private envMap: THREE.Texture;
  protected flags: { mesh: THREE.Mesh; base: Float32Array; seed: number }[] = [];
  /** quần áo, tóc, mũ, giáo…: mỗi món một lưới dùng chung cho những người nào mang nó */
  private worn: { mesh: THREE.InstancedMesh; who: number[] }[] = [];
  protected people: Person[] = [];
  private lanterns: THREE.InstancedMesh | null = null;
  protected lanternAt: THREE.Vector3[] = [];
  private petals: THREE.InstancedMesh | null = null;
  private petalAt: { p: THREE.Vector3; seed: number }[] = [];
  /** cột, hàng rào…: đứng chắn giữa máy quay và võ đài thì ẩn đi */
  protected blockers: { o: THREE.Object3D; x: number; z: number; r: number }[] = [];
  protected moving: ((time: number) => void)[] = [];
  private excite = 0;

  constructor(renderer: THREE.WebGLRenderer, private mood: Mood) {
    const g = this.group, k = mood.sky, V = (c: RGB) => ({ value: new THREE.Vector3(...c) });
    this.sky = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { time: { value: 0 }, clouds: { value: k.clouds }, cover: { value: k.cover }, disc: { value: k.disc }, low: V(k.low), mid: V(k.mid), high: V(k.high), zenith: V(k.zenith), glow: V(k.glow), shade: V(k.shade), bright: V(k.bright) }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SKY });
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), this.sky); dome.frustumCulled = false;

    // ánh sáng phản chiếu lấy từ chính bầu trời này
    const env = new THREE.Scene(), below = new THREE.Mesh(new THREE.CircleGeometry(190, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: mood.below })); below.position.y = -4;
    env.add(dome, below);
    const pm = new THREE.PMREMGenerator(renderer);
    this.envMap = pm.fromScene(env, 0.02).texture; pm.dispose();
    g.add(dome);

    g.add(new THREE.HemisphereLight(...mood.hemi));
    const sun = this.sun = new THREE.DirectionalLight(...mood.sun); sun.position.set(-7, 11, 7); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -8.5, right: 8.5, top: 8.5, bottom: -8.5, near: 1, far: 34 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
    g.add(sun);
    const rim = new THREE.DirectionalLight(...mood.rim); rim.position.copy(SUN).multiplyScalar(20); g.add(rim);
    this.arena();
  }

  /** đưa sân này lên cảnh, thay cho sân cũ */
  enter(scene: THREE.Scene) {
    if (!this.group.parent) scene.add(this.group);
    this.group.visible = true;
    scene.fog = new THREE.Fog(...this.mood.fog); scene.environment = this.envMap; scene.environmentIntensity = this.mood.env;
  }
  leave() { this.group.visible = false; }

  setShadow(size: number) {
    this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
  }

  protected mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = this.group) {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  }

  private arena() {
    const f = this.mood.floor(), S = RING * 2 + 0.3;
    const top = this.mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx.tex(f.color), bumpMap: tx.tex(f.height, { data: true }), bumpScale: 5, roughness: this.mood.gloss }));
    top.castShadow = false;
    const edge = std({ map: tx.tex(tx.stone(this.mood.edge, 1), { repeat: [5, 1] }) }), base = std({ map: tx.tex(tx.stone(this.mood.base, 5), { repeat: [5, 0.5] }), roughness: 0.95 });
    this.mesh(new RoundedBoxGeometry(S + 0.12, 0.2, S + 0.12, 3, 0.05), edge, 0, -0.106, 0);
    this.mesh(new THREE.BoxGeometry(S - 0.05, 0.85, S - 0.05), base, 0, -0.62, 0);
    this.mesh(new RoundedBoxGeometry(S + 0.5, 0.2, S + 0.5, 3, 0.05), edge, 0, -0.98, 0);
    // bốn trụ đá góc đài
    const post = join([new RoundedBoxGeometry(0.34, 0.8, 0.34, 2, 0.04).translate(0, 0.1, 0), new RoundedBoxGeometry(0.44, 0.1, 0.44, 2, 0.03).translate(0, 0.54, 0), loft(smooth([[0.58, 0.1, 0.1], [0.64, 0.17, 0.17], [0.76, 0.18, 0.18], [0.88, 0.09, 0.09], [0.98, 0.01, 0.01]]), 14)]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) this.mesh(post, edge, x * (S / 2 + 0.36), -0.55, z * (S / 2 + 0.36));
  }

  /** treo đèn lồng ở mọi điểm lanternAt */
  protected hangLanterns() {
    const body = loft(smooth([[-0.03, 0.05, 0.05], [-0.06, 0.13, 0.13], [-0.2, 0.22, 0.22], [-0.34, 0.13, 0.13], [-0.37, 0.05, 0.05]]), 16);
    const glow = tx.tex(tx.paint(256, 64, c => { c.fillStyle = '#ff8a3a'; c.fillRect(0, 0, 256, 64); const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(90,0,0,.75)'); g.addColorStop(0.5, 'rgba(255,220,120,.5)'); g.addColorStop(1, 'rgba(90,0,0,.75)'); c.fillStyle = g; c.fillRect(0, 0, 256, 64); c.fillStyle = 'rgba(110,8,0,.7)'; for (let i = 0; i < 16; i++) c.fillRect(i * 16, 0, 3, 64); }));
    this.lanterns = new THREE.InstancedMesh(body, std({ color: 0xc8241a, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 1.15, roughness: 0.6 }), this.lanternAt.length);
    const fringe = new THREE.InstancedMesh(join([loft([[-0.35, 0.055, 0.055], [-0.39, 0.055, 0.055]], 10), loft([[-0.39, 0.02, 0.02], [-0.6, 0.032, 0.032]], 8), loft([[0, 0.05, 0.05], [-0.04, 0.055, 0.055]], 10)]), std({ color: 0xe8b440, roughness: 0.5 }), this.lanternAt.length);
    fringe.instanceMatrix = this.lanterns.instanceMatrix;
    this.lanterns.frustumCulled = fringe.frustumCulled = false; this.group.add(this.lanterns, fringe);
  }

  /** trống lớn đặt ở góc sau đài; s là bên nào */
  protected drum(s: number, color: string) {
    const red = std({ map: tx.tex(tx.wood(color), { repeat: [4, 1] }), roughness: 0.35 }), hide = std({ color: 0xe6d1a4, roughness: 0.75 }), gold = std({ color: 0xe0a83a, roughness: 0.3, metalness: 0.75 }), wood = std({ map: tx.tex(tx.wood('#5a2214')), roughness: 0.55 });
    {
      const d = new THREE.Group(); d.position.set(s * 7.6, 0.25, -7.2); d.rotation.y = -s * 0.6; this.group.add(d);
      const shell = loft(smooth([[-0.66, 0.78, 0.78], [-0.35, 0.93, 0.93], [0, 0.98, 0.98], [0.35, 0.93, 0.93], [0.66, 0.78, 0.78]]), 36).rotateX(Math.PI / 2);
      this.mesh(shell, red, 0, 0, 0, d); this.mesh(new THREE.CylinderGeometry(0.775, 0.775, 1.31, 36).rotateX(Math.PI / 2), hide, 0, 0, 0, d);
      const studs: THREE.BufferGeometry[] = [];
      for (const z of [-0.6, 0.6]) for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; studs.push(new THREE.SphereGeometry(0.026, 6, 5).translate(Math.cos(a) * 0.81, Math.sin(a) * 0.81, z)); }
      this.mesh(join(studs), gold, 0, 0, 0, d); this.mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 30), red, 0, 0, 0.66, d);
      this.mesh(join([place(new RoundedBoxGeometry(2, 0.16, 0.8, 2, 0.04), 0, -1.12, 0), ...[-0.86, 0.86].flatMap(x => [-0.3, 0.3].map(z => link([x, -1.1, z], [x * 0.9, -0.1, z], 0.075))), link([-0.86, -0.75, 0.3], [0.86, -0.75, 0.3], 0.05), link([-0.86, -0.75, -0.3], [0.86, -0.75, -0.3], 0.05)]), wood, 0, 0, 0, d);
    }
  }

  /** cánh hoa, tàn tro hay bụi vàng bay lất phất */
  protected drift(color: number, n: number, glow = 0) {
    const r = tx.rng(5), petal = new THREE.SphereGeometry(0.028, 6, 4).scale(1, 0.12, 0.7);
    this.petals = new THREE.InstancedMesh(petal, std({ color, emissive: glow, emissiveIntensity: 2.5, roughness: 0.6, side: THREE.DoubleSide }), n); this.petals.frustumCulled = false; this.group.add(this.petals);
    for (let i = 0; i < n; i++) this.petalAt.push({ p: new THREE.Vector3((r() - 0.5) * 18, r() * 6, (r() - 0.5) * 18), seed: r() * 100 });
  }

  /** ba vòng khán giả quanh đài; skip chừa thêm chỗ trống */
  protected seat(skip: (x: number, z: number) => boolean = () => false) {
    const r = tx.rng(77);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 60; i++) {
      const a = ((i + row * 0.5) / 60) * Math.PI * 2 + (r() - 0.5) * 0.05, R = 8.8 + row * 0.85 + r() * 0.3, x = Math.cos(a) * R, z = Math.sin(a) * R;
      if (z > 6.5 && Math.abs(x) < 2) continue; // chừa lối vào
      if (Math.abs(Math.abs(x) - 7.6) < 1.5 && Math.abs(z + 7.2) < 1.5) continue; // chừa chỗ đặt trống
      if (skip(x, z)) continue;
      this.people.push({ x, y: GROUND + row * 0.2, z, rot: Math.atan2(-x, -z) + (r() - 0.5) * 0.3, s: 0.9 + r() * 0.17, seed: r() * 10, row });
    }
  }
  /** cho những người trong who mặc món này, mỗi người một màu trong colors */
  protected wear(who: number[], geo: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters, colors: number[] = []) {
    const o = new THREE.InstancedMesh(geo, std(m), who.length), c = new THREE.Color(), r = tx.rng(who.length + colors.length * 7);
    if (colors.length) who.forEach((_, i) => o.setColorAt(i, c.setHex(colors[Math.floor(r() * colors.length)])));
    o.frustumCulled = false; o.receiveShadow = true; this.group.add(o); this.worn.push({ mesh: o, who });
  }
  protected all(f: (p: Person, i: number) => boolean = () => true) { return this.people.flatMap((p, i) => (f(p, i) ? [i] : [])); }
  /** dân thường: áo, quần, da, tóc, một phần ba đội nón lá */
  protected folk(who: number[], shirts: number[], pants: number[]) {
    this.wear(who, SHIRT(), { roughness: 0.9 }, shirts); this.wear(who, PANTS(), { roughness: 0.95 }, pants); this.heads(who);
    this.wear(who.filter((_, i) => i % 3 === 0), loft([[1.61, 0.27, 0.27], [1.615, 0.275, 0.275], [1.7, 0.15, 0.15], [1.8, 0.004, 0.004]], 24), { map: tx.tex(tx.paint(64, 128, c => { c.fillStyle = '#ead7a2'; c.fillRect(0, 0, 64, 128); c.fillStyle = 'rgba(120,80,30,.35)'; for (let i = 0; i < 128; i += 9) c.fillRect(0, i, 64, 2); })), side: THREE.DoubleSide, roughness: 0.75 });
  }
  protected heads(who: number[]) { this.wear(who, FACE(), { roughness: 0.6 }, [0xd09a70, 0xc08860, 0xdcae88, 0xb67a52]); this.wear(who, HAIR(), { roughness: 0.5 }, [0x1b1614, 0x241a15, 0x2e221b, 0x77706a]); }

  /** vùng đổ bóng đi theo điểm này (mặc định là giữa võ đài) */
  shadeAt(x: number, z: number) {
    this.sun.position.set(x - 7, 11, z + 7); this.sun.target.position.set(x, 0, z); this.sun.target.updateMatrixWorld();
  }

  cheer(v: number) { this.excite = Math.max(this.excite, v); }

  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private e = new THREE.Euler();
  update(time: number, dt: number, cam: THREE.Vector3) {
    this.sky.uniforms.time.value = time;
    this.excite = Math.max(0.06, this.excite - dt * 0.45);
    for (const f of this.flags) {
      const a = f.mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const x = f.base[i * 3], y = f.base[i * 3 + 1];
        a.setZ(i, (Math.sin(time * 4 - x * 3.2 + f.seed + y * 0.7) * 0.16 + Math.sin(time * 7.3 - x * 6 + y * 2) * 0.03) * x);
        a.setY(i, y - x * x * 0.06);
      }
      a.needsUpdate = true; f.mesh.geometry.computeVertexNormals();
    }
    // camera lùi vào giữa đám đông thì ẩn những người đứng chắn
    const inside = Math.hypot(cam.x, cam.z) > 7.6;
    const at = this.people.map(c => {
      const hide = inside && Math.hypot(c.x - cam.x, c.z - cam.z) < 3.4;
      const hop = Math.abs(Math.sin(time * (5 + (c.seed % 1) * 3) + c.seed)) * 0.3 * this.excite;
      this.q.setFromEuler(this.e.set(0.03 * Math.sin(time * 1.3 + c.seed * 3), c.rot + Math.sin(time * 0.7 + c.seed) * 0.1, 0.03 * Math.sin(time + c.seed)));
      return new THREE.Matrix4().compose(this.p.set(c.x, c.y + hop, c.z), this.q, this.s.setScalar(hide ? 0 : c.s));
    });
    for (const w of this.worn) { w.who.forEach((n, i) => w.mesh.setMatrixAt(i, at[n])); w.mesh.instanceMatrix.needsUpdate = true; }
    const far = cam.x * cam.x + cam.z * cam.z;
    for (const b of this.blockers) { const u = (b.x * cam.x + b.z * cam.z) / far; b.o.visible = !(u > 0 && Math.hypot(b.x - cam.x * Math.min(1, u), b.z - cam.z * Math.min(1, u)) < b.r); }
    for (const f of this.moving) f(time);
    if (this.lanterns) this.lanternAt.forEach((l, i) => { this.q.setFromEuler(this.e.set(Math.sin(time * 1.4 + i) * 0.1, i, Math.sin(time * 1.1 + i * 2) * 0.1)); this.lanterns!.setMatrixAt(i, this.m.compose(l, this.q, this.s.setScalar(1.15))); });
    if (this.lanterns) this.lanterns.instanceMatrix.needsUpdate = true;
    this.petalAt.forEach(({ p, seed }, i) => {
      p.x += (0.35 + Math.sin(time + seed) * 0.25) * dt; p.y -= (0.28 + (seed % 1) * 0.2) * dt; p.z += Math.cos(time * 0.8 + seed) * 0.25 * dt;
      if (p.y < 0.01) p.y = 6; if (p.x > 9) p.x = -9;
      this.q.setFromEuler(this.e.set(time * 1.5 + seed, time + seed, seed)); this.petals!.setMatrixAt(i, this.m.compose(p, this.q, this.s.setScalar(1)));
    });
    if (this.petals) this.petals.instanceMatrix.needsUpdate = true;
  }
}

/** "Sân đình": sàn gạch bát, đình mái cong, đèn lồng, cờ hội, cây, dân làng đứng xem */
export class Village extends Stage {
  constructor(renderer: THREE.WebGLRenderer) {
    super(renderer, {
      sky: { low: [0.98, 0.6, 0.32], mid: [0.95, 0.76, 0.56], high: [0.38, 0.6, 0.74], zenith: [0.15, 0.33, 0.55], glow: [1, 0.62, 0.28], shade: [0.62, 0.5, 0.52], bright: [1.12, 0.92, 0.74], clouds: 1, cover: 0.5, disc: 1 },
      below: 0x8a5a3a, fog: [0xe9b98a, 24, 95], env: 0.62, hemi: [0xbfd6ea, 0x9a6644, 0.85], sun: [0xffd3a0, 3.4], rim: [0xff9a54, 1.7], floor: tx.floor, gloss: 0.62, edge: '#d8c6a0', base: '#a2543a',
    });
    const soil = tx.tex(tx.earth(), { repeat: [26, 26] });
    this.mesh(new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2), std({ map: soil, bumpMap: soil, bumpScale: 1.5, roughness: 1 }), 0, GROUND, 0).castShadow = false;
    this.halls(); this.dressing(); this.nature(); this.seat();
    this.folk(this.all(), [0x5f7ba0, 0x9a4b3a, 0xe0d2ae, 0x55795a, 0x7f5d86, 0xc79443, 0x435468, 0xb2614e, 0xe8e2d4, 0x3f7c80], [0x2c2a2e, 0x3b3340, 0x4c3a2c, 0x23303c, 0x5e5142]);
  }

  private halls() {
    const t = tx.tiles(), tile = std({ map: tx.tex(t.color, { repeat: [1, 1] }), bumpMap: tx.tex(t.bump, { data: true, repeat: [1, 1] }), bumpScale: 6, roughness: 0.68, side: THREE.DoubleSide });
    const lacquer = std({ map: tx.tex(tx.wood('#8d2417')), roughness: 0.36 }), dark = std({ map: tx.tex(tx.wood('#4b1a10')), roughness: 0.6 });
    const gold = std({ color: 0xe0a83a, roughness: 0.32, metalness: 0.75 }), wall = std({ map: tx.tex(tx.stone('#e0cda4', 7), { repeat: [2, 1] }) }), stone = std({ map: tx.tex(tx.stone('#a89c88', 2), { repeat: [6, 1] }) });
    const door = tx.tex(tx.door()), doors = std({ map: door, emissiveMap: door, emissive: 0xffa040, emissiveIntensity: 0.32, roughness: 0.6 }), glaze = std({ color: 0x4d8a6a, roughness: 0.28, metalness: 0.1 }), clay = std({ color: 0xc7ad80 });

    const hall = (w: number, d: number, x: number, z: number, rot: number, ht: number) => {
      const h = new THREE.Group(); h.position.set(x, GROUND, z); h.rotation.y = rot; this.group.add(h);
      this.mesh(new RoundedBoxGeometry(w + 2.2, 0.25, d + 2.2, 2, 0.05), stone, 0, 0.12, 0, h); this.mesh(new RoundedBoxGeometry(w + 1.4, 0.25, d + 1.4, 2, 0.05), stone, 0, 0.36, 0, h);
      this.mesh(new THREE.BoxGeometry(w - 1, ht, d * 0.45), wall, 0, 0.5 + ht / 2, -d * 0.2, h);
      const col = join([loft([[0, 0.23, 0.23], [ht * 0.5, 0.235, 0.235], [ht, 0.19, 0.19]], 18)]), foot = loft([[0, 0.36, 0.36], [0.1, 0.38, 0.38], [0.22, 0.27, 0.27]], 18), ring = loft([[0, 0.24, 0.24], [0.03, 0.256, 0.256], [0.09, 0.256, 0.256], [0.12, 0.24, 0.24]], 18);
      for (let i = 0; i <= 6; i++) {
        const cx = -w / 2 + (w * i) / 6, cz = d / 2 - 0.3;
        this.mesh(col, lacquer, cx, 0.5, cz, h); this.mesh(foot, stone, cx, 0.48, cz, h); this.mesh(ring, gold, cx, 0.95, cz, h); this.mesh(ring, gold, cx, ht * 0.86, cz, h);
        // đầu bẩy đỡ mái
        this.mesh(new RoundedBoxGeometry(0.16, 0.24, 1.7, 2, 0.05), dark, cx, ht + 0.3, cz + 0.5, h).rotation.x = 0.16;
      }
      for (let i = 0; i < 6; i++) this.mesh(new THREE.BoxGeometry(w / 6 - 0.55, ht * 0.8, 0.1), doors, -w / 2 + (w * (i + 0.5)) / 6, 0.5 + ht * 0.4, d * 0.05, h);
      this.mesh(new THREE.BoxGeometry(w + 0.4, 0.34, 0.26), lacquer, 0, ht + 0.3, d / 2 - 0.3, h); this.mesh(new THREE.BoxGeometry(w + 0.42, 0.05, 0.28), gold, 0, ht + 0.12, d / 2 - 0.3, h);
      const r = roof(w + 3, d + 3, ht * 0.95, tile); r.position.y = ht + 0.4; h.add(r);
      const top = ht * 1.95 + 0.42, half = (w + 3) * 0.32;
      this.mesh(new RoundedBoxGeometry(half * 2 + 0.3, 0.42, 0.34, 2, 0.08), clay, 0, top + 0.05, 0, h);
      // bờ dải chạy từ nóc xuống bốn góc
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const pts = Array.from({ length: 12 }, (_, i) => { const k = 1 - i / 11, out = 1 + 0.07 * (1 - k); return new THREE.Vector3(sx * (((w + 3) / 2) * out * (1 - k) + half * k), ht + 0.46 + ht * 0.95 * Math.pow(k, 1.4) + 0.9 * (1 - k) ** 2, sz * ((d + 3) / 2) * out * (1 - k)); });
        pts.push(pts[11].clone().add(new THREE.Vector3(sx * 0.3, 0.4, sz * 0.2)));
        this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.12, 7), clay, 0, 0, 0, h);
      }
      return { h, top, half };
    };
    const main = hall(18, 7, 0, -19, 0, 4);
    this.mesh(new RoundedBoxGeometry(4.4, 1.15, 0.12, 2, 0.04), std({ map: tx.tex(tx.plaque()), roughness: 0.4 }), 0, 4.05, 3.42, main.h);
    // lưỡng long chầu nhật trên nóc
    for (const s of [-1, 1]) {
      const at = (u: number) => new THREE.Vector3(s * (1 + u * 3.6), main.top + 0.5 + Math.sin(u * 11) * 0.24 * (1 - u * 0.4) + (u < 0.14 ? (0.14 - u) * 4 : 0), 0);
      const line = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => at(i / 23)));
      const parts: THREE.BufferGeometry[] = [new THREE.TubeGeometry(line, 70, 0.14, 8), place(new THREE.SphereGeometry(0.24, 12, 10).scale(1.4, 0.9, 0.8), s * 0.86, main.top + 1.14, 0)];
      for (let i = 1; i < 20; i++) { const p = at(i / 20); parts.push(place(new THREE.ConeGeometry(0.07, 0.24, 5), p.x, p.y + 0.22, 0, 0, 0, s * 0.5)); }
      for (const z of [-0.1, 0.1]) parts.push(link([s * 0.95, main.top + 1.3, z], [s * 1.35, main.top + 1.62, z * 2], 0.035, 6));
      this.mesh(join(parts), glaze, 0, 0, 0, main.h);
    }
    this.mesh(new THREE.SphereGeometry(0.34, 18, 14), std({ color: 0xffc04a, emissive: 0xff8a1a, emissiveIntensity: 1.2, roughness: 0.3 }), 0, main.top + 0.85, 0, main.h);
    hall(14, 5, -21, 0, Math.PI / 2, 2.8); hall(14, 5, 21, 0, -Math.PI / 2, 2.8);

    // cổng tam quan
    const gate = new THREE.Group(); gate.position.set(0, GROUND, 21); gate.rotation.y = Math.PI; this.group.add(gate);
    for (const x of [-5.4, -2.2, 2.2, 5.4]) {
      const tall = Math.abs(x) < 3 ? 6.4 : 4.6;
      this.mesh(new RoundedBoxGeometry(1, tall, 1, 2, 0.06), wall, x, tall / 2, 0, gate); this.mesh(new RoundedBoxGeometry(1.3, 0.24, 1.3, 2, 0.05), clay, x, tall, 0, gate);
      if (tall < 5) this.mesh(loft(smooth([[0, 0.2, 0.2], [0.3, 0.42, 0.42], [0.7, 0.3, 0.3], [1.1, 0.02, 0.02]]), 14), glaze, x, tall + 0.1, 0, gate);
    }
    const gr = roof(7.5, 2.8, 1.5, tile); gr.position.y = 6; gate.add(gr); this.mesh(new THREE.BoxGeometry(5.4, 0.7, 0.7), lacquer, 0, 5.4, 0, gate);
  }

  private dressing() {
    // cờ hội
    const flagMat = std({ map: tx.tex(tx.flag()), side: THREE.DoubleSide, roughness: 0.85 }), bamboo = std({ color: 0xc09a55, roughness: 0.55 }), rope = std({ color: 0x4a2c18 });
    const R = 11.6, tops: THREE.Vector3[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26, x = Math.cos(a) * R, z = Math.sin(a) * R, h = 6 + (i % 2) * 0.8;
      const rings: [number, number, number][] = [];
      for (let k = 0; k <= h / 0.6; k++) { const y = k * 0.6, r = 0.065 - k * 0.0022; rings.push([y, r, r], [y + 0.03, r * 1.2, r * 1.2], [y + 0.06, r, r]); }
      this.mesh(loft(rings, 10), bamboo, x, GROUND, z);
      const geo = new THREE.PlaneGeometry(1.7, 1.7, 14, 6); geo.translate(0.87, 0, 0);
      const f = this.mesh(geo, flagMat, x, h - 2, z); f.rotation.y = 0.5;
      this.flags.push({ mesh: f, base: Float32Array.from(geo.attributes.position.array), seed: i * 1.7 });
      tops.push(new THREE.Vector3(x, 3.1, z));
    }
    // dây đèn lồng nối các cột
    for (let i = 0; i < 12; i++) {
      if (i === 2) continue; // chừa lối cổng
      const a = tops[i], b = tops[(i + 1) % 12], mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= 0.95;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      this.mesh(new THREE.TubeGeometry(curve, 20, 0.012, 4), rope).castShadow = false;
      for (const u of [0.2, 0.4, 0.6, 0.8]) this.lanternAt.push(curve.getPoint(u));
    }
    this.hangLanterns();
    for (const s of [-1, 1]) this.drum(s, '#a82519');
  }

  private nature() {
    const r = tx.rng(42), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    // cây: thân cong, tán là hàng nghìn cụm lá
    const cards: THREE.Matrix4[] = [], tint: THREE.Color[] = [], trunks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + r() * 0.2, R = 28 + r() * 13, x = Math.cos(a) * R, z = Math.sin(a) * R, h = 3.4 + r() * 2.8, lean = (r() - 0.5) * 1.6;
      const base = new THREE.Vector3(x, GROUND, z), top = new THREE.Vector3(x + lean, GROUND + h, z + (r() - 0.5));
      trunks.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(base, new THREE.Vector3(x - lean * 0.4, GROUND + h * 0.5, z), top), 8, 0.24, 8));
      for (let b = 0; b < 5; b++) {
        const c = top.clone().add(new THREE.Vector3((r() - 0.5) * 4, r() * 1.7 - 0.2, (r() - 0.5) * 4)), rad = 1.1 + r() * 0.8, hue = 0.72 + r() * 0.4;
        trunks.push(link([top.x, top.y - 0.5, top.z], [c.x, c.y, c.z], 0.09, 5));
        for (let k = 0; k < 26; k++) {
          const u = r() * 2 - 1, t = r() * 7, s = Math.sqrt(1 - u * u), n = new THREE.Vector3(Math.cos(t) * s, u * 0.75, Math.sin(t) * s), p = c.clone().addScaledVector(n, rad * (0.65 + r() * 0.4));
          e.set(r() * 3, r() * 6, r() * 3); const sc = 1 + r() * 0.7;
          cards.push(new THREE.Matrix4().compose(p, q.setFromEuler(e), new THREE.Vector3(sc, sc, sc)));
          tint.push(new THREE.Color().setScalar(hue * (0.72 + 0.4 * (u * 0.5 + 0.5))));
        }
      }
    }
    this.mesh(join(trunks), std({ map: tx.tex(tx.wood('#6b4a30')), roughness: 1 }));
    const leaf = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.2, 1.2), std({ map: tx.tex(tx.leaves()), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 }), cards.length);
    cards.forEach((c, i) => { leaf.setMatrixAt(i, c); leaf.setColorAt(i, tint[i]); }); leaf.frustumCulled = false; this.group.add(leaf);

    // cỏ quanh sân
    const blade = join([0, 1, 2, 3, 4].map(i => place(new THREE.ConeGeometry(0.018, 0.3, 3), Math.cos(i * 1.3) * 0.05, 0.14, Math.sin(i * 1.3) * 0.05, Math.sin(i * 1.3) * 0.35, 0, -Math.cos(i * 1.3) * 0.35)));
    const grass = new THREE.InstancedMesh(blade, std({ color: 0xffffff }), 1100);
    for (let i = 0; i < 1100; i++) {
      const a = r() * 7, R = i < 260 ? 7.7 + r() * 0.9 : 11.5 + r() * 14, s = 0.6 + r() * 0.9;
      m.compose(new THREE.Vector3(Math.cos(a) * R, GROUND, Math.sin(a) * R), q.setFromEuler(e.set(0, r() * 6, 0)), new THREE.Vector3(s, s, s)); grass.setMatrixAt(i, m); grass.setColorAt(i, col.setHSL(0.19 + r() * 0.08, 0.42, 0.24 + r() * 0.14));
    }
    grass.frustumCulled = false; this.group.add(grass);

    // núi nhiều lớp mờ dần
    for (const [R, h, hex, seed] of [[165, 46, 0xcfa593, 3], [140, 30, 0xa98d88, 8], [115, 15, 0x7f7f6c, 15]] as const) {
      const n = tx.noise(256, 6, 5, seed), N = 256, p: number[] = [], c: number[] = [], idx: number[] = [], top = new THREE.Color(hex), low = new THREE.Color(0xe9b98a);
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, y = 1 + h * Math.pow(THREE.MathUtils.clamp((n[(i % N) + 256 * 40] - 0.28) / 0.44, 0, 1), 1.3); c.push(...low.toArray(), ...top.toArray()); p.push(Math.cos(a) * R, -6, Math.sin(a) * R, Math.cos(a) * R, y, Math.sin(a) * R); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
      const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); o.frustumCulled = false; this.group.add(o);
    }

    this.drift(0xffb9b4, 130);
  }
}
