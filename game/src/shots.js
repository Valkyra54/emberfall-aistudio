// Staged screenshots. `?shot=cover|night|build|title&seed=7` freezes the
// simulation and arranges one readable scene per shot: the title screen, a
// dressed daytime camp, a night with the wolf pack circling the fire, and
// the craft modal open over the camp. The world seed keeps the forest the
// same every time.
import { CLEAR_X, CLEAR_Y, FIRE_LIGHT_R } from './config.js';

function placeWolf(w, angle, dist, isAlpha, i) {
  const x = CLEAR_X + Math.cos(angle) * dist;
  const y = CLEAR_Y + Math.sin(angle) * dist;
  return {
    id: w.nextId++,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: angle + Math.PI,
    orbit: angle,
    dir: i % 2 === 0 ? 1 : -1,
    orbitR: dist,
    phase: Math.random() * Math.PI * 2,
    slowed: 0,
    recoil: 0,
    leaving: false,
    alpha: 1,
    isAlpha,
    scale: isAlpha ? 1.8 : 1.4,
  };
}

function atCamp(w, dx, dy) {
  w.player.x = w.camp.fireX + dx;
  w.player.y = w.camp.fireY + dy;
  w.player.vx = 0;
  w.player.vy = 0;
  w.camera.x = w.player.x;
  w.camera.y = w.player.y;
}

export function stageShot(w, shot) {
  if (shot === 'title') {
    w.phase = 'title';
    w.cycle = 20;
    w.night = false;
    w.nightAlpha = 0;
    w.camera.x = CLEAR_X;
    w.camera.y = CLEAR_Y;
    return;
  }
  if (shot === 'cover') {
    w.phase = 'playing';
    w.day = 2;
    w.cycle = 30;
    w.night = false;
    w.nightAlpha = 0;
    w.inv.made.axe = true;
    w.inv.made.fire = true;
    w.inv.made.fence = true;
    w.inv.made.beacon = true;
    w.camp.fireBuilt = true;
    w.camp.fireLit = true;
    w.camp.fenceBuilt = true;
    w.camp.beaconBuilt = true;
    w.inv.wood = 12;
    w.inv.stone = 8;
    w.inv.berries = 3;
    atCamp(w, 44, 62);
    return;
  }
  if (shot === 'night') {
    w.phase = 'playing';
    w.day = 4;
    w.cycle = 100;
    w.night = true;
    w.nightAlpha = 0.93;
    w.inv.made.axe = true;
    w.inv.made.fire = true;
    w.inv.made.torch = true;
    w.player.torchOn = true;
    w.camp.fireBuilt = true;
    w.camp.fireLit = true;
    w.inv.wood = 9;
    w.inv.stone = 5;
    // Cluster the pack on the near side of the fire, just outside the
    // firelight edge, with the alpha front-right — so the shot reads as
    // animals circling the light, not dots lost at the frame edges.
    const dist = FIRE_LIGHT_R + 12;
    const angles = [0.3, 1.0, 1.8, 0.7];
    for (let i = 0; i < angles.length; i++) {
      w.wolves.push(placeWolf(w, angles[i], dist + (i % 3) * 12, i === 3, i));
    }
    atCamp(w, 70, 70);
    return;
  }
  if (shot === 'build') {
    w.phase = 'playing';
    w.day = 1;
    w.cycle = 25;
    w.night = false;
    w.nightAlpha = 0;
    w.inv.made.axe = true;
    w.camp.fireBuilt = true;
    w.camp.fireLit = true;
    w.inv.wood = 6;
    w.inv.stone = 4;
    w.craftOpen = true;
    atCamp(w, 40, 58);
    return;
  }
  // Unknown shot name: plain daytime play.
  w.phase = 'playing';
  w.cycle = 20;
}
