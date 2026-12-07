// Procedural Web Audio: a light looping melody plus distinct effects for game actions.
// AudioContext is created/resumed only after a user gesture, as mobile browsers require.

import { state, save } from './state.js';

const AudioCtor = window.AudioContext || window.webkitAudioContext;
const BPM = 108;
const MUSIC_STEP = 60 / BPM / 2;
const MELODY = [
  523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46,
  523.25, 659.25, 783.99, 987.77, 880, 783.99, 659.25, 587.33,
  523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 659.25,
  698.46, 880, 987.77, 880, 783.99, 659.25, 587.33, 523.25
];
const BASS = [130.81, 146.83, 164.81, 146.83];

const EFFECTS = {
  tap: [[780, 590, 0.055, 0, 'sine', 0.045]],
  select: [[523.25, null, 0.075, 0, 'triangle', 0.045], [783.99, null, 0.095, 0.055, 'triangle', 0.04]],
  whistle: [[1650, 2250, 0.2, 0, 'sine', 0.045], [2150, 1750, 0.18, 0.18, 'sine', 0.035]],
  kick: [[125, 48, 0.14, 0, 'sine', 0.16], [540, 180, 0.045, 0, 'triangle', 0.035]],
  win: [[523.25, null, 0.12, 0, 'triangle', 0.06], [659.25, null, 0.12, 0.09, 'triangle', 0.06], [783.99, null, 0.16, 0.18, 'triangle', 0.06], [1046.5, null, 0.25, 0.28, 'sine', 0.055]],
  nope: [[390, 320, 0.12, 0, 'triangle', 0.055], [320, 230, 0.16, 0.12, 'triangle', 0.05]],
  shuffle: [[420, 560, 0.07, 0, 'triangle', 0.035], [560, 390, 0.07, 0.065, 'triangle', 0.035], [390, 510, 0.08, 0.13, 'triangle', 0.035]],
  slide: [[480, 350, 0.1, 0, 'sine', 0.045]],
  level: [[523.25, null, 0.1, 0, 'triangle', 0.045], [659.25, null, 0.1, 0.085, 'triangle', 0.05], [783.99, null, 0.1, 0.17, 'triangle', 0.055], [1046.5, null, 0.23, 0.255, 'sine', 0.06]],
  eat: [[430, 250, 0.1, 0, 'sine', 0.055], [690, 460, 0.085, 0.09, 'triangle', 0.04]],
  bath: [[620, 430, 0.09, 0, 'sine', 0.035], [790, 510, 0.08, 0.08, 'sine', 0.03], [560, 390, 0.1, 0.16, 'sine', 0.035]],
  water: [[900, 620, 0.12, 0, 'sine', 0.04], [720, 480, 0.12, 0.1, 'sine', 0.035], [560, 390, 0.15, 0.2, 'sine', 0.03]],
  scrub: [[680, 540, 0.055, 0, 'triangle', 0.035], [600, 470, 0.055, 0.075, 'triangle', 0.035], [720, 560, 0.06, 0.15, 'triangle', 0.035]],
  focusStart: [[587.33, null, 0.1, 0, 'sine', 0.04], [783.99, null, 0.15, 0.1, 'sine', 0.045]],
  focusHit: [[880, 1174.66, 0.14, 0, 'sine', 0.06]],
  focusMiss: [[480, 330, 0.16, 0, 'triangle', 0.045]],
  focusWin: [[659.25, null, 0.1, 0, 'triangle', 0.045], [783.99, null, 0.1, 0.08, 'triangle', 0.05], [1046.5, null, 0.22, 0.16, 'sine', 0.06]],
  coin: [[987.77, null, 0.075, 0, 'sine', 0.055], [1318.51, null, 0.16, 0.065, 'sine', 0.05]],
  training: [[261.63, null, 0.09, 0, 'triangle', 0.05], [349.23, null, 0.09, 0.1, 'triangle', 0.05], [440, null, 0.14, 0.2, 'triangle', 0.05]],
  trainingHit: [[145, 68, 0.13, 0, 'sine', 0.11], [740, 480, 0.055, 0, 'triangle', 0.035]],
  sleep: [[440, 330, 0.2, 0, 'sine', 0.035], [330, 220, 0.26, 0.17, 'sine', 0.03]],
  wake: [[293.66, 392, 0.12, 0, 'sine', 0.04], [440, null, 0.18, 0.12, 'triangle', 0.045]],
  giggle: [[880, null, 0.1, 0, 'sine', 0.045], [1046.5, null, 0.1, 0.09, 'sine', 0.045], [987.77, null, 0.1, 0.18, 'sine', 0.045], [1174.66, null, 0.12, 0.27, 'sine', 0.045]],
  flip: [[560, 820, 0.075, 0, 'sine', 0.04]],
  match: [[659.25, null, 0.16, 0, 'sine', 0.045], [830.61, null, 0.19, 0, 'sine', 0.04], [987.77, null, 0.2, 0.1, 'sine', 0.045]],
  buy: [[987.77, null, 0.075, 0, 'sine', 0.05], [1318.51, null, 0.12, 0.07, 'sine', 0.045], [1567.98, null, 0.2, 0.16, 'sine', 0.04]],
  back: [[659.25, null, 0.08, 0, 'triangle', 0.04], [523.25, null, 0.11, 0.07, 'triangle', 0.035]]
};

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let musicStarted = false;
let musicStep = 0;
let nextMusicTime = 0;
let lastEffectAt = 0;

export function isSoundOn() {
  return state.sound !== false;
}

function ensureContext() {
  if (ctx) return ctx;
  if (!AudioCtor) return null;

  try {
    // On iOS, playback mode lets game audio continue when the hardware mute
    // switch is on. Older browsers simply ignore this optional API.
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (error) {
      // AudioSession is not writable in every browser.
    }
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = isSoundOn() ? 0.9 : 0.0001;
    master.connect(ctx.destination);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.58;
    musicBus.connect(master);
    return ctx;
  } catch (error) {
    ctx = null;
    return null;
  }
}

function tone({ time, from, to = null, dur = 0.1, type = 'sine', gain = 0.05, bus = sfxBus }) {
  if (!ctx || !bus || !Number.isFinite(time) || !Number.isFinite(from)) return;
  const start = Math.max(time, ctx.currentTime + 0.002);
  const length = Math.max(0.025, dur);
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, from), start);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + Math.min(0.008, length / 3));
  env.gain.exponentialRampToValueAtTime(0.0001, start + length);

  osc.connect(env);
  env.connect(bus);
  osc.start(start);
  osc.stop(start + length + 0.025);
}

function playMusic() {
  if (!ctx || !musicBus || !isSoundOn() || ctx.state !== 'running') return;
  if (musicStarted) return;
  musicStarted = true;
  musicStep = 0;
  nextMusicTime = ctx.currentTime + 0.04;
}

function scheduleMusic() {
  if (!ctx || !musicStarted || ctx.state !== 'running' || !isSoundOn()) return;
  const horizon = ctx.currentTime + 0.14;
  let scheduled = 0;

  while (nextMusicTime < horizon && scheduled < 8) {
    const step = musicStep % MELODY.length;
    tone({ time: nextMusicTime, from: MELODY[step], dur: 0.19, type: 'sine', gain: 0.15, bus: musicBus });
    if (step % 4 === 0) {
      const bassIndex = Math.floor(step / 8) % BASS.length;
      tone({ time: nextMusicTime, from: BASS[bassIndex], to: BASS[bassIndex] * 0.98, dur: 0.38, type: 'triangle', gain: 0.1, bus: musicBus });
    }
    nextMusicTime += MUSIC_STEP;
    musicStep += 1;
    scheduled += 1;
  }
}

export function sfx(name) {
  if (!isSoundOn()) return;
  const notes = EFFECTS[name];
  if (!notes) return;
  const audio = ensureContext();
  if (!audio) return;
  lastEffectAt = performance.now();

  const play = () => {
    if (!isSoundOn() || audio.state !== 'running') return;
    playMusic();
    const start = audio.currentTime + 0.008;
    for (const [from, to, dur, delay, type, gain] of notes) {
      tone({ time: start + delay, from, to, dur, type, gain, bus: sfxBus });
    }
  };

  if (audio.state === 'running') play();
  else audio.resume().then(play).catch(() => {});
}

export function setSound(on) {
  const next = on === true;
  if (state.sound === next) return next;
  state.sound = next;
  save();

  const audio = ensureContext();
  if (!audio) return next;

  if (next) {
    if (audio.state !== 'running') audio.resume().then(playMusic).catch(() => {});
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(0.9, audio.currentTime, 0.06);
    musicStarted = false;
    playMusic();
  } else {
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(0.0001, audio.currentTime, 0.04);
    musicStarted = false;
  }
  return next;
}

export function toggleSound() {
  return setSound(!isSoundOn());
}

export function tickAudio() {
  scheduleMusic();
}

function unlock() {
  const audio = ensureContext();
  if (!audio || !isSoundOn() || audio.state === 'running') return;
  audio.resume().then(playMusic).catch(() => {});
}

window.addEventListener('pointerdown', unlock, true);
window.addEventListener('keydown', unlock, true);

// Give every ordinary interface button a quiet click, while preserving the
// specific effects already played by game actions.
document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const button = target?.closest('button, [role="button"], a[href]');
  if (!button || button.disabled || performance.now() - lastEffectAt < 140) return;
  sfx('tap');
});

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {});
  else if (isSoundOn()) ctx.resume().then(playMusic).catch(() => {});
});
