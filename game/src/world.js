// Forest generation. The clearing sits at the centre of a 2400x2400 world.
// A ring of starter nodes hugs the clearing rim so Day 1 gathering is
// immediate — a new player finds a tree, a rock and berries within a few
// steps of camp, which is what makes the first campfire reachable before
// dark. Everything else is scattered with a minimum spacing so the forest
// reads as forest, not a wall.
import { CLEAR_R, CLEAR_X, CLEAR_Y, WORLD_H, WORLD_W } from './config.js';
import { makeRng, pickInt } from './random.js';

function makeNode(id, kind, x, y, radius, hp) {
  return {
    id,
    kind,
    x,
    y,
    radius,
    hp,
    maxHp: hp,
    variant: 0,
    hitTimer: 0,
    depleted: false,
    regrowTimer: 0,
  };
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [];
  const details = [];
  let nextId = 1;

  function clearOfOthers(x, y, gap) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const dx = n.x - x;
      const dy = n.y - y;
      const need = gap + n.radius;
      if (dx * dx + dy * dy < need * need) return false;
    }
    return true;
  }

  function freeSpot(x, y, gap) {
    const dx = x - CLEAR_X;
    const dy = y - CLEAR_Y;
    if (Math.hypot(dx, dy) < CLEAR_R + 18) return false;
    if (x < 70 || x > WORLD_W - 70 || y < 70 || y > WORLD_H - 70) return false;
    return clearOfOthers(x, y, gap);
  }

  function scatter(kind, count, radius, hp, gap, tries) {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < tries) {
      attempts++;
      const x = 80 + rng() * (WORLD_W - 160);
      const y = 80 + rng() * (WORLD_H - 160);
      if (!freeSpot(x, y, gap)) continue;
      const node = makeNode(nextId++, kind, x, y, radius, hp);
      node.variant = pickInt(rng, 3);
      nodes.push(node);
      placed++;
    }
    return placed;
  }

  // Starter ring: tree, rock, bush repeating around the rim, close enough
  // that the player sees all three resource kinds from the campfire.
  const rimKinds = ['tree', 'rock', 'bush', 'tree', 'rock', 'bush', 'tree', 'rock'];
  for (let i = 0; i < rimKinds.length; i++) {
    const angle = 0.35 + i * 0.8;
    const dist = CLEAR_R + 46 + rng() * 35;
    const x = CLEAR_X + Math.cos(angle) * dist;
    const y = CLEAR_Y + Math.sin(angle) * dist;
    const kind = rimKinds[i];
    const node = makeNode(
      nextId++,
      kind,
      x,
      y,
      kind === 'tree' ? 22 : kind === 'rock' ? 19 : 17,
      kind === 'bush' ? 2 : 3,
    );
    node.variant = pickInt(rng, 3);
    nodes.push(node);
  }

  scatter('tree', 135, 22, 3, 52, 2200);
  scatter('rock', 65, 19, 3, 48, 1500);
  scatter('bush', 55, 17, 2, 42, 1400);

  // Ground speckle: grass tufts, moss, pebbles, tiny pale flowers.
  for (let i = 0; i < 650; i++) {
    const x = 40 + rng() * (WORLD_W - 80);
    const y = 40 + rng() * (WORLD_H - 80);
    const roll = rng();
    const kind = roll < 0.5 ? 'tuft' : roll < 0.78 ? 'moss' : roll < 0.94 ? 'pebble' : 'flower';
    details.push({ x, y, kind, variant: pickInt(rng, 4) });
  }

  return { nodes, details, nextId };
}
