// EMBERFALL simulation. Plain state object in, plain state object out — no
// framework, no hidden globals. The loop runs at whatever rAF gives it and
// clamps each step to 50 ms so a slow frame never teleports the player.
import {
  BEACON_LIGHT_R,
  CAMERA_ZOOM,
  CLEAR_X,
  CLEAR_Y,
  CYCLE_LEN,
  DARK_DRAIN,
  DAY_LEN,
  FENCE_R,
  FIRE_LIGHT_R,
  GATHER_RANGE,
  HUNGER_DRAIN,
  INTERACT_RANGE,
  MAX_DAY,
  NIGHT_LEN,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  RECIPES,
  STARVE_DRAIN,
  TORCH_LIGHT_R,
  WOLF_BASE_SPEED,
  WOLF_HIT_DAMAGE,
  WOLF_SPEED_PER_DAY,
  WOLF_STALK_R,
  WOLF_TOUCH_R,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { generateWorld } from './world.js';

export function createWorld(seed) {
  const built = generateWorld(seed);
  return {
    phase: 'title',
    seed,
    day: 1,
    cycle: 0,
    night: false,
    nightAlpha: 0,
    time: 0,
    player: {
      x: CLEAR_X,
      y: CLEAR_Y + 32,
      vx: 0,
      vy: 0,
      faceX: 0,
      faceY: 1,
      walk: 0,
      swing: 0,
      hurt: 0,
      invuln: 0,
      hp: 100,
      hunger: 100,
      stamina: 100,
      staminaLock: 0,
      torchOn: false,
      inDark: false,
      inLight: true,
    },
    inv: {
      wood: 0,
      stone: 0,
      berries: 0,
      made: { axe: false, fire: false, torch: false, fence: false, beacon: false },
    },
    camp: {
      fireBuilt: false,
      fireLit: false,
      fireX: CLEAR_X,
      fireY: CLEAR_Y,
      fenceBuilt: false,
      beaconBuilt: false,
      beaconLit: false,
      beaconX: CLEAR_X + 76,
      beaconY: CLEAR_Y - 64,
    },
    tally: { wood: 0, stone: 0, berries: 0, repelled: 0 },
    nodes: built.nodes,
    details: built.details,
    wolves: [],
    parts: [],
    floats: [],
    camera: { x: CLEAR_X, y: CLEAR_Y + 32 },
    shake: 0,
    flash: 0,
    cause: '',
    hover: null,
    prompt: null,
    gatherCd: 0,
    fireflyT: 0,
    nextId: built.nextId,
    craftOpen: false,
    helpOpen: false,
  };
}

// ---- feedback helpers -------------------------------------------------

export function addFloat(w, x, y, text, color) {
  w.floats.push({ id: w.nextId++, x, y, text, color: color || '#fde68a', life: 1.15, max: 1.15 });
}

export function burst(w, x, y, count, color, speed, size, life) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * (speed || 65);
    w.parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 12,
      life: (life || 0.45) * (0.7 + Math.random() * 0.5),
      max: life || 0.45,
      size: (size || 3) + (Math.random() > 0.6 ? 1 : 0),
      color,
    });
  }
}

// ---- crafting ---------------------------------------------------------

export function recipeStatus(w, id) {
  const recipe = RECIPES.find((r) => r.id === id);
  const made = w.inv.made[id];
  const unlocked = recipe.needs === null || w.inv.made[recipe.needs];
  const affordable = w.inv.wood >= recipe.wood && w.inv.stone >= recipe.stone;
  return { recipe, made, unlocked, affordable };
}

export function tryCraft(w, id) {
  const { recipe, made, unlocked, affordable } = recipeStatus(w, id);
  if (!recipe || made || !unlocked || !affordable) return false;
  w.inv.wood -= recipe.wood;
  w.inv.stone -= recipe.stone;
  w.inv.made[id] = true;
  const p = w.player;
  if (id === 'axe') {
    addFloat(w, p.x, p.y - 24, 'Stone Axe Crafted!', '#fcd34d');
    burst(w, p.x, p.y - 10, 10, '#cbd5e1', 70, 3, 0.5);
  } else if (id === 'fire') {
    w.camp.fireBuilt = true;
    w.camp.fireLit = true;
    addFloat(w, w.camp.fireX, w.camp.fireY - 28, 'Campfire Built!', '#fb923c');
    burst(w, w.camp.fireX, w.camp.fireY, 18, '#f97316', 95, 4, 0.65);
  } else if (id === 'torch') {
    p.torchOn = true;
    addFloat(w, p.x, p.y - 26, 'Torch Equipped (Q)', '#fbbf24');
    burst(w, p.x, p.y - 12, 12, '#fbbf24', 75, 3, 0.5);
  } else if (id === 'fence') {
    w.camp.fenceBuilt = true;
    addFloat(w, w.camp.fireX, w.camp.fireY - 40, 'Palisade Ring Built!', '#d97706');
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      burst(
        w,
        w.camp.fireX + Math.cos(a) * FENCE_R,
        w.camp.fireY + Math.sin(a) * FENCE_R,
        2,
        '#92400e',
        35,
        3,
        0.5,
      );
    }
  } else if (id === 'beacon') {
    w.camp.beaconBuilt = true;
    addFloat(w, w.camp.beaconX, w.camp.beaconY - 38, 'Beacon Built! Light on Day 5', '#fde047');
    burst(w, w.camp.beaconX, w.camp.beaconY - 12, 18, '#fde047', 85, 3, 0.65);
  }
  return true;
}

export function toggleTorch(w) {
  const p = w.player;
  if (!w.inv.made.torch) {
    addFloat(w, p.x, p.y - 24, 'Craft Torch first (C)', '#94a3b8');
    return;
  }
  p.torchOn = !p.torchOn;
  addFloat(w, p.x, p.y - 24, p.torchOn ? 'Torch Lit' : 'Torch Stowed', p.torchOn ? '#fbbf24' : '#94a3b8');
}

export function eatBerry(w) {
  const p = w.player;
  if (w.inv.berries <= 0) return false;
  if (p.hunger >= 100 && p.hp >= 100) {
    addFloat(w, p.x, p.y - 24, 'Already Full', '#94a3b8');
    return false;
  }
  w.inv.berries -= 1;
  p.hunger = Math.min(100, p.hunger + 26);
  p.hp = Math.min(100, p.hp + 6);
  addFloat(w, p.x, p.y - 24, '+26 Hunger', '#fb7185');
  burst(w, p.x, p.y - 8, 8, '#e11d48', 50, 3, 0.45);
  return true;
}

// ---- gathering ----------------------------------------------------------

export function gather(w, node) {
  if (!node || node.depleted) return false;
  if (w.gatherCd > 0) return false;
  const p = w.player;
  const dist = Math.hypot(node.x - p.x, node.y - p.y);
  if (dist > GATHER_RANGE + node.radius * 0.5) {
    addFloat(w, node.x, node.y - 24, 'Move Closer', '#cbd5e1');
    return false;
  }
  const hasAxe = w.inv.made.axe;
  const cost = hasAxe ? 6 : 10;
  if (p.stamina < cost) {
    addFloat(w, p.x, p.y - 24, 'Low Stamina', '#facc15');
    return false;
  }
  p.stamina = Math.max(0, p.stamina - cost);
  p.staminaLock = 0.45;
  w.gatherCd = hasAxe ? 0.24 : 0.48;
  p.swing = 0.22;
  const dx = node.x - p.x;
  const dy = node.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  p.faceX = dx / len;
  p.faceY = dy / len;

  node.hp -= hasAxe ? 2 : 1;
  node.hitTimer = 0.16;

  if (node.kind === 'tree') {
    w.inv.wood += 1;
    w.tally.wood += 1;
    addFloat(w, node.x, node.y - 28, '+1 Wood', '#d97706');
    burst(w, node.x, node.y - 8, 7, '#a16207', 75, 3, 0.45);
    burst(w, node.x, node.y - 16, 4, '#2d6a4f', 55, 3, 0.4);
  } else if (node.kind === 'rock') {
    w.inv.stone += 1;
    w.tally.stone += 1;
    addFloat(w, node.x, node.y - 24, '+1 Stone', '#cbd5e1');
    burst(w, node.x, node.y - 6, 8, '#94a3b8', 85, 3, 0.4);
  } else {
    w.inv.berries += 1;
    w.tally.berries += 1;
    addFloat(w, node.x, node.y - 22, '+1 Berries', '#fb7185');
    burst(w, node.x, node.y - 8, 7, '#e11d48', 65, 3, 0.4);
  }

  if (node.hp <= 0) {
    node.depleted = true;
    node.regrowTimer = node.kind === 'bush' ? 32 : 70;
    if (node.kind === 'tree') {
      w.inv.wood += 1;
      w.tally.wood += 1;
      addFloat(w, node.x, node.y - 44, '+1 Wood', '#fbbf24');
      burst(w, node.x, node.y - 12, 14, '#78350f', 95, 4, 0.55);
    } else if (node.kind === 'rock') {
      w.inv.stone += 1;
      w.tally.stone += 1;
      addFloat(w, node.x, node.y - 40, '+1 Stone', '#e2e8f0');
      burst(w, node.x, node.y - 6, 12, '#64748b', 95, 3, 0.5);
    }
  }
  return true;
}

export function nodeAt(w, wx, wy) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < w.nodes.length; i++) {
    const n = w.nodes[i];
    if (n.depleted) continue;
    const hitY = n.kind === 'tree' ? n.y - 14 : n.y - 4;
    const hitR = n.kind === 'tree' ? 32 : n.radius + 12;
    const d = Math.hypot(wx - n.x, wy - hitY);
    if (d <= hitR && d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

// ---- interact (E key) ---------------------------------------------------

export function interact(w) {
  const p = w.player;
  const c = w.camp;
  if (c.beaconBuilt && !c.beaconLit) {
    if (Math.hypot(p.x - c.beaconX, p.y - c.beaconY) <= INTERACT_RANGE) {
      if (w.day >= MAX_DAY) {
        c.beaconLit = true;
        burst(w, c.beaconX, c.beaconY - 38, 45, '#fde047', 140, 4, 1.1);
        addFloat(w, c.beaconX, c.beaconY - 56, 'BEACON LIT!', '#fde047');
        return 'victory';
      }
      addFloat(w, c.beaconX, c.beaconY - 40, `Wait until Day ${MAX_DAY} (Day ${w.day}/${MAX_DAY})`, '#fde68a');
      return 'none';
    }
  }
  if (c.fireBuilt && !c.fireLit) {
    if (Math.hypot(p.x - c.fireX, p.y - c.fireY) <= INTERACT_RANGE) {
      c.fireLit = true;
      burst(w, c.fireX, c.fireY, 18, '#fb923c', 90, 4, 0.6);
      addFloat(w, c.fireX, c.fireY - 26, 'Campfire Lit!', '#fb923c');
      return 'none';
    }
  }
  let bush = null;
  let bushD = INTERACT_RANGE;
  for (let i = 0; i < w.nodes.length; i++) {
    const n = w.nodes[i];
    if (n.kind !== 'bush' || n.depleted) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d <= bushD) {
      bushD = d;
      bush = n;
    }
  }
  if (bush) {
    gather(w, bush);
    return 'none';
  }
  if (w.inv.berries > 0) {
    eatBerry(w);
    return 'none';
  }
  if (c.fireBuilt && c.fireLit) {
    if (Math.hypot(p.x - c.fireX, p.y - c.fireY) <= INTERACT_RANGE) {
      burst(w, c.fireX, c.fireY - 4, 10, '#fbbf24', 70, 3, 0.55);
      addFloat(w, c.fireX, c.fireY - 26, 'Warmth Restored', '#fdba74');
      return 'none';
    }
  }
  addFloat(w, p.x, p.y - 24, 'Nothing nearby to use', '#94a3b8');
  return 'none';
}

// ---- light & wolves -----------------------------------------------------

export function inSafeLight(w, x, y) {
  if (!w.night) return true;
  const c = w.camp;
  const p = w.player;
  if (c.beaconLit && Math.hypot(x - c.beaconX, y - c.beaconY) <= BEACON_LIGHT_R) return true;
  if (c.fireBuilt && c.fireLit && Math.hypot(x - c.fireX, y - c.fireY) <= FIRE_LIGHT_R) return true;
  if (p.torchOn && Math.hypot(x - p.x, y - p.y) <= TORCH_LIGHT_R) return true;
  return false;
}

function spawnNightWolves(w) {
  const count = Math.min(7, 2 + w.day);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = FIRE_LIGHT_R + 230 + Math.random() * 140;
    const x = Math.max(80, Math.min(WORLD_W - 80, CLEAR_X + Math.cos(angle) * dist));
    const y = Math.max(80, Math.min(WORLD_H - 80, CLEAR_Y + Math.sin(angle) * dist));
    // Night 4 and 5 bring an alpha: bigger, darker red, unmistakable.
    const alpha = w.day >= 4 && i === 0;
    w.wolves.push({
      id: w.nextId++,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: angle + Math.PI,
      orbit: angle,
      dir: i % 2 === 0 ? 1 : -1,
      orbitR: FIRE_LIGHT_R + 34 + (i % 3) * 18,
      phase: Math.random() * Math.PI * 2,
      slowed: 0,
      recoil: 0,
      leaving: false,
      alpha: 0,
      isAlpha: alpha,
      scale: alpha ? 1.8 : 1.4,
    });
  }
}

// ---- main update --------------------------------------------------------

export function update(w, input, dt, vw, vh) {
  const step = Math.min(dt, 0.05);
  const p = w.player;
  w.time += step;

  if (w.gatherCd > 0) w.gatherCd = Math.max(0, w.gatherCd - step);
  if (w.shake > 0) w.shake = Math.max(0, w.shake - step * 28);
  if (w.flash > 0) w.flash = Math.max(0, w.flash - step * 1.8);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - step);
  if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - step);
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - step);

  // Day / night clock.
  const wasNight = w.night;
  w.cycle += step;
  if (w.cycle >= CYCLE_LEN) {
    w.cycle -= CYCLE_LEN;
    if (w.day < MAX_DAY) w.day += 1;
    for (const wolf of w.wolves) wolf.leaving = true;
    if (w.camp.fireBuilt) {
      w.camp.fireLit = false;
      addFloat(
        w,
        p.x,
        p.y - 34,
        w.day === MAX_DAY ? 'Day 5 Dawn! Light the Beacon!' : `Day ${w.day} Dawn`,
        '#fde047',
      );
    } else {
      addFloat(w, p.x, p.y - 34, `Day ${w.day} Dawn`, '#fde047');
    }
  }
  w.night = w.cycle >= DAY_LEN;
  if (!wasNight && w.night) {
    spawnNightWolves(w);
    addFloat(w, p.x, p.y - 34, 'Night Falls — Seek Light!', '#f87171');
  }

  // Darkness level: ramps in over dusk, holds through the night, lifts at dawn.
  let target = 0;
  if (w.cycle >= DAY_LEN - 6 && w.cycle < DAY_LEN + 4) {
    target = ((w.cycle - (DAY_LEN - 6)) / 10) * 0.93;
  } else if (w.cycle >= DAY_LEN + 4 && w.cycle < CYCLE_LEN - 6) {
    target = 0.93;
  } else if (w.cycle >= CYCLE_LEN - 6) {
    target = ((CYCLE_LEN - w.cycle) / 6) * 0.93;
  }
  w.nightAlpha += (target - w.nightAlpha) * Math.min(1, step * 5);

  // Movement with soft acceleration so the survivor feels weighty, not icy.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(mx, my);
  if (mag > 0) {
    mx /= mag;
    my /= mag;
    p.faceX = mx;
    p.faceY = my;
    p.walk += step * 11;
  }
  p.vx += (mx * PLAYER_SPEED - p.vx) * Math.min(1, step * 16);
  p.vy += (my * PLAYER_SPEED - p.vy) * Math.min(1, step * 16);
  p.x += p.vx * step;
  p.y += p.vy * step;
  p.x = Math.max(40, Math.min(WORLD_W - 40, p.x));
  p.y = Math.max(40, Math.min(WORLD_H - 40, p.y));

  // Solid bodies: trees, rocks, bushes, beacon base.
  for (let i = 0; i < w.nodes.length; i++) {
    const n = w.nodes[i];
    if (n.depleted) continue;
    const solid = n.kind === 'tree' ? 13 : n.kind === 'rock' ? 14 : 9;
    pushOut(p, n.x, n.y, PLAYER_RADIUS + solid);
  }
  if (w.camp.beaconBuilt) pushOut(p, w.camp.beaconX, w.camp.beaconY, PLAYER_RADIUS + 16);

  // Node hit wobble and regrowth.
  for (let i = 0; i < w.nodes.length; i++) {
    const n = w.nodes[i];
    if (n.hitTimer > 0) n.hitTimer = Math.max(0, n.hitTimer - step);
    if (n.depleted) {
      n.regrowTimer -= step;
      if (n.regrowTimer <= 0) {
        if (Math.hypot(n.x - p.x, n.y - p.y) > 90) {
          n.depleted = false;
          n.hp = n.maxHp;
        } else {
          n.regrowTimer = 5;
        }
      }
    }
  }

  // Stamina comes back once the gather lock clears.
  if (p.staminaLock > 0) {
    p.staminaLock = Math.max(0, p.staminaLock - step);
  } else {
    p.stamina = Math.min(100, p.stamina + 20 * step);
  }

  // Hunger, then starvation.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * step);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DRAIN * step;
    if (p.hp <= 0) {
      p.hp = 0;
      w.cause = 'Starvation';
      return 'gameover';
    }
  }

  // The freezing darkness: health drains only at night, outside safe light.
  const safe = inSafeLight(w, p.x, p.y);
  p.inLight = safe;
  p.inDark = w.night && !safe && w.nightAlpha > 0.45;
  if (p.inDark) {
    p.hp -= DARK_DRAIN * step;
    if (p.hp <= 0) {
      p.hp = 0;
      w.cause = 'The Freezing Darkness';
      return 'gameover';
    }
  }

  // Ambient embers and fireflies.
  if (w.camp.fireBuilt && w.camp.fireLit && Math.random() < step * 9) {
    w.parts.push({
      x: w.camp.fireX + (Math.random() - 0.5) * 14,
      y: w.camp.fireY - 4,
      vx: (Math.random() - 0.5) * 18,
      vy: -26 - Math.random() * 24,
      life: 0.7 + Math.random() * 0.4,
      max: 1.1,
      size: 2,
      color: Math.random() > 0.4 ? '#fb923c' : '#fde047',
    });
  }
  if (p.torchOn && Math.random() < step * 5) {
    w.parts.push({
      x: p.x + p.faceX * 10,
      y: p.y - 10,
      vx: (Math.random() - 0.5) * 14,
      vy: -22 - Math.random() * 14,
      life: 0.45,
      max: 0.45,
      size: 2,
      color: '#fbbf24',
    });
  }
  if (w.night) {
    w.fireflyT -= step;
    if (w.fireflyT <= 0) {
      w.fireflyT = 0.28;
      w.parts.push({
        x: p.x + (Math.random() - 0.5) * 700,
        y: p.y + (Math.random() - 0.5) * 500,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        life: 1.6,
        max: 1.6,
        size: 2,
        color: '#a3e635',
      });
    }
  }

  // Wolves.
  for (let i = w.wolves.length - 1; i >= 0; i--) {
    const wolf = w.wolves[i];
    wolf.phase += step * 9;
    if (wolf.leaving) {
      wolf.alpha -= step * 1.4;
      if (Math.random() < step * 10) burst(w, wolf.x, wolf.y, 1, '#334155', 30, 3, 0.4);
      if (wolf.alpha <= 0) w.wolves.splice(i, 1);
      continue;
    }
    wolf.alpha = Math.min(1, wolf.alpha + step * 1.5);
    if (wolf.recoil > 0) wolf.recoil = Math.max(0, wolf.recoil - step);

    const fireOn = w.camp.fireBuilt && w.camp.fireLit;
    const dFire = Math.hypot(wolf.x - w.camp.fireX, wolf.y - w.camp.fireY);
    const dPlayer = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    let speed = WOLF_BASE_SPEED + w.day * WOLF_SPEED_PER_DAY;

    if (w.camp.fenceBuilt) {
      const ringGap = Math.abs(dFire - FENCE_R);
      if (ringGap < 30 || dFire < FENCE_R + 18) {
        speed *= 0.38;
        wolf.slowed = 0.25;
      }
    }
    if (wolf.slowed > 0) wolf.slowed = Math.max(0, wolf.slowed - step);

    const inFire = fireOn && dFire < FIRE_LIGHT_R + 10;
    const inTorch = p.torchOn && dPlayer < TORCH_LIGHT_R + 12;
    let tvx = 0;
    let tvy = 0;
    if (inFire) {
      const rx = wolf.x - w.camp.fireX;
      const ry = wolf.y - w.camp.fireY;
      const rl = Math.hypot(rx, ry) || 1;
      tvx = (rx / rl) * speed * 1.55;
      tvy = (ry / rl) * speed * 1.55;
    } else if (inTorch) {
      const rx = wolf.x - p.x;
      const ry = wolf.y - p.y;
      const rl = Math.hypot(rx, ry) || 1;
      tvx = (rx / rl) * speed * 1.6;
      tvy = (ry / rl) * speed * 1.6;
    } else if (wolf.recoil > 0) {
      const rx = wolf.x - p.x;
      const ry = wolf.y - p.y;
      const rl = Math.hypot(rx, ry) || 1;
      tvx = (rx / rl) * speed * 1.25;
      tvy = (ry / rl) * speed * 1.25;
    } else if (!p.inLight && dPlayer < WOLF_STALK_R) {
      const dx = p.x - wolf.x;
      const dy = p.y - wolf.y;
      const dl = Math.hypot(dx, dy) || 1;
      tvx = (dx / dl) * speed * 1.12;
      tvy = (dy / dl) * speed * 1.12;
    } else {
      const cx = w.camp.fireX;
      const cy = w.camp.fireY;
      const wantR = fireOn ? Math.max(wolf.orbitR, FIRE_LIGHT_R + 26) : 120;
      wolf.orbit += wolf.dir * ((speed * 0.72) / Math.max(120, wantR)) * step;
      const tx = cx + Math.cos(wolf.orbit) * wantR;
      const ty = cy + Math.sin(wolf.orbit) * wantR;
      const dx = tx - wolf.x;
      const dy = ty - wolf.y;
      const dl = Math.hypot(dx, dy) || 1;
      tvx = (dx / dl) * speed;
      tvy = (dy / dl) * speed;
    }
    wolf.vx += (tvx - wolf.vx) * Math.min(1, step * 7);
    wolf.vy += (tvy - wolf.vy) * Math.min(1, step * 7);
    wolf.x += wolf.vx * step;
    wolf.y += wolf.vy * step;
    if (Math.hypot(wolf.vx, wolf.vy) > 5) wolf.angle = Math.atan2(wolf.vy, wolf.vx);

    // Never let a wolf stand inside safe light.
    if (fireOn) pushOutPoint(wolf, w.camp.fireX, w.camp.fireY, FIRE_LIGHT_R + 8);
    if (p.torchOn) pushOutPoint(wolf, p.x, p.y, TORCH_LIGHT_R + 8);

    // Contact: one bite, then the survivor is briefly untouchable.
    const touch = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    if (touch < WOLF_TOUCH_R && p.invuln <= 0 && !p.torchOn) {
      p.hp = Math.max(0, p.hp - WOLF_HIT_DAMAGE);
      p.invuln = 0.85;
      p.hurt = 0.35;
      w.shake = 11;
      w.flash = 0.6;
      wolf.recoil = 0.9;
      const kx = p.x - wolf.x;
      const ky = p.y - wolf.y;
      const kl = Math.hypot(kx, ky) || 1;
      p.vx = (kx / kl) * 320;
      p.vy = (ky / kl) * 320;
      addFloat(w, p.x, p.y - 26, `-${WOLF_HIT_DAMAGE} HP`, '#f87171');
      burst(w, p.x, p.y, 12, '#ef4444', 95, 3, 0.45);
      if (p.hp <= 0) {
        w.cause = 'Shadow Wolves';
        return 'gameover';
      }
    }
  }

  // Particles and floating text age out.
  for (let i = w.parts.length - 1; i >= 0; i--) {
    const pt = w.parts[i];
    pt.x += pt.vx * step;
    pt.y += pt.vy * step;
    pt.life -= step;
    if (pt.life <= 0) w.parts.splice(i, 1);
  }
  for (let i = w.floats.length - 1; i >= 0; i--) {
    const ft = w.floats[i];
    ft.y -= 26 * step;
    ft.life -= step;
    if (ft.life <= 0) w.floats.splice(i, 1);
  }

  w.prompt = nearestPrompt(w);

  // Camera follows the player, clamped to the world. The clamp uses the
  // zoomed viewport (vw / ZOOM world pixels across), so the camera can
  // travel right up to the world edge instead of stopping a screen away.
  const halfW = vw / (2 * CAMERA_ZOOM);
  const halfH = vh / (2 * CAMERA_ZOOM);
  const tx = Math.max(halfW, Math.min(WORLD_W - halfW, p.x));
  const ty = Math.max(halfH, Math.min(WORLD_H - halfH, p.y));
  w.camera.x += (tx - w.camera.x) * Math.min(1, step * 10);
  w.camera.y += (ty - w.camera.y) * Math.min(1, step * 10);

  return 'playing';
}

function pushOut(p, cx, cy, minDist) {
  const dx = p.x - cx;
  const dy = p.y - cy;
  const d = Math.hypot(dx, dy);
  if (d > 0.001 && d < minDist) {
    p.x += (dx / d) * (minDist - d);
    p.y += (dy / d) * (minDist - d);
  }
}

function pushOutPoint(pt, cx, cy, minDist) {
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  const d = Math.hypot(dx, dy);
  if (d > 0.01 && d < minDist) {
    pt.x = cx + (dx / d) * minDist;
    pt.y = cy + (dy / d) * minDist;
  }
}

function nearestPrompt(w) {
  const p = w.player;
  const c = w.camp;
  if (c.beaconBuilt && !c.beaconLit) {
    if (Math.hypot(p.x - c.beaconX, p.y - c.beaconY) <= INTERACT_RANGE) {
      return w.day >= MAX_DAY ? 'Press E to Light Beacon' : `Beacon Ready on Day ${MAX_DAY}`;
    }
  }
  if (c.fireBuilt && !c.fireLit) {
    if (Math.hypot(p.x - c.fireX, p.y - c.fireY) <= INTERACT_RANGE) {
      return 'Press E to Light Campfire';
    }
  }
  for (let i = 0; i < w.nodes.length; i++) {
    const n = w.nodes[i];
    if (n.kind === 'bush' && !n.depleted) {
      if (Math.hypot(p.x - n.x, p.y - n.y) <= INTERACT_RANGE) {
        return 'Press E or Click to Pick Berries';
      }
    }
  }
  if (w.inv.berries > 0 && p.hunger < 80) return 'Press E to Eat Berries';
  return null;
}

// A cheap snapshot for the DOM HUD. Called every frame; the DOM only
// repaints the bits that changed.
export function hudOf(w) {
  const p = w.player;
  return {
    hp: Math.ceil(p.hp),
    hunger: Math.ceil(p.hunger),
    stamina: Math.ceil(p.stamina),
    day: w.day,
    cycle: w.cycle,
    night: w.night,
    inDark: p.inDark,
    torchOn: p.torchOn,
    wood: w.inv.wood,
    stone: w.inv.stone,
    berries: w.inv.berries,
    made: { ...w.inv.made },
    fireBuilt: w.camp.fireBuilt,
    fireLit: w.camp.fireLit,
    fenceBuilt: w.camp.fenceBuilt,
    beaconBuilt: w.camp.beaconBuilt,
    beaconLit: w.camp.beaconLit,
    prompt: w.prompt,
    cause: w.cause,
    tally: { ...w.tally },
  };
}
