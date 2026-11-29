// world.js — TUMBLEWORKS entities, challenges and scoring.
// A body is a set of particles + joints with a render kind. Bodies are what the
// player builds with; the score comes from what their bodies DO.
import { Physics } from './physics.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 648;

export const PART_COST = { beam: 10, plank: 14, ball: 8, crate: 12, wheel: 16, rope: 6, bomb: 20, cart: 0 };

export class World {
  constructor() {
    this.physics = new Physics(WORLD_W, WORLD_H, GROUND_Y);
    this.bodies = [];   // {kind, parts:[particleIdx], joints:[jointIdx], x,y,angle,extra}
    this.targets = [];  // {body, x0, y0, hit:false} star targets to knock down
    this.budget = 300;
    this.spent = 0;
    this.score = 0;
    this.knocked = 0;
    this.broken = 0;
    this.bombsUsed = 0;
    this.cartCrossed = false;
    this.cartTesting = false;
    this.challenge = 'sandbox'; // sandbox | bridge | knockdown
    this.message = '';
    this.messageAt = 0;
    this.time = 0;
    this.rngSeed = 20261129;
    this.physics.onBreak = () => { this.broken++; };
    this.physics.onImpact = (x, y, s) => { if (s > 14) this.physics.burst(x, y - 4, 3, '#d8c9a3', 90); };
  }

  reset(challenge = 'sandbox') {
    this.physics = new Physics(WORLD_W, WORLD_H, GROUND_Y);
    this.physics.onBreak = () => { this.broken++; };
    this.physics.onImpact = (x, y, s) => { if (s > 14) this.physics.burst(x, y - 4, 3, '#d8c9a3', 90); };
    this.bodies = []; this.targets = [];
    this.spent = 0; this.score = 0; this.knocked = 0; this.broken = 0;
    this.bombsUsed = 0; this.cartCrossed = false; this.cartTesting = false;
    this.challenge = challenge; this.time = 0;
    this.budget = challenge === 'bridge' ? 220 : 300;
    this.setupChallenge();
  }

  setupChallenge() {
    const P = this.physics;
    if (this.challenge === 'bridge') {
      // two cliffs with a gap; the cart must cross on the player's bridge
      P.addPlatform(0, 560, 420, 88);
      P.addPlatform(860, 560, 420, 88);
      this.message = 'BRIDGE THE GAP — build across, then press TEST CART';
    } else if (this.challenge === 'knockdown') {
      P.addPlatform(0, 560, 1280, 88);
      P.addPlatform(880, 420, 300, 22);
      P.addPlatform(880, 300, 300, 22);
      // star targets stacked on the platforms
      const spots = [[930, 392], [1010, 392], [1090, 392], [950, 272], [1050, 272], [1000, 532]];
      for (const [x, y] of spots) this.spawnTarget(x, y);
      this.message = 'KNOCK DOWN all 6 star targets — bombs, balls and beams all count';
    } else {
      P.addPlatform(0, 560, 1280, 88);
      P.addPlatform(90, 430, 220, 22);
      P.addPlatform(970, 430, 220, 22);
      this.message = 'FREE BUILD — drag to place beams, click to spawn parts';
    }
  }

  // Find a live particle near a point, so beams that meet share a joint and
  // form one connected structure instead of loose sticks.
  findParticleNear(x, y, radius = 10) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < this.physics.particles.length; i++) {
      const p = this.physics.particles[i];
      if (!p || p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < radius && d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // ---- body builders (all return the body record) ----
  addBeam(x1, y1, x2, y2, opts = {}) {
    const P = this.physics;
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 18) return null;
    let a = this.findParticleNear(x1, y1);
    if (a < 0) a = P.addParticle(x1, y1, { mass: 1.2, r: 5 });
    let b = this.findParticleNear(x2, y2);
    if (b < 0) b = P.addParticle(x2, y2, { mass: 1.2, r: 5 });
    const joints = [];
    if (len > 50) {
      // a midpoint particle so wheels and balls can roll along the beam
      const m = P.addParticle((x1 + x2) / 2, (y1 + y2) / 2, { mass: 1.2, r: 5 });
      joints.push(P.addJoint(a, m, { stiff: 1, breakAt: opts.breakAt ?? 0.22, kind: 'beam' }));
      joints.push(P.addJoint(m, b, { stiff: 1, breakAt: opts.breakAt ?? 0.22, kind: 'beam' }));
      const body = { kind: 'beam', parts: [a, m, b], joints, len, born: this.time };
      this.bodies.push(body);
      this.spent += PART_COST.beam;
      return body;
    }
    const j = P.addJoint(a, b, { stiff: 1, breakAt: opts.breakAt ?? 0.22, kind: 'beam' });
    const body = { kind: 'beam', parts: [a, b], joints: [j], len, born: this.time };
    this.bodies.push(body);
    this.spent += PART_COST.beam;
    return body;
  }

  addPlank(x, y, angle = 0) {
    const P = this.physics;
    const dx = Math.cos(angle) * 55, dy = Math.sin(angle) * 55;
    const a = P.addParticle(x - dx, y - dy, { mass: 1.6, r: 6 });
    const b = P.addParticle(x + dx, y + dy, { mass: 1.6, r: 6 });
    const m = P.addParticle(x, y, { mass: 1.6, r: 6 });
    const joints = [
      P.addJoint(a, b, { stiff: 1, breakAt: 0.20, kind: 'beam' }),
      P.addJoint(a, m, { stiff: 1, breakAt: 0.30, kind: 'beam' }),
      P.addJoint(m, b, { stiff: 1, breakAt: 0.30, kind: 'beam' }),
    ];
    const body = { kind: 'plank', parts: [a, m, b], joints, born: this.time };
    this.bodies.push(body); this.spent += PART_COST.plank;
    return body;
  }

  addBall(x, y, r = 16) {
    const P = this.physics;
    const a = P.addParticle(x, y, { mass: 1.4, r, rest: 0.55 });
    const body = { kind: 'ball', parts: [a], joints: [], r, spin: Math.random() * 6, born: this.time };
    this.bodies.push(body); this.spent += PART_COST.ball;
    return body;
  }

  addCrate(x, y, s = 34) {
    const P = this.physics, h = s / 2;
    const idx = [
      P.addParticle(x - h, y - h, { mass: 1.5, r: 6 }),
      P.addParticle(x + h, y - h, { mass: 1.5, r: 6 }),
      P.addParticle(x + h, y + h, { mass: 1.5, r: 6 }),
      P.addParticle(x - h, y + h, { mass: 1.5, r: 6 }),
    ];
    const joints = [
      P.addJoint(idx[0], idx[1], { stiff: 1, breakAt: 0.35, kind: 'crate' }),
      P.addJoint(idx[1], idx[2], { stiff: 1, breakAt: 0.35, kind: 'crate' }),
      P.addJoint(idx[2], idx[3], { stiff: 1, breakAt: 0.35, kind: 'crate' }),
      P.addJoint(idx[3], idx[0], { stiff: 1, breakAt: 0.35, kind: 'crate' }),
      P.addJoint(idx[0], idx[2], { stiff: 1, breakAt: 0.35, kind: 'crate' }),
      P.addJoint(idx[1], idx[3], { stiff: 1, breakAt: 0.35, kind: 'crate' }),
    ];
    const body = { kind: 'crate', parts: idx, joints, size: s, born: this.time };
    this.bodies.push(body); this.spent += PART_COST.crate;
    return body;
  }

  addWheel(x, y, r = 22) {
    const P = this.physics;
    const a = P.addParticle(x, y, { mass: 2.2, r, rest: 0.35 });
    const body = { kind: 'wheel', parts: [a], joints: [], r, angle: 0, born: this.time };
    this.bodies.push(body); this.spent += PART_COST.wheel;
    return body;
  }

  addRope(x1, y1, x2, y2) {
    const P = this.physics;
    const n = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 22));
    const parts = [];
    for (let i = 0; i <= n; i++) {
      parts.push(P.addParticle(x1 + (x2 - x1) * (i / n), y1 + (y2 - y1) * (i / n), { mass: 0.4, r: 3 }));
    }
    const joints = [];
    for (let i = 0; i < n; i++) joints.push(P.addJoint(parts[i], parts[i + 1], { stiff: 0.9, breakAt: 0, kind: 'rope' }));
    const body = { kind: 'rope', parts, joints, born: this.time };
    this.bodies.push(body); this.spent += PART_COST.rope;
    return body;
  }

  addBomb(x, y) {
    const P = this.physics;
    const a = P.addParticle(x, y, { mass: 1.8, r: 14, rest: 0.4 });
    const body = { kind: 'bomb', parts: [a], joints: [], fuse: 1.6, born: this.time };
    this.bodies.push(body); this.spent += PART_COST.bomb; this.bombsUsed++;
    return body;
  }

  addCart(x, y) {
    const P = this.physics;
    const w1 = P.addParticle(x - 34, y, { mass: 2.5, r: 20, rest: 0.85 });
    const w2 = P.addParticle(x + 34, y, { mass: 2.5, r: 20, rest: 0.85 });
    const c1 = P.addParticle(x - 30, y - 26, { mass: 1.5, r: 6 });
    const c2 = P.addParticle(x + 30, y - 26, { mass: 1.5, r: 6 });
    const joints = [
      P.addJoint(w1, w2, { stiff: 1, breakAt: 0, kind: 'cart' }),
      P.addJoint(w1, c1, { stiff: 1, breakAt: 0, kind: 'cart' }),
      P.addJoint(w2, c2, { stiff: 1, breakAt: 0, kind: 'cart' }),
      P.addJoint(c1, c2, { stiff: 1, breakAt: 0, kind: 'cart' }),
      P.addJoint(w1, c2, { stiff: 1, breakAt: 0, kind: 'cart' }),
      P.addJoint(w2, c1, { stiff: 1, breakAt: 0, kind: 'cart' }),
    ];
    const body = { kind: 'cart', parts: [w1, w2, c1, c2], joints, drive: 0, born: this.time };
    this.bodies.push(body);
    return body;
  }

  spawnTarget(x, y) {
    const body = this.addCrate(x, y, 30);
    body.kind = 'target';
    this.spent -= PART_COST.crate; // targets are free, they are the goal
    const t = { body, x0: x, y0: y, hit: false };
    this.targets.push(t);
    return t;
  }

  eraseAt(x, y, radius = 34) {
    const P = this.physics;
    let removed = 0;
    for (const body of this.bodies) {
      if (body.kind === 'cart') continue;
      let near = false;
      for (const i of body.parts) {
        const p = P.particles[i];
        if (p && Math.hypot(p.x - x, p.y - y) < radius) { near = true; break; }
      }
      if (near) {
        for (const i of body.parts) if (P.particles[i]) P.particles[i].dead = true;
        for (const j of body.joints) if (P.joints[j]) P.joints[j].dead = true;
        body.dead = true; removed++;
      }
    }
    this.bodies = this.bodies.filter((b) => !b.dead);
    if (removed) this.spent = Math.max(0, this.spent - removed * 6);
    return removed;
  }

  step(dt) {
    this.time += dt;
    const P = this.physics;
    // cart motor: push its wheels right while testing
    if (this.cartTesting) {
      for (const b of this.bodies) {
        if (b.kind !== 'cart') continue;
        for (const i of [b.parts[0], b.parts[1]]) {
          const p = P.particles[i];
          // rolling drive force, capped so the cart cruises instead of launching
          if (p && (p.x - p.ox) < 2.6) { p.ox -= 0.6; }
        }
        const cx = (P.particles[b.parts[0]].x + P.particles[b.parts[1]].x) / 2;
        if (!this.cartCrossed && cx > 880) {
          this.cartCrossed = true;
          this.cartTesting = false; // stop the motor so the cart settles
          this.score += 500;
          this.message = 'BRIDGE HELD! The cart crossed — 500 pts';
          this.messageAt = this.time;
          P.burst(cx, 520, 40, '#ffd94a', 380);
          P.ring(cx, 520);
        }
      }
    }
    // bomb fuses
    for (const b of [...this.bodies]) {
      if (b.kind !== 'bomb') continue;
      b.fuse -= dt;
      const p = P.particles[b.parts[0]];
      if (!p) continue;
      if (b.fuse < 0.5) P.burst(p.x, p.y, 1, '#ffb020', 60);
      if (b.fuse <= 0) {
        P.explode(p.x, p.y, 190, 26);
        p.dead = true; b.dead = true;
        this.score += 15;
      }
    }
    this.bodies = this.bodies.filter((b) => !b.dead);
    // wheel spin from travel
    for (const b of this.bodies) {
      if (b.kind === 'wheel' || b.kind === 'ball') {
        const p = P.particles[b.parts[0]];
        if (p) b.angle = (b.angle || 0) + (p.x - p.ox) * 0.03;
      }
    }
    // target knock-down detection: moved far from its spawn
    for (const t of this.targets) {
      if (t.hit) continue;
      const p = P.particles[t.body.parts[0]];
      if (!p) continue;
      const cx = this.bodyCenter(t.body);
      if (Math.hypot(cx.x - t.x0, cx.y - t.y0) > 70 || cx.y > GROUND_Y - 40) {
        t.hit = true; this.knocked++; this.score += 100;
        this.message = `TARGET DOWN! ${this.knocked} / ${this.targets.length} — +100 pts`;
        this.messageAt = this.time;
        P.burst(cx.x, cx.y, 26, '#ffd94a', 300);
        P.ring(cx.x, cx.y);
        if (this.knocked === this.targets.length) {
          this.score += 300;
          this.message = 'ALL TARGETS DOWN! +300 bonus — build a taller tower next';
          this.messageAt = this.time;
        }
      }
    }
    P.step(dt);
  }

  bodyCenter(body) {
    const P = this.physics;
    let x = 0, y = 0, n = 0;
    for (const i of body.parts) {
      const p = P.particles[i];
      if (p) { x += p.x; y += p.y; n++; }
    }
    return n ? { x: x / n, y: y / n } : { x: 0, y: 0 };
  }

  get stars() {
    if (this.challenge === 'bridge') return this.cartCrossed ? 3 : (this.bodies.length > 6 ? 1 : 0);
    if (this.challenge === 'knockdown') return this.knocked >= 6 ? 3 : this.knocked >= 3 ? 2 : this.knocked >= 1 ? 1 : 0;
    return this.broken >= 3 ? 2 : this.bodies.length >= 8 ? 1 : 0;
  }
}
