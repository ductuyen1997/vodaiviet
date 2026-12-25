import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { LobbyRoom } from '../server/worker';

/** Cloudflare giả: chỉ đủ các hàm mà worker.ts gọi tới */
class Sock { got: any[] = []; att: unknown; shut = 0; send(t: string) { this.got.push(JSON.parse(t)); } close(c = 1000) { this.shut = c; } serializeAttachment(v: unknown) { this.att = structuredClone(v); } deserializeAttachment() { return structuredClone(this.att); } }
let made: Sock[][] = [];
beforeEach(() => {
  made = [];
  let n = 0; vi.stubGlobal('crypto', { randomUUID: () => `id${++n}` }); // Node 18 chưa có sẵn
  vi.stubGlobal('WebSocketPair', class { 0 = new Sock(); 1 = new Sock(); constructor() { made.push([this[0], this[1]]); } });
  vi.stubGlobal('WebSocketRequestResponsePair', class {});
  vi.stubGlobal('Response', class { status: number; constructor(public body: unknown, o: { status?: number } = {}) { this.status = o.status ?? 200; } });
});
function state() {
  const live: { ws: Sock; tags: string[] }[] = [];
  return { live, acceptWebSocket: (ws: any, tags: string[] = []) => { live.push({ ws, tags }); }, getWebSockets: (t?: string) => live.filter(l => !t || l.tags.includes(t)).map(l => l.ws) as any[], setWebSocketAutoResponse() {} };
}
const Q = JSON.stringify({ t: 'queue', v: 'v1', char: 'lam' });

describe('máy chủ Cloudflare', () => {
  it('ghép cặp, và nhớ được các cặp sau khi ngủ rồi thức dậy', () => {
    const st = state(); let room = new LobbyRoom(st as any);
    expect(room.fetch().status).toBe(101); room.fetch(); const [a, b] = made.map(p => p[1]) as any[];
    room.webSocketMessage(a, Q); room = new LobbyRoom(st as any); room.webSocketMessage(b, Q);
    expect(a.got.at(-1)).toMatchObject({ t: 'match', side: 0 }); expect(b.got.at(-1)).toMatchObject({ t: 'match', side: 1 });
    room = new LobbyRoom(st as any); room.webSocketMessage(a, '{"t":"r","d":"x"}'); expect(b.got.at(-1)).toEqual({ t: 'r', d: 'x' });
    st.live.shift(); room.webSocketClose(a); expect(b.got.at(-1)).toEqual({ t: 'gone' });
    room.webSocketMessage(b, new ArrayBuffer(4)); expect(b.shut).toBe(1003);
  });
  it('chỉ nhận kết nối từ trang game', async () => {
    const fetch = vi.fn(async () => 'ok'), env = { ORIGINS: 'https://a.example, https://b.example', LOBBY: { idFromName: (n: string) => n, get: () => ({ fetch }) } } as any;
    const req = (h: Record<string, string>) => ({ headers: new Headers(h) }) as Request;
    expect((await worker.fetch(req({}), env)).status).toBe(200);
    expect((await worker.fetch(req({ upgrade: 'websocket', origin: 'https://evil.example' }), env)).status).toBe(403);
    expect((await worker.fetch(req({ upgrade: 'websocket' }), env)).status).toBe(403); expect(fetch).not.toHaveBeenCalled();
    expect(await worker.fetch(req({ upgrade: 'websocket', origin: 'https://b.example' }), env)).toBe('ok');
  });
});
