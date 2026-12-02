// INKLINE RALLY — input. Read every frame: keyboard + mouse. No latching
// outside this file; main.js polls readInput() once per frame.
import { KEYS } from './config.js';

const down = new Set();
let nitroEdge = false;
let pushEdge = false;
let restartEdge = false;
let pauseEdge = false;
let confirmEdge = false;
let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

function codeIn(list) {
  return list.some((c) => down.has(c));
}

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (KEYS.nitro.includes(e.code)) nitroEdge = true;
      if (KEYS.push.includes(e.code)) pushEdge = true;
      if (KEYS.restart.includes(e.code)) restartEdge = true;
      if (KEYS.pause.includes(e.code)) pauseEdge = true;
      if (e.code === 'Enter' || e.code === 'Space') confirmEdge = true;
    }
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  if (canvas) {
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
      mouse.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
      mouse.clicked = true;
    });
  }
}

// One snapshot per frame; edges are consumed here so a press fires once.
export function readInput() {
  const snap = {
    up: codeIn(KEYS.up),
    down: codeIn(KEYS.down),
    left: codeIn(KEYS.left),
    right: codeIn(KEYS.right),
    push: codeIn(KEYS.push),
    nitroEdge,
    confirmEdge,
    restart: restartEdge,
    pauseEdge,
    mouse: { ...mouse },
  };
  nitroEdge = false;
  confirmEdge = false;
  restartEdge = false;
  pauseEdge = false;
  mouse.clicked = false;
  return snap;
}

export function clearInput() {
  down.clear();
  nitroEdge = false;
  pushEdge = false;
  restartEdge = false;
  pauseEdge = false;
  confirmEdge = false;
}
