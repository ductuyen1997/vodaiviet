/**
 * Lượng giác cho luật trận đấu. Math.sin, Math.cos… được phép lệch nhau ở chữ số cuối giữa các trình duyệt, đủ làm hai máy chơi online ra hai trận khác nhau.
 * Ở đây chỉ dùng + − × ÷ và căn bậc hai, những phép mà chuẩn IEEE 754 bắt buộc mọi máy cho cùng kết quả. Công thức theo fdlibm.
 */
const H = Math.PI / 2, H1 = 1.57079632673412561417, H2 = 6.07710050650619224932e-11;
const ksin = (x: number) => { const z = x * x; return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); };
const kcos = (x: number) => { const z = x * x; return 1 - (z / 2 - z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))))); };
const turn = (x: number, shift: number) => {
  const n = Math.round(x / H), r = x - n * H1 - n * H2;
  switch ((((n + shift) % 4) + 4) % 4) { case 0: return ksin(r); case 1: return kcos(r); case 2: return -ksin(r); default: return -kcos(r); }
};
const T = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
function atan(x: number): number {
  if (x < 0) return -atan(-x);
  let base = 0;
  if (x >= 39 / 16) { base = H; x = -1 / x; }
  else if (x >= 19 / 16) { base = 9.82793723247329054082e-1; x = (x - 1.5) / (1 + 1.5 * x); }
  else if (x >= 11 / 16) { base = H / 2; x = (x - 1) / (x + 1); }
  else if (x >= 7 / 16) { base = 4.63647609000806093515e-1; x = (2 * x - 1) / (2 + x); }
  const z = x * x; let s = 0;
  for (let i = T.length - 1; i >= 0; i--) s = s * z + T[i];
  return base + (x - x * z * s);
}
export const Exact = {
  sin: (x: number) => turn(x, 0),
  cos: (x: number) => turn(x, 1),
  atan2(y: number, x: number) {
    if (x === 0) return y > 0 ? H : y < 0 ? -H : 0;
    const a = atan(y / x);
    return x > 0 ? a : y >= 0 ? a + Math.PI : a - Math.PI;
  },
  hypot: (x: number, y: number) => Math.sqrt(x * x + y * y),
  /** lũy thừa với số mũ nguyên không âm */
  pow(x: number, n: number) { let r = 1; for (let i = 0; i < n; i++) r *= x; return r; },
};
