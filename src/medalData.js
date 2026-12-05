// The medals the kid can earn: what each is for, its icon, its coin prize and
// the test that says it is earned. Pure data — achievements.js reads the game
// and hands each test the facts it needs.

export const MEDALS = [
  { id: 'first-goal', icon: 'goal', color: '#43a047', coins: 10, name: 'اولین گل',
    text: 'در مسابقه هدبال اولین گلت را بزن', test: (f) => f.goals >= 1 },
  { id: 'first-win', icon: 'trophy', color: '#f0b81f', coins: 15, name: 'اولین برد',
    text: 'یک مسابقه هدبال را ببر', test: (f) => f.wins >= 1 },
  { id: 'win-10', icon: 'medal', color: '#e0a100', coins: 50, name: 'ده برد هدبال',
    text: 'ده مسابقه هدبال را ببر', test: (f) => f.wins >= 10 },
  { id: 'goals-25', icon: 'target', color: '#ff6b4a', coins: 30, name: 'گلزن کوچولو',
    text: 'در مجموع ۲۵ گل بزن', test: (f) => f.goals >= 25 },
  { id: 'matches-20', icon: 'swords', color: '#8a5bd6', coins: 30, name: 'بازیکن پرانرژی',
    text: 'بیست مسابقه هدبال بازی کن', test: (f) => f.matches >= 20 },
  { id: 'level-5', icon: 'star', color: '#2fa8e0', coins: 20, name: 'سطح پنج',
    text: 'به سطح ۵ برسی', test: (f) => f.level >= 5 },
  { id: 'level-10', icon: 'rocket', color: '#ff8fb2', coins: 40, name: 'سطح ده',
    text: 'به سطح ۱۰ برسی', test: (f) => f.level >= 10 },
  { id: 'level-20', icon: 'flame', color: '#ff6b4a', coins: 80, name: 'سطح بیست',
    text: 'به سطح ۲۰ برسی', test: (f) => f.level >= 20 },
  { id: 'season-1', icon: 'sparkles', color: '#0fb5a3', coins: 40, name: 'پایان یک فصل',
    text: 'یک فصل مسیر را تمام کن', test: (f) => f.seasons >= 1 },
  { id: 'first-buy', icon: 'shopping-bag', color: '#ffc53d', coins: 15, name: 'اولین خرید',
    text: 'اولین آیتم را از فروشگاه بخر', test: (f) => f.owned >= 1 },
  { id: 'stylish', icon: 'shirt', color: '#2fa8e0', coins: 30, name: 'خوش‌لباس',
    text: 'پنج آیتم ظاهر داشته باش', test: (f) => f.owned >= 5 },
  { id: 'club', icon: 'shield', color: '#0fb5a3', coins: 20, name: 'عضو کلاب',
    text: 'به یک کلاب بپیوند', test: (f) => f.club },
  { id: 'friend', icon: 'handshake', color: '#ff8fb2', coins: 15, name: 'دوست تازه',
    text: 'یک دوست اضافه کن', test: (f) => f.friends >= 1 },
  { id: 'care-3', icon: 'heart', color: '#e5484d', coins: 15, name: 'سه روز مراقبت',
    text: 'سه روز پشت‌سرهم از بچه مراقبت کن', test: (f) => f.care >= 3 },
  { id: 'care-7', icon: 'calendar-check', color: '#43a047', coins: 60, name: 'هفت روز مراقبت',
    text: 'هفت روز پشت‌سرهم از بچه مراقبت کن', test: (f) => f.care >= 7 },
  { id: 'puzzler', icon: 'puzzle', color: '#8a5bd6', coins: 15, name: 'جورچین‌باز',
    text: 'یک جورچین ستاره را کامل کن', test: (f) => f.slide },
  { id: 'memory', icon: 'layout-grid', color: '#2fa8e0', coins: 15, name: 'حافظه طلایی',
    text: 'یک بازی حافظه فوتبالی را تمام کن', test: (f) => f.memory },
  { id: 'chest', icon: 'gift', color: '#c78f0b', coins: 25, name: 'صندوق‌باز',
    text: 'صندوق جایزهٔ روزانه را باز کن', test: (f) => f.chest }
];

export const MEDAL_IDS = MEDALS.map((medal) => medal.id);
