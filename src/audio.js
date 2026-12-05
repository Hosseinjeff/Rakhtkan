// The game's sound: a small childlike loop and a set of effects, all made in
// code with Web Audio.
//
// Nothing is loaded and nothing reaches off-device: the tune is a handful of
// notes in a pentatonic scale (so any two of them sound happy together) and
// every effect is an oscillator or a burst of filtered noise.
//
// iOS keeps a page silent until the player touches it, so the audio context is
// made on the first tap or key, and the loop only starts once it runs.

import { state, save } from './state.js';

const AudioCtor = window.AudioContext || window.webkitAudioContext;

let ctx = null;
let master = null;
let musicBus = null;
let sfxBus = null;
let noiseBuffer = null;

// The loop is scheduled a little ahead of the clock; tickAudio() is called once
// per frame by the scene manager, so the music is driven by the same loop as
// the game and never by a timer of its own.
const STEP = 0.3;
const STEPS = 32;
const LOOKAHEAD = 0.3;
let step = 0;
let nextTime = 0;

const C4 = 261.63;
const hz = (semitones) => C4 * Math.pow(2, semitones / 12);

// A gentle tune, one entry per eighth note, semitones above middle C.
const MELODY = [
  16, null, 19, null, 21, null, 19, null,
  16, null, 14, null, 12, null, null, null,
  16, null, 19, null, 21, null, 24, null,
  21, null, 19, null, 16, null, null, null
];

const BASS = { 0: -12, 8: -15, 16: -17, 24: -14 };
const PAD = { 0: [0, 4, 7], 8: [-3, 0, 4], 16: [-5, -1, 2], 24: [-2, 2, 5] };

export function isSoundOn() {
  return state.sound !== false;
}

function ensureContext() {
  if (ctx) return ctx;
  if (!AudioCtor) return null;

  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = isSoundOn() ? 0.9 : 0.0001;
  master.connect(ctx.destination);

  musicBus = ctx.createGain();
  musicBus.gain.value = 0.26;
  musicBus.connect(master);

  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.55;
  sfxBus.connect(master);

  nextTime = 0;
  return ctx;
}

function noise() {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 1.2);
  noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

/// A soft tone with a quick attack and a decaying tail. `to` glides the pitch.
function tone({ time, from, to = null, dur = 0.2, type = 'sine', gain = 0.25, bus = sfxBus }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, time);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), time + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.exponentialRampToValueAtTime(gain, time + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(env);
  env.connect(bus);
  osc.start(time);
  osc.stop(time + dur + 0.03);
}

/// A music-box note: a triangle with a quiet octave above it.
function bell(time, freq, dur, gain, bus = musicBus) {
  for (const [type, mult, level] of [['triangle', 1, gain], ['sine', 2, gain * 0.26]]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * mult, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(level, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(env);
    env.connect(bus);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }
}

/// Filtered noise: water, foam, chewing, a shaker. Never a hiss at a child.
function hiss({ time, dur, gain = 0.2, freq = 1000, q = 0.8, type = 'bandpass', sweepTo = null, bus = sfxBus }) {
  const src = ctx.createBufferSource();
  src.buffer = noise();

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, time);
  filter.Q.value = q;
  if (sweepTo !== null) filter.frequency.linearRampToValueAtTime(sweepTo, time + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.exponentialRampToValueAtTime(gain, time + Math.min(0.08, dur * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  src.connect(filter);
  filter.connect(env);
  env.connect(bus);
  src.start(time, Math.random() * 0.4);
  src.stop(time + dur + 0.05);
}

const SFX = {
  // Every button in the game: a soft tick.
  tap(t) {
    tone({ time: t, from: 1180, to: 990, dur: 0.07, type: 'triangle', gain: 0.16 });
  },

  // A card or a choice is picked.
  select(t) {
    tone({ time: t, from: 784, dur: 0.1, type: 'triangle', gain: 0.18 });
    tone({ time: t + 0.08, from: 1175, dur: 0.14, type: 'triangle', gain: 0.16 });
  },

  // Coins land in the purse.
  coin(t) {
    tone({ time: t, from: 1319, dur: 0.09, type: 'triangle', gain: 0.2 });
    tone({ time: t + 0.07, from: 1976, dur: 0.18, type: 'triangle', gain: 0.18 });
  },

  // Something bought: a little fanfare.
  buy(t) {
    [784, 988, 1319, 1568].forEach((f, i) => {
      tone({ time: t + i * 0.07, from: f, dur: 0.16, type: 'triangle', gain: 0.18 });
    });
  },

  // Not enough coins: a gentle no, never a buzz.
  nope(t) {
    tone({ time: t, from: 320, to: 240, dur: 0.18, type: 'sine', gain: 0.24 });
  },

  // Chewing: dull, soft and a little wet.
  eat(t) {
    for (let i = 0; i < 3; i++) {
      hiss({ time: t + i * 0.17, dur: 0.14, gain: 0.16, freq: 380, q: 1.2, type: 'lowpass' });
      tone({ time: t + i * 0.17, from: 150, to: 110, dur: 0.1, type: 'sine', gain: 0.12 });
    }
  },

  // Water falling from the shower head.
  bath(t) {
    hiss({ time: t, dur: 0.6, gain: 0.22, freq: 1700, q: 0.5, sweepTo: 1150 });
  },

  // Bubbles scrubbed on him.
  scrub(t) {
    hiss({ time: t, dur: 0.22, gain: 0.18, freq: 900, q: 0.9 });
    tone({ time: t + 0.03, from: 620, to: 880, dur: 0.12, type: 'sine', gain: 0.1 });
  },

  // Water splashed on his face.
  water(t) {
    hiss({ time: t, dur: 0.35, gain: 0.2, freq: 2300, q: 0.4 });
  },

  // The whistle: keep-ups start, or practice is over.
  whistle(t) {
    tone({ time: t, from: 2093, dur: 0.12, type: 'sine', gain: 0.15 });
    tone({ time: t + 0.16, from: 2093, dur: 0.16, type: 'sine', gain: 0.13 });
  },

  // A ball kicked: a thump under a click.
  kick(t) {
    tone({ time: t, from: 180, to: 70, dur: 0.12, type: 'sine', gain: 0.3 });
    hiss({ time: t, dur: 0.06, gain: 0.12, freq: 2600, q: 0.6 });
  },

  // Tucked in: three notes falling asleep.
  sleep(t) {
    [659, 523, 392].forEach((f, i) => {
      tone({ time: t + i * 0.22, from: f, dur: 0.5, type: 'sine', gain: 0.14 });
    });
  },

  // Waking up and stretching: the same three notes, climbing.
  wake(t) {
    [392, 523, 659, 784].forEach((f, i) => {
      tone({ time: t + i * 0.16, from: f, dur: 0.3, type: 'triangle', gain: 0.14 });
    });
  },

  // He laughs when he is tickled.
  giggle(t) {
    [880, 1046, 988, 1174].forEach((f, i) => {
      tone({ time: t + i * 0.09, from: f, dur: 0.1, type: 'triangle', gain: 0.13 });
    });
  },

  // A level up: sparkle over a rising arpeggio.
  level(t) {
    [784, 988, 1175, 1568].forEach((f, i) => {
      bell(t + i * 0.09, f, 0.45, 0.14, sfxBus);
    });
    hiss({ time: t + 0.3, dur: 0.4, gain: 0.1, freq: 3200, q: 0.4 });
  },

  // A mini-game won.
  win(t) {
    [659, 784, 988, 1319].forEach((f, i) => {
      bell(t + i * 0.12, f, 0.5, 0.16, sfxBus);
    });
  },

  // A card flipped over.
  flip(t) {
    tone({ time: t, from: 700, to: 520, dur: 0.08, type: 'triangle', gain: 0.14 });
  },

  // Two cards matched.
  match(t) {
    tone({ time: t, from: 988, dur: 0.1, type: 'triangle', gain: 0.16 });
    tone({ time: t + 0.09, from: 1319, dur: 0.2, type: 'triangle', gain: 0.15 });
  },

  // A jigsaw piece sliding into place.
  slide(t) {
    tone({ time: t, from: 440, to: 660, dur: 0.06, type: 'sine', gain: 0.1 });
  },

  // The board shuffled.
  shuffle(t) {
    for (let i = 0; i < 4; i++) {
      hiss({ time: t + i * 0.05, dur: 0.05, gain: 0.08, freq: 1800, q: 0.7 });
    }
  },

  // Back a screen.
  back(t) {
    tone({ time: t, from: 660, to: 440, dur: 0.12, type: 'triangle', gain: 0.13 });
  }
};

/// Plays one named effect. Unknown names and a silent game do nothing, so a
/// scene can call this without checking first.
export function sfx(name) {
  if (!isSoundOn() || !ctx || ctx.state !== 'running') return;
  const effect = SFX[name];
  if (!effect) return;
  effect(ctx.currentTime + 0.005);
}

export function setSound(on) {
  const next = on === true;
  if (state.sound === next) return next;
  state.sound = next;
  save();

  const c = ensureContext();
  if (!c) return next;

  if (next) {
    if (c.state === 'suspended') c.resume().catch(() => {});
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setTargetAtTime(0.9, c.currentTime, 0.06);
    nextTime = 0;
    sfx('select');
  } else {
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setTargetAtTime(0.0001, c.currentTime, 0.04);
  }
  return next;
}

export function toggleSound() {
  return setSound(!isSoundOn());
}

function scheduleStep(index, time) {
  const note = MELODY[index];
  if (note !== null) bell(time, hz(note), 0.62, 0.2);

  const bass = BASS[index];
  if (bass !== undefined) {
    tone({ time, from: hz(bass), dur: 0.9, type: 'sine', gain: 0.22, bus: musicBus });
  }

  const pad = PAD[index];
  if (pad) {
    for (const semi of pad) {
      tone({ time, from: hz(semi + 12), dur: STEP * 8, type: 'sine', gain: 0.05, bus: musicBus });
    }
  }

  // A soft shaker on the off-beat keeps the loop moving without a drum kit.
  if (index % 2 === 1) {
    hiss({ time, dur: 0.05, gain: 0.03, freq: 5200, q: 1, type: 'highpass', bus: musicBus });
  }
}

/// Keeps the loop fed. Called once per frame by the scene manager.
export function tickAudio() {
  if (!ctx || ctx.state !== 'running' || !isSoundOn()) return;
  const now = ctx.currentTime;
  if (nextTime < now) nextTime = now + 0.08;
  while (nextTime < now + LOOKAHEAD) {
    scheduleStep(step, nextTime);
    step = (step + 1) % STEPS;
    nextTime += STEP;
  }
}

// The page starts silent: the context is only made once the player has touched
// it, which is what iOS requires before any sound may play.
function unlock() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

window.addEventListener('pointerdown', unlock, true);
window.addEventListener('keydown', unlock, true);

// Every button in the game ticks, whether a scene remembered to ask or not.
document.addEventListener('pointerdown', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest('#hud button')) sfx('tap');
}, true);

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {});
  else if (isSoundOn()) ctx.resume().catch(() => {});
});
