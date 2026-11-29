// physics.js — TUMBLEWORKS verlet physics: particles, distance joints, circles,
// ground + platform collisions, breakable beams, explosions. No libraries.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Physics {
  constructor(width, height, groundY) {
    this.width = width;
    this.height = height;
    this.groundY = groundY;
    this.particles = [];   // {x,y,ox,oy,invMass,r,rest,fixed,dead}
    this.joints = [];      // {a,b,rest,stiff,breakAt,dead,kind}
    this.platforms = [];   // {x,y,w,h} static AABBs
    this.gravity = 900;
    this.wind = 0;
    this.sparks = [];      // {x,y,vx,vy,life,maxLife,color,size}
    this.rings = [];       // {x,y,r,life,maxLife}
    this.onBreak = null;   // (x, y) => void
    this.onImpact = null;  // (x, y, strength) => void
  }

  addParticle(x, y, opts = {}) {
    const p = {
      x, y, ox: x, oy: y,
      invMass: opts.fixed ? 0 : 1 / (opts.mass || 1),
      r: opts.r || 4, rest: opts.rest ?? 0.4, fixed: !!opts.fixed,
      dead: false, group: opts.group ?? -1,
    };
    this.particles.push(p);
    return this.particles.length - 1;
  }

  addJoint(a, b, opts = {}) {
    const pa = this.particles[a], pb = this.particles[b];
    const rest = opts.rest ?? Math.hypot(pa.x - pb.x, pa.y - pb.y);
    const j = { a, b, rest, stiff: opts.stiff ?? 1, breakAt: opts.breakAt ?? 0, dead: false, kind: opts.kind || 'beam' };
    this.joints.push(j);
    return this.joints.length - 1;
  }

  addPlatform(x, y, w, h) { this.platforms.push({ x, y, w, h }); return this.platforms.length - 1; }

  burst(x, y, n, color, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.9);
      this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 0, maxLife: 0.5 + Math.random() * 0.6, color, size: 2 + Math.random() * 3 });
    }
  }

  ring(x, y) { this.rings.push({ x, y, r: 6, life: 0, maxLife: 0.45 }); }

  explode(x, y, radius, power) {
    this.ring(x, y);
    this.burst(x, y, 42, '#ffb020', 420);
    this.burst(x, y, 24, '#ff5a2a', 300);
    this.burst(x, y, 16, '#8a8f98', 160);
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power;
        p.x += (dx / d) * f * 0.09; p.y += (dy / d) * f * 0.09 - f * 0.02;
        p.ox = p.x - (dx / d) * f * 0.16; p.oy = p.y - (dy / d) * f * 0.16;
      }
    }
    // blast snaps weak joints near the blast
    for (const j of this.joints) {
      if (j.dead) continue;
      const pa = this.particles[j.a], pb = this.particles[j.b];
      const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.8 && j.breakAt > 0) {
        j.dead = true; this.burst(mx, my, 5, '#c98a4b', 140);
        if (this.onBreak) this.onBreak(mx, my);
      }
    }
  }

  step(dt) {
    const g = this.gravity * dt * dt;
    const w = this.wind * dt * dt;
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      const vx = (p.x - p.ox) * 0.995, vy = (p.y - p.oy) * 0.995;
      p.ox = p.x; p.oy = p.y;
      p.x += vx + w; p.y += vy + g;
    }
    // pairs already held by a joint must not also push apart by collision
    const jointed = new Set();
    for (const j of this.joints) {
      if (!j.dead) jointed.add(j.a < j.b ? `${j.a}:${j.b}` : `${j.b}:${j.a}`);
    }
    for (let iter = 0; iter < 5; iter++) {
      for (const j of this.joints) {        if (j.dead) continue;
        const a = this.particles[j.a], b = this.particles[j.b];
        if (a.dead || b.dead) { j.dead = true; continue; }
        let dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const strain = Math.abs(d - j.rest) / j.rest;
        if (j.breakAt > 0 && strain > j.breakAt) {
          j.dead = true;
          this.burst((a.x + b.x) / 2, (a.y + b.y) / 2, 8, '#c98a4b', 180);
          if (this.onBreak) this.onBreak((a.x + b.x) / 2, (a.y + b.y) / 2);
          continue;
        }
        const diff = (d - j.rest) / d;
        const wa = a.invMass, wb = b.invMass, sum = wa + wb;
        if (sum === 0) continue;
        const k = j.stiff;
        dx *= diff * k; dy *= diff * k;
        a.x += dx * (wa / sum); a.y += dy * (wa / sum);
        b.x -= dx * (wb / sum); b.y -= dy * (wb / sum);
      }
      this.collide(jointed);
    }
    this.collide(jointed);
    // sparks + rings age
    for (const s of this.sparks) { s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; }
    this.sparks = this.sparks.filter((s) => s.life < s.maxLife);
    for (const r of this.rings) { r.life += dt; r.r += 520 * dt; }
    this.rings = this.rings.filter((r) => r.life < r.maxLife);
  }

  collide(jointed = new Set()) {
    const ps = this.particles;
    for (const p of ps) {
      if (p.dead || p.invMass === 0) continue;
      // ground
      if (p.y + p.r > this.groundY) {
        const impact = Math.abs(p.y - p.oy);
        p.y = this.groundY - p.r;
        p.ox += (p.x - p.ox) * (1 - p.rest);
        if (impact > 7 && this.onImpact) this.onImpact(p.x, this.groundY, impact);
      }
      if (p.x - p.r < 0) { p.x = p.r; }
      if (p.x + p.r > this.width) { p.x = this.width - p.r; }
      if (p.y - p.r < 0) { p.y = p.r; p.oy = p.y; }
      // platforms (AABB): push out along the normal from the nearest point.
      // A particle inside the slab is pushed out through its nearest face, and
      // the velocity gained by the correction is killed so it cannot launch.
      for (const pl of this.platforms) {
        const nx = Math.max(pl.x, Math.min(p.x, pl.x + pl.w));
        const ny = Math.max(pl.y, Math.min(p.y, pl.y + pl.h));
        const dx = p.x - nx, dy = p.y - ny, d2 = dx * dx + dy * dy;
        if (d2 >= p.r * p.r) continue;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2), push = p.r - d;
          const ox = p.x, oy = p.y;
          p.x += (dx / d) * push; p.y += (dy / d) * push;
          p.ox += (p.x - ox) * 0.5; p.oy += (p.y - oy) * 0.5;
        } else {
          const left = p.x - pl.x, right = pl.x + pl.w - p.x;
          const top = p.y - pl.y, bottom = pl.y + pl.h - p.y;
          const m = Math.min(left, right, top, bottom);
          if (m === top) p.y = pl.y - p.r;
          else if (m === bottom) p.y = pl.y + pl.h + p.r;
          else if (m === left) p.x = pl.x - p.r;
          else p.x = pl.x + pl.w + p.r;
          p.ox = p.x; p.oy = p.y;
        }
      }
    }
    // circle vs circle (balls, wheels, crate corners, beam points): a wheel
    // must be able to rest and roll on a beam's particles
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.dead || a.r < 4) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.dead || b.r < 4) continue;
        if (jointed.has(i < j ? `${i}:${j}` : `${j}:${i}`)) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2), push = (min - d) / d;
          const wa = a.invMass, wb = b.invMass, sum = wa + wb;
          if (sum === 0) continue;
          a.x -= dx * push * (wa / sum) * 0.5; a.y -= dy * push * (wa / sum) * 0.5;
          b.x += dx * push * (wb / sum) * 0.5; b.y += dy * push * (wb / sum) * 0.5;
        }
      }
    }
  }

  prune() {
    this.particles = this.particles.filter((p) => !p.dead);
    this.joints = this.joints.filter((j) => !j.dead);
  }
}
