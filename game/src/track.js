// INKLINE RALLY — PINEWOOD RING. A closed Catmull-Rom loop through 15 control
// points, rescaled so the driving line is exactly TRACK_LEN_M (3800 m) long.
// s = metres along the centreline from the start/finish line (s = 0, bottom
// straight). d = signed lateral offset, + = left of the driving direction.
import { TRACK_LEN_M, CORNERS } from './config.js';

export const TRACK_POINTS_RAW = [
  [150, 540], [380, 568], [640, 562], [880, 540], [1005, 455],
  [1075, 325], [995, 195], [762, 148], [600, 168], [482, 118],
  [362, 168], [252, 128], [142, 198], [92, 348], [102, 468],
];

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleSpline(points, perSegment) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < perSegment; k += 1) {
      out.push(catmullRom(p0, p1, p2, p3, k / perSegment));
    }
  }
  return out;
}

function polylineLength(pts) {
  let total = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
}

function buildSamples() {
  // First pass: measure, then scale uniformly about the centroid so the loop
  // is exactly TRACK_LEN_M, then resample at the scaled points.
  const raw = sampleSpline(TRACK_POINTS_RAW, SAMPLES_PER_SEGMENT);
  const rawLen = polylineLength(raw);
  const scale = TRACK_LEN_M / rawLen;
  let cx = 0;
  let cy = 0;
  for (const p of TRACK_POINTS_RAW) { cx += p[0]; cy += p[1]; }
  cx /= TRACK_POINTS_RAW.length;
  cy /= TRACK_POINTS_RAW.length;
  const scaled = TRACK_POINTS_RAW.map(([x, y]) => [
    cx + (x - cx) * scale,
    cy + (y - cy) * scale,
  ]);
  const pts = sampleSpline(scaled, SAMPLES_PER_SEGMENT);
  // Cumulative distance + tangent + curvature per sample.
  const n = pts.length;
  const cum = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = cum[n];
  const samples = pts.map(([x, y], i) => {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    const a1 = Math.atan2(pts[(i + 1) % n][1] - y, pts[(i + 1) % n][0] - x);
    const a0 = Math.atan2(y - prev[1], x - prev[0]);
    let da = a1 - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const ds = Math.max(0.001, (cum[Math.min(i + 1, n)] - cum[i]) || 1);
    return { x, y, angle, curv: da / ds, s: cum[i] };
  });
  return { samples, length, scaled };
}

let CACHE = null;

export function buildTrack() {
  if (CACHE) return CACHE;
  const { samples, length, scaled } = buildSamples();
  const n = samples.length;
  const halfWidth = 13;

  function wrapS(s) {
    let v = s % length;
    if (v < 0) v += length;
    return v;
  }

  function indexAt(s) {
    const w = wrapS(s);
    // Binary search over cumulative s.
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].s <= w) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  function pointAt(s) {
    const i = indexAt(s);
    const a = samples[i];
    const b = samples[(i + 1) % n];
    const span = (b.s - a.s) || 1;
    const w = wrapS(s);
    let t = (w - a.s) / span;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    let angle = a.angle + (b.angle - a.angle) * t;
    // Keep angle continuous across the wrap.
    let da = b.angle - a.angle;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    angle = a.angle + da * t;
    return { x, y, angle, curv: a.curv + (b.curv - a.curv) * t };
  }

  function tangentAt(s) {
    return pointAt(s).angle;
  }

  function curvatureAt(s) {
    return pointAt(s).curv;
  }

  function nearestS(x, y) {
    // Coarse pass over every 4th sample, then refine around the best.
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < n; i += 4) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    for (let k = -4; k <= 4; k += 1) {
      const i = (best + k + n) % n;
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    const p = samples[best];
    // Signed lateral offset: + = left of driving direction.
    const dx = x - p.x;
    const dy = y - p.y;
    const d = -Math.sin(p.angle) * dx + Math.cos(p.angle) * dy;
    return { s: p.s, d, dist: Math.sqrt(bestD2) };
  }

  const corners = CORNERS.map((c) => ({
    ...c,
    s: c.sFrac * length,
    speedMs: (c.speedKmh / 3.6),
  }));

  function cornerAt(s) {
    const w = wrapS(s);
    for (const c of corners) {
      let diff = Math.abs(w - c.s);
      if (diff > length / 2) diff = length - diff;
      if (diff < 60) return c;
    }
    return null;
  }

  // Speed zones: each named corner owns an s-window with a hard speed limit;
  // the limit ramps in over the 150 m before the window (the brake zone), so
  // braking early is rewarded and braking late overshoots. Outside every
  // zone the limit is Infinity (top speed rules).
  const zones = corners
    .filter((c) => c.half > 0)
    .map((c) => ({ s0: wrapS(c.s - c.half), s1: wrapS(c.s + c.half), speedMs: c.speedMs, centre: c.s }));

  function inZone(w, z) {
    if (z.s0 <= z.s1) return w >= z.s0 && w <= z.s1;
    return w >= z.s0 || w <= z.s1;
  }

  function cornerLimitAt(s) {
    const w = wrapS(s);
    let limit = Infinity;
    for (const z of zones) {
      if (inZone(w, z)) {
        if (z.speedMs < limit) limit = z.speedMs;
        continue;
      }
      // Approach ramp: 120 m before the zone starts, limit falls linearly
      // from the fastest car top speed (252 km/h) to the corner speed.
      const approachStart = wrapS(z.s0 - 120);
      let distToZone;
      if (approachStart <= z.s0) {
        distToZone = (w >= approachStart && w < z.s0) ? z.s0 - w : Infinity;
      } else {
        distToZone = (w >= approachStart || w < z.s0)
          ? (w >= approachStart ? z.s0 + length - w : z.s0 - w) : Infinity;
      }
      if (distToZone !== Infinity) {
        const t = 1 - distToZone / 120;
        const ramp = (252 / 3.6) + (z.speedMs - 252 / 3.6) * t;
        if (ramp < limit) limit = ramp;
      }
    }
    return limit;
  }

  const brakeZones = corners.map((c) => ({
    s: wrapS(c.s - 120),
    label: 'BRAKE!',
    corner: c.id,
  }));

  // The lake sits outside the loop, east of the T1 hairpin: take the vector
  // from the loop centroid to the hairpin apex and push 150 m along it, so
  // the lake never touches the asphalt.
  let ccx = 0;
  let ccy = 0;
  for (const p of samples) { ccx += p.x; ccy += p.y; }
  ccx /= samples.length;
  ccy /= samples.length;
  const t1 = pointAt(corners[0].s);
  const ox = t1.x - ccx;
  const oy = t1.y - ccy;
  const ol = Math.hypot(ox, oy) || 1;
  const lake = {
    x: t1.x + (ox / ol) * 150,
    y: t1.y + (oy / ol) * 150,
    r: 105,
  };
  const t4 = pointAt(corners[3].s);
  const river = {
    x0: t4.x - Math.sin(t4.angle) * 260,
    y0: t4.y + Math.cos(t4.angle) * 260,
    x1: t4.x + Math.sin(t4.angle) * 260,
    y1: t4.y - Math.cos(t4.angle) * 260,
  };

  // World bounds (for the renderer to fit the whole ring on screen),
  // extended to hold the lake.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of samples) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  minX = Math.min(minX, lake.x - lake.r - 40);
  maxX = Math.max(maxX, lake.x + lake.r + 40);
  minY = Math.min(minY, lake.y - lake.r - 40);
  maxY = Math.max(maxY, lake.y + lake.r + 40);

  CACHE = {
    length, halfWidth, samples, scaled,
    pointAt, tangentAt, curvatureAt, nearestS, cornerAt, cornerLimitAt,
    corners, brakeZones, lake, river, bridgeS: corners[3].s, startS: 0,
    bounds: { minX: minX - 60, minY: minY - 60, maxX: maxX + 60, maxY: maxY + 60 },
  };
  return CACHE;
}
