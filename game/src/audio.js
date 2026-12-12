// Lanternfall — tiny WebAudio sounds, all oscillators and noise, no files.
// The context opens on the first tap or key press, as browsers require.

let ctx = null;
let muted = false;

/** Open the audio context (call from any user gesture). */
export function wakeAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

/** Toggle all sound; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  return muted;
}

/** Whether sound is currently muted (the HUD shows it). */
export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.08, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(amp).connect(ctx.destination);
  src.start(t0);
}

/** A named sound effect: click, card, hit, block, burn, heal, coin, win, lose. */
export function playSound(name) {
  if (!ctx || muted) return;
  if (name === 'click') tone(660, 0.06, 'triangle', 0.06);
  else if (name === 'card') { noise(0.12, 0.05); tone(440, 0.1, 'triangle', 0.05, 660); }
  else if (name === 'hit') { noise(0.09, 0.12); tone(150, 0.12, 'square', 0.07, 70); }
  else if (name === 'block') tone(880, 0.09, 'triangle', 0.09, 660);
  else if (name === 'burn') { noise(0.25, 0.06); tone(220, 0.2, 'sawtooth', 0.03, 110); }
  else if (name === 'heal') { tone(523, 0.15, 'sine', 0.08); tone(784, 0.2, 'sine', 0.08, null, 0.09); }
  else if (name === 'coin') { tone(988, 0.08, 'square', 0.05); tone(1319, 0.14, 'square', 0.05, null, 0.07); }
  else if (name === 'power') tone(392, 0.25, 'sine', 0.09, 784);
  else if (name === 'turn') tone(330, 0.08, 'triangle', 0.06, 440);
  else if (name === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.13)); }
  else if (name === 'lose') { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'sine', 0.1, null, i * 0.16)); }
}
