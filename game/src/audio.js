// Procedural WebAudio for Emberfall Vale: no audio files, everything is
// oscillators and filtered noise, started only after a user gesture.
let ctx = null, master = null, ambientTimer = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur, type = "sine", vol = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noiseBurst(dur, vol, freq) {
  if (!ctx) return;
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}
export const sfx = {
  swing() { noiseBurst(0.12, 0.12, 1800); },
  hit() { tone(160, 0.1, "square", 0.1, 70); noiseBurst(0.08, 0.14, 700); },
  hurt() { tone(220, 0.18, "sawtooth", 0.12, 110); },
  pickup() { tone(880, 0.12, "sine", 0.14); tone(1320, 0.16, "sine", 0.12, null, 0.07); },
  coin() { tone(1560, 0.09, "square", 0.06); tone(2090, 0.14, "square", 0.05, null, 0.06); },
  quest() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, "triangle", 0.16, null, i * 0.11)); },
  levelup() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.16, null, i * 0.09)); },
  talk() { tone(660, 0.07, "triangle", 0.08, 590); },
  slam() { tone(64, 0.5, "sine", 0.34, 34); noiseBurst(0.4, 0.2, 160); },
  roar() { tone(98, 0.8, "sawtooth", 0.2, 55); tone(147, 0.7, "sawtooth", 0.12, 73, 0.05); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, "triangle", 0.17, null, i * 0.16)); },
  neigh() { tone(740, 0.22, "sawtooth", 0.07, 980); tone(980, 0.3, "sawtooth", 0.06, 620, 0.16); },
  splash() { noiseBurst(0.2, 0.07, 900); },
};
// Gentle pentatonic plucks, brighter by day, sparse at night.
export function ambientTick(dt, dayness) {
  if (!ctx) return;
  ambientTimer -= dt;
  if (ambientTimer > 0) return;
  ambientTimer = 2.2 + Math.random() * 3.4;
  const scale = [262, 294, 330, 392, 440, 523, 587];
  const f = scale[Math.floor(Math.random() * scale.length)];
  tone(f, 1.6, "triangle", 0.035 + dayness * 0.03);
  if (Math.random() < 0.4) tone(f * 1.5, 1.2, "sine", 0.025, null, 0.35);
}
