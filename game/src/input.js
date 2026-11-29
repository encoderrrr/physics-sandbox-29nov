// Pointer and keyboard input.
// Mouse: pick a tool from the toolbar, then click / drag on the yard.
//   - Beam: drag from one point to another (snaps to nearby joints).
//   - Crate / Ball / Weight: click to drop one at the cursor.
//   - Wrecking ball: click once to hang the crane, click again to release.
//   - Eraser: click a part to remove it.
//   - Grab: drag any free particle to fling it around.
// Keyboard: 1-6 pick tools, Space runs/pauses the physics, C clears,
// T starts the challenge, R resets, H toggles help.

import { GROUND_Y } from './physics.js';
import { makeAnchor, makeBall, makeBeam, makeBlock, makeWeight, makeWreckingBall, nearestSnapPoint } from './parts.js';
import { removePart } from './physics.js';

export const TOOLS = [
  { id: 'beam', key: '1', label: 'Beam', hint: 'Drag to lay a wooden beam' },
  { id: 'block', key: '2', label: 'Crate', hint: 'Click to drop a crate' },
  { id: 'ball', key: '3', label: 'Ball', hint: 'Click to drop a bouncy ball' },
  { id: 'weight', key: '4', label: 'Weight', hint: 'Click to drop a steel weight' },
  { id: 'wrecker', key: '5', label: 'Wrecker', hint: 'Click to hang the wrecking ball' },
  { id: 'eraser', key: '6', label: 'Eraser', hint: 'Click a part to remove it' },
];

export function createInput(game, canvas) {
  const input = {
    tool: 'beam',
    dragging: false,
    dragStart: null,
    grabbed: null,
    mouse: { x: 0, y: 0, down: false },
  };

  function toWorld(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function partAt(x, y) {
    for (let i = game.parts.length - 1; i >= 0; i--) {
      const part = game.parts[i];
      for (const p of part.particles) {
        if (Math.hypot(p.x - x, p.y - y) < Math.max(20, p.radius + 8)) return part;
      }
    }
    return null;
  }

  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  canvas.addEventListener('pointerdown', (ev) => {
    const p = toWorld(ev);
    input.mouse = { ...p, down: true };
    canvas.setPointerCapture(ev.pointerId);
    if (p.y > GROUND_Y - 4) return; // below the yard is the toolbar's job
    // Right-click erases whatever is under the cursor, whichever tool
    // is picked: the fastest way to fix a misplaced part.
    if (ev.button === 2) {
      const part = partAt(p.x, p.y);
      if (part) game.removePartById(part.id);
      return;
    }
    if (input.tool === 'beam') {
      const snap = nearestSnapPoint(game.world, p.x, p.y);
      input.dragStart = snap ? { x: snap.x, y: snap.y } : p;
      input.dragging = true;
      game.ghost = { x1: input.dragStart.x, y1: input.dragStart.y, x2: p.x, y2: p.y };
    } else if (input.tool === 'block') {
      game.placePart(makeBlock(game.world, p.x, p.y));
    } else if (input.tool === 'ball') {
      game.placePart(makeBall(game.world, p.x, p.y));
    } else if (input.tool === 'weight') {
      game.placePart(makeWeight(game.world, p.x, p.y));
    } else if (input.tool === 'wrecker') {
      if (!game.parts.some((part) => part.kind === 'wrecker')) {
        game.placePart(makeWreckingBall(game.world, p.x, Math.max(70, p.y - 160), 300, -0.9));
      }
    } else if (input.tool === 'eraser') {
      const part = partAt(p.x, p.y);
      if (part) game.removePartById(part.id);
    } else {
      // Grab: hold the nearest particle and drag it.
      const snap = nearestSnapPoint(game.world, p.x, p.y, 40);
      if (snap && !snap.fixed) input.grabbed = snap;
    }
  });

  canvas.addEventListener('pointermove', (ev) => {
    const p = toWorld(ev);
    input.mouse = { ...p, down: input.mouse.down };
    if (input.dragging && game.ghost) {
      const snap = nearestSnapPoint(game.world, p.x, p.y);
      game.ghost.x2 = snap ? snap.x : p.x;
      game.ghost.y2 = snap ? snap.y : p.y;
    }
    if (input.grabbed) {
      // Drag the particle toward the cursor with a soft spring.
      input.grabbed.x += (p.x - input.grabbed.x) * 0.35;
      input.grabbed.y += (p.y - input.grabbed.y) * 0.35;
      input.grabbed.px = input.grabbed.x;
      input.grabbed.py = input.grabbed.y;
    }
  });

  canvas.addEventListener('pointerup', (ev) => {
    const p = toWorld(ev);
    input.mouse.down = false;
    if (input.dragging && game.ghost) {
      const len = Math.hypot(game.ghost.x2 - game.ghost.x1, game.ghost.y2 - game.ghost.y1);
      if (len > 24 && len < 320) {
        game.placePart(makeBeam(game.world, game.ghost.x1, game.ghost.y1, game.ghost.x2, game.ghost.y2));
      }
      game.ghost = null;
      input.dragging = false;
    }
    input.grabbed = null;
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    const tool = TOOLS.find((t) => t.key === ev.key);
    if (tool) { game.setTool(tool.id); return; }
    if (ev.code === 'Space') { ev.preventDefault(); game.toggleRun(); }
    else if (ev.key === 'c' || ev.key === 'C') game.clearParts();
    else if (ev.key === 't' || ev.key === 'T') game.startChallenge();
    else if (ev.key === 'r' || ev.key === 'R') game.reset();
    else if (ev.key === 'a' || ev.key === 'A') game.addAnchorAtCursor();
  });

  return input;
}
