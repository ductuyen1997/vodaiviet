/** Máy đối thủ: chỉ "bấm phím" như người chơi, có độ trễ phản xạ, không gian lận chỉ số. */
import { CHARS } from './chars';
import { MOVES, total } from './moves';
import { DDOS, HULK, SWOOP, BOT, MOB, COURT, CREW, hasPole, NO_INPUT, POWER, RING, ZEN, setOf, SPEAR, SQUAD, type Input, type Sim } from './sim';

type Rel = Partial<{ f: boolean; b: boolean; u: boolean; d: boolean; p: boolean; k: boolean; g: boolean }>;
export type Level = 0 | 1 | 2;

const LEVELS = [
  { react: 19, guard: 0.35, read: 0.45, punish: 0.2, escape: 0.1, idle: 34, combo: 0.3 },
  { react: 14, guard: 0.65, read: 0.7, punish: 0.6, escape: 0.3, idle: 16, combo: 0.75 },
  { react: 10, guard: 0.88, read: 0.88, punish: 0.95, escape: 0.45, idle: 6, combo: 1 },
];

export class AI {
  private q: Rel[] = [];
  private seen = -1;
  private s: number;
  private cfg;

  constructor(private sim: Sim, private id: 0 | 1, level: Level, seed = 1) {
    this.cfg = LEVELS[level];
    this.s = seed >>> 0 || 1;
  }

  private rnd() { // xorshift, để trận đấu tái lập được
    this.s ^= this.s << 13; this.s >>>= 0;
    this.s ^= this.s >>> 17;
    this.s ^= this.s << 5; this.s >>>= 0;
    return this.s / 4294967296;
  }

  private hold(r: Rel, n: number) { for (let i = 0; i < n; i++) this.q.push(r); }
  private press(r: Rel) { this.q.push(r, {}); }
  private tap2(r: Rel) { this.q.push(r, {}, {}, r, {}); }
  private combo(end: 'p' | 'k') {
    if (hasPole(this.sim.f[this.id])) { // chuỗi binh khí chậm hơn, chỉ có P P P
      this.press({ p: true }); this.hold({}, 14); this.press({ p: true }); this.hold({}, 18); this.press({ p: true });
      return;
    }
    this.press({ p: true }); this.hold({}, 8);
    this.press({ p: true }); this.hold({}, 14);
    this.press(end === 'p' ? { p: true } : { k: true });
  }

  next(): Input {
    this.think();
    const r = this.q.shift() ?? {};
    const left = this.sim.onLeft(this.id);
    return {
      ...NO_INPUT, u: !!r.u, d: !!r.d, p: !!r.p, k: !!r.k, g: !!r.g,
      r: !!(left ? r.f : r.b), l: !!(left ? r.b : r.f),
    };
  }

  private think() {
    const { sim, cfg } = this, me = sim.f[this.id], op = sim.f[1 - this.id];
    if (sim.phase !== 'fight' || sim.hitstop > 0) return;
    const dist = sim.dist(), free = sim.isNeutral(me);
    // đang ngồi thiền: đầy rồi, bị áp sát hoặc sàn có người ngoài thì đứng dậy
    if (me.state === 'zen' && me.t > ZEN.tap && this.q.length && (me.power >= POWER.max || sim.bike || sim.squad || sim.crew || sim.mob || sim.court || sim.bot || sim.swoop || dist < 2.4 && op.state !== 'down' && this.rnd() < 1 / cfg.react * 2)) { this.q = []; return; }

    if (sim.bike) {
      // bị xe lao tới: đợi xe gần rồi bước ngang
      if (sim.bike.phase === 'charge' && sim.bike.owner !== this.id && !sim.bike.hit) {
        const mark = sim.frame - sim.bike.t, left = sim.bike.target - sim.bike.s;
        if (left > 0) {
          if (this.seen !== mark && left < 5.4 && free) { this.seen = mark; this.q = this.rnd() < cfg.guard * 0.8 ? [{ u: true }] : []; }
          return;
        }
      } else if (op.state !== 'dismount') { this.q = []; return; }
    }

    if (sim.squad && sim.squad.phase !== 'leave') {
      // vòng điện vừa chốt: rời khỏi đó
      const q = sim.squad;
      if (q.phase === 'charge' && q.owner !== this.id && q.t >= SQUAD.lock) {
        const mark = sim.frame - q.t;
        if (this.seen !== mark && free) { this.seen = mark; this.q = this.rnd() < cfg.guard * 0.8 ? [{ u: true }] : []; }
        return;
      }
      if (sim.cutscene || q.owner === this.id) { this.q = []; return; }
      if (free && !this.q.length) this.hold({}, 4);
      return;
    }

    if (sim.swoop && sim.swoop.phase !== 'leave') {
      // người đu dây vừa chốt hướng: bước ngang khỏi đường lao, hoặc đứng thủ
      const q = sim.swoop;
      if (q.owner !== this.id && (q.phase === 'fly' || (q.phase === 'aim' && q.t >= SWOOP.lock))) {
        const mark = sim.frame - q.t;
        if (q.phase === 'aim' && this.seen !== mark && free) { this.seen = mark; this.q = this.rnd() < cfg.guard * 0.7 ? [{}, {}, {}, {}, {}, {}, {}, {}, { u: true }] : []; if (!this.q.length && this.rnd() < cfg.guard) this.hold({ g: true }, SWOOP.fire - SWOOP.lock + SWOOP.fly); }
        return;
      }
      if (sim.cutscene || q.owner === this.id) { this.q = []; return; }
      if (free && !this.q.length) this.hold({}, 4);
      return;
    }

    if (sim.bot && sim.bot.phase !== 'leave') {
      // robot vừa chốt hướng ngắm: bước ngang khỏi làn đạn, hoặc thủ mà chịu
      const q = sim.bot;
      if (q.owner !== this.id && (q.phase === 'fire' || (q.phase === 'aim' && q.t >= BOT.lock))) {
        const mark = sim.frame - q.t;
        if (q.phase === 'aim' && this.seen !== mark && free) { this.seen = mark; this.q = this.rnd() < cfg.guard * 0.8 ? [{}, {}, {}, {}, { u: true }] : []; if (!this.q.length && this.rnd() < cfg.guard) this.hold({ g: true }, BOT.fire - BOT.lock + BOT.beat * BOT.shots); }
        return;
      }
      if (sim.cutscene || q.owner === this.id) { this.q = []; return; }
      if (free && !this.q.length) this.hold({}, 4);
      return;
    }

    if (sim.mob && sim.mob.phase !== 'leave') {
      // chú tiểu xông tới: bước ngang ra khỏi vòng vây hoặc đứng thủ
      const q = sim.mob;
      if (q.phase === 'rush' && q.owner !== this.id && q.t >= MOB.lock) {
        const mark = sim.frame - q.t;
        if (this.seen !== mark && free) { this.seen = mark; this.q = []; if (this.rnd() < cfg.guard * 0.8) this.hold({ g: true }, MOB.hit - MOB.lock + 4); }
        return;
      }
      if (sim.cutscene || q.owner === this.id) { this.q = []; return; }
      if (free && !this.q.length) this.hold({}, 4);
      return;
    }

    if (sim.court && sim.court.phase !== 'leave') {
      // lính lệ xông tới bắt: đứng thủ mà chịu
      const q = sim.court;
      if (q.phase === 'rush' && q.owner !== this.id && q.t >= COURT.lock) {
        const mark = sim.frame - q.t;
        if (this.seen !== mark && free) { this.seen = mark; this.q = []; if (this.rnd() < cfg.guard * 0.8) this.hold({ g: true }, COURT.hit - COURT.lock + 4); }
        return;
      }
      if (sim.cutscene || q.owner === this.id) { this.q = []; return; }
      if (free && !this.q.length) this.hold({}, 4);
      return;
    }

    if (sim.crew && sim.crew.phase !== 'leave') {
      // chai vừa nhắm xong: bước ngang khỏi đường ném
      const q = sim.crew;
      if (q.owner !== this.id && (q.phase === 'fly' || (q.phase === 'aim' && q.t >= CREW.lock))) {
        const mark = sim.frame - q.t;
        if (q.phase === 'aim' && this.seen !== mark && free) { this.seen = mark; this.q = this.rnd() < cfg.guard * 0.8 ? [{}, {}, {}, {}, {}, {}, { u: true }] : []; }
        return;
      }
      if (sim.cutscene || q.owner === this.id) { this.q = []; return; }
      if (free && !this.q.length) this.hold({}, 4);
      return;
    }

    if (me.state === 'thrown') {
      if (op.t === 5 && this.rnd() < cfg.escape * 2) this.q = [this.rnd() < 0.5 ? { p: true, g: true } : { f: true, p: true, g: true }];
      return;
    }
    if (me.state === 'air' || me.state === 'down') { this.q = this.rnd() < 0.05 ? [{ g: true }] : []; return; }

    // thấy đối thủ ra đòn
    if (op.state === 'attack') {
      const m = MOVES[op.move!], start = sim.frame - op.t;
      const canSee = (free || me.state === 'block') && op.move !== 'ddos';
      // DDoS thủ không đỡ được: gói tin vừa bay ra thì bước ngang
      if (op.move === 'ddos' && free && op.t >= m.startup - DDOS.lock + 1 && op.t < m.startup && this.seen !== start) { this.seen = start; this.q = this.rnd() < cfg.guard * 0.8 ? [{ u: true }] : []; return; }
      if (canSee && op.move !== 'tram' && op.t >= Math.min(cfg.react, me.state === 'block' ? 4 : 99) && op.t < m.startup + m.active
        && this.seen !== start && dist < m.reach + m.advance + 0.5) {
        this.seen = start;
        const left = m.startup + m.active - op.t + 4 + (m.hurl ? Math.ceil(Math.max(0, dist - SPEAR.tip) / SPEAR.speed) : 0);
        if (m.throwDir || op.move === 'hulk') { if (this.rnd() < cfg.read) { this.q = []; this.hold({ d: true }, left); return; } }
        else if (this.rnd() < cfg.guard) {
          this.q = [];
          const right = this.rnd() < cfg.read;
          this.hold({ g: true, d: (m.height === 'low') === right }, left);
          return;
        }
      }
      if (op.move === 'tram' && op.t >= m.startup - 2 && op.t < m.startup + m.active) { // ngựa đang phi tới: bước ngang, không kịp thì thủ
        if (free && this.seen !== start + 1 && dist < 3.1) { this.seen = start + 1; this.q = []; if (this.rnd() < cfg.guard * 0.6) this.q = [{ u: true }]; else if (this.rnd() < cfg.guard) this.hold({ g: true }, 30); }
        return;
      }
      // trừng phạt đòn hụt / bị đỡ
      const rem = total(m) - op.t;
      if (free && op.t >= m.startup + m.active && dist < 1.45 && rem >= 11 && !this.q.some(i => i.p || i.k)) {
        if (this.rnd() < cfg.punish * 0.4) {
          this.q = [];
          if (rem >= 17 && this.rnd() < 0.6) this.press({ d: true, f: true, p: true });
          else this.combo('k');
          return;
        }
      }
    }

    // đòn dài bị hụt hoặc bị đỡ: lao vào trong lúc đối thủ thu đòn
    if (free && op.state === 'attack' && op.t >= MOVES[op.move!].startup + MOVES[op.move!].active && dist >= 1.45 && dist < 2.4
      && total(MOVES[op.move!]) - op.t > 12 && !this.q.some(i => i.f) && this.rnd() < cfg.punish * 0.4) { this.q = []; this.tap2({ f: true }); return; }

    if (!free || this.q.length) return;

    if (op.dizzy && op.state === 'hit' && op.stun - op.t > 16) { // đối thủ đang chóng mặt: áp vào mà đánh
      return dist > 1.15 ? this.hold({ f: true }, 3) : this.rnd() < cfg.combo ? this.press({ d: true, f: true, p: true }) : this.combo('k');
    }
    if (op.state === 'lag') { // đối thủ đứng hình: tranh thủ phang
      if (dist > 1.15) return this.hold({ f: true }, 4);
      const r = this.rnd(); if (r < 0.4) return this.combo('k'); if (r < 0.6) return this.press({ p: true, k: true }); if (r < 0.8) return this.press({ f: true, p: true }); return this.press({ k: true });
    }
    if (sim.canDdos(me) && dist > 1.9 && op.state !== 'down' && op.state !== 'air' && this.rnd() < 0.025) return this.press({ p: true, g: true });

    if (CHARS[me.char].mount && dist > 1.15 && dist < 2.6 && op.state !== 'down' && op.state !== 'air') {
      // đại đao dài: giữ tầm mà đâm chém, áp sát thì để ngựa đá
      const q = this.rnd();
      if (dist < 2) {
        if (q < 0.16) { this.combo('p'); return this.hold({}, cfg.idle); }
        if (q < 0.25) { this.press({ f: true, p: true }); return this.hold({}, cfg.idle); }
        if (q < 0.32) { this.press({ d: true, p: true }); return this.hold({}, cfg.idle); }
        if (q < 0.36) { this.press({ b: true, k: true }); return this.hold({}, cfg.idle); }
      }
      if (q > 0.97) return this.press({ k: true, g: true });
      if (q > 0.94) return this.press({ p: true, k: true });
    }
    const grab = CHARS[me.char].set.X;
    if (grab === 'climb' || grab === 'scissor' || grab === 'rnc' || grab === 'horse') {
      if (me.power >= POWER.max && dist > 1 && dist < 2.1 && this.sim.isNeutral(op) && !op.low && this.rnd() < (grab === 'scissor' ? 0.01 : grab === 'rnc' ? 0.03 : 0.05)) return this.press({ p: true, k: true, g: true });
    } else if (setOf(me).X && me.power >= POWER.max && op.state !== 'air' && (op.state === 'down' ? op.t < 12 && this.rnd() < 0.2 : dist > 2.6 && this.rnd() < 0.12)) {
      this.press({ p: true, k: true, g: true });
      return;
    }

    // đối thủ ở xa hoặc vừa ngã: tranh thủ ngồi thiền
    if (me.power < POWER.max && setOf(me).X && (op.state === 'down' ? op.t < 6 && dist > 1.7 && this.rnd() < 0.12 : dist > 2.9 && op.state !== 'air' && this.rnd() < 0.05)) { this.q.push({ d: true }, {}, {}); return this.hold({ d: true }, 70); }

    if (op.state === 'air') {
      if (this.rnd() > cfg.combo || op.juggle > 2) return this.hold({}, 8);
      if (dist > 1.25) return this.hold({ f: true }, 4);
      return this.combo('k');
    }
    if (op.state === 'down') {
      if (op.t < 10 && dist < 1.9 && this.rnd() < cfg.punish * 0.6) return this.press({ d: true, p: true });
      return this.hold(dist < 1.6 ? { b: true } : {}, 10);
    }
    if (op.state === 'getup') return this.hold(this.rnd() < 0.5 ? { g: true } : {}, 8);

    // lưng sát mép: đừng lùi, bước ngang ra
    const edge = RING - Math.max(Math.abs(me.x), Math.abs(me.z));
    if (edge < 0.9 && this.rnd() < 0.4) { this.rnd() < 0.5 ? this.press({ u: true }) : this.tap2({ d: true }); return this.hold({}, 12); }

    const r = this.rnd();
    if (CHARS[op.char].palm && !CHARS[me.char].palm && (op.state === 'guard' || op.state === 'block') && dist < 2.6 && this.rnd() < cfg.read) {
      // thế thủ có điện: đừng đánh vào, áp sát mà vật
      if (dist < 1.15 && !op.low) return this.press(r < 0.5 && !this.sim.canOrb(me) && !this.sim.canDdos(me) ? { p: true, g: true } : { b: true, p: true, g: true });
      return dist > 1.6 ? this.tap2({ f: true }) : this.hold(dist > 1.1 ? { f: true } : {}, 6);
    }
    if (hasPole(me) && dist > 1.7 && !op.low && this.rnd() < (dist > 2.6 ? 0.04 : 0.008) * (CHARS[op.char].palm ? 2.5 : 1)) { this.q.push({ b: true }, { b: true }, {}, { f: true }, { f: true, p: true }, {}); return; }
    const lost = this.sim.carts[this.id] ?? this.sim.spears[this.id];
    if (lost?.phase === 'rest') {
      // mất dao, mất võng: đối thủ ở xa thì đi lấy lại, ở gần thì vừa đánh vừa tìm cách tới đó
      if (this.sim.canPick(me) && this.rnd() < (dist > 1.6 ? 0.9 : 0.25)) return this.press({ d: true, p: true });
      if (this.rnd() < (dist > 1.6 ? 0.8 : 0.3)) {
        const dx = lost.x - me.x, dz = lost.z - me.z, s = Math.sin(me.face), c = Math.cos(me.face), fwd = dx * s + dz * c, lat = Math.hypot(dx, dz) - Math.abs(fwd);
        if (lat > 0.5) { const near = dx * this.sim.view.x + dz * this.sim.view.z > 0; near ? this.tap2({ d: true }) : this.press({ u: true }); return this.hold({}, 14); }
        if (fwd < -0.4 || dist > 1) return this.hold(fwd > 0 ? { f: true } : { b: true }, 9);
      }
    }
    if (hasPole(me) && dist < 2.6) {
      // giữ khoảng cách bằng cán dài; bị áp sát thì đạp ra hoặc lùi
      if (dist > 1.4) {
        if (r < 0.24) this.combo('p');
        else if (r < 0.38) this.press({ f: true, p: true });
        else if (r < 0.49) this.press({ d: true, p: true });
        else if (r < 0.56) this.press({ b: true, k: true });
        else if (r < 0.61) this.press({ d: true, k: true });
        else if (r < 0.65) this.press({ p: true, k: true });
        else if (r < 0.75) this.hold({ b: true }, 12);
        else if (r < 0.8) this.press({ u: true });
        else this.hold({ g: r > 0.9 }, cfg.idle + 4);
        return this.hold({}, Math.round(cfg.idle * this.rnd()));
      }
      if (r < 0.3) { this.press({ k: true }); return this.hold({}, 6); }
      if (r < 0.48 && edge > 1.2) return this.tap2({ b: true });
    }
    if (setOf(me).T === 'hulk' && me.power >= HULK.cost && dist > 1.3 && dist < 3 && !op.low && this.rnd() < 0.02) return this.press({ p: true, g: true });
    if (CHARS[me.char].cot && !me.afoot && dist > 1.9 && dist < 4.2 && !op.low && this.rnd() < 0.05) return this.press({ k: true, g: true });
    if (CHARS[me.char].cot && !me.afoot && dist > 1.25 && dist < 2.5) {
      // gậy dài hơn tay: đứng tầm gậy mà gõ, xa hơn thì lăn võng tới húc
      if (dist < 1.85) {
        if (r < 0.2) { this.combo(this.rnd() < 0.5 ? 'p' : 'k'); return; }
        if (r < 0.36) { this.press({ f: true, p: true }); return this.hold({}, cfg.idle); }
        if (r < 0.44) { this.press({ d: true, p: true }); return this.hold({}, cfg.idle); }
        if (r < 0.5) { this.press({ b: true, k: true }); return this.hold({}, cfg.idle); }
      } else if (r < 0.1) { this.press({ p: true, k: true }); return; }
      else if (r < 0.24) { this.press({ f: true, k: true }); return this.hold({}, cfg.idle); }
    }
    if (CHARS[me.char].rope && dist > 0.8 && dist < 1.7 && !op.low && this.rnd() < 0.05) return this.press({ k: true, g: true });
    if ((CHARS[me.char].typist || CHARS[me.char].council || CHARS[me.char].rope && !CHARS[op.char].palm || CHARS[me.char].hand) && dist > 1.15 && dist < 1.8) {
      // bàn phím dài hơn tay một chút: đánh ở mép tầm
      if (r < 0.18) { this.combo('p'); return; }
      if (r < 0.32) { this.press({ f: true, p: true }); return this.hold({}, cfg.idle); }
      if (r < 0.38) { this.press({ d: true, p: true }); return this.hold({}, cfg.idle); }
      if (r < 0.43) { this.press({ b: true, k: true }); return this.hold({}, cfg.idle); }
    }
    if (CHARS[me.char].palm && dist > 1.35 && dist < 2.4) {
      // tầm xa của chưởng: đẩy khí chặn đường, vừa tầm thì quăng đai
      if (dist < 1.95 && r < 0.09) { this.press({ p: true, k: true }); return; }
      if (dist > 1.5 && r < (hasPole(op) ? 0.18 : 0.26)) { this.press({ f: true, p: true }); return this.hold({}, cfg.idle); }
    }
    if (hasPole(op) && !hasPole(me) && dist > 1.3 && dist < 2.8) {
      // gặp binh khí dài: đứng tầm xa là thiệt, phải lao vào hoặc bước ngang
      if (r < 0.42) this.tap2({ f: true });
      else if (r < 0.62) { this.press({ u: true }); this.hold({}, 12); this.tap2({ f: true }); }
      else if (r < 0.8) { this.hold({ g: true }, 14); this.tap2({ f: true }); }
      else if (r < 0.9) this.press({ f: true, k: true });
      else this.press({ p: true, k: true });
      return;
    }
    if (setOf(me).KG === 'faceK' && dist > 1.7 && dist < 3 && !op.low && this.rnd() < 0.02) return this.press({ k: true, g: true });
    if (this.sim.orbs[this.id] && dist > 1.3 && this.rnd() < 0.35) return this.hold({ f: true }, 10); // có cầu hộ thân thì áp sát
    if (setOf(me).KG === 'coffee' && dist > 1.2 && dist < 2.35 && this.rnd() < 0.02) return this.press({ k: true, g: true });
    if (this.sim.canOrb(me) && dist > 2.2 && this.rnd() < 0.03) return this.press({ p: true, g: true });
    if (setOf(me).KG === 'cable' && dist > 1.2 && dist < 2 && this.rnd() < 0.025) return this.press({ k: true, g: true });
    if (setOf(me).KG === 'baH' && dist > 1.1 && dist < 1.9 && !op.low && this.rnd() < 0.02) return this.press({ k: true, g: true });
    if (setOf(me).KG === 'legbar' && dist > 0.9 && dist < 1.8 && this.rnd() < 0.04) return this.press({ k: true, g: true });
    if (setOf(me).S === 'armbar' && dist > 0.9 && dist < 1.9 && !op.low && r > 0.95) return this.press({ p: true, k: true });
    if (dist > 2.3) {
      if (r < 0.45) this.tap2({ f: true }); else if (r < 0.85) this.hold({ f: true }, 14); else this.hold({}, cfg.idle);
    } else if (dist > 1.35) {
      if (r < 0.2) this.press({ f: true, k: true });
      else if (r < 0.23) this.press({ u: true, k: true });
      else if (r < 0.27) this.press({ p: true, k: true });
      else if (r < 0.36) this.press({ f: true, p: true });
      else if (r < 0.6) this.hold({ f: true }, 10);
      else if (r < 0.7) this.press({ u: true });
      else this.hold({ g: r > 0.8 }, cfg.idle + 6);
    } else {
      const turtling = op.state === 'guard' || op.state === 'block';
      if (r < (turtling && !op.low ? 0.45 : 0.14)) this.press(this.rnd() < 0.5 && !this.sim.canOrb(me) && !this.sim.canDdos(me) ? { p: true, g: true } : { b: true, p: true, g: true }); // đứng sát mà luyện công thì ăn đòn
      else if (r < 0.5) this.combo(this.rnd() < 0.5 ? 'p' : 'k');
      else if (r < 0.62) this.press({ f: true, p: true });
      else if (r < 0.69) this.press({ d: true, p: true });
      else if (r < 0.74) this.press({ d: true, k: true });
      else if (r < 0.79) this.press({ d: true, f: true, p: true });
      else if (r < 0.83) this.press({ b: true, k: true });
      else if (r < 0.87) this.press({ k: true });
      else if (r < 0.92) this.tap2({ b: true });
      else this.hold({ g: true }, 16);
    }
    this.hold({}, Math.round(cfg.idle * this.rnd()));
  }
}
