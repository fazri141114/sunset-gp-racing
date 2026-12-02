// render.js — everything the player sees, drawn on one canvas: the
// sunset coast, the asphalt with red-white kerbs, the cars, the smoke
// and skid marks, and the HUD (lap, position, speed, timer, minimap).
// The camera stays north-up and follows the player; the track is drawn
// only where the camera looks, so the frame stays fast.
import { PALETTE, TRACK_WIDTH, LAPS_TO_WIN, VIEW } from './config.js';

// Pre-render the whole world once to an offscreen canvas: the coast,
// the grass and the track never change, so the frame only draws cars,
// particles and HUD on top of it.
export function bakeWorld(track, pads, slicks) {
  const W = 3600;
  const H = 2600;
  const M = 500; // margin: the camera may look past the world's edge
  const c = document.createElement('canvas');
  c.width = W + M * 2;
  c.height = H + M * 2;
  const g = c.getContext('2d');
  // Base grass everywhere, so the margin past the world's edge is land.
  g.fillStyle = PALETTE.grass;
  g.fillRect(0, 0, c.width, c.height);
  g.translate(M, M);
  // Sunset coast: sand at the edges, grass inland, sea along the top.
  g.fillStyle = PALETTE.sand;
  g.fillRect(-M, -M, W + M * 2, H + M * 2);
  const sea = g.createLinearGradient(0, -M, 0, 420);
  sea.addColorStop(0, '#155e7d');
  sea.addColorStop(1, '#1d6f8e');
  g.fillStyle = sea;
  g.fillRect(-M, -M, W + M * 2, 300 + M);
  g.fillStyle = PALETTE.grass;
  g.fillRect(0, 300, W, H - 300);
  // Grass mowing stripes.
  g.fillStyle = PALETTE.grassDark;
  for (let y = 300; y < H; y += 160) g.fillRect(0, y, W, 80);
  // Palm clusters: deterministic dots, no random each frame.
  g.fillStyle = '#2d5c2a';
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W;
    const y = 320 + rnd() * (H - 360);
    if (track.samples.some((s) => Math.hypot(s[0] - x, s[1] - y) < 190)) continue;
    g.beginPath(); g.arc(x, y, 14 + rnd() * 10, 0, Math.PI * 2); g.fill();
  }

  // Track: wide dark asphalt, kerbs on the edge, centre dashes.
  drawTrackPath(g, track, TRACK_WIDTH + 26, '#c9c2b2'); // kerb bed
  drawTrackPath(g, track, TRACK_WIDTH, PALETTE.asphalt);
  drawKerbDashes(g, track);
  drawCentreLine(g, track);

  // Start/finish: a checkered band across the road at progress 0.
  drawFinishLine(g, track);
  // Boost pads: amber chevrons on the asphalt.
  for (const p of pads) drawBoostPad(g, p);
  // Oil slicks: dark glossy blobs.
  for (const s of slicks) {
    g.fillStyle = 'rgba(10, 10, 14, 0.75)';
    g.beginPath(); g.ellipse(s.x, s.y, 30, 20, s.rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(120, 90, 200, 0.35)';
    g.beginPath(); g.ellipse(s.x - 6, s.y - 4, 12, 7, s.rot, 0, Math.PI * 2); g.fill();
  }
  return c;
}

function drawTrackPath(g, track, width, color) {
  const s = track.samples;
  g.beginPath();
  g.moveTo(s[0][0], s[0][1]);
  for (let i = 1; i < s.length; i++) g.lineTo(s[i][0], s[i][1]);
  g.closePath();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke();
}

function drawKerbDashes(g, track) {
  const s = track.samples;
  const half = TRACK_WIDTH / 2;
  for (let i = 0; i < s.length; i += 2) {
    const p = s[i];
    const red = (i / 2) % 2 === 0;
    g.fillStyle = red ? PALETTE.kerbRed : PALETTE.kerbWhite;
    for (const side of [-1, 1]) {
      const cx = p[0] + p.nx * side * (half + 4);
      const cy = p[1] + p.ny * side * (half + 4);
      g.save();
      g.translate(cx, cy);
      g.rotate(p.angle);
      g.fillRect(-7, -7, 14, 14);
      g.restore();
    }
  }
}

function drawCentreLine(g, track) {
  const s = track.samples;
  g.strokeStyle = 'rgba(242, 237, 224, 0.55)';
  g.lineWidth = 4;
  g.setLineDash([26, 34]);
  g.beginPath();
  g.moveTo(s[0][0], s[0][1]);
  for (let i = 1; i < s.length; i++) g.lineTo(s[i][0], s[i][1]);
  g.closePath();
  g.stroke();
  g.setLineDash([]);
}

function drawFinishLine(g, track) {
  const s = track.samples[0];
  const half = TRACK_WIDTH / 2;
  const cell = 12.5;
  g.save();
  g.translate(s[0], s[1]);
  g.rotate(s.angle);
  for (let row = -1; row < 2; row++) {
    for (let col = 0; col < 12; col++) {
      const dark = (row + col) % 2 === 0;
      g.fillStyle = dark ? '#111' : '#f5f0e6';
      g.fillRect(-14 + row * 14, -half + col * cell, 14, cell);
    }
  }
  g.restore();
}

function drawBoostPad(g, p) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.angle);
  g.fillStyle = '#ffb347';
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.moveTo(i * 18 - 14, -30);
    g.lineTo(i * 18 + 14, -30);
    g.lineTo(i * 18, 30);
    g.closePath();
    g.fill();
  }
  g.restore();
}

// --- per-frame drawing -------------------------------------------------

export function drawCar(g, car, isPlayer, time) {
  g.save();
  g.translate(car.x, car.y);
  g.rotate(car.angle);
  const L = 38;
  const W = 20;
  // Shadow.
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.beginPath(); g.ellipse(2, 4, L / 2, W / 2 + 2, 0, 0, Math.PI * 2); g.fill();
  // Body: a wedge with a nose, a cabin and a rear wing.
  g.fillStyle = car.driver.dark;
  roundRect(g, -L / 2, -W / 2, L, W, 6); g.fill();
  g.fillStyle = car.driver.color;
  roundRect(g, -L / 2 + 2, -W / 2 + 2, L - 4, W - 4, 5); g.fill();
  // Nose stripe.
  g.fillStyle = 'rgba(255, 255, 255, 0.75)';
  g.fillRect(L / 2 - 8, -W / 2 + 4, 4, W - 8);
  // Cabin.
  g.fillStyle = '#101826';
  roundRect(g, -6, -W / 2 + 4, 14, W - 8, 3); g.fill();
  // Rear wing.
  g.fillStyle = car.driver.dark;
  g.fillRect(-L / 2 - 3, -W / 2 - 1, 5, W + 2);
  // Wheels.
  g.fillStyle = '#141414';
  for (const [wx, wy] of [[-12, -W / 2 - 2], [10, -W / 2 - 2], [-12, W / 2 - 2], [10, W / 2 - 2]]) {
    g.fillRect(wx, wy, 9, 5);
  }
  // Player marker: a small chevron above the car.
  if (isPlayer) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -W / 2 - 16);
    g.lineTo(-8, -W / 2 - 26);
    g.lineTo(8, -W / 2 - 26);
    g.closePath(); g.fill();
  }
  g.restore();
  // Boost flame.
  if (car.boost > 0) {
    g.save();
    g.translate(car.x, car.y);
    g.rotate(car.angle);
    const flick = 14 + Math.sin(time * 40) * 6;
    g.fillStyle = 'rgba(255, 170, 60, 0.9)';
    g.beginPath();
    g.moveTo(-19, -7); g.lineTo(-19 - flick, 0); g.lineTo(-19, 7);
    g.closePath(); g.fill();
    g.restore();
  }
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Skid marks and drift smoke live in a particle list the game owns.
export function drawParticles(g, particles) {
  for (const p of particles) {
    if (p.kind === 'smoke') {
      g.fillStyle = `rgba(230, 230, 230, ${p.life * 0.5})`;
      g.beginPath(); g.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2); g.fill();
    } else if (p.kind === 'skid') {
      g.fillStyle = `rgba(15, 15, 18, ${p.life * 0.55})`;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.angle);
      g.fillRect(-7, -2.5, 14, 5);
      g.restore();
    } else if (p.kind === 'spark') {
      g.fillStyle = `rgba(255, 200, 80, ${p.life})`;
      g.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
  }
}

// Minimap: the whole circuit, dots for every car, the player ringed.
export function drawMinimap(g, track, cars, playerIndex, x, y, w, h) {
  const scale = Math.min(w / 3600, h / 2600);
  const ox = x + (w - 3600 * scale) / 2;
  const oy = y + (h - 2600 * scale) / 2;
  g.save();
  g.fillStyle = 'rgba(10, 14, 24, 0.72)';
  roundRect(g, x - 8, y - 8, w + 16, h + 16, 10); g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  g.lineWidth = 3;
  g.beginPath();
  const s = track.samples;
  g.moveTo(ox + s[0][0] * scale, oy + s[0][1] * scale);
  for (let i = 1; i < s.length; i++) g.lineTo(ox + s[i][0] * scale, oy + s[i][1] * scale);
  g.closePath(); g.stroke();
  cars.forEach((car, i) => {
    g.fillStyle = car.driver.color;
    g.beginPath();
    g.arc(ox + car.x * scale, oy + car.y * scale, i === playerIndex ? 5 : 3.5, 0, Math.PI * 2);
    g.fill();
    if (i === playerIndex) {
      g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath();
      g.arc(ox + car.x * scale, oy + car.y * scale, 8, 0, Math.PI * 2);
      g.stroke();
    }
  });
  g.restore();
}
