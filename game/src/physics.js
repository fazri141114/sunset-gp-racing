// physics.js — arcade car physics: throttle, braking, steering that
// bites harder the slower you go, drift on the handbrake, grass that
// drags, and a nudge when two cars touch. No real-world model, just one
// that feels fast and forgiving on a keyboard.
import { CAR, TRACK_WIDTH } from './config.js';
import { nearestSample } from './track.js';

export function makeCar(driver, x, y, angle) {
  return {
    driver,
    x, y, angle,
    vx: 0, vy: 0, // velocity vector, px/s
    speed: 0, // forward speed along the car's nose
    steer: 0, // smoothed steering input -1..1
    lap: 1,
    progress: 0, // lap progress 0..1 (plus laps completed)
    totalProgress: 0, // laps * 1 + progress, for positions
    lastSample: 0,
    offTrack: false,
    onOil: false,
    boost: 0, // seconds of boost left
    drift: false,
    driftTime: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    lastLapTime: 0,
    wrongWay: false,
    spin: 0, // spin-out timer after hitting oil at speed
  };
}

// Forward speed from the velocity vector.
function forwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

export function stepCar(car, input, dt, track, time) {
  const onGrass = Math.abs(car._lateral ?? 0) > TRACK_WIDTH / 2 - 6;
  car.offTrack = onGrass;
  const grip = car.drift ? CAR.driftGrip : (onGrass ? CAR.grassGrip : CAR.grip);
  const top = (car.boost > 0 ? CAR.boostSpeed : CAR.topSpeed * car.driver.topSpeed)
    * (onGrass ? CAR.grassDrag : 1);
  if (car.boost > 0) car.boost -= dt;

  // Steering: smooth toward the input, and scale with speed so the car
  // turns sharply at low speed and stays stable flat out.
  const targetSteer = input.steer;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);
  const fwd = forwardSpeed(car);
  const steerAuthority = Math.min(1, Math.abs(fwd) / 120);
  const turnRate = car.steer * CAR.steerRate * steerAuthority * (fwd < 0 ? -1 : 1)
    * (car.onOil ? 0.45 : 1);
  car.angle += turnRate * dt;

  // Throttle / brake / reverse.
  let accel = 0;
  if (input.throttle) accel += CAR.accel;
  if (input.brake) accel -= fwd > 30 ? CAR.brake : CAR.accel * 0.6;
  const drag = 0.25 + (onGrass ? 0.9 : 0) + (car.drift ? 0.35 : 0);
  let newFwd = fwd + accel * dt - fwd * drag * dt;
  if (newFwd > top) newFwd = Math.max(top, newFwd - CAR.brake * dt * 0.4);
  if (newFwd < -CAR.reverseTop) newFwd = -CAR.reverseTop;
  if (!input.throttle && !input.brake) newFwd -= newFwd * 0.6 * dt;

  // Split velocity into forward and lateral, damp the lateral part by
  // grip: high grip kills slide, low grip (drift, grass, oil) lets the
  // tail step out.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const lat = -car.vx * fy + car.vy * fx;
  const latDamped = lat * Math.exp(-grip * dt);
  car.vx = fx * newFwd - fy * latDamped;
  car.vy = fy * newFwd + fx * latDamped;
  car.speed = Math.hypot(car.vx, car.vy);
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.drift = !!input.handbrake && Math.abs(car.steer) > 0.3 && car.speed > 200;
  if (car.drift) car.driftTime += dt; else car.driftTime = 0;

  // Spin-out: oil at speed throws the car around for a moment.
  if (car.spin > 0) {
    car.spin -= dt;
    car.angle += 5.5 * dt;
  }

  // Track position, lap counting and wrong-way detection.
  const near = nearestSample(track, car.x, car.y, car.lastSample);
  car.lastSample = near.index;
  car._lateral = near.lateral;
  const sample = track.samples[near.index];
  const prevProgress = car.progress;
  car.progress = sample.progress;
  if (prevProgress > 0.9 && car.progress < 0.1) {
    car.lap += 1;
    const lapTime = time - car.lapStart;
    car.lapStart = time;
    if (car.lapTimes.length > 0 || car.lap > 1) {
      car.lastLapTime = lapTime;
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    }
  } else if (prevProgress < 0.1 && car.progress > 0.9) {
    car.lap -= 1; // crossed the line backwards: un-count the lap
  }
  car.totalProgress = (car.lap - 1) + car.progress;
  // Wrong-way: progress falling, with the lap-line wrap folded out so
  // crossing the finish line never reads as driving backwards.
  let delta = car.progress - prevProgress;
  if (delta < -0.5) delta += 1;
  if (delta > 0.5) delta -= 1;
  car.wrongWay = delta < -0.004 && car.speed > 60;
  return car;
}

// Two cars touching: push them apart and trade a little speed, so a
// bump is a bump and not a wall.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 36;
  if (d >= min || d === 0) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const j = -rel * 0.5;
    a.vx -= nx * j; a.vy -= ny * j;
    b.vx += nx * j; b.vy += ny * j;
  }
}

// Oil slick check: a car over a slick at speed spins; at low speed it
// just slides. Returns true when a spin started.
export function checkOil(car, slicks, track) {
  if (car.spin > 0 || car.speed < 240) return false;
  for (const s of slicks) {
    const dx = car.x - s.x;
    const dy = car.y - s.y;
    if (dx * dx + dy * dy < 30 * 30) {
      car.spin = 0.7;
      car.onOil = true;
      return true;
    }
  }
  car.onOil = false;
  return false;
}

// Boost pad check: crossing one at any speed fires the boost.
export function checkBoost(car, pads, track) {
  if (car.boost > 0) return false;
  for (const p of pads) {
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    if (dx * dx + dy * dy < 34 * 34) {
      car.boost = 0.9;
      return true;
    }
  }
  return false;
}
