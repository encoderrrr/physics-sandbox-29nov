// Tumbleworks — a 2D physics sandbox.
// Build with beams, crates, balls and weights, then smash it: swing the
// wrecking ball, drop steel weights, call in the wind. The Tower
// Challenge asks for more than free play: build above the green line
// and keep the tower standing while the yard tries to knock it down.

import { GROUND_Y, WORLD_H, WORLD_W, addSegment, createWorld, removePart, stepWorld } from './physics.js';
import { makeAnchor, makeWreckingBall } from './parts.js';
import { CHALLENGE, applyShotScene, buildExampleTower, scoreBuild, towerTopY } from './levels.js';
import { drawWorld, spawnEffect } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, playSound, setMuted } from './audio.js';

const canvas = document.getElementById('yard');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_W;
canvas.height = WORLD_H;

const $ = (id) => document.getElementById(id);

export const game = {
  world: createWorld(),
  parts: [],
  effects: [],
  running: false,
  tool: 'beam',
  ghost: null,
  challenge: null,
  score: 0,
  best: 0,
  windTimer: 0,
  input: null,
};

function addGround() {
  addSegment(game.world, 0, GROUND_Y, WORLD_W, GROUND_Y);
  addSegment(game.world, 0, 0, 0, WORLD_H);
  addSegment(game.world, WORLD_W, 0, WORLD_W, WORLD_H);
}

addGround();

game.placePart = (part) => {
  game.parts.push(part);
  playSound('place', 0.7);
  updateHud();
  return part;
};

game.removePartById = (id) => {
  const i = game.parts.findIndex((p) => p.id === id);
  if (i === -1) return;
  const others = game.parts.filter((_, j) => j !== i);
  removePart(game.world, game.parts[i], others);
  game.parts.splice(i, 1);
  playSound('snap', 0.4);
  updateHud();
};

game.clearParts = () => {
  for (const part of [...game.parts]) removePart(game.world, part);
  game.parts = [];
  game.challenge = null;
  game.world.wind = 0;
  updateHud();
};

game.reset = () => {
  game.clearParts();
  game.score = 0;
  game.running = false;
  game.best = 0;
  $('result').hidden = true;
  updateHud();
};

game.setTool = (id) => {
  game.tool = id;
  document.querySelectorAll('#toolbar button[data-tool]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === id);
  });
  $('tool-hint').textContent = document.querySelector(`#toolbar button[data-tool="${id}"]`)?.dataset.hint ?? '';
};

game.toggleRun = () => {
  game.running = !game.running;
  ensureAudio();
  $('run-btn').textContent = game.running ? '⏸ Pause' : '▶ Run physics';
  $('run-btn').classList.toggle('on', game.running);
};

game.startChallenge = () => {
  ensureAudio();
  game.challenge = { ...CHALLENGE, state: 'building', survived: 0 };
  game.running = false;
  $('result').hidden = true;
  $('run-btn').textContent = '▶ Run physics';
  $('run-btn').classList.remove('on');
  updateHud();
};

/** Hang the crane and the wind on the tower; called by Test / T. */
game.testTower = () => {
  if (!game.challenge) game.startChallenge();
  if (game.challenge.state !== 'building') return;
  const top = towerTopY(game.parts);
  if (top > CHALLENGE.targetY) {
    $('result').hidden = false;
    $('result').innerHTML = `<b>Too short!</b> Your tower reaches ${Math.round(GROUND_Y - top)}px — build above the green line first.`;
    playSound('lose', 0.5);
    return;
  }
  game.challenge.state = 'testing';
  game.challenge.survived = 0;
  game.running = true;
  game.world.wind = 0;
  $('run-btn').textContent = '⏸ Pause';
  $('run-btn').classList.add('on');
  if (!game.parts.some((p) => p.kind === 'wrecker')) {
    game.parts.push(makeWreckingBall(game.world, 380, 90, 300, -0.7));
  }
  playSound('whoosh', 0.8);
  updateHud();
};

game.addAnchorAtCursor = () => {
  const m = game.input.mouse;
  game.placePart(makeAnchor(game.world, m.x, m.y));
};

function updateHud() {
  const top = towerTopY(game.parts);
  const height = Math.max(0, GROUND_Y - top);
  $('height-val').textContent = `${Math.round(height)} px`;
  $('parts-val').textContent = String(game.parts.length);
  $('score-val').textContent = String(game.score);
  $('best-val').textContent = String(game.best);
  const c = game.challenge;
  $('challenge-state').textContent = c
    ? c.state === 'building'
      ? 'Challenge: build above the green line, then press TEST'
      : c.state === 'testing'
        ? `Challenge: SURVIVE! ${Math.max(0, CHALLENGE.surviveSeconds - c.survived).toFixed(1)}s left`
        : `Challenge: ${c.state}`
    : 'Free play — press T for the Tower Challenge';
  $('test-btn').disabled = !c || c.state !== 'building';
}

/** Run the simulation forward without rendering (used by demo scenes). */
game.fastForward = (seconds) => {
  const steps = Math.round(seconds / (1 / 60));
  for (let i = 0; i < steps; i++) stepWorld(game.world, 1 / 60);
  drainEvents();
};

function drainEvents() {
  const evs = game.world.events.splice(0);
  for (const ev of evs) {
    spawnEffect(game.effects, ev);
    if (ev.type === 'break') playSound('snap', Math.min(1, 0.3 + ev.power));
    else if (ev.type === 'thud' && ev.power > 0.35) playSound('thud', ev.power);
  }
}

function tickChallenge(dt) {
  const c = game.challenge;
  if (!c || c.state !== 'testing') return;
  c.survived += dt;
  // Wind gusts that grow as the test goes on.
  game.windTimer += dt;
  if (game.windTimer > 2.2) {
    game.windTimer = 0;
    game.world.wind = (Math.random() < 0.5 ? -1 : 1) * (140 + Math.random() * 160);
    playSound('whoosh', 0.5);
  }
  // Tower fell apart? It must stay low for a full second first, so a
  // tower that only sags or sheds its top ball is not failed at once.
  if (towerTopY(game.parts) > CHALLENGE.targetY + 100) {
    game.failTimer = (game.failTimer ?? 0) + dt;
  } else {
    game.failTimer = 0;
  }
  if (game.failTimer > 1.2) {
    c.state = 'failed';
    game.score = scoreBuild(game.parts, c.survived);
    game.world.wind = 0;
    $('result').hidden = false;
    $('result').innerHTML = `<b>Your tower fell!</b> It survived ${c.survived.toFixed(1)}s. Score ${game.score}. Build it stronger and try again.`;
    playSound('lose', 0.8);
  } else if (c.survived >= CHALLENGE.surviveSeconds) {
    c.state = 'passed';
    game.score = scoreBuild(game.parts, CHALLENGE.surviveSeconds);
    game.best = Math.max(game.best, game.score);
    game.world.wind = 0;
    $('result').hidden = false;
    $('result').innerHTML = `<b>🏆 Tower survived!</b> Score ${game.score} — best ${game.best}.`;
    playSound('win', 1);
  }
  updateHud();
}

let last = performance.now();
let frameCount = 0;
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  if (game.running) {
    stepWorld(game.world, dt);
    drainEvents();
    tickChallenge(dt);
    // Height, parts and score change while the yard is live: refresh the
    // HUD regularly, or it keeps the reading from when the scene loaded.
    if (++frameCount % 15 === 0) updateHud();
  }
  drawWorld(ctx, game, dt);
  requestAnimationFrame(frame);
}

// ---- toolbar wiring ----
document.querySelectorAll('#toolbar button[data-tool]').forEach((b) => {
  b.addEventListener('click', () => { ensureAudio(); game.setTool(b.dataset.tool); });
});
$('run-btn').addEventListener('click', () => game.toggleRun());
$('test-btn').addEventListener('click', () => game.testTower());
$('challenge-btn').addEventListener('click', () => game.startChallenge());
$('clear-btn').addEventListener('click', () => { game.clearParts(); $('result').hidden = true; });
$('example-btn').addEventListener('click', () => {
  ensureAudio();
  game.clearParts();
  buildExampleTower(game);
  updateHud();
});
$('sound-btn').addEventListener('click', (ev) => {
  const on = ev.target.textContent.includes('On');
  ev.target.textContent = on ? '🔇 Sound: Off' : '🔊 Sound: On';
  setMuted(on);
  if (!on) ensureAudio();
});

game.input = createInput(game, canvas);
game.setTool('beam');
updateHud();

// A ?shot= name pre-builds a scene for a screenshot; the game still
// plays normally afterwards. This is how the entry's screenshots were made.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  game.challenge = { ...CHALLENGE, state: 'building', survived: 0 };
  applyShotScene(game, shot);
  updateHud();
}

// Test hook: lets automated play-tests read state and drive the game.
window.__tumbleworks = game;

requestAnimationFrame(frame);
