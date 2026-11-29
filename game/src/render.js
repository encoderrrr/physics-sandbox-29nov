// Canvas rendering: sky, yard, parts and impact effects.
// Materials are drawn, not images: wood grain, crate planks, steel
// shading and rope are all canvas gradients and strokes, so the game
// ships no image files at all.

import { GROUND_Y, WORLD_H, WORLD_W } from './physics.js';
import { TARGET_LINE_Y } from './levels.js';

function woodGradient(ctx, x1, y1, x2, y2) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, '#c98f4e');
  g.addColorStop(0.5, '#a9713a');
  g.addColorStop(1, '#8a5a2b');
  return g;
}

function drawBeam(ctx, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const half = 8;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * half, a.y + ny * half);
  ctx.lineTo(b.x + nx * half, b.y + ny * half);
  ctx.lineTo(b.x - nx * half, b.y - ny * half);
  ctx.lineTo(a.x - nx * half, a.y - ny * half);
  ctx.closePath();
  ctx.fillStyle = woodGradient(ctx, a.x, a.y, b.x, b.y);
  ctx.fill();
  ctx.strokeStyle = '#6d4420';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Grain line down the middle.
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = 'rgba(90, 52, 18, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Bolt heads at each end.
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#3d3d3d';
    ctx.fill();
  }
}

function drawBlock(ctx, corners) {
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  const cx = corners.reduce((s, p) => s + p.x, 0) / 4;
  const cy = corners.reduce((s, p) => s + p.y, 0) / 4;
  const g = ctx.createLinearGradient(cx - 25, cy - 25, cx + 25, cy + 25);
  g.addColorStop(0, '#d9a05b');
  g.addColorStop(1, '#9c6a30');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#5e3a17';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Plank seams and a diagonal brace.
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.moveTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[3].x, corners[3].y);
  ctx.strokeStyle = 'rgba(94, 58, 23, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawBall(ctx, p, color) {
  const g = ctx.createRadialGradient(p.x - 6, p.y - 7, 2, p.x, p.y, p.radius);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, '#7a1f0d');
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawWeight(ctx, p) {
  const g = ctx.createRadialGradient(p.x - 7, p.y - 8, 2, p.x, p.y, p.radius);
  g.addColorStop(0, '#aeb9c6');
  g.addColorStop(0.5, '#5b6b7a');
  g.addColorStop(1, '#2c3642');
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#1d252e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawWrecker(ctx, part) {
  const { chain, ball, pivot } = part.draw;
  // Crane mast and jib.
  ctx.strokeStyle = '#2f3542';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(pivot.x, 0);
  ctx.lineTo(pivot.x, pivot.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pivot.x - 26, 14);
  ctx.lineTo(pivot.x + 26, 14);
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 5;
  ctx.stroke();
  // Chain links.
  ctx.strokeStyle = '#3d4450';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  for (let i = 1; i < chain.length; i++) ctx.lineTo(chain[i].x, chain[i].y);
  ctx.stroke();
  // Motion streaks: when the ball is swinging fast, draw its path so the
  // player can read where the smash is coming from.
  const speed = Math.hypot(ball.vx ?? 0, ball.vy ?? 0);
  if (speed > 500) {
    ctx.strokeStyle = 'rgba(47, 53, 66, 0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 52, ball.y - (ball.vy / speed) * 52);
    ctx.lineTo(ball.x - (ball.vx / speed) * 14, ball.y - (ball.vy / speed) * 14);
    ctx.stroke();
  }
  // The ball: dark steel with spikes.
  const g = ctx.createRadialGradient(ball.x - 9, ball.y - 10, 3, ball.x, ball.y, ball.radius);
  g.addColorStop(0, '#6b7686');
  g.addColorStop(0.6, '#2f3542');
  g.addColorStop(1, '#14181f');
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#0c0e12';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(ball.x + Math.cos(a) * ball.radius * 0.9, ball.y + Math.sin(a) * ball.radius * 0.9);
    ctx.lineTo(ball.x + Math.cos(a) * (ball.radius + 7), ball.y + Math.sin(a) * (ball.radius + 7));
    ctx.strokeStyle = '#1c2129';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawPart(ctx, part) {
  const d = part.draw;
  if (d.kind === 'beam') drawBeam(ctx, d.a, d.b);
  else if (d.kind === 'block') drawBlock(ctx, d.corners);
  else if (d.kind === 'ball') drawBall(ctx, d.p, '#e4572e');
  else if (d.kind === 'weight') drawWeight(ctx, d.p);
  else if (d.kind === 'wrecker') drawWrecker(ctx, part);
  else if (d.kind === 'anchor') {
    ctx.beginPath();
    ctx.arc(d.p.x, d.p.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b64c';
    ctx.fill();
    ctx.strokeStyle = '#7a5b12';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/** Dust puffs and impact rings, spawned by break/thud events. */
export function spawnEffect(effects, ev) {
  effects.push({
    type: ev.type, x: ev.x, y: ev.y,
    life: 0, max: ev.type === 'break' ? 0.7 : 0.4,
    power: ev.power,
  });
}

function drawEffects(ctx, effects, dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.life += dt;
    const t = e.life / e.max;
    if (t >= 1) { effects.splice(i, 1); continue; }
    const alpha = (1 - t) * 0.8;
    if (e.type === 'break') {
      // Wood chips flying out.
      ctx.fillStyle = `rgba(169, 113, 58, ${alpha})`;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + e.life * 3;
        const r = 8 + t * 34 * e.power;
        ctx.fillRect(e.x + Math.cos(a) * r - 2, e.y + Math.sin(a) * r - 2, 4, 4);
      }
    } else {
      ctx.beginPath();
      ctx.arc(e.x, e.y, 6 + t * 30 * e.power, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

export function drawWorld(ctx, game, dt) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#7ec8e3');
  sky.addColorStop(0.6, '#bfe6f2');
  sky.addColorStop(1, '#e8f4d8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Sun and clouds.
  ctx.beginPath();
  ctx.arc(1080, 90, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd94d';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 90, 1], [520, 60, 0.7], [860, 140, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, cy + 6, 34 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#9ccb8a';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(320, GROUND_Y - 90, 640, GROUND_Y);
  ctx.quadraticCurveTo(960, GROUND_Y - 70, WORLD_W, GROUND_Y);
  ctx.lineTo(WORLD_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  // Challenge target line.
  if (game.challenge) {
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = '#2fae4e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(60, TARGET_LINE_Y);
    ctx.lineTo(WORLD_W - 60, TARGET_LINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#1d7a33';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('TARGET — build above this line', 70, TARGET_LINE_Y - 8);
    ctx.restore();
  }
  // Ground.
  const gg = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
  gg.addColorStop(0, '#8a6b45');
  gg.addColorStop(1, '#5e4526');
  ctx.fillStyle = gg;
  ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
  ctx.fillStyle = '#6d5233';
  ctx.fillRect(0, GROUND_Y, WORLD_W, 6);
  // Wind streaks.
  if (Math.abs(game.world.wind) > 20) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    const dir = Math.sign(game.world.wind);
    for (let i = 0; i < 5; i++) {
      const y = 120 + i * 90 + ((game.world.time * 130 + i * 170) % 90);
      const x = ((game.world.time * 260 * dir + i * 260) % (WORLD_W + 200)) - 100;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 46 * dir, y);
      ctx.stroke();
    }
  }
  // Parts.
  for (const part of game.parts) drawPart(ctx, part);
  // Ghost preview while placing a beam.
  if (game.ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    drawBeam(ctx, { x: game.ghost.x1, y: game.ghost.y1 }, { x: game.ghost.x2, y: game.ghost.y2 });
    ctx.restore();
  }
  drawEffects(ctx, game.effects, dt);
}
