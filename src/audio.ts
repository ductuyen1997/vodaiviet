/** Âm thanh: tiếng đòn và nhạc tổng hợp bằng WebAudio; riêng giọng nói là tệp thu sẵn. */
import { Music } from './music';
import type { TrackId } from './score';
import type { CharId } from './sim/chars';
import type { Sim } from './sim/sim';
import { cues, Voices } from './voice';
import { Wake } from './wake';

let ctx: AudioContext | null = null, out: GainNode, noise: AudioBuffer;
export let muted = false;

const STORE = 'vo-dai-viet:music';
export let musicOn = true;
try { musicOn = localStorage.getItem(STORE) !== '0'; } catch { /* chế độ riêng tư */ }
export function toggleMusic() {
  musicOn = !musicOn;
  try { localStorage.setItem(STORE, musicOn ? '1' : '0'); } catch { /* chỉ giữ trong phiên này */ }
}
const VOICE = 'vo-dai-viet:voice';
export let voiceOn = true;
try { voiceOn = localStorage.getItem(VOICE) !== '0'; } catch { /* chế độ riêng tư */ }
export function toggleVoice() {
  voiceOn = !voiceOn; if (!voiceOn) voices?.hush();
  try { localStorage.setItem(VOICE, voiceOn ? '1' : '0'); } catch { /* chỉ giữ trong phiên này */ }
}
let voices: Voices | null = null, cast: CharId[] = [];
/** tải trước giọng của những người sắp lên sàn */
export function castVoices(ids: CharId[]) { cast = [...ids]; if (voiceOn) voices?.prepare(cast); }
/** câu chào khi được chọn */
export function greet(id: CharId, side: 0 | 1) { if (voiceOn) void voices?.say({ who: id, key: 'pick', side }); }
export function talk(sim: Sim, royal = false) { if (voiceOn && voices) for (const c of cues(sim, Math.random, royal)) void voices.say(c, c.side === 1 && sim.f[0].char === sim.f[1].char); }
export const spoken = () => voices?.spoken ?? [];
let band: Music | null = null, motor: { a: OscillatorNode; b: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
/** nhạc nền; gọi mỗi khung hình. quiet = nhỏ lại khi tạm dừng */
export function music(track: TrackId, tense: boolean, quiet: boolean) {
  wake.tick();
  if (!ctx || ctx.state !== 'running') return;
  voices?.update();
  band ??= new Music(ctx, out, noise);
  band.update(track, tense, !musicOn ? 0 : quiet ? 0.4 : voices && voices.talk > ctx.currentTime ? 0.55 : 1);
}
/** iPhone đang gạt công tắc im lặng thì tắt luôn tiếng của trang web, trừ khi trang nói đây là tiếng cần phát (iOS 16.4 trở lên) */
const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** iOS cũ hơn: phát lặp một tệp câm để cả trang được tính là đang phát nhạc */
let still: HTMLAudioElement | null = null;
function loud() {
  if (session) { try { if (session.type !== 'playback') session.type = 'playback'; } catch { /* máy không cho thì thôi */ } return; }
  if (!apple) return;
  if (!still) {
    const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), text = (at: number, t: string) => [...t].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); b.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); text(36, 'data'); b.setUint32(40, n, true);
    for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); // 8 bit thì 128 là im lặng
    still = new Audio(URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }))); still.loop = true; still.setAttribute('playsinline', '');
  }
  if (still.paused) void still.play().catch(() => {});
}
const wake = new Wake(() => new AudioContext(), () => performance.now());
/** rời thẻ trình duyệt thì im hẳn, quay lại thì chơi tiếp */
const seen = () => { if (document.hidden) { wake.hide(); still?.pause(); } else wake.show(); };
document.addEventListener('visibilitychange', seen); addEventListener('pageshow', seen); addEventListener('focus', seen);

/** trình duyệt chỉ cho phát tiếng sau khi người chơi bấm phím hoặc chuột; gọi ở mọi lần chạm để mở lại khi bị máy ngắt */
export function unlock() {
  loud();
  if (!wake.gesture()) return;
  ctx = wake.ctx!; band = null; motor = null; // máy phát mới thì mọi thứ nối vào máy cũ phải dựng lại
  out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5;
  const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  voices = new Voices(ctx, out); if (voiceOn) voices.prepare(cast);
}
export function toggleMute() { muted = !muted; if (ctx) out.gain.value = muted ? 0 : 0.5; return muted; }

function hiss(freq: number, q: number, len: number, vol: number, to = freq, type: BiquadFilterType = 'bandpass', delay = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, len);
}
function tone(from: number, to: number, len: number, vol: number, type: OscillatorType = 'sine', delay = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
const drum = (delay: number, vol = 0.9) => { tone(150, 62, 0.5, vol, 'sine', delay); hiss(900, 0.7, 0.07, vol * 0.5, 300, 'lowpass', delay); };

/** ngựa hí: tiếng rung cao vút rồi tuột dần xuống, lẫn hơi thở */
function whinny(vol = 0.3) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, len = 1.15, o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), dep = ctx.createGain(), trem = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o2.type = 'triangle';
  for (const [q, k] of [[o, 1], [o2, 2.01]] as const) { q.frequency.setValueAtTime(620 * k, t); q.frequency.linearRampToValueAtTime(1180 * k, t + 0.16); q.frequency.linearRampToValueAtTime(980 * k, t + 0.5); q.frequency.exponentialRampToValueAtTime(380 * k, t + len); }
  lfo.frequency.setValueAtTime(15, t); lfo.frequency.linearRampToValueAtTime(9, t + len); dep.gain.value = 90; lfo.connect(dep); dep.connect(o.frequency); dep.connect(o2.frequency);
  const sh = ctx.createGain(); sh.gain.value = 0.35; trem.gain.value = 0.65; lfo.connect(sh).connect(trem.gain);
  f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(1700, t); f.frequency.linearRampToValueAtTime(1000, t + len);
  g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + 0.07); g.gain.setValueAtTime(vol, t + 0.55); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(trem); o2.connect(trem); trem.connect(f).connect(g).connect(out); for (const q of [o, o2, lfo]) { q.start(t); q.stop(t + len); }
  hiss(2600, 1, 0.5, vol * 0.5, 1400, 'bandpass', 0.05); hiss(500, 1.2, 0.35, vol * 0.8, 260, 'bandpass', 0.95); // cuối câu thở phì
}
/** một vó nện xuống sàn gỗ */
const clop = (delay: number, vol = 0.5) => { tone(230, 95, 0.07, vol, 'triangle', delay); hiss(1500, 1.6, 0.035, vol * 0.7, 700, 'bandpass', delay); };

export function play(sim: Sim) {
  for (const e of sim.events) {
    switch (e.type) {
      case 'swing': hiss(e.heavy ? 500 : 900, 1.4, e.heavy ? 0.2 : 0.12, 0.16, e.heavy ? 1600 : 2400); break;
      case 'hit': {
        const p = Math.min(1.4, e.power / 24);
        tone(190 - p * 40, 45, 0.12 + p * 0.09, 0.7 + p * 0.25);
        hiss(2600, 0.6, 0.06 + p * 0.03, 0.55, 500);
        if (e.counter) tone(880, 320, 0.1, 0.16, 'square');
        break;
      }
      case 'guard': tone(420, 210, 0.07, 0.28, 'triangle'); hiss(1500, 2, 0.05, 0.28, 900); break;
      case 'land': tone(95, 38, 0.24, 0.8); hiss(420, 0.7, 0.18, 0.4, 120, 'lowpass'); break;
      case 'grab': hiss(700, 1, 0.09, 0.3, 350); break;
      case 'ddos': if (e.what === 'type') for (let i = 0; i < 11; i++) hiss(2600 + (i * 677) % 1500, 3, 0.03, 0.28, 1800, 'bandpass', i * 0.045); else if (e.what === 'send') { hiss(900, 1.5, 0.3, 0.35, 5200); for (let i = 0; i < 6; i++) tone(i % 2 ? 1320 : 1760, i % 2 ? 1320 : 1760, 0.035, 0.12, 'square', i * 0.04); } else if (e.what === 'cut') { tone(620, 70, 0.55, 0.3, 'sawtooth'); hiss(2400, 0.7, 0.5, 0.35, 500); tone(440, 440, 0.12, 0.16, 'square', 0.6); tone(330, 330, 0.2, 0.16, 'square', 0.78); } else if (e.what === 'back') { tone(523, 523, 0.1, 0.2, 'triangle'); tone(784, 784, 0.18, 0.2, 'triangle', 0.11); } else tone(300, 180, 0.25, 0.15, 'square'); break;
      case 'coffee': if (e.what === 'offer') { tone(1850, 1830, 0.25, 0.1, 'triangle'); tone(2350, 2330, 0.3, 0.07, 'triangle', 0.08); } else if (e.what === 'toss') { hiss(700, 1, 0.22, 0.5, 2600); hiss(2400, 0.8, 0.25, 0.25, 900, 'bandpass', 0.08); } else { hiss(1500, 0.8, 0.3, 0.6, 400); hiss(6000, 1, 0.6, 0.2, 3500); } break;
      case 'orb': if (e.what === 'charge') { tone(90, 330, 0.7, 0.2, 'sawtooth'); hiss(1200, 2, 0.7, 0.2, 5200); } else if (e.what === 'born') { tone(330, 660, 0.25, 0.22, 'triangle'); hiss(5000, 1, 0.25, 0.3, 2000); } else if (e.what === 'gone') hiss(3000, 1.2, 0.2, 0.2, 600); else { tone(130, 96, 0.18, 0.2, 'sawtooth'); hiss(5400, 1.5, 0.16, 0.38, 2600); } break;
      case 'hatch': if (e.what === 'pull') { hiss(4200, 3, 0.25, 0.14, 2600); tone(100, 104, 0.35, 0.08, 'sawtooth'); /* nhỏ thôi, Thầy Bảy đang nói */ } else { for (const [f, d] of e.what === 'open' ? [[310, 0], [470, 0.05]] : [[240, 0], [180, 0.04]]) tone(f, f * 0.93, 0.3, 0.2, 'triangle', d); hiss(900, 0.8, 0.12, 0.4, 300); } break;
      case 'buff': if (e.what === 'rip') { hiss(3200, 0.9, 0.28, 0.5, 900); hiss(1800, 1.2, 0.2, 0.3, 500); } else if (e.what === 'flex') { drum(0, 1); drum(0.18, 0.8); tone(110, 165, 0.5, 0.3, 'sawtooth'); } else if (e.what === 'heave') { tone(420, 300, 0.12, 0.14, 'triangle'); hiss(500, 0.6, 0.35, 0.3, 1600); } else if (e.what === 'bash') { drum(0, 1.1); for (const [f, d] of [[620, 0], [930, 0.03], [510, 0.12]]) tone(f, f * 0.96, 0.35, 0.16, 'triangle', d); hiss(1400, 0.6, 0.3, 0.6, 300); } else { hiss(500, 0.7, 0.4, 0.4, 2600); drum(0, 0.8); } break;
      case 'whirl':
        if (e.what === 'wrap') { for (let i = 0; i < 4; i++) hiss(700 + i * 160, 1.4, 0.12, 0.35, 2400, 'bandpass', i * 0.095); tone(260, 180, 0.1, 0.3, 'triangle', 0.4); }
        else if (e.what === 'turn') hiss(420, 0.9, 0.42, 0.45, 1500);
        else for (let i = 0; i < 6; i++) tone(980 - i * 60, 1240 - i * 70, 0.12, 0.12, 'triangle', i * 0.13);
        break;
      case 'steed':
        if (e.what === 'neigh') whinny();
        else if (e.what === 'run') for (let i = 0; i < 4; i++) for (const [d, v] of [[0, 0.5], [0.05, 0.4], [0.12, 0.6]]) clop(i * 0.27 + d, v);
        else if (e.what === 'skid') { hiss(900, 0.8, 0.35, 0.4, 350); clop(0.05, 0.4); clop(0.13, 0.5); clop(0.22, 0.4); }
        else if (e.what === 'kick') { clop(0, 0.9); drum(0, 0.9); hiss(700, 0.8, 0.16, 0.4, 2400); }
        break;
      case 'hoist': if (e.what === 'toss') { hiss(500, 0.7, 0.4, 0.4, 2600); drum(0, 0.8); } else tone(240, 420, 0.25, 0.14, 'triangle'); break;
      case 'cart': if (e.what === 'kick') { drum(0, 0.9); tone(880, 640, 0.18, 0.16, 'triangle'); hiss(500, 0.5, 0.6, 0.3, 1400); } else tone(420, 300, 0.12, 0.1, 'triangle'); break;
      case 'power': if (e.what === 'full') { tone(520, 780, 0.12, 0.22, 'triangle'); tone(780, 1040, 0.22, 0.22, 'triangle', 0.1); } else if (e.what === 'zen') { tone(262, 260, 1.4, 0.2); tone(524, 521, 1, 0.08); tone(786, 780, 0.6, 0.04); } else tone(150, 110, 0.12, 0.2, 'square'); break;
      case 'super': hiss(400, 0.8, 0.5, 0.45, 3200); tone(70, 210, 0.5, 0.5, 'triangle'); drum(0.02); drum(0.5, 0.6); break;
      case 'pound': tone(e.last ? 150 : 210, 48, e.last ? 0.24 : 0.1, e.last ? 0.95 : 0.6); hiss(e.last ? 1800 : 2800, 0.7, e.last ? 0.12 : 0.05, 0.5, 500); break;
      case 'spear':
        if (e.what === 'throw') { hiss(900, 1.2, 0.3, 0.5, 3600); tone(300, 620, 0.16, 0.14, 'triangle'); }
        else if (e.what === 'pick') { tone(1250, 1180, 0.14, 0.14, 'triangle'); hiss(3000, 2, 0.06, 0.2, 1800); }
        else { for (const [f, d] of e.what === 'stick' ? [[1650, 0], [1480, 0.05]] : [[1900, 0], [1500, 0.09], [2100, 0.16]]) tone(f, f * 0.97, 0.18, 0.13, 'triangle', d); if (e.what === 'stick') tone(170, 60, 0.1, 0.6); }
        break;
      case 'garlic':
        if (e.what === 'jam') { tone(210, 70, 0.12, 0.6); hiss(1700, 1.6, 0.09, 0.5, 600); hiss(900, 3, 0.12, 0.3, 500, 'bandpass', 0.09); }
        else if (e.what === 'cough') { hiss(850, 2.2, 0.1, 0.5, 420); tone(230, 130, 0.09, 0.25, 'sawtooth'); hiss(700, 2.2, 0.12, 0.4, 360, 'bandpass', 0.13); }
        else { hiss(1300, 1, 0.22, 0.6, 300); tone(300, 90, 0.2, 0.3, 'sawtooth'); }
        break;
      case 'lock':
        if (e.what === 'snap') { for (const [f, d] of [[1500, 0], [900, 0.03], [1250, 0.055]]) { hiss(f * 2, 2.5, 0.035, 0.75, f, 'bandpass', d); tone(f / 2, f / 5, 0.05, 0.35, 'square', d); } tone(140, 50, 0.22, 0.7); }
        else if (e.what === 'tap') { tone(180, 90, 0.06, 0.4); hiss(1500, 1.4, 0.04, 0.3, 700); }
        else { hiss(650, 3, 0.2, 0.32, 1300); tone(150, 105, 0.16, 0.24, 'triangle'); }
        break;
      case 'choke':
        if (e.what === 'beat') { hiss(700, 3, 0.16, 0.3, 1500); tone(170, 120, 0.12, 0.2, 'triangle'); }
        else hiss(900, 1.2, 0.4, 0.4, 3600);
        break;
      case 'squad':
        if (e.what === 'call') { drum(0, 0.8); drum(0.22, 0.9); }
        else if (e.what === 'enter') for (let i = 0; i < 9; i++) drum(0.2 + i * 0.13, 0.35 + i * 0.05);
        else if (e.what === 'charge') { tone(70, 640, 0.7, 0.16, 'sawtooth'); hiss(1800, 2, 0.7, 0.2, 7000); }
        else if (e.what === 'lock') tone(880, 1300, 0.12, 0.18, 'square');
        else hiss(6000, 0.8, 0.3, 0.45, 900);
        break;
      case 'court':
        if (e.what === 'call') { drum(0, 0.8); drum(0.25, 1); }
        else if (e.what === 'enter') { tone(196, 188, 1.6, 0.34, 'triangle'); tone(293, 284, 1.2, 0.14); hiss(2400, 1.2, 0.5, 0.2, 700); for (let i = 0; i < 6; i++) drum(0.25 + i * 0.2, 0.6); }
        else if (e.what === 'verdict') { for (const at of [0, 0.42]) drum(at, 1); tone(820, 520, 0.08, 0.4, 'square'); }
        else if (e.what === 'rush') { hiss(500, 0.9, 0.6, 0.4, 2600); for (let i = 0; i < 5; i++) drum(i * 0.12, 0.7); }
        else if (e.what === 'lock') tone(880, 1300, 0.12, 0.18, 'square');
        break;
      case 'mob':
        if (e.what === 'call') { drum(0, 0.8); drum(0.18, 0.8); drum(0.36, 1); }
        else if (e.what === 'enter') for (let i = 0; i < 11; i++) drum(0.1 + i * 0.12, 0.35 + i * 0.05);
        else if (e.what === 'rush') { hiss(500, 0.9, 0.6, 0.4, 2600); for (let i = 0; i < 5; i++) drum(i * 0.12, 0.6); }
        else if (e.what === 'lock') tone(880, 1300, 0.12, 0.18, 'square');
        break;
      case 'cane': // tre quất vào lưng: tiếng vút rồi tiếng đét khô
        if (e.what === 'turn') hiss(600, 1.4, 0.26, 0.35, 2000);
        else { hiss(3400, 0.9, e.last ? 0.1 : 0.06, e.last ? 1 : 0.75, 900); tone(e.last ? 760 : 940, 260, 0.06, 0.4, 'triangle'); tone(1700, 1200, 0.03, 0.16, 'square'); }
        break;
      case 'hip': hiss(700, 1.6, 0.2, 0.32, 2200); break;
      case 'swoop':
        if (e.what === 'call') { for (let i = 0; i < 16; i++) drum(i * 0.05, 0.2 + i * 0.02); hiss(900, 1.2, 0.3, 0.25, 2600); }
        else if (e.what === 'sway') { hiss(380, 1.1, 0.42, 0.4, 1500); tone(150, 210, 0.3, 0.06, 'sawtooth'); drum(0, 0.6); }
        else if (e.what === 'lock') { tone(990, 1400, 0.12, 0.18, 'square'); for (let i = 0; i < 6; i++) drum(i * 0.05, 0.35 + i * 0.08); }
        else if (e.what === 'go') { hiss(500, 0.8, 0.55, 0.75, 4200); tone(220, 780, 0.42, 0.16, 'triangle'); }
        else hiss(2400, 1, 0.4, 0.3, 400);
        break;
      case 'bot':
        if (e.what === 'key') for (let i = 0; i < 3; i++) { hiss(3600 + Math.random() * 1600, 2.5, 0.025, 0.4, 2200, 'bandpass', i * 0.042); tone(260 + Math.random() * 90, 170, 0.025, 0.12, 'square', i * 0.042); }
        else if (e.what === 'granted') { hiss(2200, 1, 0.07, 0.6, 900); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.13, 0.17, 'square', 0.06 + i * 0.09)); hiss(300, 0.6, 1.1, 0.35, 2400, 'bandpass', 0.45); }
        else if (e.what === 'enter') { tone(110, 28, 0.6, 1); hiss(500, 0.6, 0.45, 0.8, 90, 'lowpass'); hiss(3000, 3, 0.2, 0.25, 1200, 'bandpass', 0.05); tone(180, 520, 0.4, 0.12, 'sawtooth', 0.3); }
        else if (e.what === 'lock') { tone(1500, 1500, 0.06, 0.2, 'square'); tone(1500, 1500, 0.06, 0.2, 'square', 0.11); hiss(700, 2, 0.35, 0.25, 2600, 'bandpass', 0.1); }
        else if (e.what === 'shot') { hiss(2400, 0.6, 0.07, 0.75, 500); tone(230, 60, 0.07, 0.6, 'square'); }
        else if (e.what === 'leave') hiss(350, 0.6, 1.3, 0.45, 2600);
        break;
      case 'crew':
        if (e.what === 'call') for (let i = 0; i < 12; i++) { drum(i * 0.25, i % 2 ? 0.35 : 0.65); hiss(700, 1.4, 0.12, 0.2, 2200, 'bandpass', i * 0.25 + 0.12); }
        else if (e.what === 'smash' || e.what === 'break') { hiss(5200, 0.7, 0.35, 0.6, 7500, 'highpass'); for (const [f, d] of [[3100, 0], [4300, 0.03], [2500, 0.07], [5200, 0.11], [3700, 0.16]]) tone(f, f * 0.96, 0.16, 0.12, 'triangle', d); }
        else if (e.what === 'lock') tone(880, 1300, 0.12, 0.18, 'square');
        else if (e.what === 'throw') hiss(700, 1.4, 0.3, 0.35, 2800);
        break;
      case 'zap':
        if (e.what === 'beat') { tone(122, 96, 0.17, 0.2, 'sawtooth'); tone(61, 52, 0.17, 0.16, 'square'); hiss(5200, 1.5, 0.15, 0.4, 3000); }
        else if (e.what === 'jolt') { tone(130, 100, 0.2, 0.18, 'sawtooth'); hiss(5600, 1.5, 0.2, 0.35, 2600); }
        else { hiss(6000, 0.6, 0.5, 0.6, 300); drum(0, 1); }
        break;
      case 'bike':
        if (e.what === 'whistle') { tone(1500, 2700, 0.16, 0.22); tone(2700, 1700, 0.26, 0.22, 'sine', 0.17); tone(1700, 2900, 0.2, 0.2, 'sine', 0.44); }
        else if (e.what === 'horn') for (const f of [415, 520]) tone(f, f * 0.99, 0.17, 0.13, 'square');
        else if (e.what === 'land') { tone(110, 40, 0.22, 0.8); hiss(3200, 1.2, 0.35, 0.25, 1500); }
        else if (e.what === 'go' || e.what === 'jump') hiss(2400, 3, 0.45, 0.16, 1500);
        break;
      case 'escape': tone(520, 780, 0.12, 0.25, 'triangle'); break;
      case 'round': drum(0.1); drum(0.55); break;
      case 'fight': drum(0); drum(0.13, 0.7); drum(0.26); break;
      case 'over': for (let i = 0; i < 7; i++) drum(0.25 + i * 0.11, 0.5 + i * 0.06); hiss(900, 0.4, 1.8, 0.22, 1300, 'bandpass', 0.2); break;
      case 'match': drum(0); drum(0.3); drum(0.6); break;
    }
  }
}

/** tiếng máy xe: cao độ và độ lớn bám theo tốc độ; gọi mỗi khung hình */
export function engine(sim: Sim, on: boolean) {
  if (!ctx || ctx.state !== 'running') return;
  const b = on ? sim.bike : null;
  if (!motor) {
    if (!b) return;
    const a = ctx.createOscillator(), c = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    a.type = 'sawtooth'; c.type = 'square'; f.type = 'lowpass'; f.Q.value = 2; g.gain.value = 0;
    a.connect(f); c.connect(f); f.connect(g).connect(out); a.start(); c.start();
    motor = { a, b: c, f, g };
  }
  const t = ctx.currentTime, set = (p: AudioParam, v: number, k: number) => p.setTargetAtTime(v, t, k);
  if (!b) { set(motor.g.gain, 0, 0.08); return; }
  // nẹt pô khi chờ lao vào, sang số khi chạy
  const rev = b.phase === 'horn' ? 0.55 + 0.45 * Math.sin(b.t * 0.42) : b.v < 0.03 ? 0.12 : 0.35 + ((b.v * 7) % 0.9) * 0.55 + b.v * 0.5;
  const far = Math.min(1, 9 / (4 + Math.max(0, b.phase === 'arrive' ? Math.hypot(b.x, b.z) : 0)));
  set(motor.a.frequency, 48 + rev * 105, 0.05); set(motor.b.frequency, (48 + rev * 105) * 0.502, 0.05);
  set(motor.f.frequency, 380 + rev * 1500, 0.06); set(motor.g.gain, (0.07 + rev * 0.1) * far, 0.06);
}
