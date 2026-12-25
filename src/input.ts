import type { Keys } from './keys';
import type { Input } from './sim/sim';
import { touchClear, touchInput, touchTick } from './touch';

const down = new Set<string>();
/** phím bấm rồi thả nhanh giữa hai khung hình vẫn được tính một lần */
const tapped = new Set<string>();

/** onKey trả về true nếu trình đơn đã xử lý; inGame cho biết phím này đang dùng trong trận */
export function listen(onKey: (code: string) => boolean, inGame: (code: string) => boolean) {
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // đang gõ vào ô chữ thì chữ là chữ, không phải phím chơi
    if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return;
    if (!e.repeat && onKey(e.code)) { e.preventDefault(); return; }
    down.add(e.code); tapped.add(e.code);
    if (e.code.startsWith('Arrow') || inGame(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => down.delete(e.code));
  addEventListener('blur', clearInput);
}
export const endFrame = () => { tapped.clear(); touchTick(); };
export const clearInput = () => { down.clear(); tapped.clear(); touchClear(); };

export function readInput(keys: Keys, pad: number): Input {
  const on = (k: keyof Input) => keys[k].some(c => down.has(c) || tapped.has(c));
  const i: Input = { u: on('u'), d: on('d'), l: on('l'), r: on('r'), p: on('p'), k: on('k'), g: on('g') };
  if (pad === 0) { const t = touchInput(); for (const k in t) i[k as keyof Input] ||= t[k as keyof Input]; }
  const gp = navigator.getGamepads?.()[pad];
  if (gp) {
    const b = (n: number) => !!gp.buttons[n]?.pressed, x = gp.axes[0] ?? 0, y = gp.axes[1] ?? 0;
    i.l ||= b(14) || x < -0.5; i.r ||= b(15) || x > 0.5; i.u ||= b(12) || y < -0.5; i.d ||= b(13) || y > 0.5;
    i.p ||= b(2) || b(3); i.k ||= b(1) || b(3); i.g ||= b(0) || b(7);
  }
  return i;
}
