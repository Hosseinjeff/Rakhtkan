// The kid himself: a chibi footballer built out of primitives, plus the small
// pose engine that makes him breathe, blink, eat, wash, juggle and sleep.
//
// Everything here is geometry and code — no model files, no textures to load —
// so he loads instantly and looks the same on every phone.

import * as THREE from 'three';

const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;
const HEAD_Y = 0.80;
const HIP_Y = 1.41;

function hex(value) {
  return '#' + value.toString(16).padStart(6, '0');
}

function surface(color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.62,
    metalness: 0.02,
    ...extra
  });
}

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/// Shirt pattern for a look or a shop kit: upright stripes or horizontal hoops.
/// Returns null for a plain shirt, which needs no texture at all.
function kitTexture(src) {
  if (src.kitStyle !== 'stripes' && src.kitStyle !== 'hoops') return null;
  const texture = canvasTexture(64, (ctx, size) => {
    ctx.fillStyle = hex(src.kit);
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = hex(src.accent);
    for (let i = 0; i < 4; i++) {
      if (src.kitStyle === 'stripes') ctx.fillRect(i * 16, 0, 8, size);
      else ctx.fillRect(0, i * 16, size, 8);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/// Frees the meshes inside a group that gets rebuilt (hair, glasses). Geometry
/// always goes; materials only when the caller made them just for this group.
function clearGroup(group, withMaterials = false) {
  for (const child of group.children) {
    child.geometry?.dispose();
    if (withMaterials) child.material?.dispose();
  }
  group.clear();
}

/// A five-pointed star outline, point up, as flat [x, y] pairs.
function starPoints(outer, inner) {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? outer : inner;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return points;
}

function starShape(outer, inner) {
  const shape = new THREE.Shape();
  starPoints(outer, inner).forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}

function starHole(outer, inner) {
  const path = new THREE.Path();
  starPoints(outer, inner).forEach(([x, y], index) => {
    if (index === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  path.closePath();
  return path;
}

function numberMaterial(text) {
  const texture = canvasTexture(64, (ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    ctx.font = '700 46px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(24,30,38,0.5)';
    ctx.strokeText(text, size / 2, size / 2 + 1);
    ctx.fillStyle = '#f8fbff';
    ctx.fillText(text, size / 2, size / 2 + 1);
  });
  return new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
}

const DEFAULT_BALL = { base: 0xfdfdfd, spot: 0x222833, pattern: 'spots' };

/// Paints a ball's pattern onto its material, replacing the previous one.
function paintBall(material, def) {
  material.map?.dispose();
  material.map = canvasTexture(128, (ctx, size) => {
    ctx.fillStyle = hex(def.base);
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = hex(def.spot);

    if (def.pattern === 'bands') {
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(-0.6);
      for (let i = -4; i <= 4; i++) ctx.fillRect(-size, i * 26 - 6, size * 2, 12);
      ctx.restore();
    } else if (def.pattern === 'stars') {
      const centers = [[0.22, 0.24], [0.72, 0.28], [0.48, 0.6], [0.18, 0.8], [0.84, 0.76]];
      for (const [x, y] of centers) {
        ctx.beginPath();
        starPoints(size * 0.13, size * 0.055).forEach(([px, py], index) => {
          const sx = x * size + px;
          const sy = y * size - py;
          if (index === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fill();
      }
    } else {
      const spots = [[0.24, 0.22], [0.72, 0.3], [0.5, 0.62], [0.2, 0.78], [0.84, 0.74]];
      for (const [x, y] of spots) {
        ctx.beginPath();
        ctx.arc(x * size, y * size, size * 0.105, 0, TAU);
        ctx.fill();
      }
    }
  });
  material.needsUpdate = true;
}

function ballMaterial() {
  const material = surface(0xffffff, { roughness: 0.5 });
  paintBall(material, DEFAULT_BALL);
  return material;
}

function zzzMaterial() {
  const texture = canvasTexture(64, (ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    ctx.font = '700 54px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3f8fd6';
    ctx.fillText('Z', size / 2, size / 2);
  });
  return new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
}

const smoothstep = (edge0, edge1, value) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/// Mixes two colours given as 0x numbers. t = 0 gives a, t = 1 gives b.
function mixHex(a, b, t) {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

/// A canvas texture that need not be square, for the face decals.
function faceTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/// A face feature drawn onto a canvas, bent to lie just proud of the head's
/// ellipsoid the way a sticker would. The bulge keeps touching layers of
/// decals from flickering against each other.
const SKULL = { rx: 0.969, ry: 0.988, rz: 0.893 };

function faceDecal(cx, cy, width, height, texture, bulge) {
  const geometry = new THREE.PlaneGeometry(width, height, 18, 14);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const gx = cx + position.getX(i);
    const gy = cy + position.getY(i);
    const flat = 1 - (gx * gx) / (SKULL.rx * SKULL.rx) - (gy * gy) / (SKULL.ry * SKULL.ry);
    position.setZ(i, (SKULL.rz + bulge) * Math.sqrt(Math.max(0.001, flat)));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false
  }));
  mesh.position.set(cx, HEAD_Y + cy, 0);
  return mesh;
}

function drawEyeOpen(ctx, w, h, side, irisColor) {
  const cx = w / 2;
  const cy = h * 0.54;
  const rx = w * 0.33;
  const ry = h * 0.38;
  const ir = rx * 0.6;
  const dark = '#31221a';

  // white of the eye, shaded where the lid covers it
  const white = ctx.createRadialGradient(cx, cy - ry * 0.4, rx * 0.25, cx, cy, ry * 1.1);
  white.addColorStop(0, '#ffffff');
  white.addColorStop(0.72, '#fcf9f0');
  white.addColorStop(1, '#ddd3c2');
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fillStyle = white;
  ctx.fill();

  // iris with light coming from above, a darker rim and a glossy pupil
  const iris = ctx.createRadialGradient(cx - ir * 0.2, cy - ir * 0.25, ir * 0.1, cx, cy + ir * 0.1, ir);
  iris.addColorStop(0, hex(mixHex(irisColor, 0xffffff, 0.45)));
  iris.addColorStop(0.55, hex(irisColor));
  iris.addColorStop(1, hex(mixHex(irisColor, 0x000000, 0.55)));
  const irisY = cy + ry * 0.05;
  ctx.beginPath();
  ctx.arc(cx, irisY, ir, 0, TAU);
  ctx.fillStyle = iris;
  ctx.fill();

  // Fine radial fibres add iris depth without changing the soft cartoon look.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, irisY, ir * 0.96, 0, TAU);
  ctx.clip();
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * TAU;
    const inner = ir * (0.58 + (i % 3) * 0.035);
    const outer = ir * (0.82 + (i % 4) * 0.035);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, irisY + Math.sin(angle) * inner);
    ctx.quadraticCurveTo(
      cx + Math.cos(angle + 0.035) * ir * 0.74,
      irisY + Math.sin(angle + 0.035) * ir * 0.74,
      cx + Math.cos(angle) * outer,
      irisY + Math.sin(angle) * outer
    );
    ctx.strokeStyle = i % 2 ? hex(mixHex(irisColor, 0xffffff, 0.45)) : hex(mixHex(irisColor, 0x000000, 0.55));
    ctx.globalAlpha = i % 3 === 0 ? 0.28 : 0.16;
    ctx.lineWidth = ir * (i % 4 === 0 ? 0.035 : 0.02);
    ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, irisY, ir, 0, TAU);
  ctx.lineWidth = ir * 0.13;
  ctx.strokeStyle = hex(mixHex(irisColor, 0x000000, 0.7));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, irisY, ir * 0.46, 0, TAU);
  ctx.fillStyle = '#181008';
  ctx.fill();

  // Soft upper-lid shading gives the eye a little depth.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.clip();
  const lidShade = ctx.createLinearGradient(0, cy - ry, 0, cy + ry * 0.25);
  lidShade.addColorStop(0, 'rgba(93,64,48,0.22)');
  lidShade.addColorStop(0.42, 'rgba(93,64,48,0.08)');
  lidShade.addColorStop(1, 'rgba(93,64,48,0)');
  ctx.fillStyle = lidShade;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 1.25);
  ctx.restore();

  // The two catchlights that make the eye look alive.
  ctx.beginPath();
  ctx.arc(cx - ir * 0.34, cy - ir * 0.3, ir * 0.32, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(cx + ir * 0.3, cy + ir * 0.32, ir * 0.15, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.globalAlpha = 1;

  // outline, drawn thicker along the top like a pen line
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.lineWidth = w * 0.05;
  ctx.strokeStyle = dark;
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.02, ry * 1.02, 0, Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineWidth = w * 0.085;
  ctx.stroke();

  // A short outer-corner flick keeps the eyes expressive but less doll-like.
  const ox = cx + side * rx * 0.92;
  const oy = cy - ry * 0.72;
  ctx.strokeStyle = dark;
  ctx.lineWidth = w * 0.035;
  for (let i = 0; i < 1; i++) {
    ctx.beginPath();
    ctx.moveTo(ox - side * i * w * 0.06, oy - i * h * 0.02);
    ctx.quadraticCurveTo(
      ox + side * w * 0.09, oy - h * 0.10 - i * h * 0.05,
      ox + side * w * 0.14, oy - h * 0.17 - i * h * 0.09
    );
    ctx.stroke();
  }
}

function drawEyeClosed(ctx, w, h, side) {
  const cx = w / 2;
  const cy = h * 0.5;
  const rx = w * 0.33;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#31221a';
  ctx.lineWidth = w * 0.075;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.9, cy - h * 0.02);
  ctx.quadraticCurveTo(cx, cy + h * 0.16, cx + rx * 0.9, cy - h * 0.02);
  ctx.stroke();

  // A single fine corner lash remains visible during a blink.
  ctx.lineWidth = w * 0.03;
  for (let i = 0; i < 1; i++) {
    const lx = cx + side * (rx * 0.3 + i * w * 0.09);
    const ly = cy + h * 0.06 + i * h * 0.015;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(lx + side * w * 0.05, ly + h * 0.03, lx + side * w * 0.09, ly + h * 0.09);
    ctx.stroke();
  }
}

function drawBrow(ctx, w, h, side, hairColor) {
  const cx = w / 2;
  const cy = h / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = hex(mixHex(hairColor, 0x000000, 0.3));
  ctx.lineWidth = h * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx - side * w * 0.38, cy + h * 0.18);
  ctx.quadraticCurveTo(cx, cy - h * 0.34, cx + side * w * 0.38, cy - h * 0.02);
  ctx.stroke();
}

function drawMouthSmile(ctx, w, h) {
  const cx = w / 2;
  const cy = h * 0.42;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a94c46';
  ctx.lineWidth = h * 0.3;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.3, cy - h * 0.06);
  ctx.quadraticCurveTo(cx, cy + h * 0.38, cx + w * 0.3, cy - h * 0.06);
  ctx.stroke();
}

function drawMouthOpen(ctx, w, h) {
  const cx = w / 2;
  const cy = h * 0.5;
  const rx = w * 0.33;
  const ry = h * 0.36;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fillStyle = '#5c201c';
  ctx.fill();

  // teeth and tongue, clipped to the mouth so they cannot spill out
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#fdfdf8';
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 0.62);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.9, rx * 0.75, ry * 0.55, 0, 0, TAU);
  ctx.fillStyle = '#e0808a';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.lineWidth = h * 0.16;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a94c46';
  ctx.stroke();
}

function drawBlush(ctx, w, h) {
  const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
  gradient.addColorStop(0, 'rgba(240,130,120,0.5)');
  gradient.addColorStop(0.6, 'rgba(240,130,120,0.25)');
  gradient.addColorStop(1, 'rgba(240,130,120,0)');
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, w * 0.48, h * 0.44, 0, 0, TAU);
  ctx.fillStyle = gradient;
  ctx.fill();
}

/// Builds one kid. `look` is a CHARACTERS entry's `look`; `outfit` is what the
/// shop has put on him ({ hair, glasses, kit, shoes, ball }, each an item or
/// null). Items can be swapped at any time with setOutfit().
export function createKid(look, outfit = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // ------------------------------------------------------------ materials
  const skinMat = surface(look.skin);
  const kitMat = surface(0xffffff, { roughness: 0.72 });
  const shortsMat = surface(look.shorts, { roughness: 0.75 });
  const sockMat = surface(look.sock, { roughness: 0.8 });
  const shoeMat = surface(look.shoe, { roughness: 0.42 });
  const hairMat = surface(look.hair, { roughness: 0.85 });
  const accentMat = surface(look.accent);

  // The face materials. The inside of an ear is the skin a shade darker; the
  // features themselves are canvas decals built further down, in the head.
  const earMat = surface(new THREE.Color(look.skin).multiplyScalar(0.9), { roughness: 0.9 });
  const soleMat = surface(0xf3f6f9, { roughness: 0.7 });

  // ----------------------------------------------------------------- torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 1.0, 10, 22), kitMat);
  torso.position.y = 2.05;
  torso.scale.set(1.27, 0.5, 0.88);
  body.add(torso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.075, 10, 26), accentMat);
  collar.position.set(0, 2.50, 0.02);
  collar.rotation.x = HALF_PI;
  body.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.34, 16), skinMat);
  neck.position.y = 2.52;
  body.add(neck);

  const number = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), numberMaterial(look.number));
  number.position.set(0, 2.02, 0.47);
  number.renderOrder = 2;
  body.add(number);

  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.70, 0.62, 22), shortsMat);
  shorts.position.y = 1.55;
  body.add(shorts);

  const waist = new THREE.Mesh(new THREE.TorusGeometry(0.575, 0.055, 8, 26), accentMat);
  waist.position.y = 1.84;
  waist.rotation.x = HALF_PI;
  body.add(waist);

  // ------------------------------------------------------------------ head
  // A child's head is one soft mass: a wide skull, a chubby chin and ears
  // that stick out a little. The features are crisp cartoon drawings bent to
  // hug the head, which is what makes the face read from across a room.
  const head = new THREE.Group();
  head.position.set(0, 2.58, 0);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.95, 44, 32), skinMat);
  skull.position.y = HEAD_Y;
  skull.scale.set(1.02, 1.04, 0.94);
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.62, 30, 22), skinMat);
  jaw.position.set(0, HEAD_Y - 0.46, 0.14);
  jaw.scale.set(0.92, 0.6, 0.8);
  head.add(jaw);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 14), skinMat);
    ear.position.set(side * 0.93, HEAD_Y - 0.02, 0.01);
    ear.scale.set(0.5, 1, 0.8);
    head.add(ear);

    const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), earMat);
    innerEar.position.set(side * 0.95, HEAD_Y - 0.02, 0.05);
    innerEar.scale.set(0.42, 0.82, 0.55);
    head.add(innerEar);
  }

  // The eyes: big cartoon eyes drawn at canvas resolution, with a gradient
  // iris, a glossy pupil, two catchlights and flicked lashes. Blinking swaps
  // the whole drawing for its closed-lid twin.
  const eyeOpen = [];
  const eyeClosed = [];
  for (const side of [-1, 1]) {
    const open = faceDecal(side * 0.33, 0.06, 0.56, 0.72,
      faceTexture(256, 320, (ctx, w, h) => drawEyeOpen(ctx, w, h, side, look.eye ?? 0x4a3423)),
      0.02
    );
    const closed = faceDecal(side * 0.33, 0.06, 0.56, 0.72,
      faceTexture(256, 320, (ctx, w, h) => drawEyeClosed(ctx, w, h, side)),
      0.02
    );
    closed.visible = false;
    open.renderOrder = 4;
    closed.renderOrder = 4;
    head.add(open, closed);
    eyeOpen.push(open);
    eyeClosed.push(closed);
  }

  for (const side of [-1, 1]) {
    const brow = faceDecal(side * 0.33, 0.45, 0.5, 0.2,
      faceTexture(256, 110, (ctx, w, h) => drawBrow(ctx, w, h, side, look.hair)),
      0.018
    );
    brow.renderOrder = 3;
    head.add(brow);
  }

  // The mouth: a smiling curve when closed, a real open mouth with teeth and
  // a tongue when he eats, crossfaded between the two.
  const mouthSmile = faceDecal(0, -0.44, 0.62, 0.4,
    faceTexture(256, 170, drawMouthSmile), 0.017
  );
  const mouthOpen = faceDecal(0, -0.44, 0.62, 0.4,
    faceTexture(256, 170, drawMouthOpen), 0.019
  );
  mouthOpen.visible = false;
  mouthSmile.renderOrder = 3;
  mouthOpen.renderOrder = 3;
  head.add(mouthSmile, mouthOpen);

  for (const side of [-1, 1]) {
    const blush = faceDecal(side * 0.56, -0.2, 0.44, 0.3,
      faceTexture(160, 110, drawBlush), 0.014
    );
    blush.renderOrder = 2;
    head.add(blush);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), skinMat);
  nose.position.set(0, HEAD_Y - 0.17, 0.88);
  nose.scale.set(1.1, 0.8, 0.85);
  head.add(nose);

  // ------------------------------------------------------------------ hair
  const hairGroup = new THREE.Group();
  head.add(hairGroup);
  const glassesGroup = new THREE.Group();
  head.add(glassesGroup);

  // A shaved side: skin a shade darker than the face, for the mohawk.
  const stubbleMat = surface(new THREE.Color(look.skin).multiplyScalar(0.8));

  function buildHair(style) {
    clearGroup(hairGroup);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.98, 40, 28, 0, TAU, 0, 1.15),
      style === 'mohawk' ? stubbleMat : hairMat
    );
    cap.position.y = HEAD_Y;
    hairGroup.add(cap);

    if (style === 'buzz') return;

    if (style === 'mohawk') {
      const spike = new THREE.SphereGeometry(0.2, 14, 12);
      for (let i = 0; i < 8; i++) {
        const z = 0.62 - i * 0.18;
        const puff = new THREE.Mesh(spike, hairMat);
        puff.position.set(0, HEAD_Y + 0.92 - Math.abs(z) * 0.28 + 0.12 * Math.sin(i * 0.4), z);
        puff.scale.set(0.5, 1.5 - Math.abs(z) * 0.35, 1);
        hairGroup.add(puff);
      }
      return;
    }

    const back = new THREE.Mesh(new THREE.SphereGeometry(0.93, 32, 22), hairMat);
    back.position.set(0, HEAD_Y - 0.18, -0.22);
    back.scale.set(1, 1, 0.95);
    hairGroup.add(back);

    if (style === 'afro') {
      const curl = new THREE.SphereGeometry(0.19, 14, 12);
      const rings = [
        { y: 0.33, rx: 0.82, rz: 0.72, count: 10 },
        { y: 0.59, rx: 0.66, rz: 0.56, count: 8 },
        { y: 0.82, rx: 0.38, rz: 0.34, count: 6 }
      ];
      for (let ring = 0; ring < rings.length; ring++) {
        const row = rings[ring];
        for (let i = 0; i < row.count; i++) {
          const angle = (i / row.count) * TAU + ring * 0.22;
          const puff = new THREE.Mesh(curl, hairMat);
          puff.position.set(Math.cos(angle) * row.rx, HEAD_Y + row.y, Math.sin(angle) * row.rz);
          puff.scale.set(0.94 + (i % 3) * 0.08, 0.9 + ((i + ring) % 3) * 0.09, 0.94);
          hairGroup.add(puff);
        }
      }
      const crown = new THREE.Mesh(curl, hairMat);
      crown.position.set(0, HEAD_Y + 0.96, 0);
      crown.scale.set(1.15, 0.95, 1.05);
      hairGroup.add(crown);
      return;
    }

    if (style === 'braids') {
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 16), hairMat);
      fringe.position.set(0, HEAD_Y + 0.55, 0.39);
      fringe.scale.set(1.5, 0.5, 0.82);
      hairGroup.add(fringe);
      const braid = new THREE.SphereGeometry(0.16, 16, 12);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const link = new THREE.Mesh(braid, hairMat);
          link.position.set(side * (0.78 - i * 0.015), HEAD_Y + 0.12 - i * 0.21, 0.12 + i * 0.035);
          link.scale.set(0.88, 1.08, 0.85);
          hairGroup.add(link);
        }
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 16), accentMat);
        tie.position.set(side * 0.79, HEAD_Y - 0.18, 0.17);
        tie.rotation.x = HALF_PI;
        hairGroup.add(tie);
      }
      return;
    }

    if (style === 'ponytail') {
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), hairMat);
      tail.position.set(0.16, HEAD_Y + 0.48, -0.62);
      tail.scale.set(0.72, 1.65, 0.66);
      tail.rotation.z = -0.26;
      hairGroup.add(tail);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 8, 18), accentMat);
      tie.position.set(0.12, HEAD_Y + 0.33, -0.48);
      tie.rotation.x = HALF_PI;
      hairGroup.add(tie);
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), hairMat);
      fringe.position.set(-0.04, HEAD_Y + 0.58, 0.38);
      fringe.scale.set(1.45, 0.52, 0.88);
      hairGroup.add(fringe);
      return;
    }

    if (style === 'long') {
      const fall = new THREE.Mesh(new THREE.SphereGeometry(0.8, 26, 18), hairMat);
      fall.position.set(0, HEAD_Y - 0.78, -0.42);
      fall.scale.set(1.08, 1.25, 0.5);
      hairGroup.add(fall);
      for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), hairMat);
        lock.position.set(side * 0.86, HEAD_Y - 0.42, 0.04);
        lock.scale.set(0.7, 2.3, 0.85);
        hairGroup.add(lock);
      }
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), hairMat);
      fringe.position.set(0, HEAD_Y + 0.62, 0.38);
      fringe.scale.set(1.7, 0.55, 0.9);
      hairGroup.add(fringe);
      return;
    }

    if (style === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), hairMat);
      bun.position.set(0, HEAD_Y + 1.02, -0.12);
      hairGroup.add(bun);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), accentMat);
      tie.position.set(0, HEAD_Y + 0.84, -0.1);
      tie.rotation.x = HALF_PI;
      hairGroup.add(tie);
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), hairMat);
      fringe.position.set(0, HEAD_Y + 0.62, 0.4);
      fringe.scale.set(1.5, 0.5, 0.85);
      hairGroup.add(fringe);
      return;
    }

    if (style === 'curly') {
      const curl = new THREE.SphereGeometry(0.23, 16, 12);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const puff = new THREE.Mesh(curl, hairMat);
        puff.position.set(Math.cos(a) * 0.82, HEAD_Y + 0.51, Math.sin(a) * 0.72);
        hairGroup.add(puff);
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.35;
        const puff = new THREE.Mesh(curl, hairMat);
        puff.position.set(Math.cos(a) * 0.49, HEAD_Y + 0.83, Math.sin(a) * 0.43);
        hairGroup.add(puff);
      }
      const top = new THREE.Mesh(curl, hairMat);
      top.position.set(0, HEAD_Y + 0.96, 0);
      hairGroup.add(top);
      return;
    }

    if (style === 'crop') {
      const fringe = new THREE.SphereGeometry(0.22, 18, 14);
      for (let i = 0; i < 5; i++) {
        const lock = new THREE.Mesh(fringe, hairMat);
        lock.position.set((i - 2) * 0.22, HEAD_Y + 0.46 + (i % 2) * 0.035, 0.68 - Math.abs(i - 2) * 0.025);
        lock.scale.set(1.05, 0.75, 0.8);
        hairGroup.add(lock);
      }
      return;
    }

    const sweep = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 18), hairMat);
    if (style === 'side') {
      sweep.position.set(-0.16, HEAD_Y + 0.56, 0.40);
      sweep.scale.set(1.55, 0.6, 1.02);
      sweep.rotation.z = 0.34;
    } else {
      sweep.position.set(0.06, HEAD_Y + 0.72, 0.34);
      sweep.scale.set(1.45, 0.72, 1.0);
      sweep.rotation.z = -0.24;
    }
    hairGroup.add(sweep);
  }

  // The first outfit is applied further down, once every mesh it touches exists.

  // ------------------------------------------------------------------ arms
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.58, 2.30, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.195, 0.30, 16), kitMat);
    sleeve.position.y = -0.05;

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.045, 8, 18), accentMat);
    cuff.position.y = -0.20;
    cuff.rotation.x = HALF_PI;

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 6, 14), skinMat);
    upper.position.y = -0.30;

    const elbow = new THREE.Group();
    elbow.position.y = -0.46;

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 6, 14), skinMat);
    fore.position.y = -0.20;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), skinMat);
    hand.position.y = -0.40;

    elbow.add(fore, hand);
    shoulder.add(sleeve, cuff, upper, elbow);
    body.add(shoulder);
    return { shoulder, elbow, hand };
  }

  const armL = buildArm(-1);
  const armR = buildArm(1);

  const foodMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), surface(0xd8443a));
  foodMesh.position.set(0, -0.30, 0.06);
  foodMesh.visible = false;
  armR.hand.add(foodMesh);

  // ------------------------------------------------------------------ legs
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.26, HIP_Y, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.58, 8, 16), skinMat);
    thigh.position.y = -0.62;

    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.175, 0.28, 14), sockMat);
    sock.position.y = -1.00;

    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.183, 0.032, 8, 16), accentMat);
    stripe.position.y = -0.875;
    stripe.rotation.x = HALF_PI;

    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), shoeMat);
    shoe.position.set(0, -1.28, 0.08);
    shoe.scale.set(1.15, 0.6, 1.65);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), soleMat);
    toe.position.set(0, -1.3, 0.4);
    toe.scale.set(1.15, 0.5, 0.75);

    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), soleMat);
    heel.position.set(0, -1.26, -0.26);
    heel.scale.set(1.15, 0.6, 0.7);

    const sole = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), soleMat);
    sole.position.set(0, -1.355, 0.10);
    sole.scale.set(1.16, 0.3, 1.62);

    hip.add(thigh, sock, stripe, shoe, toe, heel, sole);
    body.add(hip);
    return hip;
  }

  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  // ------------------------------------------------------------------ dirt
  const dirtMat = surface(0x6f4a26, { roughness: 1 });
  const dirtSpots = [];
  const headCenter = new THREE.Vector3(0, HEAD_Y, 0);

  function addDirt(parent, center, direction, radius) {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), dirtMat);
    const unit = direction.clone().normalize();
    spot.position.copy(center).add(unit.clone().multiplyScalar(radius));
    // Flat disc lying on the skin: its thin axis (z) points along the surface normal.
    spot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), unit);
    spot.scale.set(1, 0.85, 0.32);
    spot.visible = false;
    parent.add(spot);
    dirtSpots.push(spot);
  }

  addDirt(head, headCenter, new THREE.Vector3(0.62, -0.34, 0.72), 0.94);
  addDirt(head, headCenter, new THREE.Vector3(-0.42, 0.36, 0.82), 0.94);
  addDirt(head, headCenter, new THREE.Vector3(0.1, -0.66, 0.72), 0.94);
  addDirt(body, new THREE.Vector3(0, 2.05, 0), new THREE.Vector3(0.6, 0.15, 0.78), 0.55);
  addDirt(body, new THREE.Vector3(0, 1.75, 0), new THREE.Vector3(-0.72, 0.1, 0.68), 0.55);
  addDirt(body, new THREE.Vector3(0, 1.55, 0), new THREE.Vector3(0.15, -0.3, 0.94), 0.58);

  // ---------------------------------------------------------------- shadow
  const shadowTexture = canvasTexture(128, (ctx, size) => {
    const gradient = ctx.createRadialGradient(
      size / 2, size / 2, 0,
      size / 2, size / 2, size / 2
    );
    gradient.addColorStop(0, 'rgba(26,38,32,0.42)');
    gradient.addColorStop(0.55, 'rgba(26,38,32,0.20)');
    gradient.addColorStop(1, 'rgba(26,38,32,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 2.7),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -HALF_PI;
  shadow.position.y = 0.012;
  root.add(shadow);

  // ------------------------------------------------------------------ ball
  const ballMat = ballMaterial();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 18), ballMat);
  ball.visible = false;
  root.add(ball);

  // ---------------------------------------------------------------- shower
  const shower = new THREE.Group();
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10),
    surface(0x8ea3b8, { roughness: 0.35, metalness: 0.6 })
  );
  pipe.position.set(0, 5.2, -0.2);
  const rose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.30, 0.16, 0.18, 16),
    surface(0x9bb0c4, { roughness: 0.3, metalness: 0.7 })
  );
  rose.position.set(0, 4.72, -0.05);
  shower.add(pipe, rose);

  const drops = [];
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xa8d8f8, transparent: true, opacity: 0.75, depthWrite: false
  });
  const dropGeom = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6);
  for (let i = 0; i < 12; i++) {
    const drop = new THREE.Mesh(dropGeom, dropMat);
    const angle = (i / 12) * TAU;
    const spread = 0.1 + (i % 4) * 0.08;
    drop.userData = {
      x: Math.cos(angle) * spread,
      z: Math.sin(angle) * spread,
      speed: 3.2 + (i % 5) * 0.55,
      offset: (i / 12) * 1.6
    };
    shower.add(drop);
    drops.push(drop);
  }
  shower.visible = false;
  root.add(shower);

  // ------------------------------------------------------------------ foam
  const foamMat = surface(0xffffff, { roughness: 1 });
  const foamGroup = new THREE.Group();
  const foamSpots = [
    [0.0, HEAD_Y + 0.92, 0.0, 0.30],
    [0.5, HEAD_Y + 0.78, 0.32, 0.24],
    [-0.52, HEAD_Y + 0.7, 0.28, 0.26],
    [0.15, HEAD_Y + 0.6, 0.62, 0.22],
    [-0.2, 2.45, 0.42, 0.26],
    [0.42, 2.15, 0.36, 0.24],
    [-0.4, 1.9, 0.34, 0.22]
  ];
  for (const [x, y, z, r] of foamSpots) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), foamMat);
    puff.position.set(x, y, z);
    foamGroup.add(puff);
  }
  foamGroup.visible = false;
  body.add(foamGroup);

  // ------------------------------------------------------------------- Zzz
  const zzz = [];
  for (let i = 0; i < 3; i++) {
    const sprite = new THREE.Sprite(zzzMaterial());
    sprite.scale.setScalar(0.5);
    sprite.visible = false;
    root.add(sprite);
    zzz.push(sprite);
  }

  // ---------------------------------------------------------------- glasses
  function buildGlasses(item) {
    clearGroup(glassesGroup, true);
    if (!item) return;

    const frameMat = surface(item.frame, { roughness: 0.4 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: item.lens,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: item.lensOpacity,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const y = HEAD_Y - 0.02;
    const z = 0.97;

    const roundedRect = (path, width, height, radius) => {
      path.moveTo(-width / 2 + radius, -height / 2);
      path.lineTo(width / 2 - radius, -height / 2);
      path.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + radius);
      path.lineTo(width / 2, height / 2 - radius);
      path.quadraticCurveTo(width / 2, height / 2, width / 2 - radius, height / 2);
      path.lineTo(-width / 2 + radius, height / 2);
      path.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - radius);
      path.lineTo(-width / 2, -height / 2 + radius);
      path.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + radius, -height / 2);
      return path;
    };

    for (const side of [-1, 1]) {
      const x = side * 0.33;
      let frame;
      let lens;

      if (item.shape === 'star') {
        const outer = starShape(0.37, 0.17);
        outer.holes.push(starHole(0.29, 0.13));
        frame = new THREE.Mesh(
          new THREE.ExtrudeGeometry(outer, { depth: 0.05, bevelEnabled: false }),
          frameMat
        );
        lens = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.3, 0.135)), lensMat);
        frame.position.set(x, y + 0.02, z - 0.025);
        lens.position.set(x, y + 0.02, z);
      } else if (item.shape === 'square') {
        const outer = roundedRect(new THREE.Shape(), 0.72, 0.58, 0.15);
        outer.holes.push(roundedRect(new THREE.Path(), 0.57, 0.42, 0.1));
        frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.045, bevelEnabled: false }), frameMat);
        lens = new THREE.Mesh(
          new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), 0.56, 0.41, 0.09)), lensMat
        );
        frame.position.set(x, y, z - 0.025);
        lens.position.set(x, y, z);
      } else {
        const wide = item.shape === 'sport' ? 1.3 : item.shape === 'sun' ? 1.18 : item.shape === 'oval' ? 1.2 : 1;
        const tall = item.shape === 'sport' ? 0.78 : item.shape === 'sun' ? 0.88 : item.shape === 'oval' ? 0.78 : 1;
        const radius = item.shape === 'sun' ? 0.32 : 0.29;
        frame = new THREE.Mesh(
          new THREE.TorusGeometry(radius, item.shape === 'sport' ? 0.055 : 0.04, 10, 28),
          frameMat
        );
        lens = new THREE.Mesh(new THREE.CircleGeometry(radius, 28), lensMat);
        frame.scale.set(wide, tall, 1);
        lens.scale.set(wide, tall, 1);
        frame.position.set(x, y, z);
        lens.position.set(x, y, z);
      }
      glassesGroup.add(frame, lens);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), frameMat);
      arm.position.set(side * 0.79, y, 0.55);
      arm.rotation.y = -side * 0.31;
      glassesGroup.add(arm);
    }

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), frameMat);
    bridge.position.set(0, y + 0.07, z);
    glassesGroup.add(bridge);
  }

  // ----------------------------------------------------------------- outfit
  function applyKit(src) {
    kitMat.map?.dispose();
    const texture = kitTexture(src);
    kitMat.map = texture;
    kitMat.color.setHex(texture ? 0xffffff : src.kit);
    kitMat.needsUpdate = true;
    accentMat.color.setHex(src.accent);
    shortsMat.color.setHex(src.shorts);
    sockMat.color.setHex(src.sock);
  }

  function setOutfit(next = {}) {
    // Hair: the style and, for dyed styles, the colour too. The brows keep
    // their natural colour — a dyed dye-job on the brows reads wrong.
    const hair = next.hair || null;
    hairMat.color.setHex(hair?.color ?? look.hair);
    buildHair(hair?.style ?? look.hairStyle);

    buildGlasses(next.glasses || null);
    applyKit(next.kit || look);

    const shoes = next.shoes || null;
    shoeMat.color.setHex(shoes ? shoes.color : look.shoe);
    shoeMat.metalness = shoes?.metal ?? 0.02;
    shoeMat.roughness = shoes?.rough ?? 0.42;

    paintBall(ballMat, next.ball || DEFAULT_BALL);
  }

  setOutfit(outfit);

  // -------------------------------------------------------------- pose state
  const pose = {
    hop: 0, lean: 0, roll: 0, splayL: 0.16, splayR: 0.16,
    armLX: 0, armRX: 0, elbowL: 0, elbowR: 0,
    headX: 0, headY: 0, headZ: 0,
    mouth: 0.22, eyes: 1, breath: 0, legL: 0, legR: 0, lie: 0, duck: 0
  };
  const want = { ...pose };

  let mode = 'idle';
  let modeT = 0;
  let modeUntil = Infinity;
  let blinkTimer = 2.2;
  let blinkLeft = 0;
  let eyesShown = true;
  let showerOn = false;
  let foamLevel = 0;
  let dirtLevel = 0;
  let kickBoost = 0;
  let levelScale = 1;
  let currentScale = 1;

  function resetWant() {
    want.hop = 0;
    want.lean = 0;
    want.roll = 0;
    want.splayL = 0.16;
    want.splayR = 0.16;
    want.armLX = 0;
    want.armRX = 0;
    want.elbowL = 0;
    want.elbowR = 0;
    want.headX = 0;
    want.headY = 0;
    want.headZ = 0;
    want.mouth = 0.22;
    want.eyes = 1;
    want.breath = 0;
    want.legL = 0;
    want.legR = 0;
    want.lie = 0;
    want.duck = 0;
  }

  function play(next, duration = 0, data = null) {
    mode = next;
    modeT = 0;
    modeUntil = duration > 0 ? duration : Infinity;
    if (next === 'eat' && data) {
      foodMesh.material.color.setHex(data.color ?? 0xd8443a);
      foodMesh.visible = true;
    }
    if (next !== 'eat') foodMesh.visible = false;
    if (next === 'train') ball.visible = true;
    if (next !== 'train') ball.visible = false;
  }

  function setShower(on) {
    showerOn = on;
    shower.visible = on;
    if (!on) foamLevel = 0;
    foamGroup.visible = false;
    if (on && mode !== 'sleep') play('bath');
    if (!on && mode === 'bath') play('idle');
  }

  function setFoam(level) {
    foamLevel = Math.min(1, Math.max(0, level));
    foamGroup.visible = foamLevel > 0.05;
    const shown = Math.round(foamLevel * foamGroup.children.length);
    foamGroup.children.forEach((puff, index) => { puff.visible = index < shown; });
  }

  function setDirt(level) {
    dirtLevel = Math.min(dirtSpots.length, Math.max(0, Math.round(level)));
    dirtSpots.forEach((spot, index) => { spot.visible = index < dirtLevel; });
  }

  function setLevel(level) {
    // Adult height at the last level, small child at the first. The scale is
    // its own thing on the root, never mixed into the hop, so growing never
    // makes him jump or shrink for a frame.
    levelScale = 0.80 + Math.min(level, 30) * 0.0125;
  }

  function kick() {
    kickBoost = 1.6;
  }

  function update(dt) {
    modeT += dt;
    if (modeT > modeUntil) {
      play(showerOn ? 'bath' : 'idle');
    }

    currentScale += (levelScale - currentScale) * Math.min(1, dt * 5);
    // Lying down he is wider than he is tall, so he shrinks a little to stay
    // inside a narrow phone screen while he sleeps.
    root.scale.setScalar(currentScale * (1 - 0.34 * pose.lie));

    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkLeft = 0.11;
      blinkTimer = 2.2 + Math.random() * 3.4;
    }
    if (blinkLeft > 0) blinkLeft -= dt;

    resetWant();
    const t = modeT;

    if (mode === 'idle') {
      want.hop = Math.sin(t * 1.7) * 0.022;
      want.breath = Math.sin(t * 1.7) * 0.022;
      want.headY = Math.sin(t * 0.5) * 0.24;
      want.headX = Math.sin(t * 0.37 + 1) * 0.06;
      want.headZ = Math.sin(t * 0.45) * 0.03;
      want.splayL = want.splayR = 0.16 + Math.sin(t * 1.7) * 0.02;
      want.mouth = 0.2;
    } else if (mode === 'eat') {
      const p = t / 2.6;
      const raise = smoothstep(0, 0.3, p) * (1 - smoothstep(0.86, 1, p));
      want.armRX = 1.45 * raise;
      want.elbowR = 1.75 * raise;
      want.splayR = 0.16 - 0.6 * raise;
      want.headX = -0.12 * raise;
      want.headY = -0.1 * raise;
      want.mouth = 0.2 + 0.75 * raise * (0.6 + 0.4 * Math.sin(t * 13));
      want.hop = Math.sin(t * 6) * 0.02 * raise;
      want.breath = Math.sin(t * 3) * 0.015;
    } else if (mode === 'bath') {
      want.armRX = 1.85 + Math.sin(t * 6.5) * 0.28;
      want.armLX = 1.85 + Math.sin(t * 6.5 + 1.7) * 0.28;
      want.elbowR = 1.15;
      want.elbowL = 1.15;
      want.splayR = 0.95;
      want.splayL = 0.95;
      want.headX = -0.2;
      want.headZ = Math.sin(t * 2.6) * 0.06;
      want.duck = 0.18;
      want.mouth = 0.4;
      want.breath = Math.sin(t * 3.4) * 0.02;
    } else if (mode === 'scrub') {
      want.armRX = 2.0;
      want.armLX = 2.0;
      want.elbowR = 1.5;
      want.elbowL = 1.5;
      want.splayR = 1.1;
      want.splayL = 1.1;
      want.roll = Math.sin(t * 20) * 0.05;
      want.headZ = Math.sin(t * 20) * 0.07;
      want.duck = 0.18;
      want.mouth = 0.55;
    } else if (mode === 'wash') {
      const p = Math.min(1, t / 1.8);
      const reach = Math.sin(Math.PI * p);
      want.armRX = 1.6 * reach;
      want.armLX = 1.6 * reach;
      want.elbowR = 2.1 * reach;
      want.elbowL = 2.1 * reach;
      want.splayR = 0.16 + 0.5 * reach;
      want.splayL = 0.16 + 0.5 * reach;
      want.headX = 0.1 * reach;
      want.roll = Math.sin(t * 16) * 0.02 * reach;
      want.mouth = 0.2 + 0.4 * reach;
    } else if (mode === 'train') {
      const f = t * 5.2;
      want.legR = Math.max(0, Math.sin(f)) * 0.95;
      want.legL = Math.max(0, Math.sin(f + Math.PI)) * 0.95;
      want.hop = Math.abs(Math.sin(f)) * 0.07;
      want.armRX = 0.65 + Math.sin(f) * 0.22;
      want.armLX = 0.65 + Math.sin(f + Math.PI) * 0.22;
      want.splayR = 0.55;
      want.splayL = 0.55;
      want.headX = 0.2;
      want.mouth = 0.45;

      kickBoost = Math.max(0, kickBoost - dt * 3.2);
      const lift = Math.abs(Math.sin(f * 0.5)) * 1.35 + kickBoost;
      ball.position.set(Math.sin(f * 0.5) * 0.5, 0.33 + lift, 0.62);
      ball.rotation.x += dt * 5.5;
    } else if (mode === 'sleep') {
      want.lie = 1;
      want.eyes = 0.05;
      want.mouth = 0.08;
      want.breath = Math.sin(t * 1.1) * 0.03;
      want.armRX = 0.28;
      want.armLX = 0.28;
      want.splayL = want.splayR = 0.05;
      want.headZ = 0.22;
      want.headX = -0.05;
    } else if (mode === 'wake') {
      const p = Math.min(1, t / 1.6);
      want.lie = 1 - smoothstep(0.05, 0.55, p);
      const stretch = Math.sin(Math.PI * Math.min(1, Math.max(0, (p - 0.35) / 0.55)));
      want.splayR = 0.16 + 2.4 * stretch;
      want.splayL = 0.16 + 2.4 * stretch;
      want.armRX = 0.3 * stretch;
      want.mouth = 0.2 + 0.6 * stretch;
      want.hop = stretch * 0.08;
      want.headX = -0.15 * stretch;
    } else if (mode === 'happy') {
      const falloff = 1 - Math.min(1, t / 1.4);
      want.hop = Math.abs(Math.sin(t * 6.5)) * 0.32 * falloff;
      want.splayR = 0.16 + 2.1 * falloff;
      want.splayL = 0.16 + 2.1 * falloff;
      want.mouth = 0.2 + 0.8 * falloff;
      want.headX = -0.12 * falloff;
      want.breath = Math.sin(t * 6) * 0.02;
    }

    if (mode !== 'sleep' && mode !== 'wake') {
      want.eyes = blinkLeft > 0 ? 0.08 : 1;
    }

    const blend = Math.min(1, dt * 9);
    for (const key in pose) pose[key] += (want[key] - pose[key]) * blend;

    // ------------------------------------------------------------- apply
    const lie = pose.lie;
    body.position.x = -2.2 * lie;
    body.position.y = (1 - lie) * (pose.hop - pose.duck) + lie * 0.95;
    body.rotation.z = -HALF_PI * lie + pose.roll * (1 - lie);
    body.rotation.x = pose.lean * (1 - lie);

    head.rotation.set(pose.headX, pose.headY, pose.headZ);

    armL.shoulder.rotation.set(-pose.armLX, 0, -pose.splayL);
    armR.shoulder.rotation.set(-pose.armRX, 0, pose.splayR);
    armL.elbow.rotation.x = -pose.elbowL;
    armR.elbow.rotation.x = -pose.elbowR;

    legL.rotation.x = -pose.legL;
    legR.rotation.x = -pose.legR;

    torso.scale.y = 0.5 * (1 + pose.breath);

    // Blinking swaps the open eyes for their closed lids; the mouth crossfades
    // from a smile to an open mouth while he eats, with a chew wobble on top.
    const openEyes = pose.eyes > 0.5;
    if (openEyes !== eyesShown) {
      eyesShown = openEyes;
      eyeOpen.forEach((mesh) => { mesh.visible = openEyes; });
      eyeClosed.forEach((mesh) => { mesh.visible = !openEyes; });
    }

    const open = smoothstep(0.3, 0.72, pose.mouth);
    mouthSmile.material.opacity = 1 - open;
    mouthOpen.visible = open > 0.02;
    mouthOpen.material.opacity = open;
    mouthOpen.scale.y = 0.85 + 0.3 * open + 0.15 * open * Math.sin(modeT * 13);

    shadow.scale.set(1 + lie * 0.85, 1 + lie * 0.45, 1);
    shadow.position.y = 0.012;

    // water fell from the rose, and bubbles drift up off him
    if (showerOn) {
      for (const drop of drops) {
        const d = drop.userData;
        const y = 4.62 - ((t * d.speed + d.offset) % 1) * 1.35;
        drop.position.set(d.x, y, d.z - 0.05);
      }
    }

    // Zzz drifts up while he sleeps
    zzz.forEach((sprite, index) => {
      if (mode !== 'sleep') {
        sprite.visible = false;
        return;
      }
      const p = ((t * 0.42 + index * 0.33) % 1);
      sprite.visible = true;
      sprite.material.opacity = 1 - p;
      sprite.position.set(1.7 + p * 0.5, 1.5 + p * 1.5, 0.2);
      sprite.scale.setScalar(0.42 + p * 0.28);
    });
  }

  return {
    root,
    body,
    play,
    update,
    setOutfit,
    setLevel,
    setDirt,
    setShower,
    setFoam,
    setShowerOn: setShower,
    kick,
    get mode() { return mode; },
    get dirtLevel() { return dirtLevel; },
    get isAwake() { return mode !== 'sleep'; }
  };
}
