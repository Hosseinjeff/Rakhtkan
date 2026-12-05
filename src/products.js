// Everything the Pro store sells, as plain data. This file imports nothing so
// the save and the store screen can both read it.
//
// Prices are shown to the player in toman; the real price of each product is
// the one set in the store listing the payment service sells it from.

export const PRODUCTS = {
  pro: {
    id: 'pro', kind: 'pro', name: 'نسخه پرو', price: 149000,
    note: 'همهٔ تبلیغ‌ها برداشته می‌شود و نشان تاج کنار نامت می‌نشیند'
  },
  'coins-500': { id: 'coins-500', kind: 'coins', name: '۵۰۰ سکه', price: 20000, coins: 500, note: 'یک مشت سکه' },
  'coins-1500': { id: 'coins-1500', kind: 'coins', name: '۱٬۵۰۰ سکه', price: 50000, coins: 1500, note: 'کیسهٔ سکه' },
  'coins-4000': { id: 'coins-4000', kind: 'coins', name: '۴٬۰۰۰ سکه', price: 120000, coins: 4000, note: 'صندوق سکه' },
  'pack-striker': {
    id: 'pack-striker', kind: 'pack', name: 'بسته گل‌زن', price: 60000,
    items: ['kit-black', 'shoe-gold', 'ball-gold', 'gl-star'],
    note: 'پیراهن مشکی طلایی، کفش و توپ طلایی و عینک ستاره‌ای'
  },
  'pack-party': {
    id: 'pack-party', kind: 'pack', name: 'بسته جشن', price: 60000,
    items: ['kit-purple', 'hair-mohawk', 'ball-pink', 'shoe-neon'],
    note: 'پیراهن بنفش، موهاک نارنجی، توپ صورتی و کفش نئونی'
  }
};

export const COIN_PRODUCTS = ['coins-500', 'coins-1500', 'coins-4000'];
export const PACK_PRODUCTS = ['pack-striker', 'pack-party'];

/// Products that can be bought only once (everything but coins).
export function isOneTime(id) {
  const product = PRODUCTS[id];
  return !!product && product.kind !== 'coins';
}
