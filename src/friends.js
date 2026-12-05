// Friends and the two-player team.
//
// There is no online service yet, so everything here works on this device with
// one sample friend. `lookupFriend` is the single seam an online service will
// replace: it turns an invite code into a friend's name, kid, level and last
// game. The rest (the list, the team, the tally) is already the real thing.

import { state, save, CHARACTERS } from './state.js';
import { checkMedals } from './achievements.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const HOUR = 3600 * 1000;

export const SAMPLE_CODE = 'GOAL10';

export const GAME_LABEL = {
  headball: 'مسابقه هدبال',
  slide: 'جورچین ستاره',
  memory: 'حافظه فوتبالی'
};

export const RESULT_LABEL = { win: 'برد', loss: 'باخت', draw: 'مساوی' };

/// The stand-in for the online service: the codes it knows about.
function lookupFriend(code) {
  if (code !== SAMPLE_CODE) return null;
  return {
    code,
    name: 'سارا',
    char: 'messi',
    level: 7,
    pro: true,
    lastGame: { game: 'headball', result: 'win', at: Date.now() - 3 * HOUR }
  };
}

/// A random six-character invite code, for a player or a club.
export function randomCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
}

/// This player's own invite code, made once and kept in the save.
export function ensureMyCode() {
  if (state.myCode) return state.myCode;
  state.myCode = randomCode();
  save();
  return state.myCode;
}

export function normalizeCode(text) {
  return String(text || '').trim().toUpperCase();
}

/// Returns 'ok', 'invalid', 'self', 'dup' or 'unknown'; nothing changes unless 'ok'.
export function addFriend(text) {
  const code = normalizeCode(text);
  if (code.length !== CODE_LENGTH || /[^A-Z0-9]/.test(code)) return 'invalid';
  if (code === ensureMyCode()) return 'self';
  if (state.friends.some((friend) => friend.code === code)) return 'dup';
  const friend = lookupFriend(code);
  if (!friend) return 'unknown';
  state.friends.push(friend);
  save();
  checkMedals();
  return 'ok';
}

export function friendByCode(code) {
  return state.friends.find((friend) => friend.code === code) || null;
}

export function teamFriend() {
  return state.team ? friendByCode(state.team.code) : null;
}

/// A team is two players: the player and one friend.
export function createTeam(code) {
  if (state.team || !friendByCode(code)) return false;
  state.team = { code, mine: 0, theirs: 0, draws: 0 };
  save();
  return true;
}

export function leaveTeam() {
  state.team = null;
  save();
}

/// Called when a team match ends. `result` is the player's own: win, loss or
/// draw. The friend's last game shows it from their side.
export function recordTeamMatch(result) {
  const friend = teamFriend();
  if (!friend) return;
  if (result === 'win') state.team.mine += 1;
  else if (result === 'loss') state.team.theirs += 1;
  else state.team.draws += 1;
  friend.lastGame = {
    game: 'headball',
    result: result === 'win' ? 'loss' : result === 'loss' ? 'win' : 'draw',
    at: Date.now()
  };
  save();
}

export function playerName() {
  return state.name || CHARACTERS[state.char].short;
}

/// "امروز", "دیروز" or "۳ روز پیش" for a timestamp.
export function whenText(at, now = Date.now()) {
  const days = Math.floor((now - at) / (24 * HOUR));
  if (days <= 0) return 'امروز';
  if (days === 1) return 'دیروز';
  return `${days.toLocaleString('fa-IR')} روز پیش`;
}
