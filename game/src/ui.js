// DOM overlays: title screen, HUD, hotbar, craft modal, help, pause and
// end screens. The canvas draws the world; the DOM draws the interface, so
// text stays crisp at any size and buttons stay real buttons. All markup
// lives in index.html — this file only wires it and keeps it in sync.
import { CYCLE_LEN, DAY_LEN, MAX_DAY, NIGHT_LEN, RECIPES } from './config.js';

function $(id) {
  return document.getElementById(id);
}

function barFill(el, pct) {
  const v = Math.max(0, Math.min(100, pct));
  el.style.width = `${v}%`;
}

export function initUI(actions) {
  $('ef-start').addEventListener('click', () => actions.start());
  $('ef-btn-craft').addEventListener('click', () => actions.toggleCraft());
  $('ef-btn-help').addEventListener('click', () => actions.toggleHelp());
  $('ef-btn-pause').addEventListener('click', () => actions.togglePause());
  $('ef-craft-close').addEventListener('click', () => actions.toggleCraft());
  $('ef-craft-back').addEventListener('click', () => actions.toggleCraft());
  $('ef-help-close').addEventListener('click', () => actions.toggleHelp());
  $('ef-help-resume').addEventListener('click', () => actions.toggleHelp());
  $('ef-pause-resume').addEventListener('click', () => actions.togglePause());
  $('ef-pause-restart').addEventListener('click', () => actions.restart());
  $('ef-end-restart').addEventListener('click', () => actions.restart());
  $('ef-eat').addEventListener('click', () => actions.eat());
  $('ef-slot-torch').addEventListener('click', () => actions.torch());
  $('ef-slot-axe').addEventListener('click', () => actions.toggleCraft());
  $('ef-slot-fire').addEventListener('click', () => actions.toggleCraft());
  $('ef-slot-fence').addEventListener('click', () => actions.toggleCraft());
  $('ef-slot-beacon').addEventListener('click', () => actions.toggleCraft());
  $('ef-craft-list').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-craft]');
    if (!btn || btn.disabled) return;
    actions.craft(btn.getAttribute('data-craft'));
  });
}

// The craft list only re-renders when its signature changes, so buttons
// never flicker under the cursor while the menu is open.
let lastCraftSig = '';
function renderCraftList(hud) {
  const sig = `${hud.wood}|${hud.stone}|${Object.values(hud.made).join('')}`;
  if (sig === lastCraftSig) return;
  lastCraftSig = sig;
  const list = $('ef-craft-list');
  list.innerHTML = '';
  RECIPES.forEach((recipe, index) => {
    const made = hud.made[recipe.id];
    const unlocked = recipe.needs === null || hud.made[recipe.needs];
    const hasWood = hud.wood >= recipe.wood;
    const hasStone = hud.stone >= recipe.stone;
    const canCraft = unlocked && !made && hasWood && hasStone;
    const prevName = recipe.needs
      ? RECIPES.find((r) => r.id === recipe.needs).name
      : '';
    const row = document.createElement('div');
    row.className = `ef-recipe${!unlocked && !made ? ' ef-locked' : ''}`;
    row.innerHTML = `
      <div class="ef-recipe-main">
        <div class="ef-recipe-head">
          <span class="ef-recipe-num">0${index + 1}.</span>
          <span class="ef-recipe-name">${recipe.name}</span>
          ${made ? '<span class="ef-tag-done">✓ Crafted</span>' : ''}
          ${!unlocked && !made ? `<span class="ef-tag-lock">🔒 Requires ${prevName}</span>` : ''}
        </div>
        <p class="ef-recipe-effect">${recipe.effect}</p>
        <div class="ef-recipe-cost">
          <span class="${hasWood || made ? 'ef-cost-ok' : 'ef-cost-no'}">${recipe.wood} Wood</span>
          ${recipe.stone > 0 ? `<span class="ef-dot">·</span><span class="${hasStone || made ? 'ef-cost-ok' : 'ef-cost-no'}">${recipe.stone} Stone</span>` : ''}
        </div>
      </div>
      <div class="ef-recipe-action">
        ${made
          ? '<span class="ef-built">Built</span>'
          : `<button type="button" data-craft="${recipe.id}" ${canCraft ? '' : 'disabled'}>${unlocked ? 'Craft' : 'Locked'}</button>`}
      </div>`;
    list.appendChild(row);
  });
  $('ef-craft-wood').textContent = hud.wood;
  $('ef-craft-stone').textContent = hud.stone;
}

function setSlot(id, state, label) {
  const el = $(id);
  el.classList.remove('ef-on', 'ef-off', 'ef-warn');
  el.classList.add(state);
  el.querySelector('.ef-slot-label').textContent = label;
}

// One sync per frame: bars, counts, day clock, warning, hotbar states,
// prompt line, and which overlays are visible. Cheap text updates only.
export function syncUI(w, hud) {
  const phase = w.phase;
  barFill($('ef-bar-hp'), hud.hp);
  barFill($('ef-bar-hunger'), hud.hunger);
  barFill($('ef-bar-stamina'), hud.stamina);
  $('ef-num-hp').textContent = `${hud.hp}/100`;
  $('ef-num-hunger').textContent = `${hud.hunger}/100`;
  $('ef-num-stamina').textContent = `${hud.stamina}/100`;
  $('ef-day').textContent = `Day ${hud.day} / ${MAX_DAY}`;
  const remaining = hud.night
    ? Math.max(0, Math.ceil(CYCLE_LEN - hud.cycle))
    : Math.max(0, Math.ceil(DAY_LEN - hud.cycle));
  $('ef-phase-label').textContent = hud.night ? `Night · ${remaining}s` : `Day · ${remaining}s`;
  $('ef-phase-icon').textContent = hud.night ? '☾' : '☀';
  const progress = hud.night
    ? ((hud.cycle - DAY_LEN) / NIGHT_LEN) * 100
    : (hud.cycle / DAY_LEN) * 100;
  barFill($('ef-phase-bar'), Math.max(2, Math.min(100, progress)));
  $('ef-phase-bar').classList.toggle('ef-night', hud.night);
  // Dusk warning: the last 10 s of daylight pulse the day bar and show a
  // banner, because night outside light is lethal within seconds.
  const dusk = phase === 'playing' && !hud.night && hud.cycle >= DAY_LEN - 10;
  $('ef-dusk').hidden = !dusk;
  $('ef-phase-bar').classList.toggle('ef-dusk', dusk);
  $('ef-phase-from').textContent = hud.night ? 'Dusk' : 'Dawn';
  $('ef-phase-to').textContent = hud.night ? 'Dawn' : 'Dusk';
  $('ef-warn').hidden = !hud.inDark;

  $('ef-count-wood').textContent = hud.wood;
  $('ef-count-stone').textContent = hud.stone;
  $('ef-count-berries').textContent = hud.berries;
  $('ef-eat').disabled = hud.berries <= 0;
  $('ef-eat').classList.toggle('ef-has', hud.berries > 0);
  setSlot('ef-slot-axe', hud.made.axe ? 'ef-on' : 'ef-off', 'Axe');
  setSlot(
    'ef-slot-fire',
    hud.fireBuilt ? (hud.fireLit ? 'ef-on' : 'ef-warn') : 'ef-off',
    hud.fireBuilt ? (hud.fireLit ? 'Fire Lit' : 'Fire Out') : 'Campfire',
  );
  setSlot(
    'ef-slot-torch',
    hud.made.torch ? (hud.torchOn ? 'ef-on' : 'ef-warn') : 'ef-off',
    hud.made.torch ? (hud.torchOn ? 'Torch On (Q)' : 'Torch Off (Q)') : 'Torch',
  );
  setSlot('ef-slot-fence', hud.fenceBuilt ? 'ef-on' : 'ef-off', 'Palisade');
  setSlot(
    'ef-slot-beacon',
    hud.beaconBuilt ? 'ef-on' : 'ef-off',
    hud.beaconBuilt ? (hud.day >= 5 ? 'Beacon Ready' : 'Beacon Built') : 'Beacon',
  );

  const prompt = $('ef-prompt');
  if (hud.prompt) {
    prompt.hidden = false;
    prompt.textContent = hud.prompt;
  } else {
    prompt.hidden = true;
  }

  $('ef-title').hidden = phase !== 'title';
  $('ef-hud').hidden = phase !== 'playing' && phase !== 'paused';
  $('ef-hotbar').hidden = phase !== 'playing' && phase !== 'paused';
  $('ef-craft').hidden = !(phase === 'playing' && w.craftOpen);
  $('ef-help').hidden = !((phase === 'playing' || phase === 'paused') && w.helpOpen);
  $('ef-pause').hidden = !(phase === 'paused' && !w.helpOpen);
  $('ef-end').hidden = phase !== 'victory' && phase !== 'gameover';

  if (phase === 'playing' && w.craftOpen) renderCraftList(hud);
  else if (phase !== 'playing') lastCraftSig = '';

  if (phase === 'victory' || phase === 'gameover') {
    const won = phase === 'victory';
    $('ef-end-eyebrow').textContent = won ? 'Signal Flare Spotted' : 'Expedition Lost';
    $('ef-end-eyebrow').classList.toggle('ef-gold', won);
    $('ef-end-eyebrow').classList.toggle('ef-red', !won);
    $('ef-end-title').textContent = won ? 'RESCUED' : 'THE FOREST KEEPS YOU';
    $('ef-end-title').classList.toggle('ef-gold', won);
    $('ef-end-text').textContent = won
      ? 'The beacon blazed above the treetops, guiding the rescue crew straight to your clearing.'
      : `Fallen to ${hud.cause || 'the wilderness'} before the signal could be lit.`;
    $('ef-end-days').textContent = `${hud.day} / ${MAX_DAY}`;
    $('ef-end-wood').textContent = hud.tally.wood;
    $('ef-end-stone').textContent = hud.tally.stone;
    $('ef-end-berries').textContent = hud.tally.berries;
    $('ef-end-restart').textContent = won ? 'Play Again' : 'Restart';
  }
}
