// The shop: the kid stands in the top half, turning gently, and whatever the
// player taps is put on him live before it is bought. The panel below sells
// hair, glasses, kits, shoes and balls; anything already owned is worn with
// one tap and can be swapped for another (or taken off) as often as wanted.

import * as THREE from 'three';
import { Scene } from '../scene.js';
import { createKid } from '../kid.js';
import { TABS, SLOT_LABEL, itemById, itemsForSlot, resolveOutfit } from '../items.js';
import {
  CHARACTERS, state, fa, levelInfo, seasonAtLevel, buyItem, equipItem, ownsItem, save
} from '../state.js';
import { clearHUD } from '../hud.js';
import { el, icon, chip, roundButton, soundButton, toast, PALETTE } from '../ui.js';
import { haptic } from '../haptics.js';
import { sfx } from '../audio.js';
import { checkMedals } from '../achievements.js';
import { LockerScene } from './LockerScene.js';

function hex(value) {
  return '#' + value.toString(16).padStart(6, '0');
}

function swatchStyle(colors) {
  const [a, b] = colors;
  return `linear-gradient(135deg, ${hex(a)} 50%, ${hex(b ?? a)} 50%)`;
}

/// What the kid wears when a slot is empty, shown on the "own look" card.
function defaultSwatch(slot, look) {
  switch (slot) {
    case 'hair': return [look.hair, look.hair];
    case 'kit': return [look.kit, look.shorts];
    case 'shoes': return [look.shoe, look.shoe];
    case 'ball': return [0xfdfdfd, 0x222833];
    default: return null;
  }
}

export class ShopScene extends Scene {
  create() {
    const camera = this.game.camera;
    camera.fov = 45;
    camera.updateProjectionMatrix();

    this.season = seasonAtLevel(levelInfo().level);
    this.root.background = new THREE.Color(hex(this.season.colors.shop));
    this.root.add(new THREE.HemisphereLight(0xffffff, 0xd9c7a4, 1.4));
    const key = new THREE.DirectionalLight(0xfff3dc, 2.2);
    key.position.set(4.5, 9, 7);
    this.root.add(key);
    const rim = new THREE.DirectionalLight(0xbfdcff, 0.6);
    rim.position.set(-6, 4, -5);
    this.root.add(rim);

    this.buildBackdrop();

    this.look = CHARACTERS[state.char].look;
    this.pending = null;
    this.tab = TABS[0];
    this.time = 0;
    this.happyLeft = 0;

    this.kid = createKid(this.look, this.effectiveOutfit());
    this.kid.setLevel(levelInfo().level);
    this.kid.setDirt(state.dirt);
    this.kid.play('idle');
    this.root.add(this.kid.root);

    this.onKey = (event) => this.handleKey(event);
    window.addEventListener('keydown', this.onKey);

    this.buildHud();
    this.selectTab(this.tab);
  }

  buildBackdrop() {
    const colors = this.season.colors;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(24, 44),
      new THREE.MeshStandardMaterial({ color: colors.floor, roughness: 0.95 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.root.add(floor);

    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.4, 0.22, 40),
      new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 0.7 })
    );
    podium.position.y = 0.11;
    this.root.add(podium);

    const podiumRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.08, 0.035, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
    );
    podiumRim.rotation.x = Math.PI / 2;
    podiumRim.position.y = 0.225;
    this.root.add(podiumRim);

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 18),
      new THREE.MeshStandardMaterial({ color: colors.wall, roughness: 1 })
    );
    wall.position.set(0, 8, -7);
    this.root.add(wall);

    const stripe = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 1.4),
      new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 1 })
    );
    stripe.position.set(0, 5.4, -6.98);
    this.root.add(stripe);
  }

  // ------------------------------------------------------------------- hud
  buildHud() {
    clearHUD();
    const hud = document.getElementById('hud');

    const top = el('div', 'rk-layer rk-shop-top');
    this.coinsChip = chip({ iconName: 'coins', text: fa(state.coins), iconColor: PALETTE.sun });
    top.append(
      roundButton({
        iconName: 'arrow-right', label: 'برگشت به رختکن',
        onPress: () => this.leave()
      }),
      el('h2', 'rk-shop-title', `فروشگاه · ${this.season.name}`),
      this.coinsChip.root,
      soundButton()
    );
    hud.appendChild(top);

    const panel = el('div', 'rk-layer rk-shop');

    this.tabsEl = el('div', 'rk-tabs');
    this.tabButtons = TABS.map((tab) => {
      const button = el('button', 'rk-tab');
      button.type = 'button';
      button.setAttribute('aria-label', tab.label);
      button.append(icon(tab.icon, PALETTE.ink, 22), el('span', 'rk-tab-label', tab.label));
      button.addEventListener('click', () => this.selectTab(tab));
      this.tabsEl.appendChild(button);
      return button;
    });

    this.gridEl = el('div', 'rk-shop-scroll');

    this.buyBar = el('div', 'rk-buybar');
    this.buyText = el('div', 'rk-buy-text');
    this.buyButton = el('button', 'rk-primary rk-buy-button', 'بخر');
    this.buyButton.type = 'button';
    this.buyButton.addEventListener('click', () => this.buy());
    this.buyBar.append(this.buyText, this.buyButton);

    panel.append(this.tabsEl, this.gridEl, this.buyBar);
    hud.appendChild(panel);
  }

  selectTab(tab) {
    this.tab = tab;
    this.tabButtons.forEach((button, index) => {
      button.classList.toggle('on', TABS[index] === tab);
    });
    this.applyTabPose();
    this.renderItems();
    this.renderBuyBar();
  }

  /// The ball and the shoes are easiest to judge in motion, so that tab has
  /// him juggling; every other tab has him standing and looking around.
  applyTabPose() {
    if (this.tab.id === 'gear') this.kid.play('train');
    else this.kid.play('idle');
  }

  renderItems() {
    this.gridEl.replaceChildren();
    const seasonNumber = Math.floor((levelInfo().level - 1) / 6) + 1;

    for (const slot of this.tab.slots) {
      if (this.tab.slots.length > 1) {
        this.gridEl.appendChild(el('h3', 'rk-shop-heading', SLOT_LABEL[slot]));
      }
      const grid = el('div', 'rk-shop-grid');
      grid.appendChild(this.ownLookCard(slot));
      const seasonalItems = itemsForSlot(slot).filter(
        (item) => item.season === seasonNumber || ownsItem(item.id)
      );
      for (const item of seasonalItems) grid.appendChild(this.itemCard(item));
      this.gridEl.appendChild(grid);
    }
  }

  ownLookCard(slot) {
    const card = el('button', 'rk-item');
    card.type = 'button';
    card.setAttribute('aria-label', `${SLOT_LABEL[slot]} اصلی`);

    const colors = defaultSwatch(slot, this.look);
    const swatch = el('span', 'rk-swatch');
    if (colors) swatch.style.background = swatchStyle(colors);
    else swatch.appendChild(icon('ban', PALETTE.muted, 26));

    const worn = state.equipped[slot] === null && this.pending?.slot !== slot;
    card.classList.toggle('worn', worn);
    card.append(
      swatch,
      el('span', 'rk-item-name', slot === 'glasses' ? 'بدون عینک' : 'اصلی'),
      el('span', 'rk-item-state', worn ? 'پوشیده' : 'بپوش')
    );
    card.addEventListener('click', () => this.pickOwnLook(slot));
    return card;
  }

  itemCard(item) {
    const owned = ownsItem(item.id);
    const worn = state.equipped[item.slot] === item.id && this.pending?.slot !== item.slot;
    const previewing = this.pending?.id === item.id;

    const card = el('button', 'rk-item');
    card.type = 'button';
    card.setAttribute('aria-label', item.name);
    card.classList.toggle('worn', worn);
    card.classList.toggle('sel', previewing);

    const swatch = el('span', 'rk-swatch');
    swatch.style.background = swatchStyle(item.swatch);

    let status;
    if (worn) status = 'پوشیده';
    else if (owned) status = 'مال توئه';
    else status = `${fa(item.price)} سکه`;

    const stateEl = el('span', 'rk-item-state', status);
    if (!owned) stateEl.classList.add('price');

    card.append(swatch, el('span', 'rk-item-name', item.name), stateEl);
    card.addEventListener('click', () => this.pickItem(item));
    return card;
  }

  renderBuyBar() {
    const pending = this.pending ? itemById(this.pending.id) : null;
    this.buyBar.classList.toggle('on', Boolean(pending));
    if (!pending) {
      this.buyText.textContent = 'یکی رو بزن تا روی بچه ببینی';
      this.buyButton.hidden = true;
      return;
    }
    this.buyButton.hidden = false;
    this.buyText.textContent = `${pending.name} · ${fa(pending.price)} سکه`;
    this.buyButton.classList.toggle('poor', state.coins < pending.price);
  }

  // ---------------------------------------------------------------- actions
  effectiveOutfit() {
    const worn = { ...state.equipped };
    if (this.pending) worn[this.pending.slot] = this.pending.id;
    return resolveOutfit(worn);
  }

  applyOutfit() {
    this.kid.setOutfit(this.effectiveOutfit());
    this.renderItems();
    this.renderBuyBar();
  }

  cheer() {
    // The gear tab keeps juggling so the player can keep judging the ball.
    if (this.tab.id === 'gear') return;
    this.kid.play('happy', 1.2);
    this.happyLeft = 1.2;
  }

  pickItem(item) {
    haptic('tick');
    if (ownsItem(item.id)) {
      // Owned things are free to wear and swap: one tap, no questions.
      this.pending = null;
      equipItem(item.slot, item.id);
      this.cheer();
      sfx('select');
    } else {
      this.pending = { slot: item.slot, id: item.id };
    }
    this.applyOutfit();
  }

  pickOwnLook(slot) {
    haptic('tick');
    if (this.pending?.slot === slot) this.pending = null;
    equipItem(slot, null);
    this.applyOutfit();
  }

  buy() {
    if (!this.pending) return;
    const { id } = this.pending;
    const result = buyItem(id);

    if (result === 'poor') {
      haptic('tick');
      sfx('nope');
      toast('سکه کم داری! برو جورچین یا حافظه بازی کن');
      return;
    }
    if (result === 'ok') {
      this.pending = null;
      haptic('impact');
      sfx('buy');
      toast('خریدی و تنش کردی!');
      checkMedals();
      this.coinsChip.set(fa(state.coins));
      this.cheer();
    }
    this.applyOutfit();
  }

  leave() {
    save();
    sfx('back');
    this.game.start(LockerScene);
  }

  handleKey(event) {
    if (event.repeat) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      this.leave();
      return;
    }
    const index = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[event.code];
    if (index !== undefined) {
      event.preventDefault();
      this.selectTab(TABS[index]);
      return;
    }
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' ||
        event.code === 'KeyA' || event.code === 'KeyD') {
      event.preventDefault();
      // The layout is right-to-left, so the arrows follow what is on screen.
      const step = event.code === 'ArrowRight' || event.code === 'KeyD' ? -1 : 1;
      const current = TABS.indexOf(this.tab);
      this.selectTab(TABS[(current + step + TABS.length) % TABS.length]);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      this.buy();
    }
  }

  // ------------------------------------------------------------------ loop
  update(dt) {
    this.time += dt;
    this.kid.update(dt);
    this.kid.root.rotation.y = Math.sin(this.time * 0.7) * 0.5;

    if (this.happyLeft > 0) {
      this.happyLeft -= dt;
      if (this.happyLeft <= 0) this.applyTabPose();
    }
  }

  resize(width, height) {
    const camera = this.game.camera;
    const aspect = Math.max(width / height, 0.2);
    const scale = 0.8 + Math.min(levelInfo().level, 30) * 0.0125;

    // The kid lives in the band between the header and the panel: about 42% of
    // the screen's height, centred 31% of the way down.
    const kidHeight = 5.0 * scale;
    const visible = (kidHeight * 1.1) / 0.42;
    const halfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
    const fromHeight = visible / 2 / Math.tan(halfFov);
    const fromWidth = (1.25 * scale) / aspect / Math.tan(halfFov);
    const distance = Math.max(fromHeight, fromWidth);

    const worldVisible = 2 * distance * Math.tan(halfFov);
    const target = 2.5 * scale - 0.19 * worldVisible;
    camera.position.set(0, target + 0.5, distance);
    camera.lookAt(0, target, 0);
  }

  dispose() {
    save();
    window.removeEventListener('keydown', this.onKey);
    clearHUD();
  }
}
