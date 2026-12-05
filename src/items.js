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

  // More choices in each season, using the same preview-and-buy flow.
  { id: 'hair-crop', slot: 'hair', name: 'کوتاه مرتب', price: 35, season: 1, style: 'crop', color: 0x4d3829, swatch: [0x74563f, 0x352419] },
  { id: 'hair-afro', slot: 'hair', name: 'فر ریز', price: 45, season: 1, style: 'afro', color: 0x30231d, swatch: [0x574033, 0x241914] },
  { id: 'gl-square-blue', slot: 'glasses', name: 'فریم مربعی', price: 38, season: 1, shape: 'square', frame: 0x256a9b, lens: 0xa9def4, lensOpacity: 0.32, swatch: [0x57a6d2, 0x256a9b] },
  { id: 'gl-round-green', slot: 'glasses', name: 'گرد سبز', price: 42, season: 1, shape: 'round', frame: 0x2f8a61, lens: 0xcaf3df, lensOpacity: 0.28, swatch: [0x73c89b, 0x2f8a61] },
  { id: 'kit-red-hoops', slot: 'kit', name: 'قرمز حلقه‌ای', price: 135, season: 1, kit: 0xc93d4a, kitStyle: 'hoops', accent: 0xffe5d9, shorts: 0x7b2431, sock: 0xffe5d9, swatch: [0xc93d4a, 0xffe5d9] },
  { id: 'kit-sky-stripe', slot: 'kit', name: 'آسمانی راه‌راه', price: 145, season: 1, kit: 0xf5fbff, kitStyle: 'stripes', accent: 0x3ba9d7, shorts: 0x3ba9d7, sock: 0xffffff, swatch: [0xf5fbff, 0x3ba9d7] },
  { id: 'shoe-mint', slot: 'shoes', name: 'نعنایی', price: 55, season: 1, color: 0x55c7a0, rough: 0.38, swatch: [0x93e2c4, 0x32a77e] },
  { id: 'shoe-coral', slot: 'shoes', name: 'مرجانی', price: 58, season: 1, color: 0xf16f5e, rough: 0.38, swatch: [0xffaa8e, 0xe7554c] },
  { id: 'ball-lime', slot: 'ball', name: 'توپ لیمویی', price: 65, season: 1, base: 0xd8ed55, spot: 0x284b3a, pattern: 'spots', swatch: [0xe9f88a, 0x6c9a42] },
  { id: 'ball-coral', slot: 'ball', name: 'توپ مرجانی', price: 68, season: 1, base: 0xf17461, spot: 0xfff0d2, pattern: 'bands', swatch: [0xffa080, 0xd84c55] },

  { id: 'hair-braids', slot: 'hair', name: 'دو بافت', price: 68, season: 2, style: 'braids', color: 0x493124, swatch: [0x72523b, 0x352319] },
  { id: 'hair-ponytail', slot: 'hair', name: 'دم‌اسبی', price: 72, season: 2, style: 'ponytail', color: 0x34271e, swatch: [0x614632, 0x2d2119] },
  { id: 'gl-oval-sky', slot: 'glasses', name: 'بیضی آسمانی', price: 62, season: 2, shape: 'oval', frame: 0x2585a9, lens: 0xb4e8f1, lensOpacity: 0.35, swatch: [0x5cc1d5, 0x2585a9] },
  { id: 'gl-sport-coral', slot: 'glasses', name: 'ورزشی مرجانی', price: 66, season: 2, shape: 'sport', frame: 0xe55f55, lens: 0xffd3c1, lensOpacity: 0.38, swatch: [0xffa28c, 0xe55f55] },
  { id: 'kit-forest-hoops', slot: 'kit', name: 'سبز جنگلی', price: 155, season: 2, kit: 0x2d8158, kitStyle: 'hoops', accent: 0xf4e6bb, shorts: 0x245f49, sock: 0xf4e6bb, swatch: [0x2d8158, 0xf4e6bb] },
  { id: 'kit-cream-stripe', slot: 'kit', name: 'کرم و زیتونی', price: 160, season: 2, kit: 0xf5edcf, kitStyle: 'stripes', accent: 0x657c38, shorts: 0x657c38, sock: 0xf5edcf, swatch: [0xf5edcf, 0x657c38] },
  { id: 'shoe-sky', slot: 'shoes', name: 'آبی آسمانی', price: 68, season: 2, color: 0x58b8e7, rough: 0.34, swatch: [0x9cddf5, 0x398bc5] },
  { id: 'shoe-lilac', slot: 'shoes', name: 'یاسی', price: 72, season: 2, color: 0xa879d8, rough: 0.34, swatch: [0xd3b3ef, 0x8550bc] },
  { id: 'ball-mint', slot: 'ball', name: 'توپ نعنایی', price: 88, season: 2, base: 0x54caa4, spot: 0xf5fff2, pattern: 'stars', swatch: [0x9be8c9, 0x2a9979] },
  { id: 'ball-violet', slot: 'ball', name: 'توپ بنفش', price: 92, season: 2, base: 0x8b63c8, spot: 0xffdc75, pattern: 'bands', swatch: [0xb59be7, 0x6543a3] },

  { id: 'hair-warm-quiff', slot: 'hair', name: 'کاکل فندقی', price: 58, season: 3, style: 'quiff', color: 0x795033, swatch: [0xa87647, 0x59351f] },
  { id: 'hair-tight-curls', slot: 'hair', name: 'فرهای فشرده', price: 64, season: 3, style: 'afro', color: 0x241b18, swatch: [0x534038, 0x1e1715] },
  { id: 'gl-square-gold', slot: 'glasses', name: 'مربعی طلایی', price: 78, season: 3, shape: 'square', frame: 0xd6a528, lens: 0xffedb4, lensOpacity: 0.34, swatch: [0xf3cf6c, 0xa77714] },
  { id: 'gl-sun-olive', slot: 'glasses', name: 'آفتابی زیتونی', price: 82, season: 3, shape: 'sun', frame: 0x596a3a, lens: 0x26362a, lensOpacity: 0.88, swatch: [0x89945b, 0x394c2f] },
  { id: 'kit-cream-hoops', slot: 'kit', name: 'کرم حلقه‌ای', price: 175, season: 3, kit: 0xf6efdc, kitStyle: 'hoops', accent: 0x1e446d, shorts: 0x1e446d, sock: 0xf6efdc, swatch: [0xf6efdc, 0x1e446d] },
  { id: 'kit-teal-stripe', slot: 'kit', name: 'فیروزه‌ای راه‌راه', price: 180, season: 3, kit: 0xe9fffb, kitStyle: 'stripes', accent: 0x1aa995, shorts: 0x147d75, sock: 0xe9fffb, swatch: [0x1aa995, 0xe9fffb] },
  { id: 'shoe-cream', slot: 'shoes', name: 'کرم کلاسیک', price: 72, season: 3, color: 0xe8dfc9, rough: 0.4, swatch: [0xfff5dc, 0xc9b98f] },
  { id: 'shoe-teal', slot: 'shoes', name: 'فیروزه‌ای', price: 76, season: 3, color: 0x16a99a, rough: 0.32, swatch: [0x70d9c7, 0x087b75] },
  { id: 'ball-sky-stars', slot: 'ball', name: 'ستارهٔ آسمانی', price: 118, season: 3, base: 0x51b5df, spot: 0xfff4db, pattern: 'stars', swatch: [0x91d8ee, 0x3287b8] },
  { id: 'ball-berry', slot: 'ball', name: 'توپ توتی', price: 122, season: 3, base: 0xb34f77, spot: 0xffdfb7, pattern: 'bands', swatch: [0xe18aa5, 0x873858] },

  { id: 'hair-braids-gold', slot: 'hair', name: 'بافت کاراملی', price: 92, season: 4, style: 'braids', color: 0x9a673a, swatch: [0xc18c55, 0x74451f] },
  { id: 'hair-crop-copper', slot: 'hair', name: 'کوتاه مسی', price: 96, season: 4, style: 'crop', color: 0x9a4b2c, swatch: [0xc8794e, 0x78351f] },
  { id: 'gl-oval-plum', slot: 'glasses', name: 'بیضی آلویی', price: 98, season: 4, shape: 'oval', frame: 0x714889, lens: 0xe6c8f2, lensOpacity: 0.4, swatch: [0xb27ac4, 0x623c79] },
  { id: 'gl-sport-ice', slot: 'glasses', name: 'ورزشی یخی', price: 102, season: 4, shape: 'sport', frame: 0xc7e8ef, lens: 0x4c9fc6, lensOpacity: 0.62, swatch: [0x9ddce7, 0x467e9f] },
  { id: 'kit-violet-hoops', slot: 'kit', name: 'بنفش حلقه‌ای روشن', price: 175, season: 4, kit: 0x583f95, kitStyle: 'hoops', accent: 0xffe8a6, shorts: 0x35266e, sock: 0xffe8a6, swatch: [0x735ac2, 0xffe8a6] },
  { id: 'kit-sunset-stripe', slot: 'kit', name: 'غروب راه‌راه', price: 182, season: 4, kit: 0xffeee1, kitStyle: 'stripes', accent: 0xf06b52, shorts: 0x553a73, sock: 0xffeee1, swatch: [0xf06b52, 0xffc26a] },
  { id: 'shoe-plum', slot: 'shoes', name: 'آلویی', price: 108, season: 4, color: 0x7d4aa8, rough: 0.3, swatch: [0xb47bd2, 0x58327f] },
  { id: 'shoe-sunset', slot: 'shoes', name: 'غروب', price: 112, season: 4, color: 0xe86b52, rough: 0.32, swatch: [0xffad70, 0xce4855] },
  { id: 'ball-plum', slot: 'ball', name: 'توپ آلویی', price: 72, season: 4, base: 0x7046a0, spot: 0xffdc75, pattern: 'stars', swatch: [0xa278c5, 0x4c2d76] },
  { id: 'ball-sunset', slot: 'ball', name: 'توپ غروب', price: 76, season: 4, base: 0xef7758, spot: 0xffedcb, pattern: 'spots', swatch: [0xffad77, 0xd3474e] },

  { id: 'hair-ponytail-chestnut', slot: 'hair', name: 'دم‌اسبی شاه‌بلوطی', price: 102, season: 5, style: 'ponytail', color: 0x6d3f2b, swatch: [0x9a6242, 0x4d2b20] },
  { id: 'hair-afro-honey', slot: 'hair', name: 'فر عسلی', price: 108, season: 5, style: 'afro', color: 0xb17a3d, swatch: [0xe2b463, 0x8a592c] },
  { id: 'gl-square-champ', slot: 'glasses', name: 'قاب قهرمانی', price: 128, season: 5, shape: 'square', frame: 0xb98b27, lens: 0xfff0bd, lensOpacity: 0.32, swatch: [0xf2cf70, 0x90681b] },
  { id: 'gl-star-sky', slot: 'glasses', name: 'ستارهٔ آسمانی', price: 132, season: 5, shape: 'star', frame: 0x48a8d3, lens: 0xe5f8ff, lensOpacity: 0.38, swatch: [0x8bdaf1, 0x3187b4] },
  { id: 'kit-navy-hoops', slot: 'kit', name: 'سرمه‌ای حلقه‌ای', price: 165, season: 5, kit: 0x1d365e, kitStyle: 'hoops', accent: 0xf7d565, shorts: 0x172844, sock: 0xf7d565, swatch: [0x1d365e, 0xf7d565] },
  { id: 'kit-white-stripe', slot: 'kit', name: 'سفید و طلایی', price: 170, season: 5, kit: 0xfff9e8, kitStyle: 'stripes', accent: 0xd5a82c, shorts: 0x304d79, sock: 0xfff9e8, swatch: [0xfff9e8, 0xd5a82c] },
  { id: 'shoe-champagne', slot: 'shoes', name: 'شامپاینی', price: 88, season: 5, color: 0xd6bc8c, metal: 0.25, rough: 0.34, swatch: [0xf0dfb5, 0xb89a63] },
  { id: 'shoe-royal', slot: 'shoes', name: 'آبی سلطنتی', price: 92, season: 5, color: 0x3159c9, rough: 0.3, swatch: [0x7595ff, 0x243b9a] },
  { id: 'ball-champ-stars', slot: 'ball', name: 'ستارهٔ قهرمان', price: 148, season: 5, base: 0x3159c9, spot: 0xffd34e, pattern: 'stars', swatch: [0x7595ff, 0xffd34e] },
  { id: 'ball-pearl', slot: 'ball', name: 'توپ مرواریدی', price: 152, season: 5, base: 0xf3eee2, spot: 0x6f7e91, pattern: 'bands', swatch: [0xfff9ec, 0x71849b] },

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
