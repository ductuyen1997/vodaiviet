/** Mọi chất liệu đều vẽ bằng mã, không cần tệp ảnh. */
import { PLAIN, type Visage } from './visage';
import * as THREE from 'three';

export function rng(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
export function paint(w: number, h: number, draw: Draw) {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!, w, h);
  return el;
}
export function tex(el: HTMLCanvasElement, opts: { data?: boolean; repeat?: [number, number] } = {}) {
  const t = new THREE.CanvasTexture(el);
  if (!opts.data) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  return t;
}

/** nhiễu fbm lặp liền mạch, giá trị 0..1 */
export function noise(size: number, cells: number, octaves: number, seed: number) {
  const out = new Float32Array(size * size), r = rng(seed);
  let amp = 0.5, sum = 0;
  for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: cells * cells }, r);
    sum += amp;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, fy = (y / size) * cells, x0 = Math.floor(fx), y0 = Math.floor(fy);
      let u = fx - x0, v = fy - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const x1 = (x0 + 1) % cells, y1 = ((y0 + 1) % cells) * cells, yy = y0 * cells;
      out[y * size + x] += amp * ((g[yy + x0] * (1 - u) + g[yy + x1] * u) * (1 - v) + (g[y1 + x0] * (1 - u) + g[y1 + x1] * u) * v);
    }
  }
  return out.map(v => v / sum);
}
export function gray(n: Float32Array, lo: number, hi: number) {
  const s = Math.sqrt(n.length);
  return paint(s, s, c => {
    const im = c.createImageData(s, s);
    n.forEach((v, i) => { const g = lo + (hi - lo) * v; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = g; im.data[i * 4 + 3] = 255; });
    c.putImageData(im, 0, 0);
  });
}
const soft = noise(256, 4, 5, 11), grit = noise(256, 32, 3, 5);
const SOFT = gray(soft, 60, 255), GRIT = gray(grit, 90, 255);
function overlay(c: CanvasRenderingContext2D, img: HTMLCanvasElement, w: number, h: number, scale: number, alpha: number, mode: GlobalCompositeOperation = 'multiply') {
  c.save(); c.globalCompositeOperation = mode; c.globalAlpha = alpha; c.scale(scale, scale);
  c.fillStyle = c.createPattern(img, 'repeat')!; c.fillRect(0, 0, w / scale, h / scale); c.restore();
}

/** vải: sợi dệt mịn cộng nếp gấp chéo */
export const cloth = () => {
  const bump = paint(512, 512, (c, w, h) => {
    c.drawImage(gray(noise(512, 3, 3, 21), 70, 190), 0, 0);
    c.globalAlpha = 0.16;
    const r = rng(3);
    for (let i = 0; i < 26; i++) { // nếp nhăn dài
      const x = r() * w, y = r() * h, l = 90 + r() * 170;
      for (const [dx, col] of [[0, '#fff'], [9, '#000']] as const) {
        c.strokeStyle = col; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(x + 40 + dx, y + l * 0.5, x + 10 + dx + r() * 60, y + l); c.stroke();
      }
    }
    c.globalAlpha = 0.13; c.fillStyle = '#000';
    for (let i = 0; i < w; i += 4) { c.fillRect(i, 0, 1.5, h); c.fillRect(0, i, w, 1.5); }
  });
  const shade = paint(512, 512, c => { c.drawImage(gray(noise(512, 3, 4, 21), 196, 268), 0, 0); });
  return { bump, shade };
};

/** áo võ: cổ chéo, viền, đường may, phù hiệu. u = 0.5 là chính giữa ngực, v từ gấu áo lên cổ */
/** vòng âm dương đỏ trên, xanh dưới */
function yinyang(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save(); c.translate(x, y); c.rotate(-0.5);
  c.fillStyle = '#f5f2ea'; c.beginPath(); c.arc(0, 0, r * 1.14, 0, 7); c.fill();
  c.fillStyle = '#1f4aa8'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.fillStyle = '#c3261d'; c.beginPath(); c.arc(0, 0, r, Math.PI, 0); c.arc(r / 2, 0, r / 2, 0, Math.PI); c.arc(-r / 2, 0, r / 2, 0, Math.PI, true); c.fill();
  c.restore();
}
/** đai trắng viền sọc xanh đỏ; ends: đầu đai thêu chữ dọc */
export const rankBelt = (ends: boolean) => paint(ends ? 128 : 1024, ends ? 1024 : 128, (c, w, h) => {
  c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h);
  const L = ends ? h : w, W = ends ? w : h;
  const line = (at: number, t: number, col: string) => { c.fillStyle = col; ends ? c.fillRect(at, 0, t, L) : c.fillRect(0, at, L, t); };
  line(W * 0.05, W * 0.07, '#24479c'); line(W * 0.88, W * 0.07, '#24479c'); if (!ends) line(W * 0.44, W * 0.13, '#c3261d');
  c.strokeStyle = 'rgba(90,80,60,.16)'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { const v = (W * i) / 8; c.beginPath(); ends ? (c.moveTo(v, 0), c.lineTo(v, L)) : (c.moveTo(0, v), c.lineTo(L, v)); c.stroke(); }
  if (!ends) return;
  c.fillStyle = '#c3261d'; c.fillRect(w * 0.44, 0, w * 0.13, h * 0.2);
  c.save(); c.translate(w / 2, h * 0.51); c.rotate(Math.PI / 2); c.font = '84px Bungee, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VOVINAM', 0, 4, h * 0.52); c.restore();
  yinyang(c, w / 2, h * 0.88, 36);
});

/** vải võng sọc màu */
export const netting = () => paint(256, 1024, (c, w, h) => {
  const cols = ['#c23a2c', '#f0e3c0', '#2c6fa0', '#f0e3c0', '#2f8a55', '#f0e3c0', '#e0a02c', '#f0e3c0'];
  for (let i = 0; i < 16; i++) { c.fillStyle = cols[i % 8]; c.fillRect((i * w) / 16, 0, w / 16 + 1, h); }
  c.strokeStyle = 'rgba(50,30,20,.28)'; c.lineWidth = 2; for (let y = 0; y < h; y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  for (let x = 0; x < w; x += 8) { c.strokeStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
});
/** nan đan chéo */
export const weave = (light: string, dark: string) => paint(512, 512, (c, w, h) => {
  c.fillStyle = dark; c.fillRect(0, 0, w, h); const n = 32, q = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const across = (i + j) % 4 < 2; c.fillStyle = light; c.globalAlpha = across ? 1 : 0.78; c.fillRect(i * q + (across ? 0 : 1.5), j * q + (across ? 1.5 : 0), q - (across ? 0 : 3), q - (across ? 3 : 0)); }
  c.globalAlpha = 1;
});
/** khăn rằn: ca-rô đen trắng */
export const checkered = () => paint(256, 256, (c, w, h) => {
  c.fillStyle = '#f1ede2'; c.fillRect(0, 0, w, h); const q = 32;
  c.fillStyle = 'rgba(24,22,26,.62)'; for (let i = 0; i < 8; i += 2) { c.fillRect(i * q, 0, q, h); c.fillRect(0, i * q, w, q); }
});
/** áo bà ba: cổ tròn, hàng nút giữa, hai túi vạt */
export function baba(suit: string, skin: string, shade: HTMLCanvasElement) {
  return paint(1024, 1024, (c, w, h) => {
    c.fillStyle = suit; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'multiply'; c.drawImage(shade, 0, 0, w, h); c.globalCompositeOperation = 'source-over';
    c.fillStyle = skin; c.beginPath(); c.moveTo(400, 0); c.quadraticCurveTo(440, 130, 512, 210); c.quadraticCurveTo(584, 130, 624, 0); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 12; c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(512, 210); c.lineTo(512, h); c.moveTo(540, 200); c.lineTo(540, h); c.stroke();
    for (let y = 270; y < h; y += 130) { c.fillStyle = '#1a1210'; c.beginPath(); c.arc(526, y, 13, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(522, y - 4, 4, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 5; for (const x of [330, 610]) { c.strokeRect(x, 720, 120, 150); c.beginPath(); c.moveTo(x, 748); c.lineTo(x + 120, 748); c.stroke(); }
  });
}

export function jacket(suit: string, trim: string, badge: string, skin: string, shade: HTMLCanvasElement, back: [string, string] = ['VÕ', 'VIỆT'], tag?: string) {
  return paint(1024, 1024, (c, w, h) => {
    c.fillStyle = suit; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'multiply'; c.drawImage(shade, 0, 0, w, h); c.globalCompositeOperation = 'source-over';
    const X = 512;
    // khoảng hở cổ
    c.fillStyle = skin; c.beginPath(); c.moveTo(X - 120, 0); c.lineTo(X + 8, 330); c.lineTo(X + 120, 0); c.fill();
    const g = c.createLinearGradient(0, 40, 0, 330); g.addColorStop(0, 'rgba(70,20,10,.05)'); g.addColorStop(1, 'rgba(70,20,10,.6)');
    c.fillStyle = g; c.fill();
    const band = (pts: number[][], width: number, col: string) => { c.strokeStyle = col; c.lineWidth = width; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
    // vạt phải nằm dưới, vạt trái đè lên, kéo xuống đai
    for (const pts of [[[X - 132, -10], [X + 8, 338], [X + 96, 640]], [[X + 132, -10], [X + 2, 322], [X - 110, 660], [X - 126, 1024]]]) {
      band(pts.map(([x, y]) => [x + 6, y + 8]), 46, 'rgba(0,0,0,.28)');
      if (!tag) { band(pts, 40, trim); band(pts, 28, suit); band(pts, 14, trim); continue; }
      // võ phục Vovinam: cổ áo cùng màu vải, chỉ thấy đường may nổi
      band(pts, 48, 'rgba(8,24,70,.45)'); band(pts, 43, suit);
      for (const [d, a] of [[-15, 0.32], [-5, 0.2], [5, 0.2], [15, 0.32]]) band(pts.map(([x, y]) => [x + d, y]), 2, `rgba(10,30,85,${a})`);
    }
    // phù hiệu ngực trái
    if (tag) {
      // khiên vàng viền đỏ, vòng âm dương đỏ xanh
      c.save(); c.translate(X + 112, 340); c.scale(1.12, 1.12);
      const shield = (k: number) => { c.beginPath(); c.moveTo(-38 * k, -44 * k); c.lineTo(38 * k, -44 * k); c.lineTo(38 * k, 8 * k); c.quadraticCurveTo(34 * k, 38 * k, 0, 52 * k); c.quadraticCurveTo(-34 * k, 38 * k, -38 * k, 8 * k); c.closePath(); };
      shield(1.08); c.fillStyle = '#f3efe2'; c.fill(); shield(1); c.fillStyle = '#c3261d'; c.fill(); shield(0.88); c.fillStyle = badge; c.fill();
      c.fillStyle = '#c3261d'; c.font = '13px Bungee, sans-serif'; c.textAlign = 'center'; c.fillText('VOVINAM', 0, -24, 58);
      yinyang(c, 0, 8, 22); c.restore();
      // bảng tên ngực phải, hơi nghiêng theo vạt áo
      c.save(); c.translate(X - 102, 262); c.rotate(-0.09); c.scale(0.86, 0.86); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-56, -26, 116, 58); c.fillStyle = '#f5f2ea'; c.fillRect(-58, -29, 116, 58);
      c.fillStyle = '#2a4fa0'; c.fillRect(-58, -29, 116, 5); c.fillStyle = '#c3261d'; c.fillRect(-58, 24, 116, 5);
      c.font = '34px Bungee, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tag, 0, 1, 104); c.restore(); c.textBaseline = 'alphabetic';
    } else {
    c.save(); c.translate(X + 104, 380);
    c.fillStyle = badge; c.beginPath(); c.moveTo(0, -40); c.lineTo(36, -24); c.quadraticCurveTo(36, 28, 0, 48); c.quadraticCurveTo(-36, 28, -36, -24); c.fill();
    c.strokeStyle = '#7a1d14'; c.lineWidth = 5; c.stroke();
    c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fillStyle = '#b3221a'; c.fill(); c.restore();
    }
    // đường may sườn và gấu
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 4;
    for (const x of [256, 768]) { c.beginPath(); c.moveTo(x, 200); c.lineTo(x, h); c.stroke(); }
    c.setLineDash([10, 7]); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h - 26); c.lineTo(w, h - 26); c.stroke(); c.setLineDash([]);
    // chữ sau lưng (mặt sau nằm ở hai mép ảnh)
    c.fillStyle = trim; c.font = '64px Bungee, sans-serif'; c.textAlign = 'center';
    c.fillText(back[1], 0, 400); c.fillText(back[1], w, 400);
    c.font = `${back[0].length > 4 ? 34 : 46}px Bungee, sans-serif`; c.fillText(back[0], 0, 330); c.fillText(back[0], w, 330);
  });
}

/** khuôn mặt chiếu thẳng từ phía trước; đơn vị vẽ là mét, gốc ở giữa đầu */
/** strain: nghiến răng gồng sức; choke: trợn mắt há miệng; out: lịm đi */
export type Mood = 'calm' | 'strain' | 'choke' | 'out';
export function face(skin: string, hair: string, soft: boolean, street = false, old = false, mood: Mood = 'calm', iris?: string, f: Visage = PLAIN) {
  return paint(1024, 1024, c => {
    c.fillStyle = skin; c.fillRect(0, 0, 1024, 1024);
    overlay(c, GRIT, 1024, 1024, 1.5, 0.1);
    c.translate(512, 512); c.scale(1024 / 0.2, -1024 / 0.28);
    const blob = (x: number, y: number, rx: number, ry: number, col: string, a: number) => {
      c.save(); c.translate(x, y); c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
    };
    const el = (x: number, y: number, rx: number, ry: number, col: string) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    if (f.shadow) for (const [x, y] of [[-0.04, -0.06], [0, -0.085], [0.04, -0.06], [0, -0.044]]) blob(x, y, 0.034, 0.02, '#2a2622', f.shadow);
    if (f.freckles) { const r = rng(9); c.fillStyle = 'rgba(140,70,35,.4)'; for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 0.1; c.beginPath(); c.arc(x, -0.016 - r() * 0.018, 0.0007 + r() * 0.0006, 0, 7); c.fill(); } }
    for (const s of [-1, 1]) {
      blob(s * 0.044, -0.026, 0.024, 0.017, f.soft ? '#e8605a' : '#c4402a', soft ? 0.34 : 0.2);
      blob(s * 0.031, 0.014, 0.024, 0.018, '#5a2412', 0.5 - 0.36 * f.soft);
      if (f.bags) { blob(s * (0.031 + f.gap), -0.003, 0.02, 0.008, '#5b2a3a', 0.32 * f.bags); c.strokeStyle = 'rgba(80,35,25,.4)'; c.lineWidth = 0.0012; c.beginPath(); c.moveTo(s * 0.018, -0.002); c.quadraticCurveTo(s * 0.031, -0.0095, s * 0.046, -0.001); c.stroke(); }
      const eye = () => { const x = s * (0.031 + f.gap); c.translate(x, 0.009); c.rotate(s * f.tilt); c.scale(f.eyeW, mood === 'calm' ? f.eyeH : 1); c.translate(-s * 0.031, -0.009); };
      if (mood === 'calm') {
      // mắt
      c.save(); eye(); c.save(); c.beginPath(); c.moveTo(s * 0.0165, 0.006); c.quadraticCurveTo(s * 0.028, 0.0205, s * 0.0455, 0.0125); c.quadraticCurveTo(s * 0.034, 0.0005, s * 0.0165, 0.006); c.fillStyle = '#f3ece2'; c.fill(); c.clip();
      const ry = 1 / Math.max(0.75, f.eyeH), rx = 1 / f.eyeW; // tròng mắt giữ tròn dù mắt to hay híp
      el(s * 0.0305, 0.009, (iris ? 0.0098 : 0.0064) * rx, (iris ? 0.0118 : 0.0068) * ry, iris ?? f.iris); el(s * 0.0305, 0.009, (iris ? 0.0042 : 0.003) * rx, (iris ? 0.0052 : 0.0032) * ry, '#050303'); el(s * 0.0305 + 0.0022, 0.0118, 0.0014 * rx, 0.0014 * ry, '#fff');
      blob(s * 0.031, 0.018, 0.018, 0.006, '#000', 0.5);
      if (f.lid) { c.fillStyle = skin; c.fillRect(s * 0.031 - 0.02, 0.0175 - 0.012 * f.lid, 0.04, 0.02); c.fillStyle = 'rgba(60,20,10,.35)'; c.fillRect(s * 0.031 - 0.02, 0.0175 - 0.012 * f.lid, 0.04, 0.02); }
      c.restore();
      c.strokeStyle = '#1c0e09'; c.lineCap = 'round'; c.lineWidth = soft ? 0.0032 : 0.0025;
      c.beginPath(); c.moveTo(s * 0.016, 0.007); c.quadraticCurveTo(s * 0.028, 0.0215, s * (soft ? 0.049 : 0.0465), 0.014); c.stroke();
      if (f.soft) { c.lineWidth = 0.0013; for (const [x, y, dx, dy] of [[0.038, 0.0178, 0.003, 0.0045], [0.0425, 0.0162, 0.0045, 0.004], [0.0465, 0.0142, 0.006, 0.003]]) { c.beginPath(); c.moveTo(s * x, y); c.quadraticCurveTo(s * (x + dx * 0.7), y + dy * 0.3, s * (x + dx), y + dy); c.stroke(); } } // lông mi
      if (iris) { c.strokeStyle = '#c9252b'; c.lineWidth = 0.0026; c.beginPath(); c.moveTo(s * 0.043, 0.0175); c.quadraticCurveTo(s * 0.051, 0.018, s * 0.058, 0.0245); c.stroke(); } // phấn đỏ đuôi mắt
      c.restore();
      // lông mày
      const thick = (soft ? 0.005 : 0.0075) * f.brow, mid = 0.0285 + 0.0095 * f.arch;
      c.save(); c.translate(s * (0.033 + f.gap), 0.027 + f.browUp); c.rotate(s * f.browTilt); c.translate(-s * 0.033, -0.027);
      c.fillStyle = hair; c.beginPath(); c.moveTo(s * 0.013, 0.0205 + thick / 2); c.quadraticCurveTo(s * 0.034, mid, s * 0.053, 0.0285);
      c.quadraticCurveTo(s * 0.034, mid - thick, s * 0.013, 0.0205 - thick / 2); c.fill(); c.restore();
      } else {
        c.save(); eye();
        const brow = (x0: number, y0: number, mx: number, my: number, x1: number, y1: number) => { c.strokeStyle = hair; c.lineCap = 'round'; c.lineWidth = 0.0068 * f.brow; c.beginPath(); c.moveTo(s * x0, y0); c.quadraticCurveTo(s * mx, my, s * x1, y1); c.stroke(); };
        const crease = (x0: number, y0: number, mx: number, my: number, x1: number, y1: number, w = 0.0014) => { c.strokeStyle = 'rgba(80,28,16,.6)'; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(s * x0, y0); c.quadraticCurveTo(s * mx, my, s * x1, y1); c.stroke(); };
        if (mood === 'choke') { // mắt trợn, tròng ngước lên, tia máu
          c.save(); c.beginPath(); c.moveTo(s * 0.015, 0.006); c.quadraticCurveTo(s * 0.03, 0.03, s * 0.0475, 0.011); c.quadraticCurveTo(s * 0.032, -0.0085, s * 0.015, 0.006); c.fillStyle = '#f6e6dd'; c.fill(); c.clip();
          c.strokeStyle = 'rgba(190,40,30,.55)'; c.lineWidth = 0.0006; for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(s * 0.0475, 0.004 + k * 0.002); c.lineTo(s * (0.037 + (k % 3) * 0.002), 0.003 + k * 0.0022); c.stroke(); }
          el(s * 0.0305, 0.0128, 0.0058, 0.0062, '#2c170d'); el(s * 0.0305, 0.0128, 0.0024, 0.0026, '#050303'); el(s * 0.0305 + 0.002, 0.0152, 0.0013, 0.0013, '#fff'); c.restore();
          c.strokeStyle = '#1c0e09'; c.lineWidth = 0.0026; c.beginPath(); c.moveTo(s * 0.0145, 0.007); c.quadraticCurveTo(s * 0.03, 0.031, s * 0.0485, 0.012); c.stroke();
          brow(0.014, 0.041, 0.034, 0.045, 0.053, 0.031); crease(0.016, -0.005, 0.03, -0.014, 0.047, -0.003); crease(0.0, 0.054, 0.02, 0.058, 0.036, 0.052); crease(0.022, -0.028, 0.036, -0.045, 0.035, -0.07, 0.0018);
        } else if (mood === 'strain') { // nheo mắt, cau mày
          c.strokeStyle = '#1c0e09'; c.lineCap = 'round'; c.lineWidth = 0.0042; c.beginPath(); c.moveTo(s * 0.016, 0.006); c.quadraticCurveTo(s * 0.03, 0.0125, s * 0.0465, 0.009); c.stroke();
          c.strokeStyle = '#e9ddd0'; c.lineWidth = 0.0014; c.beginPath(); c.moveTo(s * 0.023, 0.0077); c.lineTo(s * 0.027, 0.0086); c.moveTo(s * 0.034, 0.0092); c.lineTo(s * 0.039, 0.0091); c.stroke();
          brow(0.0125, 0.0165, 0.03, 0.027, 0.053, 0.0315); crease(0.005, 0.017, 0.006, 0.025, 0.005, 0.034, 0.002); crease(0.047, 0.009, 0.053, 0.012, 0.058, 0.017); crease(0.047, 0.007, 0.054, 0.006, 0.059, 0.003); crease(0.02, -0.001, 0.032, -0.006, 0.046, 0.001); crease(0.019, -0.027, 0.035, -0.04, 0.036, -0.064, 0.002);
        } else { // nhắm nghiền
          c.strokeStyle = '#1c0e09'; c.lineCap = 'round'; c.lineWidth = 0.0028; c.beginPath(); c.moveTo(s * 0.0155, 0.006); c.quadraticCurveTo(s * 0.031, -0.0035, s * 0.0465, 0.007); c.stroke();
          brow(0.013, 0.027, 0.034, 0.033, 0.053, 0.023); crease(0.018, 0.014, 0.031, 0.018, 0.045, 0.013);
        }
        c.restore();
      }
      blob(s * 0.0075 * f.noseW, -0.0315 - f.noseLow, 0.004 * (0.5 + 0.5 * f.noseW), 0.0028, '#3a120a', 0.9 - 0.4 * f.soft); // lỗ mũi
      blob(s * 0.014 * f.noseW, -0.026 - f.noseLow, 0.006, 0.012, '#7c3218', 0.3 - 0.24 * f.soft);
    }
    blob(0, -0.076, 0.022, 0.006, '#6a2a16', 0.35 - 0.2 * f.soft);
    const mw = 0.0225 * f.mouthW, yl = -0.056 + f.smile, yr = yl + f.smirk; // khóe miệng
    if (f.scar) { const [x0, y0, x1, y1] = f.scar; c.lineCap = 'round'; c.strokeStyle = 'rgba(120,45,35,.7)'; c.lineWidth = 0.0032; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = 'rgba(245,205,180,.8)'; c.lineWidth = 0.0014; c.stroke(); }
    if (f.mole) { el(f.mole[0], f.mole[1], 0.0026, 0.0026, '#2a130c'); }
    if (f.goatee) { const r = rng(12); c.strokeStyle = 'rgba(20,12,8,.75)'; c.lineWidth = 0.0011; for (let i = 0; i < 260; i++) { const x = (r() - 0.5) * 0.034, y = -0.077 - r() * 0.026 * (1 - Math.abs(x) * 24); c.beginPath(); c.moveTo(x, y); c.lineTo(x * 0.93, y - 0.004); c.stroke(); } for (let i = 0; i < 150; i++) { const x = (r() - 0.5) * 0.044; c.beginPath(); c.moveTo(x, -0.0415 - r() * 0.004 - Math.abs(x) * 0.2); c.lineTo(x * 1.08, -0.046 - Math.abs(x) * 0.22); c.stroke(); } }
    if (mood === 'choke' || mood === 'out') { // há miệng, thấy răng trên và lưỡi
      const w = mood === 'choke' ? 0.0205 : 0.0165, h = mood === 'choke' ? 0.0175 : 0.0085, y = -0.0615;
      el(0, y, w + 0.004, h + 0.0045, '#a4503f'); c.save(); c.beginPath(); c.ellipse(0, y, w, h, 0, 0, 7); c.fillStyle = '#2a0a08'; c.fill(); c.clip();
      c.fillStyle = '#efe6d6'; c.beginPath(); c.roundRect(-0.014, y + h - 0.0055, 0.028, 0.0058, 0.002); c.fill(); el(0, y - h * 0.75, w * 0.66, h * 0.7, '#c25a55'); c.restore();
    } else if (mood === 'strain') { // nghiến răng
      c.fillStyle = '#9a4c3a'; c.beginPath(); c.roundRect(-0.027, -0.0685, 0.054, 0.0185, 0.008); c.fill(); c.fillStyle = '#efe7d8'; c.beginPath(); c.roundRect(-0.0235, -0.0655, 0.047, 0.0125, 0.0045); c.fill();
      c.strokeStyle = 'rgba(70,30,20,.75)'; c.lineWidth = 0.0009; c.beginPath(); c.moveTo(-0.0235, -0.0593); c.lineTo(0.0235, -0.0593); for (let k = -3; k <= 3; k++) { c.moveTo(k * 0.0062, -0.0655); c.lineTo(k * 0.0062, -0.053); } c.stroke();
    } else {
    // môi
    c.fillStyle = iris ? '#cc2b30' : soft ? '#b5483f' : '#a55a45';
    if (f.lip) c.fillStyle = f.lip;
    c.beginPath(); c.moveTo(-mw, yl); c.quadraticCurveTo(-0.008, -0.056 + 0.008 * f.lips, 0, -0.056 + 0.0045 * f.lips); c.quadraticCurveTo(0.008, -0.056 + 0.008 * f.lips, mw, yr); c.quadraticCurveTo(0, -0.056 - 0.015 * f.lips - f.smile, -mw, yl); c.fill();
    }
    if (street) {
      // vết cắt ngang lông mày, râu lún phún và băng dán sống mũi
      c.strokeStyle = skin; c.lineWidth = 0.003; c.beginPath(); c.moveTo(0.041, 0.041); c.lineTo(0.037, 0.024); c.stroke();
      const r = rng(4); c.fillStyle = 'rgba(30,18,12,.5)';
      for (let i = 0; i < 260; i++) { const a = r() * Math.PI, d = 0.03 + r() * 0.022; c.beginPath(); c.arc(Math.cos(a) * d, -0.062 - Math.sin(a) * d * 0.9, 0.0006, 0, 7); c.fill(); }
      c.fillStyle = '#efe3cf'; c.beginPath(); c.roundRect(-0.021, -0.013, 0.042, 0.011, 0.004); c.fill();
      c.fillStyle = '#d9c7aa'; c.fillRect(-0.0065, -0.013, 0.013, 0.011);
    }
    if (old) { // nếp nhăn trán, đuôi mắt và rãnh má
      c.strokeStyle = 'rgba(90,40,20,.45)'; c.lineWidth = 0.0013;
      const line = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); };
      for (const y of [0.046, 0.054, 0.062]) line(-0.034, y, 0, y + 0.005, 0.034, y);
      for (const s of [-1, 1]) { line(s * 0.017, -0.028, s * 0.031, -0.04, s * 0.032, -0.058); line(s * 0.02, -0.002, s * 0.032, -0.0075, s * 0.045, 0); for (const d of [-0.006, 0, 0.006]) line(s * 0.05, 0.012 + d * 0.4, s * 0.055, 0.012 + d, s * 0.061, 0.011 + d * 1.6); }
    }
    if (mood !== 'calm') return;
    c.strokeStyle = '#4c1810'; c.lineWidth = 0.0018; c.beginPath(); c.moveTo(-mw, yl); c.quadraticCurveTo(0, -0.0595 - f.smile, mw, yr); c.stroke();
  });
}

/** tóc: sợi dọc */
export const strands = () => paint(256, 256, c => {
  c.fillStyle = '#888'; c.fillRect(0, 0, 256, 256);
  const r = rng(9);
  for (let i = 0; i < 700; i++) { c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.4)'; c.lineWidth = 1 + r(); const x = r() * 256; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 5, 80, x - 5, 170, x, 256); c.stroke(); }
});

/** sàn đấu: màu và độ gồ ghề vẽ cùng một bố cục */
export function floor() {
  const S = 2048, n = 10, q = S / n;
  const motif = (c: CanvasRenderingContext2D, ink: string) => {
    c.save(); c.strokeStyle = c.fillStyle = ink;
    c.lineWidth = 26; c.strokeRect(62, 62, S - 124, S - 124); c.lineWidth = 7; c.strokeRect(104, 104, S - 208, S - 208);
    c.translate(S / 2, S / 2);
    for (const [r, w] of [[430, 13], [402, 5], [292, 5], [262, 9], [146, 6]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    const around = (k: number, f: () => void) => { for (let i = 0; i < k; i++) { c.save(); c.rotate((i / k) * Math.PI * 2); f(); c.restore(); } };
    around(14, () => { c.beginPath(); c.moveTo(-22, 56); c.lineTo(0, 134); c.lineTo(22, 56); c.fill(); });
    around(72, () => c.fillRect(-4, 312, 8, 72));
    around(18, () => { c.lineWidth = 6; c.beginPath(); c.arc(0, 205, 25, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 205, 9, 0, 7); c.fill(); });
    around(16, () => { // chim lạc bay quanh vành ngoài
      c.beginPath(); c.moveTo(-34, 458); c.quadraticCurveTo(-6, 446, 14, 462); c.lineTo(46, 456); c.lineTo(16, 474); c.quadraticCurveTo(2, 500, -20, 496); c.lineTo(-6, 474); c.quadraticCurveTo(-20, 470, -34, 458); c.fill();
    });
    c.restore();
  };
  const color = paint(S, S, c => {
    const r = rng(7);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = `hsl(${12 + r() * 9} ${34 + r() * 9}% ${43 + r() * 9}%)`; c.fillRect(i * q, j * q, q, q); }
    overlay(c, SOFT, S, S, 4, 0.55); overlay(c, GRIT, S, S, 1.6, 0.4);
    c.globalAlpha = 0.82; motif(c, '#e6d2a2'); c.globalAlpha = 1;
    // mòn ở giữa sân, sẫm ở rìa
    overlay(c, SOFT, S, S, 1.3, 0.35);
    const g = c.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S * 0.74); g.addColorStop(0, 'rgba(255,225,180,.12)'); g.addColorStop(1, 'rgba(40,14,6,.42)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
    c.strokeStyle = 'rgba(45,18,10,.85)'; c.lineWidth = 7;
    for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * q, 0); c.lineTo(i * q, S); c.moveTo(0, i * q); c.lineTo(S, i * q); c.stroke(); }
    for (let i = 0; i < 22; i++) { // vết nứt
      let x = r() * S, y = r() * S; c.strokeStyle = 'rgba(40,16,8,.6)'; c.lineWidth = 2 + r() * 2; c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 5; k++) c.lineTo(x += (r() - 0.5) * 70, y += (r() - 0.5) * 70); c.stroke();
    }
  });
  const height = paint(S / 2, S / 2, c => {
    c.scale(0.5, 0.5);
    c.fillStyle = '#b4b4b4'; c.fillRect(0, 0, S, S); overlay(c, GRIT, S, S, 2, 0.5); overlay(c, SOFT, S, S, 3, 0.4);
    c.globalAlpha = 0.4; motif(c, '#4a4a4a'); c.globalAlpha = 1;
    for (const [w, k] of [[20, '#8a8a8a'], [9, '#141414']] as const) { c.strokeStyle = k; c.lineWidth = w; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * q, 0); c.lineTo(i * q, S); c.moveTo(0, i * q); c.lineTo(S, i * q); c.stroke(); } }
  });
  return { color, height };
}

/** sàn pháp trường: ván gỗ lim cũ, đóng đinh, vòng vôi đã phai */
export function planks() {
  const S = 2048, n = 16, q = S / n;
  const lines = (c: CanvasRenderingContext2D, ink: string, w: number) => { // khe ván và đầu nối so le
    const r = rng(3); c.strokeStyle = ink; c.lineWidth = w;
    for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * q, 0); c.lineTo(i * q, S); c.stroke(); for (let y = r() * 700; y < S; y += 620 + r() * 260) { c.beginPath(); c.moveTo(i * q, y); c.lineTo(i * q + q, y); c.stroke(); } }
  };
  const nails = (c: CanvasRenderingContext2D, ink: string) => { c.fillStyle = ink; for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) for (const k of [0.22, 0.78]) { c.beginPath(); c.arc((i + k) * q, 60 + j * 240, 7, 0, 7); c.fill(); } };
  const color = paint(S, S, c => {
    const r = rng(9);
    for (let i = 0; i < n; i++) { c.fillStyle = `hsl(${24 + r() * 8} ${20 + r() * 10}% ${27 + r() * 11}%)`; c.fillRect(i * q, 0, q, S); }
    for (let i = 0; i < 900; i++) { const x = r() * S, y = r() * S; c.strokeStyle = r() > 0.55 ? 'rgba(225,195,155,.13)' : 'rgba(12,6,3,.28)'; c.lineWidth = 1 + r() * 3; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 7, y + 90, x - 7, y + 200, x + 3, y + 180 + r() * 260); c.stroke(); }
    c.globalAlpha = 0.5; c.strokeStyle = '#e8dcc2'; c.lineWidth = 24; c.strokeRect(70, 70, S - 140, S - 140);
    c.lineWidth = 16; c.beginPath(); c.arc(S / 2, S / 2, 500, 0, 7); c.stroke(); c.lineWidth = 6; c.beginPath(); c.arc(S / 2, S / 2, 460, 0, 7); c.stroke();
    // hai thanh đao bắt chéo giữa vòng
    c.fillStyle = '#e8dcc2';
    for (const s of [-1, 1]) { c.save(); c.translate(S / 2, S / 2); c.scale(s, 1); c.rotate(0.78); c.beginPath(); c.moveTo(-20, 130); c.lineTo(-26, -190); c.quadraticCurveTo(-20, -330, 62, -372); c.quadraticCurveTo(74, -190, 30, 130); c.fill(); c.fillRect(-58, 134, 120, 20); c.fillRect(-12, 158, 28, 170); c.beginPath(); c.arc(2, 346, 24, 0, 7); c.fill(); c.restore(); }
    c.globalAlpha = 1; overlay(c, SOFT, S, S, 1.7, 0.6); overlay(c, SOFT, S, S, 5, 0.5); overlay(c, GRIT, S, S, 1.6, 0.45);
    lines(c, 'rgba(10,5,3,.9)', 8); nails(c, 'rgba(20,16,14,.9)');
    const g = c.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S * 0.74); g.addColorStop(0, 'rgba(255,225,190,.1)'); g.addColorStop(1, 'rgba(15,8,6,.45)'); c.fillStyle = g; c.fillRect(0, 0, S, S);
  });
  const height = paint(S / 2, S / 2, c => { c.scale(0.5, 0.5); c.fillStyle = '#aaa'; c.fillRect(0, 0, S, S); overlay(c, GRIT, S, S, 2, 0.5); lines(c, '#777', 20); lines(c, '#111', 9); nails(c, '#eee'); });
  return { color, height };
}

/** một con rồng uốn theo đường cho trước, vẽ phẳng bằng một màu mực */
export function dragon(c: CanvasRenderingContext2D, at: (u: number) => [number, number], fat: number, ink: string, dark: string) {
  const N = 90, p = Array.from({ length: N + 1 }, (_, i) => at(i / N)), dir = (i: number) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(N, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const wide = (i: number) => fat * Math.min(1, 0.55 + (i / N) * 5) * (1 - Math.pow(i / N, 2.5) * 0.92);
  c.save(); c.lineJoin = c.lineCap = 'round'; c.fillStyle = ink; c.strokeStyle = dark;
  for (let i = 3; i < N - 2; i += 2) { const [x, y] = p[i], a = dir(i), w = wide(i); c.beginPath(); c.moveTo(x + Math.cos(a) * w * 0.5, y + Math.sin(a) * w * 0.5); c.lineTo(x + Math.sin(a) * w * 1.35 + Math.cos(a) * w * 0.5, y - Math.cos(a) * w * 1.35 + Math.sin(a) * w * 0.5); c.lineTo(x - Math.cos(a) * w * 0.4, y - Math.sin(a) * w * 0.4); c.fill(); } // vây lưng
  for (const s of [0.24, 0.62]) for (const k of [-1, 1]) { const i = Math.round(s * N), [x, y] = p[i], a = dir(i) + k * 1.9, L = fat * 2.4, X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L; c.save(); c.strokeStyle = ink; c.lineWidth = fat * 0.55; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a - k * 0.7) * L * 0.8, y + Math.sin(a - k * 0.7) * L * 0.8, X, Y); c.stroke(); c.lineWidth = fat * 0.18; for (let j = -2; j <= 2; j++) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a + j * 0.45) * fat, Y + Math.sin(a + j * 0.45) * fat); c.stroke(); } c.restore(); }
  p.forEach(([x, y], i) => { c.beginPath(); c.arc(x, y, wide(i) * 0.62, 0, 7); c.fill(); });
  c.lineWidth = fat * 0.07; p.forEach(([x, y], i) => { if (i % 2) return; const a = dir(i); c.beginPath(); c.arc(x, y, wide(i) * 0.5, a - 1.2, a + 1.2); c.stroke(); }); // vảy
  // đầu: bờm, sừng, râu, mắt
  const [x, y] = p[0], a = dir(0) + Math.PI; c.translate(x, y); c.rotate(a); if (Math.cos(a) < 0) c.scale(1, -1); c.scale(fat, fat);
  for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(0, i * 0.2); c.quadraticCurveTo(-0.9, i * 0.45, -1.7, i * 0.62 - 0.3); c.quadraticCurveTo(-0.7, i * 0.2, 0, i * 0.2 + 0.18); c.fill(); }
  c.beginPath(); c.moveTo(-0.5, -0.65); c.quadraticCurveTo(0.4, -0.9, 0.85, -0.45); c.quadraticCurveTo(1.5, -0.62, 1.7, -0.2); c.lineTo(0.8, 0.02); c.lineTo(1.5, 0.36); c.quadraticCurveTo(0.8, 0.8, -0.4, 0.66); c.fill();
  c.strokeStyle = ink; c.lineWidth = 0.13; for (const k of [0, 0.3]) { c.beginPath(); c.moveTo(0.1 - k, -0.7); c.quadraticCurveTo(-0.3 - k, -1.5, -1 - k, -1.5); c.stroke(); } c.lineWidth = 0.07; for (const k of [-0.3, 0.2]) { c.beginPath(); c.moveTo(1.5, k); c.bezierCurveTo(2.3, k - 0.6, 2.5, k + 0.7, 3.1, k); c.stroke(); }
  c.fillStyle = dark; c.beginPath(); c.arc(0.5, -0.36, 0.15, 0, 7); c.fill(); c.restore();
}
/** mây ngũ sắc cách điệu */
function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  for (const [a, b, r] of [[-1, 0, 0.55], [0, -0.35, 0.75], [1, 0, 0.55]]) { c.beginPath(); c.arc(x + a * s, y + b * s, r * s, Math.PI * 0.9, Math.PI * 2.6); c.stroke(); c.beginPath(); c.arc(x + a * s, y + b * s, r * s * 0.45, Math.PI, Math.PI * 2.7); c.stroke(); }
  c.beginPath(); c.moveTo(x - s * 1.6, y + s * 0.6); c.quadraticCurveTo(x, y + s * 0.2, x + s * 2.4, y + s * 0.6); c.stroke();
}

/** thảm đỏ thêu rồng vàng trong điện */
export function carpet() {
  const S = 2048;
  const art = (c: CanvasRenderingContext2D, ink: string, dark: string) => {
    c.strokeStyle = c.fillStyle = ink; c.lineWidth = 22; c.strokeRect(50, 50, S - 100, S - 100); c.lineWidth = 8; c.strokeRect(232, 232, S - 464, S - 464); c.strokeRect(92, 92, S - 184, S - 184);
    // hồi văn chữ triện quanh viền
    c.lineWidth = 11;
    for (let k = 0; k < 4; k++) { c.save(); c.translate(S / 2, S / 2); c.rotate((k * Math.PI) / 2); for (let i = 0; i < 16; i++) { const x = -S / 2 + 256 + i * 98, y = -S / 2 + 118; c.beginPath(); c.moveTo(x - 6, y + 86); c.lineTo(x - 6, y); c.lineTo(x + 70, y); c.lineTo(x + 70, y + 62); c.lineTo(x + 22, y + 62); c.lineTo(x + 22, y + 30); c.lineTo(x + 46, y + 30); c.stroke(); } c.restore(); }
    c.lineWidth = 9; for (const [x, y, s] of [[420, 420, 60], [1560, 420, 60], [420, 1620, 60], [1560, 1620, 60], [1000, 340, 40], [1000, 1740, 40], [330, 1040, 40], [1650, 1040, 40]]) cloud(c, x, y, s);
    c.lineWidth = 16; c.beginPath(); c.arc(S / 2, S / 2, 570, 0, 7); c.stroke(); c.lineWidth = 6; c.beginPath(); c.arc(S / 2, S / 2, 536, 0, 7); c.stroke();
    // hai rồng chầu mặt trời
    for (const s of [0, Math.PI]) { c.save(); c.translate(S / 2, S / 2); c.rotate(s); dragon(c, u => { const a = -2.75 + u * 3, R = 330 + Math.sin(u * 15) * 62; return [Math.cos(a) * R, Math.sin(a) * R]; }, 52, ink, dark); c.restore(); }
    c.fillStyle = ink; c.beginPath(); c.arc(S / 2, S / 2, 92, 0, 7); c.fill(); for (let i = 0; i < 16; i++) { c.save(); c.translate(S / 2, S / 2); c.rotate((i / 16) * Math.PI * 2); c.beginPath(); c.moveTo(-13, 106); c.quadraticCurveTo(10, 130, -4, 168); c.quadraticCurveTo(26, 134, 15, 106); c.fill(); c.restore(); }
  };
  const color = paint(S, S, c => {
    c.fillStyle = '#8f1a1c'; c.fillRect(0, 0, S, S); c.fillStyle = '#5c0f16'; c.fillRect(92, 92, S - 184, 140); c.fillRect(92, S - 232, S - 184, 140); c.fillRect(92, 92, 140, S - 184); c.fillRect(S - 232, 92, 140, S - 184);
    c.fillStyle = '#741318'; c.beginPath(); c.arc(S / 2, S / 2, 570, 0, 7); c.fill();
    art(c, '#dca437', '#6b1216'); overlay(c, SOFT, S, S, 4, 0.35); overlay(c, GRIT, S, S, 1, 0.45);
  });
  const height = paint(S / 2, S / 2, c => { c.scale(0.5, 0.5); c.fillStyle = '#777'; c.fillRect(0, 0, S, S); overlay(c, GRIT, S, S, 1, 0.8); art(c, '#d0d0d0', '#666'); });
  return { color, height };
}
/** cột sơn son, rồng vàng quấn quanh hai vòng */
export const dragonColumn = () => paint(512, 2048, (c, w, h) => {
  c.fillStyle = '#8c1512'; c.fillRect(0, 0, w, h); overlay(c, SOFT, w, h, 3, 0.35); c.strokeStyle = 'rgba(222,165,60,.75)'; c.lineWidth = 6;
  for (let i = 0; i < 9; i++) cloud(c, 90 + ((i * 197) % 360), 130 + i * 215, 26);
  for (let k = -1; k <= 3; k++) dragon(c, u => [w * (1.9 - u * 2.2) + (k - 1) * w, 220 + u * 1560 + Math.sin(u * 22) * 34], 46, '#e2ac3c', '#6b1a0c');
});
/** trần ô vuông sơn son thếp vàng */
export const coffer = () => paint(256, 256, c => {
  c.fillStyle = '#5e1210'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#23483f'; c.fillRect(26, 26, 204, 204); c.strokeStyle = '#dca437'; c.lineWidth = 7; c.strokeRect(26, 26, 204, 204); c.lineWidth = 4; c.beginPath(); c.arc(128, 128, 72, 0, 7); c.stroke();
  c.fillStyle = '#dca437'; for (let i = 0; i < 8; i++) { c.save(); c.translate(128, 128); c.rotate((i * Math.PI) / 4); c.beginPath(); c.ellipse(0, 36, 12, 26, 0, 0, 7); c.fill(); c.restore(); } overlay(c, SOFT, 256, 256, 1, 0.4);
});
/** gạch nền điện mài bóng */
export const slabs = () => paint(512, 512, c => { const r = rng(61); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = `hsl(${18 + r() * 8} 22% ${23 + ((i + j) % 2) * 8 + r() * 3}%)`; c.fillRect(i * 128, j * 128, 128, 128); } overlay(c, SOFT, 512, 512, 2, 0.4); c.strokeStyle = 'rgba(12,6,4,.8)'; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 512); c.moveTo(0, i * 128); c.lineTo(512, i * 128); c.stroke(); } });
/** cờ đen viền lửa đỏ ở pháp trường */
export const blackFlag = () => paint(256, 256, c => {
  c.fillStyle = '#8c1d16'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#17141a'; c.beginPath(); c.moveTo(0, 26); for (let i = 0; i < 8; i++) { c.lineTo(i * 28 + 14, 40); c.lineTo(i * 28 + 28, 24); } for (let i = 0; i < 8; i++) { c.lineTo(214, 24 + i * 28); c.lineTo(230, 38 + i * 28); } for (let i = 7; i >= 0; i--) { c.lineTo(i * 28 + 14, 216); c.lineTo(i * 28, 232); } c.fill();
  c.strokeStyle = '#ded4c0'; c.lineWidth = 9; c.beginPath(); c.arc(112, 128, 54, 0, 7); c.stroke(); c.lineWidth = 13; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(112 - s * 30, 158); c.lineTo(112 + s * 30, 98); c.stroke(); } overlay(c, SOFT, 256, 256, 1, 0.4);
});

export const stone = (base: string, courses = 4) => paint(512, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); overlay(c, SOFT, w, h, 2, 0.6); overlay(c, GRIT, w, h, 1, 0.5);
  const r = rng(13), ch = h / courses;
  for (let i = 0; i < courses; i++) {
    let x = -r() * 120;
    while (x < w) { const l = 110 + r() * 90; c.strokeStyle = 'rgba(30,18,10,.6)'; c.lineWidth = 5; c.strokeRect(x, i * ch, l, ch); c.strokeStyle = 'rgba(255,240,210,.2)'; c.lineWidth = 2; c.strokeRect(x + 5, i * ch + 5, l - 10, ch - 10); x += l; }
  }
});

/** ngói vảy cá */
export const tiles = () => {
  const draw = (bump: boolean) => paint(512, 512, (c, w) => {
    c.fillStyle = bump ? '#222' : '#5a2114'; c.fillRect(0, 0, w, w);
    const r = rng(17), k = 8, s = w / k;
    for (let j = -1; j <= k; j++) for (let i = -1; i <= k; i++) {
      const x = i * s + (j & 1 ? s / 2 : 0) + s / 2, y = j * s, g = c.createLinearGradient(0, y, 0, y + s * 1.25);
      const l = 28 + ((i * 7 + j * 13 + 80) % 5) * 2.4 + r() * 3;
      g.addColorStop(0, bump ? '#333' : `hsl(12 52% ${l - 12}%)`); g.addColorStop(1, bump ? '#eee' : `hsl(14 56% ${l + 6}%)`);
      c.fillStyle = g; c.strokeStyle = bump ? '#000' : 'rgba(35,10,4,.8)'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(x - s / 2, y); c.lineTo(x - s / 2, y + s * 0.7); c.quadraticCurveTo(x - s * 0.4, y + s * 1.05, x, y + s * 1.25); c.quadraticCurveTo(x + s * 0.4, y + s * 1.05, x + s / 2, y + s * 0.7); c.lineTo(x + s / 2, y); c.fill(); c.stroke();
    }
    if (!bump) overlay(c, SOFT, w, w, 2, 0.45);
  });
  return { color: draw(false), bump: draw(true) };
};

export const wood = (base: string) => paint(256, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); overlay(c, SOFT, w, h, 1.4, 0.5);
  const r = rng(23);
  for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${r() > 0.6 ? '255,190,140' : '20,4,2'},.13)`; c.lineWidth = 1 + r() * 2; const x = r() * w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 8, h * 0.3, x - 8, h * 0.7, x + 3, h); c.stroke(); }
});

/** cửa bức bàn: song gỗ phía trên, ván chạm phía dưới */
export const door = () => paint(512, 768, (c, w, h) => {
  c.fillStyle = '#3a130b'; c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(w / 2, h * 0.35, 20, w / 2, h * 0.35, 330); g.addColorStop(0, '#ffb95a'); g.addColorStop(1, '#7a3411');
  for (let p = 0; p < 4; p++) {
    const x = p * (w / 4) + 10, pw = w / 4 - 20;
    c.fillStyle = g; c.fillRect(x, 24, pw, 400);
    c.strokeStyle = '#421408'; c.lineWidth = 7;
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + (pw * i) / 5, 24); c.lineTo(x + (pw * i) / 5, 424); c.stroke(); }
    for (let i = 1; i < 9; i++) { c.beginPath(); c.moveTo(x, 24 + i * 45); c.lineTo(x + pw, 24 + i * 45); c.stroke(); }
    c.fillStyle = '#6d2415'; c.fillRect(x, 446, pw, 300); c.strokeStyle = '#c08a38'; c.lineWidth = 4; c.strokeRect(x + 9, 458, pw - 18, 276);
    c.beginPath(); c.arc(x + pw / 2, 596, 28, 0, 7); c.moveTo(x + pw / 2, 500); c.lineTo(x + pw / 2 + 36, 596); c.lineTo(x + pw / 2, 692); c.lineTo(x + pw / 2 - 36, 596); c.closePath(); c.stroke();
  }
});

export const plaque = (text = 'VÕ ĐÀI VIỆT', base = '#8e1812', ink = '#f5c84a') => paint(1024, 256, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); overlay(c, SOFT, w, h, 2, 0.4);
  c.strokeStyle = ink; c.lineWidth = 16; c.strokeRect(14, 14, w - 28, h - 28); c.lineWidth = 4; c.strokeRect(34, 34, w - 68, h - 68);
  c.fillStyle = ink; c.font = '118px Bungee, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#3a0805'; c.shadowOffsetY = 6; c.fillText(text, w / 2, h / 2 + 8, w - 110);
});

export const flag = () => paint(256, 256, c => {
  ['#2a7348', '#e9b52a', '#24569e', '#f0e7d2', '#c42d25'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i * 26, i * 26, 256 - i * 52, 256 - i * 52); });
  overlay(c, SOFT, 256, 256, 1, 0.3);
});

export const earth = () => paint(1024, 1024, (c, w, h) => {
  c.fillStyle = '#b08a5e'; c.fillRect(0, 0, w, h); overlay(c, SOFT, w, h, 4, 0.55); overlay(c, GRIT, w, h, 2, 0.5);
  const r = rng(31);
  for (let i = 0; i < 1500; i++) { c.fillStyle = r() > 0.5 ? 'rgba(80,55,30,.3)' : 'rgba(240,215,170,.25)'; c.beginPath(); c.ellipse(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3, r() * 3, 0, 7); c.fill(); }
  for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h; c.strokeStyle = `hsla(${70 + r() * 30} 40% ${26 + r() * 14}% / .55)`; c.lineWidth = 2; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 26, y + (r() - 0.5) * 26); c.stroke(); } }
});

/** cụm lá có nền trong suốt */
export const leaves = () => paint(256, 256, c => {
  const r = rng(37);
  for (let i = 0; i < 46; i++) {
    c.save(); const a = r() * 7, d = Math.sqrt(r()) * 92; c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); c.rotate(r() * 7);
    c.fillStyle = `hsl(${76 + r() * 34} ${38 + r() * 16}% ${24 + r() * 20}%)`; c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(0, -15, 28, 0); c.quadraticCurveTo(0, 15, -26, 0); c.fill();
    c.strokeStyle = 'rgba(230,240,170,.3)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.stroke(); c.restore();
  }
});

/** tia chớp khi trúng đòn */
export const star = () => paint(256, 256, c => {
  c.translate(128, 128); const r = rng(5);
  for (let i = 0; i < 18; i++) {
    c.save(); c.rotate((i / 18) * Math.PI * 2 + r() * 0.2); const l = i % 3 ? 55 + r() * 30 : 122, w = 3 + r() * 7;
    const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -w); c.lineTo(l, 0); c.lineTo(0, w); c.fill(); c.restore();
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-64, -64, 128, 128);
});
export const puff = () => paint(128, 128, c => {
  const r = rng(8);
  for (let i = 0; i < 16; i++) { const x = 64 + (r() - 0.5) * 56, y = 64 + (r() - 0.5) * 56, s = 14 + r() * 18, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
});

/** áo thun đường phố: cổ tròn, chữ PHỐ lớn trước ngực và sau lưng */
export function tee(base: string, ink: string, skin: string, shade: HTMLCanvasElement, [big, small]: [string, string] = ['PHỐ', 'KHÔNG NGÁN AI'], /** in ngược cho người trồng chuối */ flip = false) {
  return paint(1024, 1024, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'multiply'; c.drawImage(shade, 0, 0, w, h); c.globalCompositeOperation = 'source-over';
    c.fillStyle = skin; c.beginPath(); c.ellipse(512, 0, 150, 120, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 26; c.stroke(); c.strokeStyle = ink; c.lineWidth = 5; c.stroke();
    const print = (x: number) => {
      c.save(); if (flip) { c.translate(x, 470); c.rotate(Math.PI); c.translate(-x, -470); }
      c.save(); c.translate(x, 430); c.rotate(-0.07); c.textAlign = 'center'; c.fillStyle = ink; c.font = '128px Bungee, sans-serif'; c.scale(0.8, 1.25); c.fillText(big, 0, 40, 330);
      c.restore(); c.fillStyle = '#e23b2a'; c.fillRect(x - 100, 500, 200, 13); c.fillStyle = ink; c.font = '700 30px "Be Vietnam Pro", sans-serif'; c.textAlign = 'center'; c.fillText(small, x, 556, 330); c.restore();
    };
    print(512); print(0); print(w);
    overlay(c, GRIT, w, h, 1.5, 0.16);
  });
}

/** áo xiếc: ngực và vai để trần, thân áo lấp lánh kim sa, sao và viền vàng */
export const sequins = (dress: string, trim: string, skin: string) => paint(1024, 1024, (c, w, h) => {
  c.fillStyle = skin; c.fillRect(0, 0, w, h);
  // từ trên xuống: vai trần, áo yếm thể thao vảy rồng, hở eo, quần lưng cao
  const top = (x: number) => { const u = Math.abs(x / w - 0.5) * 2; return 268 + 40 * Math.exp(-((u / 0.05) ** 2)) - 30 * Math.exp(-(((u - 0.13) / 0.09) ** 2)) + 60 * u; };
  const hem = (x: number) => 520 + 12 * Math.cos((x / w - 0.5) * 12.566), waist = (x: number) => 672 + 16 * Math.cos((x / w - 0.5) * 12.566);
  c.save(); c.filter = 'blur(5px)'; c.strokeStyle = 'rgba(150,80,50,.35)'; c.lineWidth = 6; c.beginPath(); c.moveTo(512, 545); c.lineTo(512, 640); c.stroke(); c.restore();
  c.save(); c.beginPath(); c.moveTo(0, top(0)); for (let x = 0; x <= w; x += 8) c.lineTo(x, top(x)); for (let x = w; x >= 0; x -= 8) c.lineTo(x, hem(x)); c.closePath();
  c.moveTo(0, waist(0)); for (let x = 0; x <= w; x += 8) c.lineTo(x, waist(x)); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.clip();
  c.fillStyle = dress; c.fillRect(0, 0, w, h);
  for (let j = 0; j < 46; j++) for (let i = 0; i < 34; i++) { const x = (i + (j % 2) / 2) * 32, y = 200 + j * 18; c.strokeStyle = 'rgba(70,0,0,.34)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 16, 0.15, Math.PI - 0.15); c.stroke(); c.strokeStyle = 'rgba(255,215,170,.22)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 3, 14, 0.4, Math.PI - 0.4); c.stroke(); }
  c.restore(); c.strokeStyle = trim; c.lineWidth = 11;
  for (const edge of [top, hem, waist]) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, edge(x)); c.stroke(); }
  c.strokeStyle = dress; c.lineWidth = 20; for (const [x, to] of [[412, 470], [612, 554]]) { c.beginPath(); c.moveTo(x, top(x)); c.lineTo(to, 40); c.stroke(); } // dây yếm vòng qua cổ
});

/** thẻ nhân viên của Anh IT */
export const badgeCard = () => paint(192, 256, (c, w, h) => {
  c.fillStyle = '#f6f7f9'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f6fd0'; c.fillRect(0, 0, w, 52); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 30px "Be Vietnam Pro", sans-serif'; c.fillText('PHÒNG IT', w / 2, 38);
  c.fillStyle = '#cfa07a'; c.beginPath(); c.arc(w / 2, 118, 34, 0, 7); c.fill(); c.fillStyle = '#241a16'; c.beginPath(); c.arc(w / 2, 108, 36, Math.PI, 0); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 5; c.strokeRect(w / 2 - 30, 112, 24, 16); c.strokeRect(w / 2 + 6, 112, 24, 16);
  c.fillStyle = '#22252c'; c.font = '700 34px "Be Vietnam Pro", sans-serif'; c.fillText('ANH IT', w / 2, 200); for (let i = 0; i < 26; i++) c.fillRect(24 + i * 5.6, 216, i % 3 ? 2 : 4, 26);
});

/** quần jean bạc màu, rách gối */
export const jeans = (base: string, skin: string) => paint(512, 1024, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); overlay(c, SOFT, w, h, 2, 0.45); overlay(c, GRIT, w, h, 1, 0.5);
  const fade = c.createRadialGradient(256, 330, 10, 256, 330, 260); fade.addColorStop(0, 'rgba(215,228,245,.5)'); fade.addColorStop(1, 'rgba(215,228,245,0)'); c.fillStyle = fade; c.fillRect(0, 0, w, h);
  const r = rng(12);
  for (const [y, k] of [[512, 1], [300, 0.6], [700, 0.45]]) {
    c.save(); c.translate(256, y); c.fillStyle = skin; c.beginPath(); c.ellipse(0, 0, 74 * k, 30 * k, 0.1, 0, 7); c.fill();
    c.strokeStyle = 'rgba(238,242,248,.95)'; c.lineWidth = 3;
    for (let i = 0; i < 24 * k; i++) { const yy = (r() - 0.5) * 56 * k; c.beginPath(); c.moveTo(-82 * k, yy); c.quadraticCurveTo(0, yy + 8, 82 * k, yy + (r() - 0.5) * 8); c.stroke(); }
    c.restore();
  }
  c.strokeStyle = '#d39a4a'; c.lineWidth = 3; c.setLineDash([9, 6]); for (const x of [122, 134, 378, 390]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
});

/** thân trần vạm vỡ, sau lưng có hình xăm kiểu bùa Thái (hoa văn tự vẽ) */
export const torso = (skin: string, art: 'yantra' | 'wings' | 'plain' = 'yantra') => paint(1024, 1024, (c, w, h) => {
  c.fillStyle = skin; c.fillRect(0, 0, w, h); overlay(c, GRIT, w, h, 1.5, 0.1);
  const Y = (y: number) => ((0.585 - y) / 0.755) * h;
  const blob = (x: number, y: number, rx: number, ry: number, col: string, a: number) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
  const line = (pts: number[][], width: number, a: number) => { c.save(); c.filter = 'blur(5px)'; c.globalAlpha = a; c.strokeStyle = '#5a2412'; c.lineWidth = width; c.lineCap = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.restore(); };
  // ngực, rãnh giữa, sáu múi, xương quai xanh
  for (const s of [-1, 1]) {
    blob(512 + s * 88, Y(0.37), 88, 62, '#ffd9ae', 0.35); line([[512 + s * 14, Y(0.315)], [512 + s * 70, Y(0.298)], [512 + s * 150, Y(0.325)], [512 + s * 178, Y(0.37)]], 11, 0.6);
    blob(512 + s * 98, Y(0.338), 13, 11, '#6d2c1a', 0.95); line([[512 + s * 24, Y(0.475)], [512 + s * 140, Y(0.49)]], 9, 0.45);
    for (const y of [0.265, 0.21, 0.155]) blob(512 + s * 40, Y(y), 38, 30, '#ffd9ae', 0.3);
    line([[512 + s * 88, Y(0.29)], [512 + s * 84, Y(0.17)], [512 + s * 52, Y(0.06)]], 9, 0.45);
    for (const i of [0, 1, 2]) line([[512 + s * (168 - i * 12), Y(0.27 - i * 0.035)], [512 + s * (128 - i * 10), Y(0.25 - i * 0.035)]], 7, 0.35);
  }
  line([[512, Y(0.42)], [512, Y(0.08)]], 10, 0.55); for (const y of [0.24, 0.185, 0.13]) line([[448, Y(y)], [576, Y(y)]], 7, 0.45); blob(512, Y(0.105), 9, 11, '#4a1c10', 0.9);
  if (art === 'wings') return wings(c, w, Y);
  if (art === 'plain') { // cơ bắp cuồn cuộn: khắc sâu thêm ngực, múi bụng, xô, sống lưng
    for (const s of [-1, 1]) { line([[512 + s * 8, Y(0.31)], [512 + s * 75, Y(0.285)], [512 + s * 165, Y(0.33)]], 14, 0.7); for (const X of [0, w]) { line([[X + s * 40, Y(0.4)], [X + s * 130, Y(0.33)], [X + s * 60, Y(0.2)]], 11, 0.6); blob(X + s * 80, Y(0.39), 60, 44, '#ffd9ae', 0.35); } }
    for (const X of [0, w]) line([[X, Y(0.5)], [X, Y(0.02)]], 16, 0.6); for (const y of [0.24, 0.185, 0.13]) line([[430, Y(y)], [594, Y(y)]], 10, 0.6); line([[512, Y(0.42)], [512, Y(0.06)]], 12, 0.6);
    return;
  }
  // lưng: tháp nhiều tầng, vòng tròn và các hàng chữ cách điệu
  for (const X of [0, w]) {
    line([[X, Y(0.46)], [X, Y(0.1)]], 12, 0.4);
    c.strokeStyle = c.fillStyle = 'rgba(24,34,52,.82)'; c.lineWidth = 4;
    for (const [k, y] of [[-2, 0.36], [-1, 0.39], [0, 0.42], [1, 0.39], [2, 0.36]]) { const x = X + k * 40; for (let i = 0; i < 5; i++) { const r = 17 - i * 3; c.beginPath(); c.ellipse(x, Y(y) - i * 12, r, 7, 0, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(x, Y(y) - 58); c.lineTo(x, Y(y) - 82); c.stroke(); }
    for (let r = 0; r < 4; r++) for (let i = -5; i <= 5; i++) { const x = X + i * 18, y = Y(0.32) + r * 24; c.beginPath(); c.arc(x, y, 5, (i * 7 + r) % 6, ((i * 7 + r) % 6) + 4.4); c.lineTo(x + 6, y + 8); c.stroke(); }
    for (const r of [44, 34, 14]) { c.beginPath(); c.arc(X, Y(0.2), r, 0, 7); c.stroke(); } for (let i = 0; i < 8; i++) { const a = i * 0.785; c.beginPath(); c.moveTo(X + Math.cos(a) * 14, Y(0.2) + Math.sin(a) * 14); c.lineTo(X + Math.cos(a) * 44, Y(0.2) + Math.sin(a) * 44); c.stroke(); }
  }
});

const INK = '#22303a';
/** cụm mây xoắn, một nét quen của hình xăm phương Đông */
function swirl(c: CanvasRenderingContext2D, x: number, y: number, r: number, dir: number, sy = 1) {
  c.save(); c.translate(x, y); c.scale(dir, sy);
  c.beginPath(); for (let i = 0; i <= 34; i++) { const a = i * 0.32, d = r * (1 - i / 38); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.stroke();
  c.beginPath(); c.moveTo(r, 0); c.quadraticCurveTo(r * 1.5, r * 0.9, r * 2.3, r * 0.75); c.quadraticCurveTo(r * 1.5, r * 1.5, r * 0.2, r * 1.02); c.fill();
  c.restore();
}
/** đại bàng xòe cánh kín ngực, mây xoắn ở bụng và lưng (họa tiết tự vẽ) */
function wings(c: CanvasRenderingContext2D, w: number, Y: (y: number) => number) {
  c.save(); c.strokeStyle = c.fillStyle = INK; c.lineCap = c.lineJoin = 'round';
  const feather = (x: number, y: number, a: number, len: number, wide: number, alpha: number) => {
    c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = alpha;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -wide, len, 0); c.quadraticCurveTo(len * 0.5, wide, 0, 0); c.fill();
    c.globalAlpha = 0.85; c.lineWidth = 2.5; c.stroke(); c.strokeStyle = 'rgba(225,190,160,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(len * 0.12, 0); c.lineTo(len * 0.92, 0); c.stroke(); c.restore();
  };
  const bird = (X: number) => {
    for (const s of [-1, 1]) {
      c.save(); c.translate(X, 0); c.scale(s, 1);
      // ba lớp lông, từ dài ở dưới tới ngắn sát vai
      for (const [n, len, wide, drop, al] of [[11, 150, 15, 0, 0.5], [10, 100, 13, -8, 0.62], [9, 58, 11, -16, 0.75]] as const)
        for (let i = 0; i < n; i++) { const u = i / (n - 1); feather(26 + u * 165, Y(0.345 + 0.115 * Math.sin(u * 1.75)) + drop, 1.45 - u * 1.15, len * (0.8 + 0.35 * u), wide, al); }
      c.globalAlpha = 0.85; c.lineWidth = 11; c.beginPath(); for (let i = 0; i <= 20; i++) { const u = i / 20; c.lineTo(20 + u * 178, Y(0.352 + 0.115 * Math.sin(u * 1.75)) - 20); } c.stroke();
      c.restore();
    }
    // mình, đầu quay ngang, đuôi xòe xuống bụng
    c.globalAlpha = 0.78; c.beginPath(); c.ellipse(X, Y(0.315), 27, 68, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(X - 4, Y(0.378), 20, 0, 7); c.fill(); c.beginPath(); c.moveTo(X - 18, Y(0.392)); c.quadraticCurveTo(X - 50, Y(0.385), X - 44, Y(0.358)); c.quadraticCurveTo(X - 32, Y(0.368), X - 14, Y(0.366)); c.fill();
    c.fillStyle = '#d8b48e'; c.beginPath(); c.arc(X - 11, Y(0.383), 4, 0, 7); c.fill(); c.fillStyle = INK;
    c.strokeStyle = 'rgba(225,190,160,.5)'; c.lineWidth = 3; for (let r = 0; r < 5; r++) for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(X + i * 15, Y(0.35 - r * 0.018), 8, 0.2, 2.9); c.stroke(); } c.strokeStyle = INK;
    for (let i = -3; i <= 3; i++) feather(X + i * 5, Y(0.275), Math.PI / 2 - i * 0.2, 118 - Math.abs(i) * 10, 12, 0.6);
  };
  bird(512);
  for (const X of [0, w]) bird(X);
  c.globalAlpha = 0.72; c.lineWidth = 6;
  for (const X of [0, 512, w]) for (const s of [-1, 1]) for (const [x, y, r] of [[84, 0.215, 27], [44, 0.13, 25], [104, 0.14, 27], [150, 0.2, 27], [168, 0.125, 26], [212, 0.2, 26], [222, 0.12, 25], [216, 0.275, 25], [60, 0.065, 24], [128, 0.065, 25], [196, 0.062, 25]]) swirl(c, X + s * x, Y(y), r, s, 1.4);
  c.restore();
}
/** cánh tay xăm kín từ vai tới cổ tay: mây xoắn, sóng, hoa cúc */
export const sleeve = (skin: string) => paint(512, 1024, (c, w, h) => {
  c.fillStyle = skin; c.fillRect(0, 0, w, h); overlay(c, GRIT, w, h, 1.5, 0.1);
  c.strokeStyle = c.fillStyle = INK; c.lineCap = 'round';
  c.globalAlpha = 0.3; c.fillRect(0, 0, w, h - 150); c.globalAlpha = 0.78; c.lineWidth = 6;
  const r = rng(41);
  for (let y = 34, row = 0; y < 850; y += 66, row++) for (let x = (row & 1) * 46; x <= w; x += 92) swirl(c, x, y, 25 + r() * 8, r() > 0.5 ? 1 : -1, 1.25);
  for (const [X, Y0] of [[128, 230], [390, 420], [150, 620], [400, 790]]) for (const X1 of [X - w, X, X + w]) {
    c.globalAlpha = 1; c.fillStyle = skin; c.beginPath(); c.ellipse(X1, Y0, 56, 68, 0, 0, 7); c.fill(); c.globalAlpha = 0.8; c.fillStyle = INK; c.lineWidth = 3;
    for (const [n, a, b] of [[14, 36, 16], [10, 20, 12]]) for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832; c.beginPath(); c.ellipse(X1 + Math.cos(t) * a, Y0 + Math.sin(t) * a * 1.25, b, 6, Math.atan2(Math.sin(t) * 1.25, Math.cos(t)), 0, 7); c.stroke(); }
    c.beginPath(); c.arc(X1, Y0, 9, 0, 7); c.fill();
  }
  c.globalAlpha = 0.8; c.lineWidth = 7; for (const y of [872, 888]) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin((x / w) * 6.2832 * 6) * 6); c.stroke(); }
});

/** cạp quần đấu bằng sa tanh, chữ MUAY THAI phía trước */
export const waistband = (base: string, trim: string) => paint(1024, 256, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = trim; c.fillRect(0, 0, w, 112);
  c.fillStyle = base; c.font = '58px Bungee, sans-serif'; c.textAlign = 'center'; for (const x of [0, 512, w]) c.fillText('MUAY THAI', x, 78);
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3; for (const y of [8, 104]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
});
/** ống quần đấu: sọc viền và ngọn lửa bên hông */
export const trunks = (base: string, trim: string) => paint(1024, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = trim; c.fillRect(0, h - 44, w, 26);
  for (const X of [256, 768]) for (const [k, a] of [[1, 1], [0.6, 0]]) { c.fillStyle = a ? trim : base; c.beginPath(); c.moveTo(X - 70 * k, h - 44); c.quadraticCurveTo(X - 80 * k, h - 190 * k, X - 20 * k, h - 330 * k); c.quadraticCurveTo(X - 26 * k, h - 220 * k, X + 14 * k, h - 230 * k); c.quadraticCurveTo(X + 20 * k, h - 300 * k, X + 46 * k, h - 340 * k); c.quadraticCurveTo(X + 90 * k, h - 180 * k, X + 70 * k, h - 44); c.fill(); }
});

/** cánh tay xăm kín: vảy, sóng và hoa */
export const tattoo = (skin: string) => paint(512, 512, (c, w, h) => {
  c.fillStyle = skin; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.72; c.strokeStyle = '#1f3040'; c.fillStyle = '#1f3040'; c.lineWidth = 5;
  for (let y = 40; y < 330; y += 26) for (let x = (y / 26) & 1 ? 0 : 18; x < w; x += 36) { c.beginPath(); c.arc(x, y, 18, 0, Math.PI); c.stroke(); }
  for (const y of [350, 372]) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / 20) * 8); c.stroke(); }
  for (const [x, y] of [[130, 150], [330, 240], [450, 100], [250, 60]]) {
    c.fillStyle = '#a5362c'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x + Math.cos(i * 1.047) * 24, y + Math.sin(i * 1.047) * 24, 21, 13, i * 1.047, 0, 7); c.fill(); }
    c.fillStyle = '#e0b04a'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill();
  }
});
