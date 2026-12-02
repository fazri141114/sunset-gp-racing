// track.js — the Coral Coast circuit as a sampled Catmull-Rom spline.
// The track is a closed loop: every sample knows its centre, its tangent,
// its left/right edges, its curvature and its progress around the lap.
// The race logic (laps, positions, AI racing line) all read from here.
import { TRACK_POINTS, TRACK_WIDTH, WORLD } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

// Sample the closed spline densely; 8 samples per segment is smooth
// enough that the car never feels a corner in the geometry.
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  const SEG = 8;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SEG; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / SEG));
    }
  }
  // Tangents, curvature and cumulative length.
  let length = 0;
  const m = samples.length;
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 1 + m) % m];
    const b = samples[(i + 1) % m];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const s = samples[i];
    s.tx = dx / len;
    s.ty = dy / len;
    s.angle = Math.atan2(dy, dx);
    s.nx = -s.ty;
    s.ny = s.tx;
    const c = samples[(i + 1) % m];
    s.segLen = Math.hypot(c[0] - s[0], c[1] - s[1]);
    s.dist = length;
    length += s.segLen;
  }
  for (let i = 0; i < m; i++) {
    const s = samples[i];
    s.progress = s.dist / length;
    const prev = samples[(i - 1 + m) % m];
    const next = samples[(i + 1) % m];
    // Normalise the heading change so the ±π seam never reads as a
    // hairpin: a car heading due west crosses it every lap.
    let dAngle = next.angle - prev.angle;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;
    s.curvature = dAngle / Math.max(1, prev.segLen + next.segLen);
  }
  return { samples, length, width: TRACK_WIDTH };
}

// Nearest sample to a point, starting the search from a hint index so
// the scan stays cheap even at 60 fps. Returns { index, lateral, dist }:
// lateral is signed metres from the centreline (positive = left).
export function nearestSample(track, x, y, hint) {
  const { samples } = track;
  const m = samples.length;
  let best = hint % m;
  let bestD = Infinity;
  // Search a window around the hint; the car never teleports, so the
  // nearest sample is always close to last frame's.
  for (let k = -40; k <= 40; k++) {
    const i = (((hint + k) % m) + m) % m;
    const s = samples[i];
    const dx = x - s[0];
    const dy = y - s[1];
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the window found nothing close (a reset, a teleport), scan all.
  if (bestD > 400 * 400) {
    for (let i = 0; i < m; i++) {
      const s = samples[i];
      const dx = x - s[0];
      const dy = y - s[1];
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const s = samples[best];
  const lateral = (x - s[0]) * s.nx + (y - s[1]) * s.ny;
  return { index: best, lateral, dist: Math.sqrt(bestD) };
}

// A point on the track at a given lap progress, offset laterally.
export function pointAt(track, progress, lateral = 0) {
  const { samples, length } = track;
  const target = ((progress % 1) + 1) % 1 * length;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].dist <= target) lo = mid; else hi = mid - 1;
  }
  const s = samples[lo];
  const next = samples[(lo + 1) % samples.length];
  const f = next.segLen > 0 ? (target - s.dist) / next.segLen : 0;
  const x = s[0] + (next[0] - s[0]) * f + s.nx * lateral;
  const y = s[1] + (next[1] - s[1]) * f + s.ny * lateral;
  return { x, y, angle: s.angle, sample: lo };
}

// World bounds: the track plus a margin of sand and sea.
export function worldBounds() {
  return { x: -200, y: -200, w: WORLD.width + 400, h: WORLD.height + 400 };
}
