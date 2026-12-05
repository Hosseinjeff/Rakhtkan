// Local parental controls: session time, care days, purchase history and a
// daily limit. Keeping this in its own save prevents report data affecting play.

const STORAGE_KEY = 'rakhtkan-parent-report-v1';
const ALLOWED_LIMITS = new Set([30, 45, 60, 90, 120]);
export const GAME_TIME_LIMIT_MESSAGE = 'زمان بازی امروز تمام شد؛ مراقبت و خواب هنوز آزاد هستند.';

function todayKey(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function emptyReport() {
  return { dailyLimitMinutes: 60, playSeconds: {}, careDays: [], purchases: [] };
}

function validDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function readReport() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return emptyReport();
    const playSeconds = {};
    if (raw.playSeconds && typeof raw.playSeconds === 'object') {
      for (const [day, seconds] of Object.entries(raw.playSeconds)) {
        if (validDay(day) && Number.isFinite(seconds) && seconds >= 0) {
          playSeconds[day] = Math.min(86400, seconds);
        }
      }
    }
    const dailyLimitMinutes = raw.dailyLimitMinutes === null
      ? null
      : ALLOWED_LIMITS.has(Number(raw.dailyLimitMinutes)) ? Number(raw.dailyLimitMinutes) : 60;
    const careDays = Array.isArray(raw.careDays)
      ? [...new Set(raw.careDays.filter(validDay))].slice(-5000)
      : [];
    const purchases = Array.isArray(raw.purchases)
      ? raw.purchases
        .filter((entry) => entry && typeof entry.id === 'string' && Number.isFinite(entry.at))
        .map((entry) => ({ id: entry.id.slice(0, 80), at: entry.at }))
        .slice(-100)
      : [];
    return { dailyLimitMinutes, playSeconds, careDays, purchases };
  } catch (error) {
    return emptyReport();
  }
}

let report = readReport();
let lastSavedAt = 0;

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(report));
    lastSavedAt = Date.now();
  } catch (error) {
    // A full or blocked store must not interrupt the game.
  }
}

export function gameTimeTodaySeconds() {
  return report.playSeconds[todayKey()] || 0;
}

export function isGameTimeLimitReached() {
  return report.dailyLimitMinutes !== null
    && gameTimeTodaySeconds() >= report.dailyLimitMinutes * 60;
}

/// Adds time spent in a mini-game. Returns true the frame the limit is reached.
export function recordGameTime(dt) {
  if (!Number.isFinite(dt) || dt <= 0) return isGameTimeLimitReached();
  const day = todayKey();
  report.playSeconds[day] = Math.min(86400, (report.playSeconds[day] || 0) + dt);
  const reached = isGameTimeLimitReached();
  if (reached || Date.now() - lastSavedAt >= 8000) persist();
  return reached;
}

export function recordCareDay() {
  const day = todayKey();
  if (report.careDays.includes(day)) return;
  report.careDays.push(day);
  report.careDays = report.careDays.slice(-5000);
  persist();
}

export function recordPurchase(productId) {
  if (typeof productId !== 'string' || !productId) return;
  report.purchases.push({ id: productId.slice(0, 80), at: Date.now() });
  report.purchases = report.purchases.slice(-100);
  persist();
}

export function setDailyGameLimit(minutes) {
  if (minutes !== null && !ALLOWED_LIMITS.has(Number(minutes))) return false;
  report.dailyLimitMinutes = minutes === null ? null : Number(minutes);
  persist();
  return true;
}

export function parentReportSnapshot() {
  const days = [];
  const today = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = todayKey(date);
    days.push({ day: key, seconds: report.playSeconds[key] || 0 });
  }
  const weekDays = new Set(days.map((entry) => entry.day));
  return {
    todaySeconds: gameTimeTodaySeconds(),
    weekSeconds: days.reduce((sum, entry) => sum + entry.seconds, 0),
    week: days,
    careDaysTotal: report.careDays.length,
    careDaysWeek: report.careDays.filter((day) => weekDays.has(day)).length,
    dailyLimitMinutes: report.dailyLimitMinutes,
    limitReached: isGameTimeLimitReached(),
    purchases: [...report.purchases].reverse()
  };
}
