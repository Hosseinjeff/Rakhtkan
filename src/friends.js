// Friends and the two-player team.
//
// With a backend configured (src/backendConfig.js) and a player signed in, the
// invite code is looked up in the real players table and a team is stored in
// the shared teams table, so two children on two devices can play together.
// With no backend, or while signed out, everything works on this device with
// one sample friend, so the game is never unusable offline.

import { state, save, CHARACTERS, levelInfo } from './state.js';
import { checkMedals } from './achievements.js';
import {
  onlineReady, signedIn, findPlayer, saveTeam, recordTeamResult,
  syncProfile, publishLastGame
} from './online.js';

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

export function isOnline() {
  return onlineReady() && signedIn();
}

/// The sample the game falls back on when there is no online account.
function lookupSample(code) {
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

/// Returns 'ok', 'invalid', 'self', 'dup', 'unknown' or 'net'; nothing changes
/// unless it is 'ok'.
export async function addFriend(text) {
  const code = normalizeCode(text);
  if (code.length !== CODE_LENGTH || /[^A-Z0-9]/.test(code)) return 'invalid';
  if (code === ensureMyCode()) return 'self';
  if (state.friends.some((friend) => friend.code === code)) return 'dup';

  let friend = null;
  if (isOnline()) {
    try {
      friend = await findPlayer(code);
    } catch (error) {
      return 'net';
    }
    if (!friend) return 'unknown';
  } else {
    friend = lookupSample(code);
    if (!friend) return 'unknown';
  }

  state.friends.push({
    code: friend.code,
    name: friend.name,
    char: CHARACTERS[friend.char] ? friend.char : 'ronaldo',
    level: friend.level,
    pro: friend.pro,
    lastGame: friend.lastGame
  });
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

/// A team is two players: the player and one friend. Online, the pair is also
/// written to the shared teams table so both devices see the same tally.
export async function createTeam(code) {
  if (state.team || !friendByCode(code)) return false;
  if (isOnline()) {
    try {
      await saveTeam(ensureMyCode(), code);
    } catch (error) {
      // The local team still stands; the shared row is made on the next match.
    }
  }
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

  if (isOnline()) {
    const myCode = ensureMyCode();
    recordTeamResult(myCode, friend.code, result).catch(() => {});
    publishLastGame(myCode, 'headball', result).catch(() => {});
  }
}

export function playerName() {
  return state.name || CHARACTERS[state.char].short;
}

/// Publishes this player's public card, so a friend's lookup by code finds it.
export async function publishProfile() {
  if (!isOnline()) return false;
  try {
    await syncProfile({
      code: ensureMyCode(),
      name: playerName(),
      char: state.char,
      level: levelInfo().level,
      pro: state.pro,
      xp: state.xp
    });
    return true;
  } catch (error) {
    return false;
  }
}

/// "امروز", "دیروز" or "۳ روز پیش" for a timestamp.
export function whenText(at, now = Date.now()) {
  const days = Math.floor((now - at) / (24 * HOUR));
  if (days <= 0) return 'امروز';
  if (days === 1) return 'دیروز';
  return `${days.toLocaleString('fa-IR')} روز پیش`;
}
