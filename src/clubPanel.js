// The club sheet, opened from the locker room: make or join a club, then see
// its members, points, place and chat.

import { state, fa, CHARACTERS } from './state.js';
import { sheet, el, icon, PALETTE, toast, proCrown } from './ui.js';
import { BADGES, COLORS, STICKERS, PHRASES, EMOJIS, CATALOG } from './clubData.js';
import {
  SAMPLE_CLUB_CODE, createClub, joinClub, leaveClub, syncSelf, isOwner, pointsOf,
  clubPoints, clubStanding, sendMessage, pinMessage, senderName, colorCss, refreshClub
} from './clubs.js';
import { ensureMyCode, isOnline } from './friends.js';
import { openLeague } from './leaguePanel.js';
import { sfx } from './audio.js';

const CREATE_MESSAGE = {
  has: 'تو در یک کلاب هستی',
  invalid: 'برای کلاب یک نام بنویس',
  net: 'ساختن کلاب انجام نشد؛ اتصال را بررسی کن'
};
const JOIN_MESSAGE = {
  has: 'تو در یک کلاب هستی',
  invalid: 'کد کلاب شش حرف یا عدد است',
  unknown: 'این کد پیدا نشد؛ کد را دوباره بررسی کن',
  net: 'پیوستن انجام نشد؛ اتصال را بررسی کن'
};
const CHAT_TABS = [
  { id: 'sticker', label: 'استیکر', items: STICKERS },
  { id: 'phrase', label: 'جمله', items: PHRASES },
  { id: 'emoji', label: 'ایموجی', items: EMOJIS }
];

export function badgeDisc(club, size = 44) {
  const disc = el('span', 'rk-club-badge');
  disc.style.background = colorCss(club.color);
  disc.style.width = `${size}px`;
  disc.style.height = `${size}px`;
  disc.appendChild(icon(club.badge, '#ffffff', Math.round(size * 0.55)));
  return disc;
}

export function openClub() {
  const tray = sheet({ title: 'کلاب' });
  tray.body.classList.add('rk-club-body');
  let chatTab = 'sticker';
  let busy = false;
  let draft = { name: '', badge: BADGES[0], color: COLORS[0] };

  const render = () => {
    tray.body.replaceChildren(...(state.club ? clubView() : startView()));
  };

  // --------------------------------------------------------- no club yet
  const startView = () => [createCard(), joinCard()];

  const createCard = () => {
    const card = el('div', 'rk-friend-card column');
    card.appendChild(el('b', 'rk-friend-name', 'ساختن کلاب'));

    const input = el('input', 'rk-friend-input rk-club-name-input');
    input.type = 'text';
    input.maxLength = 16;
    input.placeholder = 'نام کلاب';
    input.value = draft.name;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'نام کلاب');
    input.addEventListener('input', () => { draft.name = input.value; });

    const preview = el('div', 'rk-club-preview');
    const paintPreview = () => {
      preview.replaceChildren(
        badgeDisc({ badge: draft.badge, color: draft.color }, 56),
        el('b', 'rk-friend-name', draft.name.trim() || 'کلاب من')
      );
    };
    paintPreview();
    input.addEventListener('input', paintPreview);

    const badgeRow = el('div', 'rk-club-choices');
    const colorRow = el('div', 'rk-club-choices');
    const paintChoices = () => {
      badgeRow.replaceChildren(...BADGES.map((name) => {
        const button = el('button', 'rk-club-choice');
        button.type = 'button';
        button.setAttribute('aria-label', `نشان ${name}`);
        button.classList.toggle('on', draft.badge === name);
        button.appendChild(icon(name, PALETTE.ink, 24));
        button.addEventListener('click', () => {
          draft.badge = name;
          paintChoices();
          paintPreview();
        });
        return button;
      }));
      colorRow.replaceChildren(...COLORS.map((color) => {
        const button = el('button', 'rk-club-choice rk-club-color');
        button.type = 'button';
        button.setAttribute('aria-label', 'رنگ کلاب');
        button.style.background = colorCss(color);
        button.classList.toggle('on', draft.color === color);
        button.addEventListener('click', () => {
          draft.color = color;
          paintChoices();
          paintPreview();
        });
        return button;
      }));
    };
    paintChoices();

    const make = el('button', 'rk-primary', 'بساز');
    make.type = 'button';
    make.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      const status = await createClub(draft);
      busy = false;
      if (!tray.root.isConnected) return;
      if (status === 'ok') {
        sfx('win');
        toast('کلاب ساخته شد!');
        render();
      } else {
        toast(CREATE_MESSAGE[status]);
      }
    });
    card.append(input, preview, badgeRow, colorRow, make);
    return card;
  };

  const joinCard = () => {
    const card = el('div', 'rk-friend-card column');
    card.appendChild(el('b', 'rk-friend-name', 'پیوستن با کد'));
    const row = el('div', 'rk-friend-add');
    const input = el('input', 'rk-friend-input');
    input.type = 'text';
    input.maxLength = 6;
    input.placeholder = 'کد کلاب';
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'کد کلاب');
    input.addEventListener('input', () => { input.value = input.value.toUpperCase(); });
    const submit = async () => {
      if (busy) return;
      busy = true;
      const status = await joinClub(input.value);
      busy = false;
      if (!tray.root.isConnected) return;
      if (status === 'ok') {
        sfx('select');
        toast('به کلاب پیوستی!');
        render();
      } else {
        toast(JOIN_MESSAGE[status]);
      }
    };
    input.addEventListener('keydown', (event) => {
      if (event.code === 'Enter') submit();
    });
    const button = el('button', 'rk-primary rk-friend-add-button', 'بپیوند');
    button.type = 'button';
    button.addEventListener('click', submit);
    row.append(input, button);
    card.append(row, el('span', 'rk-friend-hint', isOnline()
      ? 'کد کلاب را از دوستت بگیر و اینجا بنویس.'
      : `کد کلاب نمونه: ${SAMPLE_CLUB_CODE}`));
    return card;
  };

  // ------------------------------------------------------------ in a club
  const clubView = () => {
    syncSelf();
    return [headerCard(), membersCard(), chatCard()];
  };

  const headerCard = () => {
    const club = state.club;
    const standing = clubStanding();
    const card = el('div', 'rk-friend-card column');

    const top = el('div', 'rk-club-top');
    const title = el('div', 'rk-friend-info');
    title.append(
      el('b', 'rk-friend-name', club.name),
      el('span', 'rk-friend-hint', `کد دعوت: ${club.code}`)
    );
    const copy = el('button', 'rk-round rk-friend-copy');
    copy.type = 'button';
    copy.setAttribute('aria-label', 'کپی کد کلاب');
    copy.appendChild(icon('copy', PALETTE.ink, 20));
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(club.code);
        toast('کد کپی شد');
      } catch (error) {
        toast(`کد کلاب: ${club.code}`);
      }
    });
    top.append(badgeDisc(club, 52), title, copy);

    const stats = el('div', 'rk-club-stats');
    const stat = (label, value) => {
      const box = el('div', 'rk-club-stat');
      box.append(el('b', '', value), el('span', 'rk-friend-hint', label));
      return box;
    };
    stats.append(
      stat('جمع امتیاز', fa(clubPoints())),
      stat('جایگاه کلاب', `${fa(standing.rank)} از ${fa(standing.total)}`),
      stat('اعضا', fa(club.members.length))
    );
    const gap = el('p', 'rk-team-tally',
      standing.gap > 0
        ? `${fa(standing.gap)} امتیاز تا جایگاه بالاتر`
        : 'کلاب شما اول است!');

    const league = el('button', 'rk-primary', 'لیگ هفتگی و ماهانه');
    league.type = 'button';
    league.addEventListener('click', () => {
      tray.close();
      openLeague();
    });

    const leave = el('button', 'rk-secondary', 'ترک کلاب');
    leave.type = 'button';
    leave.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      await leaveClub();
      busy = false;
      if (!tray.root.isConnected) return;
      render();
    });
    card.append(top, stats, gap, league, leave);
    return card;
  };

  const membersCard = () => {
    const club = state.club;
    const card = el('div', 'rk-friend-list');
    card.appendChild(el('b', 'rk-friend-name', 'اعضا'));
    const sorted = [...club.members].sort((a, b) => pointsOf(b) - pointsOf(a));
    sorted.forEach((member, index) => {
      const row = el('div', 'rk-friend-row');
      const info = el('div', 'rk-friend-info');
      const mine = member.code === ensureMyCode();
      const name = el('b', 'rk-friend-name', `${fa(index + 1)}. ${mine ? `${member.name} (تو)` : member.name}`);
      if (mine ? state.pro : member.pro) name.appendChild(proCrown());
      info.append(
        name,
        el('span', 'rk-friend-hint', `${CHARACTERS[member.char].short} · سطح ${fa(member.level)}`)
      );
      row.appendChild(info);
      const tail = el('div', 'rk-club-tail');
      if (member.code === club.owner) tail.appendChild(el('span', 'rk-friend-badge', 'سازنده'));
      tail.appendChild(el('b', 'rk-club-points', `${fa(pointsOf(member))} امتیاز`));
      row.appendChild(tail);
      card.appendChild(row);
    });
    return card;
  };

  const chatCard = () => {
    const club = state.club;
    const owner = isOwner();
    const card = el('div', 'rk-friend-card column rk-chat');
    card.appendChild(el('b', 'rk-friend-name', 'چت کلاب'));

    const bubble = (message, { pinnedView = false } = {}) => {
      const content = CATALOG[message.key];
      const mine = message.from === ensureMyCode();
      const row = el('div', 'rk-chat-msg');
      row.classList.toggle('mine', mine);
      row.classList.toggle('pinned', pinnedView);
      row.appendChild(el('span', 'rk-chat-from', senderName(message.from)));
      const body = el('div', `rk-chat-bubble ${content.kind}`);
      if (content.kind === 'sticker') {
        body.append(el('span', 'rk-chat-emoji', content.emoji), el('span', 'rk-chat-text', content.text));
      } else if (content.kind === 'emoji') {
        body.appendChild(el('span', 'rk-chat-emoji', content.emoji));
      } else {
        body.appendChild(el('span', 'rk-chat-text', content.text));
      }
      row.appendChild(body);
      if (owner && !pinnedView) {
        const pin = el('button', 'rk-chat-pin');
        pin.type = 'button';
        pin.setAttribute('aria-label', 'سنجاق کردن پیام');
        pin.classList.toggle('on', club.pinned === message.id);
        pin.appendChild(icon('pin', PALETTE.muted, 16));
        pin.addEventListener('click', async () => {
          await pinMessage(club.pinned === message.id ? null : message.id);
          render();
        });
        row.appendChild(pin);
      }
      return row;
    };

    const pinned = club.messages.find((message) => message.id === club.pinned);
    if (pinned) {
      const box = el('div', 'rk-chat-pinned');
      const label = el('span', 'rk-friend-hint');
      label.append(icon('pin', PALETTE.teal, 14), document.createTextNode(' پیام سنجاق‌شده'));
      box.append(label, bubble(pinned, { pinnedView: true }));
      if (owner) {
        const unpin = el('button', 'rk-chat-unpin', 'برداشتن');
        unpin.type = 'button';
        unpin.addEventListener('click', async () => {
          await pinMessage(null);
          render();
        });
        box.appendChild(unpin);
      }
      card.appendChild(box);
    }

    const list = el('div', 'rk-chat-list');
    if (!club.messages.length) {
      list.appendChild(el('p', 'rk-sheet-text', 'هنوز پیامی نیست. یک استیکر بفرست!'));
    }
    for (const message of club.messages) list.appendChild(bubble(message));
    card.appendChild(list);

    const tabs = el('div', 'rk-chat-tabs');
    for (const tab of CHAT_TABS) {
      const button = el('button', 'rk-chat-tab', tab.label);
      button.type = 'button';
      button.classList.toggle('on', chatTab === tab.id);
      button.addEventListener('click', () => {
        chatTab = tab.id;
        render();
      });
      tabs.appendChild(button);
    }
    const picker = el('div', `rk-chat-picker ${chatTab}`);
    const current = CHAT_TABS.find((tab) => tab.id === chatTab);
    for (const item of current.items) {
      const button = el('button', 'rk-chat-pick');
      button.type = 'button';
      if (item.emoji) button.appendChild(el('span', 'rk-chat-emoji', item.emoji));
      if (item.text) button.appendChild(el('span', 'rk-chat-text', item.text));
      button.setAttribute('aria-label', item.text || item.emoji);
      button.addEventListener('click', async () => {
        if (!(await sendMessage(item.id))) return;
        sfx('select');
        render();
        const messages = tray.body.querySelector('.rk-chat-list');
        if (messages) messages.scrollTop = messages.scrollHeight;
      });
      picker.appendChild(button);
    }
    card.append(tabs, picker);
    return card;
  };

  render();

  // A shared club changes while its screen is open: read it again now and then
  // so new members and new chat messages appear without a reload. The timer
  // stops itself the moment the sheet is gone, so nothing is left running.
  let poll = null;
  if (isOnline() && state.club) {
    poll = window.setInterval(async () => {
      if (!tray.root.isConnected) {
        window.clearInterval(poll);
        return;
      }
      const changed = await refreshClub();
      if (changed && tray.root.isConnected) render();
    }, 12_000);
  }

  const messages = tray.body.querySelector('.rk-chat-list');
  if (messages) messages.scrollTop = messages.scrollHeight;
}
