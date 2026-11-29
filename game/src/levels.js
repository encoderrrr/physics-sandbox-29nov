// Challenges and demo scenes.
// The Tower Challenge is the game's goal beyond free play: build up to
// the green target line, then survive the wrecking ball and the wind.
// Demo scenes are the same builders the player uses, driven by a URL
// query (?shot=build|collapse|tower|toolbar), so a screenshot is always
// a real render of the game's own code.

import { GROUND_Y, WORLD_W } from './physics.js';
import { makeBall, makeBeam, makeBlock, makeWeight, makeWreckingBall } from './parts.js';

export const TARGET_LINE_Y = 360; // build above this line to pass
export const CHALLENGE_TIME = 12; // seconds the tower must survive

export const CHALLENGE = {
  title: 'TOWER CHALLENGE',
  brief: 'Build a tower up to the green line, then survive the wrecking ball and 12 seconds of wind.',
  targetY: TARGET_LINE_Y,
  surviveSeconds: CHALLENGE_TIME,
};

/** Highest point (smallest y) of any standing build part. The wrecking
 *  ball and anchor pins do not count: hanging a crane is not a tower. */
export function towerTopY(parts) {
  let top = GROUND_Y;
  for (const part of parts) {
    if (part.kind === 'wrecker' || part.kind === 'anchor') continue;
    for (const p of part.particles) {
      if (!p.fixed && p.y < top) top = p.y;
    }
  }
  return top;
}

/** Score: height above ground + standing parts bonus + survival bonus. */
export function scoreBuild(parts, survivedSeconds) {
  const height = Math.max(0, GROUND_Y - towerTopY(parts));
  const standing = parts.filter((part) => part.particles.some((p) => p.y < GROUND_Y - 4)).length;
  return Math.round(height * 1.5 + standing * 25 + survivedSeconds * 40);
}

/** A tidy starter tower, built the way a player would: crates with
 *  beams braced between them, floor by floor, up past the target line.
 *  Beam ends land on crate corners, so the truss is genuinely joined. */
export function buildExampleTower(game) {
  const { world } = game;
  const parts = [];
  const base = 640;
  let y = GROUND_Y;
  // Ground floor: two crates side by side.
  parts.push(makeBlock(world, base - 30, y - 23, 46));
  parts.push(makeBlock(world, base + 30, y - 23, 46));
  y -= 46;
  // Four storeys: a beam floor, then two crates, with a diagonal brace
  // across each storey so the truss holds instead of racking sideways.
  for (let s = 0; s < 4; s++) {
    parts.push(makeBeam(world, base - 52, y, base + 52, y));
    parts.push(makeBlock(world, base - 23, y - 23, 46));
    parts.push(makeBlock(world, base + 23, y - 23, 46));
    if (s % 2 === 0) parts.push(makeBeam(world, base - 52, y, base + 52, y - 46));
    else parts.push(makeBeam(world, base + 52, y, base - 52, y - 46));
    y -= 46;
  }
  // Cap: one crate and a ball on top, above the target line. The ball
  // drops in from just above the crate so it lands instead of being
  // pinched between the crate's corners and ejected.
  parts.push(makeBeam(world, base - 52, y, base + 52, y));
  parts.push(makeBlock(world, base, y - 23, 46));
  parts.push(makeBall(world, base, y - 92, 16));
  parts.forEach((p) => game.parts.push(p));
  return parts;
}

/** A tall wobbly tower mid-collapse, with the wrecking ball swinging in. */
export function buildCollapseScene(game) {
  const { world } = game;
  const base = 640;
  // A short sound base, then deliberately lopsided storeys on top.
  game.parts.push(makeBlock(world, base - 30, GROUND_Y - 23, 46));
  game.parts.push(makeBlock(world, base + 30, GROUND_Y - 23, 46));
  game.parts.push(makeBeam(world, base - 52, GROUND_Y - 46, base + 52, GROUND_Y - 46));
  game.parts.push(makeBlock(world, base - 23, GROUND_Y - 69, 46));
  game.parts.push(makeBlock(world, base + 23, GROUND_Y - 69, 46));
  game.parts.push(makeBeam(world, base - 52, GROUND_Y - 92, base + 52, GROUND_Y - 92));
  game.parts.push(makeBlock(world, base + 34, GROUND_Y - 115, 46));
  game.parts.push(makeBlock(world, base + 34, GROUND_Y - 161, 46));
  game.parts.push(makeBeam(world, base - 10, GROUND_Y - 184, base + 78, GROUND_Y - 184));
  game.parts.push(makeBlock(world, base + 56, GROUND_Y - 207, 46));
  game.parts.push(makeBall(world, base - 30, GROUND_Y - 240, 16));
  game.parts.push(makeWeight(world, 780, 180));
  game.parts.push(makeWreckingBall(world, 250, 90, 320, -0.6));
  game.running = true;
  // Let it fall a little before the shot so parts are visibly mid-air.
  game.fastForward(0.55);
}

/** A busy sandbox: parts in motion, ball bouncing, weight dropping. */
export function buildMotionScene(game) {
  const { world } = game;
  game.parts.push(makeBlock(world, 420, GROUND_Y - 23, 46));
  game.parts.push(makeBlock(world, 470, GROUND_Y - 23, 46));
  game.parts.push(makeBeam(world, 400, GROUND_Y - 46, 490, GROUND_Y - 46));
  game.parts.push(makeBlock(world, 445, GROUND_Y - 69, 46));
  game.parts.push(makeBall(world, 300, 300, 18));
  game.parts.push(makeBall(world, 900, 220, 15));
  game.parts.push(makeWeight(world, 1000, 150));
  game.parts.push(makeWreckingBall(world, 1050, 90, 300, -0.6));
  buildExampleTower(game);
  game.running = true;
  game.fastForward(0.8);
}

/** The named scenes a screenshot URL can ask for. */
export const SHOT_SCENES = {
  build: (game) => { buildExampleTower(game); game.running = false; },
  collapse: buildCollapseScene,
  motion: buildMotionScene,
  tower: (game) => {
    buildExampleTower(game);
    game.parts.push(makeWreckingBall(game.world, 380, 90, 300, -0.7));
    game.challenge = { ...CHALLENGE, state: 'testing', survived: 4.2 };
    game.running = true;
    game.fastForward(0.4);
  },
};

export function applyShotScene(game, name) {
  const scene = SHOT_SCENES[name];
  if (scene) scene(game);
  return Boolean(scene);
}
