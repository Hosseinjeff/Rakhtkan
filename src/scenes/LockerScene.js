// The locker room: the kid lives here, and everything the player does to him
// happens in this one room.

import * as THREE from 'three';
import { Scene } from '../scene.js';
import { createKid } from '../kid.js';
import {
  CHARACTERS, SEASONS, state, FOODS, fa, levelInfo, seasonAtLevel,
  addXp, claimDailySleepXp, addCoins, spendCoins,
  changeStat, save, currentOutfit
} from '../state.js';
import { clearHUD } from '../hud.js';
import {
  el, icon, chip, statBar, actionButton, actionBar, topLayer,
  roundButton, soundButton, sheet, toast, pointerToNdc, PALETTE, moodBubble
} from '../ui.js';
import { haptic } from '../haptics.js';
import { sfx } from '../audio.js';
import { dialogueForLevel, speakDialogue, stopDialogue } from '../dialogues.js';
import { SelectScene } from './SelectScene.js';
import { SlideScene } from './SlideScene.js';
import { MemoryScene } from './MemoryScene.js';
import { HeadballScene } from './HeadballScene.js';
import { PenaltyScene } from './PenaltyScene.js';
import { ShopScene } from './ShopScene.js';
import { openFriends } from '../friendsPanel.js';
import { openClub } from '../clubPanel.js';
import { openAccount } from '../accountPanel.js';
import { recordCare } from '../leagues.js';
import { celebrateWaitingPrizes } from '../leaguePanel.js';
import { openStore } from '../storePanel.js';
import { openSponsorPortal } from '../sponsorPanel.js';
import { updateAdScheduler, closeActiveAdBreak } from '../ads.js';
import { loadApprovedSponsorAds, loadSponsorMedia } from '../sponsorAds.js';
import { openParentReport } from '../parentReportPanel.js';
import { isGameTimeLimitReached, GAME_TIME_LIMIT_MESSAGE } from '../parentReport.js';
import { recordDaily, dayKey } from '../dailies.js';
import { openDaily } from '../dailyPanel.js';
import { openStats } from '../statsPanel.js';
import { checkMedals, medalCount, MEDALS } from '../achievements.js';
import { openMedals } from '../medalPanel.js';

const STAT_KEYS = ['hunger', 'clean', 'energy', 'happy'];

export class LockerScene extends Scene {
  create() {
    const camera = this.game.camera;
    camera.fov = 45;
    camera.updateProjectionMatrix();

    this.root.background = new THREE.Color('#dfeede');
    this.root.add(new THREE.HemisphereLight(0xffffff, 0xc4d6c6, 1.35));

    const key = new THREE.DirectionalLight(0xfff3dc, 2.2);
    key.position.set(4.5, 9, 7);
    this.root.add(key);

    const rim = new THREE.DirectionalLight(0xbfdcff, 0.7);
    rim.position.set(-6, 4, -5);
    this.root.add(rim);

    this.season = seasonAtLevel(levelInfo().level);
    this.root.background = new THREE.Color(this.season.colors.wall);
    this.buildRoom();

    this.kid = createKid(CHARACTERS[state.char].look, currentOutfit());
    this.kid.setLevel(levelInfo().level);
    this.kid.setDirt(state.dirt);
    this.kid.play('idle');
    this.root.add(this.kid.root);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.onPointerDown = (event) => this.handleTap(event);
    this.game.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);

    this.showerOn = false;
    this.foam = 0;
    this.training = null;
    this.sleeping = null;
    this.focusChallenge = null;
    this.busy = 0;
    this.saveClock = 0;

    this.onVisibility = () => {
      if (document.hidden) save();
    };
    document.addEventListener('visibilitychange', this.onVisibility);

    this.onKey = (event) => this.handleKey(event);
    window.addEventListener('keydown', this.onKey);

    this.buildHud();
    // After the HUD exists: a league prize earned while away is given now.
    celebrateWaitingPrizes();
    checkMedals();
    this.refresh();
  }

  // ------------------------------------------------------------------ room
  buildRoom() {
    const colors = this.season.colors;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(24, 44),
      new THREE.MeshStandardMaterial({ color: colors.floor, roughness: 0.95 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);

    const mat = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 40),
      new THREE.MeshStandardMaterial({ color: colors.field, roughness: 1 })
    );
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = 0.008;
    this.root.add(mat);

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 18),
      new THREE.MeshStandardMaterial({ color: colors.wall, roughness: 1 })
    );
    wall.position.set(0, 8, -7);
    this.root.add(wall);

    const skirting = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.55, 0.3),
      new THREE.MeshStandardMaterial({ color: colors.trim, roughness: 0.8 })
    );
    skirting.position.set(0, 0.27, -6.85);
    this.root.add(skirting);

    const seasonBand = new THREE.Mesh(
      new THREE.BoxGeometry(40, 0.24, 0.12),
      new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 0.65 })
    );
    seasonBand.position.set(0, 5.45, -6.82);
    this.root.add(seasonBand);

    const lockerBody = new THREE.MeshStandardMaterial({ color: colors.locker, roughness: 0.65 });
    const lockerDoor = new THREE.MeshStandardMaterial({ color: colors.door, roughness: 0.55 });
    const lockerHandle = new THREE.MeshStandardMaterial({
      color: colors.accent, roughness: 0.35, metalness: 0.5
    });

    for (let i = -1; i <= 1; i++) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 3.4, 0.5), lockerBody);
      body.position.set(i * 1.62, 1.7, -6.55);
      this.root.add(body);

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.1, 0.08), lockerDoor);
      door.position.set(i * 1.62, 1.7, -6.27);
      this.root.add(door);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.07), lockerHandle);
      handle.position.set(i * 1.62 + 0.48, 1.7, -6.2);
      this.root.add(handle);
    }

    const ventMaterial = new THREE.MeshStandardMaterial({
      color: colors.trim, roughness: 0.5, metalness: 0.22
    });
    const vents = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.38, 0.035, 0.04), ventMaterial, 15
    );
    const ventMatrix = new THREE.Matrix4();
    let ventIndex = 0;
    for (let locker = -1; locker <= 1; locker++) {
      for (let row = 0; row < 5; row++) {
        ventMatrix.makeTranslation(locker * 1.62, 2.55 - row * 0.11, -6.2);
        vents.setMatrixAt(ventIndex++, ventMatrix);
      }
    }
    vents.instanceMatrix.needsUpdate = true;
    this.root.add(vents);

    this.buildSeasonEquipment();
  }

  buildSeasonEquipment() {
    const accent = this.season.colors.accent;
    const add = (geometry, color, x, y, z) => {
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
      );
      mesh.position.set(x, y, z);
      this.root.add(mesh);
      return mesh;
    };

    if (this.season.id === 'alley') {
      for (let index = 0; index < 3; index++) {
        add(new THREE.ConeGeometry(0.2, 0.62, 12), accent, -3.1 + index * 0.42, 0.31, -5.9);
      }
      return;
    }

    if (this.season.id === 'academy') {
      add(new THREE.BoxGeometry(0.12, 0.55, 0.12), accent, -3.35, 0.28, -5.9);
      add(new THREE.BoxGeometry(0.12, 0.55, 0.12), accent, -2.55, 0.28, -5.9);
      add(new THREE.BoxGeometry(0.92, 0.12, 0.12), 0xffffff, -2.95, 0.53, -5.9);
      return;
    }

    if (this.season.id === 'junior-team') {
      add(new THREE.SphereGeometry(0.4, 18, 14), 0xf4f4ed, 3.15, 0.42, -5.9);
      add(new THREE.BoxGeometry(0.8, 0.12, 0.62), this.season.colors.trim, 3.15, 0.08, -5.9);
      return;
    }

    const x = 3.15;
    add(new THREE.CylinderGeometry(0.48, 0.58, 0.16, 18), accent, x, 0.08, -5.9);
    add(new THREE.CylinderGeometry(0.13, 0.2, 0.34, 14), accent, x, 0.31, -5.9);
    add(new THREE.CylinderGeometry(0.32, 0.19, 0.55, 18), accent, x, 0.74, -5.9);
    add(new THREE.TorusGeometry(0.25, 0.055, 8, 20), accent, x - 0.34, 0.75, -5.9);
    add(new THREE.TorusGeometry(0.25, 0.055, 8, 20), accent, x + 0.34, 0.75, -5.9);
    if (this.season.id === 'star') {
      add(new THREE.OctahedronGeometry(0.34, 0), 0xffed8a, x, 1.35, -5.9);
    }
  }

  // ------------------------------------------------------------------- hud
  buildHud() {
    clearHUD();

    const row = el('div', 'rk-row rk-primary-row');
    this.coinsChip = chip({
      iconName: 'coins', text: '۰', iconColor: PALETTE.sun,
      onPress: () => this.openStoreSheet()
    });

    const levelChip = el('button', 'rk-chip rk-level-chip');
    levelChip.type = 'button';
    levelChip.setAttribute('aria-label', 'دیدن مسیر پیشرفت');
    levelChip.addEventListener('click', () => this.openProgress());
    levelChip.appendChild(icon('star', PALETTE.sun, 18));
    this.levelText = el('span', 'rk-chip-text', 'سطح ۱');
    levelChip.appendChild(this.levelText);
    const xpTrack = el('span', 'rk-xp-track');
    this.xpFill = el('i', 'rk-xp-fill');
    xpTrack.appendChild(this.xpFill);
    levelChip.appendChild(xpTrack);

    row.append(
      this.coinsChip.root,
      levelChip,
      roundButton({
        iconName: 'shopping-bag',
        label: 'فروشگاه',
        tone: '#fff5d6',
        iconColor: '#a97100',
        onPress: () => this.openShop()
      }),
      roundButton({
        iconName: 'gamepad-2',
        label: 'بازی‌ها',
        onPress: () => this.openGames()
      })
    );

    const utilityRow = el('div', 'rk-row rk-utility-row');
    utilityRow.append(
      roundButton({
        iconName: 'calendar-check',
        label: 'چالش روزانه',
        tone: PALETTE.coral,
        iconColor: '#ffffff',
        onPress: () => this.openDailySheet()
      }),
      roundButton({
        iconName: 'shield',
        label: 'کلاب',
        tone: PALETTE.teal,
        iconColor: '#ffffff',
        onPress: () => openClub()
      }),
      roundButton({
        iconName: 'medal',
        label: 'مدال‌ها',
        tone: '#8a5bd6',
        iconColor: '#ffffff',
        onPress: () => this.openMedalSheet()
      }),
      roundButton({
        iconName: 'handshake',
        label: 'دوستان و تیم',
        tone: PALETTE.pink,
        onPress: () => this.openFriendsSheet()
      }),
      roundButton({
        iconName: 'megaphone',
        label: 'حامی بازی شو',
        tone: '#6878d8',
        iconColor: '#ffffff',
        onPress: () => openSponsorPortal()
      }),
      roundButton({
        iconName: 'shield-check',
        label: 'گزارش والدین',
        tone: '#597a63',
        iconColor: '#ffffff',
        onPress: () => openParentReport()
      }),
      roundButton({
        iconName: 'user',
        label: 'حساب آنلاین',
        tone: '#2f6d94',
        iconColor: '#ffffff',
        onPress: () => openAccount()
      }),
      roundButton({
        iconName: 'users',
        label: 'تغییر بازیکن',
        onPress: () => this.game.start(SelectScene)
      }),
      soundButton()
    );

    const bars = el('div', 'rk-bars');
    this.bars = {
      hunger: statBar({ label: 'سیری', color: PALETTE.coral }),
      clean: statBar({ label: 'تمیزی', color: PALETTE.sky }),
      energy: statBar({ label: 'انرژی', color: PALETTE.teal }),
      happy: statBar({ label: 'خوشحالی', color: PALETTE.sun })
    };
    for (const statKey of STAT_KEYS) bars.appendChild(this.bars[statKey].root);

    this.dialogueBubble = moodBubble('روی من بزن تا باهات حرف بزنم!');
    this.dialogueBubble.root.setAttribute('role', 'status');
    this.dialogueBubble.root.setAttribute('aria-live', 'polite');
    const top = topLayer([row, utilityRow, bars, this.dialogueBubble.root]);
    top.classList.add('rk-locker-top');

    this.showerButton = actionButton({
      iconName: 'shower-head', label: 'حمام', tone: PALETTE.sky,
      onPress: () => this.toggleShower()
    });
    this.trainButton = actionButton({
      iconName: 'target', label: this.season.training.short, tone: PALETTE.teal,
      onPress: () => this.toggleTraining()
    });
    this.sleepButton = actionButton({
      iconName: 'moon', label: 'خواب', tone: '#6c7fd8',
      onPress: () => this.startSleep()
    });

    actionBar([
      actionButton({
        iconName: 'utensils', label: 'غذا', tone: PALETTE.coral,
        onPress: () => this.openFood()
      }),
      this.showerButton,
      actionButton({
        iconName: 'sparkles', label: 'تمرکز', tone: PALETTE.pink,
        onPress: () => this.openFocusChallenge()
      }),
      this.trainButton,
      this.sleepButton
    ]);

    this.buildSponsorBanner();
    this.refresh();
  }

  // One small sponsor banner fixed at the very bottom of the locker screen,
  // under the action row so it never covers a game button. It only shows
  // approved sponsor ads, rotates them, and opens no link anywhere.
  buildSponsorBanner() {
    if (state.pro) return;
    this.bannerToken = (this.bannerToken || 0) + 1;
    const token = this.bannerToken;
    const banner = el('div', 'rk-layer rk-sponsor-banner');
    banner.setAttribute('role', 'complementary');
    banner.setAttribute('aria-label', 'تبلیغات حامی بازی');
    banner.append(
      el('span', 'rk-sponsor-banner-tag', 'تبلیغات'),
      el('div', 'rk-sponsor-banner-media'),
      el('span', 'rk-sponsor-banner-title', '')
    );
    document.getElementById('hud').appendChild(banner);
    this.sponsorBanner = banner;
    this.bannerMediaUrl = '';
    this.refreshSponsorBanner(token);
    this.bannerTimer = window.setInterval(() => this.refreshSponsorBanner(token), 45000);
  }

  async refreshSponsorBanner(token) {
    const banner = this.sponsorBanner;
    if (!banner || token !== this.bannerToken || state.pro) return;
    let ads = [];
    try {
      ads = await loadApprovedSponsorAds();
    } catch (error) {
      ads = [];
    }
    if (token !== this.bannerToken || !banner.isConnected || state.pro) return;
    if (!ads.length) {
      banner.remove();
      this.sponsorBanner = null;
      return;
    }
    const ad = ads[Math.floor(Math.random() * ads.length)];
    let mediaUrl = '';
    try {
      mediaUrl = URL.createObjectURL(await loadSponsorMedia(ad.mediaPath));
    } catch (error) {
      return;
    }
    if (token !== this.bannerToken || !banner.isConnected) {
      URL.revokeObjectURL(mediaUrl);
      return;
    }
    if (this.bannerMediaUrl) URL.revokeObjectURL(this.bannerMediaUrl);
    this.bannerMediaUrl = mediaUrl;
    const wrap = banner.querySelector('.rk-sponsor-banner-media');
    wrap.replaceChildren();
    const media = ad.mediaType.startsWith('video/')
      ? el('video', 'rk-sponsor-banner-media-item')
      : el('img', 'rk-sponsor-banner-media-item');
    media.src = mediaUrl;
    media.alt = `${ad.title} — ${ad.sponsorName}`;
    if (media.tagName === 'VIDEO') {
      media.muted = true;
      media.loop = true;
      media.autoplay = true;
      media.playsInline = true;
      media.play().catch(() => {});
    }
    wrap.appendChild(media);
    banner.querySelector('.rk-sponsor-banner-title').textContent = ad.title;
  }

  refresh() {
    this.coinsChip.set(fa(state.coins));
    const info = levelInfo();
    this.levelText.textContent = `سطح ${fa(info.level)}`;
    this.xpFill.style.width = `${Math.round(info.progress * 100)}%`;
    this.kid.setDirt(state.dirt);
    this.refreshBars();
  }

  refreshBars() {
    for (const statKey of STAT_KEYS) this.bars[statKey].set(state.stats[statKey]);
  }

  openProgress() {
    const info = levelInfo();
    const currentSeason = seasonAtLevel(info.level);
    const tray = sheet({ title: 'مسیر پیشرفت' });
    tray.body.classList.add('rk-progress-body');

    const summary = el('div', 'rk-progress-summary');
    const current = el('div', 'rk-progress-current');
    current.append(
      el('strong', '', `سطح ${fa(info.level)} از ${fa(30)}`),
      el('span', 'rk-season-range', currentSeason.name)
    );
    const distance = info.level >= 30
      ? 'به قلهٔ مسیر رسیدی!'
      : `تا سطح بعدی ${fa(Math.max(0, info.need - info.into))} امتیاز تجربه مانده`;
    const track = el('div', 'rk-progress-track');
    const fill = el('i', 'rk-progress-fill');
    fill.style.width = `${Math.round(info.progress * 100)}%`;
    track.appendChild(fill);
    summary.append(current, el('p', 'rk-progress-distance', distance), track);

    const chapters = el('div', 'rk-season-list');
    for (const season of SEASONS) {
      const unlocked = info.level >= season.start;
      const finished = state.completedSeasons.includes(season.id);
      const card = el('section', 'rk-season-card');
      card.classList.toggle('current', season.id === currentSeason.id);
      card.classList.toggle('locked', !unlocked);

      const heading = el('div', 'rk-season-heading');
      heading.append(
        el('h3', 'rk-season-name', season.name),
        el('span', 'rk-season-range', `سطح ${fa(season.start)} تا ${fa(season.end)}`)
      );
      const levels = el('div', 'rk-season-levels');
      for (let level = season.start; level <= season.end; level++) {
        const node = el('span', 'rk-level-node', fa(level));
        node.classList.toggle('done', level < info.level);
        node.classList.toggle('now', level === info.level);
        levels.appendChild(node);
      }

      const rival = unlocked
        ? `${season.rival.name} · ${season.rival.title}`
        : `با رسیدن به سطح ${fa(season.start)} باز می‌شود`;
      const training = unlocked
        ? `${season.training.name} · ${season.training.instruction}`
        : `تمرین تازه در سطح ${fa(season.start)} باز می‌شود`;
      const rewardStatus = finished ? 'گرفته شد' : `در پایان فصل، سطح ${fa(season.end)}`;
      const rivalRow = el('p', 'rk-season-detail');
      rivalRow.append(icon('shield', PALETTE.teal, 17), el('span', '', unlocked ? `رقیب: ${rival}` : `رقیب تازه: ${rival}`));
      const trainingRow = el('p', 'rk-season-detail');
      trainingRow.append(icon('target', PALETTE.coral, 17), el('span', '', unlocked ? `تمرین: ${training}` : training));
      const rewardRow = el('p', 'rk-season-detail reward');
      rewardRow.append(
        icon('gift', '#c78f0b', 17),
        el('span', '', `جایزه: ${season.reward.label} و ${fa(season.reward.coins)} سکه · ${rewardStatus}`)
      );

      card.append(heading, levels, rivalRow, trainingRow, rewardRow);
      chapters.appendChild(card);
    }
    tray.body.append(summary, chapters);
  }

  applyXp(amount, knownResult = null, sourceMessage = '') {
    if (amount > 0) recordCare(amount);
    const result = knownResult || addXp(amount);
    checkMedals();
    if (result.leveledUp) {
      this.kid.setLevel(result.after);
      this.game.resize();
      this.kid.play('happy', 1.4);
      this.busy = 1.4;
      haptic('impact');
      sfx('level');
    }

    const previousSeason = seasonAtLevel(result.before);
    const nextSeason = seasonAtLevel(result.after);
    if (previousSeason.id !== nextSeason.id) {
      this.game.start(LockerScene);
      toast(`فصل ${nextSeason.name} باز شد! رقیب ${nextSeason.rival.name} و تمرین ${nextSeason.training.name} آماده‌اند`);
      return;
    } else if (result.seasonRewards.length) {
      const reward = result.seasonRewards[result.seasonRewards.length - 1];
      toast(`فصل ${reward.name} تمام شد! ${fa(reward.reward.coins)} سکه جایزه گرفتی`);
    } else if (result.leveledUp) {
      toast(`آفرین! به سطح ${fa(result.after)} رسیدی`);
    } else if (sourceMessage) {
      toast(sourceMessage);
    }
    this.refresh();
  }

  // --------------------------------------------------------------- actions
  openShop() {
    if (this.training) this.endTraining(false);
    if (this.showerOn) this.toggleShower();
    save();
    this.game.start(ShopScene);
  }

  openDailySheet() {
    openDaily({ onClose: () => this.refresh() });
  }

  openStoreSheet() {
    openStore({ onClose: () => this.refresh() });
  }

  openMedalSheet() {
    openMedals();
  }

  openFriendsSheet() {
    openFriends({ onPlayTeam: () => this.startMiniGame(HeadballScene, { team: true }) });
  }

  startMiniGame(SceneClass, ...args) {
    if (isGameTimeLimitReached()) {
      toast(GAME_TIME_LIMIT_MESSAGE);
      return false;
    }
    this.game.start(SceneClass, ...args);
    return true;
  }

  openGames() {
    if (isGameTimeLimitReached()) {
      toast(GAME_TIME_LIMIT_MESSAGE);
      return;
    }
    const tray = sheet({ title: 'بازی‌ها' });
    const list = el('div', 'rk-game-list');

    const rowFor = (title, subtitle, record, onPick) => {
      const button = el('button', 'rk-game-row');
      button.type = 'button';
      button.append(el('b', 'rk-game-name', title), el('span', 'rk-game-sub', subtitle));
      if (record !== null) {
        button.appendChild(el('em', 'rk-game-record', `رکورد: ${fa(record)} حرکت`));
      }
      button.addEventListener('click', () => {
        tray.close();
        onPick();
      });
      return button;
    };

    list.append(
      rowFor('جورچین ستاره', `عکس ${CHARACTERS[state.char].short} را کامل کن`, state.records.slide,
        () => this.startMiniGame(SlideScene)),
      rowFor('حافظه فوتبالی', 'شش جفت فوتبالی را پیدا کن', state.records.memory,
        () => this.startMiniGame(MemoryScene)),
      rowFor('مسابقه هدبال', 'یک مسابقه ۶۰ ثانیه‌ای با حریف یا دوستت', null,
        () => this.startMiniGame(HeadballScene)),
      rowFor('ضربه پنالتی', 'پنج شوت بزن و پنج بار دروازه‌بانی کن', null,
        () => this.startMiniGame(PenaltyScene)),
      rowFor('آمار و رکوردها', 'بردها، گل‌ها و ده مسابقهٔ آخر', null, () => openStats()),
      rowFor('مدال‌ها', `${fa(medalCount())} از ${fa(MEDALS.length)} مدال گرفته‌ای`, null,
        () => this.openMedalSheet())
    );
    tray.body.appendChild(list);
  }

  openFood() {
    if (this.sleeping) {
      toast('خوابه، بذار بخوابه');
      return;
    }
    const tray = sheet({ title: 'چی بخوره؟' });
    const grid = el('div', 'rk-food-grid');

    for (const food of FOODS) {
      const button = el('button', 'rk-food');
      button.type = 'button';
      button.append(
        el('span', 'rk-food-emoji', food.emoji),
        el('span', 'rk-food-label', food.label),
        el('span', 'rk-food-price', food.cost === 0 ? 'مجانی' : `${fa(food.cost)} سکه`)
      );
      button.addEventListener('click', () => {
        if (food.cost > 0 && !spendCoins(food.cost)) {
          haptic('tick');
          toast('سکه کم داری! برو جورچین یا حافظه بازی کن');
          return;
        }
        tray.close();
        this.eat(food);
      });
      grid.appendChild(button);
    }
    tray.body.appendChild(grid);
  }

  eat(food) {
    if (this.sleeping) return;
    if (this.training) this.endTraining(false);
    if (this.showerOn) this.toggleShower();

    this.kid.play('eat', 2.6, { color: food.color });
    this.busy = 2.6;
    haptic('tick');
    sfx('eat');

    const wasHungry = state.stats.hunger < 80;
    recordDaily('feed');
    changeStat('hunger', food.hunger);
    changeStat('happy', food.happy);
    changeStat('energy', food.energy);
    if (food.hunger >= 20) state.dirt = Math.min(4, state.dirt + 1);

    // Growing takes real care: stuffing a full tummy earns nothing.
    this.applyXp(wasHungry ? 7 : 0);
  }

  toggleShower() {
    if (this.sleeping) return;
    this.showerOn = !this.showerOn;
    this.kid.setShower(this.showerOn);
    this.showerButton.classList.toggle('on', this.showerOn);

    if (this.showerOn) {
      this.foam = 0.12;
      this.showerStartClean = state.stats.clean;
      this.kid.setFoam(this.foam);
      sfx('bath');
      toast('دوش باز شد. روی بچه بزن تا کف کنه');
    } else {
      const scrubbed = this.foam > 0.15;
      this.foam = 0;
      this.kid.setFoam(0);
      sfx('water');
      if (scrubbed) recordDaily('shower');
      // Only a bath he actually needed counts towards growing up.
      this.applyXp(this.showerStartClean < 85 ? 6 : 0);
    }
    haptic('tick');
    this.refresh();
  }

  scrub() {
    this.kid.play('scrub', 0.7);
    this.foam = Math.min(1, this.foam + 0.24);
    this.kid.setFoam(this.foam);
    changeStat('clean', 7);
    if (state.dirt > 0) state.dirt -= 1;
    haptic('tick');
    sfx('scrub');
    this.refresh();
  }

  openFocusChallenge() {
    if (this.sleeping) {
      toast('خوابه؛ بعد از بیدار شدن تمرکز می‌کنه');
      return;
    }
    if (this.training) this.endTraining(false);
    if (this.showerOn) this.toggleShower();

    let challenge;
    const tray = sheet({
      title: 'تمرین تمرکز',
      onClose: () => {
        if (this.focusChallenge === challenge) this.focusChallenge = null;
      }
    });
    tray.body.classList.add('rk-focus-body');

    const intro = el('p', 'rk-focus-copy', 'نشانگر را وقتی روی ستاره است بزن؛ سه برخورد درست از پنج تلاش!');
    const score = el('div', 'rk-focus-score', '۰ از ۳ ستاره · ۰ از ۵ تلاش');
    const track = el('div', 'rk-focus-track');
    const target = el('span', 'rk-focus-target');
    const marker = el('i', 'rk-focus-marker');
    target.setAttribute('aria-hidden', 'true');
    marker.setAttribute('aria-hidden', 'true');
    track.append(target, marker);

    const hint = el('p', 'rk-focus-hint', state.focusRewardDay === dayKey()
      ? 'جایزهٔ اصلی امروز گرفته شده؛ می‌توانی برای سرگرمی تمرین کنی.'
      : 'جایزهٔ امروز: سکه، تجربه و خوشحالی بیشتر.');
    const button = el('button', 'rk-primary rk-focus-hit', 'شروع چالش');
    button.type = 'button';
    button.addEventListener('click', () => this.pressFocusChallenge());
    tray.body.append(intro, score, track, hint, button);

    challenge = { phase: 'ready', elapsed: 0, attempts: 0, hits: 0, nextAttemptAt: 0, score, marker, hint, button };
    this.focusChallenge = challenge;
  }

  startFocusChallenge(challenge) {
    challenge.phase = 'playing';
    challenge.elapsed = 0;
    challenge.attempts = 0;
    challenge.hits = 0;
    challenge.nextAttemptAt = 0;
    challenge.marker.style.left = '5%';
    challenge.score.textContent = '۰ از ۳ ستاره · ۰ از ۵ تلاش';
    challenge.hint.textContent = 'وقتی نشانگر از ستاره می‌گذرد، بزن!';
    challenge.button.textContent = 'بزن!';
    sfx('focusStart');
  }

  focusMarkerPosition(elapsed) {
    const cycle = (elapsed % 2.2) / 2.2;
    return cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
  }

  pressFocusChallenge() {
    const challenge = this.focusChallenge;
    if (!challenge) return;
    if (challenge.phase !== 'playing') {
      this.startFocusChallenge(challenge);
      return;
    }
    if (challenge.elapsed < challenge.nextAttemptAt) return;

    challenge.attempts += 1;
    const position = this.focusMarkerPosition(challenge.elapsed);
    const hit = position >= 0.41 && position <= 0.59;
    if (hit) {
      challenge.hits += 1;
      challenge.hint.textContent = 'آفرین! ستاره را گرفتی.';
      haptic('tick');
      sfx('focusHit');
    } else {
      challenge.hint.textContent = 'نزدیک بود؛ صبر کن تا نشانگر دوباره برسد.';
      haptic('tick');
      sfx('focusMiss');
    }
    challenge.nextAttemptAt = challenge.elapsed + 0.42;
    challenge.score.textContent = `${fa(challenge.hits)} از ۳ ستاره · ${fa(challenge.attempts)} از ۵ تلاش`;

    if (challenge.hits >= 3) this.finishFocusChallenge(challenge, true);
    else if (challenge.attempts >= 5) this.finishFocusChallenge(challenge, false);
  }

  updateFocusChallenge(dt) {
    const challenge = this.focusChallenge;
    if (!challenge || challenge.phase !== 'playing') return;
    challenge.elapsed += dt;
    const position = this.focusMarkerPosition(challenge.elapsed);
    challenge.marker.style.left = `${(5 + position * 90).toFixed(1)}%`;
    if (challenge.elapsed >= 18) this.finishFocusChallenge(challenge, false);
  }

  finishFocusChallenge(challenge, success) {
    challenge.phase = success ? 'won' : 'lost';
    challenge.button.textContent = 'دوباره تمرین کن';

    if (!success) {
      challenge.hint.textContent = 'این بار نشد؛ دوباره امتحان کن، ضرری ندارد.';
      sfx('tap');
      return;
    }

    challenge.hint.textContent = 'تمرکز قهرمانی! حالا آمادهٔ مسابقه‌ای.';
    recordDaily('focus');
    this.kid.play('happy', 1.4);
    this.busy = 1.4;

    if (state.focusRewardDay !== dayKey()) {
      state.focusRewardDay = dayKey();
      changeStat('happy', 8);
      addCoins(4);
      this.applyXp(5);
      haptic('impact');
      sfx('focusWin');
      sfx('coin');
      toast('تمرکز عالی! ۴ سکه و ۵ تجربه گرفتی');
    } else {
      toast('آفرین! جایزهٔ اصلی امروز را قبلاً گرفتی');
    }
    this.refresh();
  }

  toggleTraining() {
    if (this.training) {
      this.endTraining(false);
      return;
    }
    if (this.sleeping) return;
    if (state.stats.energy < 15) {
      toast('خسته‌ست! اول بذار بخوابه یا غذا بخوره');
      haptic('tick');
      return;
    }
    if (this.showerOn) this.toggleShower();

    const drill = this.season.training;
    this.training = { left: drill.reps, timer: drill.seconds, scored: 0, drill };
    this.kid.play('train');
    this.kid.kick();
    this.trainButton.classList.add('on');
    haptic('tick');
    sfx('training');
    toast(`${drill.name}: ${drill.instruction} · ${fa(drill.reps)} ضربه`);
  }

  kickBall() {
    if (!this.training) return;
    this.training.left -= 1;
    this.training.scored += 1;
    this.kid.kick();
    changeStat('energy', -0.6);
    haptic('impact');
    sfx('trainingHit');
    if (this.training.left <= 0) this.endTraining(true);
  }

  endTraining(complete) {
    if (!this.training) return;
    const { scored, drill } = this.training;
    this.training = null;
    this.trainButton.classList.remove('on');
    this.kid.play('idle');

    state.dirt = Math.min(4, state.dirt + 2);
    changeStat('energy', -8);
    changeStat('happy', complete ? 9 : 3);

    if (complete) {
      addCoins(drill.coins);
      recordDaily('train');
      haptic('impact');
      sfx('coin');
      toast(`آفرین! ${fa(scored)} بار ${drill.name} انجام دادی. کثیف شدی، برو حموم`);
      this.applyXp(drill.xp);
    } else {
      toast('تمرین نصفه موند');
      this.applyXp(Math.max(2, Math.round(drill.xp * 0.3)));
    }
    this.refresh();
  }

  startSleep() {
    if (this.sleeping) {
      this.wakeUp(state.stats.energy > 96);
      return;
    }
    if (this.training) this.endTraining(false);
    if (this.showerOn) this.toggleShower();

    this.sleeping = { t: 0 };
    this.kid.play('sleep');
    this.sleepButton.classList.add('on');
    haptic('tick');
    sfx('sleep');
    toast('خوابید… انرژی برمی‌گرده');
  }

  wakeUp(rested) {
    if (!this.sleeping) return;
    this.sleeping = null;
    this.sleepButton.classList.remove('on');
    this.kid.play('wake', 1.6);
    this.busy = 1.6;
    changeStat('hunger', -5);
    haptic('tick');
    sfx('wake');

    if (rested) {
      const result = claimDailySleepXp();
      if (result) {
        recordCare(50);
        this.applyXp(0, result, `خواب شبانه کامل شد؛ ${fa(50)} امتیاز پیشرفت گرفتی`);
      } else toast('پاداش خواب امروز رو گرفتی؛ فردا دوباره بخواب');
    } else {
      toast('بیدار شد؛ خواب کامل امتیاز پیشرفت دارد');
    }
  }

  // ---------------------------------------------------------------- input
  handleTap(event) {
    const ndc = pointerToNdc(event, this.game.renderer);
    this.pointer.set(ndc.x, ndc.y);
    this.raycaster.setFromCamera(this.pointer, this.game.camera);
    if (this.raycaster.intersectObject(this.kid.root, true).length === 0) return;
    this.tapKid();
  }

  tapKid() {
    const level = levelInfo().level;
    const dialogue = dialogueForLevel(level);
    this.dialogueBubble?.set(dialogue);
    speakDialogue(dialogue, level);
    if (this.sleeping) {
      this.wakeUp(state.stats.energy > 96);
      return;
    }
    if (this.training) {
      this.kickBall();
      return;
    }
    if (this.showerOn) {
      this.scrub();
      return;
    }
    if (this.busy > 0) return;
    this.kid.play('happy', 1.1);
    this.busy = 1.1;
    haptic('tick');
    sfx('giggle');
  }

  handleKey(event) {
    if (event.repeat) return;
    if (document.querySelector('.rk-ad-overlay')) {
      event.preventDefault();
      return;
    }
    const open = document.querySelector('.rk-sheet');
    if (event.code === 'Escape') {
      open?.querySelector('.rk-sheet-close')?.click();
      return;
    }
    if (open) {
      if (this.focusChallenge && ['Space', 'Enter', 'KeyW'].includes(event.code)) {
        event.preventDefault();
        this.pressFocusChallenge();
      }
      return;
    }

    const actions = {
      Space: () => this.tapKid(),
      KeyF: () => this.openFood(),
      KeyB: () => this.toggleShower(),
      KeyW: () => this.openFocusChallenge(),
      KeyT: () => this.toggleTraining(),
      KeyZ: () => this.startSleep(),
      KeyG: () => this.openGames(),
      KeyS: () => this.openShop(),
      KeyP: () => this.openProgress(),
      KeyU: () => this.openFriendsSheet(),
      KeyC: () => openClub(),
      KeyO: () => this.openStoreSheet(),
      KeyA: () => openSponsorPortal(),
      KeyN: () => openAccount(),
      KeyD: () => this.openDailySheet(),
      KeyM: () => this.openMedalSheet()
    };
    const action = actions[event.code];
    if (!action) return;
    event.preventDefault();
    action();
  }

  // ----------------------------------------------------------------- loop
  update(dt) {
    this.kid.update(dt);
    this.updateFocusChallenge(dt);

    if (this.busy > 0) {
      this.busy -= dt;
      if (this.busy <= 0) {
        if (this.sleeping) this.kid.play('sleep');
        else if (this.training) this.kid.play('train');
        else this.kid.play(this.showerOn ? 'bath' : 'idle');
      }
    }

    if (this.showerOn) {
      changeStat('clean', dt * 4.5);
      if (this.foam < 1) {
        this.foam = Math.min(1, this.foam + dt * 0.1);
        this.kid.setFoam(this.foam);
      }
    }

    if (this.training) {
      this.training.timer -= dt;
      changeStat('energy', -dt * 1.4);
      if (this.training.timer <= 0) this.endTraining(false);
    }

    if (this.sleeping) {
      this.sleeping.t += dt;
      // A proper sleep takes a while: at least six seconds, longer when he
      // was really tired. Waking early (tap) still works but is worth less.
      changeStat('energy', dt * 5);
      if (state.stats.energy >= 100 && this.sleeping.t > 6) this.wakeUp(true);
    }

    // Time passes slowly: about an hour and a half from full to empty, so a
    // child who plays for a few minutes never sees him starve.
    if (!this.sleeping) {
      changeStat('hunger', -dt * 0.011);
      changeStat('clean', -dt * 0.007);
      changeStat('energy', -dt * 0.006);
      const average = (state.stats.hunger + state.stats.clean + state.stats.energy) / 3;
      changeStat('happy', dt * (average > 55 ? 0.01 : -0.03));
      this.dirtClock = (this.dirtClock || 0) + dt;
      if (this.dirtClock > 40) {
        this.dirtClock = 0;
        if (state.stats.clean < 45 && state.dirt < 3) {
          state.dirt += 1;
          this.kid.setDirt(state.dirt);
        }
      }
    }

    this.refreshBars();
    updateAdScheduler(dt,
      !this.sleeping
      && !this.training
      && !this.showerOn
      && !this.focusChallenge
      && this.busy <= 0
      && !document.querySelector('.rk-sheet')
    );

    this.saveClock += dt;
    if (this.saveClock > 2) {
      this.saveClock = 0;
      save();
    }
  }

  resize(width, height) {
    const camera = this.game.camera;
    const aspect = Math.max(width / height, 0.2);
    const scale = 0.8 + Math.min(levelInfo().level, 30) * 0.0125;
    const top = 4.8 * scale;

    // Headroom for the stat bars above and the action row below, and enough
    // width that a tall phone still shows his whole head once he has grown.
    const halfHeight = (top + 2.3) / 2;
    const halfWidth = 0.95 * scale + 0.35;
    const halfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hudTop = height < 560 ? 148 : (aspect < 0.85 ? 190 : 176);
    const hudBottom = height < 560 ? 94 : 160;
    const availableHeight = Math.max(height * 0.35, height - hudTop - hudBottom);
    const characterHeight = height * top / (top + 2.3);
    const minimumMargin = height < 560 ? 1.55 : (width < 600 && aspect < 0.85 ? 1.42 : 1.12);
    const frameMargin = Math.max(minimumMargin, characterHeight / availableHeight * 1.08);
    const distance = Math.max(halfHeight, halfWidth / aspect) / Math.tan(halfFov) * frameMargin;

    const center = (top - 0.1) / 2 + 0.18;
    camera.position.set(0, center + 1.15, distance);
    camera.lookAt(0, center + 0.15, 0);
  }

  dispose() {
    closeActiveAdBreak();
    stopDialogue();
    this.bannerToken = (this.bannerToken || 0) + 1;
    if (this.bannerTimer) window.clearInterval(this.bannerTimer);
    this.bannerTimer = 0;
    if (this.bannerMediaUrl) URL.revokeObjectURL(this.bannerMediaUrl);
    this.bannerMediaUrl = '';
    this.sponsorBanner?.remove();
    this.sponsorBanner = null;
    save();
    this.game.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('keydown', this.onKey);
    if (this.showerOn) this.kid.setShower(false);
    clearHUD();
  }
}
