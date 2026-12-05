// The daily challenge: three simple missions a day, a coin prize for each, and
// a chest for finishing all three, with the streak of days it was opened.
//
// Today's missions are picked from the date alone, so they change every
// morning and are the same every time the sheet is opened that day. Only the
// progress is saved.

import { state, save, addCoins } from './state.js';
import { toast } from './ui.js';
import { sfx } from './audio.js';
import { checkMedals } from './achievements.js';

/// Each group gives one mission a day. `event` is what the game reports
/// through recordDaily().
export const MISSIONS = [
  { id: 'play-1', group: 'play', event: 'play', target: 1, coins: 8, icon: 'volleyball', text: 'یک مسابقه هدبال بازی کن' },
  { id: 'win-1', group: 'play', event: 'win', target: 1, coins: 15, icon: 'trophy', text: 'یک مسابقه هدبال ببر' },
  { id: 'play-2', group: 'play', event: 'play', target: 2, coins: 12, icon: 'volleyball', text: 'دو مسابقه هدبال بازی کن' },
  { id: 'mini-1', group: 'play', event: 'minigame', target: 1, coins: 8, icon: 'puzzle', text: 'یک جورچین یا بازی حافظه تمام کن' },
  { id: 'shower-1', group: 'care', event: 'shower', target: 1, coins: 8, icon: 'shower-head', text: 'بچه را دوش بده و کف کن' },
  { id: 'feed-2', group: 'care', event: 'feed', target: 2, coins: 8, icon: 'utensils', text: 'دو بار به بچه غذا بده' },
  { id: 'face-1', group: 'care', event: 'focus', target: 1, coins: 6, icon: 'sparkles', text: 'چالش تمرکز را کامل کن' },
  { id: 'train-1', group: 'train', event: 'train', target: 1, coins: 10, icon: 'target', text: 'یک بار روپایی بزن' },
  { id: 'train-2', group: 'train', event: 'train', target: 2, coins: 18, icon: 'target', text: 'دو بار روپایی بزن' }
];

const GROUPS = ['play', 'care', 'train'];
export const CHEST_BASE = 20;
export const CHEST_STREAK_BONUS = 5;
export const CHEST_STREAK_CAP = 7;

const pad = (value) => String(value).padStart(2, '0');

export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function yesterdayKey() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return dayKey(date);
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export function missionsFor(day = dayKey()) {
  return GROUPS.map((group) => {
    const pool = MISSIONS.filter((mission) => mission.group === group);
    return pool[Math.floor(hash(`${day}/${group}`) * pool.length)];
  });
}

/// A new day starts with empty progress and a closed chest; the streak is kept.
function ensureToday() {
  const daily = state.daily;
  const today = dayKey();
  if (daily.day === today) return;
  daily.day = today;
  daily.progress = {};
  daily.done = [];
  daily.chest = false;
  save();
}

/// Today's three missions with their progress: { mission, count, done }.
export function todayStatus() {
  ensureToday();
  return missionsFor().map((mission) => ({
    mission,
    count: Math.min(mission.target, state.daily.progress[mission.id] || 0),
    done: state.daily.done.includes(mission.id)
  }));
}

/// Reports something the player did ('play', 'win', 'minigame', 'shower',
/// 'feed', 'focus', 'train'). A mission that reaches its target pays its coins
/// at once.
export function recordDaily(event, amount = 1) {
  ensureToday();
  const daily = state.daily;
  const finished = [];
  for (const mission of missionsFor()) {
    if (mission.event !== event || daily.done.includes(mission.id)) continue;
    const count = Math.min(mission.target, (daily.progress[mission.id] || 0) + amount);
    daily.progress[mission.id] = count;
    if (count >= mission.target) {
      daily.done.push(mission.id);
      addCoins(mission.coins);
      finished.push(mission);
    }
  }
  save();
  if (finished.length) {
    const last = finished[finished.length - 1];
    toast(`ماموریت روزانه تمام شد: ${last.text} · ${last.coins.toLocaleString('fa-IR')} سکه`);
    sfx('coin');
  }
  return finished;
}

export function chestReady() {
  ensureToday();
  return !state.daily.chest && todayStatus().every((entry) => entry.done);
}

export function chestOpened() {
  ensureToday();
  return state.daily.chest;
}

/// Days in a row a chest was opened. A day with no chest yet breaks the streak
/// only once it is over, so today does not reset it.
export function streakNow() {
  const { last, streak } = state.daily;
  return last === dayKey() || last === yesterdayKey() ? streak : 0;
}

/// Opens the chest if all three missions are done. Returns { coins, streak },
/// or null when it is not ready.
export function openChest() {
  if (!chestReady()) return null;
  const daily = state.daily;
  const streak = daily.last === yesterdayKey() ? daily.streak + 1 : 1;
  const coins = CHEST_BASE + CHEST_STREAK_BONUS * Math.min(streak, CHEST_STREAK_CAP);
  daily.chest = true;
  daily.streak = streak;
  daily.last = dayKey();
  addCoins(coins);
  save();
  checkMedals();
  return { coins, streak };
}
