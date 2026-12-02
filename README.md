[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Abkhas/best-racing-game-20261202-2000-entry-b/rank.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Abkhas/best-racing-game-20261202-2000-entry-b/reward.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)

# INKLINE RALLY — Pinewood Ring

A top-down 2D racing game on a painted autumn forest circuit. The whole track
is visible in one screenshot: ride MARLOWE's slipstream for free speed, spend
nitro you earn from clean sectors, and save your tyres — rain arrives on the
final lap, and the driver who saved their tyres wins it.

**One rule, ten seconds:** RIDE THE SLIPSTREAM — THE CLOSER, THE FASTER.
SAVE YOUR TYRES FOR THE RAIN.

## How it plays

- **Slipstream:** sit in the cone behind a rival (+14 km/h, +22 for the DRAFT
  car). One metre off-line and it is gone.
- **Nitro:** clean sectors earn charges; each charge is +30 km/h for 3 s.
  Spend it now or save it for the last straight.
- **Tyres:** pushing through hard corners wears them 1.2% a corner. Below 40%
  the grip drops and the car slides. MARLOWE pits on the final lap — that is
  your window.
- **Rain:** lap 3 brings a visible rain front across the map. Grip drops for
  everyone; spray flies behind every car.
- **The field:** 8 cars, rubber-banded to stay close. Positions come from
  track progress, gaps are shown in seconds.

## The track — PINEWOOD RING (3.8 km, 3 laps)

T1 THE LAKE HAIRPIN (68 km/h, brake on the asphalt) → T2–T3 PINE S-CURVES
(150–165 km/h) → T4 THE BRIDGE (190 km/h, wooden planks over the river) →
T5 THE LONG STRAIGHT (242 km/h, chequered finish line). Mirror Lake, the
river, the grandstand and 340 pines are all painted from one seed.

## Cars — pick 1 of 3

- **APEX** (wedge, red) — top speed 252, low grip, burns tyres.
- **GRIP** (round, blue) — grip 95, holds the line, slow on straights.
- **DRAFT** (longtail, orange) — slipstream +22, fastest out of the draft.

Rival leader **MARLOWE** (dark green, fin) defends the inside line, blocks on
the straights, and pits on the final lap.

## Controls

Arrows / WASD — steer, throttle, brake · **N** nitro · **T** push (burns
tyres) · **P** pause · **R** race again · mouse — pick a car. Lights 3-2-1-GO;
throttle before GO is a +5 s false-start penalty.

## The save state (one, consistent in every screenshot)

LAP 2/3 · P2/8 · 187 km/h · BEST LAP 1:23.410 · TIME 2:47.300 · NITRO 2 ·
TYRES 78% · MARLOWE +0.4 s · P3 +0.3 s · SLIPSTREAM +22 · RAIN IN 1 LAP.
Finish: P1 · RACE TIME 4:12.860 (1:24.920 + 1:23.410 + 1:24.530) · SCORE 6790
(5000 + 750 + 440 + 300 + 300). The node sim (`node sim.mjs`) proves every
number.

## Files

- `main.ts` — entrypoint (buildDossier, mode 0644)
- `game/index.html` — canvas + HUD skin
- `game/src/config.js` — constants (track, cars, slipstream, nitro, tyres)
- `game/src/random.js` — seeded RNG
- `game/src/track.js` — PINEWOOD RING (spline, corners, brake zones, lake)
- `game/src/world.js` — state + rules (physics, rivals, rain, ledger)
- `game/src/input.js` — keyboard + mouse, read every frame
- `game/src/render.js` — painting only (forest, cars, HUD, screens)
- `game/src/audio.js` — synthesised WebAudio
- `game/src/shots.js` — the 4 screenshot stages
- `game/src/main.js` — boot + 60 Hz loop + screens
- `sim.mjs` — node sim proving all numbers (33 checks)
- `screenshots/` — 01-cover, 02-cars, 03-finish, 04-rain (live canvas renders)

Play it: `node serve.ts` → http://localhost:8080. No network, no libraries,
no generated files. Original art, names and code — nothing copied from a
commercial game or from the kit starter.
