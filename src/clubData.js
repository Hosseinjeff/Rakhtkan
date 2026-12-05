// What a club is made of, as plain data: the badges and colours a club can
// choose, and the only things a club chat can say. Nothing here imports
// anything, so the save and the screens can both read it.
//
// The chat has no free text on purpose, for the children's safety: a message
// is a key into CATALOG and nothing else.

export const BADGES = ['shield', 'star', 'flame', 'zap', 'crown', 'rocket', 'trophy', 'heart'];

export const COLORS = [0x2f8fe8, 0x43a047, 0xe8542f, 0x8a5bd6, 0xf0a81f, 0xe0508f];

export const STICKERS = [
  { id: 's-ball', emoji: '⚽', text: 'توپ' },
  { id: 's-goal', emoji: '🥅', text: 'گل' },
  { id: 's-cup', emoji: '🏆', text: 'جام' },
  { id: 's-glove', emoji: '🧤', text: 'دروازه‌بان' },
  { id: 's-boot', emoji: '👟', text: 'کفش' },
  { id: 's-fire', emoji: '🔥', text: 'داغ' },
  { id: 's-party', emoji: '🎉', text: 'جشن' },
  { id: 's-cheer', emoji: '📣', text: 'تشویق' }
];

export const PHRASES = [
  { id: 'p-welcome', text: 'خوش اومدی به کلاب!' },
  { id: 'p-nice', text: 'آفرین، عالی بود!' },
  { id: 'p-goal', text: 'گل زدی، دمت گرم!' },
  { id: 'p-play', text: 'بیا یه مسابقه بدیم' },
  { id: 'p-team', text: 'ما بهترین تیمیم!' },
  { id: 'p-good', text: 'بازی خوبی بود' },
  { id: 'p-ready', text: 'من آماده‌ام' },
  { id: 'p-thanks', text: 'مرسی!' }
];

export const EMOJIS = [
  { id: 'e-smile', emoji: '😀' },
  { id: 'e-laugh', emoji: '😂' },
  { id: 'e-heart', emoji: '❤️' },
  { id: 'e-clap', emoji: '👏' },
  { id: 'e-thumb', emoji: '👍' },
  { id: 'e-wow', emoji: '😮' },
  { id: 'e-cool', emoji: '😎' },
  { id: 'e-star', emoji: '⭐' }
];

/// key -> { kind: 'sticker' | 'phrase' | 'emoji', emoji?, text? }
export const CATALOG = {};
for (const item of STICKERS) CATALOG[item.id] = { kind: 'sticker', emoji: item.emoji, text: item.text };
for (const item of PHRASES) CATALOG[item.id] = { kind: 'phrase', text: item.text };
for (const item of EMOJIS) CATALOG[item.id] = { kind: 'emoji', emoji: item.emoji };

export const MAX_MESSAGES = 40;
