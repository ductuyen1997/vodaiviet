import { NO_INPUT, type Input } from './sim/sim';

/** Nút Thiền bấm hộ ↓ ↓ giữ: thả (lỡ cần đang kéo xuống), xuống, thả, xuống lại. Đếm theo bước của trận nên máy nhanh hay chậm đều ra. */
export class Sit {
  private t = -1; private held = false;
  press() { this.held = true; if (this.t < 0) this.t = 0; }
  lift() { this.held = false; }
  clear() { this.t = -1; this.held = false; }
  /** null: không can thiệp; true, false: phím xuống đang giữ hay thả */
  get down(): boolean | null { return this.t < 0 ? null : this.t >= 9 || this.t >= 3 && this.t < 6; }
  /** hết một bước của trận; zen: đã ngồi thiền chưa. Còn giữ nút mà chưa ngồi được (đang dính đòn, đang ra đòn) thì bấm lại */
  tick(zen: boolean) {
    if (this.t < 0) return;
    this.t++;
    if (!this.held && this.t > 23) this.t = -1; // chạm nhanh cũng ngồi xuống rồi đứng lên, không thành bước ngang
    else if (this.t > 33) this.t = zen ? 33 : 0;
  }
}

/**
 * Ngón cái lệch khỏi tâm cần bao nhiêu thì ra hướng nào. Tâm đứng yên để chạm hai lần vào mép phải vẫn ra → →.
 * Lên chỉ dùng để bước ngang nên không trộn với trái phải; xuống thì có hướng chéo (↘ P).
 */
export function stick(dx: number, dy: number, dead: number): Input {
  const i = { ...NO_INPUT };
  if (Math.hypot(dx, dy) < dead) return i;
  const a = (Math.atan2(dy, dx) * 180) / Math.PI, up = a > -125 && a < -55;
  i.u = up; i.d = a > 25 && a < 155;
  if (!up) { i.r = Math.abs(a) < 65; i.l = Math.abs(a) > 115; }
  return i;
}
