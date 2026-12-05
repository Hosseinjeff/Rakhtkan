// The league sheet (weekly and monthly club tables) and the prize celebration.

import { state, fa } from './state.js';
import { sheet, el, icon } from './ui.js';
import { itemById } from './items.js';
import { badgeDisc } from './clubPanel.js';
import {
  KINDS, KIND_LABEL, PRIZES, HEADBALL_POINTS, CARE_CAP_PER_DAY, settleLeague, leagueTable,
  claimPrizes, daysLeftText
} from './leagues.js';
import { sfx } from './audio.js';
import { haptic } from './haptics.js';

const RANK_LABEL = ['اول', 'دوم', 'سوم'];
const MEDAL = ['#f0b81f', '#aab6c2', '#c98a55'];
const CONFETTI_COLORS = ['#ff6b4a', '#ffc53d', '#2fa8e0', '#43a047', '#ff8fb2', '#8a5bd6'];

/// Gives out every prize that is waiting and shows the celebration for it.
/// Does nothing when nothing is waiting.
export function celebrateWaitingPrizes() {
  settleLeague();
  if (!state.league.pending.length) return;
  celebrate(claimPrizes());
}

function celebrate(given) {
  if (!given.length) return;
  const hud = document.getElementById('hud');
  const root = el('div', 'rk-celebrate');

  const confetti = el('div', 'rk-confetti');
  for (let i = 0; i < 36; i++) {
    const piece = el('i', 'rk-confetti-piece');
    piece.style.left = `${(i * 97) % 100}%`;
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.animationDelay = `${((i * 37) % 100) / 100}s`;
    piece.style.animationDuration = `${1.8 + ((i * 53) % 100) / 80}s`;
    confetti.appendChild(piece);
  }

  const card = el('div', 'rk-celebrate-card');
  card.append(
    icon('trophy', '#f0b81f', 54),
    el('h2', 'rk-celebrate-title', 'جایزهٔ لیگ!')
  );
  for (const prize of given) {
    const row = el('div', 'rk-prize-row');
    const medal = el('span', 'rk-prize-medal', String(fa(prize.rank)));
    medal.style.background = MEDAL[prize.rank - 1];
    const text = el('div', 'rk-friend-info');
    text.appendChild(el('b', 'rk-friend-name',
      `لیگ ${KIND_LABEL[prize.kind]}: کلاب ${prize.clubName} ${RANK_LABEL[prize.rank - 1]} شد!`));
    const coins = prize.coins + prize.extra;
    text.appendChild(el('span', 'rk-reward', `${fa(coins)} سکه`));
    if (prize.item) {
      text.appendChild(el('span', 'rk-friend-hint', prize.duplicate
        ? `${prize.item.name} را از قبل داشتی؛ سکهٔ بیشتر گرفتی`
        : `آیتم ویژه: ${prize.item.name} (در فروشگاه پوشیدنی است)`));
    }
    row.append(medal, text);
    card.appendChild(row);
  }
  const done = el('button', 'rk-primary', 'آفرین!');
  done.type = 'button';
  done.addEventListener('click', () => root.remove());
  card.appendChild(done);

  root.append(confetti, card);
  hud.appendChild(root);
  sfx('win');
  sfx('level');
  haptic('impact');
}

export function openLeague() {
  settleLeague();
  celebrateWaitingPrizes();
  const tray = sheet({ title: 'لیگ کلاب‌ها' });
  tray.body.classList.add('rk-club-body');
  let kind = 'week';

  const render = () => {
    const children = [tabs()];
    const table = leagueTable(kind);
    if (!table) {
      children.push(el('p', 'rk-sheet-text', 'برای بازی در لیگ، اول به یک کلاب بپیوند.'));
    } else {
      children.push(summaryCard(table), tableCard(table), prizeCard(), howCard());
    }
    tray.body.replaceChildren(...children);
  };

  const tabs = () => {
    const row = el('div', 'rk-chat-tabs');
    for (const id of KINDS) {
      const button = el('button', 'rk-chat-tab', `لیگ ${KIND_LABEL[id]}`);
      button.type = 'button';
      button.classList.toggle('on', kind === id);
      button.addEventListener('click', () => {
        kind = id;
        render();
      });
      row.appendChild(button);
    }
    return row;
  };

  const summaryCard = (table) => {
    const card = el('div', 'rk-friend-card column');
    const stats = el('div', 'rk-club-stats');
    const stat = (label, value) => {
      const box = el('div', 'rk-club-stat');
      box.append(el('b', '', value), el('span', 'rk-friend-hint', label));
      return box;
    };
    stats.append(
      stat('جایگاه کلاب', `${fa(table.mine.rank)} از ${fa(table.rows.length)}`),
      stat('امتیاز تو', fa(table.points)),
      stat('پایان دوره', daysLeftText(table.timeLeft))
    );
    const gap = el('p', 'rk-team-tally',
      table.gap > 0
        ? `${fa(table.gap)} امتیاز تا رتبهٔ ${fa(table.mine.rank - 1)}`
        : 'کلاب شما اول است!');
    card.append(stats, gap);
    return card;
  };

  const tableCard = (table) => {
    const list = el('div', 'rk-friend-list');
    list.appendChild(el('b', 'rk-friend-name', `جدول ${KIND_LABEL[kind]}`));
    for (const row of table.rows) {
      const line = el('div', 'rk-friend-row rk-league-row');
      line.classList.toggle('mine', row.mine);
      const place = el('span', 'rk-league-rank', fa(row.rank));
      if (row.rank <= 3) place.style.background = MEDAL[row.rank - 1];
      const name = el('b', 'rk-friend-name', row.mine ? `${row.name} (کلاب تو)` : row.name);
      const info = el('div', 'rk-club-top');
      info.append(place, badgeDisc({ badge: row.badge, color: row.color }, 36), name);
      line.append(info, el('b', 'rk-club-points', `${fa(row.points)} امتیاز`));
      list.appendChild(line);
    }
    return list;
  };

  const prizeCard = () => {
    const card = el('div', 'rk-friend-card column rk-team-card');
    card.appendChild(el('b', 'rk-friend-name', `جایزهٔ سه کلاب اول ${KIND_LABEL[kind]}`));
    const prizes = PRIZES[kind];
    for (let i = 0; i < 3; i++) {
      const item = itemById(prizes.items[i]);
      const row = el('p', 'rk-season-detail');
      const medal = el('span', 'rk-prize-medal small', fa(i + 1));
      medal.style.background = MEDAL[i];
      row.append(medal, el('span', '', `${fa(prizes.coins[i])} سکه و ${item.name}`));
      card.appendChild(row);
    }
    return card;
  };

  const howCard = () => {
    const card = el('div', 'rk-friend-card column');
    card.append(
      el('b', 'rk-friend-name', 'امتیاز چطور جمع می‌شود؟'),
      el('span', 'rk-friend-hint',
        `مسابقهٔ هدبال: برد ${fa(HEADBALL_POINTS.win)}، مساوی ${fa(HEADBALL_POINTS.draw)}، باخت ${fa(HEADBALL_POINTS.loss)} امتیاز.`),
      el('span', 'rk-friend-hint',
        `مراقبت روزانه از بچه: هر روز تا ${fa(CARE_CAP_PER_DAY)} امتیاز.`)
    );
    return card;
  };

  render();
}
