import { NO_INPUT, type Input } from './sim/sim';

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
