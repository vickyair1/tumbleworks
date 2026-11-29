// renderer.js — TUMBLEWORKS canvas painter: sky, terrain, materials, bodies,
// impact effects and the build ghost. Everything is drawn, nothing is loaded.
import { GROUND_Y } from './world.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ghost = null; // {x1,y1,x2,y2,kind,ok}
    this.gridOn = true;
  }

  draw(world, tool, paused) {
    const c = this.ctx, P = world.physics, W = 1280, H = 720;
    // sky
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7ec8f2'); sky.addColorStop(0.55, '#bfe6f7'); sky.addColorStop(1, '#ffe9b8');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    // sun + clouds
    c.fillStyle = '#fff3c4';
    c.beginPath(); c.arc(1120, 84, 44, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[220, 90, 1], [520, 60, 0.7], [820, 120, 0.9], [150, 190, 0.6]]) {
      c.beginPath();
      c.ellipse(cx, cy, 52 * s, 20 * s, 0, 0, Math.PI * 2);
      c.ellipse(cx + 34 * s, cy + 6, 38 * s, 16 * s, 0, 0, Math.PI * 2);
      c.fill();
    }
    // distant hills
    c.fillStyle = '#8fbf7f';
    c.beginPath(); c.moveTo(0, 560);
    c.quadraticCurveTo(220, 460, 460, 545); c.quadraticCurveTo(700, 470, 950, 545);
    c.quadraticCurveTo(1150, 480, 1280, 540); c.lineTo(1280, 560); c.lineTo(0, 560); c.fill();
    c.fillStyle = '#6da85f';
    c.beginPath(); c.moveTo(0, 560);
    c.quadraticCurveTo(300, 510, 640, 552); c.quadraticCurveTo(980, 505, 1280, 552);
    c.lineTo(1280, 560); c.lineTo(0, 560); c.fill();

    // platforms (stone slabs)
    for (const pl of P.platforms) this.drawPlatform(c, pl);

    // ground
    const gnd = c.createLinearGradient(0, GROUND_Y, 0, H);
    gnd.addColorStop(0, '#7a5230'); gnd.addColorStop(0.12, '#8a5f38'); gnd.addColorStop(1, '#5e3c22');
    c.fillStyle = gnd; c.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    c.fillStyle = '#58a34a'; c.fillRect(0, GROUND_Y, W, 10);
    c.fillStyle = '#4c8f40';
    for (let x = 8; x < W; x += 26) { c.fillRect(x, GROUND_Y - 4, 3, 8); }

    // build grid while a drag tool is active
    if (this.gridOn && (tool === 'beam' || tool === 'plank' || tool === 'rope')) {
      c.fillStyle = 'rgba(255,255,255,0.20)';
      for (let x = 20; x < W; x += 40) for (let y = 20; y < GROUND_Y; y += 40) c.fillRect(x, y, 2, 2);
    }

    // bodies
    for (const b of world.bodies) this.drawBody(c, world, b);

    // sparks + shockwave rings
    for (const s of P.sparks) {
      c.globalAlpha = Math.max(0, 1 - s.life / s.maxLife);
      c.fillStyle = s.color;
      c.beginPath(); c.arc(s.x, s.y, s.size, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    for (const r of P.rings) {
      c.globalAlpha = Math.max(0, 0.9 * (1 - r.life / r.maxLife));
      c.strokeStyle = '#fff'; c.lineWidth = 4;
      c.beginPath(); c.arc(r.x, r.y, r.r, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = '#ffb020'; c.lineWidth = 2;
      c.beginPath(); c.arc(r.x, r.y, r.r * 0.75, 0, Math.PI * 2); c.stroke();
    }
    c.globalAlpha = 1;

    // ghost preview
    if (this.ghost) this.drawGhost(c, this.ghost);

    if (paused) {
      c.fillStyle = 'rgba(10,20,40,0.35)'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; c.font = 'bold 44px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillText('⏸ PAUSED — space to resume', W / 2, H / 2);
      c.font = '20px system-ui, sans-serif';
      c.fillText('your build is frozen mid-air', W / 2, H / 2 + 36);
      c.textAlign = 'left';
    }
  }

  drawPlatform(c, pl) {
    c.fillStyle = '#9a938a'; c.fillRect(pl.x, pl.y, pl.w, pl.h);
    c.fillStyle = '#b5aea4'; c.fillRect(pl.x, pl.y, pl.w, 8);
    c.fillStyle = '#7d766d';
    for (let x = pl.x + 12; x < pl.x + pl.w - 10; x += 44) c.fillRect(x, pl.y + 14, 26, 4);
    c.fillStyle = '#6b645b'; c.fillRect(pl.x, pl.y + pl.h - 5, pl.w, 5);
    // grass tuft on wide slabs
    if (pl.w > 200) {
      c.fillStyle = '#58a34a'; c.fillRect(pl.x, pl.y - 6, pl.w, 6);
    }
  }

  drawBody(c, world, b) {
    const P = world.physics;
    const pt = (i) => P.particles[i];
    switch (b.kind) {
      case 'beam': case 'plank': {
        const a = pt(b.parts[0]), z = pt(b.parts[b.parts.length - 1]);
        if (!a || !z) return;
        const dx = z.x - a.x, dy = z.y - a.y, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len, w = b.kind === 'plank' ? 13 : 9;
        c.save();
        c.translate((a.x + z.x) / 2, (a.y + z.y) / 2);
        c.rotate(Math.atan2(dy, dx));
        c.fillStyle = b.kind === 'plank' ? '#d9a05b' : '#b97f3e';
        c.strokeStyle = '#7a4d1f'; c.lineWidth = 2;
        roundRect(c, -len / 2, -w, len, w * 2, 4); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(122,77,31,0.55)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-len / 2 + 6, -w * 0.4); c.lineTo(len / 2 - 6, -w * 0.4); c.stroke();
        c.beginPath(); c.moveTo(-len / 2 + 6, w * 0.4); c.lineTo(len / 2 - 6, w * 0.4); c.stroke();
        c.fillStyle = '#5e3a16';
        c.beginPath(); c.arc(-len / 2 + 7, 0, 2.5, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(len / 2 - 7, 0, 2.5, 0, Math.PI * 2); c.fill();
        c.restore();
        break;
      }
      case 'crate': case 'target': {
        const pts = b.parts.map(pt).filter(Boolean);
        if (pts.length < 4) return;
        c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < 4; i++) c.lineTo(pts[i].x, pts[i].y);
        c.closePath();
        c.fillStyle = b.kind === 'target' ? '#f7c948' : '#c98d4e';
        c.fill(); c.strokeStyle = '#7a4d1f'; c.lineWidth = 2.5; c.stroke();
        c.strokeStyle = 'rgba(122,77,31,0.7)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(pts[0].x, pts[0].y); c.lineTo(pts[2].x, pts[2].y);
        c.moveTo(pts[1].x, pts[1].y); c.lineTo(pts[3].x, pts[3].y); c.stroke();
        if (b.kind === 'target') {
          const ctr = world.bodyCenter(b);
          drawStar(c, ctr.x, ctr.y, 11, '#a86e00');
        }
        break;
      }
      case 'ball': {
        const p = pt(b.parts[0]); if (!p) return;
        c.fillStyle = '#e4572e';
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#8f2f14'; c.lineWidth = 2; c.stroke();
        c.save(); c.translate(p.x, p.y); c.rotate(b.angle || 0);
        c.strokeStyle = '#fff'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-p.r + 2, 0); c.lineTo(p.r - 2, 0); c.stroke();
        c.restore();
        break;
      }
      case 'wheel': {
        const p = pt(b.parts[0]); if (!p) return;
        c.fillStyle = '#2b2f36';
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#c9ced6';
        c.beginPath(); c.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2); c.fill();
        c.save(); c.translate(p.x, p.y); c.rotate(b.angle || 0);
        c.strokeStyle = '#2b2f36'; c.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * p.r * 0.9, Math.sin(a) * p.r * 0.9); c.stroke();
        }
        c.restore();
        break;
      }
      case 'rope': {
        c.strokeStyle = '#8a6b3a'; c.lineWidth = 3; c.lineJoin = 'round';
        c.beginPath();
        b.parts.forEach((i, k) => { const p = pt(i); if (p) k === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y); });
        c.stroke();
        break;
      }
      case 'bomb': {
        const p = pt(b.parts[0]); if (!p) return;
        c.fillStyle = '#22242a';
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = '#c98d4e'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(p.x, p.y - p.r); c.quadraticCurveTo(p.x + 8, p.y - p.r - 10, p.x + 14, p.y - p.r - 6); c.stroke();
        if (b.fuse < 0.6) {
          c.fillStyle = Math.random() < 0.5 ? '#ffd94a' : '#ff5a2a';
          c.beginPath(); c.arc(p.x + 14, p.y - p.r - 6, 5, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = '#fff'; c.font = 'bold 11px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(b.fuse.toFixed(1), p.x, p.y + 4);
        c.textAlign = 'left';
        break;
      }
      case 'cart': {
        const w1 = pt(b.parts[0]), w2 = pt(b.parts[1]), c1 = pt(b.parts[2]), c2 = pt(b.parts[3]);
        if (!w1 || !w2 || !c1 || !c2) return;
        for (const w of [w1, w2]) {
          c.fillStyle = '#2b2f36'; c.beginPath(); c.arc(w.x, w.y, 20, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#c9ced6'; c.beginPath(); c.arc(w.x, w.y, 8, 0, Math.PI * 2); c.fill();
        }
        c.beginPath(); c.moveTo(c1.x, c1.y); c.lineTo(c2.x, c2.y); c.lineTo(w2.x, w2.y); c.lineTo(w1.x, w1.y); c.closePath();
        c.fillStyle = '#2f80ed'; c.fill(); c.strokeStyle = '#174a8f'; c.lineWidth = 2; c.stroke();
        // little flag
        c.strokeStyle = '#174a8f'; c.lineWidth = 2;
        c.beginPath(); c.moveTo((c1.x + c2.x) / 2, (c1.y + c2.y) / 2); c.lineTo((c1.x + c2.x) / 2, (c1.y + c2.y) / 2 - 26); c.stroke();
        c.fillStyle = '#ffd94a';
        c.beginPath(); c.moveTo((c1.x + c2.x) / 2, (c1.y + c2.y) / 2 - 26);
        c.lineTo((c1.x + c2.x) / 2 + 18, (c1.y + c2.y) / 2 - 20);
        c.lineTo((c1.x + c2.x) / 2, (c1.y + c2.y) / 2 - 14); c.closePath(); c.fill();
        break;
      }
      default: break;
    }
  }

  drawGhost(c, g) {
    c.save();
    c.globalAlpha = 0.55;
    c.strokeStyle = g.ok ? '#1f9d55' : '#e02424';
    c.fillStyle = g.ok ? 'rgba(31,157,85,0.25)' : 'rgba(224,36,36,0.25)';
    c.lineWidth = 3; c.setLineDash([8, 5]);
    if (g.kind === 'beam' || g.kind === 'rope') {
      c.beginPath(); c.moveTo(g.x1, g.y1); c.lineTo(g.x2, g.y2); c.stroke();
      c.beginPath(); c.arc(g.x1, g.y1, 5, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(g.x2, g.y2, 5, 0, Math.PI * 2); c.fill();
    } else {
      const r = g.r || 20;
      c.beginPath(); c.arc(g.x1, g.y1, r, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.restore();
  }
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function drawStar(c, x, y, r, color) {
  c.save(); c.translate(x, y); c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    i === 0 ? c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
  c.fillStyle = '#fff7d6';
  c.beginPath(); c.arc(-r * 0.2, -r * 0.2, r * 0.28, 0, Math.PI * 2); c.fill();
  c.restore();
}
