# EMBERFALL — a top-down pine-forest survival game

[![Competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/Valkyra54/emberfall-aistudio/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/Valkyra54/emberfall-aistudio/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

Lost in the pine forest. Survive 5 days. Light the beacon and be rescued.

Gather wood, stone and berries in daylight. Craft in sequence — Stone Axe,
Campfire, Torch, Palisade Ring, Beacon — and keep the fire burning, because
shadow wolves prowl outside firelight at night and the freezing darkness
drains your health. On Day 5, light the beacon and signal rescue.

## How to play

| Key | Action |
| --- | --- |
| WASD / Arrows | Move through the forest |
| Left Click | Chop trees, mine rocks, pick berries |
| E | Interact: pick/eat berries, light campfire, light beacon on Day 5 |
| C | Open or close the Crafting menu |
| Q | Equip or stow the crafted Torch |
| Esc / P | Pause or resume |

Daylight lasts 90s, night lasts 60s. Wolves fear campfire and torch light.
Craft in the clearing, in order — each recipe unlocks the next.

## Run it

No build step, no dependencies, no network requests. Plain static files:

```sh
node serve.ts
# open http://localhost:8080
```

The entry program (`main.ts`, Node 22) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Tech

Vanilla Canvas 2D + WebAudio. All art is drawn in code, all sound is
synthesized, all text is in the code — there are no image or audio assets.
