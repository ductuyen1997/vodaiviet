/** Sảnh ghép cặp chạy kèm `npm run dev` ở đường dẫn /lobby, để thử chơi online bằng hai cửa sổ mà không cần máy chủ. */
import { createHash, randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { Plugin } from 'vite';
import { Lobby, memoryShelf, type Card, type Peer } from './lobby';

function frame(op: number, data: Buffer) {
  const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]);
  return Buffer.concat([head, data]);
}
export function devLobby(): Plugin {
  return {
    name: 'dev-lobby', apply: 'serve',
    configureServer(server) {
      const peers = new Map<string, Peer>(); let bell: ReturnType<typeof setTimeout> | undefined;
      const lobby: Lobby = new Lobby({ all: () => [...peers.values()], find: id => peers.get(id) }, undefined, undefined, memoryShelf(at => { clearTimeout(bell); bell = setTimeout(() => lobby.wake(), at - Date.now()); }));
      server.httpServer?.on('upgrade', (req: IncomingMessage, sock: Duplex) => {
        if (new URL(req.url ?? '', 'http://x').pathname !== '/lobby') return;
        const key = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
        sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`);
        let card: Card = { id: randomUUID(), at: 'idle' }, buf = Buffer.alloc(0), parts: Buffer[] = [], open = true;
        const id = card.id, peer: Peer = { send: t => { if (!open) throw new Error('closed'); sock.write(frame(1, Buffer.from(t))); }, close: () => sock.end(frame(8, Buffer.alloc(0))), card: () => card, keep: c => { card = c; } };
        const end = () => { if (!open) return; open = false; peers.delete(id); lobby.closed(peer); sock.destroy(); };
        peers.set(id, peer); sock.on('close', end); sock.on('error', end);
        sock.on('data', (d: Buffer) => {
          buf = Buffer.concat([buf, d]);
          while (buf.length >= 6) {
            let n = buf[1] & 127, at = 2; if (n === 126) { if (buf.length < 8) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) return end();
            if (buf.length < at + 4 + n) return;
            const mask = buf.subarray(at, at + 4), body = Buffer.from(buf.subarray(at + 4, at + 4 + n)).map((b, i) => b ^ mask[i % 4]), op = buf[0] & 15, last = buf[0] & 128; buf = buf.subarray(at + 4 + n);
            if (op === 8) return end();
            if (op === 9) { sock.write(frame(10, Buffer.from(body))); continue; }
            if (op > 2) continue;
            parts.push(Buffer.from(body)); if (!last) continue;
            const text = Buffer.concat(parts).toString(); parts = [];
            if (text === 'ping') sock.write(frame(1, Buffer.from('pong'))); else lobby.message(peer, text);
          }
        });
      });
    },
  };
}
