// Part factories: everything the player can build with.
// A part is a named cluster of particles + constraints in the world,
// with a draw style and a cost in build points. Beams are the only part
// that snaps: their links carry a breaking strain, so a tower that is
// too tall or too lopsided fails at its weakest joint first.

import {
  addCircle, addConstraint, addParticle, makeConstraint, makeParticle,
} from './physics.js';

let partSeq = 1;

function basePart(kind, label, cost, particles, constraints, draw) {
  return {
    id: partSeq++,
    kind, label, cost,
    particles, constraints, draw,
    placedAt: Date.now(),
  };
}

/** A wooden beam between two points. Snaps when stretched > 14%. An end
 *  that lands on an existing joint reuses that particle, so a beam bolted
 *  onto a crate actually holds the crate instead of floating beside it. */
export function makeBeam(world, x1, y1, x2, y2) {
  const snapTo = (x, y) => {
    let best = null;
    let bestD = 16;
    for (const p of world.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  };
  const a = snapTo(x1, y1) ?? addParticle(world, makeParticle(x1, y1, 1.2, 7));
  let b = snapTo(x2, y2);
  if (!b || b === a) b = addParticle(world, makeParticle(x2, y2, 1.2, 7));
  const c = addConstraint(world, makeConstraint(a, b, 1, 0.14));
  return basePart('beam', 'Beam', 10, [a, b], [c], { kind: 'beam', a, b });
}

/** A square crate: four corner particles, edges plus both diagonals.
 *  A corner that lands on an existing joint reuses it, so crates placed
 *  side by side share corners and stack as one wall, not two repelling. */
export function makeBlock(world, cx, cy, size = 46) {
  const h = size / 2;
  const snapTo = (x, y) => {
    let best = null;
    let bestD = 10;
    for (const p of world.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  };
  const cornersSoFar = new Set();
  const corners = [
    [cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h],
  ].map(([x, y]) => {
    const shared = snapTo(x, y);
    // Never reuse the same particle twice in one crate: a zero-length
    // link between two corners of one block would divide by zero.
    if (shared && !cornersSoFar.has(shared)) {
      cornersSoFar.add(shared);
      return shared;
    }
    const p = addParticle(world, makeParticle(x, y, 1.5, 8));
    cornersSoFar.add(p);
    return p;
  });
  const links = [
    [0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3],
  ].map(([i, j]) => addConstraint(world, makeConstraint(corners[i], corners[j], 1, Infinity)));
  return basePart('block', 'Crate', 15, corners, links, { kind: 'block', corners, size });
}

/** A bouncy rubber ball. */
export function makeBall(world, x, y, r = 18) {
  const p = addCircle(world, x, y, r, 1.6, { kind: 'ball', color: '#e4572e', restitution: 0.55 });
  return basePart('ball', 'Ball', 8, [p], [], { kind: 'ball', p });
}

/** A steel drop weight: heavy, falls straight down, smashes beams. */
export function makeWeight(world, x, y) {
  const p = addCircle(world, x, y, 20, 14, { kind: 'weight', color: '#5b6b7a', restitution: 0.1 });
  return basePart('weight', 'Drop weight', 12, [p], [], { kind: 'weight', p });
}

/**
 * A wrecking ball hung from a crane pivot by a chain of links.
 * `pivot` is a fixed particle; the ball starts raised at `angle`
 * radians from straight down and swings when released.
 */
export function makeWreckingBall(world, pivotX, pivotY, length = 300, angle = -0.9) {
  const pivot = addParticle(world, makeParticle(pivotX, pivotY, 1, 4, true));
  const links = 7;
  const pts = [pivot];
  let prev = pivot;
  const constraints = [];
  for (let i = 1; i <= links; i++) {
    const t = i / links;
    const x = pivotX + Math.sin(angle) * length * t;
    const y = pivotY + Math.cos(angle) * length * t;
    const p = addParticle(world, makeParticle(x, y, i === links ? 26 : 0.6, i === links ? 30 : 3));
    if (i === links) {
      p.kind = 'wrecker';
      p.color = '#2f3542';
      p.restitution = 0.2;
      world.circles.push(p);
    }
    pts.push(p);
    constraints.push(addConstraint(world, makeConstraint(prev, p, 1, Infinity)));
    prev = p;
  }
  return basePart('wrecker', 'Wrecking ball', 0, pts, constraints, {
    kind: 'wrecker', pivot, chain: pts, ball: pts[pts.length - 1],
  });
}

/** A fixed anchor pin the player can bolt a beam end to. */
export function makeAnchor(world, x, y) {
  const p = addParticle(world, makeParticle(x, y, 1, 6, true));
  p.kind = 'anchor';
  return basePart('anchor', 'Anchor', 5, [p], [], { kind: 'anchor', p });
}

/** Snap a beam end to the nearest anchor or part particle within range. */
export function nearestSnapPoint(world, x, y, range = 26) {
  let best = null;
  let bestD = range;
  for (const p of world.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}
