/** Bộ phím của người chơi: mặc định, đổi phím, lưu lại trên trình duyệt. */
import type { Input } from './sim/sim';

export type Action = keyof Input;
export type Keys = Record<Action, string[]>;
export type Profile = 'solo' | 'p1' | 'p2';
export type Bindings = Record<Profile, Keys>;

export const PROFILES: [Profile, string][] = [['solo', 'Một người'], ['p1', 'Người 1'], ['p2', 'Người 2']];
export const ACTIONS: [Action, string][] = [
  ['u', '↑ Bước ngang'], ['d', '↓ Ngồi'], ['l', '← Sang trái'], ['r', '→ Sang phải'], ['p', 'Đấm (P)'], ['k', 'Đá (K)'], ['g', 'Thủ (G)'],
];
/** phím dành riêng cho trình đơn và tắt tiếng */
export const RESERVED = ['Escape', 'KeyM'];
const STORE = 'vo-dai-viet:keys';

export function defaults(): Bindings {
  const wasd = () => ({ u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'] });
  return {
    solo: { ...wasd(), p: ['KeyJ', 'KeyF'], k: ['KeyK', 'KeyG'], g: ['KeyL', 'KeyH'] },
    p1: { ...wasd(), p: ['KeyF'], k: ['KeyG'], g: ['KeyH'] },
    p2: { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], p: ['KeyJ', 'Numpad1'], k: ['KeyK', 'Numpad2'], g: ['KeyL', 'Numpad3'] },
  };
}

/**
 * Gán một phím mới. Nếu phím đang dùng cho việc khác thì hai bên đổi phím cho nhau.
 * Người 1 và Người 2 chơi chung bàn phím nên không được trùng phím; "Một người" thì độc lập.
 */
export function rebind(b: Bindings, profile: Profile, action: Action, code: string): Bindings {
  if (RESERVED.includes(code)) return b;
  const next = structuredClone(b), old = b[profile][action][0];
  next[profile][action] = [code];
  for (const pr of profile === 'solo' ? ['solo'] as const : ['p1', 'p2'] as const) for (const [a] of ACTIONS) {
    if ((pr === profile && a === action) || !next[pr][a].includes(code)) continue;
    const rest = next[pr][a].filter(c => c !== code);
    next[pr][a] = rest.length ? rest : [old];
  }
  return next;
}

/** dữ liệu lưu có thể cũ hoặc hỏng: chỉ nhận khi đủ mọi phím */
export function parse(raw: string | null): Bindings {
  try {
    const v = JSON.parse(raw ?? '');
    const ok = PROFILES.every(([p]) => ACTIONS.every(([a]) => {
      const k = v[p][a];
      return Array.isArray(k) && k.length > 0 && k.every(c => typeof c === 'string' && !RESERVED.includes(c));
    }));
    if (ok) return v;
  } catch { /* chưa lưu hoặc hỏng */ }
  return defaults();
}
export function load(): Bindings {
  try { return parse(localStorage.getItem(STORE)); } catch { return defaults(); }
}
export function save(b: Bindings) {
  try { localStorage.setItem(STORE, JSON.stringify(b)); } catch { /* chế độ riêng tư: chỉ giữ trong phiên này */ }
}

const NAMES: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', Enter: 'Enter', Semicolon: ';', Quote: "'",
  Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
  ShiftLeft: 'Shift trái', ShiftRight: 'Shift phải',
};
export const keyName = (c: string) => NAMES[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Số ');
export const keyNames = (cs: string[]) => cs.map(keyName).join(' / ');
