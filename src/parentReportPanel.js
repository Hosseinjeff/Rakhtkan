// Parent-gated screen: local play-time report, care days, progress and buys.

import { state, fa, levelInfo } from './state.js';
import { PRODUCTS } from './products.js';
import { el, icon, sheet, toast } from './ui.js';
import {
  parentReportSnapshot,
  setDailyGameLimit
} from './parentReport.js';

const toLatin = (text) => String(text)
  .replace(/[۰-۹]/g, (digit) => digit.charCodeAt(0) - 1776)
  .replace(/[٠-٩]/g, (digit) => digit.charCodeAt(0) - 1632)
  .replace(/[^0-9]/g, '');

function makeQuestion() {
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  const c = 11 + Math.floor(Math.random() * 9);
  return { text: `${fa(a)} × ${fa(b)} + ${fa(c)} = ؟`, answer: a * b + c };
}

function timeText(seconds) {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours) return `${fa(hours)} ساعت و ${fa(rest)} دقیقه`;
  if (minutes) return `${fa(minutes)} دقیقه`;
  return seconds > 0 ? 'کمتر از یک دقیقه' : '۰ دقیقه';
}

function dayLabel(day) {
  const [year, month, date] = day.split('-').map(Number);
  return new Intl.DateTimeFormat('fa-IR', { weekday: 'short' })
    .format(new Date(year, month - 1, date));
}

function statCard(label, value, symbol) {
  const card = el('div', 'rk-parent-stat');
  card.append(icon(symbol, '#3c8b53', 22), el('span', 'rk-parent-stat-label', label), el('strong', '', value));
  return card;
}

function field(label, control) {
  const wrapper = el('label', 'rk-parent-field');
  wrapper.append(el('span', '', label), control);
  return wrapper;
}

export function openParentReport() {
  const tray = sheet({ title: 'گزارش والدین' });
  tray.body.classList.add('rk-club-body', 'rk-parent-report-body');
  let question = makeQuestion();

  const gate = el('div', 'rk-parent-gate');
  const gateCard = el('div', 'rk-parent-gate-card');
  const questionText = el('strong', 'rk-parent-question', `فقط برای والدین: ${question.text}`);
  const answer = el('input', 'rk-sponsor-input');
  answer.type = 'text';
  answer.inputMode = 'numeric';
  answer.autocomplete = 'off';
  answer.placeholder = 'پاسخ';
  answer.setAttribute('aria-label', 'پاسخ سؤال والدین');
  const verify = el('button', 'rk-primary rk-parent-verify', 'دیدن گزارش');
  verify.type = 'button';
  gateCard.append(
    icon('shield-check', '#438b51', 34),
    el('p', 'rk-parent-gate-copy', 'این صفحه برای پدر و مادر است.'),
    questionText,
    answer,
    verify
  );
  gate.appendChild(gateCard);
  tray.body.appendChild(gate);

  const renderReport = () => {
    const data = parentReportSnapshot();
    const level = levelInfo();
    const report = el('div', 'rk-parent-report');
    const stats = el('div', 'rk-parent-stats');
    stats.append(
      statCard('زمان بازی امروز', timeText(data.todaySeconds), 'clock-3'),
      statCard('مجموع این هفته', timeText(data.weekSeconds), 'calendar-days'),
      statCard('روزهای مراقبت', `${fa(data.careDaysWeek)} این هفته · ${fa(data.careDaysTotal)} در کل`, 'heart-handshake'),
      statCard('پیشرفت بازیکن', `سطح ${fa(level.level)} از ۳۰`, 'trending-up')
    );

    const chartCard = el('section', 'rk-parent-card');
    chartCard.append(el('h3', 'rk-parent-section-title', 'زمان بازی در هفت روز گذشته'));
    const chart = el('div', 'rk-parent-chart');
    const maxSeconds = Math.max(60, ...data.week.map((entry) => entry.seconds));
    for (const entry of data.week) {
      const column = el('div', 'rk-parent-chart-column');
      const track = el('div', 'rk-parent-chart-track');
      const fill = el('i', 'rk-parent-chart-fill');
      fill.style.height = `${Math.max(entry.seconds ? 8 : 3, entry.seconds / maxSeconds * 100)}%`;
      track.appendChild(fill);
      column.append(track, el('span', 'rk-parent-chart-label', dayLabel(entry.day)));
      chart.appendChild(column);
    }
    chartCard.appendChild(chart);

    const limitCard = el('section', 'rk-parent-card');
    limitCard.append(el('h3', 'rk-parent-section-title', 'محدودیت روزانهٔ بازی'));
    const select = el('select', 'rk-parent-limit');
    select.setAttribute('aria-label', 'انتخاب سقف زمان بازی روزانه');
    for (const option of [
      { value: '30', label: '۳۰ دقیقه' },
      { value: '45', label: '۴۵ دقیقه' },
      { value: '60', label: '۱ ساعت' },
      { value: '90', label: '۱ ساعت و ۳۰ دقیقه' },
      { value: '120', label: '۲ ساعت' },
      { value: 'none', label: 'بدون محدودیت' }
    ]) {
      const node = el('option', '', option.label);
      node.value = option.value;
      select.appendChild(node);
    }
    select.value = data.dailyLimitMinutes === null ? 'none' : String(data.dailyLimitMinutes);
    select.addEventListener('change', () => {
      const next = select.value === 'none' ? null : Number(select.value);
      if (setDailyGameLimit(next)) {
        toast(next === null ? 'محدودیت بازی برداشته شد' : `سقف بازی روزانه روی ${fa(next)} دقیقه تنظیم شد`);
        renderReport();
      }
    });
    limitCard.appendChild(field('پس از رسیدن به سقف، بازی‌ها تا فردا قفل می‌شوند؛ مراقبت و خواب آزاد می‌مانند.', select));
    if (data.limitReached) limitCard.appendChild(el('p', 'rk-parent-limit-reached', 'سقف امروز پر شده است؛ بازی‌ها قفل‌اند اما مراقبت و خواب همچنان در دسترس‌اند.'));

    const purchasesCard = el('section', 'rk-parent-card');
    purchasesCard.appendChild(el('h3', 'rk-parent-section-title', 'خریدهای اخیر'));
    const purchases = el('div', 'rk-parent-purchases');
    const recordedIds = new Set(data.purchases.map((entry) => entry.id));
    const olderPurchases = state.purchases
      .filter((id) => !recordedIds.has(id))
      .map((id) => ({ id, at: state.createdAt }));
    const entries = [...data.purchases, ...olderPurchases]
      .sort((first, second) => second.at - first.at)
      .slice(0, 10);
    if (!entries.length) {
      purchases.appendChild(el('p', 'rk-parent-empty', 'هنوز خریدی ثبت نشده است.'));
    } else {
      for (const entry of entries) {
        const product = PRODUCTS[entry.id];
        const row = el('div', 'rk-parent-purchase');
        const date = new Date(entry.at).toLocaleDateString('fa-IR');
        row.append(el('span', '', product?.name || 'خرید بازی'), el('time', '', date));
        purchases.appendChild(row);
      }
    }
    purchasesCard.appendChild(purchases);

    // Stores expect the privacy policy to be reachable from inside the app too.
    const aboutCard = el('section', 'rk-parent-card');
    aboutCard.appendChild(el('h3', 'rk-parent-section-title', 'حریم خصوصی و اطلاعات بازی'));
    const policy = el('a', 'rk-parent-policy', 'خواندن سیاست حریم خصوصی');
    policy.href = 'assets/privacy.html';
    policy.target = '_blank';
    policy.rel = 'noopener';
    aboutCard.append(
      el('p', 'rk-parent-empty',
        'بازی هیچ داده‌ای را برای تبلیغات یا ردیابی به بیرون نمی‌فرستد. تمام پیشرفت و گزارش این صفحه روی همین دستگاه می‌ماند. حساب آنلاین اختیاری است.'),
      policy
    );

    report.append(stats, chartCard, limitCard, purchasesCard, aboutCard);
    tray.body.replaceChildren(report);
  };

  const check = () => {
    if (toLatin(answer.value) !== String(question.answer)) {
      question = makeQuestion();
      questionText.textContent = `فقط برای والدین: ${question.text}`;
      answer.value = '';
      answer.focus();
      toast('پاسخ درست نبود؛ دوباره تلاش کنید');
      return;
    }
    renderReport();
  };
  verify.addEventListener('click', check);
  answer.addEventListener('keydown', (event) => {
    if (event.code === 'Enter') {
      event.preventDefault();
      check();
    }
  });
  answer.focus();
}
