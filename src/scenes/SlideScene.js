// Jigsaw: the sliding puzzle, with the portrait drawn from the same colours
// the kid is built from so the picture is always the player's own player.

import * as THREE from 'three';
import { Scene } from '../scene.js';
import { CHARACTERS, state, fa, addCoins, addXp, setRecord, save } from '../state.js';
import { clearHUD } from '../hud.js';
import { el, roundButton, soundButton, sheet, toast, PALETTE } from '../ui.js';
import { haptic } from '../haptics.js';
import { sfx } from '../audio.js';
import { recordDaily } from '../dailies.js';
import { checkMedals } from '../achievements.js';
import { recordGameTime, GAME_TIME_LIMIT_MESSAGE } from '../parentReport.js';
import { LockerScene } from './LockerScene.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexColor(value) {
  return '#' + value.toString(16).padStart(6, '0');
}

/// A flat portrait of the kid, in the same colours as his 3D self.
function portraitDataUrl(look) {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#a9e2f5');
  sky.addColorStop(0.62, '#c9ecdb');
  sky.addColorStop(1, '#7cc98c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 214, 92, .85)';
  ctx.beginPath();
  ctx.arc(size * 0.82, size * 0.16, size * 0.085, 0, Math.PI * 2);
  ctx.fill();

  // shirt
  ctx.fillStyle = hexColor(look.kit);
  roundRect(ctx, size * 0.14, size * 0.64, size * 0.72, size * 0.5, size * 0.12);
  ctx.fill();

  if (look.kitStyle === 'stripes') {
    ctx.save();
    roundRect(ctx, size * 0.14, size * 0.64, size * 0.72, size * 0.5, size * 0.12);
    ctx.clip();
    ctx.fillStyle = hexColor(look.accent);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(size * (0.16 + i * 0.15), size * 0.64, size * 0.07, size * 0.5);
    }
    ctx.restore();
  }

  ctx.fillStyle = hexColor(look.accent);
  roundRect(ctx, size * 0.38, size * 0.62, size * 0.24, size * 0.05, size * 0.02);
  ctx.fill();

  // head and ears
  ctx.fillStyle = hexColor(look.skin);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.44, size * 0.235, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(size * (0.5 + side * 0.235), size * 0.46, size * 0.035, size * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // hair
  ctx.fillStyle = hexColor(look.hair);
  if (look.hairStyle === 'curly') {
    for (let i = 0; i < 12; i++) {
      const angle = Math.PI * (1.02 + i * 0.082);
      ctx.beginPath();
      ctx.arc(
        size * 0.5 + Math.cos(angle) * size * 0.2,
        size * 0.44 + Math.sin(angle) * size * 0.2,
        size * 0.072, 0, Math.PI * 2
      );
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.44, size * 0.245, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(
      size * (look.hairStyle === 'side' ? 0.46 : 0.53), size * 0.28,
      size * 0.21, size * 0.085, look.hairStyle === 'side' ? 0.2 : -0.2, 0, Math.PI * 2
    );
    ctx.fill();
  }

  // face: a white, a coloured iris, a pupil and a catchlight
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(size * (0.5 + side * 0.085), size * 0.45, size * 0.052, size * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hexColor(look.eye ?? 0x4a3423);
    ctx.beginPath();
    ctx.arc(size * (0.5 + side * 0.085), size * 0.45, size * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1512';
    ctx.beginPath();
    ctx.arc(size * (0.5 + side * 0.085), size * 0.45, size * 0.024, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(
      size * (0.5 + side * 0.085) + size * 0.013,
      size * 0.437, size * 0.011, 0, Math.PI * 2
    );
    ctx.fill();
  }

  // eyebrows
  ctx.strokeStyle = hexColor(look.hair);
  ctx.lineWidth = size * 0.014;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(size * (0.5 + side * 0.085), size * 0.402, size * 0.038, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(231, 154, 149, .8)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(size * (0.5 + side * 0.155), size * 0.52, size * 0.04, size * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#7c3a2c';
  ctx.lineWidth = size * 0.018;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.07, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  return canvas.toDataURL();
}

export class SlideScene extends Scene {
  create() {
    this.root.background = new THREE.Color('#fdf1d8');
    this.board = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    this.moves = 0;
    this.playing = false;
    this.portrait = portraitDataUrl(CHARACTERS[state.char].look);
    this.buildHud();
    this.render();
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
      el('h2', 'rk-game-title', 'جورچین ستاره'),
      soundButton()
    );

    this.movesText = el('span', 'rk-game-record', '۰ حرکت');
    const info = el('div', 'rk-stats-row');
    info.append(this.movesText);

    this.boardEl = el('div', 'rk-slide-board');

    const actions = el('div', 'rk-inline');
    const shuffle = el('button', 'rk-primary', 'به‌هم بزن و شروع کن');
    shuffle.type = 'button';
    shuffle.addEventListener('click', () => this.shuffle());
    actions.append(shuffle);

    card.append(head, info, this.boardEl, actions);
    wrap.appendChild(card);
    hud.appendChild(wrap);
  }

  render() {
    this.boardEl.replaceChildren();
    this.board.forEach((piece, index) => {
      const tile = el('button', 'rk-tile');
      tile.type = 'button';
      if (piece === 8) {
        tile.classList.add('empty');
        tile.disabled = true;
        tile.setAttribute('aria-label', 'جای خالی');
      } else {
        const column = piece % 3;
        const row = Math.floor(piece / 3);
        tile.style.backgroundImage = `url(${this.portrait})`;
        tile.style.backgroundPosition = `${column * 50}% ${row * 50}%`;
        tile.setAttribute('aria-label', `قطعه ${fa(piece + 1)}`);
        tile.addEventListener('click', () => this.tap(index));
      }
      this.boardEl.appendChild(tile);
    });
    this.movesText.textContent = `${fa(this.moves)} حرکت`;
  }

  shuffle() {
    this.board = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    let empty = 8;
    for (let step = 0; step < 80; step++) {
      const row = Math.floor(empty / 3);
      const column = empty % 3;
      const options = [];
      if (row > 0) options.push(empty - 3);
      if (row < 2) options.push(empty + 3);
      if (column > 0) options.push(empty - 1);
      if (column < 2) options.push(empty + 1);
      const pick = options[Math.floor(Math.random() * options.length)];
      this.board[empty] = this.board[pick];
      this.board[pick] = 8;
      empty = pick;
    }
    if (this.board.every((value, index) => value === index)) {
      this.shuffle();
      return;
    }
    this.moves = 0;
    this.playing = true;
    haptic('tick');
    sfx('shuffle');
    this.render();
  }

  tap(index) {
    if (!this.playing) return;
    const empty = this.board.indexOf(8);
    const rowGap = Math.abs(Math.floor(empty / 3) - Math.floor(index / 3));
    const columnGap = Math.abs((empty % 3) - (index % 3));
    if (rowGap + columnGap !== 1) return;

    this.board[empty] = this.board[index];
    this.board[index] = 8;
    this.moves += 1;
    haptic('tick');
    sfx('slide');
    this.render();

    if (this.board.every((value, position) => value === position)) this.win();
  }

  win() {
    this.playing = false;
    this.render();
    addCoins(25);
    state.stars += 1;
    setRecord('slide', this.moves);
    addXp(8);
    recordDaily('minigame');
    checkMedals();
    save();
    haptic('impact');
    sfx('win');

    const result = sheet({ title: 'آفرین!' });
    result.body.append(
      el('p', 'rk-sheet-text', `عکس ${CHARACTERS[state.char].short} را با ${fa(this.moves)} حرکت کامل کردی.`),
      el('p', 'rk-reward', '۲۵ سکه و یک ستاره گرفتی')
    );
    const row = el('div', 'rk-inline');
    const again = el('button', 'rk-primary', 'دوباره');
    again.type = 'button';
    again.addEventListener('click', () => {
      result.close();
      this.shuffle();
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
