// Sound, synthesized with WebAudio: no audio files ship with the game.
// Thuds, wood snaps, creaks and a little win arpeggio, all generated.

let audioCtx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

export function ensureAudio() {
  if (muted) return null;
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, gain, slideTo) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function noiseBurst(dur, gain, lowFreq) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start();
}

/** Play one named effect. `power` 0..1 scales the volume. Thuds are
 *  rate-limited: a tower settling can fire a dozen in one frame, and
 *  nobody wants to hear all of them. */
let lastThudAt = 0;
export function playSound(name, power = 0.6) {
  if (!audioCtx) return;
  if (name === 'thud') {
    const now = performance.now();
    if (now - lastThudAt < 70) return;
    lastThudAt = now;
    noiseBurst(0.12, 0.5 * power, 320);
  } else if (name === 'snap') {
    noiseBurst(0.09, 0.7 * power, 2400);
    tone(180, 0.08, 'square', 0.12 * power, 60);
  } else if (name === 'place') tone(520, 0.07, 'triangle', 0.18, 660);
  else if (name === 'creak') tone(140, 0.25, 'sawtooth', 0.05, 90);
  else if (name === 'win') {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => tone(f, 0.22, 'triangle', 0.2), i * 110);
    });
  } else if (name === 'lose') {
    [330, 262, 196].forEach((f, i) => {
      setTimeout(() => tone(f, 0.25, 'sawtooth', 0.08), i * 140);
    });
  } else if (name === 'whoosh') noiseBurst(0.35, 0.25, 900);
}
