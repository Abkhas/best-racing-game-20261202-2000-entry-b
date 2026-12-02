// INKLINE RALLY — constants. One consistent save state, chosen by the builder.
// Track: PINEWOOD RING, 3800 m, 3 laps. Cover: LAP 2/3, P2/8, 187 km/h.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const TRACK_LEN_M = 3800;
export const LAPS = 3;
export const FIELD_SIZE = 8;

// Cars: three pickable (APEX / GRIP / DRAFT) + five rivals. MARLOWE leads.
export const CARS = [
  { id: 'apex',    name: 'APEX',    color: '#d23b2e', dark: '#7e1f16', shape: 'wedge',    topKmh: 252, accel: 0.72, grip: 0.62, slipKmh: 14 },
  { id: 'grip',    name: 'GRIP',    color: '#2e6fd2', dark: '#173d7e', shape: 'round',    topKmh: 231, accel: 0.80, grip: 0.95, slipKmh: 14 },
  { id: 'draft',   name: 'DRAFT',   color: '#e8722a', dark: '#8a3f10', shape: 'longtail', topKmh: 242, accel: 0.92, grip: 0.78, slipKmh: 22 },
  { id: 'marlowe', name: 'MARLOWE', color: '#1f5c33', dark: '#0f2f1a', shape: 'fin',      topKmh: 244, accel: 0.85, grip: 0.84, slipKmh: 14 },
  { id: 'fern',    name: 'FERN',    color: '#7a4fa3', dark: '#452a5e', shape: 'hatch',    topKmh: 238, accel: 0.82, grip: 0.80, slipKmh: 14 },
  { id: 'bramble', name: 'BRAMBLE', color: '#8a6d3b', dark: '#4a3a1e', shape: 'box',      topKmh: 236, accel: 0.78, grip: 0.82, slipKmh: 14 },
  { id: 'wren',    name: 'WREN',    color: '#c2a13a', dark: '#6e5a17', shape: 'dart',     topKmh: 240, accel: 0.86, grip: 0.76, slipKmh: 14 },
  { id: 'ivy',     name: 'IVY',     color: '#3f8f7a', dark: '#1f4a3e', shape: 'wide',     topKmh: 234, accel: 0.80, grip: 0.86, slipKmh: 14 },
];

export function carById(id) {
  return CARS.find((c) => c.id === id) || CARS[2];
}

// Physics — speeds in km/h at the HUD, m/s inside the sim.
export const SLIP_KMH = 14;
export const SLIP_DRAFT_KMH = 22;
export const SLIP_RANGE_M = 26;
export const SLIP_LATERAL_M = 4.5;
export const NITRO_KMH = 30;
export const NITRO_SECONDS = 3;
export const NITRO_START = 2;
export const TYRE_START = 100;
export const TYRE_WEAR_HARD = 1.2;
export const TYRE_GRIP_FLOOR = 40;
export const RAIN_GRIP = 0.82;
export const RAIN_LAP = 3;
export const HAIRPIN_KMH = 68;
export const FALSE_START_S = 5;
export const RUBBER_BAND = 0.06;

export const CORNERS = [
  { id: 'T1', name: 'THE LAKE HAIRPIN', short: 'T1 HAIRPIN', sFrac: 0.40, speedKmh: 68, half: 70 },
  { id: 'T2', name: 'PINE S-CURVES', short: 'T2 S-CURVES', sFrac: 0.61, speedKmh: 150, half: 60 },
  { id: 'T3', name: 'PINE S-CURVES', short: 'T3 S-CURVES', sFrac: 0.66, speedKmh: 165, half: 60 },
  { id: 'T4', name: 'THE BRIDGE', short: 'T4 BRIDGE', sFrac: 0.77, speedKmh: 190, half: 80 },
  { id: 'T5', name: 'THE LONG STRAIGHT', short: 'T5 STRAIGHT', sFrac: 0.92, speedKmh: 242, half: 0 },
];

// The one save state: identical numbers on cover, car select and finish.
export const SAVE = {
  lap: 2, laps: 3, position: 2, speedKmh: 187,
  bestLapMs: 83410, raceTimeMs: 167300,
  nitro: 2, tyres: 78, gapAheadMs: 400, gapBehindMs: 300,
  slipKmh: 22, rainInLaps: 1, carId: 'draft',
};

// Finish ledger: race time is the exact sum of the three laps;
// score is the exact sum of its five parts.
export const FINISH = {
  position: 1, raceTimeMs: 252860,
  lapMs: [84920, 83410, 84530], bestLapMs: 83410,
  overtakes: 5, slipstreams: 11, topSpeedKmh: 242, cleanSectors: 6,
  score: 6790,
  scoreParts: { win: 5000, overtakes: 750, slipstreams: 440, bestLap: 300, cleanSectors: 300 },
  cause: 'OVERTAKE ON THE LAST STRAIGHT',
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  nitro: ['KeyN'],
  push: ['KeyT'],
  pause: ['KeyP'],
  restart: ['KeyR'],
};

export function fmtTime(ms) {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const milli = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
}

export function fmtGap(ms) {
  return `+${(ms / 1000).toFixed(1)}s`;
}
