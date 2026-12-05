// The daily challenge sheet: the streak, today's three missions and the chest.

import { fa } from './state.js';
import { sheet, el, icon, PALETTE } from './ui.js';
import {
  todayStatus, chestReady, chestOpened, openChest, streakNow, CHEST_BASE, CHEST_STREAK_BONUS,
  CHEST_STREAK_CAP
} from './dailies.js';
import { sfx } from './audio.js';
import { haptic } from './haptics.js';

/// `onClose` runs when the sheet closes, so the room can show the new coins.
export function openDaily({ onClose } = {}) {
  const tray = sheet({ title: 'چالش روزانه', onClose });
  tray.body.classList.add('rk-club-body');
  let opening = false;

  const render = () => {
    tray.body.replaceChildren(streakCard(), missionList(), chestCard());
  };

  const streakCard = () => {
    const card = el('div', 'rk-friend-card rk-streak-card');
    const days = streakNow();
    const flame = el('span', 'rk-streak-flame');
    flame.appendChild(icon('flame', '#ffffff', 28));
    const text = el('div', 'rk-friend-info');
    text.append(
      el('b', 'rk-streak-count', `${fa(days)} روز پشت‌سرهم`),
      el('span', 'rk-friend-hint', days > 0
        ? 'هر روز صندوق را باز کنی، شمارنده بالاتر می‌رود'
        : 'سه ماموریت را تمام کن و صندوق را باز کن تا شمارنده شروع شود')
    );
    card.append(flame, text);
    return card;
  };

  const missionList = () => {
    const list = el('div', 'rk-friend-list');
    list.appendChild(el('b', 'rk-friend-name', 'ماموریت‌های امروز'));
    for (const { mission, count, done } of todayStatus()) {
      const card = el('div', 'rk-friend-card column rk-mission');
      card.classList.toggle('done', done);

      const head = el('div', 'rk-club-top');
      const disc = el('span', 'rk-mission-icon');
      disc.appendChild(icon(done ? 'check' : mission.icon, '#ffffff', 22));
      const title = el('div', 'rk-friend-info');
      title.append(
        el('b', 'rk-friend-name', mission.text),
        el('span', 'rk-friend-hint', `${fa(count)} از ${fa(mission.target)}`)
      );
      const reward = el('span', 'rk-mission-coins');
      reward.append(icon('coins', PALETTE.sun, 18), el('b', '', fa(mission.coins)));
      head.append(disc, title, reward);

      const track = el('div', 'rk-progress-track');
      const fill = el('i', 'rk-progress-fill');
      fill.style.width = `${Math.round((count / mission.target) * 100)}%`;
      track.appendChild(fill);
      card.append(head, track);
      list.appendChild(card);
    }
    return list;
  };

  const chestCard = () => {
    const ready = chestReady();
    const opened = chestOpened();
    const card = el('div', 'rk-friend-card column rk-chest-card');
    card.classList.toggle('ready', ready);
    card.classList.toggle('opened', opened);

    const chest = el('div', 'rk-chest');
    chest.append(
      el('span', 'rk-chest-glow'),
      el('span', 'rk-chest-lid'),
      el('span', 'rk-chest-box')
    );
    const days = Math.min(streakNow() + 1, CHEST_STREAK_CAP);
    const label = el('b', 'rk-friend-name', opened ? 'صندوق امروز باز شد!' : 'صندوق جایزه');
    const hint = el('span', 'rk-friend-hint', opened
      ? 'فردا ماموریت‌های تازه می‌آید'
      : `با تمام شدن هر سه ماموریت باز می‌شود · ${fa(CHEST_BASE + CHEST_STREAK_BONUS * days)} سکه`);
    card.append(chest, label, hint);

    if (!opened) {
      const open = el('button', 'rk-primary', ready ? 'باز کن!' : 'قفل است');
      open.type = 'button';
      open.disabled = !ready;
      open.addEventListener('click', () => {
        if (opening) return;
        opening = true;
        card.classList.add('opening');
        haptic('impact');
        sfx('level');
        setTimeout(() => {
          const prize = openChest();
          opening = false;
          if (!tray.root.isConnected) return;
          sfx('win');
          render();
          if (prize) showPrize(prize);
        }, 900);
      });
      card.appendChild(open);
    }
    return card;
  };

  const showPrize = (prize) => {
    const card = tray.body.querySelector('.rk-chest-card');
    if (!card) return;
    card.appendChild(el('b', 'rk-chest-prize',
      `${fa(prize.coins)} سکه گرفتی! · روز ${fa(prize.streak)} پشت‌سرهم`));
  };

  render();
}
