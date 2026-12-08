// In-game ad breaks: the game's own Pro promotion is always in the rotation;
// approved sponsor campaigns are fetched from the configured backend.

import { state, fa } from './state.js';
import { el, icon } from './ui.js';
import { loadApprovedSponsorAds, loadSponsorMedia } from './sponsorAds.js';

const AD_SECONDS = 10;
// The close button becomes usable after this many seconds (Families rule).
const AD_CLOSE_AFTER_SECONDS = 5;
// No more than this many interstitials in one play session.
const MAX_ADS_PER_SESSION = 3;
const HOUSE_ADS = [
  {
    id: 'house-football-care',
    title: 'رختکن فوتبالیستا',
    message: 'از مراقبت روزانه تا تمرین و مسابقه، همراه بازیکن کوچولوت باش.',
    kind: 'house'
  },
  {
    id: 'house-football-games',
    title: 'بازی و فوتبال در یک رختکن!',
    message: 'بچه را انتخاب کن، از او مراقبت کن و بعد با هم مسابقه بدهید.',
    kind: 'house'
  },
  {
    id: 'house-pro',
    title: 'یک تجربهٔ بدون تبلیغ',
    message: 'با خرید نسخهٔ پرو، همهٔ تبلیغ‌ها حذف می‌شوند و نشان تاج می‌گیری.',
    kind: 'house'
  }
];

let activeBreak = null;
let requestToken = 0;
let schedulerBusy = false;
let nextAdIn = 100 + Math.random() * 100;
let previousAdId = '';
let adsShownThisSession = 0;

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

async function nextAd() {
  let sponsors = [];
  try {
    sponsors = await loadApprovedSponsorAds();
  } catch (error) {
    sponsors = [];
  }

  const pool = [
    ...HOUSE_ADS,
    ...sponsors.map((ad) => ({ ...ad, kind: 'sponsor' }))
  ];
  const alternatives = pool.filter((ad) => ad.id !== previousAdId);
  const picked = randomItem(alternatives.length ? alternatives : pool);
  previousAdId = picked.id;
  return picked;
}

function houseVisual(ad) {
  const visual = el('div', 'rk-ad-visual rk-ad-house-visual');
  const badge = el('span', 'rk-ad-house-ball');
  badge.appendChild(icon('gamepad-2', '#ffffff', 48));
  visual.append(badge, el('b', 'rk-ad-house-title', ad.title));
  return visual;
}

function sponsorVisual(ad, mediaUrl) {
  const visual = el('div', 'rk-ad-visual rk-ad-sponsor-visual');
  const media = ad.mediaType.startsWith('video/') ? el('video', 'rk-ad-media') : el('img', 'rk-ad-media');
  media.src = mediaUrl;
  media.alt = `${ad.title} — ${ad.sponsorName}`;
  if (media.tagName === 'VIDEO') {
    media.muted = true;
    media.loop = true;
    media.autoplay = true;
    media.playsInline = true;
    media.controls = true;
    media.play().catch(() => {});
  }
  visual.appendChild(media);
  return visual;
}

/// Shows one ten-second ad. Reward is returned only after the full duration.
export async function showAdBreak({ rewarded = false } = {}) {
  if (activeBreak) return 'unavailable';
  if (state.pro) return 'unavailable';
  const token = ++requestToken;

  let ad = await nextAd();
  if (token !== requestToken || state.pro) return 'closed';
  let mediaUrl = '';
  if (ad.kind === 'sponsor') {
    try {
      mediaUrl = URL.createObjectURL(await loadSponsorMedia(ad.mediaPath));
    } catch (error) {
      ad = randomItem(HOUSE_ADS);
    }
  }
  if (token !== requestToken || state.pro) {
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    return 'closed';
  }

  const hud = document.getElementById('hud');
  if (!hud) {
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    return 'unavailable';
  }

  const overlay = el('div', 'rk-ad-overlay');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', rewarded ? 'تبلیغ جایزه‌دار' : 'تبلیغ بازی');
  const card = el('section', 'rk-ad-card');
  const top = el('div', 'rk-ad-topline');
  top.append(
    el('span', 'rk-ad-tag rk-ad-label', 'تبلیغات'),
    el('span', 'rk-ad-tag', ad.kind === 'sponsor' ? 'حامی بازی' : 'معرفی بازی'),
    el('span', 'rk-ad-timer-label', '۱۰ ثانیه')
  );

  const visual = ad.kind === 'sponsor' ? sponsorVisual(ad, mediaUrl) : houseVisual(ad);
  const headline = el('h2', 'rk-ad-title', ad.kind === 'sponsor' ? ad.title : 'رختکن فوتبالیستا');
  const copy = el('p', 'rk-ad-copy', ad.message);
  const attribution = ad.kind === 'sponsor'
    ? el('p', 'rk-ad-sponsor-name', `با حمایت ${ad.sponsorName}`)
    : el('p', 'rk-ad-sponsor-name', 'نسخهٔ پرو تبلیغ‌ها را حذف می‌کند');
  const progress = el('div', 'rk-ad-progress');
  const fill = el('i', 'rk-ad-progress-fill');
  progress.appendChild(fill);
  const note = el('span', 'rk-ad-note', rewarded ? 'پس از تماشای کامل، ۵ سکه می‌گیری.' : 'تبلیغ کوتاه؛ بازی تا چند لحظهٔ دیگر ادامه دارد.');
  // Big close button: it counts down first, then becomes usable. Closing
  // early resolves 'closed', never a reward — the reward only comes from the
  // full duration finishing below.
  const closeButton = el('button', 'rk-ad-close', `${fa(AD_CLOSE_AFTER_SECONDS)} ثانیه تا بستن`);
  closeButton.type = 'button';
  closeButton.disabled = true;
  closeButton.setAttribute('aria-label', 'بستن تبلیغ');
  card.append(top, visual, headline, copy, attribution, progress, note, closeButton);
  overlay.appendChild(card);
  hud.appendChild(overlay);

  return new Promise((resolve) => {
    let finished = false;
    let timer = 0;
    let closeIn = AD_CLOSE_AFTER_SECONDS;
    const closeTimer = window.setInterval(() => {
      closeIn -= 1;
      if (closeIn <= 0) {
        window.clearInterval(closeTimer);
        closeButton.disabled = false;
        closeButton.classList.add('ready');
        closeButton.textContent = '× رد کردن تبلیغ';
        return;
      }
      closeButton.textContent = `${fa(closeIn)} ثانیه تا بستن`;
    }, 1000);
    const keyGuard = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const finish = (result) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      window.clearInterval(closeTimer);
      window.removeEventListener('keydown', keyGuard, true);
      const video = overlay.querySelector('video');
      if (video) video.pause();
      overlay.remove();
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
      if (activeBreak?.finish === finish) activeBreak = null;
      resolve(result);
    };
    closeButton.addEventListener('click', () => finish('closed'));
    activeBreak = { finish: () => finish('closed') };
    window.addEventListener('keydown', keyGuard, true);
    timer = window.setTimeout(() => finish(rewarded ? 'rewarded' : 'shown'), AD_SECONDS * 1000);
  });
}

/// The locker room is a safe break between actions; never interrupt care,
/// sleep, training or an open panel. Gaps vary so ads feel occasional.
export function updateAdScheduler(dt, canShow) {
  if (!state.started || state.pro || activeBreak || schedulerBusy) return;
  // No interstitial at all in the player's very first session, and at most
  // three in any later session, so ads never crowd out the game.
  if (state.sessionsPlayed <= 1 || adsShownThisSession >= MAX_ADS_PER_SESSION) return;
  nextAdIn = Math.max(0, nextAdIn - Math.max(0, dt));
  if (nextAdIn > 0 || !canShow) return;

  schedulerBusy = true;
  showAdBreak()
    .then((result) => {
      if (result === 'shown' || result === 'rewarded' || result === 'closed') {
        adsShownThisSession += 1;
      }
    })
    .finally(() => {
      schedulerBusy = false;
      nextAdIn = 210 + Math.random() * 180;
    });
}

export function closeActiveAdBreak() {
  requestToken += 1;
  activeBreak?.finish();
}
