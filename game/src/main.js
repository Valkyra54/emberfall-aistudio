// EMBERFALL boot and main loop. Owns the phases (title / playing / paused /
// victory / game over), the keyboard and mouse, and the requestAnimationFrame
// loop. The simulation lives in engine.js, the drawing in render.js, the DOM
// in ui.js — this file only connects them.
import {
  createWorld,
  eatBerry,
  gather,
  hudOf,
  interact,
  nodeAt,
  toggleTorch,
  tryCraft,
  update,
} from './engine.js';
import { CAMERA_ZOOM } from './config.js';
import { render } from './render.js';
import { initUI, syncUI } from './ui.js';
import { sfx } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 1000000) + 1337;

const world = createWorld(seed);
const shot = params.get('shot');
const frozen = shot !== null && shot !== '';
if (frozen) stageShot(world, shot);

const canvas = document.getElementById('ef-canvas');
const ctx = canvas.getContext('2d');

const input = { up: false, down: false, left: false, right: false };

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  ctx.imageSmoothingEnabled = false;
}
resize();
window.addEventListener('resize', resize);

function clearInput() {
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
}

function startGame() {
  const fresh = createWorld(Math.floor(Math.random() * 1000000) + 1337);
  Object.assign(world, fresh);
  world.phase = 'playing';
  clearInput();
  sfx.click();
}

const actions = {
  start: () => {
    if (world.phase === 'title' || world.phase === 'victory' || world.phase === 'gameover') {
      startGame();
    }
  },
  restart: () => startGame(),
  togglePause: () => {
    if (world.phase === 'playing') {
      clearInput();
      world.craftOpen = false;
      world.helpOpen = false;
      world.phase = 'paused';
    } else if (world.phase === 'paused') {
      world.phase = 'playing';
    }
    sfx.click();
  },
  toggleCraft: () => {
    if (world.phase !== 'playing') return;
    clearInput();
    world.helpOpen = false;
    world.craftOpen = !world.craftOpen;
    sfx.click();
  },
  toggleHelp: () => {
    if (world.phase !== 'playing' && world.phase !== 'paused') return;
    clearInput();
    world.craftOpen = false;
    world.helpOpen = !world.helpOpen;
    sfx.click();
  },
  craft: (id) => {
    if (tryCraft(world, id)) sfx.craft();
  },
  eat: () => {
    if (eatBerry(world)) sfx.eat();
  },
  torch: () => {
    toggleTorch(world);
    sfx.click();
  },
};
initUI(actions);

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  // Inverse of the renderer's zoom transform: screen -> world divides the
  // offset from the viewport centre by CAMERA_ZOOM.
  return {
    wx: world.camera.x + (sx - canvas.width / 2) / CAMERA_ZOOM,
    wy: world.camera.y + (sy - canvas.height / 2) / CAMERA_ZOOM,
  };
}

canvas.addEventListener('mousemove', (event) => {
  if (world.phase !== 'playing' || world.craftOpen || world.helpOpen) {
    world.hover = null;
    return;
  }
  const { wx, wy } = screenToWorld(event.clientX, event.clientY);
  const node = nodeAt(world, wx, wy);
  world.hover = node ? node.id : null;
});

canvas.addEventListener('click', (event) => {
  if (world.phase !== 'playing' || world.craftOpen || world.helpOpen) return;
  const { wx, wy } = screenToWorld(event.clientX, event.clientY);
  const node = nodeAt(world, wx, wy);
  if (node && gather(world, node)) sfx.chop();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'enter' && (world.phase === 'title' || world.phase === 'victory' || world.phase === 'gameover')) {
    event.preventDefault();
    actions.start();
    return;
  }
  if (world.phase !== 'playing' && world.phase !== 'paused') return;
  if (key === 'escape' || key === 'p') {
    event.preventDefault();
    if (world.craftOpen) world.craftOpen = false;
    else if (world.helpOpen) world.helpOpen = false;
    else actions.togglePause();
    return;
  }
  if (key === 'c') {
    event.preventDefault();
    actions.toggleCraft();
    return;
  }
  if (key === 'h') {
    event.preventDefault();
    actions.toggleHelp();
    return;
  }
  if (world.phase !== 'playing' || world.craftOpen || world.helpOpen) return;
  if (key === 'w' || event.key === 'ArrowUp') {
    event.preventDefault();
    input.up = true;
  } else if (key === 's' || event.key === 'ArrowDown') {
    event.preventDefault();
    input.down = true;
  } else if (key === 'a' || event.key === 'ArrowLeft') {
    event.preventDefault();
    input.left = true;
  } else if (key === 'd' || event.key === 'ArrowRight') {
    event.preventDefault();
    input.right = true;
  } else if (key === 'e') {
    event.preventDefault();
    const result = interact(world);
    if (result === 'victory') {
      clearInput();
      world.phase = 'victory';
      sfx.beacon();
    }
  } else if (key === 'q') {
    event.preventDefault();
    actions.torch();
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'w' || event.key === 'ArrowUp') input.up = false;
  if (key === 's' || event.key === 'ArrowDown') input.down = false;
  if (key === 'a' || event.key === 'ArrowLeft') input.left = false;
  if (key === 'd' || event.key === 'ArrowRight') input.right = false;
});

window.addEventListener('blur', clearInput);

// A small test hook for the automated playtest: it reads state, moves the
// survivor, grants resources and jumps the clock. It changes nothing in
// normal play and is never shown on screen.
window.__emberfall = {
  world,
  hud: () => hudOf(world),
  grant(wood, stone, berries) {
    world.inv.wood += wood || 0;
    world.inv.stone += stone || 0;
    world.inv.berries += berries || 0;
  },
  teleport(x, y) {
    world.player.x = x;
    world.player.y = y;
    world.player.vx = 0;
    world.player.vy = 0;
    world.camera.x = x;
    world.camera.y = y;
  },
  setCycle(t) {
    world.cycle = t;
  },
  setDay(d) {
    world.day = d;
  },
  craft(id) {
    return tryCraft(world, id);
  },
};

let lastTime = performance.now();
let wasNight = false;
let prevFlash = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (world.phase === 'title' || frozen) {
    // The forest stays alive behind the title and the staged shots.
    world.time += dt;
  } else if (world.phase === 'playing' && !world.craftOpen && !world.helpOpen) {
    const status = update(world, input, dt, canvas.width, canvas.height);
    if (world.night && !wasNight) sfx.night();
    wasNight = world.night;
    if (world.flash > 0 && prevFlash === 0) sfx.hurt();
    prevFlash = world.flash;
    if (status === 'gameover') {
      clearInput();
      world.phase = 'gameover';
    }
  } else if (world.phase === 'victory') {
    world.time += dt;
    for (let i = world.parts.length - 1; i >= 0; i--) {
      const pt = world.parts[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) world.parts.splice(i, 1);
    }
    if (Math.random() < dt * 16) {
      world.parts.push({
        x: world.camp.beaconX + (Math.random() - 0.5) * 18,
        y: world.camp.beaconY - 62,
        vx: (Math.random() - 0.5) * 26,
        vy: -40 - Math.random() * 40,
        life: 0.9,
        max: 0.9,
        size: 3,
        color: Math.random() > 0.4 ? '#fde047' : '#f97316',
      });
    }
  }
  render(ctx, world, canvas.width, canvas.height);
  syncUI(world, hudOf(world));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
