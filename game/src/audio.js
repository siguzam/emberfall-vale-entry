let context = null, master = null, musicTimer = null, noteIndex = 0;
const scale = [196, 220, 261.63, 293.66, 329.63, 392, 440];

function audio() {
  if (!context) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    context = new Ctx(); master = context.createGain(); master.gain.value = .2; master.connect(context.destination);
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

export function tone(freq = 440, duration = .12, wave = 'sine', volume = .18) {
  const c = audio(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = wave; o.frequency.setValueAtTime(freq, c.currentTime);
  g.gain.setValueAtTime(.001, c.currentTime); g.gain.exponentialRampToValueAtTime(volume, c.currentTime + .015);
  g.gain.exponentialRampToValueAtTime(.001, c.currentTime + duration);
  o.connect(g); g.connect(master); o.start(); o.stop(c.currentTime + duration + .03);
}

export function sound(kind) {
  const sounds = {
    hit: [145, .1, 'triangle', .22], hurt: [92, .22, 'sawtooth', .18], pickup: [660, .17, 'sine', .15],
    quest: [523.25, .42, 'sine', .18], potion: [392, .2, 'triangle', .18], dash: [250, .1, 'sawtooth', .1],
    mount: [330, .25, 'triangle', .14], boss: [65, .75, 'sawtooth', .24], win: [440, .8, 'sine', .2], click: [300, .07, 'square', .07]
  };
  const s = sounds[kind] || sounds.click; tone(...s);
  if (kind === 'quest' || kind === 'win') setTimeout(() => tone(kind === 'win' ? 659.25 : 783.99, .32, 'sine', .14), 110);
}

export function startMusic() {
  audio(); if (!context || musicTimer) return;
  musicTimer = setInterval(() => {
    if (!context || context.state !== 'running') return;
    const f = scale[(noteIndex * 3 + (Math.floor(noteIndex / 4) % 2)) % scale.length];
    tone(f, 1.15, noteIndex % 4 === 0 ? 'triangle' : 'sine', .035);
    if (noteIndex % 4 === 0) tone(f / 2, 1.7, 'sine', .023);
    noteIndex++;
  }, 760);
}

export function setVolume(value) { if (master) master.gain.value = Math.max(0, Math.min(1, value)); }

export function stopAudio() {
  if (musicTimer) clearInterval(musicTimer); musicTimer = null;
  if (context) context.close(); context = null; master = null;
}
