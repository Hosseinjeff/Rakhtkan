// Medals: reads the game's own numbers, unlocks every medal whose test passes,
// pays its coins once and shows a short celebration banner for each.

import { state, save, addCoins, levelInfo, fa } from './state.js';
import { MEDALS } from './medalData.js';
import { dayKey } from './dailies.js';
import { el, icon } from './ui.js';
import { sfx } from './audio.js';
import { haptic } from './haptics.js';

export { MEDALS };

export function medalCount() {
  return MEDALS.filter((medal) => state.medals[medal.id]).length;
}

export function hasMedal(id) {
  return !!state.medals[id];
}

/// Counts a day of looking after the kid. Days in a row build the streak; a
/// missed day starts it again from one.
export function noteCareDay() {
  const care = state.care;
  const today = dayKey();
  if (care.last === today) return;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  care.streak = care.last === dayKey(yesterday) ? care.streak + 1 : 1;
  care.last = today;
  save();
}

function facts() {
  const h = state.headball;
  return {
    goals: h.goalsFor,
    wins: h.win,
    matches: h.win + h.loss + h.draw,
    level: levelInfo().level,
    seasons: state.completedSeasons.length,
    owned: state.owned.length,
    club: !!state.club,
    friends: state.friends.length,
    care: state.care.streak,
    slide: state.records.slide !== null,
    memory: state.records.memory !== null,
    chest: state.daily.chest || state.daily.streak > 0
  };
}

/// Unlocks every medal that is now earned and pays each one's coins. Returns
/// the medals unlocked by this call (usually none).
export function checkMedals() {
  const now = facts();
  const fresh = [];
  for (const medal of MEDALS) {
    if (state.medals[medal.id] || !medal.test(now)) continue;
    state.medals[medal.id] = Date.now();
    addCoins(medal.coins);
    fresh.push(medal);
  }
  if (fresh.length) {
    save();
    for (const medal of fresh) queueBanner(medal);
  }
  return fresh;
}

// ------------------------------------------------------------------ banner
const queue = [];
let showing = false;

function queueBanner(medal) {
  queue.push(medal);
  if (!showing) nextBanner();
}

function nextBanner() {
  const medal = queue.shift();
  const hud = document.getElementById('hud');
  if (!medal || !hud) {
    queue.length = 0;
    showing = false;
    return;
  }
  showing = true;

  const banner = el('div', 'rk-medal-pop');
  banner.setAttribute('role', 'status');
  const disc = el('span', 'rk-medal-disc');
  disc.style.background = medal.color;
  disc.appendChild(icon(medal.icon, '#ffffff', 28));
  const text = el('div', 'rk-medal-pop-text');
  text.append(
    el('span', 'rk-medal-pop-head', 'مدال تازه!'),
    el('b', 'rk-medal-pop-name', medal.name),
    el('span', 'rk-reward', `${fa(medal.coins)} سکه جایزه`)
  );
  banner.append(disc, text);
  hud.appendChild(banner);

  haptic('impact');
  sfx('win');
  setTimeout(() => {
    banner.classList.add('out');
    setTimeout(() => {
      banner.remove();
      nextBanner();
    }, 300);
  }, 2600);
}
