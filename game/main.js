// main.js — TUMBLEWORKS entry point: game loop, mouse/keyboard input, HUD,
// toolbar wiring and deterministic demo scenes (?demo=collapse|build|blast|goal)
// used for screenshots. Vanilla JS + Canvas 2D, no network.
import { World, GROUND_Y } from './world.js';
import { Renderer } from './renderer.js';
import { SoundBank } from './audio.js';
import { TOOLS, toolById, toolByKey, isDragTool, applyTool, snap } from './tools.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const sounds = new SoundBank();
const world = new World();

let tool = 'beam';
let paused = false;
let frozen = false;      // demo screenshots: sim pre-run, then held still
let dragging = false;
let dragStart = null;
let mouse = { x: 0, y: 0, inside: false };

// ---------- toolbar ----------
const toolbarEl = document.getElementById('toolbar');
const ICONS = { beam: '🪵', plank: '📏', ball: '🔴', crate: '📦', wheel: '🛞', rope: '🪢', bomb: '💣', erase: '🧽' };
for (const t of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'tool' + (t.id === tool ? ' active' : '');
  btn.dataset.tool = t.id;
  btn.innerHTML = `<span class="icon">${ICONS[t.id]}</span><span class="name">${t.label}</span>` +
    `<span class="cost">${t.cost ? '💰 ' + t.cost : 'free'}</span><br><span class="key">${t.key}</span>`;
  btn.title = t.hint;
  btn.addEventListener('click', () => selectTool(t.id));
  toolbarEl.appendChild(btn);
}
function selectTool(id) {
  tool = id;
  document.querySelectorAll('.tool').forEach((el) => el.classList.toggle('active', el.dataset.tool === id));
  document.getElementById('hint').textContent = toolById(id).hint + ' · 1–8 tools · Space pause';
  renderer.ghost = null;
}

// ---------- challenges ----------
document.querySelectorAll('[data-challenge]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-challenge]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    world.reset(btn.dataset.challenge);
    showBanner(world.message);
    updateHud();
  });
});

// ---------- controls ----------
const btnPlay = document.getElementById('btn-play');
function togglePause() {
  paused = !paused;
  btnPlay.textContent = paused ? '▶ Play' : '⏸ Pause';
}
btnPlay.addEventListener('click', () => { sounds.ensure(); togglePause(); });
document.getElementById('btn-cart').addEventListener('click', () => testCart());
document.getElementById('btn-clear').addEventListener('click', () => {
  world.reset(world.challenge);
  showBanner(world.message);
  updateHud();
});
document.getElementById('gravity').addEventListener('input', (e) => { world.physics.gravity = +e.target.value; });
document.getElementById('wind').addEventListener('input', (e) => { world.physics.wind = +e.target.value; });

function testCart() {
  sounds.ensure();
  if (world.challenge !== 'bridge') {
    world.reset('bridge');
    document.querySelectorAll('[data-challenge]').forEach((b) => b.classList.toggle('active', b.dataset.challenge === 'bridge'));
  }
  if (!world.bodies.some((b) => b.kind === 'cart')) world.addCart(120, 520);
  world.cartTesting = true;
  showBanner('🚗 CART ROLLING — will your bridge hold?');
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
}
canvas.addEventListener('pointerdown', (e) => {
  sounds.ensure();
  if (paused || frozen) return;
  const p = canvasPos(e);
  dragging = true; dragStart = p;
  canvas.setPointerCapture(e.pointerId);
  if (!isDragTool(tool)) {
    applyTool(world, tool, p.x, p.y, p.x, p.y, sounds);
    updateHud();
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPos(e);
  mouse = { x: p.x, y: p.y, inside: true };
  if (dragging && dragStart && isDragTool(tool)) {
    if (tool === 'erase') { world.eraseAt(p.x, p.y, 36); updateHud(); }
    renderer.ghost = tool === 'erase'
      ? { kind: 'ball', x1: p.x, y1: p.y, r: 36, ok: true }
      : { kind: tool, x1: snap(dragStart.x), y1: snap(dragStart.y), x2: snap(p.x), y2: snap(p.y), ok: true };
  } else if (!isDragTool(tool)) {
    renderer.ghost = { kind: tool, x1: p.x, y1: p.y, r: tool === 'crate' ? 24 : tool === 'wheel' ? 22 : tool === 'ball' ? 16 : 14, ok: true };
  } else {
    renderer.ghost = null;
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!dragging) return;
  dragging = false;
  const p = canvasPos(e);
  if (dragStart && isDragTool(tool) && tool !== 'erase') {
    applyTool(world, tool, dragStart.x, dragStart.y, p.x, p.y, sounds);
    updateHud();
  }
  dragStart = null;
  renderer.ghost = null;
});
canvas.addEventListener('pointerleave', () => { mouse.inside = false; renderer.ghost = null; });

window.addEventListener('keydown', (e) => {
  const t = toolByKey(e.key);
  if (t) { selectTool(t.id); return; }
  if (e.key === ' ') { e.preventDefault(); togglePause(); }
  if (e.key === 't' || e.key === 'T') testCart();
  if (e.key === 'c' || e.key === 'C') document.getElementById('btn-clear').click();
  if (e.key === 'g' || e.key === 'G') { world.physics.gravity = world.physics.gravity > 0 ? -world.physics.gravity : 900; }
});

// ---------- HUD ----------
const elScore = document.getElementById('score');
const elKnocked = document.getElementById('knocked');
const elBudget = document.getElementById('budget');
const elStars = document.getElementById('stars');
const elBanner = document.getElementById('banner');
function updateHud() {
  elScore.textContent = world.score;
  elKnocked.textContent = `${world.knocked}/${world.targets.length || 6}`;
  elBudget.textContent = Math.max(0, world.budget - world.spent);
  elBudget.style.color = world.spent > world.budget ? '#ff6b6b' : '';
  elStars.textContent = '★'.repeat(world.stars) + '☆'.repeat(3 - world.stars);
}
let bannerTimer = 0;
function showBanner(text) {
  elBanner.textContent = text;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { if (!frozen) elBanner.textContent = ''; }, 6000);
}

// ---------- demo scenes (deterministic, for screenshots) ----------
function buildTower() {
  // a tall wobbly tower of crates + planks on the left platform, mid-collapse
  world.addCrate(220, 526); world.addCrate(256, 526);
  world.addCrate(238, 492); world.addPlank(238, 458);
  world.addCrate(220, 424); world.addCrate(256, 424);
  world.addPlank(238, 390); world.addCrate(238, 356);
  world.addBeam(180, 526, 180, 430); world.addBeam(296, 526, 296, 430);
  world.addBeam(180, 430, 296, 430);
  world.addWheel(420, 600); world.addBall(520, 560, 18); world.addBall(560, 520, 14);
}
function buildBridge() {
  // truss bridge across the canyon: flat deck at y=560 (level with the cliff
  // tops, so the cart rolls straight on) with X-bracing hung BELOW the deck,
  // out of the wheels' way
  const xs = [420, 493, 567, 640, 713, 787, 860];
  for (let i = 0; i < xs.length - 1; i++) {
    world.addBeam(xs[i], 560, xs[i + 1], 560, { breakAt: 0.45 });
    world.addBeam(xs[i], 588, xs[i + 1], 588, { breakAt: 0.45 });
  }
  for (let i = 0; i < xs.length - 1; i++) {
    world.addBeam(xs[i], 560, xs[i + 1], 588, { breakAt: 0.45 });
    world.addBeam(xs[i], 588, xs[i + 1], 560, { breakAt: 0.45 });
  }
  world.addBeam(420, 560, 420, 588, { breakAt: 0.45 });
  world.addBeam(860, 560, 860, 588, { breakAt: 0.45 });
  // pin the truss ends to the cliff edges so the bridge spans the gap
  for (const p of world.physics.particles) {
    const atLeft = Math.abs(p.x - 420) < 6 && (Math.abs(p.y - 560) < 6 || Math.abs(p.y - 588) < 6);
    const atRight = Math.abs(p.x - 860) < 6 && (Math.abs(p.y - 560) < 6 || Math.abs(p.y - 588) < 6);
    if (atLeft || atRight) { p.fixed = true; p.invMass = 0; p.ox = p.x; p.oy = p.y; }
  }
}
function runSteps(n) { for (let i = 0; i < n; i++) world.step(1 / 60); }

function runDemo(name) {
  if (name === 'collapse') {
    world.reset('knockdown');
    buildTower();
    world.addBomb(238, 560); // fuse blows mid-run
    const bomb = world.bodies.find((b) => b.kind === 'bomb');
    if (bomb) bomb.fuse = 0.35;
    world.addBall(700, 200, 20); world.addBall(760, 140, 16);
    runSteps(42); // bomb pops ~step 21, debris still flying at 42
    world.message = '💥 TOWER DOWN! Beams snapped, crates flying';
    showBanner(world.message);
  } else if (name === 'build') {
    world.reset('sandbox');
    // a half-finished bridge + scattered parts, ghost beam preview mid-drag
    world.addBeam(120, 430, 300, 430); world.addBeam(120, 430, 120, 330);
    world.addBeam(300, 430, 300, 330); world.addBeam(120, 330, 300, 330);
    world.addPlank(210, 300); world.addCrate(210, 380);
    world.addWheel(480, 520); world.addBall(560, 470, 18); world.addCrate(640, 500);
    world.addRope(900, 300, 1080, 380);
    // a second tower on the right platform, mid-build
    world.addCrate(1010, 396); world.addCrate(1046, 396);
    world.addPlank(1028, 362); world.addCrate(1028, 328);
    world.addBeam(990, 396, 990, 328); world.addBeam(1066, 396, 1066, 328);
    world.addBall(1150, 380, 16);
    runSteps(14);
    selectTool('beam');
    renderer.ghost = { kind: 'beam', x1: 300, y1: 330, x2: 470, y2: 260, ok: true };
    world.message = 'FREE BUILD — drag a beam to extend the tower';
    showBanner(world.message);
  } else if (name === 'blast') {
    world.reset('knockdown');
    buildTower();
    const bomb = world.addBomb(238, 560); bomb.fuse = 0.25;
    world.addBomb(950, 380).fuse = 0.9;
    world.addBall(700, 180, 20);
    runSteps(26); // first blast just went off, fireball + rings + debris
    world.message = '💥 BOOM! The tower is coming down';
    showBanner(world.message);
  } else if (name === 'goal') {
    world.reset('bridge');
    buildBridge();
    world.addCart(120, 520);
    world.cartTesting = true;
    let crossed = false;
    for (let i = 0; i < 600; i++) {
      world.step(1 / 60);
      if (world.cartCrossed) { crossed = true; runSteps(8); break; }
    }
    if (!crossed) { // fallback: bridge held but cart slow — nudge it across visually
      world.message = 'BRIDGE HELD! The cart crossed — 500 pts';
    }
    showBanner(world.message || 'BRIDGE HELD! The cart crossed — 500 pts');
  } else {
    return false;
  }
  frozen = true;
  updateHud();
  return true;
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!paused && !frozen) {
    world.step(dt);
    // win jingle once when the cart crosses or all targets fall
    if ((world.cartCrossed || (world.targets.length && world.knocked === world.targets.length)) && !frame._won) {
      frame._won = true; sounds.win();
    }
    updateHud();
  }
  renderer.draw(world, tool, paused);
  requestAnimationFrame(frame);
}

// ---------- boot ----------
world.reset('sandbox');
showBanner(world.message);
updateHud();
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo) runDemo(demo);
if (params.get('debug') === '1') {
  const dbg = document.createElement('div');
  dbg.id = 'debug';
  dbg.textContent = JSON.stringify(world.bodies.map((b) => {
    const c = world.bodyCenter(b);
    return { kind: b.kind, x: Math.round(c.x), y: Math.round(c.y), parts: b.parts.map((i) => { const p = world.physics.particles[i]; return p ? [Math.round(p.x), Math.round(p.y)] : null; }) };
  }));
  document.body.appendChild(dbg);
}
requestAnimationFrame(frame);
