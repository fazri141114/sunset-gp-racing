# Sunset GP — Coral Coast Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/fazri141114/sunset-gp-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/fazri141114/sunset-gp-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down arcade racing game built for make.fun's **Make the best racing game** bounty. Race 3 laps around the Coral Coast circuit against 7 rivals: brake early for the cliff hairpin, drift the S-curves, hit the boost pads on the beach straight, and dodge the oil slicks.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step.

- **↑ / W** accelerate · **↓ / S** brake / reverse · **← →** steer · **Space** drift (handbrake)
- **R** restart · **P** pause · **M** mute

## The game

- 8 cars on a 3-lap grand prix: a beach straight, a cliff hairpin, palm S-curves and a sweeping carousel
- Lap counter, live position, race timer, best lap, speedometer and a minimap
- 7 AI rivals with their own pace and nerve, plus a gentle rubber-band that keeps the field close
- Boost pads, oil slicks that spin you out, drift smoke, skid marks and a checkered finish line that ends the race with a full standings table
- All sounds synthesised live with WebAudio — no audio files

## Layout

- `game/` — the playable game (static files): `index.html`, `style.css`, `src/*.js`
- `screenshots/` — renders of the game itself
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged
