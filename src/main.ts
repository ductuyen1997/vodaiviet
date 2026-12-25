import '@fontsource/bungee/latin-400.css';
import '@fontsource/bungee/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/latin-500.css';
import '@fontsource/be-vietnam-pro/latin-700.css';
import '@fontsource/be-vietnam-pro/vietnamese-500.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import './style.css';
import { castVoices, engine, greet, music, musicOn, play, spoken, talk, toggleMusic, toggleMute, toggleVoice, unlock, voiceOn } from './audio';
import { clearInput, endFrame, listen, readInput } from './input';
import { canFull, onTouch, phone, setTouch, toggleFull } from './touch';
import { ACTIONS, defaults, keyName, keyNames, load, PROFILES, rebind, RESERVED, save, type Action, type Profile } from './keys';
import { View, type Quality } from './render/view';
import { Online, onlineReady, type Trouble, type Want } from './net/online';
import { pack, Rollback } from './net/rollback';
import { AI, type Level } from './sim/ai';
import { CHAR_IDS, CHARS, movesOf, type CharId } from './sim/chars';
import { MOVES, type Move } from './sim/moves';
import { MAX_HP, NO_INPUT, Sim, WINS_NEEDED, type Input } from './sim/sim';

type Mode = 'demo' | 'cpu' | 'duo' | 'train' | 'select' | 'online';
const DUMMIES = ['Đứng yên', 'Ngồi', 'Thủ đứng', 'Thủ ngồi', 'Đánh trả'] as const;
const LEVEL_NAMES = ['Dễ', 'Vừa', 'Khó'];

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
// chữ trên áo và hoành phi vẽ bằng phông Bungee nên phải đợi phông tải xong
await Promise.race([document.fonts.load('64px Bungee', 'VÕ ĐÀI VIỆT'), new Promise(r => setTimeout(r, 2500))]);
const GFX = 'vo-dai-viet:gfx';
const QUALITY_NAMES = ['Thấp', 'Vừa', 'Cao'];
let chosen: string | null = null;
try { chosen = localStorage.getItem(GFX); } catch { /* chế độ riêng tư */ }
const view = new View($('#stage'), chosen && '012'.includes(chosen) ? (Number(chosen) as Quality) : phone ? 1 : 2);
const hud = $('#hud'), menu = $('#menu'), banner = $('#banner'), train = $('#train');

let mode: Mode = 'demo';
let level: Level = 0;
let sim = new Sim();
let cpu: [AI | null, AI | null] = [null, null];
let paused = false;
let dummy = 0;
let inputDelay = 0;
let keys = load();
let picks: [CharId, CharId] = ['lam', 'tu'];
const trail = [1, 1], wait = [0, 0];

// ---------- trận đấu ----------
function start(m: Mode, lv: Level = level) {
  mode = m; level = lv;
  const any = () => CHAR_IDS[Math.floor(Math.random() * CHAR_IDS.length)];
  const chars: [CharId, CharId] = m === 'demo' ? [any(), any()] : m === 'online' ? match!.chars : picks;
  if (m !== 'online') session = null;
  sim = new Sim(m === 'train', chars);
  view.setCharacters(chars);
  const seed = () => (Math.random() * 2 ** 31) | 1;
  cpu = [m === 'demo' ? new AI(sim, 0, 1, seed()) : null, m === 'demo' || m === 'train' ? new AI(sim, 1, 1, seed()) : m === 'cpu' ? new AI(sim, 1, lv, seed()) : null];
  paused = false;
  trail[0] = trail[1] = 1;
  hud.hidden = m === 'demo';
  train.hidden = m !== 'train';
  const tag = (i: 0 | 1) => (m === 'online' ? (match!.side === i ? ' · Bạn' : ' · Đối thủ') : i && m === 'cpu' ? ` · ${LEVEL_NAMES[lv]}` : '');
  const names = [CHARS[chars[0]].name + tag(0), CHARS[chars[1]].name + tag(1)];
  hud.querySelectorAll('.name').forEach((n, i) => (n.textContent = names[i]));
  say('');
  if (m !== 'demo') closeMenu();
  clearInput();
  inputDelay = 8; // phím Enter vừa chọn trình đơn không lọt vào trận
  if (m !== 'demo') { castVoices(chars); play(sim); talk(sim); announce(); } // bước đầu tiên sẽ xóa sự kiện mở hiệp 1
}

function dummyInput(): Input {
  if (dummy === 4) return cpu[1]!.next();
  return { ...NO_INPUT, d: dummy === 1 || dummy === 3, g: dummy === 2 || dummy === 3 };
}

function tick() {
  if (inputDelay > 0) inputDelay--;
  const p1 = cpu[0] ? cpu[0].next() : inputDelay ? NO_INPUT : readInput(mode === 'duo' ? keys.p1 : keys.solo, 0);
  const p2 = mode === 'train' ? dummyInput() : cpu[1] ? cpu[1].next() : readInput(keys.p2, 1);
  sim.step(p1, p2);
  endFrame();
  react();
}
/** một nhịp khi đấu online: gửi phím của mình, tính trận với phím của đối thủ (hoặc phán đoán) */
function onlineTick() {
  const s = session!;
  if (inputDelay > 0) inputDelay--;
  const ran = s.tick(inputDelay || menu.innerHTML ? 0 : pack(readInput(keys.solo, 0)));
  if (ran) endFrame();
  link?.send(s.packet(), performance.now() - heard > 500);
  if (sim.events.length || ran) react();
}
function react() {
  view.handle(sim);
  if (mode !== 'demo') { play(sim); talk(sim); announce(); }
  for (const e of sim.events) {
    if (e.type === 'match' && mode === 'demo') start('demo');
  }
}

// ---------- chữ trên màn hình ----------
let sayTimer = 0;
function say(html: string, hot = false, ms = 0) {
  clearTimeout(sayTimer);
  banner.className = '';
  banner.innerHTML = html;
  if (!html) return;
  void banner.offsetWidth;
  banner.className = hot ? 'on hot' : 'on';
  if (ms) sayTimer = window.setTimeout(() => (banner.className = ''), ms);
}
function note(who: 0 | 1, text: string) {
  const n = $(who ? '#note2' : '#note1');
  n.textContent = text; n.className = 'note'; void n.offsetWidth; n.className = 'note on';
}
function announce() {
  for (const e of sim.events) {
    if (e.type === 'round') say(sim.f.every(f => f.wins === WINS_NEEDED - 1) ? 'Hiệp cuối' : `Hiệp ${e.n}`);
    else if (e.type === 'fight') say('Đấu!', true, 650);
    else if (e.type === 'over') say({ ko: 'Hạ gục!', ringout: 'Rơi đài!', time: 'Hết giờ', draw: 'Hòa' }[e.reason], true, 1900);
    else if (e.type === 'escape') note(sim.last!.attacker === 0 ? 1 : 0, 'Gỡ đòn!');
    else if (e.type === 'super') note(e.who, `${MOVES[sim.f[e.who].move ?? CHARS[sim.f[e.who].char].set.X ?? 'ride'].name}!`);
    else if (e.type === 'squad') {
      if (e.what === 'call') note(e.who, 'Đồ đệ đâu!');
      else if (e.what === 'enter') note(e.who, 'Dạ, có!');
      else if (e.what === 'charge') note((1 - e.who) as 0 | 1, 'Rời khỏi vòng điện!');
    }
    else if (e.type === 'mob') {
      if (e.what === 'call') note(e.who, 'Chú tiểu đâu, lên!');
      else if (e.what === 'enter') note(e.who, 'Mô Phật, có chúng con đây!');
      else if (e.what === 'rush') note((1 - e.who) as 0 | 1, 'Bước ngang hoặc đứng thủ!');
      else if (e.what === 'miss') note(e.who, 'Hụt rồi!');
    }
    else if (e.type === 'swoop') {
      if (e.what === 'call') note(e.who, 'Đu dây lấy đà!');
      else if (e.what === 'lock') note((1 - e.who) as 0 | 1, 'Bước ngang hoặc đứng thủ!');
      else if (e.what === 'miss') note(e.who, 'Hụt rồi!');
    }
    else if (e.type === 'bot') {
      if (e.what === 'call') note(e.who, 'Gõ phím bình thiên hạ!');
      else if (e.what === 'granted') note(e.who, 'Đúng mật mã!');
      else if (e.what === 'enter') note(e.who, 'Robot có mặt!');
      else if (e.what === 'lock') note((1 - e.who) as 0 | 1, 'Bước ngang né đạn hoặc đứng thủ!');
    }
    else if (e.type === 'crew') {
      const foe = (1 - e.who) as 0 | 1;
      if (e.what === 'call') note(e.who, 'Ta lăng tà lăng!');
      else if (e.what === 'enter') note(e.who, 'Có em đây anh!');
      else if (e.what === 'smash') note(e.who, 'Choang!');
      else if (e.what === 'lock') note(foe, 'Bước ngang né chai!');
    }
    else if (e.type === 'spear') note(e.who, { throw: 'Phóng lợn!', stick: 'Hụt rồi! Tới gần dao, ngồi + đấm để nhặt', drop: 'Tới gần dao, ngồi + đấm để nhặt', pick: 'Có hàng lại rồi!' }[e.what]);
    else if (e.type === 'zap') { if (e.what === 'jolt') note(e.who, 'Giật ngược!'); }
    else if (e.type === 'bike') {
      const foe = (1 - e.who) as 0 | 1;
      if (e.what === 'whistle') note(e.who, 'Ê, ra đón tao!');
      else if (e.what === 'go') note(e.who, 'Dzô!');
      else if (e.what === 'horn') note(foe, 'Xe tới, bước ngang!');
    }
    else if (e.type === 'match') matchMenu(e.winner);
    else if (e.type === 'hit') {
      const r = sim.last!, foe = sim.f[1 - r.attacker];
      if (r.result === 'counter') note(r.attacker, 'Phản đòn!');
      else if (r.result === 'air') note(r.attacker, `Liên hoàn trên không ×${foe.juggle + 1}`);
    }
  }
  if (mode === 'train' && sim.last && sim.last !== shown) readout();
}

let shown: Sim['last'] = null;
function readout() {
  const r = (shown = sim.last)!, m: Move = MOVES[r.move];
  const res = { hit: 'Trúng', counter: 'Phản đòn', guard: 'Bị đỡ', air: 'Trúng trên không', throw: 'Quật trúng', escape: 'Bị gỡ' }[r.result];
  const adv = r.advantage;
  $('#readout').innerHTML = `<h3>${m.name}</h3>
    <span>Kết quả</span><b>${res}</b><span>Sát thương</span><b>${r.damage}</b>
    <span>Tầm đòn</span><b>${m.throwDir ? 'Vật' : { high: 'Cao', mid: 'Trung', low: 'Thấp' }[m.height]}</b>
    <span>Ra đòn (khung)</span><b>${m.startup}</b>
    <span>Lợi thế khung</span><b class="${adv === null ? '' : adv < 0 ? 'minus' : 'plus'}">${adv === null ? 'Ngã' : adv > 0 ? '+' + adv : adv}</b>`;
}
$('#readout').innerHTML = '<h3>Tung một đòn</h3><span>Số liệu của đòn sẽ hiện ở đây.</span>';
DUMMIES.forEach((d, i) => {
  const b = document.createElement('button');
  b.textContent = d;
  b.setAttribute('aria-pressed', String(i === 0));
  b.onclick = () => {
    // cảm ứng chỉ hiện kiểu đang chọn, chạm để sang kiểu kế tiếp cho đỡ choán màn hình
    dummy = onTouch() ? (i + 1) % DUMMIES.length : i; b.blur();
    [...$('#dummy').children].forEach((c, j) => c.setAttribute('aria-pressed', String(dummy === j)));
  };
  $('#dummy').append(b);
});

const bars = [...hud.querySelectorAll<HTMLElement>('.side')].map(s => ({ fill: s.querySelector<HTMLElement>('.fill')!, trail: s.querySelector<HTMLElement>('.trail')!, pips: s.querySelector<HTMLElement>('.pips')!, wins: -1 }));
function drawHud(dt: number) {
  bars.forEach((b, i) => {
    const f = sim.f[i], hp = f.hp / MAX_HP;
    if (hp > trail[i]) trail[i] = hp;
    // vệt trắng đợi hết chuỗi đòn rồi mới rút
    wait[i] = ['hit', 'air', 'thrown'].includes(f.state) ? 0.35 : Math.max(0, wait[i] - dt);
    if (!wait[i]) trail[i] = Math.max(hp, trail[i] - dt * 0.6);
    b.fill.style.transform = `scaleX(${hp})`; b.trail.style.transform = `scaleX(${trail[i]})`;
    b.fill.classList.toggle('danger', hp <= 0.25);
    if (b.wins !== f.wins) { b.wins = f.wins; b.pips.innerHTML = Array.from({ length: WINS_NEEDED }, (_, k) => `<b class="${k < f.wins ? 'on' : ''}"></b>`).join(''); }
  });
  const sec = Math.ceil(sim.timer / 60), t = $('#timer');
  const text = mode === 'train' ? '∞' : String(sec);
  if (t.textContent !== text) t.textContent = text;
  t.classList.toggle('low', mode !== 'train' && sec <= 10);
}

// ---------- trình đơn ----------
interface Item { text: string; go: (b: HTMLButtonElement) => void }
const musicItem = (): Item => {
  const text = () => `Nhạc nền: ${musicOn ? 'Bật' : 'Tắt'}`;
  return { text: text(), go: b => { toggleMusic(); b.textContent = text(); } };
};
const voiceItem = (): Item => {
  const text = () => `Giọng nói: ${voiceOn ? 'Bật' : 'Tắt'}`;
  return { text: text(), go: b => { toggleVoice(); castVoices(picks); b.textContent = text(); } };
};
const keyItem = (from: () => void): Item[] => (phone ? [] : [{ text: 'Phím điều khiển', go: () => keyMenu(from) }]);
const fullItem = (): Item[] => (onTouch() && canFull() ? [{ text: 'Toàn màn hình', go: () => void toggleFull() }] : []);
let back: (() => void) | null = null;
const goBack = (f: () => void) => { back = f; };
function openMenu(html: string, items: Item[], opts: { wide?: boolean; back?: () => void; hint?: string } = {}) {
  menu.innerHTML = `<div class="panel ${opts.wide ? 'wide' : ''}">${html}<div class="list"></div>${opts.hint ? `<p class="hint">${opts.hint}</p>` : ''}</div>`;
  const list = $('#menu .list');
  for (const it of items) {
    const b = document.createElement('button');
    b.textContent = it.text; b.onclick = () => it.go(b); list.append(b);
  }
  back = opts.back ?? null;
  (list.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
}
function closeMenu() { capture = null; menu.innerHTML = ''; back = null; }

function mainMenu() {
  hangUp();
  if (mode !== 'demo') start('demo');
  openMenu(`<h1>Võ Đài Việt</h1><p class="lead">Đấm, đá, thủ. Thắng hai hiệp bằng hạ gục hoặc đẩy đối thủ rơi khỏi sân đình.</p>`, [
    { text: 'Đấu với máy', go: levelMenu },
    // hai người chung một máy cần bàn phím hoặc tay cầm
    ...(phone && !navigator.getGamepads?.().some(Boolean) ? [] : [{ text: 'Hai người chơi', go: () => selectMenu('duo') }]),
    ...(onlineReady ? [{ text: 'Chơi online', go: () => onlineMenu() }] : []),
    { text: 'Luyện tập', go: () => selectMenu('train') },
    { text: 'Cách chơi', go: () => help(mainMenu) },
    ...keyItem(mainMenu),
    { text: 'Đồ họa', go: () => gfxMenu(mainMenu) },
    ...fullItem(),
    musicItem(),
    voiceItem(),
  ], { hint: `<span class="kb">Chọn bằng ↑ ↓ và Enter. Bấm M để tắt hoặc bật tiếng.</span>${canFull() || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ? '' : '<span class="tc">Muốn chơi toàn màn hình: bấm Chia sẻ rồi chọn “Thêm vào màn hình chính”.</span>'}` });
}
// ---------- chơi online ----------
let link: Online | null = null, session: Rollback | null = null;
let match: { side: 0 | 1; chars: [CharId, CharId]; /** nhân vật cho trận đấu lại */ next: [CharId, CharId]; epoch: number; mine: boolean; theirs: boolean } | null = null;
let heard = 0;
/** lúc rời thẻ game, và lần rời lâu nhất gần đây kết thúc lúc nào: rời thẻ thì trận của mình đứng lại, đối thủ bỏ đi là do mình */
let hiddenAt = 0, awayUntil = 0;
const TITLE = document.title;
const netBox = $('#net');
const NET_LOST = 9000;
/** bỏ hàng chờ hoặc rời trận */
function hangUp() { link?.close(); link = null; session = null; match = null; netBox.hidden = true; }
function onlineMenu(note = '') {
  hangUp(); if (mode !== 'demo') start('demo');
  openMenu(`<h2>Chơi online</h2><p class="lead">Gặp một người bất kỳ đang tìm trận, hoặc hẹn bạn bè bằng mã phòng.</p><p class="status" role="status">${note}</p>`, [
    { text: 'Tìm đối thủ ngẫu nhiên', go: () => pickFor({ t: 'queue' }) },
    { text: 'Tạo phòng riêng', go: () => pickFor({ t: 'host' }) },
    { text: 'Vào phòng bằng mã', go: () => codeMenu() },
    { text: 'Quay lại', go: mainMenu },
  ], { back: mainMenu, hint: 'Hai máy nối thẳng với nhau khi có thể, nên máy đối thủ biết địa chỉ IP của bạn.' });
}
function codeMenu() {
  openMenu('<h2>Vào phòng</h2><form class="join"><input aria-label="Mã phòng" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="MÃ"></form>', [
    { text: 'Vào phòng', go: () => $<HTMLFormElement>('.join').requestSubmit() },
    { text: 'Quay lại', go: () => onlineMenu() },
  ], { back: onlineMenu, hint: 'Mã gồm 5 chữ và số do chủ phòng gửi cho bạn.' });
  const box = $<HTMLInputElement>('.join input'); box.focus();
  $('.join').onsubmit = e => { e.preventDefault(); const code = box.value.trim().toUpperCase(); if (/^[A-Z2-9]{5}$/.test(code)) pickFor({ t: 'join', code }); else box.select(); };
}
function pickFor(want: Want) { selectMenu('online', level, 0, () => search(want)); }
/** tries > 0: đang nối lại sau khi rớt mạng lúc chờ */
function search(want: Want, tries = 0) {
  if (want.t === 'host') want = { key: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2).padEnd(12, '0'), ...want };
  if (tries) link?.close();
  else { hangUp(); start('demo'); waitMenu(want, undefined, want.t === 'join' ? 'Đang vào phòng…' : 'Đang kết nối…'); }
  let waited = false;
  const me: Online = link = new Online(want, picks[0], {
    waiting: c => { waited = true; if (want.t === 'host' && c) want.code = c; if (link === me && mode !== 'cpu') waitMenu(want, c, c ? 'Đang chờ bạn của bạn vào phòng…' : 'Đang tìm đối thủ…'); },
    match: (side, chars) => { if (link !== me) return; match = { side, chars, next: [...chars], epoch: 1, mine: false, theirs: false }; startOnline(); },
    packet: p => { if (link === me && session) { heard = performance.now(); session.receive(p); } },
    again: char => { if (link !== me || !match) return; match.theirs = true; match.next[1 - match.side] = char; if (match.mine) rematch(); else if (sim.phase === 'matchEnd') matchMenu(sim.winner!); },
    gone: () => { if (link === me) opponentLeft(); },
    trouble: (why: Trouble) => {
      if (link !== me) return;
      // điện thoại chuyển sang ứng dụng khác (gửi mã phòng cho bạn) thì mất kết nối: quay lại là vào sảnh tiếp, giữ nguyên mã phòng
      if (why === 'lobby' && (waited || tries && tries < 6)) { setTimeout(() => whenSeen(() => { if (link === me) search(want, waited ? 1 : tries + 1); }), waited ? 0 : 1500); return; }
      const text = { code: 'Không tìm thấy phòng này. Kiểm tra lại mã nhé.', version: 'Hai bên đang chơi hai bản khác nhau. Cả hai tải lại trang rồi thử lại.', lobby: 'Không kết nối được máy chủ ghép cặp. Thử lại sau ít phút.' }[why]; if (mode === 'cpu') { hangUp(); return; } onlineMenu(text); },
  });
}
function whenSeen(f: () => void) {
  if (!document.hidden) return f();
  document.addEventListener('visibilitychange', function on() { if (!document.hidden) { document.removeEventListener('visibilitychange', on); f(); } });
}
function waitMenu(want: Want, code: string | undefined, text: string) {
  const url = code ? `${location.origin}${location.pathname}#phong=${code}` : '';
  openMenu(`<h2>${code ? 'Phòng của bạn' : 'Tìm trận'}</h2>${code ? `<p class="lead">Gửi mã này hoặc đường dẫn cho bạn bè:</p><p class="code">${code}</p>` : ''}<p class="status" role="status">${text}</p>`, [
    ...(code && onTouch() && navigator.share ? [{ text: 'Gửi lời mời', go: () => { navigator.share({ title: 'Võ Đài Việt', text: `Vào đấu với mình! Mã phòng: ${code}`, url }).catch(() => {}); } }] : []),
    ...(code ? [{ text: 'Chép đường dẫn', go: (b: HTMLButtonElement) => { navigator.clipboard?.writeText(url).then(() => { b.textContent = 'Đã chép!'; }, () => { b.textContent = url; }); } }] : []),
    ...(want.t === 'queue' ? LEVEL_NAMES.map((l, i) => ({ text: `Đấu với máy trong lúc chờ · ${l}`, go: () => { start('cpu', i as Level); netBox.hidden = false; netBox.classList.remove('bad'); netBox.textContent = 'Đang tìm đối thủ online…'; } })) : []),
    { text: 'Hủy', go: () => onlineMenu() },
  ], { back: onlineMenu });
}
function startOnline() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  match!.mine = match!.theirs = false; heard = performance.now(); acc = 0;
  session = null; start('online'); session = new Rollback(sim, match!.side, match!.epoch);
  note(match!.side, 'Bạn ở bên này!');
  if (document.hidden) document.title = '⚔ Đã có đối thủ!';
}
function rematch() { match!.epoch++; match!.chars = [...match!.next]; startOnline(); }
/** xin đấu lại; đã xin rồi thì không đổi nhân vật nữa, để hai máy chắc chắn vào cùng một cặp đấu */
function askAgain(char: CharId) {
  match!.mine = true; match!.next[match!.side] = char; link?.again(char);
  if (match!.theirs) rematch(); else matchMenu(sim.winner!);
}
/** đổi nhân vật mà vẫn giữ đối thủ; trận cũ chạy ngầm để đường truyền không bị coi là đứt */
function changeFighter() {
  const old = session!.sim, restore = () => { sim = old; mode = 'online'; hud.hidden = false; view.setCharacters(match!.chars); };
  picks[0] = match!.chars[match!.side];
  selectMenu('online', level, 0, () => { restore(); askAgain(picks[0]); }, () => { restore(); matchMenu(sim.winner!); });
}
function opponentLeft() {
  const ended = (session?.sim ?? sim).phase === 'matchEnd', away = document.hidden || performance.now() < awayUntil; hangUp();
  mode = 'online'; say('');
  openMenu(`<h1>${ended ? 'Đối thủ đã đi' : away ? 'Trận đã kết thúc' : 'Bạn thắng!'}</h1><p class="lead">${ended ? 'Đối thủ đã rời phòng.' : away ? 'Bạn rời thẻ game quá lâu nên đối thủ đã đi.' : 'Đối thủ đã rời trận hoặc mất mạng.'}</p>`, [
    { text: 'Tìm đối thủ khác', go: () => search({ t: 'queue' }) }, { text: 'Về trình đơn chính', go: () => { hangUp(); mainMenu(); } },
  ], { back: onlineMenu });
}
/** dòng trạng thái đường truyền; đối thủ im lặng quá lâu thì coi như đã rời */
let lineAt = 0;
function watchLine(now: number) {
  if (!session || !link) return;
  if (session.desync) { onlineMenu('Hai máy tính ra kết quả khác nhau nên trận đấu bị hủy, không tính thua ai. Cả hai tải lại trang rồi thử lại.'); return; }
  const quiet = performance.now() - heard;
  if (quiet > NET_LOST) return opponentLeft();
  if (mode === 'select') { netBox.hidden = true; return; }
  if (now - lineAt < 400) return; lineAt = now;
  netBox.hidden = false; netBox.classList.toggle('bad', quiet > 1200);
  netBox.textContent = quiet > 1200 ? `Đang chờ đối thủ… ${Math.ceil((NET_LOST - quiet) / 1000)}` : `${session.ping} ms · ${link.direct ? 'nối thẳng' : 'qua máy chủ'}`;
}
function levelMenu() {
  if (mode !== 'demo') start('demo');
  openMenu('<h2>Chọn độ khó</h2>', [
    ...LEVEL_NAMES.map((text, i) => ({ text, go: () => selectMenu('cpu', i as Level) })),
    { text: 'Quay lại', go: mainMenu },
  ], { back: mainMenu });
}
/** chọn lần lượt hai võ sĩ; thẻ đang trỏ tới hiện ngay trên sân */
function selectMenu(m: 'cpu' | 'duo' | 'train' | 'online', lv: Level = level, who: 0 | 1 = 0, then?: () => void, leave?: () => void) {
  const roles = { cpu: ['Bạn', 'Đối thủ'], duo: ['Người 1', 'Người 2'], train: ['Bạn', 'Đối thủ tập'], online: ['Bạn', 'Đối thủ'] }[m];
  mode = 'select'; paused = false;
  hud.hidden = train.hidden = true;
  say('');
  const show = (id: CharId) => {
    picks[who] = id;
    sim = new Sim(true, picks);
    Object.assign(sim.f[0], { x: -0.85, face: 0.3 }); Object.assign(sim.f[1], { x: 0.85, face: -0.3 });
    view.setCharacters(picks); castVoices(picks);
    const c = CHARS[id], take = menu.querySelector('.take');
    if (take) { take.textContent = `Chọn ${c.name}`; menu.querySelector('.info')!.innerHTML = bar('Tốc độ', c.stats.speed) + bar('Sức mạnh', c.stats.power) + bar('Tầm đánh', c.stats.reach); }
    menu.querySelectorAll<HTMLElement>('.card').forEach(b => b.classList.toggle('now', b.dataset.id === id));
    menu.querySelectorAll('.role').forEach((r, i) => (r.querySelector('b')!.textContent = m === 'online' && i ? '?' : CHARS[picks[i]].name));
  };
  const bar = (label: string, n: number) => `<span class="stat">${label}<i style="--n:${n}"></i></span>`;
  const back = () => (leave ? leave() : who ? selectMenu(m, lv, 0) : m === 'cpu' ? levelMenu() : m === 'online' ? onlineMenu() : mainMenu());
  menu.innerHTML = `<div class="select"><h2>${roles[who]} chọn nhân vật</h2>
    <div class="roles">${roles.map((r, i) => `<p class="role${i === who ? ' now' : ''}"><span>${r}</span><b></b></p>`).join('')}</div>
    <div class="list cards">${CHAR_IDS.map(id => { const c = CHARS[id]; return `<button class="card" data-id="${id}"><strong>${c.name}</strong><em>${c.style}</em><span class="about">${c.about}</span>${bar('Tốc độ', c.stats.speed)}${bar('Sức mạnh', c.stats.power)}${bar('Tầm đánh', c.stats.reach)}</button>`; }).join('')}
      <button class="card any"><strong>?</strong><em>Ngẫu nhiên</em></button></div>
    <div class="chosen tc"><button class="leave">Quay lại</button><div class="info"></div><button class="take"></button></div>
    <p class="hint kb">Chọn bằng ← → và Enter. Esc để quay lại.</p></div>`;
  goBack(back);
  const next = () => (then ? then() : who ? start(m as Mode, lv) : selectMenu(m, lv, 1));
  menu.querySelectorAll<HTMLButtonElement>('.card').forEach(b => {
    const id = b.dataset.id as CharId | undefined;
    if (id) { b.onfocus = () => { if (picks[who] !== id) show(id); }; b.onpointerenter = e => { if (e.pointerType !== 'touch') b.onfocus!(e); }; }
    // cảm ứng: chạm để xem, bấm nút Chọn mới lấy; chuột và phím thì lấy luôn
    b.onclick = () => { if (id && onTouch()) return show(id); show(id ?? CHAR_IDS[Math.floor(Math.random() * CHAR_IDS.length)]); greet(picks[who], who); next(); };
  });
  menu.querySelector<HTMLButtonElement>('.take')!.onclick = () => { greet(picks[who], who); next(); };
  menu.querySelector<HTMLButtonElement>('.leave')!.onclick = back;
  show(picks[who]);
  menu.querySelector('.card.now')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  menu.querySelector<HTMLButtonElement>(`[data-id=${picks[who]}]`)!.focus({ preventScroll: true });
}

function pauseMenu() {
  if (mode === 'online') { // trận online không dừng được
    openMenu('<h2>Trận đang diễn ra</h2><p class="lead">Đấu online không tạm dừng được, đối thủ vẫn đánh tiếp.</p>', [
      { text: 'Đấu tiếp', go: resume }, musicItem(), voiceItem(), { text: 'Rời trận', go: () => onlineMenu() },
    ], { back: resume });
    return;
  }
  paused = true;
  openMenu('<h2>Tạm dừng</h2>', [
    { text: 'Tiếp tục', go: resume },
    { text: mode === 'train' ? 'Về vị trí đầu' : 'Đấu lại', go: () => start(mode) },
    { text: 'Chọn nhân vật', go: () => selectMenu(mode as 'cpu' | 'duo' | 'train', level) },
    { text: 'Cách chơi', go: () => help(pauseMenu) },
    ...keyItem(pauseMenu),
    { text: 'Đồ họa', go: () => gfxMenu(pauseMenu) },
    ...fullItem(),
    musicItem(),
    voiceItem(),
    { text: 'Về trình đơn chính', go: mainMenu },
  ], { back: resume });
}
function resume() { paused = false; closeMenu(); clearInput(); inputDelay = 8; }
function matchMenu(w: 0 | 1) {
  if (mode === 'online' && match) {
    say('');
    openMenu(`<h1>${w === match.side ? 'Bạn thắng!' : 'Bạn thua'}</h1><p class="lead">Tỉ số ${sim.f[match.side].wins} – ${sim.f[1 - match.side].wins}</p><p class="status" role="status">${match.mine ? 'Đang chờ đối thủ đồng ý đấu lại…' : match.theirs ? `Đối thủ muốn đấu lại bằng ${CHARS[match.next[1 - match.side]].name}!` : ''}</p>`, [
      ...(match.mine ? [] : [{ text: 'Đấu lại', go: () => askAgain(match!.chars[match!.side]) }, { text: 'Chọn nhân vật khác', go: changeFighter }]),
      { text: 'Tìm đối thủ khác', go: () => search({ t: 'queue' }) },
      { text: 'Về trình đơn chính', go: () => { hangUp(); mainMenu(); } },
    ]);
    return;
  }
  const title = mode === 'cpu' ? (w === 0 ? 'Bạn thắng!' : 'Máy thắng') : `${CHARS[sim.f[w].char].name} thắng!`;
  say('');
  openMenu(`<h1>${title}</h1><p class="lead">Tỉ số ${sim.f[0].wins} – ${sim.f[1].wins}</p>`, [
    { text: 'Đấu lại', go: () => start(mode) },
    { text: 'Chọn nhân vật khác', go: () => selectMenu(mode as 'cpu' | 'duo', level) },
    ...(mode === 'cpu' && w === 0 && level < 2 ? [{ text: `Thử mức ${LEVEL_NAMES[level + 1]}`, go: () => start('cpu', (level + 1) as Level) }] : []),
    { text: 'Về trình đơn chính', go: mainMenu },
  ]);
}
function gfxMenu(from: () => void) {
  openMenu('<h2>Đồ họa</h2><p class="lead">Nếu game giật, hãy chọn mức thấp hơn.</p>', [
    ...[2, 1, 0].map(q => ({ text: QUALITY_NAMES[q] + (view.quality === q ? ' ✓' : ''), go: () => {
      view.setQuality(q as Quality); chosen = String(q);
      try { localStorage.setItem(GFX, chosen); } catch { /* chỉ giữ trong phiên này */ }
      gfxMenu(from);
    } })),
    { text: 'Quay lại', go: from },
  ], { back: from });
}
/** người chơi chưa tự chọn mức mà máy vẽ không kịp thì tự hạ một bậc */
let slow = -2; // mấy giây đầu còn đang dựng cảnh, chưa tính
function autoQuality(dt: number) {
  if (chosen !== null || document.hidden || !view.quality) return;
  slow = Math.max(Math.min(slow, 0), slow + (dt > 1 / 45 ? dt : -dt * 2));
  if (slow > 2.5) { slow = -2; view.setQuality((view.quality - 1) as Quality); }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

let capture: { profile: Profile; action: Action; from: () => void } | null = null;
/** bảng đổi phím; at = ô cần giữ tiêu điểm sau khi vẽ lại */
function keyMenu(from: () => void, at?: [Profile, Action], msg = '') {
  const leave = () => { capture = null; from(); };
  const cell = (p: Profile, a: Action) => {
    const on = capture?.profile === p && capture.action === a;
    return `<td><button class="key${on ? ' wait' : ''}" data-p="${p}" data-a="${a}">${on ? 'Nhấn phím…' : esc(keyNames(keys[p][a]))}</button></td>`;
  };
  openMenu(`<h2>Phím điều khiển</h2>
    <table class="keys"><tr><th></th>${PROFILES.map(([, n]) => `<th>${n}</th>`).join('')}</tr>
    ${ACTIONS.map(([a, n]) => `<tr><th>${n}</th>${PROFILES.map(([p]) => cell(p, a)).join('')}</tr>`).join('')}</table>
    <p class="status" aria-live="polite">${esc(msg || (capture ? 'Nhấn phím muốn dùng, hoặc Esc để hủy.' : 'Chọn một ô rồi nhấn phím mới. Phím bị trùng sẽ tự đổi chỗ.'))}</p>`, [
    { text: 'Quay lại', go: leave },
    { text: 'Về phím mặc định', go: () => { capture = null; keys = defaults(); save(keys); keyMenu(from, undefined, 'Đã về phím mặc định.'); } },
  ], { wide: true, back: leave });
  menu.querySelectorAll<HTMLButtonElement>('.key').forEach(b => {
    const p = b.dataset.p as Profile, a = b.dataset.a as Action;
    b.onclick = () => { capture = { profile: p, action: a, from }; keyMenu(from, [p, a]); };
    if (at?.[0] === p && at[1] === a) b.focus({ preventScroll: true });
  });
}
function captureKey(code: string) {
  const { profile, action, from } = capture!;
  if (code === 'Escape') { capture = null; return keyMenu(from, [profile, action]); }
  if (RESERVED.includes(code)) return keyMenu(from, [profile, action], `Phím ${keyName(code)} dùng để tắt tiếng, hãy chọn phím khác.`);
  capture = null;
  keys = rebind(keys, profile, action, code);
  save(keys);
  keyMenu(from, [profile, action], 'Đã lưu.');
}

function help(from: () => void) {
  const rows = (list: [string, string][]) => `<table>${list.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
  const h = { high: 'cao', mid: 'trung', low: 'thấp' };
  const moves = (id: CharId) => movesOf(id, m => Object.values(MOVES[m].next ?? {})).map(m => MOVES[m]).map(m => [m.cmd, `${m.name} · ${m.throwDir ? 'vật' : h[m.height]}`] as [string, string]);
  openMenu(`<h2>Cách chơi</h2><div class="cols">
    <div><div class="tc"><h3>Điều khiển</h3>${rows([['Cần bên trái', 'di chuyển, kéo xuống để ngồi'], ['Chạm nhanh hai lần', 'chạm mép cần: lao tới hoặc lùi nhanh'], ['Đấm, Đá, Thủ', 'P, K, G trong bảng đòn'], ['Vật', 'P+G'], ['Tuyệt chiêu', 'P+K+G']])}</div>
      <h3 class="kb">Phím</h3><div class="kb">${rows([...PROFILES.map(([p, name]) => { const k = keys[p], n = (a: Action) => esc(keyName(k[a][0])); return [name, `${n('u')} ${n('l')} ${n('d')} ${n('r')} · ${n('p')} đấm · ${n('k')} đá · ${n('g')} thủ`] as [string, string]; }), ['Esc', 'Tạm dừng']])}</div>
      <h3>Di chuyển</h3>${rows([['→ →', 'Lao tới'], ['← ←', 'Lùi nhanh'], ['↑', 'Bước ngang vào trong'], ['↓ ↓', 'Bước ngang ra ngoài'], ['G khi chạm đất', 'Bật dậy nhanh']])}
      <h3>Luật khắc chế</h3>${rows([['Đòn đánh', 'thắng vật'], ['Vật', 'thắng thủ đứng'], ['Thủ', 'thắng đòn đánh'], ['Ngồi', 'né đòn cao và vật, thua đòn trung'], ['Bước ngang', 'né đòn thẳng, thua đòn vòng']])}
      <h3>Gỡ vật</h3>${rows([['P+G', 'gỡ Quật trước'], ['→ P+G', 'gỡ Quăng qua đầu']])}</div>
    ${CHAR_IDS.map(id => `<div><h3>Đòn của ${CHARS[id].name}</h3>${rows([...moves(id), ...(CHARS[id].palm ? [['Giữ G', 'ai đánh trúng bị giật ngược'] as [string, string]] : []), ...(CHARS[id].bare ? [['↓ P gần dao', 'nhặt dao đã phóng'] as [string, string]] : [])])}</div>`).join('')}</div>
    <p class="status">Ký hiệu: P đấm, K đá, G thủ, → là hướng về đối thủ.</p>`,
  [{ text: 'Quay lại', go: from }], { wide: true, back: from });
}

listen(code => {
  unlock(); setTouch(false);
  if (capture) { captureKey(code); return true; }
  if (code === 'KeyM') { toggleMute(); return true; }
  const open = !!menu.innerHTML;
  if (code === 'Escape') {
    if (!open && mode !== 'demo' && mode !== 'select') pauseMenu(); else back?.();
    return true;
  }
  if (!open) return false;
  const grid = [...menu.querySelectorAll<HTMLButtonElement>('.key')], at = grid.indexOf(document.activeElement as HTMLButtonElement);
  const move = { ArrowDown: 3, KeyS: 3, ArrowUp: -3, KeyW: -3, ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code];
  if (move && at >= 0 && (grid[at + move] || Math.abs(move) === 1)) { grid[at + move]?.focus(); return true; }
  const btns = [...menu.querySelectorAll<HTMLButtonElement>('.list button')], i = btns.indexOf(document.activeElement as HTMLButtonElement);
  if (menu.querySelector('.cards') && (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD')) {
    btns[(i + (code === 'ArrowLeft' || code === 'KeyA' ? btns.length - 1 : 1)) % btns.length].focus(); return true;
  }
  // rời bảng phím xuống danh sách nút, hoặc từ nút đầu đi ngược lên bảng
  if (grid.length && (move === 3 ? at >= 0 || i === btns.length - 1 : move === -3 && i <= 0)) {
    (at >= 0 ? btns[move === 3 ? 0 : btns.length - 1] : grid[move === 3 ? 0 : grid.length - 3]).focus();
    return true;
  }
  if (code === 'ArrowDown' || code === 'KeyS') { btns[(i + 1) % btns.length].focus(); return true; }
  if (code === 'ArrowUp' || code === 'KeyW') { btns[(i - 1 + btns.length) % btns.length].focus(); return true; }
  return false;
}, code => !menu.innerHTML && (mode === 'duo' ? [keys.p1, keys.p2] : [keys.solo]).some(k => Object.values(k).flat().includes(code)));
// chạm màn hình: trình duyệt chỉ cho phát tiếng lúc nhấc ngón tay lên
for (const t of ['pointerdown', 'pointerup', 'click']) addEventListener(t, unlock);
$('#pause').onclick = () => { if (!menu.innerHTML && mode !== 'demo' && mode !== 'select') pauseMenu(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = performance.now();
  else { document.title = TITLE; if (performance.now() - hiddenAt > 3000) awayUntil = performance.now() + 3000; }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && mode !== 'online' && mode !== 'demo' && mode !== 'select' && !paused && sim.phase !== 'matchEnd') pauseMenu(); });

// ---------- vòng lặp ----------
let last = performance.now(), acc = 0, padOn = false;
function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // quay chậm ngay sau đòn kết liễu
  const speed = mode !== 'online' && sim.phase === 'over' && sim.phaseT < 40 && sim.overReason !== 'time' ? 0.35 : 1;
  if (mode === 'online' || mode === 'select') watchLine(now);
  if (mode === 'select') {
    sim.frame += dt * 60;
    if (session) { acc += dt * 60; for (let n = 0; acc >= 1 && n < 6; n++, acc--) { session.tick(0); link?.send(session.packet()); } if (acc > 1) acc = 0; }
  }
  else if (!paused) {
    acc += dt * 60 * speed;
    for (let n = 0; acc >= 1 && n < 6; n++, acc--) mode === 'online' ? session && onlineTick() : tick();
    if (acc > 1) acc = 0;
  }
  autoQuality(dt);
  const play = mode !== 'demo' && mode !== 'select', pad = play && !menu.innerHTML;
  document.body.classList.toggle('play', play);
  if (document.body.classList.toggle('pad', pad) !== padOn) { padOn = pad; clearInput(); }
  view.render(sim, dt, now / 1000, paused ? 0 : speed, mode === 'demo' ? 'orbit' : mode === 'select' ? 'select' : 'fight');
  engine(sim, !paused && mode !== 'demo' && mode !== 'select');
  const calm = mode === 'demo' || mode === 'select' || sim.phase === 'matchEnd';
  // hiệp cuối, sắp hết giờ hoặc có người sắp gục: thêm trống dồn
  const tense = mode !== 'train' && (sim.timer <= 600 || sim.f.some(f => f.hp <= MAX_HP * 0.25) || sim.f.every(f => f.wins === WINS_NEEDED - 1));
  music(calm ? 'menu' : 'fight', tense, paused);
  if (mode !== 'demo' && mode !== 'select') drawHud(dt);
  requestAnimationFrame(loop);
}
start('demo');
mainMenu();
// mở từ đường dẫn mời của bạn bè
const invite = /^#phong=([A-Za-z2-9]{5})$/.exec(location.hash);
if (invite && onlineReady) pickFor({ t: 'join', code: invite[1].toUpperCase() });
requestAnimationFrame(loop);

// tiện gỡ lỗi khi chạy `npm run dev`
if (import.meta.env.DEV) Object.assign(window, { game: { get sim() { return sim; }, start, view, setPaused(v: boolean) { paused = v; }, tick, spoken, get net() { return session && { frame: session.frame, ping: session.ping, replayed: session.replayed, desync: session.desync, direct: link?.direct, side: session.side }; } } });
