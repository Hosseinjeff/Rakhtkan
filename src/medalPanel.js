// The medal sheet: how many medals are earned, then a grid of every medal —
// grey and locked until it is won.

import { state, fa } from './state.js';
import { sheet, el, icon } from './ui.js';
import { MEDALS, medalCount } from './achievements.js';

export function openMedals() {
  const tray = sheet({ title: 'مدال‌ها' });
  tray.body.classList.add('rk-club-body');

  const total = MEDALS.length;
  const got = medalCount();

  const top = el('div', 'rk-friend-card column');
  top.append(
    el('b', 'rk-friend-name rk-medal-count', `${fa(got)} از ${fa(total)} مدال گرفته‌ای`)
  );
  const track = el('div', 'rk-progress-track');
  const fill = el('i', 'rk-progress-fill');
  fill.style.width = `${Math.round((got / total) * 100)}%`;
  track.appendChild(fill);
  top.appendChild(track);

  const grid = el('div', 'rk-medal-grid');
  for (const medal of MEDALS) {
    const earned = !!state.medals[medal.id];
    const card = el('div', 'rk-medal');
    card.classList.toggle('locked', !earned);
    card.setAttribute('aria-label', `${medal.name}${earned ? '' : ' (قفل)'}`);

    const disc = el('span', 'rk-medal-disc');
    disc.style.background = earned ? medal.color : '#c3ccd4';
    disc.appendChild(icon(earned ? medal.icon : 'lock', '#ffffff', 28));

    card.append(
      disc,
      el('b', 'rk-medal-name', medal.name),
      el('span', 'rk-friend-hint', medal.text),
      el('span', 'rk-medal-coins', earned ? 'گرفته شد' : `${fa(medal.coins)} سکه`)
    );
    grid.appendChild(card);
  }

  tray.body.append(top, grid);
}
