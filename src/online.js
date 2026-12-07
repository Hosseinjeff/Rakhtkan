// Real accounts and the online half of friends, teams, clubs and chat.
//
// Everything here talks to the project configured in backendConfig.js through
// plain HTTPS: Supabase's GoTrue auth endpoints and its PostgREST tables. Every
// function fails soft — a network error or an unconfigured project returns a
// status the screens already know how to show, never an exception that would
// take the game down mid-frame.

import { backendUrl, backendReady, backendHeaders } from './backendConfig.js';

const SESSION_KEY = 'rakhtkan-session-v1';
const REQUEST_TIMEOUT = 12000;

let session = null;
const clubIdCache = new Map();

/// True when the game has a backend to talk to at all.
export function onlineReady() {
  return backendReady();
}

export function signedIn() {
  return !!session?.access_token;
}

export function accountEmail() {
  return session?.user?.email || '';
}

export function accountId() {
  return session?.user?.id || '';
}

function loadStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw);
    if (!stored || typeof stored.access_token !== 'string') return null;
    return stored;
  } catch (error) {
    return null;
  }
}

function storeSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch (error) {
    // A blocked store only costs the player a sign-in next time.
  }
}

function applyAuth(payload) {
  const expiresIn = Number(payload.expires_in) > 0 ? Number(payload.expires_in) : 3600;
  return storeSession({
    access_token: payload.access_token,
    refresh_token: payload.refresh_token || session?.refresh_token || '',
    expires_at: Date.now() + expiresIn * 1000,
    user: {
      id: payload.user?.id || session?.user?.id || '',
      email: payload.user?.email || session?.user?.email || ''
    }
  });
}

async function request(path, { method = 'GET', body, auth = false, prefer } = {}) {
  const root = backendUrl();
  if (!root) throw new Error('backend-offline');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const headers = backendHeaders();
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    if (auth) headers.Authorization = `Bearer ${await accessToken()}`;

    const response = await fetch(`${root}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });

    if (!response.ok) {
      let message = `HTTP ${response.status}`;
      try {
        const payload = await response.json();
        message = payload.msg || payload.message || payload.error_description
          || payload.error || payload.hint || message;
      } catch (error) {
        // A body that is not JSON still carries the status.
      }
      const failure = new Error(message);
      failure.status = response.status;
      throw failure;
    }
    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function accessToken() {
  if (!session) throw new Error('not-signed-in');
  if (session.expires_at && Date.now() > session.expires_at - 60000) await refresh();
  return session.access_token;
}

async function refresh() {
  if (!session?.refresh_token) throw new Error('not-signed-in');
  const payload = await request('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: { refresh_token: session.refresh_token }
  });
  applyAuth(payload);
  return session;
}

/// Reads the saved sign-in, refreshing it when it has run out.
export async function restoreSession() {
  if (session) return session;
  session = loadStoredSession();
  if (!session) return null;
  if (!session.expires_at || Date.now() < session.expires_at - 60000) return session;
  try {
    await refresh();
  } catch (error) {
    storeSession(null);
  }
  return session;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/// 'ok', 'confirm' (the service mailed a confirmation link), 'invalid',
/// 'taken', 'weak' (password under six characters), 'offline' or 'error'.
export async function signUp(email, password) {
  if (!onlineReady()) return 'offline';
  const address = String(email || '').trim();
  const secret = String(password || '');
  if (!emailPattern.test(address)) return 'invalid';
  if (secret.length < 6) return 'weak';
  try {
    const payload = await request('/auth/v1/signup', {
      method: 'POST',
      body: { email: address, password: secret }
    });
    if (payload?.access_token) {
      applyAuth(payload);
      return 'ok';
    }
    return 'confirm';
  } catch (error) {
    const text = String(error.message || '');
    if (/registered|already|exists/i.test(text)) return 'taken';
    return 'error';
  }
}

/// 'ok', 'invalid', 'denied' or 'offline'.
export async function signIn(email, password) {
  if (!onlineReady()) return 'offline';
  const address = String(email || '').trim();
  const secret = String(password || '');
  if (!emailPattern.test(address) || !secret) return 'invalid';
  try {
    const payload = await request('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: address, password: secret }
    });
    if (!payload?.access_token) return 'denied';
    applyAuth(payload);
    return 'ok';
  } catch (error) {
    if (error.status === 400 || error.status === 401) return 'denied';
    return 'error';
  }
}

export async function signOut() {
  const token = session?.access_token || '';
  const root = backendUrl();
  storeSession(null);
  clubIdCache.clear();
  if (!token || !root) return true;
  try {
    // The sign-in is already gone on this device; telling the service is only
    // a courtesy, so its reply never decides the outcome.
    await fetch(`${root}/auth/v1/logout`, {
      method: 'POST',
      headers: backendHeaders({ Authorization: `Bearer ${token}` })
    });
  } catch (error) {
    // The token expires on its own.
  }
  return true;
}

// ------------------------------------------------------------------ profile

const CHAR_KEYS = ['ronaldo', 'dinho', 'messi'];

/// A player's public card, as every other player is allowed to see it.
function mapPlayer(row) {
  if (!row || typeof row.code !== 'string') return null;
  return {
    code: row.code,
    name: typeof row.name === 'string' && row.name ? row.name.slice(0, 16) : 'بازیکن',
    char: CHAR_KEYS.includes(row.char_key) ? row.char_key : 'ronaldo',
    level: Math.max(1, Math.round(Number(row.level) || 1)),
    pro: row.pro === true,
    xp: Math.max(0, Math.round(Number(row.xp) || 0)),
    lastGame: row.last_game && typeof row.last_game === 'object'
      ? {
          game: typeof row.last_game.game === 'string' ? row.last_game.game : null,
          result: typeof row.last_game.result === 'string' ? row.last_game.result : null,
          at: Number(row.last_game.at) || Date.now()
        }
      : null
  };
}

/// Writes this player's card. Returns the stored row, or null when offline.
export async function syncProfile({ code, name, char, level, pro, xp }) {
  if (!onlineReady() || !signedIn()) return null;
  const row = (await request('/rest/v1/players?on_conflict=id', {
    method: 'POST',
    auth: true,
    prefer: 'resolution=merge-duplicates,return=representation',
    body: {
      id: accountId(),
      code,
      name,
      char_key: char,
      level,
      pro: pro === true,
      xp,
      updated_at: new Date().toISOString()
    }
  }))?.[0];
  return row ? mapPlayer(row) : null;
}

/// The card already saved for this account, if any.
export async function loadProfile() {
  if (!onlineReady() || !signedIn()) return null;
  const rows = await request(`/rest/v1/players?id=eq.${encodeURIComponent(accountId())}&select=code,name,char_key,level,pro,xp,last_game`, { auth: true });
  return mapPlayer(Array.isArray(rows) ? rows[0] : null);
}

/// Looks a player up by their six-character invite code. Null when there is no
/// such code; throws only on a real network or service failure.
export async function findPlayer(code) {
  if (!onlineReady() || !signedIn()) return null;
  const rows = await request(
    `/rest/v1/players?code=eq.${encodeURIComponent(code)}&select=code,name,char_key,level,pro,xp,last_game&limit=1`,
    { auth: true }
  );
  return mapPlayer(Array.isArray(rows) ? rows[0] : null);
}

/// Publishes the last game this player finished, for their friends to see.
export async function publishLastGame(myCode, game, result) {
  if (!onlineReady() || !signedIn()) return false;
  try {
    await request(`/rest/v1/players?code=eq.${encodeURIComponent(myCode)}`, {
      method: 'PATCH',
      auth: true,
      prefer: 'return=minimal',
      body: {
        last_game: { game, result, at: Date.now() },
        updated_at: new Date().toISOString()
      }
    });
    return true;
  } catch (error) {
    return false;
  }
}

// --------------------------------------------------------------------- team

/// Makes or finds the team of two players. The pair is stored in a fixed order
/// so the same two players always meet the same row.
export async function saveTeam(codeA, codeB) {
  if (!onlineReady() || !signedIn()) return null;
  const [a, b] = [codeA, codeB].sort();
  const rows = await request('/rest/v1/teams?on_conflict=a_code,b_code', {
    method: 'POST',
    auth: true,
    prefer: 'resolution=merge-duplicates,return=representation',
    body: { a_code: a, b_code: b, owner_id: accountId() }
  });
  return Array.isArray(rows) ? rows[0] : null;
}

/// Records one finished team match for the pair. `result` is this player's own;
/// the database adds one to the right column, so two devices never overwrite
/// each other's tally.
export async function recordTeamResult(codeA, codeB, result) {
  if (!onlineReady() || !signedIn()) return false;
  const [a, b] = [codeA, codeB].sort();
  try {
    await request('/rest/v1/rpc/record_team_result', {
      method: 'POST',
      auth: true,
      body: { p_a: a, p_b: b, p_side: a === codeA ? 'a' : 'b', p_result: result }
    });
    return true;
  } catch (error) {
    return false;
  }
}

// --------------------------------------------------------------------- club

function mapMessage(row) {
  if (!row || typeof row.id !== 'string' || typeof row.key !== 'string') return null;
  return {
    id: row.id,
    from: typeof row.from_code === 'string' ? row.from_code : '',
    key: row.key,
    at: Number(new Date(row.created_at)) || Date.now()
  };
}

function mapMember(player, joinedAt) {
  if (!player) return null;
  return {
    code: player.code,
    name: player.name,
    char: player.char,
    level: player.level,
    pro: player.pro,
    points: player.xp,
    lastGame: player.lastGame,
    at: joinedAt
  };
}

/// The club with a given code, complete with members and the last messages, in
/// the shape clubs.js already works with. Null when the code is unknown.
export async function fetchClub(clubCode) {
  if (!onlineReady() || !signedIn()) return null;
  const code = encodeURIComponent(String(clubCode || '').toUpperCase());
  const rows = await request(`/rest/v1/clubs?code=eq.${code}&select=id,code,owner_code,name,badge,color,pinned&limit=1`, { auth: true });
  const club = Array.isArray(rows) ? rows[0] : null;
  if (!club) return null;
  clubIdCache.set(club.code, club.id);

  const [members, messages] = await Promise.all([
    request(`/rest/v1/club_members?club_id=eq.${club.id}&select=player_code,joined_at&limit=200`, { auth: true }),
    request(`/rest/v1/club_messages?club_id=eq.${club.id}&select=id,from_code,key,created_at&order=created_at.desc&limit=40`, { auth: true })
  ]);

  const codes = [...new Set((members || []).map((member) => member.player_code).filter(Boolean))];
  const players = codes.length
    ? await request(`/rest/v1/players?code=in.(${codes.map(encodeURIComponent).join(',')})&select=code,name,char_key,level,pro,xp`, { auth: true })
    : [];
  const byCode = new Map((players || []).map((row) => [row.code, mapPlayer(row)]));

  return {
    id: club.id,
    code: club.code,
    owner: club.owner_code,
    name: club.name,
    badge: club.badge,
    color: Number(club.color) || 0x2f8fe8,
    members: (members || [])
      .map((member) => mapMember(byCode.get(member.player_code), member.joined_at))
      .filter(Boolean),
    messages: (Array.isArray(messages) ? messages : [])
      .map(mapMessage)
      .filter(Boolean)
      .reverse(),
    pinned: club.pinned || null
  };
}

export async function createClub({ code, name, badge, color, ownerCode }) {
  if (!onlineReady() || !signedIn()) return null;
  const rows = await request('/rest/v1/clubs', {
    method: 'POST',
    auth: true,
    prefer: 'return=representation',
    body: {
      code,
      owner_code: ownerCode,
      name,
      badge,
      color,
      owner_id: accountId()
    }
  });
  const club = Array.isArray(rows) ? rows[0] : null;
  if (club) {
    clubIdCache.set(club.code, club.id);
    await joinClubRow(club.id, ownerCode);
  }
  return club;
}

async function joinClubRow(clubId, myCode) {
  await request('/rest/v1/club_members?on_conflict=club_id,player_code', {
    method: 'POST',
    auth: true,
    prefer: 'resolution=ignore-duplicates,return=minimal',
    body: { club_id: clubId, player_code: myCode }
  });
}

/// Joins a club by its code. Null when there is no such club.
export async function joinClub(clubCode, myCode) {
  if (!onlineReady() || !signedIn()) return null;
  const club = await fetchClub(clubCode);
  if (!club) return null;
  await joinClubRow(club.id, myCode);
  return fetchClub(clubCode);
}

export async function leaveClub(clubCode, myCode) {
  if (!onlineReady() || !signedIn()) return false;
  const id = await clubIdFor(clubCode);
  if (!id) return false;
  try {
    await request(`/rest/v1/club_members?club_id=eq.${id}&player_code=eq.${encodeURIComponent(myCode)}`, {
      method: 'DELETE',
      auth: true,
      prefer: 'return=minimal'
    });
    return true;
  } catch (error) {
    return false;
  }
}

async function clubIdFor(clubCode) {
  const code = String(clubCode || '').toUpperCase();
  if (clubIdCache.has(code)) return clubIdCache.get(code);
  const rows = await request(`/rest/v1/clubs?code=eq.${encodeURIComponent(code)}&select=id&limit=1`, { auth: true });
  const id = Array.isArray(rows) && rows[0] ? rows[0].id : null;
  if (id) clubIdCache.set(code, id);
  return id;
}

/// Posts a sticker, a ready phrase or an emoji. Only catalogue keys are ever
/// sent, and the database rejects anything shaped like free text.
export async function sendClubMessage(clubCode, myCode, key) {
  if (!onlineReady() || !signedIn()) return null;
  const id = await clubIdFor(clubCode);
  if (!id) return null;
  const rows = await request('/rest/v1/club_messages', {
    method: 'POST',
    auth: true,
    prefer: 'return=representation',
    body: { club_id: id, from_code: myCode, key }
  });
  return Array.isArray(rows) ? mapMessage(rows[0]) : null;
}

/// Messages added after the given ISO timestamp, oldest first.
export async function listClubMessages(clubCode, sinceIso) {
  if (!onlineReady() || !signedIn()) return [];
  const id = await clubIdFor(clubCode);
  if (!id) return [];
  const after = sinceIso ? `&created_at=gt.${encodeURIComponent(sinceIso)}` : '';
  const rows = await request(
    `/rest/v1/club_messages?club_id=eq.${id}&select=id,from_code,key,created_at&order=created_at.asc&limit=40${after}`,
    { auth: true }
  );
  return (Array.isArray(rows) ? rows : []).map(mapMessage).filter(Boolean);
}

export async function pinClubMessage(clubCode, messageId) {
  if (!onlineReady() || !signedIn()) return false;
  try {
    await request(`/rest/v1/clubs?code=eq.${encodeURIComponent(String(clubCode).toUpperCase())}`, {
      method: 'PATCH',
      auth: true,
      prefer: 'return=minimal',
      body: { pinned: messageId }
    });
    return true;
  } catch (error) {
    return false;
  }
}

/// Clubs ranked by their members' points, for the club's place on the table.
export async function rankClubs(limit = 20) {
  if (!onlineReady() || !signedIn()) return [];
  try {
    const rows = await request(
      `/rest/v1/club_totals?select=code,name,points&order=points.desc&limit=${Math.max(1, Math.min(50, limit))}`,
      { auth: true }
    );
    return Array.isArray(rows)
      ? rows.map((row) => ({ name: row.name, points: Number(row.points) || 0, code: row.code }))
      : [];
  } catch (error) {
    return [];
  }
}

/// Called once as the game opens: picks up a saved sign-in, if there is one,
/// and tells the caller whether an account is active.
export async function bootOnline() {
  if (!onlineReady()) return false;
  try {
    await restoreSession();
  } catch (error) {
    return false;
  }
  return signedIn();
}

