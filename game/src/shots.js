// INKLINE RALLY — screenshot staging. Each shot plays the real rules from a
// fresh world and freezes one exact moment: the same seed always gives the
// same frame. Called with ?shot=cover|cars|finish|rain&seed=N.
import { createWorld, canonicalCoverState, canonicalFinishState, canonicalRainState } from './world.js';

// Paint twice (backdrop + dynamic layer settle), then signal readiness.
export function stageShot(name, state, ui) {
  if (name === 'cover') {
    const staged = canonicalCoverState(20261202);
    window.__shotReady = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { window.__shotReady = true; });
    });
    return { state: staged, uiScreen: 'play' };
  }
  if (name === 'cars') {
    const fresh = createWorld(20261202, 'draft');
    window.__shotReady = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { window.__shotReady = true; });
    });
    return { state: fresh, uiScreen: 'cars' };
  }
  if (name === 'finish') {
    const staged = canonicalFinishState(20261202);
    window.__shotReady = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { window.__shotReady = true; });
    });
    return { state: staged, uiScreen: 'play' };
  }
  if (name === 'rain') {
    const staged = canonicalRainState(20261202);
    window.__shotReady = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { window.__shotReady = true; });
    });
    return { state: staged, uiScreen: 'play' };
  }
  return null;
}
