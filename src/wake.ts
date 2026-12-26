/** Giữ cho máy phát tiếng luôn sống, nhất là trên iPhone: iOS chỉ mở tiếng khi nhấc ngón tay, ngắt tiếng khi có cuộc gọi hay Siri,
 * và đôi khi báo "running" mà đồng hồ âm thanh đứng yên. Không đụng tới document nên kiểm thử được. */
export interface Clocked { readonly state: string; readonly currentTime: number; resume(): Promise<void>; suspend(): Promise<void>; close(): Promise<void>; onstatechange?: unknown }

/** đứng đồng hồ quá lâu, hoặc gọi mở mãi không được, thì coi như hỏng (mili giây) */
const STUCK = 900, NUDGE = 2500;

export class Wake<T extends Clocked> {
  ctx: T | null = null;
  private seen = -1; private seenAt = 0; private asked = 0; private nudged = 0; private away = false;
  constructor(private make: () => T, private now: () => number) {}

  /** gọi trong lúc người chơi chạm hay bấm phím; trả về true nếu vừa dựng máy phát mới */
  gesture(): boolean {
    const c = this.ctx, t = this.now();
    if (c && !this.dead(t)) { if (c.state !== 'running') { this.asked ||= t; this.start(c); } return false; }
    if (c) { c.onstatechange = null; void c.close().catch(() => {}); }
    const n = this.ctx = this.make(); this.seen = -1; this.seenAt = t; this.nudged = t; this.asked = n.state === 'running' ? 0 : t;
    // hết cuộc gọi thì iOS chuyển trạng thái: thử mở lại ngay, không được thì chờ lần chạm sau
    n.onstatechange = () => { if (n !== this.ctx) return; if (n.state === 'running') { this.asked = 0; this.seenAt = this.now(); } else if (!this.away) this.start(n); };
    this.start(n); return true;
  }
  /** gọi mỗi khung hình: theo dõi đồng hồ âm thanh */
  tick() {
    const c = this.ctx, t = this.now(); if (!c || this.away) return;
    if (c.state !== 'running') { this.seenAt = t; return; }
    this.asked = 0;
    if (c.currentTime !== this.seen) { this.seen = c.currentTime; this.seenAt = t; }
    else if (t - this.seenAt > STUCK && t - this.nudged > NUDGE) { this.nudged = t; void c.suspend().then(() => { if (!this.away) this.start(c); }).catch(() => {}); }
  }
  hide() { this.away = true; void this.ctx?.suspend().catch(() => {}); }
  show() { this.away = false; this.seenAt = this.now(); this.asked = 0; if (this.ctx && this.ctx.state !== 'running') this.start(this.ctx); }

  private start(c: T) { void c.resume().catch(() => {}); }
  private dead(t: number) {
    const c = this.ctx!;
    return c.state === 'closed' || (c.state === 'running' ? t - this.seenAt > STUCK : this.asked > 0 && t - this.asked > STUCK);
  }
}
