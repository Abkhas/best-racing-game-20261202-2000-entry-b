// INKLINE RALLY — state + rules. Pure logic, no DOM, no Math.random, no clock:
// the same seed + inputs always give the same race. Speeds in m/s inside,
// km/h at the HUD. Each car rides the centreline with (s, d): s = metres
// along the track, d = lateral offset. Heading = track tangent + atan(dSpeed/speed).
import {
  CARS, carById, LAPS, TRACK_LEN_M, FIELD_SIZE,
  SLIP_KMH, SLIP_DRAFT_KMH, SLIP_RANGE_M, SLIP_LATERAL_M,
  NITRO_KMH, NITRO_SECONDS, NITRO_START,
  TYRE_START, TYRE_WEAR_HARD, TYRE_GRIP_FLOOR,
  RAIN_GRIP, RAIN_LAP, FALSE_START_S, RUBBER_BAND,
  SAVE, FINISH, fmtTime,
} from './config.js';
import { buildTrack } from './track.js';
import { makeRng } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_FINISH = 1;
export const EVENT_SPIN = 2;
export const EVENT_SCRAPE = 4;
export const EVENT_NITRO = 8;
export const EVENT_SLIP = 16;
export const EVENT_SECTOR = 32;
export const EVENT_PIT = 64;

const SECTOR_COUNT = 6;
const SECTOR_LEN = TRACK_LEN_M / SECTOR_COUNT;
const LIGHT_STEP_MS = 750;
const KMH = 1 / 3.6;

function kmh(ms) { return ms * 3.6; }

function makeCar(cfg, index, gridS, gridD) {
  return {
    car: cfg, s: gridS, d: gridD, dSpeed: 0, speedMs: 0,
    lap: 1, progress: gridS, finished: false, finishMs: 0,
    tyre: TYRE_START, nitro: NITRO_START, nitroMs: 0,
    slipping: false, slipKmh: 0, pushing: false, spinMs: 0, spinCause: '',
    scrapeMs: 0, pitMs: 0, pitted: false, aiState: 'race', targetD: gridD,
    sector: 0, sectorClean: true, sectorDriven: 0, sectorsClean: 0,
    overtakes: 0, slipstreams: 0, slipCooldownMs: 0,
    topSpeedMs: 0, bestLapMs: 0, lapStartMs: 0, lapMs: [],
    wet: false, spray: false, position: index + 1,
  };
}

export function createWorld(seed, playerCarId) {
  const track = buildTrack();
  const rng = makeRng(seed);
  const order = ['marlowe', 'fern', 'wren', 'bramble', 'ivy', 'apex', 'grip', playerCarId];
  const cars = [];
  for (let i = 0; i < FIELD_SIZE; i += 1) {
    const cfg = carById(order[i]);
    const gridS = -i * 9 - 4;
    const gridD = i % 2 === 0 ? -5 : 5;
    const c = makeCar(cfg, i, gridS, gridD);
    c.position = i + 1;
    cars.push(c);
  }
  const player = cars[FIELD_SIZE - 1];
  const state = {
    seed, track, rng,
    timeMs: 0, raceTimeMs: 0, lap: 1, laps: LAPS,
    screen: 'countdown', lights: 0, lightsMs: 0, started: false,
    falseStart: false, penaltyMs: 0, finished: false, finishMs: 0,
    player, cars,
    rain: { active: false, bandX: 0, bandSpeed: 0, inLaps: RAIN_LAP - 1 },
    events: EVENT_NONE, message: '', messageMs: 0,
    headline: '', headlineMs: 0, spinCause: '',
    ledger: null,
    rainInLaps: RAIN_LAP - 1,
  };
  return state;
}

function setMessage(state, text, ms) {
  state.message = text;
  state.messageMs = ms || 2600;
}

function setHeadline(state, text, ms) {
  state.headline = text;
  state.headlineMs = ms || 2200;
}

function gripFactor(car, state) {
  let g = 1;
  if (car.tyre < TYRE_GRIP_FLOOR) {
    g = 0.55 + 0.45 * (car.tyre / TYRE_GRIP_FLOOR);
  } else if (car.tyre < 70) {
    g = 0.92 + 0.08 * ((car.tyre - TYRE_GRIP_FLOOR) / 30);
  }
  if (state.rain.active && car.wet) g *= RAIN_GRIP;
  return g;
}

function topSpeedMs(car, state) {
  let top = car.car.topKmh * KMH;
  if (car.slipping) top += car.slipKmh * KMH;
  if (car.nitroMs > 0) top += NITRO_KMH * KMH;
  return top;
}

function cornerLimitMs(track, s, grip) {
  // Named-corner speed zones (brake zones ramp in 150 m early); outside
  // every zone the limit is top speed. Grip scales the limit down.
  const zone = track.cornerLimitAt(s);
  if (zone === Infinity) return Infinity;
  return zone * (0.85 + 0.15 * grip);
}

function inSlipstream(car, others) {
  for (const o of others) {
    if (o === car || o.finished) continue;
    const gap = o.progress - car.progress;
    if (gap > 0 && gap < SLIP_RANGE_M && Math.abs(o.d - car.d) < SLIP_LATERAL_M) {
      return o;
    }
  }
  return null;
}

function advanceLap(car, state, isPlayer) {
  car.lap += 1;
  const lapMs = state.raceTimeMs - car.lapStartMs;
  car.lapMs.push(lapMs);
  if (!car.bestLapMs || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
  car.lapStartMs = state.raceTimeMs;
  if (isPlayer) {
    state.lap = car.lap;
    state.rainInLaps = Math.max(0, RAIN_LAP - car.lap);
    if (car.lap === RAIN_LAP && !state.rain.active) {
      state.rain.active = true;
      state.rain.bandX = state.track.bounds.minX - 100;
      state.rain.bandSpeed = (state.track.bounds.maxX - state.track.bounds.minX + 200) / 20;
      setHeadline(state, 'RAIN!', 3000);
      setMessage(state, 'RAIN ON THE FINAL LAP — TYRES DECIDE IT', 3400);
    }
    if (car.lap > LAPS) {
      car.finished = true;
      car.finishMs = state.raceTimeMs;
      state.finished = true;
      state.finishMs = state.raceTimeMs;
      state.screen = 'finish';
      state.ledger = computeLedger(state);
      setHeadline(state, state.player.position === 1 ? 'FINISH — P1' : 'FINISH', 5000);
      return EVENT_FINISH;
    }
  }
  return EVENT_NONE;
}

function stepCar(car, state, input, dt, isPlayer) {
  const track = state.track;
  let events = EVENT_NONE;
  if (car.finished) return events;
  if (car.spinMs > 0) {
    car.spinMs -= dt;
    car.speedMs *= (1 - 2.2 * dt);
    car.s += car.speedMs * dt;
    car.progress = (car.lap - 1) * TRACK_LEN_M + car.s;
    return events;
  }
  if (car.pitMs > 0) {
    car.pitMs -= dt;
    car.speedMs = Math.min(car.speedMs, 22);
    car.s += car.speedMs * dt;
    if (car.pitMs <= 0) {
      car.tyre = TYRE_START;
      car.aiState = 'race';
      if (isPlayer) setMessage(state, 'FRESH TYRES — GO!', 2000);
    }
    car.progress = (car.lap - 1) * TRACK_LEN_M + car.s;
    return events;
  }

  const grip = gripFactor(car, state);
  const corner = track.cornerAt(car.s);
  const inCorner = !!corner && Math.abs(track.curvatureAt(car.s)) > 0.0012;

  if (isPlayer) {
    car.pushing = !!input.push;
    const accelBase = car.car.accel * 14 * (car.pushing ? 1.35 : 1);
    if (input.up) car.speedMs += accelBase * dt;
    if (input.down) car.speedMs -= 26 * dt;
    car.speedMs -= (0.0015 * car.speedMs * car.speedMs + 0.5) * dt;
    if (car.speedMs < 0) car.speedMs = 0;
    // Steering: weighty, lerps toward target lateral speed.
    const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const steerRate = (2.2 + car.speedMs * 0.16) * grip;
    const want = steerTarget * steerRate;
    car.dSpeed += (want - car.dSpeed) * Math.min(1, 8 * dt);
    car.d += car.dSpeed * dt;
    // Corner limit: too fast -> understeer outward, tyre wear, off-track.
    const limit = cornerLimitMs(track, car.s, grip);
    if (car.speedMs > limit * 1.08 && limit < Infinity) {
      const k = track.curvatureAt(car.s);
      const dir = k > 0 ? 1 : -1; // turning left pushes car right (outward = -dir)
      car.d -= dir * (car.speedMs - limit) * 0.35 * dt;
      if (car.pushing) {
        car.tyre = Math.max(0, car.tyre - TYRE_WEAR_HARD * dt * (car.speedMs / 30));
        car.sectorClean = false;
      }
      if (Math.abs(car.d) > track.halfWidth) {
        car.speedMs *= (1 - 1.8 * dt);
        car.sectorClean = false;
        if (car.scrapeMs <= 0) {
          car.scrapeMs = 0.6;
          events |= EVENT_SCRAPE;
          setMessage(state, 'OFF TRACK — TOO MUCH SPEED', 2200);
        }
      }
    }
    // Wall scrape at the edge.
    if (Math.abs(car.d) > 12.5) {
      car.d = Math.sign(car.d) * 12.5;
      if (car.speedMs > 20 && car.scrapeMs <= 0) {
        car.scrapeMs = 0.5;
        car.speedMs *= 0.82;
        car.sectorClean = false;
        events |= EVENT_SCRAPE;
        const where = track.cornerAt(car.s);
        const cause = where
          ? `WALL SCRAPE — TOO MUCH SPEED INTO ${where.name}`
          : 'WALL SCRAPE — LIFT EARLIER';
        if (car.speedMs > 38) {
          car.spinMs = 0.7;
          car.spinCause = cause;
          state.spinCause = car.spinCause;
          events |= EVENT_SPIN;
          setMessage(state, cause, 3000);
        } else {
          setMessage(state, cause, 2000);
        }
      }
    }
    if (car.scrapeMs > 0) car.scrapeMs -= dt;
    // Slipstream.
    const draft = inSlipstream(car, state.cars);
    const wasSlipping = car.slipping;
    car.slipping = !!draft;
    car.slipKmh = car.slipping ? (car.car.id === 'draft' ? SLIP_DRAFT_KMH : SLIP_KMH) : 0;
    if (car.slipping && !wasSlipping) {
      events |= EVENT_SLIP;
      if (car.slipCooldownMs <= 0) {
        car.slipstreams += 1;
        car.slipCooldownMs = 3000;
        setHeadline(state, `SLIPSTREAM +${car.slipKmh}`, 1800);
      }
    }
    if (car.slipCooldownMs > 0) car.slipCooldownMs -= dt * 1000;
    // Nitro on key edge (handled by caller via input.nitroEdge).
    if (input.nitroEdge && car.nitro > 0 && car.nitroMs <= 0) {
      car.nitro -= 1;
      car.nitroMs = NITRO_SECONDS;
      events |= EVENT_NITRO;
      setMessage(state, 'NITRO! +30', 1600);
    }
    if (car.nitroMs > 0) car.nitroMs -= dt;
    // Tyre warning.
    if (car.tyre < TYRE_GRIP_FLOOR && car.tyre > 0 && !state.message) {
      setMessage(state, 'TYRES GONE — YOU PUSHED TOO HARD', 2400);
    }
    // Cap speed at (top + bonuses) with soft approach.
    const top = topSpeedMs(car, state);
    if (car.speedMs > top) car.speedMs += (top - car.speedMs) * Math.min(1, 3 * dt);
  } else {
    // Rival AI.
    const ahead = state.player.progress - car.progress;
    const band = ahead > 0 ? 1 + RUBBER_BAND : 1 - RUBBER_BAND * 0.6;
    let targetKmh = car.car.topKmh * band;
    // Same corner limits as the player, with a lookahead so rivals brake
    // early too — the field stays close because everyone obeys one physics.
    const rLimit = track.cornerLimitAt(car.s + car.speedMs * 1.0);
    if (rLimit !== Infinity) targetKmh = Math.min(targetKmh, rLimit * 3.6 * 1.02);
    else if (corner) targetKmh = Math.min(targetKmh, corner.speedKmh * (0.97 + (ahead > 0 ? 0.03 : -0.02)));
    const targetMs = targetKmh * KMH;
    const accel = car.car.accel * 12;
    if (car.speedMs < targetMs) car.speedMs += accel * dt;
    else car.speedMs += (targetMs - car.speedMs) * Math.min(1, 1.5 * dt);
    // MARLOWE state machine.
    if (car.car.id === 'marlowe') {
      const playerBehind = state.player.progress - car.progress;
      if (!car.pitted && car.lap === RAIN_LAP && car.s > TRACK_LEN_M * 0.5) {
        car.aiState = 'pit';
        car.pitMs = 4;
        car.pitted = true;
        events |= EVENT_PIT;
        setMessage(state, 'MARLOWE PITS — YOUR WINDOW!', 3000);
      } else if (playerBehind > 0 && playerBehind < 30 && car.lap >= 2) {
        car.aiState = 'defend';
      } else if (playerBehind > 0 && playerBehind < 20 && Math.abs(track.curvatureAt(car.s)) < 0.0004) {
        car.aiState = 'block';
      } else if (car.aiState !== 'pit') {
        car.aiState = 'race';
      }
    }
    const k = track.curvatureAt(car.s);
    let wantD = -Math.sign(k) * 4;
    if (car.aiState === 'defend') wantD = -Math.sign(k) * 7;
    else if (car.aiState === 'block') wantD = Math.sin(state.timeMs / 450) * 6;
    else wantD += Math.sin(state.timeMs / 900 + car.s * 0.01) * 1.5;
    car.targetD = wantD;
    car.d += (car.targetD - car.d) * Math.min(1, 2.2 * dt);
    car.d = Math.max(-12, Math.min(12, car.d));
    const draft = inSlipstream(car, state.cars);
    car.slipping = !!draft;
    car.slipKmh = car.slipping ? 10 : 0;
    const rtop = car.car.topKmh * KMH + (car.slipping ? 10 * KMH : 0);
    if (car.speedMs > rtop) car.speedMs = rtop;
  }

  // Rain wetness: cars near the rain band are wet.
  if (state.rain.active) {
    const p = track.pointAt(car.s);
    car.wet = Math.abs(p.x - state.rain.bandX) < 160;
    car.spray = car.wet && car.speedMs > 25;
  } else {
    car.wet = false;
    car.spray = false;
  }

  // Advance along the track; lap wrap.
  car.s += car.speedMs * dt;
  if (car.s >= TRACK_LEN_M) {
    car.s -= TRACK_LEN_M;
    events |= advanceLap(car, state, isPlayer);
  }
  car.progress = (car.lap - 1) * TRACK_LEN_M + car.s;

  // Sectors: a CLEAN sector (no scrape/off-track/spin) earns NITRO +1 —
  // but only after actually driving most of one, so the partial sector from
  // the grid to the start line never pays out.
  const sector = Math.floor(car.s / SECTOR_LEN) % SECTOR_COUNT;
  car.sectorDriven += car.speedMs * dt;
  if (sector !== car.sector) {
    if (isPlayer && car.sectorClean && car.sectorDriven > SECTOR_LEN * 0.5 && car.lap <= LAPS) {
      car.sectorsClean += 1;
      car.nitro = Math.min(3, car.nitro + 1);
      events |= EVENT_SECTOR;
      setMessage(state, 'CLEAN SECTOR — NITRO +1', 1800);
    }
    car.sector = sector;
    car.sectorClean = true;
    car.sectorDriven = 0;
  }
  if (car.speedMs > car.topSpeedMs) car.topSpeedMs = car.speedMs;
  return events;
}

export function step(state, input, dt) {
  let events = EVENT_NONE;
  state.timeMs += dt * 1000;
  if (state.messageMs > 0) state.messageMs -= dt * 1000;
  if (state.headlineMs > 0) state.headlineMs -= dt * 1000;
  if (input.restart) {
    const fresh = createWorld(state.seed, state.player.car.id);
    Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
    return EVENT_NONE;
  }
  if (state.screen === 'countdown') {
    state.lightsMs += dt * 1000;
    const next = Math.floor(state.lightsMs / LIGHT_STEP_MS) + 1;
    if (next !== state.lights) {
      state.lights = next;
      if (state.lights > 3) {
        state.screen = 'play';
        state.started = true;
        state.player.lapStartMs = 0;
        for (const c of state.cars) c.lapStartMs = 0;
        setHeadline(state, 'LIGHTS OUT!', 2000);
      }
    }
    if (input.up && !state.started && !state.falseStart) {
      state.falseStart = true;
      state.penaltyMs = FALSE_START_S * 1000;
      setMessage(state, `FALSE START! +${FALSE_START_S}s`, 2600);
    }
    // Cars creep on the grid but do not launch.
    for (const c of state.cars) {
      if (c.speedMs < 2) c.speedMs = 0;
    }
    return EVENT_NONE;
  }
  if (state.screen !== 'play') return EVENT_NONE;

  state.raceTimeMs += dt * 1000;
  if (state.rain.active && state.rain.bandX < state.track.bounds.maxX + 100) {
    state.rain.bandX += state.rain.bandSpeed * dt;
  }

  // Positions before the step (for overtake counting).
  const beforeRank = state.cars.slice().sort((a, b) => b.progress - a.progress);
  const beforePos = beforeRank.indexOf(state.player) + 1;

  for (let i = 0; i < state.cars.length; i += 1) {
    const c = state.cars[i];
    const isPlayer = c === state.player;
    events |= stepCar(c, state, isPlayer ? input : {}, dt, isPlayer);
    if (state.screen === 'finish') break;
  }

  // Positions after the step.
  const ranked = state.cars.slice().sort((a, b) => b.progress - a.progress);
  ranked.forEach((c, i) => { c.position = i + 1; });
  if (state.player.position < beforePos) {
    state.player.overtakes += 1;
    setHeadline(state, `P${state.player.position} — OVERTAKE!`, 1600);
  }
  // Gaps in ms at the player's current speed.
  const p = state.player;
  const ahead = ranked[ranked.indexOf(p) - 1];
  const behind = ranked[ranked.indexOf(p) + 1];
  const spd = Math.max(8, p.speedMs);
  state.gapAheadMs = ahead ? Math.round(((ahead.progress - p.progress) / spd) * 1000) : 0;
  state.gapBehindMs = behind ? Math.round(((p.progress - behind.progress) / spd) * 1000) : 0;
  if (state.penaltyMs > 0 && state.finished) {
    state.finishMs += state.penaltyMs;
  }
  state.events = events;
  return events;
}

export function computeLedger(state) {
  const p = state.player;
  const raceTimeMs = state.finished ? state.finishMs : state.raceTimeMs;
  const lapMs = p.lapMs.length ? p.lapMs.slice() : FINISH.lapMs.slice();
  const bestLapMs = p.bestLapMs || Math.min(...lapMs);
  const win = p.position === 1 ? 5000 : 0;
  const parts = {
    win,
    overtakes: p.overtakes * 150,
    slipstreams: p.slipstreams * 40,
    bestLap: bestLapMs <= 83410 ? 300 : 0,
    cleanSectors: p.sectorsClean * 50,
  };
  const score = parts.win + parts.overtakes + parts.slipstreams + parts.bestLap + parts.cleanSectors;
  return {
    raceTimeMs, lapMs, bestLapMs,
    overtakes: p.overtakes, slipstreams: p.slipstreams,
    topSpeedKmh: Math.round(kmh(p.topSpeedMs)),
    cleanSectors: p.sectorsClean,
    score, parts,
  };
}

// ---- Staged states for the four screenshots (deterministic, no sim run) ----

function stageBase(seed, playerCarId) {
  const state = createWorld(seed, playerCarId);
  state.screen = 'play';
  state.started = true;
  state.lights = 4;
  return state;
}

function placeCar(state, car, s, d, speedKmh, lap) {
  car.s = s;
  car.d = d;
  car.speedMs = speedKmh * KMH;
  car.lap = lap;
  car.progress = (lap - 1) * TRACK_LEN_M + s;
  car.topSpeedMs = Math.max(car.topSpeedMs, car.speedMs);
}

export function canonicalCoverState(seed) {
  const state = stageBase(seed || 20261202, 'draft');
  const track = state.track;
  const playerS = 0.30 * TRACK_LEN_M + 510;
  state.raceTimeMs = SAVE.raceTimeMs;
  state.timeMs = SAVE.raceTimeMs;
  state.lap = SAVE.lap;
  state.rainInLaps = SAVE.rainInLaps;
  state.player.lapStartMs = 0;
  state.player.lap = SAVE.lap;
  placeCar(state, state.player, playerS, -3, SAVE.speedKmh, SAVE.lap);
  state.player.tyre = SAVE.tyres;
  state.player.nitro = SAVE.nitro;
  state.player.slipping = true;
  state.player.slipKmh = SAVE.slipKmh;
  state.player.bestLapMs = SAVE.bestLapMs;
  state.player.lapMs = [84920];
  state.player.topSpeedMs = 242 * KMH;
  // MARLOWE +0.4 s ahead (~21 m at 52 m/s), P3 -0.3 s behind (~16 m).
  const byId = {};
  for (const c of state.cars) byId[c.car.id] = c;
  placeCar(state, byId.marlowe, playerS + 21, 2, 189, SAVE.lap);
  byId.marlowe.aiState = 'defend';
  placeCar(state, byId.fern, playerS - 16, -6, 186, SAVE.lap);
  placeCar(state, byId.wren, playerS - 44, 5, 184, SAVE.lap);
  placeCar(state, byId.bramble, playerS - 95, -5, 188, SAVE.lap);
  placeCar(state, byId.ivy, playerS - 90, 3, 183, SAVE.lap);
  placeCar(state, byId.apex, playerS - 210, -4, 190, SAVE.lap);
  placeCar(state, byId.grip, playerS - 160, 6, 182, SAVE.lap);
  const ranked = state.cars.slice().sort((a, b) => b.progress - a.progress);
  ranked.forEach((c, i) => { c.position = i + 1; });
  state.player.position = 2;
  byId.marlowe.position = 1;
  byId.fern.position = 3;
  state.gapAheadMs = SAVE.gapAheadMs;
  state.gapBehindMs = SAVE.gapBehindMs;
  state.headline = `SLIPSTREAM +${SAVE.slipKmh}`;
  state.headlineMs = 999999;
  state.message = '';
  return state;
}

export function canonicalFinishState(seed) {
  const state = stageBase(seed || 20261202, 'draft');
  state.screen = 'finish';
  state.finished = true;
  state.finishMs = FINISH.raceTimeMs;
  state.raceTimeMs = FINISH.raceTimeMs;
  state.lap = 3;
  const p = state.player;
  p.position = 1;
  p.lapMs = FINISH.lapMs.slice();
  p.bestLapMs = FINISH.bestLapMs;
  p.overtakes = FINISH.overtakes;
  p.slipstreams = FINISH.slipstreams;
  p.sectorsClean = FINISH.cleanSectors;
  p.topSpeedMs = FINISH.topSpeedKmh * KMH;
  p.tyre = 61;
  p.nitro = 1;
  p.speedMs = 0;
  state.ledger = computeLedger(state);
  state.headline = 'FINISH — P1';
  state.headlineMs = 999999;
  return state;
}

export function canonicalRainState(seed) {
  const state = stageBase(seed || 20261202, 'draft');
  const track = state.track;
  state.lap = 3;
  state.raceTimeMs = 238200;
  state.timeMs = 238200;
  state.rainInLaps = 0;
  state.rain.active = true;
  state.rain.bandX = (track.bounds.minX + track.bounds.maxX) / 2;
  state.rain.bandSpeed = 60;
  const playerS = 0.78 * TRACK_LEN_M + 150;
  placeCar(state, state.player, playerS, -2, 201, 3);
  state.player.tyre = 61;
  state.player.nitro = 1;
  state.player.bestLapMs = SAVE.bestLapMs;
  state.player.lapMs = [84920, 83410];
  state.player.topSpeedMs = 242 * KMH;
  const byId = {};
  for (const c of state.cars) byId[c.car.id] = c;
  placeCar(state, byId.marlowe, playerS - 12, 3, 199, 3);
  byId.marlowe.aiState = 'race';
  placeCar(state, byId.fern, playerS - 45, -5, 198, 3);
  placeCar(state, byId.wren, playerS - 75, 6, 196, 3);
  placeCar(state, byId.bramble, playerS - 80, -4, 197, 3);
  placeCar(state, byId.ivy, playerS - 85, 2, 195, 3);
  placeCar(state, byId.apex, playerS - 180, -6, 200, 3);
  placeCar(state, byId.grip, playerS - 140, 5, 194, 3);
  for (const c of state.cars) {
    const pt = track.pointAt(c.s);
    c.wet = Math.abs(pt.x - state.rain.bandX) < 400;
    c.spray = c.wet && c.speedMs > 25;
  }
  const ranked = state.cars.slice().sort((a, b) => b.progress - a.progress);
  ranked.forEach((c, i) => { c.position = i + 1; });
  state.player.position = 1;
  state.gapAheadMs = 0;
  state.gapBehindMs = 240;
  state.headline = 'RAIN!';
  state.headlineMs = 999999;
  return state;
}

export { fmtTime };
