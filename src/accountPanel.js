// The account sheet: a real e-mail sign-in for the online half of the game.
//
// Everything the game does offline keeps working without an account. Signing in
// is what lets a friend find this player by their invite code, and lets a club
// be shared between devices.

import { sheet, el, icon, toast } from './ui.js';
import {
  onlineReady, signedIn, accountEmail, signIn, signUp, signOut, bootOnline
} from './online.js';
import { ensureMyCode, publishProfile } from './friends.js';
import { sfx } from './audio.js';

const SIGN_IN_MESSAGE = {
  invalid: 'ایمیل و رمز را درست بنویس',
  denied: 'ایمیل یا رمز درست نیست',
  offline: 'حساب آنلاین هنوز در این نسخه راه‌اندازی نشده است',
  error: 'ورود انجام نشد؛ اتصال را بررسی کن'
};

const SIGN_UP_MESSAGE = {
  invalid: 'ایمیل را درست بنویس',
  weak: 'رمز باید دست‌کم ۶ نویسه باشد',
  taken: 'با این ایمیل قبلاً حساب ساخته شده؛ وارد شو',
  confirm: 'لینک تأیید به ایمیلت فرستاده شد؛ بعد از تأیید وارد شو',
  offline: 'حساب آنلاین هنوز در این نسخه راه‌اندازی نشده است',
  error: 'ساخت حساب انجام نشد؛ دوباره امتحان کن'
};

export function openAccount() {
  const tray = sheet({ title: 'حساب آنلاین' });
  tray.body.classList.add('rk-club-body', 'rk-account-body');
  let busy = false;

  const render = () => {
    tray.body.replaceChildren(...(signedIn() ? signedView() : guestView()));
  };

  const guestView = () => {
    const intro = el('p', 'rk-sheet-text', onlineReady()
      ? 'با ساخت حساب، دوستت می‌تواند با کد تو پیدایت کند و کلاب و چت بین همهٔ دستگاه‌ها مشترک می‌شود.'
      : 'بازی بدون حساب هم کامل کار می‌کند. برای دوست‌یابی و کلاب مشترک، سرویس آنلاین باید یک‌بار در تنظیمات بازی وصل شود.');

    const card = el('div', 'rk-friend-card column');
    const email = el('input', 'rk-friend-input rk-account-input');
    email.type = 'email';
    email.autocomplete = 'email';
    email.placeholder = 'ایمیل';
    email.setAttribute('aria-label', 'ایمیل');

    const password = el('input', 'rk-friend-input rk-account-input');
    password.type = 'password';
    password.autocomplete = 'current-password';
    password.placeholder = 'رمز';
    password.setAttribute('aria-label', 'رمز');

    const actions = el('div', 'rk-team-actions');
    const enter = el('button', 'rk-primary', 'ورود');
    enter.type = 'button';
    const create = el('button', 'rk-secondary', 'ساخت حساب');
    create.type = 'button';
    actions.append(enter, create);
    card.append(email, password, actions);

    const run = async (mode) => {
      if (busy) return;
      if (!onlineReady()) {
        toast(SIGN_IN_MESSAGE.offline);
        return;
      }
      busy = true;
      enter.disabled = true;
      create.disabled = true;
      const status = mode === 'in'
        ? await signIn(email.value, password.value)
        : await signUp(email.value, password.value);
      busy = false;
      enter.disabled = false;
      create.disabled = false;
      if (!tray.root.isConnected) return;

      if (status === 'ok') {
        sfx('win');
        toast('خوش آمدی!');
        await publishProfile();
        render();
      } else if (status === 'confirm') {
        toast(SIGN_UP_MESSAGE.confirm);
        render();
      } else {
        toast((mode === 'in' ? SIGN_IN_MESSAGE : SIGN_UP_MESSAGE)[status] || SIGN_IN_MESSAGE.error);
      }
    };

    enter.addEventListener('click', () => run('in'));
    create.addEventListener('click', () => run('up'));
    for (const field of [email, password]) {
      field.addEventListener('keydown', (event) => {
        if (event.code === 'Enter') run('in');
      });
    }

    return [intro, card];
  };

  const signedView = () => {
    const card = el('div', 'rk-friend-card column');
    const top = el('div', 'rk-club-top');
    const disc = el('span', 'rk-pro-crown');
    disc.appendChild(icon('user', '#ffffff', 28));
    const info = el('div', 'rk-friend-info');
    info.append(
      el('b', 'rk-friend-name', accountEmail() || 'بازیکن آنلاین'),
      el('span', 'rk-friend-hint', `کد دعوت: ${ensureMyCode()}`)
    );
    top.append(disc, info);
    card.appendChild(top);

    const sync = el('button', 'rk-primary', 'به‌روزرسانی پروفایل من');
    sync.type = 'button';
    sync.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      const ok = await publishProfile();
      busy = false;
      toast(ok ? 'پروفایلت به‌روز شد' : 'به‌روزرسانی انجام نشد؛ اتصال را بررسی کن');
      if (ok) sfx('select');
    });

    const out = el('button', 'rk-secondary', 'خروج از حساب');
    out.type = 'button';
    out.addEventListener('click', async () => {
      await signOut();
      toast('از حساب خارج شدی');
      render();
    });

    card.append(sync, out);
    return [
      card,
      el('p', 'rk-friend-hint',
        'با حساب آنلاین، دوستت با کد دعوت تو پیدایت می‌کند و کلاب و چت بین همهٔ دستگاه‌ها یکی است.')
    ];
  };

  render();
  if (onlineReady()) bootOnline().then(render).catch(() => {});
}
