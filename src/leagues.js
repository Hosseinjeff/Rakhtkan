// The weekly and monthly league of clubs.
//
// A club's score in a period is made of its members' points: a Headball match
// and a day's care of the kid each give points. There is no online service
// yet, so the other members of the player's club and the other clubs are
// simulated — deterministically from the period, so the table is the same
// every time it is opened — while the player's own points are real.
// `tableFor` is the seam an online service will replace.

import { state, save, addCoins, ownsItem } from './state.js';
import { itemById } from './items.js';
import { BADGES, COLORS } from './clubData.js';
import { ensureMyCode } from './friends.js';
import { noteCareDay } from './achievements.js';
import { recordCareDay } from './parentReport.js';

export const KINDS = ['week', 'month'];
export const KIND_LABEL = { week: 'هفتگی', month: 'ماهانه' };
export const HEADBALL_POINTS = { win: 12, draw: 6, loss: 3 };
export const CARE_CAP_PER_DAY = 15;
export const LEAGUE_CLUBS = 6;

const DAY = 86400000;
const MONTH_SCALE = 4.3;

/// The other clubs in the table, with what each earns in a typical week.
const RIVALS = [
  { name: 'ستاره‌ها', base: 250 },
  { name: 'شاهین‌ها', base: 185 },
  { name: 'گل‌گل‌ها', base: 135 },
  { name: 'موشک‌ها', base: 95 },
  { name: 'پلنگ‌های کوچه', base: 60 }
];

/// What the top three clubs of a period win, by rank. The special item goes to
/// each of them; one already owned pays `dupe` coins instead.
export const PRIZES = {
  week: { coins: [100, 60, 40], items: ['lg-w-ball', 'lg-w-shoe', 'lg-w-glasses'], dupe: 40 },
  month: { coins: [300, 180, 120], items: ['lg-m-kit', 'lg-m-ball', 'lg-m-hair'], dupe: 120 }
};

const pad = (value) => String(value).padStart(2, '0');
const dayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const pointsField = (kind) => (kind === 'week' ? 'weekPoints' : 'monthPoints');

/// A stable pseudo-random number in [0, 1) for a piece of text.
function rand(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/// A week runs from Saturday to Friday, a month is a calendar month.
function periodStart(kind, date) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (kind === 'month') return new Date(day.getFullYear(), day.getMonth(), 1);
  day.setDate(day.getDate() - ((day.getDay() + 1) % 7));
  return day;
}

function periodEnd(kind, start) {
  return kind === 'month'
    ? new Date(start.getFullYear(), start.getMonth() + 1, 1)
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
}

export function periodKey(kind, date = new Date()) {
  const start = periodStart(kind, date);
  return kind === 'month' ? `m${start.getFullYear()}-${pad(start.getMonth() + 1)}` : `w${dayKey(start)}`;
}

function periodProgress(kind, date) {
  const start = periodStart(kind, date);
  const end = periodEnd(kind, start);
  return Math.min(1, Math.max(0, (date - start) / (end - start)));
}

/// The club table of one period, best first. `progress` is how much of the
/// period has passed (1 for a finished one) and `myPoints` the player's own.
function tableFor(kind, key, progress, myPoints) {
  const scale = kind === 'month' ? MONTH_SCALE : 1;
  const club = state.club;
  const me = ensureMyCode();

  const rows = RIVALS.map((rival, index) => ({
    name: rival.name,
    badge: BADGES[(index + 1) % BADGES.length],
    color: COLORS[(index + 2) % COLORS.length],
    points: Math.round(rival.base * scale * (0.75 + 0.5 * rand(key + rival.name)) * progress),
    mine: false
  }));

  const others = club.members
    .filter((member) => member.code !== me)
    .reduce((sum, member) => sum + Math.round(
      (40 + 60 * rand(member.code)) * scale * (0.75 + 0.5 * rand(key + member.code)) * progress
    ), 0);
  rows.push({
    name: club.name, badge: club.badge, color: club.color, points: myPoints + others, mine: true
  });

  rows.sort((a, b) => b.points - a.points || Number(a.mine) - Number(b.mine));
  rows.forEach((row, index) => { row.rank = index + 1; });
  return rows;
}

/// Closes any period that has ended since the last visit: the player's club
/// is ranked at the period's end, a top-three finish queues a prize, and the
/// table starts again from zero.
export function settleLeague(now = new Date()) {
  const league = state.league;
  let changed = false;
  for (const kind of KINDS) {
    const current = periodKey(kind, now);
    if (league[kind] === current) continue;
    changed = true;
    const field = pointsField(kind);
    if (league[kind] && state.club && league[field] > 0) {
      const mine = tableFor(kind, league[kind], 1, league[field]).find((row) => row.mine);
      if (mine.rank <= 3) {
        league.pending.push({
          kind,
          key: league[kind],
          rank: mine.rank,
          coins: PRIZES[kind].coins[mine.rank - 1],
          itemId: PRIZES[kind].items[mine.rank - 1],
          clubName: state.club.name
        });
      }
    }
    league[kind] = current;
    league[field] = 0;
  }
  if (changed) {
    league.pending = league.pending.slice(-6);
    save();
  }
}

/// The running table of one kind, or null while the player has no club:
/// { rows, mine, points, gap, timeLeft }. `gap` is the points the club needs
/// to pass the one above it (0 when first).
export function leagueTable(kind, now = new Date()) {
  if (!state.club) return null;
  const points = state.league[pointsField(kind)];
  const rows = tableFor(kind, periodKey(kind, now), periodProgress(kind, now), points);
  const mine = rows.find((row) => row.mine);
  const above = rows[mine.rank - 2];
  const end = periodEnd(kind, periodStart(kind, now));
  return {
    rows,
    mine,
    points,
    gap: above ? above.points - mine.points + 1 : 0,
    timeLeft: end - now
  };
}

function addPoints(amount) {
  settleLeague();
  if (!state.club || amount <= 0) return;
  state.league.weekPoints += amount;
  state.league.monthPoints += amount;
  save();
}

export function recordHeadball(result) {
  addPoints(HEADBALL_POINTS[result] || 0);
}

/// Penalty shootouts award the same club-league points as a Headball match.
export function recordPenalty(result) {
  addPoints(HEADBALL_POINTS[result] || 0);
}

/// A day of care: the XP a care action gave, a third of it as league points,
/// up to a daily cap so one long session cannot decide the week.
export function recordCare(xp) {
  noteCareDay();
  recordCareDay();
  const league = state.league;
  const today = dayKey(new Date());
  if (league.careDay !== today) {
    league.careDay = today;
    league.careToday = 0;
  }
  const points = Math.min(Math.ceil(xp / 3), CARE_CAP_PER_DAY - league.careToday);
  if (points <= 0) return;
  league.careToday += points;
  addPoints(points);
}

export function daysLeftText(ms) {
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / 3600000);
  const fa = (n) => n.toLocaleString('fa-IR');
  return days > 0 ? `${fa(days)} روز و ${fa(hours)} ساعت مانده` : `${fa(Math.max(1, hours))} ساعت مانده`;
}

/// Gives every queued prize to the player and returns what was given, for the
/// celebration: { kind, rank, coins, item, duplicate, extra, clubName }.
export function claimPrizes() {
  settleLeague();
  const league = state.league;
  const given = [];
  for (const prize of league.pending) {
    const item = prize.itemId ? itemById(prize.itemId) : null;
    const duplicate = !!item && ownsItem(item.id);
    const extra = duplicate ? PRIZES[prize.kind].dupe : 0;
    if (item && !duplicate) state.owned.push(item.id);
    addCoins(prize.coins + extra);
    given.push({ ...prize, item, duplicate, extra });
  }
  league.pending = [];
  save();
  return given;
}
