import '@fontsource/bungee/latin-400.css';
import '@fontsource/bungee/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/latin-500.css';
import '@fontsource/be-vietnam-pro/latin-700.css';
import '@fontsource/be-vietnam-pro/vietnamese-500.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import './style.css';
import { castVoices, engine, greet, music, musicOn, play, spoken, talk, toggleMusic, toggleMute, toggleVoice, unlock, voiceOn } from './audio';
import { clearInput, endFrame, listen, readInput } from './input';
import { ACTIONS, defaults, keyName, keyNames, load, PROFILES, rebind, RESERVED, save, type Action, type Profile } from './keys';
import { View, type Quality } from './render/view';
import { AI, type Level } from './sim/ai';
import { CHAR_IDS, CHARS, movesOf, type CharId } from './sim/chars';
import { MOVES, type Move } from './sim/moves';
import { MAX_HP, NO_INPUT, Sim, WINS_NEEDED, type Input } from './sim/sim';

type Mode = 'demo' | 'cpu' | 'duo' | 'train' | 'select';
const DUMMIES = ['Đứng yên', 'Ngồi', 'Thủ đứng', 'Thủ ngồi', 'Đánh trả'] as const;
const LEVEL_NAMES = ['Dễ', 'Vừa', 'Khó'];

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
// chữ trên áo và hoành phi vẽ bằng phông Bungee nên phải đợi phông tải xong
await Promise.race([document.fonts.load('64px Bungee', 'VÕ ĐÀI VIỆT'), new Promise(r => setTimeout(r, 2500))]);
const GFX = 'vo-dai-viet:gfx';
const QUALITY_NAMES = ['Thấp', 'Vừa', 'Cao'];
let chosen: string | null = null;
try { chosen = localStorage.getItem(GFX); } catch { /* chế độ riêng tư */ }
const view = new View($('#stage'), chosen && '012'.includes(chosen) ? (Number(chosen) as Quality) : 2);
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
  const chars: [CharId, CharId] = m === 'demo' ? [any(), any()] : picks;
  sim = new Sim(m === 'train', chars);
  view.setCharacters(chars);
  const seed = () => (Math.random() * 2 ** 31) | 1;
  cpu = [m === 'demo' ? new AI(sim, 0, 1, seed()) : null, m === 'demo' || m === 'train' ? new AI(sim, 1, 1, seed()) : m === 'cpu' ? new AI(sim, 1, lv, seed()) : null];
  paused = false;
  trail[0] = trail[1] = 1;
  hud.hidden = m === 'demo';
  train.hidden = m !== 'train';
  const names = [CHARS[chars[0]].name, CHARS[chars[1]].name + (m === 'cpu' ? ` · ${LEVEL_NAMES[lv]}` : '')];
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
  view.handle(sim);
  if (mode !== 'demo') { play(sim); talk(sim); announce(); }
  // người thắng hiệp đứng chào
  if (winner !== null && sim.phase !== 'fight') {
    const f = sim.f[winner];
    if (f.state === 'idle' && sim.phase === 'over' && sim.phaseT > 55) { f.state = 'win'; f.t = 0; }
    if (f.state === 'win') f.t++;
  }
  for (const e of sim.events) {
    if (e.type === 'over') winner = e.winner;
    if (e.type === 'round') winner = null;
    if (e.type === 'match' && mode === 'demo') start('demo');
  }
}
let winner: 0 | 1 | null = null;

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
    dummy = i; b.blur();
    [...$('#dummy').children].forEach((c, j) => c.setAttribute('aria-pressed', String(i === j)));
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
  if (mode !== 'demo') start('demo');
  openMenu(`<h1>Võ Đài Việt</h1><p class="lead">Đấm, đá, thủ. Thắng hai hiệp bằng hạ gục hoặc đẩy đối thủ rơi khỏi sân đình.</p>`, [
    { text: 'Đấu với máy', go: levelMenu },
    { text: 'Hai người chơi', go: () => selectMenu('duo') },
    { text: 'Luyện tập', go: () => selectMenu('train') },
    { text: 'Cách chơi', go: () => help(mainMenu) },
    { text: 'Phím điều khiển', go: () => keyMenu(mainMenu) },
    { text: 'Đồ họa', go: () => gfxMenu(mainMenu) },
    musicItem(),
    voiceItem(),
  ], { hint: 'Chọn bằng ↑ ↓ và Enter. Bấm M để tắt hoặc bật tiếng.' });
}
function levelMenu() {
  if (mode !== 'demo') start('demo');
  openMenu('<h2>Chọn độ khó</h2>', [
    ...LEVEL_NAMES.map((text, i) => ({ text, go: () => selectMenu('cpu', i as Level) })),
    { text: 'Quay lại', go: mainMenu },
  ], { back: mainMenu });
}
/** chọn lần lượt hai võ sĩ; thẻ đang trỏ tới hiện ngay trên sân */
function selectMenu(m: 'cpu' | 'duo' | 'train', lv: Level = level, who: 0 | 1 = 0) {
  const roles = { cpu: ['Bạn', 'Đối thủ'], duo: ['Người 1', 'Người 2'], train: ['Bạn', 'Đối thủ tập'] }[m];
  mode = 'select'; paused = false; winner = null;
  hud.hidden = train.hidden = true;
  say('');
  const show = (id: CharId) => {
    picks[who] = id;
    sim = new Sim(true, picks);
    Object.assign(sim.f[0], { x: -0.85, face: 0.3 }); Object.assign(sim.f[1], { x: 0.85, face: -0.3 });
    view.setCharacters(picks); castVoices(picks);
    menu.querySelectorAll('.role').forEach((r, i) => (r.querySelector('b')!.textContent = CHARS[picks[i]].name));
  };
  const bar = (label: string, n: number) => `<span class="stat">${label}<i style="--n:${n}"></i></span>`;
  const back = () => (who ? selectMenu(m, lv, 0) : m === 'cpu' ? levelMenu() : mainMenu());
  menu.innerHTML = `<div class="select"><h2>${roles[who]} chọn nhân vật</h2>
    <div class="roles">${roles.map((r, i) => `<p class="role${i === who ? ' now' : ''}"><span>${r}</span><b></b></p>`).join('')}</div>
    <div class="list cards">${CHAR_IDS.map(id => { const c = CHARS[id]; return `<button class="card" data-id="${id}"><strong>${c.name}</strong><em>${c.style}</em><span class="about">${c.about}</span>${bar('Tốc độ', c.stats.speed)}${bar('Sức mạnh', c.stats.power)}${bar('Tầm đánh', c.stats.reach)}</button>`; }).join('')}
      <button class="card any"><strong>?</strong><em>Ngẫu nhiên</em></button></div>
    <p class="hint">Chọn bằng ← → và Enter. Esc để quay lại.</p></div>`;
  goBack(back);
  const next = () => (who ? start(m, lv) : selectMenu(m, lv, 1));
  menu.querySelectorAll<HTMLButtonElement>('.card').forEach(b => {
    const id = b.dataset.id as CharId | undefined;
    if (id) { b.onfocus = b.onpointerenter = () => { if (picks[who] !== id) show(id); }; }
    b.onclick = () => { show(id ?? CHAR_IDS[Math.floor(Math.random() * CHAR_IDS.length)]); greet(picks[who], who); next(); };
  });
  show(picks[who]);
  menu.querySelector<HTMLButtonElement>(`[data-id=${picks[who]}]`)!.focus({ preventScroll: true });
}

function pauseMenu() {
  paused = true;
  openMenu('<h2>Tạm dừng</h2>', [
    { text: 'Tiếp tục', go: resume },
    { text: 'Cách chơi', go: () => help(pauseMenu) },
    { text: 'Phím điều khiển', go: () => keyMenu(pauseMenu) },
    { text: 'Đồ họa', go: () => gfxMenu(pauseMenu) },
    musicItem(),
    voiceItem(),
    { text: mode === 'train' ? 'Về vị trí đầu' : 'Đấu lại', go: () => start(mode) },
    { text: 'Chọn nhân vật', go: () => selectMenu(mode as 'cpu' | 'duo' | 'train', level) },
    { text: 'Về trình đơn chính', go: mainMenu },
  ], { back: resume });
}
function resume() { paused = false; closeMenu(); clearInput(); inputDelay = 8; }
function matchMenu(w: 0 | 1) {
  const title = mode === 'cpu' ? (w === 0 ? 'Bạn thắng!' : 'Máy thắng') : `${CHARS[sim.f[w].char].name} thắng!`;
  say('');
  openMenu(`<h1>${title}</h1><p class="lead">Tỉ số ${sim.f[0].wins} – ${sim.f[1].wins}</p>`, [
    { text: 'Đấu lại', go: () => start(mode) },
    { text: 'Chọn nhân vật', go: () => selectMenu(mode as 'cpu' | 'duo', level) },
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
let slow = 0;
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
    <div><h3>Phím</h3>${rows([...PROFILES.map(([p, name]) => { const k = keys[p], n = (a: Action) => esc(keyName(k[a][0])); return [name, `${n('u')} ${n('l')} ${n('d')} ${n('r')} · ${n('p')} đấm · ${n('k')} đá · ${n('g')} thủ`] as [string, string]; }), ['Esc', 'Tạm dừng']])}
      <h3>Di chuyển</h3>${rows([['→ →', 'Lao tới'], ['← ←', 'Lùi nhanh'], ['↑', 'Bước ngang vào trong'], ['↓ ↓', 'Bước ngang ra ngoài'], ['G khi chạm đất', 'Bật dậy nhanh']])}
      <h3>Luật khắc chế</h3>${rows([['Đòn đánh', 'thắng vật'], ['Vật', 'thắng thủ đứng'], ['Thủ', 'thắng đòn đánh'], ['Ngồi', 'né đòn cao và vật, thua đòn trung'], ['Bước ngang', 'né đòn thẳng, thua đòn vòng']])}
      <h3>Gỡ vật</h3>${rows([['P+G', 'gỡ Quật trước'], ['→ P+G', 'gỡ Quăng qua đầu']])}</div>
    ${CHAR_IDS.map(id => `<div><h3>Đòn của ${CHARS[id].name}</h3>${rows([...moves(id), ...(CHARS[id].palm ? [['Giữ G', 'ai đánh trúng bị giật ngược'] as [string, string]] : []), ...(CHARS[id].bare ? [['↓ P gần dao', 'nhặt dao đã phóng'] as [string, string]] : [])])}</div>`).join('')}</div>
    <p class="status">Ký hiệu: P đấm, K đá, G thủ, → là hướng về đối thủ.</p>`,
  [{ text: 'Quay lại', go: from }], { wide: true, back: from });
}

listen(code => {
  unlock();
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
addEventListener('pointerdown', unlock);
document.addEventListener('visibilitychange', () => { if (document.hidden && mode !== 'demo' && mode !== 'select' && !paused && sim.phase !== 'matchEnd') pauseMenu(); });

// ---------- vòng lặp ----------
let last = performance.now(), acc = 0;
function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // quay chậm ngay sau đòn kết liễu
  const speed = sim.phase === 'over' && sim.phaseT < 40 && sim.overReason !== 'time' ? 0.35 : 1;
  if (mode === 'select') sim.frame += dt * 60;
  else if (!paused) {
    acc += dt * 60 * speed;
    for (let n = 0; acc >= 1 && n < 6; n++, acc--) tick();
    if (acc > 1) acc = 0;
  }
  autoQuality(dt);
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
requestAnimationFrame(loop);

// tiện gỡ lỗi khi chạy `npm run dev`
if (import.meta.env.DEV) Object.assign(window, { game: { get sim() { return sim; }, start, view, setPaused(v: boolean) { paused = v; }, tick, spoken } });
