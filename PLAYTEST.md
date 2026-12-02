# INKLINE RALLY — playtest log (Builder B, 3 Dec 2026, ~03:10–05:00 WIB)

## API tally (honest)

- Model calls via `claudepeak-long-call.py` (deepseek-v4.1-flash-1017-hore):
  1. call1 (config+random+track): 499 transport_closed after 111 s — FAILED.
  2. call1 retry: 403 ip_limit_exceeded ("Batas jaringan kecapaian, 6 network
     aktif") — FAILED.
  3. call2 (world.js): 499 transport_closed after 111 s — FAILED.
- Usable model output: **0 of 3 calls**. Per the brief ("retry once, then write
  that part yourself") all game code below was written locally with the
  write/edit tools. The game is 100% locally authored in this session.
- The 499s hit at exactly 111.2 s both times: the upstream proxy cancels long
  generations. Short retest probes (9.9 s) pass; a 16k-token code call does not.

## Sim (node sim.mjs — 33/33 PASS)

- Track exactly 3800 m; hairpin limit 68 km/h; straight unlimited.
- Full autopilot race finishes (3 laps, ~3:33 with push); ledger race time =
  finish time; score = sum of parts.
- Slipstream: DRAFT +22, APEX +14, exactly; lost 8 m off-line.
- Nitro: spends 1 charge, lasts 3 s, peak > 255 km/h (242+30).
- Late braking into the hairpin at 200 km/h = scrape/spin.
- Pushing wears tyres; rain wets the player on lap 3; MARLOWE pits lap 3 and
  resets tyres; false start +5 s; restart resets to countdown.
- Canonical finish ledger sums exactly: 84920+83410+84530 = 252860 ms
  (4:12.860); score 5000+750+440+300+300 = 6790.
- Balance found by the sim: the first corner zones were 350 m wide, so the
  field crawled at 68 km/h for ~26 s/lap and the player could never gain.
  Narrowed zones (T1 ±70 m, T2/T3 ±60 m, T4 ±80 m, ramp 120 m) + rivals
  obeying the same corner limits. Autopilot now finishes P3 with 8
  slipstreams — a human drafting + nitro + tyre management can win.

## Eye-check cycles (headless Chrome, 1280x720, live canvas)

1. **Cover v1** — rendered, but the staged state kept running (race time
   2:47.717, NITRO 3): shots were not frozen. "BRAKE!" upside-down on the top
   straight; T5 board cut off at the left edge; TYRES label clipped at the
   plaque bottom; decision text truncated; cars small.
   Fixed: freeze staged shots (skip tick when ?shot=), flip upside-down paint,
   boards to the infield side + clamped on-canvas, speedo plaque taller,
   shorter decision texts, headline into the infield, cars 1.15x -> 1.45x.
2. **Cover v2** — frozen at 2:47.300 / 187 km/h / NITRO 2 / TYRES 78% /
   MARLOWE +0.4s. Remaining: MARLOWE + SLIPSTREAM labels collided above the
   pack; T2/T3 boards touched; T4 board touched BRAKE!; T1 BRAKE! clipped at
   the right edge.
   Fixed: slipstream label below the player, short board texts (T1 HAIRPIN,
   T2/T3 S-CURVES, T4 BRIDGE, T5 STRAIGHT), BRAKE! painted 40 m early.
3. **Cover v3 + cars + finish + rain** — cover clean. Cars: mechanic lines
   overflowed the cards; footer clipped at the left. Finish: perfect, all
   numbers correct. Rain: RAIN! headline + band read well; MARLOWE/FERN
   labels overlapped at the bridge; top-left said "P3 +0.2s" when MARLOWE
   (P2) was the car behind.
   Fixed: shorter mechanic lines + footer, FERN label below its car, rain
   pack spread (FERN -45 m, WREN -75 m), top-left gaps dynamic by name,
   rain band stronger (alpha 0.34), label clamping.
4. **Cars v2 + rain v2** — cars clean (three distinct silhouettes, stat bars,
   DRAFT selected, TAKE IT). Rain: band + streaks clearly visible, RAIN!
   headline, LAP 3/3 FINAL LAP, P1/8 LEADING, 201 km/h, NITRO 1, TYRES 61%.
   Label stack at the bridge resolved.
5. **Interactive drive** — see below.

## Interactive drive (headless Chrome + CDP, real keys)

- Car select: Enter starts the race (fixed: Enter/Space did nothing on the
  select screen — only Up/N worked; added a confirm edge).
- Headless quirk found: rAF stalls while the page is idle (timeMs stays 0
  until the first user gesture wakes the frame pump); after Enter the loop
  runs at full rate. Real desktop browsers pump rAF for a visible tab, so
  this is a headless artifact, not a game bug. The playtest driver had to
  connect to a fresh Chrome (an orphaned instance from the crashed first
  run kept port 9223 and served a frozen page).
- (drive result appended below)

## Interactive drive result (90 s, CDP, naive driver — throttle/brake/steer
## from live state, no slipstream-seeking, no nitro, no push)

- Lights 3-2-1-GO, false start correctly NOT triggered (driver waited for
  play). Race time ran at real time.
- t=20 s: 246 km/h on the straight (s=1058). Hairpin taken at 58–73 km/h —
  the driver braked for it and did not overshoot. Straights 196–245 km/h.
- Lap 1 completed in ~78 s (matches the node sim's 74–83 s laps). Lap 2
  underway at the end of the 90 s window. Position stayed P8: the naive
  driver never seeks the slipstream and starts last; the sim's
  slipstream-seeking autopilot reaches P3, so a human drafting can win.
- One "WALL SCRAPE" at t=70 s (s=3258, d=9.3) — the driver braked late.
  Found a real bug: the message always named THE HAIRPIN even when the
  scrape happened at another corner. Fixed: the message now names the
  corner the car is actually in.
- "CLEAN SECTOR — NITRO +1" fired at the green light in an earlier run:
  real bug — the sector crossing from the grid (s=-67) to the start line
  counted as a completed clean sector. Fixed: a sector only pays after
  driving >50% of one (sectorDriven tracking).
- Restart (R) returns to countdown; pause (P) pauses. Both verified live.
- Driver bug of my own (not the game): the CDP driver's target speed read
  `Infinity` through JSON as `null`, so it held the brake on every straight
  for two runs (car sat at 0 km/h / crawled). Fixed the driver (Infinity ->
  1e9); the game was never at fault — a single held ArrowUp reaches
  252 km/h in 8 s (verified in isolation).
