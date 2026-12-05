// Everything the shop sells, as plain data.
//
// An item belongs to one slot (hair, glasses, kit, shoes, ball). A kid wears at
// most one item per slot; a slot with nothing equipped shows the kid's own
// look. This file imports nothing so both the save and the 3D kid can read it.

export const SLOTS = ['hair', 'glasses', 'kit', 'shoes', 'ball'];

export const SLOT_LABEL = {
  hair: 'مدل مو',
  glasses: 'عینک',
  kit: 'پیراهن و شورت',
  shoes: 'کفش',
  ball: 'توپ'
};

export const SLOT_ICON = {
  hair: 'scissors',
  glasses: 'glasses',
  kit: 'shirt',
  shoes: 'footprints',
  ball: 'volleyball'
};

/// The four shop tabs. The last one holds two slots.
export const TABS = [
  { id: 'hair', label: 'مو', icon: 'scissors', slots: ['hair'] },
  { id: 'glasses', label: 'عینک', icon: 'glasses', slots: ['glasses'] },
  { id: 'kit', label: 'لباس', icon: 'shirt', slots: ['kit'] },
  { id: 'gear', label: 'کفش و توپ', icon: 'footprints', slots: ['shoes', 'ball'] }
];

export const ITEMS = [
  // ------------------------------ alley
  { id: 'hair-buzz', slot: 'hair', name: 'سرتراشیده', price: 30, season: 1, style: 'buzz', swatch: [0x6b5a4a, 0x3d332b] },
  { id: 'gl-round', slot: 'glasses', name: 'عینک گرد', price: 30, season: 1, shape: 'round', frame: 0x20232b, lens: 0x9fd4f2, lensOpacity: 0.25, swatch: [0x3a3f4c, 0x20232b] },
  { id: 'kit-blue', slot: 'kit', name: 'آبی ساده', price: 120, season: 1, kit: 0x2f6fd8, kitStyle: 'plain', accent: 0xffffff, shorts: 0x1d3f87, sock: 0xffffff, swatch: [0x4a86ec, 0x1d3f87] },
  { id: 'shoe-white', slot: 'shoes', name: 'کفش سفید', price: 50, season: 1, color: 0xf4f6f8, swatch: [0xffffff, 0xcfd6dc] },
  { id: 'ball-blue', slot: 'ball', name: 'توپ ستاره‌دار', price: 60, season: 1, base: 0x4aa8f0, spot: 0xffffff, pattern: 'stars', swatch: [0x6bbcf8, 0x2a82cf] },

  // ---------------------------- academy
  { id: 'hair-long', slot: 'hair', name: 'مو بلند', price: 60, season: 2, style: 'long', swatch: [0x6a4a30, 0x2b1d12] },
  { id: 'gl-sun', slot: 'glasses', name: 'آفتابی', price: 55, season: 2, shape: 'sun', frame: 0x20232b, lens: 0x15171d, lensOpacity: 0.93, swatch: [0x2a2d36, 0x0f1115] },
  { id: 'kit-green', slot: 'kit', name: 'سبز راه‌راه', price: 140, season: 2, kit: 0xf4fff4, kitStyle: 'stripes', accent: 0x2fae5a, shorts: 0xffffff, sock: 0x2fae5a, swatch: [0x2fae5a, 0xf4fff4] },
  { id: 'shoe-pink', slot: 'shoes', name: 'کفش صورتی', price: 60, season: 2, color: 0xff7fae, swatch: [0xff9fc3, 0xf0568f] },
  { id: 'ball-neon', slot: 'ball', name: 'توپ نئونی', price: 80, season: 2, base: 0xdfff4a, spot: 0x2a8a2a, pattern: 'bands', swatch: [0xe8ff7a, 0x6fd02a] },

  // -------------------------- junior team
  { id: 'hair-bun', slot: 'hair', name: 'گلوله بالا', price: 50, season: 3, style: 'bun', swatch: [0x4b3a2c, 0x20180f] },
  { id: 'gl-sport', slot: 'glasses', name: 'عینک ورزشی', price: 70, season: 3, shape: 'sport', frame: 0xf2f6fa, lens: 0x2f7fd0, lensOpacity: 0.6, swatch: [0x4a9af0, 0x1f66bd] },
  { id: 'kit-black', slot: 'kit', name: 'مشکی طلایی', price: 160, season: 3, kit: 0x23262e, kitStyle: 'plain', accent: 0xf0b81f, shorts: 0x23262e, sock: 0x23262e, swatch: [0x3a3e49, 0xf0b81f] },
  { id: 'shoe-blue', slot: 'shoes', name: 'کفش آبی', price: 60, season: 3, color: 0x2f8fe8, swatch: [0x55a8f4, 0x1d6fc4] },
  { id: 'ball-gold', slot: 'ball', name: 'توپ طلایی', price: 110, season: 3, base: 0xf1c548, spot: 0x8a5f00, pattern: 'spots', swatch: [0xf6d56a, 0xc9971c] },

  // ----------------------------- youth team
  { id: 'hair-mohawk', slot: 'hair', name: 'موهاک نارنجی', price: 80, season: 4, style: 'mohawk', color: 0xff7a1a, swatch: [0xffa24a, 0xff6a00] },
  { id: 'gl-star', slot: 'glasses', name: 'عینک ستاره‌ای', price: 90, season: 4, shape: 'star', frame: 0xf0b81f, lens: 0xffe9a8, lensOpacity: 0.35, swatch: [0xffd24a, 0xe09a00] },
  { id: 'kit-purple', slot: 'kit', name: 'بنفش حلقه‌ای', price: 150, season: 4, kit: 0x8a5bd6, kitStyle: 'hoops', accent: 0xf3e9ff, shorts: 0xf3e9ff, sock: 0x8a5bd6, swatch: [0x8a5bd6, 0xf3e9ff] },
  { id: 'shoe-gold', slot: 'shoes', name: 'کفش طلایی', price: 100, season: 4, color: 0xe5b52e, metal: 0.7, rough: 0.3, swatch: [0xf6cd54, 0xc8921a] },
  { id: 'ball-pink', slot: 'ball', name: 'توپ صورتی', price: 60, season: 4, base: 0xff9fc3, spot: 0xffffff, pattern: 'spots', swatch: [0xffb5d0, 0xf0689b] },

  // ---------------------------------- star
  { id: 'hair-blond', slot: 'hair', name: 'کاکل طلایی', price: 90, season: 5, style: 'quiff', color: 0xe8c15a, swatch: [0xf3d77d, 0xd9a82e] },
  { id: 'gl-gold', slot: 'glasses', name: 'عینک قهرمانی', price: 120, season: 5, shape: 'sport', frame: 0xf0b81f, lens: 0xffe9a8, lensOpacity: 0.28, swatch: [0xffd24a, 0xb98110] },
  { id: 'kit-orange', slot: 'kit', name: 'نارنجی', price: 130, season: 5, kit: 0xff8a2b, kitStyle: 'plain', accent: 0xffffff, shorts: 0xffffff, sock: 0xff8a2b, swatch: [0xff9d4d, 0xff7a10] },
  { id: 'shoe-neon', slot: 'shoes', name: 'کفش نئونی', price: 80, season: 5, color: 0x7dff3d, rough: 0.3, swatch: [0xa6ff6e, 0x4fd81a] },
  { id: 'ball-champion', slot: 'ball', name: 'توپ قهرمانی', price: 140, season: 5, base: 0xf4d34e, spot: 0x23354a, pattern: 'spots', swatch: [0xf9df72, 0x364a63] },

  // ----------------------- league prizes: never sold, only won (no season)
  { id: 'lg-w-ball', slot: 'ball', name: 'توپ لیگ هفتگی', price: 0, base: 0x1f3a6b, spot: 0xffd24a, pattern: 'stars', swatch: [0x2f5aa8, 0xffd24a] },
  { id: 'lg-w-shoe', slot: 'shoes', name: 'کفش لیگ هفتگی', price: 0, color: 0x19b8ff, rough: 0.3, swatch: [0x58d0ff, 0x0f8fd0] },
  { id: 'lg-w-glasses', slot: 'glasses', name: 'عینک لیگ هفتگی', price: 0, shape: 'sport', frame: 0x19b8ff, lens: 0xffffff, lensOpacity: 0.3, swatch: [0x58d0ff, 0xffffff] },
  { id: 'lg-m-kit', slot: 'kit', name: 'پیراهن لیگ ماهانه', price: 0, kit: 0x6a1fa8, kitStyle: 'hoops', accent: 0xffd24a, shorts: 0x2a1040, sock: 0x6a1fa8, swatch: [0x6a1fa8, 0xffd24a] },
  { id: 'lg-m-ball', slot: 'ball', name: 'توپ لیگ ماهانه', price: 0, base: 0xffd24a, spot: 0x6a1fa8, pattern: 'stars', swatch: [0xffe27a, 0x6a1fa8] },
  { id: 'lg-m-hair', slot: 'hair', name: 'کاکل لیگ ماهانه', price: 0, style: 'quiff', color: 0x8a3fd6, swatch: [0xa866ee, 0x6a1fa8] }
];

const BY_ID = new Map(ITEMS.map((item) => [item.id, item]));

export function itemById(id) {
  return BY_ID.get(id) || null;
}

export function itemsForSlot(slot) {
  return ITEMS.filter((item) => item.slot === slot);
}

/// Turns the save's `{ slot: id | null }` into `{ slot: item | null }`, the
/// shape the 3D kid wants.
export function resolveOutfit(equipped) {
  const outfit = {};
  for (const slot of SLOTS) {
    outfit[slot] = (equipped && BY_ID.get(equipped[slot])) || null;
  }
  return outfit;
}
