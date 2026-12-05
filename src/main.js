// Entry point: the renderer, the camera and the frame loop, and nothing else.
// Gameplay lives in scenes under src/scenes/.

import * as THREE from 'three';
import { SceneManager } from './scene.js';
import { SelectScene } from './scenes/SelectScene.js';
import { LockerScene } from './scenes/LockerScene.js';
import { load, state } from './state.js';
import { themeColor } from './theme.js';

const stage = document.getElementById('stage');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});

// Phones report a device pixel ratio of 3, which means rendering nine times the
// pixels for a difference nobody can see and a frame rate everybody can.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(themeColor('--bg'));
stage.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 220);
camera.position.set(0, 3, 8);
camera.lookAt(0, 1.5, 0);

// The save is read before any scene exists, because the scene is built out of
// it: which kid, how big he is, how dirty.
load();

// On window so the running game can be inspected from outside the module graph.
window.game = new SceneManager(renderer, camera, stage);
window.game.start(state.started ? LockerScene : SelectScene);
window.game.run();
