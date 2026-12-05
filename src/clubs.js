// The club: made or joined with a six-character code, its members and points,
// its place among other clubs, and its chat.
//
// As with friends, there is no online service yet. `lookupClub` and `RIVALS`
// are the stand-ins for it: one sample club to join, and a few other clubs to
// be ranked against. Everything else is the real thing.

import { state, save, levelInfo } from './state.js';
import { CATALOG, BADGES, COLORS, MAX_MESSAGES } from './clubData.js';
import { ensureMyCode, randomCode, normalizeCode, playerName } from './friends.js';
import { checkMedals } from './achievements.js';

const HOUR = 3600 * 1000;

export const SAMPLE_CLUB_CODE = 'CLUB10';

/// Other clubs on the table, for the club's place.
const RIVALS = [
  { name: 'ستاره‌ها', points: 6400 },
  { name: 'شاهین‌ها', points: 4300 },
  { name: 'گل‌گل‌ها', points: 2600 },
  { name: 'موشک‌ها', points: 1100 }
];

/// The stand-in for the online service: the clubs it knows about.
function lookupClub(code) {
  if (code !== SAMPLE_CLUB_CODE) return null;
  const member = (memberCode, name, char, level, points) => ({
    code: memberCode, name, char, level, points, lastGame: null, pro: memberCode === 'GOAL10'
  });
  return {
    code,
    owner: 'GOAL10',
    name: 'ستاره‌های کوچه',
    badge: 'star',
    color: 0xf0a81f,
    members: [
      member('GOAL10', 'سارا', 'messi', 7, 1850),
      member('KICK22', 'علی', 'ronaldo', 5, 1240),
      member('DINO33', 'نِدا', 'dinho', 4, 960)
    ],
    messages: [
      { id: 'welcome-1', from: 'GOAL10', key: 'p-welcome', at: Date.now() - 5 * HOUR },
      { id: 'welcome-2', from: 'KICK22', key: 's-party', at: Date.now() - 4 * HOUR }
    ],
    pinned: 'welcome-1'
  };
}

export function isOwner() {
  return !!state.club && state.club.owner === ensureMyCode();
}

/// A member's points. The player's own come straight from their experience,
/// so they are never out of date.
export function pointsOf(member) {
  return member.code === ensureMyCode() ? state.xp : member.points;
}

export function clubPoints(club = state.club) {
  return club ? club.members.reduce((sum, member) => sum + pointsOf(member), 0) : 0;
}

/// The club's place among the other clubs: { rank, total, gap } where gap is
/// the points missing to reach the club one place above (0 when first).
export function clubStanding() {
  const mine = clubPoints();
  const above = RIVALS.filter((rival) => rival.points > mine);
  const next = above.length ? Math.min(...above.map((rival) => rival.points)) : null;
  return {
    rank: above.length + 1,
    total: RIVALS.length + 1,
    gap: next === null ? 0 : next - mine
  };
}

function selfMember() {
  return {
    code: ensureMyCode(),
    name: playerName(),
    char: state.char,
    level: levelInfo().level,
    pro: state.pro,
    points: state.xp,
    lastGame: null
  };
}

/// Keeps the player's own entry in the member list current.
export function syncSelf() {
  const club = state.club;
  if (!club) return;
  const me = selfMember();
  const index = club.members.findIndex((member) => member.code === me.code);
  if (index >= 0) club.members[index] = { ...club.members[index], ...me };
  else club.members.push(me);
  save();
}

/// Returns 'ok', 'has' (already in a club) or 'invalid'.
export function createClub({ name, badge, color }) {
  if (state.club) return 'has';
  const clean = String(name || '').trim().slice(0, 16);
  if (!clean || !BADGES.includes(badge) || !COLORS.includes(color)) return 'invalid';
  state.club = {
    code: randomCode(),
    owner: ensureMyCode(),
    name: clean,
    badge,
    color,
    members: [selfMember()],
    messages: [],
    pinned: null
  };
  save();
  checkMedals();
  return 'ok';
}

/// Returns 'ok', 'has', 'invalid' or 'unknown'.
export function joinClub(text) {
  if (state.club) return 'has';
  const code = normalizeCode(text);
  if (code.length !== 6 || /[^A-Z0-9]/.test(code)) return 'invalid';
  const club = lookupClub(code);
  if (!club) return 'unknown';
  state.club = club;
  syncSelf();
  checkMedals();
  return 'ok';
}

export function leaveClub() {
  state.club = null;
  save();
}

/// Posts a sticker, ready phrase or emoji. Only keys of the catalogue go in;
/// there is no way to post anything else.
export function sendMessage(key) {
  const club = state.club;
  if (!club || !CATALOG[key]) return false;
  club.messages.push({
    id: `${Date.now().toString(36)}${randomCode()}`,
    from: ensureMyCode(),
    key,
    at: Date.now()
  });
  if (club.messages.length > MAX_MESSAGES) {
    club.messages.splice(0, club.messages.length - MAX_MESSAGES);
    if (!club.messages.some((message) => message.id === club.pinned)) club.pinned = null;
  }
  save();
  return true;
}

/// The club's creator pins one message, or unpins with null.
export function pinMessage(id) {
  const club = state.club;
  if (!club || !isOwner()) return false;
  if (id !== null && !club.messages.some((message) => message.id === id)) return false;
  club.pinned = id;
  save();
  return true;
}

export function senderName(code) {
  const member = state.club?.members.find((entry) => entry.code === code);
  if (!member) return 'عضو';
  return member.code === ensureMyCode() ? 'تو' : member.name;
}

export function colorCss(color) {
  return `#${color.toString(16).padStart(6, '0')}`;
}
