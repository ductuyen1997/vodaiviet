/** Nối hai người chơi: vào sảnh, ghép cặp, nối thẳng bằng WebRTC, không nối thẳng được thì nhờ sảnh chuyển lời. */
import { cleanName } from '../name';
import type { CupView } from '../../server/cup';
import { CHAR_IDS, type CharId } from '../sim/chars';

declare const __RULES__: string;
/** địa chỉ sảnh: lúc chạy thử là /lobby của chính máy này, bản đưa lên mạng lấy từ biến VITE_LOBBY */
const LOBBY: string = import.meta.env.VITE_LOBBY || (import.meta.env.DEV ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/lobby` : '');
export const onlineReady = !!LOBBY;
export type Want = { t: 'queue' } | { t: 'host'; code?: string; key?: string } | { t: 'join'; code: string }
  | { t: 'cups' } | { t: 'cup-new'; size: 4 | 8; open: boolean; key: string } | { t: 'cup-in'; code: string; key: string };
export type Trouble = 'code' | 'version' | 'lobby' | 'full' | 'moved' | 'over';
const WHY = ['version', 'full', 'moved', 'over'] as const;
/** giải đang nhận người, ai cũng vào được */
export interface OpenCup { code: string; size: number; n: number; by: string }
/** trận thứ mấy của giải, đấu lại lần mấy */
export interface CupGame { g: number; n: number }
export interface Handlers {
  waiting(code: string | undefined): void;
  match(side: 0 | 1, chars: [CharId, CharId], names: [string, string], cup: CupGame | undefined): void;
  packet(text: string): void;
  /** đối thủ muốn đấu lại, bằng nhân vật này */
  again(char: CharId): void;
  gone(): void;
  trouble(why: Trouble): void;
  cup?(v: CupView): void;
  cups?(list: OpenCup[]): void;
  /** mất kết nối giữa giải (đang tự nối lại), hoặc vừa nối lại được */
  line?(up: boolean): void;
}

export class Online {
  private ws!: WebSocket;
  private pc: RTCPeerConnection | null = null;
  private line: RTCDataChannel | null = null;
  private ice: RTCIceCandidateInit[] = []; private described = false;
  private beat = 0; private over = false; private skip = false; private playing = false; private calls = 0;
  /** đang ở trong giải: rớt mạng thì tự nối lại, trận đang đấu vẫn chạy */
  private inCup = false; private tries = 0;
  constructor(private want: Want, private char: CharId, private name: string, private on: Handlers) { this.open(); }
  private open() {
    const { on } = this;
    this.ws = new WebSocket(LOBBY);
    this.ws.onopen = () => { this.tell({ ...this.want, v: __RULES__, char: this.char, name: this.name }); this.beat = window.setInterval(() => { if (this.ws.readyState === 1) this.ws.send('ping'); }, 25000); };
    this.ws.onmessage = e => { if (!this.over && typeof e.data === 'string' && e.data !== 'pong') void this.hear(e.data); };
    // đang đấu mà đã nối thẳng thì rớt sảnh cũng không sao; đối thủ im lặng lâu thì trận đấu tự biết
    this.ws.onclose = () => { clearInterval(this.beat);
      if (!this.over && (this.inCup || this.want.t === 'cup-in') && this.tries++ < (this.inCup ? 60 : 4)) { on.line?.(false); setTimeout(() => { if (!this.over) this.open(); }, Math.min(5000, 500 * this.tries)); return; }
      if (!this.over && !(this.playing && this.direct)) { this.over = true; if (this.playing) on.gone(); else on.trouble('lobby'); }
    };
  }
  get direct() { return this.line?.readyState === 'open'; }
  private tell(m: object) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }

  private async hear(text: string) {
    let m; try { m = JSON.parse(text); } catch { return; }
    if (m.t === 'waiting') this.on.waiting(/^[A-Z2-9]{5}$/.test(m.code) ? m.code : undefined);
    else if (m.t === 'error') { this.close(); this.on.trouble(WHY.find(w => w === m.why) ?? 'code'); }
    else if (m.t === 'cups') { if (Array.isArray(m.list)) this.on.cups?.(m.list.filter((c: OpenCup) => c && /^[A-Z2-9]{5}$/.test(c.code) && Number.isInteger(c.size) && Number.isInteger(c.n))); }
    else if (m.t === 'cup') {
      if (!/^[A-Z2-9]{5}$/.test(m.code) || m.size !== 4 && m.size !== 8 || !Array.isArray(m.slots) || !Array.isArray(m.games)) return;
      if (this.want.t === 'cup-new') this.want = { t: 'cup-in', code: m.code, key: this.want.key };
      this.inCup = true; this.tries = 0; this.on.line?.(true); this.on.cup?.(m);
    }
    else if (m.t === 'gone') { if (this.playing) { this.close(); this.on.gone(); } }
    else if (m.t === 'r') { if (typeof m.d === 'string') this.on.packet(m.d); }
    else if (m.t === 'match') {
      if (!Array.isArray(m.chars) || m.chars.length !== 2 || !m.chars.every((c: CharId) => CHAR_IDS.includes(c)) || m.side !== 0 && m.side !== 1) { this.close(); return this.on.trouble('version'); }
      const names = [0, 1].map(i => cleanName(m.names?.[i])) as [string, string], cup = m.cup && Number.isInteger(m.cup.g) && Number.isInteger(m.cup.n) ? { g: m.cup.g, n: m.cup.n } : undefined;
      this.hang(); this.playing = true; void this.dial(m.side); this.on.match(m.side, m.chars, names, cup); }
    else if (m.t === 'sig' && m.d) {
      if (m.d.again) { if (CHAR_IDS.includes(m.d.again)) this.on.again(m.d.again); return; }
      try {
        if (!this.pc) return;
        if (m.d.sdp) {
          await this.pc.setRemoteDescription(m.d.sdp); this.described = true; for (const c of this.ice.splice(0)) await this.pc.addIceCandidate(c);
          if (m.d.sdp.type === 'offer') { await this.pc.setLocalDescription(); this.tell({ t: 'sig', d: { sdp: this.pc.localDescription } }); }
        } else if (m.d.ice) { if (this.described) await this.pc.addIceCandidate(m.d.ice); else this.ice.push(m.d.ice); }
      } catch { /* không nối thẳng được thì vẫn còn đường vòng */ }
    }
  }
  private async dial(side: 0 | 1) {
    if (typeof RTCPeerConnection === 'undefined') return;
    try {
      const pc = this.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
      pc.onicecandidate = e => { if (e.candidate) this.tell({ t: 'sig', d: { ice: e.candidate } }); };
      const use = (l: RTCDataChannel) => { this.line = l; l.onmessage = e => { if (!this.over && typeof e.data === 'string') this.on.packet(e.data); }; };
      if (side === 0) { use(pc.createDataChannel('phim', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(); this.tell({ t: 'sig', d: { sdp: pc.localDescription } }); }
      else pc.ondatachannel = e => use(e.channel);
    } catch { /* đi đường vòng */ }
  }
  /** gửi phím; đường vòng chỉ gửi một nửa số gói cho đỡ tốn, mỗi gói vốn đã chứa mọi phím chưa nhận. quiet: đối thủ đang im lặng thì gọi thưa thôi */
  send(packet: string, quiet = false) {
    if (quiet && this.calls++ % 10) return;
    if (this.direct) { try { this.line!.send(packet); return; } catch { /* vừa đứt */ } }
    if ((this.skip = !this.skip)) this.tell({ t: 'r', d: packet });
  }
  /** ngắt đường nối thẳng của trận vừa xong, vẫn ở lại sảnh */
  hang() { this.pc?.close(); this.pc = this.line = null; this.ice = []; this.described = false; this.playing = false; }
  /** lời gửi cho giải đấu */
  cup(m: { t: 'cup-seat'; slot: number } | { t: 'cup-char'; char: CharId } | { t: 'cup-go' | 'cup-ok' | 'cup-still' } | { t: 'cup-end'; g: number; n: number; win: number; score?: [number, number] }) {
    if (m.t === 'cup-char') this.char = m.char;
    this.tell(m);
  }
  askCups() { this.tell({ t: 'cups', v: __RULES__ }); }
  again(char: CharId) { this.tell({ t: 'sig', d: { again: char } }); }
  close() { if (this.over) return; this.over = true; this.tell({ t: 'leave' }); clearInterval(this.beat); this.pc?.close(); this.ws.close(); }
}
