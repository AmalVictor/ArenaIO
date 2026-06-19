/**
 * soundManager.js — procedural Web Audio synthesis.
 * No audio files required. AudioContext created lazily on first call
 * (satisfies browser autoplay policy since user must interact first).
 */

let _ctx = null;

function getCtx() {
  if (!_ctx) {
    _ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Resume if suspended (some browsers require this after inactivity)
  if (_ctx.state === 'suspended') _ctx.resume();
  return _ctx;
}

/** Quick helper: create osc + gain, connect to destination, return both */
function makeOscGain(type, freq, gainVal) {
  const ctx  = getCtx();
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value     = gainVal;
  osc.connect(gain);
  gain.connect(ctx.destination);
  return { ctx, osc, gain };
}

/** Short square-wave blip — gun shot */
export function playShoot() {
  try {
    const { ctx, osc, gain } = makeOscGain('square', 520, 0.12);
    const t = ctx.currentTime;
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.start(t);
    osc.stop(t + 0.08);
  } catch { /* ignore if AudioContext unavailable */ }
}

/** Noise burst — bullet impact */
export function playHit() {
  try {
    const ctx   = getCtx();
    const buf   = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
    const data  = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const src    = ctx.createBufferSource();
    src.buffer   = buf;
    const filter = ctx.createBiquadFilter();
    filter.type  = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    const t    = ctx.currentTime;
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
  } catch { /* ignore */ }
}

/** Descending pitch sweep — player death */
export function playDeath() {
  try {
    const { ctx, osc, gain } = makeOscGain('sawtooth', 400, 0.2);
    const t = ctx.currentTime;
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.start(t);
    osc.stop(t + 0.4);
  } catch { /* ignore */ }
}

/** Two-tone ascending chirp — power-up collected */
export function playPickup() {
  try {
    const ctx = getCtx();
    const t   = ctx.currentTime;
    [0, 0.1].forEach((delay, i) => {
      const { osc, gain } = makeOscGain('sine', i === 0 ? 600 : 900, 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.15);
      osc.start(t + delay);
      osc.stop(t + delay + 0.15);
    });
  } catch { /* ignore */ }
}

/** Short soft thud — respawn */
export function playRespawn() {
  try {
    const { ctx, osc, gain } = makeOscGain('sine', 220, 0.2);
    const t = ctx.currentTime;
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.start(t);
    osc.stop(t + 0.2);
  } catch { /* ignore */ }
}

/** Short shield ping */
export function playShieldBreak() {
  try {
    const { ctx, osc, gain } = makeOscGain('triangle', 900, 0.18);
    const t = ctx.currentTime;
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.start(t);
    osc.stop(t + 0.25);
  } catch { /* ignore */ }
}
