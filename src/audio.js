// The game keeps one short effect: the kid's giggle when tapped.
// Music and all other sound effects are intentionally disabled.

import { state, save } from './state.js';

const AudioCtor = window.AudioContext || window.webkitAudioContext;

let ctx = null;
let master = null;
let sfxBus = null;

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

  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.55;
  sfxBus.connect(master);
  return ctx;
}

function tone({ time, from, to = null, dur = 0.1, type = 'triangle', gain = 0.13 }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, time);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), time + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.exponentialRampToValueAtTime(gain, time + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(env);
  env.connect(sfxBus);
  osc.start(time);
  osc.stop(time + dur + 0.03);
}

function giggle(time) {
  [880, 1046, 988, 1174].forEach((frequency, index) => {
    tone({ time: time + index * 0.09, from: frequency, dur: 0.1 });
  });
}

export function sfx(name) {
  if (!isSoundOn() || name !== 'giggle') return;
  const audio = ensureContext();
  if (!audio) return;

  const play = () => {
    if (isSoundOn() && audio.state === 'running') giggle(audio.currentTime + 0.005);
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
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(0.9, audio.currentTime, 0.06);
  } else {
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(0.0001, audio.currentTime, 0.04);
  }
  return next;
}

export function toggleSound() {
  return setSound(!isSoundOn());
}

// Kept for the scene manager's existing audio hook; there is no music loop.
export function tickAudio() {}

function unlock() {
  const audio = ensureContext();
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
}

window.addEventListener('pointerdown', unlock, true);
window.addEventListener('keydown', unlock, true);

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {});
  else if (isSoundOn()) ctx.resume().catch(() => {});
});
