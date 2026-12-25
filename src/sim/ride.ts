/** Đường chạy của chiếc xe trong tuyệt chiêu "Gọi Exciter". Thuần tính toán, cùng đầu vào cho cùng kết quả. */
import { Exact } from './exact';

export type Pt = [number, number];
export interface Track { pts: Pt[]; at: number[]; len: number }

/** mặt đất ngoài võ đài thấp hơn sàn đấu */
export const GROUND = -1.05;
export const LAP_R = 13;
export const RIDE = { call: 34, arrive: 75, mount: 30, horn: 60, top: 0.38, charge: 0.32, dismount: 28 };

/** nối các điểm thành đường cong mượt rồi đo độ dài để chạy đều */
export function track(p: Pt[]): Track {
  const pts: Pt[] = [], q = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)], n = Math.max(2, Math.ceil(Exact.hypot(c[0] - b[0], c[1] - b[1]) / 0.2));
    for (let s = 0; s < n; s++) {
      const t = s / n, f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      pts.push([f(0), f(1)]);
    }
  }
  pts.push(p[p.length - 1]);
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Exact.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, len: at[at.length - 1] };
}

export function along(t: Track, s: number) {
  s = Math.max(0, Math.min(t.len, s));
  let lo = 0, hi = t.at.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t.at[m] <= s) lo = m; else hi = m; }
  const [a, b] = [t.pts[lo], t.pts[hi]], u = (s - t.at[lo]) / (t.at[hi] - t.at[lo] || 1);
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, h: Exact.atan2(b[0] - a[0], b[1] - a[1]) };
}

/** từ cổng làng (phía +z) vào tới cạnh người gọi */
export const arriveTrack = (x: number, z: number) => track([[0, 19], [0, 12], [0, 7], [x * 0.5, (z + 5.5) / 2 + 0.6], [x, z]]);

/** quay đầu trên đài, ra lối cổng, chạy vòng ngoài khán đài tới góc end (radian) */
export function lapTrack(x: number, z: number, end: number): Track {
  const s = x > 0 ? -1 : 1, start = (75 * Math.PI) / 180, p: Pt[] = [[x, z], [x + s * 0.8, z - 0.7], [x + s * 1.7, z - 0.1], [(x + s * 1.7) * 0.4, Math.max(3.4, z + 1)], [0, 6.4], [0, 11], [1.1, 12.7]];
  let sweep = (((start - end) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  if (sweep < (300 * Math.PI) / 180) sweep += 2 * Math.PI;
  const n = Math.ceil(sweep / 0.22);
  for (let i = 0; i <= n; i++) { const a = start - (sweep * i) / n; p.push([Exact.cos(a) * LAP_R, Exact.sin(a) * LAP_R]); }
  return track(p);
}

const smooth = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
/** độ cao bánh xe khi lên/xuống đài ở lối cổng */
export function stepHeight(x: number, z: number, ring: number) {
  const u = (1.5 - (Math.max(Math.abs(x), Math.abs(z)) - ring)) / 1.7;
  return u <= 0 ? GROUND : u >= 1 ? 0 : GROUND * (1 - smooth(u)) + 0.5 * Exact.sin(Math.PI * u);
}
/** cú bay qua đầu khán giả giữa hai mốc quãng đường */
export function leap(s: number, from: number, to: number, y0: number, y1: number) {
  const u = Math.max(0, Math.min(1, (s - from) / (to - from)));
  return y0 + (y1 - y0) * u + 4 * 2.6 * u * (1 - u);
}
