// ai.js — the seven rivals. Each one chases a point ahead on the racing
// line, brakes for corners it cannot take flat, and weaves a little so
// no two rivals drive the same line. Skill sets how early it brakes and
// how close it hugs the apex; a small rubber-band keeps the field close
// for the whole race without ever handing a rival a free win.
import { CAR } from './config.js';
import { pointAt } from './track.js';

// Where the car should aim: a look-ahead point on the centreline, pulled
// toward the inside of the next corner (the apex) so rivals cut corners
// instead of following the middle of the road like a train.
export function aiTarget(track, car, lookAhead) {
  const ahead = (car.progress + lookAhead / track.length) % 1;
  const p = pointAt(track, ahead);
  const ahead2 = (car.progress + (lookAhead * 2.2) / track.length) % 1;
  const p2 = pointAt(track, ahead2);
  // Corner direction from the change in heading.
  let turn = p2.angle - p.angle;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  const lateral = Math.max(-46, Math.min(46, turn * 900));
  return pointAt(track, ahead, lateral);
}

export function aiInput(track, car, time, playerProgress) {
  const driver = car.driver;
  const speed = car.speed;
  // Look just far enough ahead to steer smoothly, never so far that
  // the target jumps a sharp corner and the car cuts across the grass.
  const look = 70 + speed * 0.12;
  const target = aiTarget(track, car, look);
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed: read the curvature a little ahead and brake to the
  // speed that corner allows. Better drivers brake later.
  const ahead = (car.progress + 0.02) % 1;
  const probe = pointAt(track, ahead);
  const cornerSpeed = 620 / (1 + Math.abs(probeCurvature(track, car)) * 180);
  const wantSpeed = Math.min(
    CAR.topSpeed * driver.topSpeed * (0.97 + driver.skill * 0.05),
    cornerSpeed * (0.86 + driver.skill * 0.16),
  );
  // Rubber-band: a rival far behind the player gets a whisper more pace,
  // one far ahead loses a whisper, so the field never spreads out.
  const gap = playerProgress - car.totalProgress;
  const band = Math.max(-14, Math.min(22, gap * 26));
  const targetSpeed = Math.max(120, wantSpeed + band);

  const throttle = speed < targetSpeed;
  const brake = speed > targetSpeed + 40;
  const onTrack = Math.abs(car._lateral ?? 0) < 75;
  const handbrake = onTrack && Math.abs(steer) > 0.85 && speed > 380 && driver.skill > 0.9;
  return { steer, throttle, brake, handbrake };
}

// Curvature a short way ahead of the car: the sharpest bend in the next
// ~700 px of track, so the car brakes before the corner, not in it.
function probeCurvature(track, car) {
  let max = 0;
  for (let k = 8; k <= 34; k++) {
    const i = (car.lastSample + k) % track.samples.length;
    max = Math.max(max, Math.abs(track.samples[i].curvature));
  }
  return max;
}
