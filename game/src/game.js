// game.js — Sunset GP: the race itself. States: menu, countdown, racing,
// finished. The loop steps physics at a fixed 1/120 s, keeps the lap and
// position tables, fires the sounds, and draws the HUD, the countdown
// lights and the results table.
import { DRIVERS, LAPS_TO_WIN, CAR, COUNTDOWN, BOOST_PADS, OIL_SLICKS, VIEW } from './config.js';
import { buildTrack, pointAt, nearestSample } from './track.js';
import { makeCar, stepCar, collideCars, checkOil, checkBoost } from './physics.js';
import { aiInput } from './ai.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { bakeWorld, drawCar, drawParticles, drawMinimap, roundRect } from './render.js';
import { applyShot } from './shots.js';
import { PALETTE } from './config.js';

export function createGame(canvas) {
  const g = canvas.getContext('2d');
  const track = buildTrack();
  const audio = makeAudio();
  const input = makeInput(canvas);

  // Boost pads and oil slicks as world points (with a fixed rotation).
  const pads = BOOST_PADS.map((p) => {
    const at = pointAt(track, p);
    return { x: at.x, y: at.y, angle: at.angle };
  });
  const slicks = OIL_SLICKS.map((p, i) => {
    const at = pointAt(track, p, i % 2 === 0 ? -30 : 30);
    return { x: at.x, y: at.y, rot: at.angle + 0.4 };
  });
  const world = bakeWorld(track, pads, slicks);

  const state = {
    mode: 'menu', // menu | countdown | racing | finished
    time: 0, // race clock, seconds since GO
    countdownT: 0,
    lights: 0,
    cars: [],
    player: 0,
    particles: [],
    camera: { x: 1800, y: 1300, zoom: 0.9 },
    shake: 0,
    message: '',
    messageT: 0,
    standings: [],
    winner: null,
    muted: false,
    shot: null, // ?shot= staging, see shots.js
  };

  function gridSlot(i) {
    // Two columns behind the line: odd slots left, even right, 55 px apart.
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -38 : 38;
    return pointAt(track, 0.985 - row * 0.004, side);
  }

  function resetRace() {
    state.cars = DRIVERS.map((d, i) => {
      const slot = gridSlot(i);
      const car = makeCar(d, slot.x, slot.y, slot.angle);
      car.lapStart = 0;
      return car;
    });
    state.player = 0;
    state.particles = [];
    state.time = 0;
    state.standings = [];
    state.winner = null;
    state.message = '';
    state.finishTimer = undefined;
    state.demoDrive = false;
  }

  function startCountdown() {
    resetRace();
    state.mode = 'countdown';
    state.countdownT = 0;
    state.lights = 0;
    audio.unlock();
  }

  function positionOf(car) {
    const order = [...state.cars].sort((a, b) => {
      if (a.finished && !b.finished) return -1;
      if (!a.finished && b.finished) return 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.totalProgress - a.totalProgress;
    });
    return order.indexOf(car) + 1;
  }

  function formatTime(t) {
    if (t === null || t === undefined || !isFinite(t)) return '--:--.---';
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${m}:${s.toFixed(3).padStart(6, '0')}`;
  }

  function showMessage(text, dur = 2.2) {
    state.message = text;
    state.messageT = dur;
  }

  // --- the race step ----------------------------------------------------
  function step(dt) {
    const player = state.cars[state.player];
    if (state.mode === 'countdown') {
      state.countdownT += dt;
      const lights = Math.min(3, Math.floor(state.countdownT / COUNTDOWN.lights) + 1);
      if (lights !== state.lights) {
        state.lights = lights;
        audio.countBeep();
      }
      if (state.countdownT >= COUNTDOWN.lights * 3 + COUNTDOWN.go) {
        state.mode = 'racing';
        state.time = 0;
        for (const c of state.cars) c.lapStart = 0;
        audio.goBeep();
        showMessage('GO!', 1.2);
      }
      return;
    }
    if (state.mode !== 'racing') return;
    state.time += dt;
    if (state.messageT > 0) state.messageT -= dt;

    // Fixed sub-steps keep the physics stable at any frame rate.
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < state.cars.length; i++) {
        const car = state.cars[i];
        if (car.finished) continue;
        const ctl = i === state.player
          ? (state.demoDrive ? aiInput(track, car, state.time, player.totalProgress) : input.poll())
          : aiInput(track, car, state.time, player.totalProgress);
        const prevLap = car.lap;
        stepCar(car, ctl, h, track, state.time);
        if (i === state.player) {
          if (car.lap > prevLap) {
            if (car.lap > LAPS_TO_WIN) {
              car.finished = true;
              car.finishTime = state.time;
              audio.finish();
              showMessage(`FINISH — P${positionOf(car)}!`, 4);
            } else {
              audio.lap();
              showMessage(`LAP ${car.lap}/${LAPS_TO_WIN} — ${formatTime(car.lastLapTime)}`, 2.2);
            }
          }
          if (checkBoost(car, pads, track)) { audio.boost(); showMessage('BOOST!', 1); }
          if (checkOil(car, slicks, track)) { audio.spin(); showMessage('OIL! SPIN!', 1.4); }
        } else {
          checkBoost(car, pads, track);
          checkOil(car, slicks, track);
        }
        // Drift smoke and skid marks.
        if (car.drift && car.speed > 200) {
          state.particles.push({ kind: 'smoke', x: car.x - Math.cos(car.angle) * 16, y: car.y - Math.sin(car.angle) * 16, size: 8 + Math.random() * 6, life: 1 });
          state.particles.push({ kind: 'skid', x: car.x, y: car.y, angle: car.angle, life: 1 });
        }
      }
      // Car-to-car contact.
      for (let i = 0; i < state.cars.length; i++) {
        for (let j = i + 1; j < state.cars.length; j++) collideCars(state.cars[i], state.cars[j]);
      }
    }
    // Particles age and die.
    for (const p of state.particles) p.life -= dt * (p.kind === 'smoke' ? 0.9 : 0.35);
    state.particles = state.particles.filter((p) => p.life > 0).slice(-400);

    // AI cars finish too: once the player finishes, the rest get 20 s
    // to cross the line; stragglers take an estimated time from where
    // they are, then the results table shows.
    if (player.finished && state.finishTimer === undefined) state.finishTimer = 0;
    if (state.finishTimer !== undefined) state.finishTimer += dt;
    const allDone = state.cars.every((c) => c.finished);
    if (allDone || (state.finishTimer !== undefined && state.finishTimer > 20)) {
      for (const c of state.cars) {
        if (!c.finished) {
          c.finished = true;
          c.finishTime = state.time + Math.max(0, (LAPS_TO_WIN - c.totalProgress)) * 24;
        }
      }
      finishRace();
    }

    // Engine sound follows the player's speed.
    audio.engine(Math.min(1, player.speed / CAR.topSpeed), player.drift);

    // Camera follows the player with a little look-ahead and shake.
    const look = 60;
    const tx = player.x + Math.cos(player.angle) * look;
    const ty = player.y + Math.sin(player.angle) * look;
    state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 4);
    state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 4);
    state.shake = Math.max(0, state.shake - dt * 2);
    if (player.offTrack && player.speed > 300) state.shake = Math.max(state.shake, 0.25);
  }

  function finishRace() {
    state.mode = 'finished';
    state.standings = [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.totalProgress - a.totalProgress;
    });
    state.winner = state.standings[0];
    audio.engine(0, false);
  }

  // --- input ------------------------------------------------------------
  function handleInput() {
    if (input.pressed('mute')) {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
    }
    if (state.mode === 'menu') {
      if (input.pressed('enter') || input.clickedIn(440, 560, 400, 64)) startCountdown();
      return;
    }
    if (state.mode === 'finished') {
      if (input.pressed('enter') || input.pressed('restart') || input.clickedIn(440, 640, 400, 64)) {
        state.mode = 'menu';
      }
      return;
    }
    if (input.pressed('pause')) {
      state.mode = state.mode === 'racing' ? 'paused' : 'racing';
      return;
    }
    if (state.mode === 'paused') {
      if (input.pressed('enter') || input.clickedIn(440, 470, 400, 64)) state.mode = 'racing';
      return;
    }
    if (input.pressed('restart')) startCountdown();
  }

  // --- drawing ----------------------------------------------------------
  function draw() {
    const player = state.cars[state.player];
    g.clearRect(0, 0, VIEW.width, VIEW.height);
    // Sunset sky gradient behind everything (visible at the edges).
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#ff9a5c');
    sky.addColorStop(0.5, '#e86a92');
    sky.addColorStop(1, '#5b4a8a');
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    const cam = state.camera;
    const zoom = cam.zoom;
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    g.save();
    g.translate(VIEW.width / 2, VIEW.height / 2);
    g.scale(zoom, zoom);
    g.translate(-cam.x + shakeX, -cam.y + shakeY);
    g.drawImage(world, -500, -500);
    drawParticles(g, state.particles);
    // Cars, furthest first so nearer ones draw on top.
    const order = [...state.cars].sort((a, b) => a.y - b.y);
    for (const car of order) drawCar(g, car, car === player, state.time);
    g.restore();

    if (state.mode === 'menu') drawMenu();
    else if (state.mode === 'countdown') { drawHud(); drawCountdown(); }
    else if (state.mode === 'racing' || state.mode === 'paused') {
      drawHud();
      if (state.mode === 'paused') drawPaused();
    } else if (state.mode === 'finished') { drawHud(); drawResults(); }
    if (state.messageT > 0 && state.mode === 'racing') drawMessage();
  }

  function panel(x, y, w, h) {
    g.fillStyle = PALETTE.hudBg;
    roundRect(g, x, y, w, h, 12);
    g.fill();
    g.strokeStyle = 'rgba(255, 179, 71, 0.5)';
    g.lineWidth = 1.5;
    g.stroke();
  }

  function drawHud() {
    const player = state.cars[state.player];
    const pos = positionOf(player);
    const speedKmh = Math.round(player.speed * 0.32);
    // Top-left: lap + position.
    panel(16, 14, 250, 84);
    g.fillStyle = PALETTE.hudText;
    g.font = 'bold 30px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`LAP ${Math.min(player.lap, LAPS_TO_WIN)}/${LAPS_TO_WIN}`, 32, 48);
    g.font = 'bold 22px system-ui, sans-serif';
    g.fillStyle = PALETTE.hudAccent;
    g.fillText(`P${pos} / ${state.cars.length}`, 32, 80);
    // Top-centre: race time + best lap.
    panel(490, 14, 300, 84);
    g.fillStyle = PALETTE.hudText;
    g.font = 'bold 28px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(formatTime(state.time), 640, 48);
    g.font = '18px system-ui, sans-serif';
    g.fillStyle = 'rgba(255, 243, 214, 0.8)';
    g.fillText(`BEST ${formatTime(player.bestLap)}`, 640, 78);
    // Top-right: speed.
    panel(1014, 14, 250, 84);
    g.fillStyle = PALETTE.hudText;
    g.font = 'bold 34px system-ui, sans-serif';
    g.textAlign = 'right';
    g.fillText(`${speedKmh}`, 1210, 52);
    g.font = '16px system-ui, sans-serif';
    g.fillStyle = 'rgba(255, 243, 214, 0.8)';
    g.fillText('km/h', 1244, 82);
    // Speed bar under the number.
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.fillRect(1030, 66, 218, 8);
    g.fillStyle = player.boost > 0 ? '#ffb347' : '#7ee787';
    g.fillRect(1030, 66, 218 * Math.min(1, player.speed / (CAR.topSpeed * 1.15)), 8);
    // Bottom-left: minimap. Bottom-right: controls hint.
    drawMinimap(g, track, state.cars, state.player, 16, 660, 220, 180);
    g.fillStyle = 'rgba(12, 16, 28, 0.6)';
    g.font = '15px system-ui, sans-serif';
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255, 243, 214, 0.85)';
    g.fillText('↑ accelerate · ↓ brake · ← → steer · SPACE drift · R restart', 1264, 842);
    if (player.wrongWay) {
      g.fillStyle = '#ff5a5a';
      g.font = 'bold 34px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('WRONG WAY!', 640, 160);
    }
  }

  function drawMessage() {
    g.fillStyle = '#fff';
    g.font = 'bold 44px system-ui, sans-serif';
    g.textAlign = 'center';
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = 12;
    g.fillText(state.message, 640, 220);
    g.shadowBlur = 0;
  }

  function drawCountdown() {
    const cx = 640;
    const cy = 300;
    g.fillStyle = 'rgba(12, 16, 28, 0.55)';
    roundRect(g, cx - 190, cy - 60, 380, 120, 16);
    g.fill();
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(cx - 100 + i * 100, cy, 34, 0, Math.PI * 2);
      g.fillStyle = i < state.lights ? '#ff3b30' : 'rgba(255,255,255,0.18)';
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.4)';
      g.lineWidth = 3;
      g.stroke();
    }
    g.fillStyle = PALETTE.hudText;
    g.font = 'bold 26px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('GET READY — LIGHTS OUT IN 3… 2… 1…', cx, cy + 100);
  }

  function drawMenu() {
    g.fillStyle = 'rgba(10, 12, 24, 0.45)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    g.fillStyle = '#ffb347';
    g.font = 'bold 84px system-ui, sans-serif';
    g.fillText('SUNSET GP', 640, 220);
    g.fillStyle = '#fff3d6';
    g.font = 'bold 30px system-ui, sans-serif';
    g.fillText('CORAL COAST GRAND PRIX', 640, 268);
    g.font = '21px system-ui, sans-serif';
    g.fillStyle = 'rgba(255, 243, 214, 0.9)';
    g.fillText('3 laps · 8 cars · boost pads · oil slicks · one hairpin that decides everything', 640, 320);
    g.font = '19px system-ui, sans-serif';
    g.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE drift    R restart', 640, 380);
    g.fillText('Beat 7 rivals around the Coral Coast. First across the line after lap 3 wins.', 640, 414);
    // Start button.
    g.fillStyle = '#ffb347';
    roundRect(g, 440, 560, 400, 64, 12);
    g.fill();
    g.fillStyle = '#20160a';
    g.font = 'bold 28px system-ui, sans-serif';
    g.fillText('START RACE', 640, 600);
    // The grid, listed so the player knows the field.
    g.font = '17px system-ui, sans-serif';
    g.fillStyle = 'rgba(255, 243, 214, 0.85)';
    DRIVERS.forEach((d, i) => {
      g.fillText(`${i + 1}. ${d.name} — ${d.tag}`, 640, 668 + i * 24);
    });
  }

  function drawPaused() {
    g.fillStyle = 'rgba(10, 12, 24, 0.55)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.fillStyle = '#fff3d6';
    g.font = 'bold 48px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('PAUSED', 640, 400);
    g.fillStyle = '#ffb347';
    roundRect(g, 440, 470, 400, 64, 12);
    g.fill();
    g.fillStyle = '#20160a';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText('RESUME', 640, 510);
  }

  function drawResults() {
    g.fillStyle = 'rgba(10, 12, 24, 0.6)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    const playerPos = state.standings.indexOf(state.cars[state.player]) + 1;
    g.fillStyle = '#ffb347';
    g.font = 'bold 52px system-ui, sans-serif';
    g.fillText(playerPos === 1 ? 'YOU WIN!' : `FINISHED P${playerPos}`, 640, 130);
    g.fillStyle = '#fff3d6';
    g.font = '22px system-ui, sans-serif';
    g.fillText(`${state.winner.driver.name} takes the Coral Coast Grand Prix`, 640, 168);
    // Standings table.
    panel(390, 200, 500, 400);
    g.font = 'bold 20px system-ui, sans-serif';
    g.fillStyle = PALETTE.hudAccent;
    g.fillText('POS   DRIVER            TIME', 640, 232);
    state.standings.forEach((car, i) => {
      const y = 266 + i * 40;
      g.font = '20px system-ui, sans-serif';
      g.fillStyle = car.driver.player ? '#ffb347' : '#fff3d6';
      g.textAlign = 'left';
      g.fillText(`${i + 1}`, 420, y);
      g.fillStyle = car.driver.color;
      g.fillRect(448, y - 14, 18, 18);
      g.fillStyle = car.driver.player ? '#ffb347' : '#fff3d6';
      g.fillText(car.driver.name, 478, y);
      g.textAlign = 'right';
      g.fillText(formatTime(car.finishTime), 860, y);
    });
    g.textAlign = 'center';
    g.fillStyle = '#ffb347';
    roundRect(g, 440, 640, 400, 64, 12);
    g.fill();
    g.fillStyle = '#20160a';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText('RACE AGAIN', 640, 680);
  }

  // --- main loop ---------------------------------------------------------
  let last = 0;
  let acc = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const now = ts / 1000;
    let dt = Math.min(0.1, now - (last || now));
    last = now;
    handleInput();
    if (state.mode === 'racing' || state.mode === 'countdown') {
      acc += dt;
      while (acc > 0) {
        const h = Math.min(acc, 1 / 120);
        step(h);
        acc -= h;
      }
    }
    draw();
  }

  // --- public API --------------------------------------------------------
  resetRace();
  state.mode = 'menu';
  // Camera starts on the grid.
  const grid = gridSlot(0);
  state.camera.x = grid.x;
  state.camera.y = grid.y;

  return {
    start() { requestAnimationFrame(frame); },
    startRace() { startCountdown(); },
    state,
    applyShot(shot) { applyShot(state, shot, track, resetRace, startCountdown); },
  };
}
