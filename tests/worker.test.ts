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
  // SQLite giả: đúng bốn câu lệnh của worker.ts
  const rows = new Map<string, string>(), alarms: number[] = [];
  const query = (q: string, v: any[]) => {
    if (q.startsWith('INSERT')) rows.set(v[0], v[1]); else if (q.startsWith('DELETE')) rows.delete(v[0]);
    else if (q.startsWith('SELECT')) return [...rows].filter(([c]) => !v.length || c === v[0]).map(([, body]) => ({ body })); else if (!q.startsWith('CREATE')) throw new Error(q);
    return [];
  };
  const live: { ws: Sock; tags: string[] }[] = [];
  return { live, rows, alarms, acceptWebSocket: (ws: any, tags: string[] = []) => { live.push({ ws, tags }); }, getWebSockets: (t?: string) => live.filter(l => !t || l.tags.includes(t)).map(l => l.ws) as any[], setWebSocketAutoResponse() {}, storage: { sql: { exec: (q: string, ...v: any[]) => { const got = query(q, v); return { toArray: () => got }; } }, setAlarm: async (at: number) => { alarms.push(at); } } };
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
  it('giải đấu còn nguyên sau khi ngủ, và hẹn giờ để tự bắt đầu', () => {
    const st = state(), wake = () => new LobbyRoom(st as any); for (let i = 0; i < 4; i++) wake().fetch(); const s = made.map(p => p[1]) as any[], who = (i: number) => ({ v: 'v1', char: 'lam', name: `N${i}`, key: `khoa-rieng-${i}` });
    wake().webSocketMessage(s[0], JSON.stringify({ t: 'cup-new', size: 4, open: true, ...who(0) })); const { code } = s[0].got[0];
    for (let i = 1; i < 4; i++) wake().webSocketMessage(s[i], JSON.stringify({ t: 'cup-in', code, ...who(i) }));
    expect(s[0].got.at(-1).slots.map((x: any) => x.name).sort()).toEqual(['N0', 'N1', 'N2', 'N3']); expect(st.alarms.at(-1)).toBeGreaterThan(Date.now());
    const now = vi.spyOn(Date, 'now'); now.mockReturnValue(st.alarms.at(-1)!); wake().alarm(); expect(s[2].got.at(-1).stage).toBe('run');
    now.mockReturnValue(st.alarms.at(-1)!); wake().alarm(); expect(s[2].got.at(-1)).toMatchObject({ t: 'match', cup: { n: 0 } }); now.mockRestore();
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
