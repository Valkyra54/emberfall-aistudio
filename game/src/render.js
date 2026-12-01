// EMBERFALL renderer. Everything is drawn in code on one canvas: a dark
// checkerboard forest floor, a warm clearing, pixel pines, and a night that
// is a real mood shift — near-black navy with pools of firelight carved out
// of it. Wolves are drawn twice: once in the world, once again above the
// darkness (bodies dimmed, eyes bright), so they always read as animals,
// never as floating dots.
import {
  BEACON_LIGHT_R,
  CAMERA_ZOOM,
  CLEAR_R,
  CLEAR_X,
  CLEAR_Y,
  FENCE_R,
  FIRE_LIGHT_R,
  GATHER_RANGE,
  PALETTE,
  TORCH_LIGHT_R,
  WORLD_H,
  WORLD_W,
} from './config.js';

let lightCanvas = null;

function lightLayer(w, h) {
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== w || lightCanvas.height !== h) {
    lightCanvas.width = w;
    lightCanvas.height = h;
  }
  return lightCanvas;
}

// One crisp pixel rectangle. All art in this file is built from these.
function cell(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function shade(ctx, x, y, rx, ry, alpha) {
  ctx.fillStyle = `rgba(6, 12, 9, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, node, time) {
  const x = Math.round(node.x);
  const y = Math.round(node.y);
  if (node.depleted) {
    cell(ctx, x - 9, y - 4, 18, 9, '#0d1510');
    cell(ctx, x - 7, y - 7, 14, 8, '#5c3a21');
    cell(ctx, x - 5, y - 9, 10, 4, '#8b5a2b');
    cell(ctx, x - 3, y - 8, 6, 2, '#a67b5b');
    return;
  }
  const wobble = node.hitTimer > 0 ? Math.sin(node.hitTimer * 55) * 4 : 0;
  const sway = Math.sin(time * 1.4 + node.x * 0.03) * 1.4;
  const tx = x + wobble;
  shade(ctx, x + 4, y + 4, 22, 10, 0.45);
  cell(ctx, tx - 5, y - 16, 10, 20, PALETTE.trunk);
  cell(ctx, tx - 3, y - 16, 4, 20, '#5d4037');
  const tones = [
    ['#113022', '#1b4933', '#2b6a4b'],
    ['#143628', '#20523b', '#327453'],
    ['#0f2b20', '#18422f', '#266045'],
  ][node.variant];
  // Three stacked tiers, each a run of widening strips.
  const tiers = [
    { top: -34, rows: 8, base: 8, grow: 1.35, swayK: 0.3 },
    { top: -48, rows: 7, base: 5, grow: 1.15, swayK: 0.6 },
    { top: -62, rows: 6, base: 2, grow: 0.95, swayK: 1 },
  ];
  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    for (let row = 0; row < tier.rows * 2; row += 2) {
      const half = tier.base + row * tier.grow;
      const sx = tx + sway * tier.swayK;
      cell(ctx, sx - half, y + tier.top + row, half * 2, 2, tones[0]);
      cell(ctx, sx - half + 4, y + tier.top + row, half * 1.4, 2, tones[1]);
      if (t === 2) cell(ctx, sx - half + 2, y + tier.top + row, Math.max(2, half), 2, tones[2]);
    }
  }
}

function drawRock(ctx, node) {
  const x = Math.round(node.x);
  const y = Math.round(node.y);
  const wobble = node.hitTimer > 0 ? Math.sin(node.hitTimer * 60) * 3 : 0;
  const rx = x + wobble;
  if (node.depleted) {
    cell(ctx, x - 10, y - 2, 6, 4, PALETTE.rockDark);
    cell(ctx, x + 2, y - 1, 7, 4, '#1e293b');
    cell(ctx, x - 3, y + 2, 5, 3, PALETTE.rockTop);
    return;
  }
  shade(ctx, x + 2, y + 5, 19, 8, 0.42);
  cell(ctx, rx - 16, y - 8, 32, 13, PALETTE.rockDark);
  cell(ctx, rx - 14, y - 14, 26, 16, PALETTE.rockMid);
  cell(ctx, rx - 10, y - 18, 18, 8, PALETTE.rockTop);
  cell(ctx, rx - 9, y - 17, 10, 4, PALETTE.rockHi);
  cell(ctx, rx - 12, y - 11, 6, 6, PALETTE.rockTop);
  if (node.variant !== 2) cell(ctx, rx + 4, y - 11, 6, 4, '#2d6a4f');
}

function drawBush(ctx, node) {
  const x = Math.round(node.x);
  const y = Math.round(node.y);
  const wobble = node.hitTimer > 0 ? Math.sin(node.hitTimer * 50) * 3 : 0;
  const bx = x + wobble;
  shade(ctx, x, y + 4, 16, 7, 0.35);
  cell(ctx, bx - 14, y - 9, 28, 13, '#143624');
  cell(ctx, bx - 11, y - 14, 22, 14, '#1e4d33');
  cell(ctx, bx - 7, y - 17, 14, 8, '#2b6745');
  if (!node.depleted) {
    const dots = [[-8, -10], [-2, -13], [5, -9], [-5, -5], [7, -5], [1, -6]];
    for (let i = 0; i < dots.length; i++) {
      cell(ctx, bx + dots[i][0], y + dots[i][1], 3, 3, PALETTE.berry);
      cell(ctx, bx + dots[i][0], y + dots[i][1], 1, 1, '#fda4af');
    }
  }
}

function drawFire(ctx, w, time) {
  const x = Math.round(w.camp.fireX);
  const y = Math.round(w.camp.fireY);
  if (!w.camp.fireBuilt) {
    // A dashed stone marker shows where the hearth will go.
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = x + Math.cos(a) * 16;
    const sy = y + Math.sin(a) * 12;
    cell(ctx, sx - 4, sy - 3, 8, 6, i % 2 === 0 ? PALETTE.rockTop : PALETTE.rockMid);
    cell(ctx, sx - 3, sy - 3, 4, 2, PALETTE.rockHi);
  }
  cell(ctx, x - 11, y - 3, 22, 5, '#451a03');
  cell(ctx, x - 4, y - 8, 8, 13, '#78350f');
  if (w.camp.fireLit) {
    const f1 = Math.sin(time * 18) * 2;
    const f2 = Math.cos(time * 24) * 2;
    cell(ctx, x - 9, y - 16 + f1 * 0.4, 18, 14, PALETTE.flame);
    cell(ctx, x - 6, y - 24 + f1, 12, 12, PALETTE.ember);
    cell(ctx, x - 5, y - 19 + f2 * 0.6, 10, 13, PALETTE.gold);
    cell(ctx, x - 3, y - 14 - f1 * 0.5, 6, 9, '#fef08a');
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.fillStyle = `rgba(239, 68, 68, ${0.35 + pulse * 0.4})`;
    ctx.fillRect(x - 5, y - 3, 10, 4);
  }
}

// Camp dressing: a stump with an axe stuck in it and a stacked log pile.
// They make the clearing read as a lived-in camp at a glance.
function drawDressing(ctx, w) {
  if (!w.camp.fireBuilt) return;
  const sx = w.camp.fireX - 72;
  const sy = w.camp.fireY + 42;
  shade(ctx, sx, sy + 4, 14, 6, 0.4);
  cell(ctx, sx - 9, sy - 6, 18, 10, '#5c3a21');
  cell(ctx, sx - 7, sy - 8, 14, 4, '#8b5a2b');
  cell(ctx, sx - 2, sy - 22, 3, 16, '#78350f');
  cell(ctx, sx - 5, sy - 24, 8, 5, '#94a3b8');
  const lx = w.camp.fireX + 66;
  const ly = w.camp.fireY + 36;
  shade(ctx, lx, ly + 4, 18, 6, 0.4);
  cell(ctx, lx - 14, ly - 2, 28, 6, '#5c3a21');
  cell(ctx, lx - 12, ly - 8, 24, 6, '#7c4d2b');
  cell(ctx, lx - 10, ly - 14, 20, 6, '#5c3a21');
  cell(ctx, lx - 14, ly - 2, 3, 6, '#8b5a2b');
  cell(ctx, lx + 11, ly - 8, 3, 6, '#8b5a2b');
}

function fenceStakes(w) {
  if (!w.camp.fenceBuilt) return [];
  const items = [];
  const cx = w.camp.fireX;
  const cy = w.camp.fireY;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    // Four gate gaps at the diagonals.
    const nearGate = Math.abs(((a + Math.PI / 4) % (Math.PI / 2)) - Math.PI / 4);
    if (nearGate > Math.PI / 4 - 0.19) continue;
    const sx = Math.round(cx + Math.cos(a) * FENCE_R);
    const sy = Math.round(cy + Math.sin(a) * FENCE_R);
    items.push({
      sortY: sy,
      draw(c) {
        c.fillStyle = 'rgba(0, 0, 0, 0.35)';
        c.fillRect(sx - 5, sy + 1, 12, 5);
        cell(c, sx - 5, sy - 20, 10, 22, '#5c3a21');
        cell(c, sx - 3, sy - 24, 6, 24, '#7c4d2b');
        cell(c, sx - 2, sy - 26, 4, 4, '#9a6338');
        cell(c, sx - 6, sy - 11, 12, 3, '#3f2e1e');
      },
    });
  }
  return items;
}

function drawBeacon(ctx, w, time) {
  if (!w.camp.beaconBuilt) return;
  const x = Math.round(w.camp.beaconX);
  const y = Math.round(w.camp.beaconY);
  shade(ctx, x + 4, y + 6, 26, 11, 0.5);
  cell(ctx, x - 18, y - 6, 36, 14, PALETTE.rockMid);
  cell(ctx, x - 14, y - 9, 28, 6, PALETTE.rockTop);
  cell(ctx, x - 13, y - 54, 5, 48, '#5c3a21');
  cell(ctx, x + 8, y - 54, 5, 48, '#5c3a21');
  cell(ctx, x - 10, y - 34, 20, 4, '#7c4d2b');
  cell(ctx, x - 11, y - 18, 22, 4, '#7c4d2b');
  cell(ctx, x - 14, y - 60, 28, 8, '#1e293b');
  cell(ctx, x - 11, y - 58, 22, 4, PALETTE.rockDark);
  cell(ctx, x - 9, y - 63, 18, 5, '#78350f');
  if (w.camp.beaconLit) {
    const f = Math.sin(time * 16) * 3;
    cell(ctx, x - 12, y - 82 + f * 0.4, 24, 22, PALETTE.ember);
    cell(ctx, x - 8, y - 96 + f, 16, 26, PALETTE.gold);
    cell(ctx, x - 4, y - 104 - f * 0.5, 8, 24, '#fef08a');
  } else if (w.day >= 5) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(253, 224, 71, ${0.35 + pulse * 0.45})`;
    ctx.fillRect(x - 8, y - 66, 16, 4);
  }
}

// A wolf drawn at a given scale. Bodies are dark slate with a lighter back,
// red eyes, and the alpha is bigger and maroon with orange eyes. `dim` is
// used for the above-darkness pass: the body is translucent but still a body.
// `boost` enlarges the wolf for that pass (night only), and the dim pass
// adds a warm halo plus an orange rim so the animal separates from black.
function drawWolf(ctx, wolf, dim, boost) {
  const s = wolf.scale * (boost || 1);
  const x = Math.round(wolf.x);
  const y = Math.round(wolf.y);
  const dir = Math.cos(wolf.angle) < 0 ? -1 : 1;
  const stride = Math.sin(wolf.phase) * 3 * s;
  const body = wolf.isAlpha ? '#4a2e3d' : '#1e293b';
  const dark = wolf.isAlpha ? '#2e1a24' : '#0f172a';
  const back = wolf.isAlpha ? '#6b3a4d' : '#334155';
  const eye = wolf.isAlpha ? '#ff7a3a' : '#f43f5e';
  ctx.save();
  ctx.globalAlpha = dim ? 0.9 * Math.max(0, Math.min(1, wolf.alpha)) : Math.max(0, Math.min(1, wolf.alpha));
  if (dim) {
    const halo = ctx.createRadialGradient(x, y - 4 * s, 2, x, y - 4 * s, 30 * s);
    halo.addColorStop(0, wolf.isAlpha ? 'rgba(255, 122, 58, 0.30)' : 'rgba(244, 63, 94, 0.22)');
    halo.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y - 4 * s, 30 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  shade(ctx, x, y + 6 * s, 15 * s, 6 * s, 0.45);
  cell(ctx, x - 9 * s + stride, y + 1, 3 * s, 6 * s, dark);
  cell(ctx, x + 5 * s - stride, y + 1, 3 * s, 6 * s, dark);
  cell(ctx, x - 12 * s, y - 8 * s, 24 * s, 11 * s, dark);
  cell(ctx, x - 10 * s, y - 10 * s, 18 * s, 8 * s, body);
  cell(ctx, x - 8 * s, y - 11 * s, 14 * s, 3 * s, back);
  cell(ctx, x - dir * 16 * s, y - 9 * s, 6 * s, 4 * s, body);
  const hx = x + dir * 10 * s;
  cell(ctx, hx - 5 * s, y - 13 * s, 11 * s, 9 * s, dark);
  cell(ctx, hx - 3 * s, y - 17 * s, 3 * s, 4 * s, body);
  cell(ctx, hx + 2 * s, y - 17 * s, 3 * s, 4 * s, body);
  cell(ctx, hx + (dir > 0 ? 4 : -8) * s, y - 9 * s, 5 * s, 4 * s, body);
  if (!dim) {
    cell(ctx, hx + (dir > 0 ? 2 : -4) * s, y - 11 * s, 2 * s, 2 * s, eye);
    cell(ctx, hx + (dir > 0 ? 2 : -4) * s, y - 11 * s, 1, 1, '#fecdd3');
  }
  if (dim) {
    // Orange rim tracing the animal's outline, drawn on top of the body.
    ctx.strokeStyle = wolf.isAlpha ? 'rgba(255, 150, 60, 0.9)' : 'rgba(255, 110, 80, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y - 5 * s, 17 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (wolf.slowed > 0 && !dim) {
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y - 4, 16 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx, w, time) {
  const p = w.player;
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  const speed = Math.hypot(p.vx, p.vy);
  const bob = speed > 10 ? Math.abs(Math.sin(p.walk)) * 2 : Math.sin(time * 2.5) * 0.6;
  const swing = speed > 10 ? Math.sin(p.walk) * 3 : 0;
  const dir = p.faceX < -0.2 ? -1 : 1;
  if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0) ctx.globalAlpha = 0.55;
  shade(ctx, x, y + 6, 12, 5, 0.45);
  cell(ctx, x - 5, y + 1 + swing * 0.5, 4, 5, '#3e2723');
  cell(ctx, x + 1, y + 1 - swing * 0.5, 4, 5, '#3e2723');
  cell(ctx, x - 8, y - 13 - bob, 16, 15, '#2d4a3e');
  cell(ctx, x - 6, y - 12 - bob, 12, 12, '#3b6252');
  cell(ctx, x - dir * 8, y - 12 - bob, 4, 10, '#6b4423');
  cell(ctx, x - 6, y - 4 - bob, 12, 2, '#451a03');
  cell(ctx, x - dir * 4, y - 4 - bob, 3, 4, PALETTE.gold);
  cell(ctx, x - 6, y - 22 - bob, 12, 10, '#22382f');
  cell(ctx, x - 4, y - 20 - bob, 8, 7, '#f1c27d');
  cell(ctx, x + (dir > 0 ? 1 : -3), y - 18 - bob, 2, 2, '#0f172a');
  if (p.swing > 0) {
    const ang = (1 - p.swing / 0.22) * 1.4 - 0.7;
    const ax = x + p.faceX * 14 + Math.cos(ang) * 4;
    const ay = y - 8 + p.faceY * 14 + Math.sin(ang) * 4;
    if (w.inv.made.axe) {
      cell(ctx, ax - 2, ay - 6, 3, 12, '#78350f');
      cell(ctx, ax - 4, ay - 7, 7, 5, '#cbd5e1');
    } else {
      cell(ctx, ax - 2, ay - 2, 5, 5, '#f1c27d');
    }
  } else if (w.inv.made.axe && !p.torchOn) {
    cell(ctx, x + dir * 7, y - 11 - bob, 2, 10, '#78350f');
    cell(ctx, x + dir * 6, y - 12 - bob, 5, 4, '#94a3b8');
  }
  if (p.torchOn) {
    const tx = x + dir * 9;
    const ty = y - 11 - bob;
    const flick = Math.sin(time * 22) * 1.5;
    cell(ctx, tx - 1, ty - 4, 3, 11, '#78350f');
    cell(ctx, tx - 3, ty - 9 + flick * 0.4, 7, 6, PALETTE.ember);
    cell(ctx, tx - 2, ty - 11 + flick, 5, 5, '#fde047');
  }
  ctx.globalAlpha = 1;
}

export function render(ctx, w, vw, vh) {
  const time = w.time;
  const shakeX = w.shake > 0 ? (Math.random() - 0.5) * w.shake : 0;
  const shakeY = w.shake > 0 ? (Math.random() - 0.5) * w.shake : 0;
  // Visible world rect under the camera zoom: the viewport shows
  // vw / ZOOM world pixels across, so culling uses viewW/viewH.
  const viewW = vw / CAMERA_ZOOM;
  const viewH = vh / CAMERA_ZOOM;
  const camL = w.camera.x - viewW / 2;
  const camT = w.camera.y - viewH / 2;

  ctx.save();
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, 0, vw, vh);
  // World -> screen: (world - camera) * ZOOM + viewport centre. Shake
  // stays in screen pixels so a hit still reads as a jolt, not a pan.
  ctx.translate(vw / 2 + shakeX, vh / 2 + shakeY);
  ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
  ctx.translate(-Math.round(w.camera.x), -Math.round(w.camera.y));

  // Checkerboard grass in the visible region (one tile of slack so the
  // screen-space shake never exposes an unpainted strip).
  const tile = 48;
  const c0 = Math.max(0, Math.floor(camL / tile) - 1);
  const c1 = Math.min(Math.ceil(WORLD_W / tile), Math.ceil((camL + viewW) / tile) + 1);
  const r0 = Math.max(0, Math.floor(camT / tile) - 1);
  const r1 = Math.min(Math.ceil(WORLD_H / tile), Math.ceil((camT + viewH) / tile) + 1);
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      if ((r + c) % 2 === 0) {
        ctx.fillStyle = PALETTE.groundAlt;
        ctx.fillRect(c * tile, r * tile, tile, tile);
      }
    }
  }

  // The clearing: warm disc, darker heart, dashed gold ring for home.
  ctx.fillStyle = PALETTE.clearing;
  ctx.beginPath();
  ctx.arc(CLEAR_X, CLEAR_Y, CLEAR_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.clearingInner;
  ctx.beginPath();
  ctx.arc(CLEAR_X, CLEAR_Y, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(CLEAR_X, CLEAR_Y, CLEAR_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#070b08';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, WORLD_W - 24, WORLD_H - 24);

  // Ground speckle in view.
  for (let i = 0; i < w.details.length; i++) {
    const g = w.details[i];
    if (g.x < camL - 20 || g.x > camL + viewW + 20 || g.y < camT - 20 || g.y > camT + viewH + 20) continue;
    if (g.kind === 'tuft') {
      cell(ctx, g.x, g.y, 2, 4, '#24422f');
      cell(ctx, g.x + 3, g.y + 1, 2, 3, '#1d3727');
    } else if (g.kind === 'moss') {
      cell(ctx, g.x, g.y, 6, 3, '#1f3b2a');
    } else if (g.kind === 'pebble') {
      cell(ctx, g.x, g.y, 4, 3, '#3c4856');
    } else {
      cell(ctx, g.x, g.y, 2, 2, '#94a3b8');
    }
  }

  // Y-sorted world: nodes, fire, beacon, fence, wolves, player.
  const items = [];
  for (let i = 0; i < w.nodes.length; i++) {
    const n = w.nodes[i];
    if (n.x < camL - 80 || n.x > camL + viewW + 80 || n.y < camT - 80 || n.y > camT + viewH + 100) continue;
    items.push({
      sortY: n.y,
      draw(c) {
        if (n.kind === 'tree') drawTree(c, n, time);
        else if (n.kind === 'rock') drawRock(c, n);
        else drawBush(c, n);
      },
    });
  }
  items.push({ sortY: w.camp.fireY, draw: (c) => drawFire(c, w, time) });
  items.push({ sortY: w.camp.fireY + 42, draw: (c) => drawDressing(c, w) });
  if (w.camp.beaconBuilt) items.push({ sortY: w.camp.beaconY, draw: (c) => drawBeacon(c, w, time) });
  for (const stake of fenceStakes(w)) items.push(stake);
  for (let i = 0; i < w.wolves.length; i++) {
    const wolf = w.wolves[i];
    items.push({ sortY: wolf.y, draw: (c) => drawWolf(c, wolf, false) });
  }
  items.push({ sortY: w.player.y, draw: (c) => drawPlayer(c, w, time) });
  items.sort((a, b) => a.sortY - b.sortY);
  for (let i = 0; i < items.length; i++) items[i].draw(ctx);

  // Gold hover outline on the targeted node.
  if (w.hover !== null) {
    const node = w.nodes.find((n) => n.id === w.hover && !n.depleted);
    if (node) {
      const near = Math.hypot(node.x - w.player.x, node.y - w.player.y) <= GATHER_RANGE + node.radius * 0.5;
      ctx.strokeStyle = near ? PALETTE.gold : 'rgba(203, 213, 225, 0.5)';
      ctx.lineWidth = 2;
      const r = node.kind === 'tree' ? 24 : node.radius + 6;
      const hy = node.kind === 'tree' ? node.y - 14 : node.y - 4;
      ctx.strokeRect(Math.round(node.x - r), Math.round(hy - r), r * 2, r * 2);
    }
  }

  // Particles.
  for (let i = 0; i < w.parts.length; i++) {
    const pt = w.parts[i];
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    cell(ctx, pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size, pt.color);
  }
  ctx.globalAlpha = 1;

  // Warm glow around fires, stronger at night.
  const glow = (gx, gy, radius, strength) => {
    const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, radius);
    grad.addColorStop(0, `rgba(255, 168, 64, ${0.34 * strength})`);
    grad.addColorStop(0.45, `rgba(245, 101, 28, ${0.15 * strength})`);
    grad.addColorStop(1, 'rgba(245, 101, 28, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  const glowK = 0.4 + w.nightAlpha * 0.8;
  if (w.camp.fireBuilt && w.camp.fireLit) {
    glow(w.camp.fireX, w.camp.fireY - 6, FIRE_LIGHT_R + Math.sin(time * 13) * 7, glowK);
  }
  if (w.player.torchOn) {
    glow(w.player.x, w.player.y - 10, TORCH_LIGHT_R + Math.sin(time * 17) * 4, glowK);
  }
  if (w.camp.beaconLit) {
    glow(w.camp.beaconX, w.camp.beaconY - 60, BEACON_LIGHT_R, 1.2);
  }
  ctx.restore();

  // Night fog with light pools carved out of it.
  if (w.nightAlpha > 0.01) {
    const layer = lightLayer(vw, vh);
    const lctx = layer.getContext('2d');
    if (lctx) {
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, vw, vh);
      lctx.fillStyle = `rgba(5, 8, 16, ${w.nightAlpha.toFixed(3)})`;
      lctx.fillRect(0, 0, vw, vh);
      lctx.globalCompositeOperation = 'destination-out';
      const carve = (wx, wy, radius, strength) => {
        // World -> screen under the zoom: (world - camera) * ZOOM + centre,
        // and the carve radius scales with it so the light pool keeps its
        // world size on screen.
        const sx = (wx - w.camera.x) * CAMERA_ZOOM + vw / 2;
        const sy = (wy - w.camera.y) * CAMERA_ZOOM + vh / 2;
        const sr = radius * CAMERA_ZOOM;
        const grad = lctx.createRadialGradient(sx, sy, sr * 0.18, sx, sy, sr);
        grad.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
        grad.addColorStop(0.65, `rgba(0, 0, 0, ${strength * 0.72})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(sx, sy, sr, 0, Math.PI * 2);
        lctx.fill();
      };
      carve(w.player.x, w.player.y - 8, 54, 0.74);
      if (w.camp.fireBuilt && w.camp.fireLit) {
        carve(w.camp.fireX, w.camp.fireY - 4, FIRE_LIGHT_R + 18 + Math.sin(time * 13) * 6, 1);
      }
      if (w.player.torchOn) {
        carve(w.player.x, w.player.y - 10, TORCH_LIGHT_R + 12 + Math.sin(time * 18) * 4, 1);
      }
      if (w.camp.beaconLit) {
        carve(w.camp.beaconX, w.camp.beaconY - 50, BEACON_LIGHT_R + 30, 1);
      }
      ctx.drawImage(layer, 0, 0);
    }
  }

  // Wolves above the darkness: dimmed bodies plus bright eyes, so the pack
  // reads as animals circling the light instead of floating dots. At night
  // the wolves are drawn 1.25x larger with an orange rim and a halo behind
  // each eye, so they still read as animals at the 300 px contact-sheet
  // size instead of vanishing into the black.
  if (w.nightAlpha > 0.25 && w.wolves.length > 0) {
    ctx.save();
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
    ctx.translate(-Math.round(w.camera.x), -Math.round(w.camera.y));
    for (let i = 0; i < w.wolves.length; i++) {
      const wolf = w.wolves[i];
      if (wolf.alpha <= 0.1) continue;
      drawWolf(ctx, wolf, true, 1.25);
      const dir = Math.cos(wolf.angle) < 0 ? -1 : 1;
      const hx = Math.round(wolf.x + dir * 10 * wolf.scale);
      const hy = Math.round(wolf.y);
      const eye = wolf.isAlpha ? '#ff7a3a' : '#f43f5e';
      const halo = wolf.isAlpha ? 'rgba(255, 122, 58, 0.4)' : 'rgba(244, 63, 94, 0.4)';
      ctx.globalAlpha = Math.min(1, wolf.alpha * (w.nightAlpha + 0.1));
      const eyeY = hy - 11 * wolf.scale;
      const eyeXs = [
        hx + (dir > 0 ? 2 : -4) * wolf.scale,
        hx + (dir > 0 ? 6 : -8) * wolf.scale,
      ];
      for (let k = 0; k < eyeXs.length; k++) {
        const ex = Math.round(eyeXs[k]);
        const ey = Math.round(eyeY);
        ctx.fillStyle = halo;
        ctx.fillRect(ex - 2, ey - 2, 7, 7);
        cell(ctx, ex, ey, 3, 3, eye);
      }
    }
    ctx.restore();
  }

  // Floating feedback text, always above the dark.
  ctx.save();
  ctx.translate(vw / 2, vh / 2);
  ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
  ctx.translate(-Math.round(w.camera.x), -Math.round(w.camera.y));
  ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < w.floats.length; i++) {
    const ft = w.floats[i];
    ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / (ft.max * 0.6)));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }
  ctx.restore();

  // Cold red vignette while freezing, red flash on a bite.
  if (w.player.inDark) {
    const pulse = 0.22 + 0.12 * Math.sin(time * 5);
    const vg = ctx.createRadialGradient(
      vw / 2, vh / 2, Math.min(vw, vh) * 0.28,
      vw / 2, vh / 2, Math.max(vw, vh) * 0.72,
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(127, 29, 29, ${pulse})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, vw, vh);
  }
  if (w.flash > 0.01) {
    ctx.fillStyle = `rgba(220, 38, 38, ${(w.flash * 0.45).toFixed(3)})`;
    ctx.fillRect(0, 0, vw, vh);
  }

  // Gold compass arrow back to the clearing when the player wanders off.
  const dClear = Math.hypot(w.player.x - CLEAR_X, w.player.y - CLEAR_Y);
  if (dClear > 360) {
    const angle = Math.atan2(CLEAR_Y - w.player.y, CLEAR_X - w.player.x);
    const rr = Math.min(vw, vh) * 0.34;
    const ix = vw / 2 + Math.cos(angle) * rr;
    const iy = vh / 2 + Math.sin(angle) * rr;
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
    ctx.fillText('Clearing', Math.round(ix), Math.round(iy + 18));
  }
}
