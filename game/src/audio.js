// INKLINE RALLY — sound, synthesised in WebAudio. No audio files, no
// network. Everything starts on the first user gesture; silent until then.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let noiseBuf = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 60;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filt);
  filt.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

function blip(freq, dur, type, vol) {
  const c = ensure();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'square';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.08, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

function noiseBurst(dur, vol, freq) {
  const c = ensure();
  if (!c) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = freq || 900;
  const g = c.createGain();
  g.gain.setValueAtTime(vol || 0.12, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  src.connect(filt);
  filt.connect(g);
  g.connect(c.destination);
  src.start();
  src.stop(c.currentTime + dur);
}

// Called every frame with the live state: engine pitch follows speed,
// skid noise follows sliding, rain patter follows wetness.
export function updateAudio(state) {
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const p = state.player;
  const speedKmh = p.speedMs * 3.6;
  const target = state.screen === 'play' ? 0.02 + Math.min(0.09, speedKmh / 260 * 0.09) : 0;
  engineGain.gain.setTargetAtTime(target, c.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedKmh * 0.9 + (p.nitroMs > 0 ? 70 : 0), c.currentTime, 0.05);
}

export function playNitro() { blip(880, 0.35, 'sawtooth', 0.1); noiseBurst(0.4, 0.14, 1400); }
export function playScrape() { noiseBurst(0.25, 0.16, 700); }
export function playSector() { blip(660, 0.12, 'square', 0.07); blip(990, 0.18, 'square', 0.07); }
export function playOvertake() { blip(520, 0.1, 'square', 0.06); blip(780, 0.14, 'square', 0.06); }
export function playLights() { blip(440, 0.15, 'square', 0.08); }
export function playGo() { blip(880, 0.4, 'square', 0.1); }
export function playFinish() {
  blip(523, 0.2, 'square', 0.09);
  setTimeout(() => blip(659, 0.2, 'square', 0.09), 180);
  setTimeout(() => blip(784, 0.4, 'square', 0.09), 360);
}
