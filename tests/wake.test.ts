import { describe, expect, it } from 'vitest';
import { Wake, type Clocked } from '../src/wake';

/** máy phát giả: ok = iOS có cho mở không, frozen = báo running mà đồng hồ đứng */
class Fake implements Clocked {
  state = 'suspended'; currentTime = 0; ok = true; frozen = false; closed = false; onstatechange: (() => void) | null = null;
  go(s: string) { if (this.state !== s) { this.state = s; this.onstatechange?.(); } }
  async resume() { if (!this.ok) throw new Error('InvalidStateError'); this.go('running'); }
  async suspend() { this.go('suspended'); }
  async close() { this.closed = true; this.state = 'closed'; }
}
const rig = () => {
  let t = 1000; const made: Fake[] = []; let ok = true;
  const w = new Wake(() => { const f = new Fake(); f.ok = ok; made.push(f); return f; }, () => t);
  const run = async (ms: number) => { for (let i = 0; i < ms; i += 16) { t += 16; const c = w.ctx; if (c?.state === 'running' && !c.frozen) c.currentTime += 0.016; w.tick(); await Promise.resolve(); await Promise.resolve(); } };
  return { w, made, run, allow: (v: boolean) => { ok = v; if (w.ctx) w.ctx.ok = v; } };
};

describe('giữ tiếng trên iPhone', () => {
  it('chạm lần đầu là có tiếng; chạm liên tục không dựng lại', async () => {
    const { w, made, run } = rig(); expect(w.gesture()).toBe(true); await run(200);
    for (let i = 0; i < 40; i++) { expect(w.gesture()).toBe(false); await run(100); }
    expect(made.length).toBe(1); expect(w.ctx!.state).toBe('running');
  });
  it('cuộc gọi tới rồi hết: tự mở lại, hoặc mở ở lần chạm sau', async () => {
    const { w, made, run, allow } = rig(); w.gesture(); await run(300);
    allow(false); made[0].go('interrupted'); await run(5000); allow(true); made[0].go('suspended'); await run(50); expect(made[0].state).toBe('running');
    allow(false); made[0].go('interrupted'); await run(5000); allow(true); w.gesture(); await run(50); expect(made[0].state).toBe('running'); expect(made.length).toBe(1);
  });
  it('mở mãi không được thì lần chạm sau dựng máy phát mới', async () => {
    const { w, made, run } = rig(); w.gesture(); await run(300); made[0].ok = false; made[0].go('interrupted'); await run(100);
    w.gesture(); await run(1200); expect(w.gesture()).toBe(true); await run(100); expect(made.length).toBe(2); expect(made[0].closed).toBe(true); expect(made[1].state).toBe('running');
  });
  it('báo running mà đồng hồ đứng: chạm là dựng lại', async () => {
    const { w, made, run } = rig(); w.gesture(); await run(300); made[0].frozen = true; await run(1500); expect(w.gesture()).toBe(true); await run(100); expect(made[1].currentTime).toBeGreaterThan(0);
  });
  it('chuyển sang app khác thì im, không tự kêu; quay lại thì kêu tiếp và không dựng lại nhầm', async () => {
    const { w, made, run } = rig(); w.gesture(); await run(300); w.hide(); await run(20000); expect(made[0].state).toBe('suspended');
    w.show(); w.gesture(); await run(200); expect(made[0].state).toBe('running'); expect(w.gesture()).toBe(false); expect(made.length).toBe(1);
  });
});
