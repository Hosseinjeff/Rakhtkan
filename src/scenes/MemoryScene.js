// Memory: twelve cards, six football pairs.

import * as THREE from 'three';
import { Scene } from '../scene.js';
import { state, fa, addCoins, addXp, setRecord, save } from '../state.js';
import { clearHUD } from '../hud.js';
import { el, roundButton, soundButton, sheet, toast } from '../ui.js';
import { haptic } from '../haptics.js';
import { sfx } from '../audio.js';
import { recordDaily } from '../dailies.js';
import { checkMedals } from '../achievements.js';
import { recordGameTime, GAME_TIME_LIMIT_MESSAGE } from '../parentReport.js';
import { LockerScene } from './LockerScene.js';

const FACES = ['⚽', '🏆', '🥅', '👟', '🧤', '🎽'];

export class MemoryScene extends Scene {
  create() {
    this.root.background = new THREE.Color('#e7f4ff');
    this.first = null;
    this.lock = false;
    this.moves = 0;
    this.pairs = 0;
    this.buildHud();
    this.deal();
  }

  buildHud() {
    clearHUD();
    const hud = document.getElementById('hud');

    const wrap = el('div', 'rk-layer rk-game');
    const card = el('div', 'rk-game-card');

    const head = el('div', 'rk-game-head');
    head.append(
      roundButton({
        iconName: 'arrow-right', label: 'برگشت',
        onPress: () => this.game.start(LockerScene)
      }),
      el('h2', 'rk-game-title', 'حافظه فوتبالی'),
      soundButton()
    );

    this.infoText = el('div', 'rk-stats-row', '۰ حرکت · ۰ از ۶ جفت');
    this.boardEl = el('div', 'rk-mem-board');

    card.append(head, this.infoText, this.boardEl);
    wrap.appendChild(card);
    hud.appendChild(wrap);
  }

  deal() {
    const deck = [...FACES, ...FACES].map((face, index) => ({ face, key: index }));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    this.first = null;
    this.lock = false;
    this.moves = 0;
    this.pairs = 0;
    this.updateInfo();
    this.boardEl.replaceChildren();

    deck.forEach((entry) => {
      const button = el('button', 'rk-mem-card');
      button.type = 'button';
      button.setAttribute('aria-label', 'کارت حافظه');

      const inner = el('span', 'rk-mem-inner');
      const back = el('span', 'rk-mem-face rk-mem-back', '⚽');
      const front = el('span', 'rk-mem-face rk-mem-front', entry.face);
      inner.append(back, front);
      button.appendChild(inner);

      button.addEventListener('click', () => this.flip(button, entry.face));
      this.boardEl.appendChild(button);
    });
  }

  updateInfo() {
    this.infoText.textContent = `${fa(this.moves)} حرکت · ${fa(this.pairs)} از ۶ جفت`;
  }

  flip(button, face) {
    if (this.lock || button.classList.contains('flipped')) return;
    button.classList.add('flipped');
    haptic('tick');
    sfx('flip');

    if (!this.first) {
      this.first = { button, face };
      return;
    }

    this.moves += 1;
    const first = this.first;
    this.first = null;

    if (first.face === face) {
      first.button.classList.add('matched');
      button.classList.add('matched');
      this.pairs += 1;
      haptic('tick');
      sfx('match');
      this.updateInfo();
      if (this.pairs === FACES.length) this.win();
      return;
    }

    this.lock = true;
    this.updateInfo();
    setTimeout(() => {
      first.button.classList.remove('flipped');
      button.classList.remove('flipped');
      this.lock = false;
    }, 780);
  }

  win() {
    addCoins(25);
    state.stars += 1;
    setRecord('memory', this.moves);
    addXp(6);
    recordDaily('minigame');
    checkMedals();
    save();
    haptic('impact');
    sfx('win');

    const result = sheet({ title: 'حافظه‌ت عالیه!' });
    result.body.append(
      el('p', 'rk-sheet-text', `هر شش جفت را با ${fa(this.moves)} حرکت پیدا کردی.`),
      el('p', 'rk-reward', '۲۵ سکه و یک ستاره گرفتی')
    );
    const row = el('div', 'rk-inline');
    const again = el('button', 'rk-primary', 'دوباره');
    again.type = 'button';
    again.addEventListener('click', () => {
      result.close();
      this.deal();
    });
    const back = el('button', 'rk-secondary', 'برگشت به رختکن');
    back.type = 'button';
    back.addEventListener('click', () => {
      result.close();
      this.game.start(LockerScene);
    });
    row.append(again, back);
    result.body.appendChild(row);
    toast('۲۵ سکه گرفتی!');
  }

  update(dt) {
    if (recordGameTime(dt)) {
      this.game.start(LockerScene);
      toast(GAME_TIME_LIMIT_MESSAGE);
    }
  }

  resize() {}

  dispose() {
    save();
    clearHUD();
  }
}
