// Sponsor submissions and approved campaign delivery through Supabase REST.
// The game uses only a public anon/publishable key; database and storage RLS
// decide what a visitor may submit or read.

import { SPONSOR_ADS_CONFIG } from './adsConfig.js';

export const MAX_SPONSOR_MEDIA_BYTES = 6 * 1024 * 1024;

const ALLOWED_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov']
]);

let approvedCache = [];
let cacheAt = 0;

function projectUrl() {
  const value = String(SPONSOR_ADS_CONFIG.supabaseUrl || '').trim().replace(/\/+$/, '');
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href.replace(/\/$/, '') : '';
  } catch (error) {
    return '';
  }
}

function apiKey() {
  return String(SPONSOR_ADS_CONFIG.anonKey || '').trim();
}

export function sponsorAdsReady() {
  return !!projectUrl() && !!apiKey() && !!SPONSOR_ADS_CONFIG.bucket;
}

function headers(extra = {}) {
  const key = apiKey();
  const result = { apikey: key, ...extra };
  // Legacy anon keys are JWTs. New sb_publishable keys belong only in apikey;
  // sending one as a Bearer token would make Supabase try to verify it as JWT.
  if (key.startsWith('eyJ')) result.Authorization = `Bearer ${key}`;
  return result;
}

function encodedPath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function fetchWithTimeout(url, options, milliseconds = 8000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), milliseconds);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function responseMessage(response) {
  try {
    const body = await response.json();
    return body.message || body.error || body.error_description || `HTTP ${response.status}`;
  } catch (error) {
    return `HTTP ${response.status}`;
  }
}

function safeMediaPath(path) {
  return typeof path === 'string'
    && /^submissions\/[A-Za-z0-9-]+\.(jpg|png|webp|gif|mp4|webm|mov)$/i.test(path);
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

/// Sends one creative for review. It is never made public by this request.
export async function submitSponsorAd({ sponsorName, title, message, file }) {
  if (!sponsorAdsReady()) throw new Error('سامانهٔ اسپانسر هنوز تنظیم نشده است.');
  const name = String(sponsorName || '').trim();
  const adTitle = String(title || '').trim();
  const copy = String(message || '').trim();

  if (name.length < 2 || name.length > 60) throw new Error('نام اسپانسر باید بین ۲ تا ۶۰ نویسه باشد.');
  if (adTitle.length < 3 || adTitle.length > 90) throw new Error('عنوان تبلیغ باید بین ۳ تا ۹۰ نویسه باشد.');
  if (copy.length > 180) throw new Error('توضیح تبلیغ بیش از اندازه طولانی است.');
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_SPONSOR_MEDIA_BYTES) {
    throw new Error('حجم فایل باید حداکثر ۶ مگابایت باشد.');
  }

  const extension = ALLOWED_TYPES.get(file.type);
  if (!extension) throw new Error('فقط تصویر، GIF یا ویدئوی MP4 / WebM / MOV پذیرفته می‌شود.');

  const mediaPath = `submissions/${makeId()}.${extension}`;
  const bucket = encodeURIComponent(SPONSOR_ADS_CONFIG.bucket);
  const root = projectUrl();
  const upload = await fetchWithTimeout(`${root}/storage/v1/object/${bucket}/${encodedPath(mediaPath)}`, {
    method: 'POST',
    headers: headers({
      'Content-Type': file.type,
      'x-upsert': 'false'
    }),
    body: file
  }, 30_000);
  if (!upload.ok) throw new Error(`بارگذاری فایل انجام نشد: ${await responseMessage(upload)}`);

  const insert = await fetchWithTimeout(`${root}/rest/v1/sponsor_ads`, {
    method: 'POST',
    headers: headers({
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    }),
    body: JSON.stringify({
      sponsor_name: name,
      title: adTitle,
      message: copy,
      media_path: mediaPath,
      media_type: file.type,
      status: 'pending'
    })
  });
  if (!insert.ok) throw new Error(`ثبت درخواست انجام نشد: ${await responseMessage(insert)}`);

  approvedCache = [];
  cacheAt = 0;
  return true;
}

/// Approved campaigns only; public visitors cannot query pending submissions.
export async function loadApprovedSponsorAds() {
  if (!sponsorAdsReady()) return [];
  if (Date.now() - cacheAt < 90_000) return approvedCache;

  const root = projectUrl();
  const query = 'select=id,sponsor_name,title,message,media_path,media_type&status=eq.approved&order=created_at.desc&limit=100';
  try {
    const response = await fetchWithTimeout(`${root}/rest/v1/sponsor_ads?${query}`, {
      headers: headers({ Accept: 'application/json' })
    });
    if (!response.ok) return approvedCache;
    const rows = await response.json();
    approvedCache = (Array.isArray(rows) ? rows : []).filter((row) =>
      row && typeof row.id === 'string'
      && typeof row.sponsor_name === 'string'
      && typeof row.title === 'string'
      && safeMediaPath(row.media_path)
      && ALLOWED_TYPES.has(row.media_type)
    ).map((row) => ({
      id: row.id,
      sponsorName: row.sponsor_name.slice(0, 60),
      title: row.title.slice(0, 90),
      message: typeof row.message === 'string' ? row.message.slice(0, 180) : '',
      mediaPath: row.media_path,
      mediaType: row.media_type
    }));
    cacheAt = Date.now();
    return approvedCache;
  } catch (error) {
    return approvedCache;
  }
}

/// Reads private-bucket media only when its matching campaign has been approved.
export async function loadSponsorMedia(mediaPath) {
  if (!sponsorAdsReady() || !safeMediaPath(mediaPath)) throw new Error('مسیر فایل تبلیغ معتبر نیست.');
  const root = projectUrl();
  const bucket = encodeURIComponent(SPONSOR_ADS_CONFIG.bucket);
  const response = await fetchWithTimeout(
    `${root}/storage/v1/object/authenticated/${bucket}/${encodedPath(mediaPath)}`,
    { headers: headers() }
  );
  if (!response.ok) throw new Error(`دریافت تبلیغ انجام نشد: ${response.status}`);
  return response.blob();
}
