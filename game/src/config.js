// EMBERFALL — tuning constants. Every number here is a design decision:
// the day must give a real player enough time to chop, craft and light a
// fire before the first night, and each night must stay survivable inside
// light while staying lethal outside it.
export const WORLD_W = 2400;
export const WORLD_H = 2400;
export const CLEAR_X = WORLD_W / 2;
export const CLEAR_Y = WORLD_H / 2;
export const CLEAR_R = 235;

export const DAY_LEN = 90; // seconds of daylight
export const NIGHT_LEN = 60; // seconds of night
export const CYCLE_LEN = DAY_LEN + NIGHT_LEN;
export const MAX_DAY = 5;

export const PLAYER_SPEED = 185;
export const PLAYER_RADIUS = 14;

// Camera zoom: the world renders 1.75x closer than 1:1, so the survivor
// (~28 world px tall) reads at ~49 screen px at 1280 — and ~11 px at the
// 300 px contact-sheet size — instead of vanishing at 6 px. The zoom
// scales wolves and landmarks with the player, so nothing about collision
// or gather ranges changes; only what the camera shows.
export const CAMERA_ZOOM = 1.75;

export const HUNGER_DRAIN = 0.72; // per second
export const STARVE_DRAIN = 3.2; // health per second at 0 hunger
export const DARK_DRAIN = 4.5; // health per second in freezing darkness
export const STAMINA_REGEN = 20; // per second once the gather lock clears

export const GATHER_RANGE = 104;
export const INTERACT_RANGE = 96;

export const FIRE_LIGHT_R = 245;
export const TORCH_LIGHT_R = 138;
export const FENCE_R = 190;
export const BEACON_LIGHT_R = 380;

export const WOLF_BASE_SPEED = 108;
export const WOLF_SPEED_PER_DAY = 6;
export const WOLF_HIT_DAMAGE = 18;
export const WOLF_TOUCH_R = 26;
export const WOLF_STALK_R = 460;

// Craft chain, in order. Each recipe unlocks only after the previous one
// is built, so the player always knows the next goal.
export const RECIPES = [
  {
    id: 'axe',
    name: 'Stone Axe',
    effect: 'Chop trees twice as fast',
    wood: 3,
    stone: 2,
    needs: null,
  },
  {
    id: 'fire',
    name: 'Campfire',
    effect: 'Fearful of fire, wolves keep their distance',
    wood: 6,
    stone: 4,
    needs: 'axe',
  },
  {
    id: 'torch',
    name: 'Torch',
    effect: 'Carry your own light — press Q to equip or stow',
    wood: 2,
    stone: 1,
    needs: 'fire',
  },
  {
    id: 'fence',
    name: 'Palisade Ring',
    effect: 'A timber fence that slows prowling wolves',
    wood: 10,
    stone: 0,
    needs: 'torch',
  },
  {
    id: 'beacon',
    name: 'Beacon',
    effect: 'A tall signal tower — light it on Day 5 to be rescued',
    wood: 8,
    stone: 5,
    needs: 'fence',
  },
];

// Palette: dark and cohesive. The ground is near-black green; the clearing
// is a warmer brown disc; gold is the accent for home, light and progress.
export const PALETTE = {
  ground: '#111d15',
  groundAlt: '#142219',
  clearing: '#1d2b1f',
  clearingInner: '#25261e',
  pineDark: '#113022',
  pineMid: '#1b4933',
  pineTop: '#2b6a4b',
  trunk: '#3e2723',
  rockDark: '#334155',
  rockMid: '#475569',
  rockTop: '#64748b',
  rockHi: '#94a3b8',
  berry: '#e11d48',
  gold: '#fbbf24',
  goldDeep: '#d97706',
  ember: '#f97316',
  flame: '#ea580c',
  panel: '#0e141c',
  panelLine: '#1e293b',
  ink: '#e2e8f0',
  inkDim: '#94a3b8',
  danger: '#f43f5e',
  night: 'rgba(5, 8, 16, ',
};
