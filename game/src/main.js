// INKLINE RALLY — boot + 60 Hz loop + screens (cars -> countdown -> play -> finish).
import { CANVAS_W, CANVAS_H, CARS } from './config.js';
import { createWorld, step, EVENT_NITRO, EVENT_SCRAPE, EVENT_SECTOR, EVENT_FINISH } from './world.js';
import { createRenderer } from './render.js';
import { initInput, readInput } from './input.js';
import { unlockAudio, updateAudio, playNitro, playScrape, playSector, playOvertake, playLights, playGo, playFinish } from './audio.js';
import { stageShot } from './shots.js';

const SEED = 20261202;
const STEP = 1 / 60;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : SEED;

let state = createWorld(seed, 'draft');
let renderer = null;
const ui = { screen: 'cars', selectedCar: 'draft', selectedIndex: 2 };
let paused = false;
let lastLights = 0;
let lastPos = 8;

// Playtest hook: lets a headless-Chrome driver read the live state.
window.__game = {
  get state() { return state; },
  get ui() { return ui; },
  get paused() { return paused; },
};

function boot() {
  renderer = createRenderer(state.track, seed);
  initInput(canvas);
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  if (shotName) {
    const staged = stageShot(shotName, state, ui);
    if (staged) {
      state = staged.state;
      ui.screen = staged.uiScreen;
      renderer = createRenderer(state.track, seed);
    }
  }
  requestAnimationFrame(frame);
}

let lastT = 0;
let acc = 0;

function frame(t) {
  requestAnimationFrame(frame);
  if (!lastT) lastT = t;
  let dt = (t - lastT) / 1000;
  lastT = t;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    tick(STEP);
    acc -= STEP;
    steps += 1;
  }
  renderer.render(ctx, state, ui);
}

function tick(dt) {
  const input = readInput();
  if (input.pauseEdge) paused = !paused;
  if (paused) return;
  // Staged screenshots are frozen: the frame is the staged state, exactly.
  if (shotName) return;

  if (ui.screen === 'cars') {
    if (input.left) {
      ui.selectedIndex = (ui.selectedIndex + 2) % 3;
      ui.selectedCar = CARS[ui.selectedIndex].id;
    }
    if (input.right) {
      ui.selectedIndex = (ui.selectedIndex + 1) % 3;
      ui.selectedCar = CARS[ui.selectedIndex].id;
    }
    if (input.mouse.clicked) {
      // Click a card to pick it: cards span x0..x0+totalW, y 150..570.
      const cardW = 330;
      const gap = 30;
      const totalW = cardW * 3 + gap * 2;
      const x0 = (CANVAS_W - totalW) / 2;
      const mx = input.mouse.clickX;
      const my = input.mouse.clickY;
      if (my > 150 && my < 570) {
        for (let i = 0; i < 3; i += 1) {
          if (mx > x0 + i * (cardW + gap) && mx < x0 + i * (cardW + gap) + cardW) {
            ui.selectedIndex = i;
            ui.selectedCar = CARS[i].id;
          }
        }
      }
    }
    if (input.up || input.confirmEdge || input.mouse.clicked) {
      // Enter / Space / Up / click TAKE IT starts the race with the chosen car.
      if (input.up || input.confirmEdge) {
        state = createWorld(seed, ui.selectedCar);
        renderer = createRenderer(state.track, seed);
        ui.screen = 'play';
        lastLights = 0;
        lastPos = 8;
        playLights();
      }
    }
    return;
  }

  if (input.restart) {
    state = createWorld(seed, ui.selectedCar);
    renderer = createRenderer(state.track, seed);
    ui.screen = 'play';
    lastLights = 0;
    lastPos = 8;
    return;
  }

  const events = step(state, input, dt);
  if (state.screen === 'countdown' && state.lights !== lastLights) {
    lastLights = state.lights;
    if (state.lights <= 3) playLights();
    else playGo();
  }
  if (state.player.position < lastPos) {
    playOvertake();
  }
  lastPos = state.player.position;
  if (events & EVENT_NITRO) playNitro();
  if (events & EVENT_SCRAPE) playScrape();
  if (events & EVENT_SECTOR) playSector();
  if (events & EVENT_FINISH) playFinish();
  updateAudio(state);
}

boot();
