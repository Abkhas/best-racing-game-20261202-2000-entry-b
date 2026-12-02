// INKLINE RALLY — painting only. The world is a painted autumn forest: the
// backdrop is pre-rendered once from the seed (same seed = same forest, so
// two renders are byte-identical), then cars, spray, rain and HUD are drawn
// over it every frame. No game logic lives here.
import { CANVAS_W, CANVAS_H, CARS, SAVE, FINISH, fmtTime, fmtGap } from './config.js';
import { makeRng, hash2 } from './random.js';

const FONT = 'Georgia, "Times New Roman", serif';

function fitTransform(track) {
  const b = track.bounds;
  const sx = CANVAS_W / (b.maxX - b.minX);
  const sy = CANVAS_H / (b.maxY - b.minY);
  const scale = Math.min(sx, sy) * 0.98;
  const ox = (CANVAS_W - (b.maxX - b.minX) * scale) / 2 - b.minX * scale;
  const oy = (CANVAS_H - (b.maxY - b.minY) * scale) / 2 - b.minY * scale;
  return { scale, ox, oy };
}

export function worldToScreen(tr, x, y) {
  return { x: x * tr.scale + tr.ox, y: y * tr.scale + tr.oy };
}

function pathFromSamples(ctx, tr, samples, close) {
  ctx.beginPath();
  for (let i = 0; i < samples.length; i += 1) {
    const p = worldToScreen(tr, samples[i].x, samples[i].y);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  if (close) ctx.closePath();
}

// ---- Backdrop: the painted forest, once per seed -------------------------

function paintBackdrop(track, seed) {
  const cv = document.createElement('canvas');
  cv.width = CANVAS_W;
  cv.height = CANVAS_H;
  const ctx = cv.getContext('2d');
  const rng = makeRng(seed);
  const tr = fitTransform(track);
  const b = track.bounds;

  // Forest floor: warm autumn gradient + leaf litter patches.
  const g = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  g.addColorStop(0, '#7d8a45');
  g.addColorStop(0.5, '#6d7c3c');
  g.addColorStop(1, '#5d6b34');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Leaf-litter blotches (orange / red / gold), seeded.
  const leafColors = ['#c96a1e', '#b84a1f', '#d99a2b', '#a83c1a', '#e07b2e'];
  for (let i = 0; i < 900; i += 1) {
    const x = rng.range(0, CANVAS_W);
    const y = rng.range(0, CANVAS_H);
    const r = rng.range(6, 34);
    ctx.fillStyle = leafColors[Math.floor(rng.next() * leafColors.length)];
    ctx.globalAlpha = rng.range(0.08, 0.22);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * rng.range(0.5, 0.9), rng.range(0, Math.PI), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Fine speckle.
  for (let i = 0; i < 5200; i += 1) {
    const x = rng.range(0, CANVAS_W);
    const y = rng.range(0, CANVAS_H);
    const h = hash2(x, y, seed);
    ctx.fillStyle = h > 0.5 ? 'rgba(255,220,140,0.10)' : 'rgba(30,40,10,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Afternoon sun: warm glow from the top-left.
  const sun = ctx.createRadialGradient(180, 90, 20, 180, 90, 620);
  sun.addColorStop(0, 'rgba(255,214,130,0.34)');
  sun.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // The lake (east of T1): deep blue with sky shimmer + sandy shore.
  const lake = worldToScreen(tr, track.lake.x, track.lake.y);
  const lakeR = track.lake.r * tr.scale;
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.arc(lake.x, lake.y, lakeR + 7, 0, Math.PI * 2);
  ctx.fill();
  const lg = ctx.createRadialGradient(lake.x - lakeR * 0.3, lake.y - lakeR * 0.3, 6, lake.x, lake.y, lakeR);
  lg.addColorStop(0, '#7fb8d8');
  lg.addColorStop(0.6, '#3f7ea8');
  lg.addColorStop(1, '#2a5a7c');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lake.x, lake.y, lakeR, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 26; i += 1) {
    const a = rng.range(0, Math.PI * 2);
    const rr = rng.range(0.1, 0.9) * lakeR;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(lake.x + Math.cos(a) * rr, lake.y + Math.sin(a) * rr, rng.range(8, 22), 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a4a5a';
  ctx.font = `italic 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('MIRROR LAKE', lake.x, lake.y + 4);

  // The river (crossed by the bridge at T4): a blue band, reeds on the banks.
  const r0 = worldToScreen(tr, track.river.x0, track.river.y0);
  const r1 = worldToScreen(tr, track.river.x1, track.river.y1);
  ctx.strokeStyle = '#3f7ea8';
  ctx.lineWidth = 26 * tr.scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r0.x, r0.y);
  ctx.lineTo(r1.x, r1.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i += 1) {
    const t = i / 12;
    const x = r0.x + (r1.x - r0.x) * t + rng.range(-8, 8);
    const y = r0.y + (r1.y - r0.y) * t + rng.range(-8, 8);
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.lineTo(x + 9, y);
    ctx.stroke();
  }

  // The track: dark shoulder, painted asphalt with speckle, kerbs at corners.
  const samples = track.samples;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Shoulder (dark earth).
  pathFromSamples(ctx, tr, samples, true);
  ctx.strokeStyle = '#2e2a22';
  ctx.lineWidth = (track.halfWidth + 5) * 2 * tr.scale;
  ctx.stroke();
  // Asphalt.
  pathFromSamples(ctx, tr, samples, true);
  ctx.strokeStyle = '#3d3d44';
  ctx.lineWidth = track.halfWidth * 2 * tr.scale;
  ctx.stroke();
  // Asphalt speckle + tyre-darkened racing line.
  ctx.save();
  pathFromSamples(ctx, tr, samples, true);
  ctx.clip();
  for (let i = 0; i < 2600; i += 1) {
    const s = rng.range(0, track.length);
    const d = rng.range(-track.halfWidth, track.halfWidth);
    const p = track.pointAt(s);
    const px = p.x + Math.cos(p.angle + Math.PI / 2) * d;
    const py = p.y + Math.sin(p.angle + Math.PI / 2) * d;
    const sp = worldToScreen(tr, px, py);
    ctx.fillStyle = hash2(sp.x, sp.y, seed + 7) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(sp.x, sp.y, 2.5, 2.5);
  }
  // Darkened racing line (two faint tyre bands).
  for (const off of [-3.2, 3.2]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 3.2 * tr.scale;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 1) {
      const p = samples[i];
      const px = p.x + Math.cos(p.angle + Math.PI / 2) * off;
      const py = p.y + Math.sin(p.angle + Math.PI / 2) * off;
      const sp = worldToScreen(tr, px, py);
      if (i === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  // Painted skid arcs at every corner exit (the racing line, worn in).
  for (const c of track.corners) {
    if (c.half === 0) continue;
    for (let k = 0; k < 5; k += 1) {
      const s0 = c.s + rng.range(-20, 60);
      const d0 = rng.range(-8, 8);
      ctx.strokeStyle = `rgba(10,10,12,${rng.range(0.25, 0.5)})`;
      ctx.lineWidth = rng.range(1.5, 3);
      ctx.beginPath();
      for (let s = s0; s < s0 + rng.range(40, 90); s += 4) {
        const p = track.pointAt(s);
        const px = p.x + Math.cos(p.angle + Math.PI / 2) * (d0 + Math.sin(s * 0.05) * 1.5);
        const py = p.y + Math.sin(p.angle + Math.PI / 2) * (d0 + Math.sin(s * 0.05) * 1.5);
        const sp = worldToScreen(tr, px, py);
        if (s === s0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.stroke();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(240,230,200,0.55)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([14, 18]);
  pathFromSamples(ctx, tr, samples, true);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Kerbs: red-white blocks along both edges at each corner.
  for (const c of track.corners) {
    if (c.half === 0) continue;
    for (let side = -1; side <= 1; side += 2) {
      for (let s = c.s - c.half; s < c.s + c.half; s += 9) {
        const p = track.pointAt(s);
        const edge = side * (track.halfWidth + 1.5);
        const px = p.x + Math.cos(p.angle + Math.PI / 2) * edge;
        const py = p.y + Math.sin(p.angle + Math.PI / 2) * edge;
        const sp = worldToScreen(tr, px, py);
        const block = Math.floor(s / 9) % 2 === 0;
        ctx.fillStyle = block ? '#c8352a' : '#f2ead8';
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(p.angle);
        ctx.fillRect(-4.5, -2.5, 9, 5);
        ctx.restore();
      }
    }
  }

  // Start/finish: checkered band at s = 0.
  const f0 = track.pointAt(0);
  ctx.save();
  ctx.translate(worldToScreen(tr, f0.x, f0.y).x, worldToScreen(tr, f0.x, f0.y).y);
  ctx.rotate(f0.angle);
  const wpx = track.halfWidth * 2 * tr.scale;
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#f5f0e0';
      ctx.fillRect(-4 + row * 4, -wpx / 2 + (col * wpx) / 12, 4, wpx / 12);
    }
  }
  ctx.restore();

  // "BRAKE!" painted on the asphalt before the hairpin + before the bridge.
  // Painted 40 m early along the road so it never clips the frame edge.
  for (const bz of track.brakeZones) {
    if (bz.corner === 'T5') continue;
    const p = track.pointAt(bz.s - 40);
    const sp = worldToScreen(tr, p.x, p.y);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    // Keep the paint readable: flip the text when the road runs upside-down.
    const rot = (p.angle > Math.PI / 2 || p.angle < -Math.PI / 2) ? p.angle + Math.PI : p.angle;
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(255,240,200,0.92)';
    ctx.font = `bold ${Math.round(15 * tr.scale + 6)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('BRAKE!', 0, 5);
    ctx.restore();
  }

  // Wooden bridge planks over the river at T4.
  const t4 = track.pointAt(track.bridgeS);
  const b4 = worldToScreen(tr, t4.x, t4.y);
  ctx.save();
  ctx.translate(b4.x, b4.y);
  ctx.rotate(t4.angle);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-34, -track.halfWidth * tr.scale - 4, 68, track.halfWidth * 2 * tr.scale + 8);
  ctx.strokeStyle = '#5d4226';
  ctx.lineWidth = 1.5;
  for (let x = -32; x < 34; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, -track.halfWidth * tr.scale - 4);
    ctx.lineTo(x, track.halfWidth * tr.scale + 4);
    ctx.stroke();
  }
  ctx.restore();

  // Corner name boards (wooden, trackside, on the INFIELD side so they never
  // sit on the lake or off the frame).
  for (const c of track.corners) {
    const p = track.pointAt(c.s);
    const out = Math.cos(p.angle - Math.PI / 2) * (track.halfWidth + 26);
    const outY = Math.sin(p.angle - Math.PI / 2) * (track.halfWidth + 26);
    const sp = worldToScreen(tr, p.x + out, p.y + outY);
    drawBoard(ctx, sp.x, sp.y, c.short || `${c.id} ${c.name}`, 13);
  }

  // Grandstand + billboards near the start/finish straight.
  const gs = track.pointAt(track.length * 0.06);
  const gsp = worldToScreen(tr, gs.x + Math.cos(gs.angle + Math.PI / 2) * 55, gs.y + Math.sin(gs.angle + Math.PI / 2) * 55);
  ctx.save();
  ctx.translate(gsp.x, gsp.y);
  ctx.rotate(gs.angle);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-70, -16, 140, 32);
  ctx.fillStyle = '#a8814f';
  for (let i = 0; i < 5; i += 1) ctx.fillRect(-66 + i * 28, -14, 22, 10);
  // Crowd dots.
  for (let i = 0; i < 60; i += 1) {
    ctx.fillStyle = ['#d23b2e', '#2e6fd2', '#e8722a', '#f2ead8', '#1f5c33'][i % 5];
    ctx.fillRect(-66 + rng.range(0, 132), -12 + rng.range(0, 8), 3, 3);
  }
  ctx.restore();
  drawBoard(ctx, gsp.x, gsp.y - 34, 'PINEWOOD RING', 15);

  // Pine forest: hundreds of trees outside the track and in the infield.
  // (Trees are drawn after the track so their shadows fall on the grass.)
  const treeCount = 340;
  let placed = 0;
  let guard = 0;
  while (placed < treeCount && guard < treeCount * 30) {
    guard += 1;
    const x = rng.range(b.minX, b.maxX);
    const y = rng.range(b.minY, b.maxY);
    const near = track.nearestS(x, y);
    if (near.dist < 26) continue; // keep the road clear
    const sp = worldToScreen(tr, x, y);
    if (sp.x < -20 || sp.x > CANVAS_W + 20 || sp.y < -20 || sp.y > CANVAS_H + 20) continue;
    drawPine(ctx, sp.x, sp.y, rng.range(9, 20), rng);
    placed += 1;
  }
  // Autumn deciduous trees (orange / red crowns) scattered between pines.
  for (let i = 0; i < 46; i += 1) {
    const x = rng.range(b.minX, b.maxX);
    const y = rng.range(b.minY, b.maxY);
    if (track.nearestS(x, y).dist < 30) continue;
    const sp = worldToScreen(tr, x, y);
    drawAutumnTree(ctx, sp.x, sp.y, rng.range(10, 18), rng);
  }

  // Marshal posts (small orange posts) at each corner.
  for (const c of track.corners) {
    const p = track.pointAt(c.s + 30);
    const sp = worldToScreen(tr, p.x + Math.cos(p.angle - Math.PI / 2) * (track.halfWidth + 18), p.y + Math.sin(p.angle - Math.PI / 2) * (track.halfWidth + 18));
    ctx.fillStyle = '#e8722a';
    ctx.fillRect(sp.x - 2, sp.y - 8, 4, 16);
    ctx.fillStyle = '#fff';
    ctx.fillRect(sp.x - 2, sp.y - 8, 4, 4);
  }

  return { canvas: cv, tr };
}

function drawPine(ctx, x, y, h, rng) {
  // Shadow.
  ctx.fillStyle = 'rgba(20,30,8,0.30)';
  ctx.beginPath();
  ctx.ellipse(x + h * 0.25, y + h * 0.3, h * 0.55, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  const greens = ['#1d4a24', '#265c2c', '#173d1e'];
  for (let i = 0; i < 3; i += 1) {
    const w = h * (0.9 - i * 0.24);
    const yy = y - h * 0.28 + i * h * 0.26;
    ctx.fillStyle = greens[i % 3];
    ctx.beginPath();
    ctx.moveTo(x, yy - h * 0.42);
    ctx.lineTo(x - w / 2, yy + h * 0.22);
    ctx.lineTo(x + w / 2, yy + h * 0.22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#5d4226';
  ctx.fillRect(x - 1.5, y + h * 0.18, 3, h * 0.22);
}

function drawAutumnTree(ctx, x, y, r, rng) {
  ctx.fillStyle = 'rgba(20,30,8,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.2, y + r * 0.3, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  const cols = ['#c96a1e', '#b84a1f', '#d99a2b', '#a83c1a'];
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = cols[Math.floor(rng.next() * cols.length)];
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(x + rng.range(-r * 0.5, r * 0.5), y + rng.range(-r * 0.5, r * 0.4), r * rng.range(0.45, 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x - 1.5, y + r * 0.3, 3, r * 0.6);
}

function drawBoard(ctx, x, y, text, size) {
  ctx.save();
  ctx.font = `bold ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + 22;
  // Keep the board fully on the canvas.
  x = Math.max(w / 2 + 8, Math.min(CANVAS_W - w / 2 - 8, x));
  y = Math.max(16, Math.min(CANVAS_H - 26, y));
  ctx.translate(x, y);
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(-4, 8, 8, 12);
  ctx.fillStyle = '#7a5a34';
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -12, w, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f5e6c4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -1);
  ctx.restore();
}

// ---- Cars: eight distinct silhouettes, top-down --------------------------

export function drawCarShape(ctx, car, x, y, angle, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const L = 15 * scale; // half-length
  const W = 7.5 * scale; // half-width
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 1.02, W * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#141414';
  const wheelL = 5.5 * scale;
  const wheelW = 2.6 * scale;
  for (const [wx, wy] of [[-L * 0.55, -W - 1], [-L * 0.55, W - 1], [L * 0.55, -W - 1], [L * 0.55, W - 1]]) {
    ctx.fillRect(wx - wheelL / 2, wy - wheelW / 2, wheelL, wheelW);
  }
  // Body by silhouette.
  ctx.fillStyle = car.color;
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  switch (car.shape) {
    case 'wedge': // APEX: pointed nose, wide tail
      ctx.moveTo(L, 0);
      ctx.lineTo(L * 0.3, -W);
      ctx.lineTo(-L * 0.85, -W * 0.92);
      ctx.lineTo(-L, -W * 0.5);
      ctx.lineTo(-L, W * 0.5);
      ctx.lineTo(-L * 0.85, W * 0.92);
      ctx.lineTo(L * 0.3, W);
      break;
    case 'round': // GRIP: soft oval
      ctx.ellipse(0, 0, L * 0.95, W * 0.98, 0, 0, Math.PI * 2);
      break;
    case 'longtail': // DRAFT: long rear deck
      ctx.moveTo(L * 0.85, 0);
      ctx.lineTo(L * 0.4, -W);
      ctx.lineTo(-L * 1.15, -W * 0.8);
      ctx.lineTo(-L * 1.25, -W * 0.4);
      ctx.lineTo(-L * 1.25, W * 0.4);
      ctx.lineTo(-L * 1.15, W * 0.8);
      ctx.lineTo(L * 0.4, W);
      break;
    case 'fin': // MARLOWE: rear fin
      ctx.moveTo(L * 0.9, 0);
      ctx.lineTo(L * 0.3, -W);
      ctx.lineTo(-L * 0.7, -W);
      ctx.lineTo(-L, -W * 0.4);
      ctx.lineTo(-L, W * 0.4);
      ctx.lineTo(-L * 0.7, W);
      ctx.lineTo(L * 0.3, W);
      break;
    case 'hatch': // FERN: short, square nose
      ctx.moveTo(L * 0.7, -W * 0.7);
      ctx.lineTo(L * 0.9, 0);
      ctx.lineTo(L * 0.7, W * 0.7);
      ctx.lineTo(-L * 0.8, W * 0.85);
      ctx.lineTo(-L * 0.9, 0);
      ctx.lineTo(-L * 0.8, -W * 0.85);
      break;
    case 'box': // BRAMBLE: slab sides
      ctx.rect(-L, -W, L * 2, W * 2);
      break;
    case 'dart': // WREN: dart nose + swept tail
      ctx.moveTo(L * 1.1, 0);
      ctx.lineTo(L * 0.2, -W * 1.05);
      ctx.lineTo(-L * 0.6, -W * 0.9);
      ctx.lineTo(-L * 0.9, -W * 0.3);
      ctx.lineTo(-L * 0.9, W * 0.3);
      ctx.lineTo(-L * 0.6, W * 0.9);
      ctx.lineTo(L * 0.2, W * 1.05);
      break;
    default: // 'wide': IVY — broad shoulders
      ctx.moveTo(L * 0.8, -W * 0.6);
      ctx.lineTo(L * 0.9, 0);
      ctx.lineTo(L * 0.8, W * 0.6);
      ctx.lineTo(-L * 0.75, W * 1.08);
      ctx.lineTo(-L * 0.95, W * 0.5);
      ctx.lineTo(-L * 0.95, -W * 0.5);
      ctx.lineTo(-L * 0.75, -W * 1.08);
      break;
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Racing stripe.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-L * 0.9, -W * 0.18, L * 1.8, W * 0.36);
  // Cockpit + windshield.
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.ellipse(L * 0.05, 0, L * 0.34, W * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(L * 0.42, 0, L * 0.16, W * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rear fin for MARLOWE.
  if (car.shape === 'fin') {
    ctx.fillStyle = car.dark;
    ctx.beginPath();
    ctx.moveTo(-L * 0.7, -W * 0.5);
    ctx.lineTo(-L * 1.25, 0);
    ctx.lineTo(-L * 0.7, W * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  // Headlights.
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(L * 0.82, -W * 0.62, 2.5 * scale, 2 * scale);
  ctx.fillRect(L * 0.82, W * 0.42, 2.5 * scale, 2 * scale);
  ctx.restore();
}

function drawSlipstreamCone(ctx, tr, track, car) {
  // Translucent cone of disturbed air stretching behind the car being drafted.
  const p = track.pointAt(car.s);
  const sp = worldToScreen(tr, p.x, p.y);
  const back = p.angle + Math.PI;
  const len = 26 * tr.scale;
  const spread = 9 * tr.scale;
  const bx = sp.x + Math.cos(back) * len;
  const by = sp.y + Math.sin(back) * len;
  const px = Math.cos(back + Math.PI / 2);
  const py = Math.sin(back + Math.PI / 2);
  const grad = ctx.createLinearGradient(sp.x, sp.y, bx, by);
  grad.addColorStop(0, 'rgba(190,225,255,0.50)');
  grad.addColorStop(1, 'rgba(190,225,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(sp.x, sp.y);
  ctx.lineTo(bx + px * spread, by + py * spread);
  ctx.lineTo(bx - px * spread, by - py * spread);
  ctx.closePath();
  ctx.fill();
}

function drawSpray(ctx, tr, track, car) {
  const p = track.pointAt(car.s);
  const sp = worldToScreen(tr, p.x, p.y);
  const back = p.angle + Math.PI;
  ctx.fillStyle = 'rgba(200,215,225,0.55)';
  for (let i = 0; i < 10; i += 1) {
    const t = (i / 10) * 26;
    const wob = Math.sin((car.s + i * 7) * 0.4) * 6;
    const x = sp.x + Math.cos(back) * t * tr.scale + Math.cos(back + Math.PI / 2) * wob * tr.scale;
    const y = sp.y + Math.sin(back) * t * tr.scale + Math.sin(back + Math.PI / 2) * wob * tr.scale;
    ctx.beginPath();
    ctx.arc(x, y, (1 + t * 0.12) * tr.scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD: one skin — wooden plaques, gold border, serif, leaf-orange ----

function plaque(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 0.94 : alpha;
  ctx.fillStyle = '#5d4226';
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217,164,65,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 5);
  ctx.stroke();
  ctx.restore();
}

function plaqueText(ctx, x, y, label, value, valueSize, labelSize) {
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold ${labelSize || 11}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + (labelSize || 11) + 2);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold ${valueSize || 26}px ${FONT}`;
  ctx.fillText(value, x, y + (labelSize || 11) + (valueSize || 26) + 6);
}

function drawHUD(ctx, state) {
  const p = state.player;
  const track = state.track;
  const speedKmh = Math.round(p.speedMs * 3.6);
  const w = CANVAS_W;
  const h = CANVAS_H;

  // Top-centre: LAP big + race time.
  plaque(ctx, w / 2 - 130, 10, 260, 66);
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('LAP', w / 2 - 78, 30);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(`${state.lap}/${state.laps}`, w / 2 - 62, 62);
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('RACE TIME', w / 2 + 52, 30);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(fmtTime(state.raceTimeMs), w / 2 + 52, 60);
  if (state.lap === state.laps) {
    ctx.fillStyle = '#ffb347';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('FINAL LAP', w / 2, 92);
  }

  // Top-left: position + gaps (names from the live standings).
  plaque(ctx, 12, 10, 190, 66);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`P${p.position}/8`, 26, 46);
  const aheadCar = state.cars.find((c) => c.position === p.position - 1);
  const behindCar = state.cars.find((c) => c.position === p.position + 1);
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(aheadCar ? `${aheadCar.car.name} ${fmtGap(state.gapAheadMs)}` : 'LEADING', 96, 34);
  ctx.fillText(behindCar ? `${behindCar.car.name} ${fmtGap(state.gapBehindMs)} CLOSING` : '', 96, 54);

  // Top-right: rival-next + rain.
  plaque(ctx, w - 252, 10, 240, 66);
  const marlowe = state.cars.find((c) => c.car.id === 'marlowe');
  const next = marlowe && marlowe.aiState === 'defend' ? 'DEFENDS — INSIDE LINE'
    : marlowe && marlowe.aiState === 'block' ? 'BLOCKS — WEAVES'
    : marlowe && marlowe.aiState === 'pit' ? 'PITS — YOUR WINDOW'
    : 'RACES — HOLDING LINE';
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('MARLOWE NEXT:', w - 240, 30);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(next, w - 240, 50);
  ctx.fillStyle = state.rain.active ? '#9fc8e8' : '#e8c98a';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(state.rain.active ? 'RAIN — NOW' : `RAIN IN ${state.rainInLaps} LAP${state.rainInLaps === 1 ? '' : 'S'}`, w - 240, 68);

  // Bottom-right: speedometer + nitro + tyres.
  plaque(ctx, w - 218, h - 126, 206, 114);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 44px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(speedKmh), w - 52, h - 66);
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('km/h', w - 22, h - 66);
  ctx.textAlign = 'left';
  // Speed arc.
  const cx = w - 186;
  const cy = h - 70;
  ctx.strokeStyle = 'rgba(232,201,138,0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  ctx.strokeStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(cx, cy, 26, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * Math.min(1, speedKmh / 260));
  ctx.stroke();
  // Nitro pips + tyres bar.
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('NITRO', w - 196, h - 36);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < p.nitro ? '#ffb347' : 'rgba(232,201,138,0.25)';
    ctx.beginPath();
    ctx.arc(w - 138 + i * 20, h - 40, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e8c98a';
  ctx.fillText('TYRES', w - 196, h - 18);
  ctx.fillStyle = 'rgba(232,201,138,0.25)';
  ctx.fillRect(w - 138, h - 26, 64, 9);
  ctx.fillStyle = p.tyre < 40 ? '#c8352a' : '#7fae4a';
  ctx.fillRect(w - 138, h - 26, 64 * (p.tyre / 100), 9);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(`${Math.round(p.tyre)}%`, w - 68, h - 17);

  // Bottom-centre: the three speed-vs-risk decisions.
  const decisions = [
    `[D] ${p.slipping ? `STAY IN SLIPSTREAM +${p.slipKmh}` : 'SLIPSTREAM — BEHIND MARLOWE'}`,
    `[N] NITRO ${p.nitro} — SAVE FOR THE STRAIGHT`,
    `[T] ${p.pushing ? 'PUSHING — TYRES BURNING' : 'PUSH — TYRES 1.2% / CORNER'}`,
  ];
  const dw = 250;
  const totalW = dw * 3 + 16;
  for (let i = 0; i < 3; i += 1) {
    const x = w / 2 - totalW / 2 + i * (dw + 8);
    plaque(ctx, x, h - 52, dw, 40, i === 0 && p.slipping ? 1 : 0.88);
    ctx.fillStyle = i === 0 && p.slipping ? '#bfe1ff' : '#fbf3dd';
    ctx.font = `bold 12.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(decisions[i], x + dw / 2, h - 26);
  }

  // Message line (cause / reward), above the decisions.
  if (state.message && state.messageMs > 0) {
    ctx.fillStyle = '#fbf3dd';
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 6;
    ctx.fillText(state.message, w / 2, h - 66);
    ctx.shadowBlur = 0;
  }

  // Headline event: biggest text, over the infield forest (off the road).
  if (state.headline && state.headlineMs > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold 54px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = state.headline === 'RAIN!' ? '#bfe1ff' : '#ffb347';
    ctx.fillText(state.headline, w / 2, 372);
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  // Best lap, small, bottom-left.
  plaque(ctx, 12, h - 52, 190, 40, 0.88);
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('BEST LAP', 24, h - 34);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(fmtTime(p.bestLapMs || SAVE.bestLapMs), 96, h - 33);
}

function drawWorldNumbers(ctx, state, tr) {
  const track = state.track;
  // Gap above MARLOWE.
  const marlowe = state.cars.find((c) => c.car.id === 'marlowe');
  if (marlowe && state.screen === 'play') {
    const mp = track.pointAt(marlowe.s);
    const msp = worldToScreen(tr, mp.x, mp.y);
    labelAbove(ctx, msp.x, msp.y - 26, `MARLOWE · P${marlowe.position} · ${fmtGap(state.gapAheadMs)}`, '#bfe1ff');
  }
  // Slipstream bonus BELOW the player while drafting (the gap label above
  // MARLOWE already occupies the space above the pack).
  const p = state.player;
  if (p.slipping && state.screen === 'play') {
    const pp = track.pointAt(p.s);
    const psp = worldToScreen(tr, pp.x, pp.y);
    labelAbove(ctx, psp.x, psp.y + 30, `SLIPSTREAM +${p.slipKmh}`, '#bfe1ff');
  }
  // No separate FERN label in the world: the three cars run bumper-to-
  // bumper here and every label slot is taken (MARLOWE above, SLIPSTREAM
  // below the player). The HUD top-left already carries "FERN +0.3s
  // CLOSING", and FERN's purple hatch is visible right behind the player.

  // Current corner name, painted on the infield grass near the corner.
  const corner = track.cornerAt(p.s);
  if (corner && state.screen === 'play') {
    const cp = track.pointAt(corner.s);
    const csp = worldToScreen(tr, cp.x, cp.y);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = 'rgba(251,243,221,0.9)';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${corner.id} — ${corner.name}`, csp.x, csp.y - 34);
    ctx.restore();
  }
}

function labelAbove(ctx, x, y, text, color) {
  ctx.save();
  ctx.font = `bold 13px ${FONT}`;
  const w = ctx.measureText(text).width + 14;
  x = Math.max(w / 2 + 4, Math.min(CANVAS_W - w / 2 - 4, x));
  y = Math.max(14, Math.min(CANVAS_H - 24, y));
  ctx.fillStyle = 'rgba(30,24,14,0.82)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 11, w, 20, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawRain(ctx, state, tr) {
  if (!state.rain.active) return;
  const track = state.track;
  const bandX = state.rain.bandX * tr.scale + tr.ox;
  // The rain front: a diagonal band sweeping the map.
  ctx.save();
  ctx.fillStyle = 'rgba(90,120,150,0.34)';
  ctx.beginPath();
  ctx.moveTo(bandX - 130, -20);
  ctx.lineTo(bandX + 60, -20);
  ctx.lineTo(bandX - 60, CANVAS_H + 20);
  ctx.lineTo(bandX - 250, CANVAS_H + 20);
  ctx.closePath();
  ctx.fill();
  // Rain streaks inside the band.
  ctx.strokeStyle = 'rgba(200,220,240,0.5)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 90; i += 1) {
    const x = bandX - 240 + ((i * 53) % 300);
    const y = (i * 97) % CANVAS_H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCountdown(ctx, state) {
  if (state.screen !== 'countdown') return;
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2 - 40;
  ctx.save();
  plaque(ctx, cx - 190, cy - 70, 380, 140, 0.95);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.falseStart ? 'FALSE START! +5s' : 'LIGHTS OUT IN', cx, cy - 30);
  for (let i = 0; i < 3; i += 1) {
    const lit = state.lights > i;
    ctx.fillStyle = lit ? '#ff3b2e' : 'rgba(255,59,46,0.22)';
    ctx.beginPath();
    ctx.arc(cx - 56 + i * 56, cy + 18, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCars(ctx, state, tr) {
  const track = state.track;
  // Slipstream cones first (behind the leaders being drafted).
  for (const car of state.cars) {
    const drafting = state.cars.some((o) => o !== car && o.slipping && Math.abs(o.s - car.s) < 40);
    if (drafting || car.car.id === 'marlowe') drawSlipstreamCone(ctx, tr, track, car);
  }
  // Cars, player last (on top).
  const ordered = state.cars.slice().sort((a, b) => (a === state.player ? 1 : 0) - (b === state.player ? 1 : 0));
  for (const car of ordered) {
    const p = track.pointAt(car.s);
    const sp = worldToScreen(tr, p.x, p.y);
    if (car.spray) drawSpray(ctx, tr, track, car);
    const heading = p.angle + Math.atan2(car.dSpeed || 0, Math.max(8, car.speedMs));
    drawCarShape(ctx, car.car, sp.x, sp.y, heading, tr.scale * 1.45);
    if (car === state.player) {
      // Player marker: small gold ring.
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 24 * tr.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// ---- Screens --------------------------------------------------------------

function drawPlay(ctx, state, backdrop) {
  ctx.drawImage(backdrop.canvas, 0, 0);
  const tr = backdrop.tr;
  drawCars(ctx, state, tr);
  drawWorldNumbers(ctx, state, tr);
  drawRain(ctx, state, tr);
  // Speed lines at the frame edges when fast.
  const speedKmh = state.player.speedMs * 3.6;
  if (speedKmh > 170 && state.screen === 'play') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    const n = Math.floor((speedKmh - 170) / 12);
    for (let i = 0; i < n; i += 1) {
      const y = ((i * 137 + Math.floor(state.timeMs / 16) * 3) % CANVAS_H);
      ctx.beginPath();
      ctx.moveTo(4, y);
      ctx.lineTo(4 + 26, y);
      ctx.moveTo(CANVAS_W - 4, y);
      ctx.lineTo(CANVAS_W - 30, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  drawHUD(ctx, state);
  drawCountdown(ctx, state);
}

function drawCarSelect(ctx, state, backdrop, selectedId) {
  ctx.drawImage(backdrop.canvas, 0, 0);
  ctx.fillStyle = 'rgba(20,26,10,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 46px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 10;
  ctx.fillText('PICK YOUR CAR', CANVAS_W / 2, 84);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('RIDE THE SLIPSTREAM — THE CLOSER, THE FASTER. SAVE YOUR TYRES FOR THE RAIN.', CANVAS_W / 2, 116);
  ctx.restore();
  const picks = CARS.slice(0, 3);
  const cardW = 330;
  const gap = 30;
  const totalW = cardW * 3 + gap * 2;
  const x0 = (CANVAS_W - totalW) / 2;
  const mechanics = {
    apex: 'WEDGE — TOP 252 · BURNS TYRES',
    grip: 'ROUND — GRIP 95 · HOLDS THE LINE',
    draft: 'LONGTAIL — SLIPSTREAM +22',
  };
  const bonuses = { apex: 'SET BONUS: +10 TOP SPEED', grip: 'SET BONUS: +15 GRIP', draft: 'SET BONUS: +8 SLIPSTREAM' };
  picks.forEach((car, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 150;
    const selected = car.id === selectedId;
    plaque(ctx, x, y, cardW, 420, selected ? 1 : 0.92);
    if (selected) {
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 3, cardW + 6, 426, 10);
      ctx.stroke();
    }
    drawCarShape(ctx, car, x + cardW / 2, y + 120, -Math.PI / 2, 3.4);
    ctx.fillStyle = '#fbf3dd';
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(car.name, x + cardW / 2, y + 210);
    ctx.fillStyle = '#e8c98a';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(mechanics[car.id], x + cardW / 2, y + 238);
    // Stat bars.
    const stats = [
      ['TOP SPEED', car.topKmh, 260, `${car.topKmh} km/h`],
      ['ACCEL', car.accel * 100, 100, `${Math.round(car.accel * 100)}`],
      ['GRIP', car.grip * 100, 100, `${Math.round(car.grip * 100)}`],
    ];
    stats.forEach(([label, val, max, text], si) => {
      const sy = y + 268 + si * 30;
      ctx.fillStyle = '#e8c98a';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 24, sy + 4);
      ctx.fillStyle = 'rgba(232,201,138,0.25)';
      ctx.fillRect(x + 110, sy - 6, 130, 10);
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(x + 110, sy - 6, 130 * (val / max), 10);
      ctx.fillStyle = '#fbf3dd';
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText(text, x + 250, sy + 4);
    });
    ctx.fillStyle = '#bfe1ff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(bonuses[car.id], x + cardW / 2, y + 368);
    if (selected) {
      ctx.fillStyle = '#ffb347';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText('TAKE IT — PRESS ENTER', x + cardW / 2, y + 400);
    }
  });
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('← → CHOOSE · ENTER TO RACE · LAP 2/3 · P2/8 · BEST 1:23.410 · NITRO 2 · TYRES 78%', CANVAS_W / 2, 620);
}

function drawFinish(ctx, state, backdrop) {
  ctx.drawImage(backdrop.canvas, 0, 0);
  ctx.fillStyle = 'rgba(20,26,10,0.5)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const L = state.ledger || FINISH;
  const px = CANVAS_W / 2 - 300;
  const py = 74;
  plaque(ctx, px, py, 600, 560, 0.97);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`FINISH — P${state.player.position}`, CANVAS_W / 2, py + 62);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(state.finished && state.player.position === 1 ? FINISH.cause : 'RACE COMPLETE', CANVAS_W / 2, py + 90);
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('RACE TIME', CANVAS_W / 2, py + 122);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText(fmtTime(L.raceTimeMs), CANVAS_W / 2, py + 182);
  const rows = [
    ['LAP 1', fmtTime(L.lapMs[0])],
    ['LAP 2 — BEST', fmtTime(L.lapMs[1])],
    ['LAP 3', fmtTime(L.lapMs[2])],
    ['BEST LAP', fmtTime(L.bestLapMs)],
    ['OVERTAKES', String(L.overtakes)],
    ['SLIPSTREAMS', String(L.slipstreams)],
    ['TOP SPEED', `${L.topSpeedKmh} km/h`],
    ['CLEAN SECTORS', `${L.cleanSectors} / 6`],
  ];
  let ry = py + 218;
  ctx.textAlign = 'left';
  for (const [label, val] of rows) {
    ctx.fillStyle = '#e8c98a';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(label, px + 60, ry);
    ctx.fillStyle = '#fbf3dd';
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(val, px + 540, ry);
    ctx.textAlign = 'left';
    ry += 28;
  }
  ctx.strokeStyle = 'rgba(217,164,65,0.6)';
  ctx.beginPath();
  ctx.moveTo(px + 60, ry + 2);
  ctx.lineTo(px + 540, ry + 2);
  ctx.stroke();
  ry += 30;
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('SCORE', px + 60, ry);
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(L.score), px + 540, ry + 8);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8c98a';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`WIN ${L.parts.win} + OVERTAKES ${L.parts.overtakes} + SLIPSTREAMS ${L.parts.slipstreams} + BEST LAP ${L.parts.bestLap} + CLEAN SECTORS ${L.parts.cleanSectors}`, CANVAS_W / 2, ry + 34);
  ctx.fillStyle = '#fbf3dd';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('PRESS R — RACE AGAIN', CANVAS_W / 2, py + 528);
}

// ---- Entry point ------------------------------------------------------------

let BACKDROP_CACHE = null;

export function createRenderer(track, seed) {
  if (!BACKDROP_CACHE) BACKDROP_CACHE = paintBackdrop(track, seed);
  return {
    backdrop: BACKDROP_CACHE,
    render(ctx, state, ui) {
      if (ui && ui.screen === 'cars') {
        drawCarSelect(ctx, state, BACKDROP_CACHE, (ui && ui.selectedCar) || 'draft');
        return;
      }
      if (state.screen === 'finish') {
        drawFinish(ctx, state, BACKDROP_CACHE);
        return;
      }
      drawPlay(ctx, state, BACKDROP_CACHE);
    },
  };
}
