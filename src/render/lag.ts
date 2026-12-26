/** Chiêu DDoS của Anh IT: màn hình mã lệnh, luồng gói tin 0 và 1, khung nhiễu và bảng "Mất kết nối" quanh người bị đứng hình. */
import * as THREE from 'three';

const N = 44, FLY = 14, CYAN = 0x4dffc3, RED = 0xff3b52;
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { g: c.getContext('2d')!, t }; };
const lit = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...o });
const rnd = (i: number, n: number) => { const x = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return x - Math.floor(x); };
const digits = ['0', '1'].map(d => () => { const { g, t } = canvas(64, 64); g.font = '900 60px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(d, 32, 34); return t; });

export class Lag {
  readonly root = new THREE.Group();
  private bits = digits.map(make => new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lit({ map: make(), color: 0xffffff }), N));
  private code = canvas(256, 192); private sign = canvas(512, 160);
  private panel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), lit({ map: this.code.t, opacity: 0.85 }));
  private board = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sign.t, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  private cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.86, 1.95, 0.86).translate(0, 0.98, 0)), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.7, fog: false }));
  private drawn = [-1, -1]; private m = new THREE.Matrix4(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color();

  constructor() {
    for (const b of this.bits) { b.frustumCulled = false; b.renderOrder = 8; b.setColorAt(0, this.c.setHex(CYAN)); }
    this.board.scale.set(1.06, 0.33, 1); this.board.renderOrder = 30; this.panel.renderOrder = 7;
    this.root.add(...this.bits, this.panel, this.board, this.cage); this.root.visible = false;
  }

  /** cast: số khung tính từ lúc gói tin tới nơi (âm là đang gõ), null là không ra chiêu; left: số khung đối thủ còn đứng hình */
  update(cast: number | null, me: { x: number; z: number; face: number }, room: number, foe: { x: number; y: number; z: number }, left: number, hold: number, time: number, cam: THREE.Camera) {
    const flying = cast !== null && cast > -FLY && cast < 16, typing = cast !== null && cast > -40 && cast < 8, held = left > 0;
    this.root.visible = flying || typing || held; if (!this.root.visible) return;
    const s = Math.sin(me.face), c = Math.cos(me.face), beat = Math.floor(time / 5);
    this.panel.visible = typing;
    if (typing) {
      if (this.drawn[0] !== beat) { this.drawn[0] = beat; this.write(beat, cast! > -FLY); }
      const k = Math.min(1, (cast! + 40) / 8, (8 - cast!) / 8); this.panel.position.set(me.x + s * 0.5, 1.72, me.z + c * 0.5); this.panel.quaternion.copy(cam.quaternion); this.panel.scale.set(1, Math.max(0.02, k), 1);
    }
    let n = [0, 0]; const put = (i: number, x: number, y: number, z: number, size: number, hot: boolean) => {
      const d = Math.floor(rnd(i, 9) * 2 + (time >> 3) + i) % 2, b = this.bits[d]; if (n[d] >= N) return;
      this.m.compose(this.p.set(x, y, z), cam.quaternion, this.s.set(size * 0.8, size, size)); b.setMatrixAt(n[d], this.m); b.setColorAt(n[d]++, this.c.setHex(hot ? RED : CYAN).multiplyScalar(1.5));
    };
    if (flying) for (let i = 0; i < N; i++) { // gói tin nối đuôi nhau, tới người thì dừng
      const u = (cast! + FLY - rnd(i, 1) * 13) / FLY; if (u <= 0 || u >= 1) continue;
      const d = 0.55 + u * (room - 0.55), w = 0.05 + 0.16 * u, a = rnd(i, 2) * 6.3 + u * 5, side = Math.cos(a) * w;
      put(i, me.x + s * d + c * side, 1.2 + Math.sin(a) * w, me.z + c * d - s * side, 0.09 + 0.06 * rnd(i, 3), i % 6 === 0);
    }
    this.board.visible = this.cage.visible = held;
    if (held) {
      for (let i = 0; i < 26; i++) { // số 0 và 1 rơi quanh người
        const a = rnd(i, 4) * 6.3 + time * 0.004, r = 0.42 + rnd(i, 5) * 0.12, y = 1.9 - ((time * 0.008 * (0.5 + rnd(i, 6)) + rnd(i, 7)) % 1) * 1.85;
        put(i + 50, foe.x + Math.cos(a) * r, foe.y + y, foe.z + Math.sin(a) * r, 0.07 + 0.04 * rnd(i, 8), i % 5 === 0);
      }
      const jump = rnd(beat, 1) > 0.8 ? (rnd(beat, 2) - 0.5) * 0.1 : 0, grow = Math.min(1, (hold - left + 2) / 8);
      this.cage.position.set(foe.x + jump, foe.y, foe.z); this.cage.scale.set(1, grow, 1); (this.cage.material as THREE.LineBasicMaterial).opacity = left < 45 && left % 12 < 6 ? 0.15 : 0.7;
      this.board.position.set(foe.x, foe.y + 0.52, foe.z);
      if (this.drawn[1] !== beat) { this.drawn[1] = beat; this.warn(beat, left); }
    }
    this.bits.forEach((b, i) => { b.count = n[i]; b.instanceMatrix.needsUpdate = true; if (b.instanceColor) b.instanceColor.needsUpdate = true; });
  }

  private write(beat: number, sent: boolean) {
    const { g, t } = this.code; g.clearRect(0, 0, 256, 192); g.fillStyle = 'rgba(4,22,24,.85)'; g.fillRect(0, 0, 256, 192); g.strokeStyle = '#4dffc3'; g.lineWidth = 5; g.strokeRect(3, 3, 250, 186);
    g.fillStyle = '#4dffc3'; g.fillRect(3, 3, 250, 24); g.fillStyle = '#062420'; g.font = '900 17px monospace'; g.textAlign = 'left'; g.fillText('DDoS.exe', 12, 21);
    for (let i = 0; i < 6; i++) { const r = beat + i; g.fillStyle = rnd(r, 2) > 0.8 ? '#ff6b7c' : '#4dffc3'; let x = 14 + Math.floor(rnd(r, 3) * 3) * 14; for (let k = 0; k < 4; k++) { const w = 14 + rnd(r, 4 + k) * 44; g.fillRect(x, 42 + i * 19, Math.min(w, 240 - x), 8); x += w + 8; if (x > 230) break; } }
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(14, 164, 228, 14); g.fillStyle = sent ? '#ff3b52' : '#ffd447'; g.fillRect(16, 166, sent ? 224 : 20 + (beat * 26) % 200, 10); t.needsUpdate = true;
  }
  private warn(beat: number, left: number) {
    const { g, t } = this.sign; g.clearRect(0, 0, 512, 160); g.fillStyle = 'rgba(20,8,14,.88)'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#ff3b52'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 152);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.fillStyle = `rgba(255,255,255,${0.15 + 0.85 * (((i - beat) % 8 + 8) % 8) / 7})`; g.beginPath(); g.arc(80 + Math.cos(a) * 36, 80 + Math.sin(a) * 36, 8, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '900 46px sans-serif'; g.fillText(String(Math.ceil(left / 60)), 80, 83);
    g.fillStyle = '#ff5b6e'; g.font = '900 50px sans-serif'; g.fillText('MẤT KẾT NỐI', 318, 58, 350); g.fillStyle = '#e8eef5'; g.font = '700 32px sans-serif'; g.fillText('Đang kết nối lại' + '.'.repeat(1 + (beat >> 1) % 3), 318, 114, 350); t.needsUpdate = true;
  }
}
