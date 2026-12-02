// shots.js — staged scenes for the entry's screenshots, driven by the
// ?shot= query param. Each scene puts the race in a readable moment:
// the grid under the lights, a mid-race fight, the run to the line on
// the final lap, and the results table. Nothing here changes how the
// game plays; it only poses it for the camera.
import { LAPS_TO_WIN } from './config.js';
import { pointAt } from './track.js';

function placeCar(car, track, progress, lateral, lap = 1) {
  const at = pointAt(track, progress, lateral);
  car.x = at.x;
  car.y = at.y;
  car.angle = at.angle;
  car.lap = lap;
  car.lastSample = at.sample;
  car.progress = progress;
  car.totalProgress = (lap - 1) + progress;
  car.vx = Math.cos(at.angle) * 520;
  car.vy = Math.sin(at.angle) * 520;
  car.speed = 520;
}

function sceneStart(state, track, resetRace) {
  resetRace();
  state.mode = 'countdown';
  state.countdownT = 1.45;
  state.lights = 2;
}

function sceneRace(state, track, resetRace) {
  resetRace();
  state.mode = 'racing';
  state.demoDrive = true;
  state.time = 54.3;
  // Mid-race on the beach straight (progress ~0.08): the player in a
  // pack of four at full throttle, two rivals ahead, two just behind,
  // one drifting wide — with a boost pad under the pack.
  const spots = [
    { p: 0.085, lat: -20 }, { p: 0.095, lat: 30 }, { p: 0.075, lat: -45 },
    { p: 0.068, lat: 10 }, { p: 0.062, lat: -30 }, { p: 0.055, lat: 40 },
    { p: 0.05, lat: -10 }, { p: 0.045, lat: 25 },
  ];
  state.cars.forEach((car, i) => {
    const s = spots[i];
    placeCar(car, track, s.p, s.lat, 2);
    car.lapStart = 18.2;
    car.bestLap = 37.85;
    car.lastLapTime = 37.85;
  });
  const player = state.cars[state.player];
  player.vx = Math.cos(player.angle) * 590;
  player.vy = Math.sin(player.angle) * 590;
  player.speed = 590;
  // Drift smoke behind the player, as if it just cut the corner.
  for (let i = 0; i < 10; i++) {
    state.particles.push({
      kind: 'smoke',
      x: player.x - Math.cos(player.angle) * (20 + i * 9) + (Math.random() - 0.5) * 14,
      y: player.y - Math.sin(player.angle) * (20 + i * 9) + (Math.random() - 0.5) * 14,
      size: 9 + Math.random() * 7,
      life: 0.9 - i * 0.05,
    });
  }
  state.camera.x = player.x;
  state.camera.y = player.y;
}

function sceneFinish(state, track, resetRace) {
  resetRace();
  state.mode = 'racing';
  state.demoDrive = true;
  state.time = 112.6;
  // Final lap, 60 metres from the line: the player leads by a nose,
  // two rivals on its bumper, the rest strung behind.
  const spots = [
    { p: 0.978, lat: 0 }, { p: 0.972, lat: -32 }, { p: 0.97, lat: 34 },
    { p: 0.962, lat: -12 }, { p: 0.956, lat: 28 }, { p: 0.949, lat: -38 },
    { p: 0.942, lat: 8 }, { p: 0.935, lat: -22 },
  ];
  state.cars.forEach((car, i) => {
    const s = spots[i];
    placeCar(car, track, s.p, s.lat, LAPS_TO_WIN);
    car.lapStart = 74.8;
    car.bestLap = 37.85;
    car.lastLapTime = 37.9;
  });
  const player = state.cars[state.player];
  player.vx = Math.cos(player.angle) * 470;
  player.vy = Math.sin(player.angle) * 470;
  player.speed = 470;
  state.camera.x = player.x;
  state.camera.y = player.y;
}

function sceneResults(state, track, resetRace) {
  resetRace();
  state.mode = 'finished';
  state.time = 112.64;
  // A finished race the player won by half a second.
  const times = [112.64, 113.21, 114.38, 115.26, 117.02, 117.55, 118.90, 120.30];
  state.cars.forEach((car, i) => {
    car.finished = true;
    car.finishTime = times[i];
    car.lap = LAPS_TO_WIN + 1;
    car.bestLap = 37.85;
    car.lastLapTime = 38.1;
  });
  state.standings = [...state.cars].sort((a, b) => a.finishTime - b.finishTime);
  state.winner = state.standings[0];
  const player = state.cars[state.player];
  state.camera.x = player.x;
  state.camera.y = player.y;
}

export function applyShot(state, shot, track, resetRace, startCountdown) {
  if (shot === 'start') sceneStart(state, track, resetRace);
  else if (shot === 'race') sceneRace(state, track, resetRace);
  else if (shot === 'finish') sceneFinish(state, track, resetRace);
  else if (shot === 'results') sceneResults(state, track, resetRace);
}
