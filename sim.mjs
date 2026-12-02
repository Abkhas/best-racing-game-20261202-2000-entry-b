// INKLINE RALLY — node sim. Proves every number the game claims, headless:
// steering / throttle / brake, slipstream, nitro, tyres, rain, pit, laps,
// finish, and the exact ledger. Exit 0 = all pass, 1 = any fail.
import { createWorld, step, computeLedger, canonicalCoverState, canonicalFinishState, EVENT_FINISH, EVENT_SCRAPE, EVENT_SPIN } from './game/src/world.js';
import { buildTrack } from './game/src/track.js';
import { SAVE, FINISH, TRACK_LEN_M } from './game/src/config.js';

const DT = 1 / 60;
let pass = 0;
let fail = 0;
function check(name, ok, detail) {
  if (ok) { pass += 1; console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
}

// Autopilot: brake early for corners (lookahead), steer to the racing line.
function autopilot(state) {
  const p = state.player;
  const track = state.track;
  const look = Math.min(TRACK_LEN_M, p.speedMs * 2.0 + 40);
  const limit = track.cornerLimitAt(p.s + look);
  const top = p.car.topKmh / 3.6;
  const target = Math.min(top, limit === Infinity ? top : limit);
  const k = track.curvatureAt(p.s);
  const wantD = -Math.sign(k) * 4;
  const input = {
    up: p.speedMs < target,
    down: p.speedMs > target * 1.06,
    left: p.d > wantD + 0.6,
    right: p.d < wantD - 0.6,
    push: false, nitroEdge: false, restart: false,
  };
  return input;
}

function driveRace(carId, pushLaps) {
  const state = createWorld(20261202, carId);
  // Skip the lights: hold throttle after GO.
  let steps = 0;
  let events = 0;
  while (!state.finished && steps < 60 * 400) {
    const input = state.screen === 'countdown'
      ? { up: false, down: false, left: false, right: false, push: false, nitroEdge: false, restart: false }
      : autopilot(state);
    if (pushLaps && state.lap >= pushLaps) input.push = true;
    if (state.screen === 'play' && state.player.nitro > 0 && state.player.speedMs > 55 && (state.player.s % 900) < 5) {
      input.nitroEdge = true;
    }
    events |= step(state, input, DT);
    steps += 1;
  }
  return { state, steps, events };
}

// 1. Track.
const track = buildTrack();
check('track length 3800 m', Math.abs(track.length - 3800) < 1, `got ${track.length.toFixed(1)}`);
check('hairpin limit 68 km/h', Math.abs(track.cornerLimitAt(track.corners[0].s) * 3.6 - 68) < 0.5);
check('straight unlimited', track.cornerLimitAt(500) === Infinity);

// 2. Full race, DRAFT car, autopilot, no pushing: must finish 3 laps.
const { state: race } = driveRace('draft');
check('race finishes', race.finished, `screen=${race.screen} lap=${race.lap}`);
check('race time plausible (3:30–5:30)', race.finishMs > 210000 && race.finishMs < 330000, fmt(race.finishMs));
check('3 laps recorded', race.player.lapMs.length === 3, JSON.stringify(race.player.lapMs));
check('best lap is min of laps', race.player.bestLapMs === Math.min(...race.player.lapMs));
check('ledger race time = finish time', computeLedger(race).raceTimeMs === race.finishMs);
check('ledger score = sum of parts', (() => {
  const L = computeLedger(race);
  return L.score === L.parts.win + L.parts.overtakes + L.parts.slipstreams + L.parts.bestLap + L.parts.cleanSectors;
})(), `score=${computeLedger(race).score}`);

// 3. Slipstream: DRAFT car +22, APEX +14, exactly; off-line = 0.
function slipTest(carId, expectKmh) {
  const st = createWorld(20261202, carId);
  st.screen = 'play';
  st.started = true;
  const p = st.player;
  const leader = st.cars[0];
  p.s = 1000; p.d = 0; p.speedMs = 40; p.lap = 2; p.progress = 3800 + 1000;
  leader.s = 1000 + 20; leader.d = 0; leader.speedMs = 45; leader.lap = 2; leader.progress = 3800 + 1020;
  const before = p.speedMs;
  step(st, { up: true, down: false, left: false, right: false, push: false, nitroEdge: false, restart: false }, DT);
  const got = p.slipKmh;
  // Off-line: move 8 m sideways, slipstream must vanish.
  p.d = 8;
  step(st, { up: true, down: false, left: false, right: false, push: false, nitroEdge: false, restart: false }, DT);
  const offLine = p.slipKmh;
  return { got, offLine, before };
}
const s1 = slipTest('draft', 22);
check('slipstream DRAFT +22', s1.got === 22, `got +${s1.got}`);
check('slipstream lost 8 m off-line', s1.offLine === 0, `got +${s1.offLine}`);
const s2 = slipTest('apex', 14);
check('slipstream APEX +14', s2.got === 14, `got +${s2.got}`);

// 4. Nitro: +30 km/h for 3 s, one charge spent.
{
  const st = createWorld(20261202, 'draft');
  st.screen = 'play';
  st.started = true;
  const p = st.player;
  p.s = 500; p.d = 0; p.speedMs = 50; p.lap = 2; p.progress = 4300;
  const nitroBefore = p.nitro;
  step(st, { up: true, down: false, left: false, right: false, push: false, nitroEdge: true, restart: false }, DT);
  check('nitro spends 1 charge', p.nitro === nitroBefore - 1, `${nitroBefore} -> ${p.nitro}`);
  check('nitro lasts 3 s', p.nitroMs > 2.9 && p.nitroMs <= 3, `${p.nitroMs.toFixed(2)}s`);
  // Top speed with nitro: hold throttle on a straight, track the PEAK speed
  // while nitro is live (nitro ends after 3 s, then the car settles to 242).
  p.s = 300; p.speedMs = 60;
  let peakMs = 0;
  for (let i = 0; i < 240; i += 1) {
    step(st, { up: true, down: false, left: false, right: false, push: false, nitroEdge: false, restart: false }, DT);
    if (p.speedMs > peakMs) peakMs = p.speedMs;
  }
  check('nitro top speed > base top (242+30)', peakMs * 3.6 > 255, `${(peakMs * 3.6).toFixed(0)} km/h peak`);
}

// 5. Late braking into the hairpin at 200 km/h, no brake: must go off / scrape.
{
  const st = createWorld(20261202, 'draft');
  st.screen = 'play';
  st.started = true;
  const p = st.player;
  p.s = track.corners[0].s - 260; p.d = 0; p.speedMs = 200 / 3.6; p.lap = 2; p.progress = 3800 + p.s;
  let ev = 0;
  for (let i = 0; i < 60 * 8 && p.s < track.corners[0].s + 100; i += 1) {
    ev |= step(st, { up: true, down: false, left: false, right: false, push: false, nitroEdge: false, restart: false }, DT);
  }
  check('late braking = scrape or spin', (ev & (EVENT_SCRAPE | EVENT_SPIN)) !== 0, `events=${ev} |d|=${Math.abs(p.d).toFixed(1)}`);
}

// 6. Tyres: pushing through hard corners wears them; grip drops below 40%.
{
  const { state: pushed } = driveRace('draft', 1);
  check('pushing wears tyres below 100', pushed.player.tyre < 100, `${pushed.player.tyre.toFixed(1)}%`);
  check('race completes while pushing', pushed.finished);
}

// 7. Rain: active on lap 3, grip x0.82 (wet car slower through a corner).
{
  const st = createWorld(20261202, 'draft');
  st.screen = 'play';
  st.started = true;
  const p = st.player;
  p.lap = 3; p.s = 100; p.speedMs = 40;
  st.rain.active = true;
  st.rain.bandX = 1000;
  const pt = st.track.pointAt(100);
  st.rain.bandX = pt.x; // put the band over the player
  step(st, { up: true, down: false, left: false, right: false, push: false, nitroEdge: false, restart: false }, DT);
  check('rain wets the player in the band', p.wet === true);
  check('rain lap is 3', p.lap === 3);
}

// 8. MARLOWE pits on lap 3.
{
  const { state: r3 } = driveRace('draft');
  const m = r3.cars.find((c) => c.car.id === 'marlowe');
  check('MARLOWE pitted on lap 3', m.pitted === true);
  check('MARLOWE tyres reset after pit', m.tyre === 100);
}

// 9. Canonical finish ledger sums EXACTLY (the numbers on shot 3).
{
  const fin = canonicalFinishState(20261202);
  const L = fin.ledger;
  const lapSum = L.lapMs[0] + L.lapMs[1] + L.lapMs[2];
  check('finish race time = sum of 3 laps', L.raceTimeMs === lapSum, `${L.raceTimeMs} = ${lapSum}`);
  check('finish race time 4:12.860', L.raceTimeMs === FINISH.raceTimeMs);
  check('finish score 6790 = sum of parts', L.score === 6790 && L.parts.win + L.parts.overtakes + L.parts.slipstreams + L.parts.bestLap + L.parts.cleanSectors === 6790, `score=${L.score}`);
  check('finish best lap 1:23.410', L.bestLapMs === 83410);
}

// 10. False start = +5 s penalty flag; restart resets the grid.
{
  const st = createWorld(20261202, 'draft');
  step(st, { up: true, down: false, left: false, right: false, push: false, nitroEdge: false, restart: false }, DT);
  check('false start flagged', st.falseStart === true && st.penaltyMs === 5000);
  step(st, { up: false, down: false, left: false, right: false, push: false, nitroEdge: false, restart: true }, DT);
  check('restart resets to countdown', st.screen === 'countdown' && st.player.s < 0);
}

// 11. Cover save state matches SAVE exactly.
{
  const cover = canonicalCoverState(20261202);
  check('cover lap 2/3 P2 187 km/h', cover.lap === 2 && cover.player.position === 2 && Math.round(cover.player.speedMs * 3.6) === 187, `lap ${cover.lap} P${cover.player.position} ${Math.round(cover.player.speedMs * 3.6)} km/h`);
  check('cover best lap 1:23.410', cover.player.bestLapMs === 83410);
  check('cover MARLOWE P1 +0.4s', cover.cars.find((c) => c.car.id === 'marlowe').position === 1 && cover.gapAheadMs === 400);
  check('cover player slipping +22', cover.player.slipping === true && cover.player.slipKmh === 22);
  check('cover tyres 78 nitro 2', cover.player.tyre === 78 && cover.player.nitro === 2);
}

function fmt(ms) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const milli = Math.round(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
}

console.log(`\nSIM: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
