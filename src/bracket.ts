/** Vẽ nhánh đấu và lời nhắn cho người chơi từ dữ liệu giải mà máy chủ gửi về. Tên do người chơi đặt nên luôn phải qua esc(). */
import type { CupView } from '../server/cup';
import { cleanName } from './name';
import { CHARS, type CharId } from './sim/chars';

export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const ROUNDS = { 4: ['Bán kết', 'Chung kết'], 8: ['Tứ kết', 'Bán kết', 'Chung kết'] };
export const nameIn = (c: CupView, slot: number | null) => (slot !== null && slot >= 0 && c.slots[slot] ? cleanName(c.slots[slot]!.name) || 'Khách' : '');
const charName = (id: string) => CHARS[id as CharId]?.name ?? '';
/** các trận của từng vòng: [đầu, cuối) */
export function rounds(size: 4 | 8) { const out: [number, number][] = []; for (let at = 0, n = size / 2; n >= 1; at += n, n /= 2) out.push([at, at + n]); return out; }
export const roundOf = (size: 4 | 8, g: number) => ROUNDS[size][rounds(size).findIndex(([, end]) => g < end)];
/** trận đang dở của mình, -1 là không có */
export const myGame = (c: CupView) => (c.you === null ? -1 : c.games.findIndex(g => g.st !== 'done' && g.p.includes(c.you)));
export const champion = (c: CupView) => { const g = c.games[c.games.length - 1]; return g.st === 'done' && g.win !== null && g.win >= 0 ? g.p[g.win] : null; };
/** còn trong giải, bỏ đi là bị xử thua */
export const alive = (c: CupView) => c.stage === 'run' && myGame(c) >= 0;

function row(c: CupView, gi: number, side: 0 | 1) {
  const g = c.games[gi], slot = g.p[side], s = slot !== null && slot >= 0 ? c.slots[slot] : null, first = gi < c.size / 2;
  if (!s) {
    if (c.stage === 'open' && first && slot !== null) return c.you !== null ? `<button class="seat free" data-slot="${slot}">Ô trống<i>ngồi đây</i></button>` : '<p class="seat empty">Ô trống</p>';
    return `<p class="seat empty">${slot === null || c.stage === 'open' ? (first ? 'Ô trống' : '…') : 'Không có ai'}</p>`;
  }
  const won = g.st === 'done' && g.win === side, lost = g.st === 'done' && !won, off = !s.on && g.st !== 'done';
  const tail = g.score ? String(g.score[side]) : off ? (s.out ? 'đã bỏ giải' : 'mất mạng') : g.st === 'call' && g.ok[side] ? 'sẵn sàng' : c.stage === 'open' && c.host === slot ? 'chủ giải' : '';
  return `<p class="seat${won ? ' won' : ''}${lost ? ' lost' : ''}${slot === c.you ? ' you' : ''}${off ? ' off' : ''}"><b>${esc(nameIn(c, slot))}</b><i>${tail || esc(charName(s.char))}</i></p>`;
}
export function bracketHtml(c: CupView) {
  const cols = rounds(c.size).map(([from, to], r) => `<section><h3>${ROUNDS[c.size][r]}</h3><div class="games">${c.games.slice(from, to).map((g, k) => {
    const what = g.st === 'live' ? 'Đang đấu' : g.st === 'call' ? 'Sắp vào trận' : g.how === 'walk' ? 'Đối thủ bỏ cuộc' : g.how === 'bye' && g.win !== null && g.win >= 0 ? 'Được vào thẳng' : '';
    return `<div class="game ${g.st}">${row(c, from + k, 0)}${row(c, from + k, 1)}<small>${what}</small></div>`;
  }).join('')}</div></section>`).join('');
  return `<div class="bracket n${c.size}">${cols}</div>`;
}
/** lời nhắn cho riêng mình; past là số mili giây từ lúc nhận dữ liệu */
export function statusText(c: CupView, past: number): string {
  const n = c.slots.filter(s => s).length, sec = (ms: number) => Math.max(0, Math.ceil((ms - past) / 1000));
  if (c.stage === 'open') {
    if (c.go !== null) return `Đủ người rồi! Bắt đầu sau ${sec(c.go)} giây.`;
    return `Đã có ${n}/${c.size} người. ${c.host === c.you ? 'Đủ người thì tự bắt đầu, hoặc bạn bắt đầu sớm.' : 'Đủ người là bắt đầu.'}`;
  }
  if (c.stage === 'done') { const w = champion(c); return w === null ? 'Giải kết thúc mà không có ai vô địch.' : w === c.you ? 'Bạn đã thắng cả giải!' : 'Giải đã kết thúc.'; }
  if (c.you === null) return 'Giải đã bắt đầu, bạn đang xem nhánh đấu.';
  const i = myGame(c), g = c.games[i];
  if (!g) { const last = c.games.reduce((a, x, k) => (x.p.includes(c.you) ? k : a), 0); return `Bạn dừng bước ở vòng ${roundOf(c.size, last)}. Ở lại xem ai vô địch nhé.`; }
  const side = g.p[0] === c.you ? 0 : 1, foe = g.p[1 - side];
  if (g.st === 'wait') return `Bạn đã vào vòng ${roundOf(c.size, i)}! Chờ đối thủ từ trận bên kia.`;
  if (g.st === 'live') return g.claim[side] !== null ? 'Đang chờ đối thủ xác nhận kết quả…' : 'Đang vào trận…';
  if (sec(g.left) > 0) return `${g.redo ? 'Trận vừa rồi bị hỏng, đấu lại với' : `Vòng ${roundOf(c.size, i)}: bạn gặp`} ${nameIn(c, foe)}. Vào đấu sau ${sec(g.left)} giây.`;
  return `Đang chờ ${nameIn(c, foe)} nối lại. Vắng quá lâu thì bạn được đi tiếp.`;
}
