/** Phím ảo cho điện thoại và máy tính bảng: cần hướng bên trái, nút đánh bên phải. */
import { NO_INPUT, type Input } from './sim/sim';
import { Sit, stick } from './stick';

const el = document.querySelector<HTMLElement>('#pad')!, base = el.querySelector<HTMLElement>('#stick')!, knob = base.querySelector<HTMLElement>('i')!, btns = [...el.querySelectorAll<HTMLElement>('#btns b')];
/** mỗi ngón đang giữ gì: cần hướng hoặc một nút */
const fingers = new Map<number, { dir: true; now: Input } | { dir: false; b: HTMLElement | null }>();
/** chạm rồi nhấc giữa hai khung vẫn được tính một lần */
const tapped: Input = { ...NO_INPUT };

function aim(e: PointerEvent): Input {
  const r = base.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - r.left - R, dy = e.clientY - r.top - R, far = Math.max(1, Math.hypot(dx, dy) / (R * 0.62));
  knob.style.translate = `${dx / far}px ${dy / far}px`;
  return stick(dx, dy, R * 0.24);
}
/** nút gần ngón tay nhất, chạm hơi trượt ra ngoài vẫn nhận */
function near(e: PointerEvent) {
  let best: HTMLElement | null = null, d = Infinity;
  for (const b of btns) { const r = b.getBoundingClientRect(), q = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (q < r.width * 0.85 && q < d) { d = q; best = b; } }
  return best;
}
const sit = new Sit(); let zen = false;
/** mỗi khung hình: người chơi đang ngồi thiền chưa, và võ sĩ này có chiêu K+G không */
export function touchState(z: boolean, kg: boolean) { zen = z; document.body.classList.toggle('nokg', !kg); }
const latch = (i: Partial<Input>) => { for (const k in i) if (i[k as keyof Input]) tapped[k as keyof Input] = true; };
const keysOf = (b: HTMLElement | null): Partial<Input> => (b?.dataset.k === 'z' || b?.dataset.k === 'kg' && document.body.classList.contains('nokg') ? {} : Object.fromEntries([...(b?.dataset.k ?? '')].map(c => [c, true])));
/** ngón nào còn đè nút Thiền thì còn ngồi */
const settle = () => { [...fingers.values()].some(f => !f.dir && f.b?.dataset.k === 'z') ? sit.press() : sit.lift(); };
const paint = () => { const held = [...fingers.values()].map(f => (f.dir ? null : f.b)); btns.forEach(b => b.classList.toggle('on', held.includes(b))); settle(); };

function press(e: PointerEvent) {
  const dir = e.clientX < innerWidth / 2;
  if (dir && [...fingers.values()].some(f => f.dir)) return;
  el.setPointerCapture(e.pointerId);
  if (dir) { const now = aim(e); fingers.set(e.pointerId, { dir, now }); latch(now); } else { const b = near(e); fingers.set(e.pointerId, { dir, b }); latch(keysOf(b)); }
  paint();
}
function slide(e: PointerEvent) {
  const f = fingers.get(e.pointerId); if (!f) return;
  if (f.dir) { f.now = aim(e); return; }
  const b = near(e); if (b !== f.b) { f.b = b; latch(keysOf(b)); paint(); }
}
function lift(e: PointerEvent) { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.dir) knob.style.translate = ''; paint(); }
el.addEventListener('pointerdown', press); el.addEventListener('pointermove', slide);
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, lift);
// chặn phóng to, bôi đen, kính lúp của iPhone khi bấm dồn dập
el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
el.addEventListener('contextmenu', e => e.preventDefault());

export function touchInput(): Input {
  const i = { ...tapped };
  for (const f of fingers.values()) { const on: Partial<Input> = f.dir ? f.now : keysOf(f.b); for (const k in on) if (on[k as keyof Input]) i[k as keyof Input] = true; }
  if (sit.down !== null) { i.d = sit.down; i.u = i.l = i.r = false; }
  return i;
}
export const touchTick = () => { Object.assign(tapped, NO_INPUT); sit.tick(zen); };
export function touchClear() { fingers.clear(); sit.clear(); touchTick(); knob.style.translate = ''; paint(); }

// ---------- đang chơi bằng cảm ứng hay bằng phím ----------
/** máy chỉ có màn hình cảm ứng: điện thoại, máy tính bảng */
export const phone = matchMedia('(hover: none) and (pointer: coarse)').matches;
export const onTouch = () => document.body.classList.contains('touch');
export const setTouch = (v: boolean) => { document.body.classList.toggle('touch', v); };
setTouch(phone);
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouch(true); }, true);

/** toàn màn hình và xoay ngang; iPhone không cho trang web làm việc này */
export const canFull = () => !!document.fullscreenEnabled;
export async function toggleFull() {
  try {
    if (document.fullscreenElement) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape');
  } catch { /* máy không cho thì thôi */ }
}
