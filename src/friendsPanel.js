// The friends and team sheet, opened from the locker room.

import { state, fa, CHARACTERS } from './state.js';
import { sheet, el, icon, PALETTE, toast, proCrown } from './ui.js';
import {
  SAMPLE_CODE, GAME_LABEL, RESULT_LABEL, ensureMyCode, addFriend, createTeam,
  leaveTeam, teamFriend, playerName, whenText, isOnline
} from './friends.js';
import { sfx } from './audio.js';

const ADD_MESSAGE = {
  invalid: 'کد دعوت شش حرف یا عدد است',
  self: 'این کد خودته! کد دوستت را بنویس',
  dup: 'این دوست قبلاً اضافه شده',
  unknown: 'این کد پیدا نشد؛ کد را دوباره بررسی کن',
  net: 'ارتباط برقرار نشد؛ اینترنت را بررسی کن و دوباره بزن'
};

function lastGameText(friend) {
  const last = friend.lastGame;
  if (!last) return 'هنوز بازی نکرده';
  const game = GAME_LABEL[last.game] || 'بازی';
  const result = last.result ? ` · ${RESULT_LABEL[last.result]}` : '';
  return `آخرین بازی: ${game}${result} · ${whenText(last.at)}`;
}

/// `onPlayTeam` starts a match between the two members of the team.
export function openFriends({ onPlayTeam }) {
  const tray = sheet({ title: 'دوستان و تیم' });
  tray.body.classList.add('rk-friends-body');
  let busy = false;

  const render = () => {
    tray.body.replaceChildren(
      codeCard(),
      addCard(),
      teamCard(),
      friendList()
    );
  };

  const codeCard = () => {
    const card = el('div', 'rk-friend-card');
    const code = ensureMyCode();
    const copy = el('button', 'rk-round rk-friend-copy');
    copy.type = 'button';
    copy.setAttribute('aria-label', 'کپی کد');
    copy.appendChild(icon('copy', PALETTE.ink, 20));
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code);
        toast('کد کپی شد');
      } catch (error) {
        toast('کد تو: ' + code);
      }
    });
    const text = el('div', 'rk-friend-mycode');
    text.append(el('span', 'rk-friend-hint', 'کد دعوت تو'), el('b', 'rk-friend-code', code));
    card.append(text, copy);
    return card;
  };

  const addCard = () => {
    const card = el('div', 'rk-friend-card column');
    const row = el('div', 'rk-friend-add');
    const input = el('input', 'rk-friend-input');
    input.type = 'text';
    input.maxLength = 6;
    input.placeholder = 'کد دوستت';
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'کد دعوت دوست');
    input.addEventListener('input', () => { input.value = input.value.toUpperCase(); });

    const submit = async () => {
      if (busy) return;
      busy = true;
      const status = await addFriend(input.value);
      busy = false;
      if (!tray.root.isConnected) return;
      if (status === 'ok') {
        sfx('select');
        toast('دوست تازه اضافه شد!');
        render();
      } else {
        toast(ADD_MESSAGE[status]);
      }
    };
    input.addEventListener('keydown', (event) => {
      if (event.code === 'Enter') submit();
    });
    const button = el('button', 'rk-primary rk-friend-add-button', 'افزودن');
    button.type = 'button';
    button.addEventListener('click', submit);
    row.append(input, button);
    card.append(row, el('span', 'rk-friend-hint', isOnline()
      ? 'کد دعوت را از دوستت بگیر و اینجا بنویس.'
      : `کد دوست نمونه: ${SAMPLE_CODE}`));
    return card;
  };

  const teamCard = () => {
    const friend = teamFriend();
    const card = el('div', 'rk-friend-card column rk-team-card');
    if (!friend) {
      card.append(
        el('b', 'rk-friend-name', 'تیم دو نفره'),
        el('span', 'rk-friend-hint', 'از فهرست دوستان، یکی را برای تیم انتخاب کن')
      );
      return card;
    }

    const names = el('div', 'rk-team-names');
    const mine = el('b', '', playerName());
    if (state.pro) mine.appendChild(proCrown());
    const theirs = el('b', '', friend.name);
    if (friend.pro) theirs.appendChild(proCrown());
    names.append(mine, icon('handshake', PALETTE.teal, 22), theirs);
    const tally = el('p', 'rk-team-tally',
      `برد ${playerName()}: ${fa(state.team.mine)} · برد ${friend.name}: ${fa(state.team.theirs)} · مساوی: ${fa(state.team.draws)}`);
    const actions = el('div', 'rk-team-actions');
    const play = el('button', 'rk-primary', 'مسابقه تیمی');
    play.type = 'button';
    play.addEventListener('click', () => {
      tray.close();
      onPlayTeam();
    });
    const leave = el('button', 'rk-secondary', 'ترک تیم');
    leave.type = 'button';
    leave.addEventListener('click', () => {
      leaveTeam();
      render();
    });
    actions.append(play, leave);
    card.append(names, tally, actions);
    return card;
  };

  const friendList = () => {
    const list = el('div', 'rk-friend-list');
    if (!state.friends.length) {
      list.appendChild(el('p', 'rk-sheet-text', 'هنوز دوستی اضافه نکرده‌ای. کد دوستت را بنویس!'));
      return list;
    }
    for (const friend of state.friends) {
      const row = el('div', 'rk-friend-row');
      const info = el('div', 'rk-friend-info');
      const title = el('b', 'rk-friend-name', `${friend.name} · سطح ${fa(friend.level)}`);
      if (friend.pro) title.appendChild(proCrown());
      info.append(
        title,
        el('span', 'rk-friend-hint', `${CHARACTERS[friend.char].short} · ${lastGameText(friend)}`)
      );
      row.appendChild(info);
      if (!state.team) {
        const pick = el('button', 'rk-secondary rk-friend-team', 'تیم شویم');
        pick.type = 'button';
        pick.addEventListener('click', async () => {
          if (busy) return;
          busy = true;
          const made = await createTeam(friend.code);
          busy = false;
          if (!tray.root.isConnected) return;
          if (made) {
            sfx('win');
            toast(`تو و ${friend.name} یک تیم شدید!`);
            render();
          }
        });
        row.appendChild(pick);
      } else if (state.team.code === friend.code) {
        row.appendChild(el('span', 'rk-friend-badge', 'هم‌تیمی'));
      }
      list.appendChild(row);
    }
    return list;
  };

  render();
}
