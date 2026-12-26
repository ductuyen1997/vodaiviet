/** Máy chủ ghép cặp trên Cloudflare Workers. Cách đưa lên: xem README, mục "Chơi online". */
import type { Cup } from './cup';
import { Lobby, type Card, type Peer, type Shelf } from './lobby';

// khai báo gọn phần dùng tới của Cloudflare, khỏi cài thêm gói kiểu dữ liệu
interface Socket { send(t: string): void; close(code?: number, why?: string): void; serializeAttachment(v: unknown): void; deserializeAttachment(): unknown }
interface State { acceptWebSocket(ws: Socket, tags?: string[]): void; getWebSockets(tag?: string): Socket[]; setWebSocketAutoResponse(p: unknown): void; storage: Store }
/** bộ nhớ SQLite của Durable Object: lệnh SQL chạy xong ngay, không phải chờ */
interface Store { sql: { exec(q: string, ...v: unknown[]): { toArray(): Record<string, unknown>[] } }; setAlarm(at: number): Promise<void> }
interface Env { LOBBY: { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }; ORIGINS: string }
declare const WebSocketPair: new () => { 0: Socket; 1: Socket };
declare const WebSocketRequestResponsePair: new (ask: string, answer: string) => unknown;

const MAX = 2000;
const peer = (ws: Socket): Peer => ({ send: t => ws.send(t), close: () => ws.close(1008, 'too much'), card: () => ws.deserializeAttachment() as Card, keep: c => ws.serializeAttachment(c) });

function shelf(st: Store): Shelf {
  st.sql.exec('CREATE TABLE IF NOT EXISTS cups (code TEXT PRIMARY KEY, body TEXT NOT NULL)');
  const read = (rows: Record<string, unknown>[]) => rows.map(r => JSON.parse(r.body as string) as Cup);
  return {
    get: c => read(st.sql.exec('SELECT body FROM cups WHERE code = ?', c).toArray())[0], all: () => read(st.sql.exec('SELECT body FROM cups').toArray()),
    put: c => { st.sql.exec('INSERT OR REPLACE INTO cups (code, body) VALUES (?, ?)', c.code, JSON.stringify(c)); }, drop: c => { st.sql.exec('DELETE FROM cups WHERE code = ?', c); },
    wake: at => { void st.setAlarm(at); },
  };
}

export class LobbyRoom {
  private lobby: Lobby;
  constructor(private ctx: State) {
    this.lobby = new Lobby({ all: () => ctx.getWebSockets().map(peer), find: id => ctx.getWebSockets(id).map(peer)[0] }, undefined, undefined, shelf(ctx.storage));
    // giữ kết nối sống mà không phải thức dậy
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  fetch(): Response {
    if (this.ctx.getWebSockets().length >= MAX) return new Response('full', { status: 503 });
    const pair = new WebSocketPair(), id = crypto.randomUUID();
    this.ctx.acceptWebSocket(pair[1], [id]); pair[1].serializeAttachment({ id, at: 'idle' } satisfies Card);
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }
  webSocketMessage(ws: Socket, text: string | ArrayBuffer) { if (typeof text === 'string') this.lobby.message(peer(ws), text, ws); else ws.close(1003, 'text only'); }
  /** Cloudflare gọi khi tới giờ hẹn */
  alarm() { this.lobby.wake(); }
  webSocketClose(ws: Socket) { this.lobby.closed(peer(ws)); }
  webSocketError(ws: Socket) { this.lobby.closed(peer(ws)); }
}

export default {
  fetch(req: Request, env: Env): Response | Promise<Response> {
    if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Võ Đài Việt: sảnh ghép cặp', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    // chỉ nhận kết nối từ trang game
    if (!env.ORIGINS.split(',').map(o => o.trim()).includes(req.headers.get('Origin') ?? '')) return new Response('forbidden', { status: 403 });
    return env.LOBBY.get(env.LOBBY.idFromName('main')).fetch(req);
  },
};
