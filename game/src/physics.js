// Tumbleworks physics: a small position-based dynamics engine.
// Every solid thing is a cluster of particles joined by distance
// constraints. Beams snap when stretched past their breaking strain,
// so towers and bridges fail the way real ones do: one joint at a time.

export const GRAVITY = 1500; // px / s^2, world units
export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 648;

/** One point mass. `fixed` particles never move (anchors, ground pins). */
export function makeParticle(x, y, mass, radius, fixed = false) {
  return {
    x, y, px: x, py: y,
    vx: 0, vy: 0,
    invMass: fixed ? 0 : 1 / mass,
    radius, fixed,
    id: 0,
  };
}

/**
 * A distance constraint between two particles. `stiffness` 1 is rigid.
 * `breakStrain` (fraction of rest length) snaps the link when exceeded;
 * pass Infinity for an unbreakable link.
 */
export function makeConstraint(a, b, stiffness = 1, breakStrain = Infinity) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b,
    rest: Math.hypot(dx, dy),
    stiffness,
    breakStrain,
    broken: false,
    strain: 0,
  };
}

export function createWorld() {
  return {
    particles: [],
    constraints: [],
    segments: [], // static {x1,y1,x2,y2} collision lines (ground, walls)
    circles: [],  // heavy free circles (wrecking ball, drop weights)
    time: 0,
    wind: 0,     // horizontal acceleration, px/s^2
    nextId: 1,
    events: [],  // {type:'break'|'thud', x, y, power} drained each step
  };
}

export function addParticle(world, p) {
  p.id = world.nextId++;
  world.particles.push(p);
  return p;
}

export function addConstraint(world, c) {
  world.constraints.push(c);
  return c;
}

/** A static collision segment, e.g. the ground or a platform edge. */
export function addSegment(world, x1, y1, x2, y2) {
  const s = { x1, y1, x2, y2 };
  world.segments.push(s);
  return s;
}

/** A heavy free circle (wrecking ball, drop weight). It is one particle
 *  with a big radius; chains attach to it through constraints. */
export function addCircle(world, x, y, radius, mass, opts = {}) {
  const p = makeParticle(x, y, mass, radius);
  p.kind = opts.kind ?? 'ball';
  p.color = opts.color ?? '#e8b64c';
  p.restitution = opts.restitution ?? 0.25;
  p.friction = opts.friction ?? 0.55;
  addParticle(world, p);
  world.circles.push(p);
  return p;
}

function integrate(world, dt) {
  const g = GRAVITY;
  for (const p of world.particles) {
    if (p.fixed) continue;
    let vx = (p.x - p.px) + world.wind * dt * dt;
    let vy = (p.y - p.py) + g * dt * dt;
    // Cap the per-step displacement: a particle pinched between two
    // others must not be ejected at escape velocity when freed.
    const speed = Math.hypot(vx, vy);
    if (speed > 30) {
      vx *= 30 / speed;
      vy *= 30 / speed;
    }
    vx *= 0.999;
    vy *= 0.999;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy;
    p.vx = vx / dt;
    p.vy = vy / dt;
  }
}

function solveConstraints(world) {
  for (const c of world.constraints) {
    if (c.broken) continue;
    const { a, b } = c;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - c.rest) / dist;
    c.strain = Math.abs(dist - c.rest) / c.rest;
    if (c.breakStrain !== Infinity && c.strain > c.breakStrain) {
      c.broken = true;
      world.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: 1 });
      continue;
    }
    const w = a.invMass + b.invMass;
    if (w === 0) continue;
    const k = c.stiffness * diff;
    const ox = dx * k;
    const oy = dy * k;
    a.x += ox * (a.invMass / w);
    a.y += oy * (a.invMass / w);
    b.x -= ox * (b.invMass / w);
    b.y -= oy * (b.invMass / w);
  }
}

function collideParticleSegment(p, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t;
  const cy = s.y1 + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const d = Math.hypot(ox, oy);
  const min = p.radius;
  if (d < min && d > 0.0001) {
    const push = (min - d) / d;
    p.x += ox * push;
    p.y += oy * push;
    // crude friction: damp the tangential velocity along the segment
    const nx = ox / d;
    const ny = oy / d;
    const vn = p.vx * nx + p.vy * ny;
    if (vn < 0) {
      p.vx -= vn * nx * 1.4;
      p.vy -= vn * ny * 1.4;
    }
    if (Math.abs(p.vy) > 260) {
      return Math.abs(p.vy);
    }
  }
  return 0;
}

function collideParticles(world) {
  // Pairs already joined by an unbroken constraint hold each other apart
  // through the constraint; colliding them would fight the solver.
  const linked = new Set();
  for (const c of world.constraints) {
    if (!c.broken) {
      linked.add(c.a.id < c.b.id ? `${c.a.id}:${c.b.id}` : `${c.b.id}:${c.a.id}`);
    }
  }
  const ps = world.particles;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (a.invMass === 0 && b.invMass === 0) continue;
      if (linked.has(a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 0.0001) continue;
      const d = Math.sqrt(d2);
      const w = a.invMass + b.invMass;
      const push = (min - d) / d;
      const ox = dx * push;
      const oy = dy * push;
      a.x -= ox * (a.invMass / w);
      a.y -= oy * (a.invMass / w);
      b.x += ox * (b.invMass / w);
      b.y += oy * (b.invMass / w);
    }
  }
}

function collideSegments(world) {
  for (const p of world.particles) {
    if (p.fixed) continue;
    for (const s of world.segments) {
      const impact = collideParticleSegment(p, s);
      if (impact > 0) {
        world.events.push({ type: 'thud', x: p.x, y: p.y, power: Math.min(1, impact / 900) });
      }
    }
    // World walls.
    if (p.x < p.radius) p.x = p.radius;
    if (p.x > WORLD_W - p.radius) p.x = WORLD_W - p.radius;
    if (p.y > WORLD_H - p.radius) p.y = WORLD_H - p.radius;
    // The yard floor is one-sided: nothing belongs below the ground line.
    // (A fast particle that tunnels past a segment would otherwise be
    // pushed further down by the segment's flipped normal.)
    if (p.y > GROUND_Y - p.radius) p.y = GROUND_Y - p.radius;
  }
}

/** Advance the simulation by `dt` seconds (substepped for stability). */
export function stepWorld(world, dt) {
  const sub = 4;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    integrate(world, h);
    // Tall stacks of rigid crates need many relaxation passes or the
    // chain sags a little every step and folds within seconds.
    for (let i = 0; i < 12; i++) {
      solveConstraints(world);
      collideParticles(world);
      collideSegments(world);
    }
  }
  world.time += dt;
  // Prune broken constraints so dead links stop costing solver time.
  if (world.constraints.length > 400) {
    world.constraints = world.constraints.filter((c) => !c.broken);
  }
}

/** Remove every particle/constraint of a part. A particle another part
 *  still uses (a beam bolted onto a crate's corner) is kept: erasing the
 *  beam must not saw the crate's corner off with it. */
export function removePart(world, part, keep = []) {
  const kept = new Set();
  for (const other of keep) for (const p of other.particles) kept.add(p.id);
  const ids = new Set(part.particles.map((p) => p.id).filter((id) => !kept.has(id)));
  world.particles = world.particles.filter((p) => !ids.has(p.id));
  world.constraints = world.constraints.filter(
    (c) => !ids.has(c.a.id) && !ids.has(c.b.id),
  );
  world.circles = world.circles.filter((p) => !ids.has(p.id));
}
