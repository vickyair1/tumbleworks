// tools.js — TUMBLEWORKS build tools: the toolbar's parts, their costs and keys,
// grid snapping, drag-to-build beams/ropes and click-to-spawn parts.
import { PART_COST } from './world.js';

export const TOOLS = [
  { id: 'beam',  label: 'Beam',  key: '1', cost: PART_COST.beam,  hint: 'drag between two points' },
  { id: 'plank', label: 'Plank', key: '2', cost: PART_COST.plank, hint: 'click to drop a plank' },
  { id: 'ball',  label: 'Ball',  key: '3', cost: PART_COST.ball,  hint: 'click to drop a bouncy ball' },
  { id: 'crate', label: 'Crate', key: '4', cost: PART_COST.crate, hint: 'click to drop a stackable crate' },
  { id: 'wheel', label: 'Wheel', key: '5', cost: PART_COST.wheel, hint: 'click to drop a rolling wheel' },
  { id: 'rope',  label: 'Rope',  key: '6', cost: PART_COST.rope,  hint: 'drag to string a rope' },
  { id: 'bomb',  label: 'Bomb',  key: '7', cost: PART_COST.bomb,  hint: 'click to plant a timed bomb' },
  { id: 'erase', label: 'Eraser', key: '8', cost: 0,              hint: 'drag over parts to remove them' },
];

export const GRID = 20;

export function snap(v) { return Math.round(v / GRID) * GRID; }

export function toolById(id) { return TOOLS.find((t) => t.id === id) || TOOLS[0]; }
export function toolByKey(key) { return TOOLS.find((t) => t.key === key); }

// A drag tool needs a start and an end point; a click tool places at one point.
export function isDragTool(id) { return id === 'beam' || id === 'rope' || id === 'erase'; }

// Apply one placement to the world. Returns the body made, or null.
export function applyTool(world, toolId, x1, y1, x2, y2, sounds) {
  const w = world;
  switch (toolId) {
    case 'beam': {
      const b = w.addBeam(snap(x1), snap(y1), snap(x2), snap(y2));
      if (b && sounds) sounds.place();
      return b;
    }
    case 'plank': {
      const b = w.addPlank(x1, y1, 0);
      if (b && sounds) sounds.place();
      return b;
    }
    case 'ball': {
      const b = w.addBall(x1, y1);
      if (b && sounds) sounds.place();
      return b;
    }
    case 'crate': {
      const b = w.addCrate(x1, y1);
      if (b && sounds) sounds.place();
      return b;
    }
    case 'wheel': {
      const b = w.addWheel(x1, y1);
      if (b && sounds) sounds.place();
      return b;
    }
    case 'rope': {
      const b = w.addRope(snap(x1), snap(y1), snap(x2), snap(y2));
      if (b && sounds) sounds.place();
      return b;
    }
    case 'bomb': {
      const b = w.addBomb(x1, y1);
      if (b && sounds) sounds.place();
      return b;
    }
    case 'erase': {
      const n = w.eraseAt(x2 ?? x1, y2 ?? y1, 36);
      if (n && sounds) sounds.snap();
      return n ? { kind: 'erase' } : null;
    }
    default: return null;
  }
}
