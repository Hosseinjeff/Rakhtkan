// Choosing a player: the three kids stand side by side, alive, and the player
// picks one by tapping him or his card.

import * as THREE from 'three';
import { Scene } from '../scene.js';
import { createKid } from '../kid.js';
import { CHARACTERS, CHAR_KEYS, setCharacter, levelInfo } from '../state.js';
import { clearHUD } from '../hud.js';
import { el, PALETTE, pointerToNdc, soundButton } from '../ui.js';
import { haptic } from '../haptics.js';
import { sfx } from '../audio.js';
import { LockerScene } from './LockerScene.js';

export class SelectScene extends Scene {
  create() {
    const camera = this.game.camera;
    camera.fov = 45;
    camera.updateProjectionMatrix();

    this.root.background = new THREE.Color('#c6e9d9');

    this.root.add(new THREE.HemisphereLight(0xffffff, 0xb9d4c2, 1.5));
    const key = new THREE.DirectionalLight(0xfff5e0, 2.3);
    key.position.set(4, 9, 8);
    this.root.add(key);
    const fill = new THREE.DirectionalLight(0xcfe6ff, 0.8);
    fill.position.set(-7, 4, -4);
    this.root.add(fill);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(30, 44),
      new THREE.MeshStandardMaterial({ color: 0x74c98a, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.root.add(ground);

    const current = levelInfo().level;
    this.entries = CHAR_KEYS.map((charKey) => {
      const kid = createKid(CHARACTERS[charKey].look);
      kid.setLevel(charKey === CHARACTERS[CHAR_KEYS[0]].key ? Math.max(current, 6) : 6);
      kid.play('idle');
      this.root.add(kid.root);
      return { key: charKey, kid };
    });

    this.chosen = null;
    this.pending = 0;
    this.spread = 1.5;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.onPointerDown = (event) => this.handleTap(event);
    this.game.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);

    this.focus = 1;
    this.onKey = (event) => {
      if (this.chosen || event.repeat) return;
      const keyIndex = { Digit1: 0, Digit2: 1, Digit3: 2 }[event.code];
      if (keyIndex !== undefined) {
        this.choose(CHAR_KEYS[keyIndex]);
      } else if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        this.moveFocus(-1);
      } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        this.moveFocus(1);
      } else if (event.code === 'Enter' || event.code === 'Space') {
        this.choose(CHAR_KEYS[this.focus]);
      } else {
        return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', this.onKey);

    this.buildHud();
    this.moveFocus(0);
  }

  moveFocus(step) {
    this.focus = (this.focus + step + this.entries.length) % this.entries.length;
    this.entries.forEach((entry, index) => {
      entry.card?.classList.toggle('focus', index === this.focus);
    });
    if (step !== 0) sfx('tap');
  }

  buildHud() {
    clearHUD();
    const hud = document.getElementById('hud');

    const top = el('div', 'rk-layer rk-top rk-select-top');
    const heading = el('div', 'rk-select-heading');
    heading.append(
      el('h1', 'rk-title', 'بازیکنت رو انتخاب کن'),
      el('p', 'rk-sub', 'یکی رو بزن تا بریم رختکن')
    );
    top.append(soundButton(), heading, el('span', 'rk-select-spacer'));
    hud.appendChild(top);

    const cards = el('div', 'rk-layer rk-cards');
    for (const entry of this.entries) {
      const data = CHARACTERS[entry.key];
      const card = el('button', 'rk-card');
      card.type = 'button';
      card.setAttribute('aria-label', data.name);
      card.append(
        el('b', 'rk-card-name', data.short),
        el('span', 'rk-card-tag', data.tag)
      );
      card.style.borderColor = `#${data.look.kit.toString(16).padStart(6, '0')}`;
      card.addEventListener('click', () => this.choose(entry.key));
      entry.card = card;
      cards.appendChild(card);
    }
    hud.appendChild(cards);
  }

  handleTap(event) {
    if (this.chosen) return;
    const ndc = pointerToNdc(event, this.game.renderer);
    this.pointer.set(ndc.x, ndc.y);
    this.raycaster.setFromCamera(this.pointer, this.game.camera);

    for (const entry of this.entries) {
      if (this.raycaster.intersectObject(entry.kid.root, true).length > 0) {
        this.choose(entry.key);
        return;
      }
    }
  }

  choose(charKey) {
    if (this.chosen) return;
    this.chosen = charKey;
    setCharacter(charKey);
    haptic('impact');
    sfx('select');

    for (const entry of this.entries) {
      entry.card?.classList.toggle('sel', entry.key === charKey);
      if (entry.key === charKey) entry.kid.play('happy', 1.2);
    }
    this.pending = 0.85;
  }

  update(dt) {
    for (const entry of this.entries) entry.kid.update(dt);

    if (this.chosen) {
      this.pending -= dt;
      if (this.pending <= 0) this.game.start(LockerScene);
    }
  }

  resize(width, height) {
    const aspect = width / height;
    const spread = THREE.MathUtils.clamp(aspect * 2.9, 1.35, 2.5);
    this.spread = spread;

    this.entries.forEach((entry, index) => {
      entry.kid.root.position.set((index - 1) * spread, 0, index === 1 ? 0 : -0.7);
      entry.kid.root.rotation.y = (1 - index) * 0.2;
    });

    const camera = this.game.camera;
    const halfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
    const halfWidth = spread + 0.85;
    const halfHeight = 3.4;
    const frameMargin = aspect < 0.82 || height < 480 ? 1.12 : 1;
    const distance = Math.max(
      halfHeight / Math.tan(halfFov),
      halfWidth / (Math.tan(halfFov) * Math.max(aspect, 0.2))
    ) * frameMargin;

    camera.position.set(0, 2.6, distance + 1.1);
    camera.lookAt(0, 1.7, 0);
  }

  dispose() {
    this.game.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('keydown', this.onKey);
    clearHUD();
  }
}
