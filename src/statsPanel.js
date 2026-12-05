// The statistics sheet, opened from the games sheet: Headball totals, a tab per
// difficulty, the last ten matches and the jigsaw and memory records.

import { state, fa } from './state.js';
import { sheet, el, icon, PALETTE } from './ui.js';
import { MODE_LABEL, totalMatches } from './stats.js';
import { RESULT_LABEL } from './friends.js';

const LEVELS = ['easy', 'normal', 'hard'];
const MATCH_DATE = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' });

export function openStats() {
  const tray = sheet({ title: 'آمار و رکوردها' });
  tray.body.classList.add('rk-club-body');
  let level = 'normal';

  const render = () => {
    tray.body.replaceChildren(totalsCard(), penaltyCard(), levelSection(), recordsCard(), recentSection());
  };

  const stat = (label, value, tone) => {
    const box = el('div', 'rk-club-stat');
    if (tone) box.classList.add(tone);
    box.append(el('b', '', value), el('span', 'rk-friend-hint', label));
    return box;
  };

  const totalsCard = () => {
    const h = state.headball;
    const card = el('div', 'rk-friend-card column');
    card.appendChild(el('b', 'rk-friend-name', `مسابقه هدبال · ${fa(totalMatches())} بازی`));
    const grid = el('div', 'rk-stats-grid');
    grid.append(
      stat('برد', fa(h.win), 'good'),
      stat('باخت', fa(h.loss), 'bad'),
      stat('مساوی', fa(h.draw)),
      stat('گل زده', fa(h.goalsFor)),
      stat('گل خورده', fa(h.goalsAgainst)),
      stat('بهترین نتیجه', h.best ? `${fa(h.best.gf)} – ${fa(h.best.ga)}` : '—', 'rk-best-result')
    );
    card.appendChild(grid);
    return card;
  };

  const penaltyCard = () => {
    const p = state.penalties;
    const total = p.win + p.loss + p.draw;
    const card = el('div', 'rk-friend-card column');
    card.appendChild(el('b', 'rk-friend-name', `ضربه پنالتی · ${fa(total)} مسابقه`));
    const grid = el('div', 'rk-stats-grid');
    grid.append(
      stat('برد', fa(p.win), 'good'),
      stat('باخت', fa(p.loss), 'bad'),
      stat('مساوی', fa(p.draw)),
      stat('گل زده', fa(p.goalsFor)),
      stat('گل خورده', fa(p.goalsAgainst))
    );
    card.appendChild(grid);
    const levels = el('span', 'rk-friend-hint rk-store-mode',
      `آسان ${fa(p.levels.easy.win)} برد · معمولی ${fa(p.levels.normal.win)} برد · سخت ${fa(p.levels.hard.win)} برد`);
    card.appendChild(levels);
    return card;
  };

  const levelSection = () => {
    const box = el('div', 'rk-friend-list');
    const tabs = el('div', 'rk-chat-tabs');
    for (const id of LEVELS) {
      const button = el('button', 'rk-chat-tab', MODE_LABEL[id]);
      button.type = 'button';
      button.classList.toggle('on', level === id);
      button.setAttribute('aria-pressed', String(level === id));
      button.addEventListener('click', () => {
        level = id;
        render();
        tray.body.querySelector('.rk-chat-tab.on')?.focus({ preventScroll: true });
      });
      tabs.appendChild(button);
    }
    const t = state.headball.levels[level];
    const card = el('div', 'rk-friend-card column');
    const grid = el('div', 'rk-stats-grid two');
    grid.append(
      stat(`برد در سطح ${MODE_LABEL[level]}`, fa(t.win), 'good'),
      stat(`باخت در سطح ${MODE_LABEL[level]}`, fa(t.loss), 'bad')
    );
    card.appendChild(grid);
    if (t.draw) card.appendChild(el('span', 'rk-friend-hint rk-store-mode', `مساوی: ${fa(t.draw)}`));
    box.append(tabs, card);
    return box;
  };

  const recentSection = () => {
    const list = el('div', 'rk-friend-list');
    list.appendChild(el('b', 'rk-friend-name', 'ده مسابقهٔ آخر'));
    const recent = [...state.headball.recent].reverse();
    if (!recent.length) {
      list.appendChild(el('p', 'rk-sheet-text', 'هنوز مسابقه‌ای نداده‌ای. یک بازی هدبال شروع کن!'));
      return list;
    }
    for (const match of recent) {
      const row = el('div', 'rk-friend-row rk-match-row');
      row.classList.add(match.result);
      const badge = el('span', 'rk-match-badge', RESULT_LABEL[match.result]);
      const info = el('div', 'rk-friend-info');
      info.append(
        el('b', 'rk-friend-name', `${fa(match.gf)} – ${fa(match.ga)}`),
        el('span', 'rk-friend-hint', `${MODE_LABEL[match.mode]} · ${MATCH_DATE.format(match.at)}`)
      );
      row.append(badge, info);
      list.appendChild(row);
    }
    return list;
  };

  const recordsCard = () => {
    const card = el('div', 'rk-friend-card column');
    card.appendChild(el('b', 'rk-friend-name', 'رکوردهای کمترین حرکت'));
    const line = (iconName, label, record) => {
      const row = el('p', 'rk-season-detail');
      row.append(
        icon(iconName, PALETTE.teal, 18),
        el('span', '', `${label}: ${record === null ? 'هنوز رکوردی نیست' : `${fa(record)} حرکت`}`)
      );
      return row;
    };
    card.append(
      line('puzzle', 'جورچین ستاره', state.records.slide),
      line('layout-grid', 'حافظه فوتبالی', state.records.memory)
    );
    return card;
  };

  render();
}
