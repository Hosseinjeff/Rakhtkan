// The one place for the game's public backend settings.
//
// The game speaks to a Supabase project (auth + REST + realtime-free polling).
// Only the public anon/publishable key belongs here: every table it can reach
// is guarded by the row-level security policies in docs/online-schema.sql.
// Never put a service_role key, a database password or any merchant secret in
// this file — it is served to every player.
//
// Leave both values empty to run fully offline: accounts, friends, teams, clubs
// and chat then fall back to the on-device sample data they ship with.

export const BACKEND = {
  supabaseUrl: '',
  anonKey: ''
};

export function backendUrl() {
  const value = String(BACKEND.supabaseUrl || '').trim().replace(/\/+$/, '');
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href.replace(/\/$/, '') : '';
  } catch (error) {
    return '';
  }
}

export function backendKey() {
  return String(BACKEND.anonKey || '').trim();
}

export function backendReady() {
  return !!backendUrl() && !!backendKey();
}

/// Headers for the public API. A legacy anon key is a JWT and must also travel
/// as the bearer token; a new sb_publishable key must not, or Supabase tries to
/// verify it as a JWT and rejects the request.
export function backendHeaders(extra = {}) {
  const key = backendKey();
  const headers = { apikey: key, ...extra };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  return headers;
}
