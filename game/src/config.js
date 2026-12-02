// config.js — Sunset GP: tuning, palette and the Coral Coast circuit.
// Every number here is original work for this game: a top-down arcade
// racer where braking early into the hairpin wins races.
export const WORLD = { width: 3600, height: 2600 };
export const TRACK_WIDTH = 150;
export const LAPS_TO_WIN = 3;
export const RACER_COUNT = 8;

// Canvas and camera.
export const VIEW = { width: 1280, height: 860 };
export const CAMERA_ZOOM = 0.9;

// Car physics tuning (units are px and seconds).
export const CAR = {
  length: 38,
  width: 20,
  topSpeed: 620, // px/s on asphalt at full throttle
  accel: 420, // px/s^2
  brake: 700,
  reverseTop: 180,
  grip: 3.4, // lateral velocity damping on asphalt
  grassGrip: 2.2,
  grassDrag: 0.55, // top speed multiplier off the asphalt
  steerRate: 2.9, // rad/s at full lock, scaled by speed
  driftGrip: 1.1, // grip while the handbrake is held
  boostSpeed: 820, // px/s while a boost pad is active
  boostTime: 0.9,
};

// Sunset palette: the whole game is graded on a warm dusk look.
export const PALETTE = {
  grass: '#3f7a3a',
  grassDark: '#356b32',
  sand: '#d9b380',
  asphalt: '#3a3f4a',
  asphaltEdge: '#2c303a',
  kerbRed: '#e5484d',
  kerbWhite: '#f5f0e6',
  lineWhite: '#f2ede0',
  lineYellow: '#f5c542',
  sea: '#1d6f8e',
  sky: '#ff9a5c',
  hudBg: 'rgba(12, 16, 28, 0.72)',
  hudText: '#fff3d6',
  hudAccent: '#ffb347',
};

// The Coral Coast circuit: control points of the centreline, clockwise.
// A long beach straight, a tight hairpin at the cliffs, an S through the
// palms, and a sweeping carousel back onto the straight.
export const TRACK_POINTS = [
  [300, 1250], [520, 1180], [900, 1150], [1300, 1180], [1650, 1120],
  [1950, 980], [2150, 780], [2250, 560], [2180, 360], [1950, 260],
  [1650, 300], [1450, 420], [1400, 620], [1550, 780], [1750, 900],
  [2050, 980], [2400, 960], [2700, 900], [2950, 780], [3120, 620],
  [3180, 420], [3050, 260], [2800, 200], [2500, 260], [2350, 420],
  [2450, 600], [2700, 700], [2950, 900], [3050, 1150], [2950, 1400],
  [2700, 1550], [2350, 1580], [2000, 1500], [1750, 1600], [1600, 1850],
  [1650, 2100], [1900, 2250], [2250, 2280], [2550, 2180], [2700, 1980],
  [2650, 1750], [2400, 1680], [2100, 1750], [1900, 1950], [1750, 2150],
  [1450, 2280], [1100, 2250], [850, 2080], [700, 1850], [650, 1600],
  [550, 1450], [400, 1380],
];

// The eight drivers. The player is SUNSET-07; the seven rivals each have
// their own colour, top speed and cornering nerve, so the field stays
// close for a whole race instead of spreading out.
export const DRIVERS = [
  { name: 'YOU', tag: 'SUNSET-07', color: '#ffb347', dark: '#c47f1a', topSpeed: 1.0, skill: 1.0, player: true },
  { name: 'MARLOWE', tag: 'CORAL-12', color: '#e5484d', dark: '#a32e32', topSpeed: 0.985, skill: 0.96 },
  { name: 'KITE', tag: 'REEF-03', color: '#4dc3ff', dark: '#2a7fb5', topSpeed: 0.975, skill: 0.93 },
  { name: 'OKAFOR', tag: 'PALM-88', color: '#7ee787', dark: '#3f9e4d', topSpeed: 0.97, skill: 0.9 },
  { name: 'VOSS', tag: 'DUNE-21', color: '#c9a7ff', dark: '#8a67c9', topSpeed: 0.965, skill: 0.88 },
  { name: 'TANAKA', tag: 'TIDE-55', color: '#ffd166', dark: '#c99a2e', topSpeed: 0.96, skill: 0.86 },
  { name: 'RUIZ', tag: 'CLIFF-09', color: '#ff8fa3', dark: '#c25a72', topSpeed: 0.955, skill: 0.84 },
  { name: 'NOVAK', tag: 'GULL-41', color: '#e8e8e8', dark: '#9a9a9a', topSpeed: 0.95, skill: 0.82 },
];

// Boost pads sit on the racing line: two on the beach straight, one out
// of the hairpin. Oil slicks punish the late braker at the hairpin entry
// and in the S-curves. Positions are progress fractions along the lap.
export const BOOST_PADS = [0.06, 0.12, 0.44];
export const OIL_SLICKS = [0.33, 0.52, 0.78];

// Countdown timing, in seconds.
export const COUNTDOWN = { lights: 0.7, go: 0.7 };
