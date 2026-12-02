// SHADE RUNNER — boot and the 60 fps loop.
//
// The loop is deliberately plain: read input, step the world, paint the
// world, every 1/60 s. No loading, no menu between the player and the sand:
// R restarts instantly from any screen, and the first frame answers the
// first keypress.

import { applyInput, newGame, restart, step } from './world.js';
import { paint } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { paintShot, readShotQuery } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  canvas.width = 1280;
  canvas.height = 800;
}

const input = createInput();
const audio = createAudio();
let state = newGame(7);
let paused = false;
let lastTime = 0;
let shotMode = false;

function announce(text) {
  if (status) status.textContent = text;
}

function bindInput() {
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    input.down(e.code);
    if (e.code === 'KeyM') audio.toggleMute();
  });
  window.addEventListener('keyup', (e) => input.up(e.code));
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    input.clickAt(x, 1280, (cx) => {
      // Clicking a pick card on the decision screen picks it.
      if (state.screen !== 'decision') return false;
      const w = 320;
      const gap = 28;
      const x0 = 640 - (3 * w + 2 * gap) / 2;
      for (let i = 0; i < 3; i++) {
        if (cx >= x0 + i * (w + gap) && cx <= x0 + i * (w + gap) + w) {
          input.keys.pick = i;
          return true;
        }
      }
      return false;
    });
  });
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  const keys = input.keys;

  if (keys.pause) {
    paused = !paused;
    announce(paused ? 'Paused. Press P to ride again.' : 'Riding again.');
  }
  if (keys.restart) {
    restart(state);
    paused = false;
    announce('A new run. Ride the shade, dash the sun.');
  }

  if (!paused) {
    const wasDashing = state.dashing;
    const wasSplash = state.splashCooldown;
    applyInput(state, keys, dt);
    if (state.dashing && !wasDashing) audio.dash();
    if (keys.splash && state.splashCooldown !== wasSplash) audio.splash();
    step(state, dt);
    if (state.screen === 'gameover' && !state.announced) {
      state.announced = true;
      audio.over();
      announce(`Game over. ${state.deathCause}. Final score ${state.score}. Press R to restart instantly.`);
    }
    if (state.devil.phase === 'HOWL' && state.devil.moveTime < dt) audio.devil();
  }
  input.endFrame();

  const opts = { shot: 'live', seed: state.seed, time: state.time, dusk: false };
  paint(ctx, state, opts);
  requestAnimationFrame(frame);
}

function boot() {
  fitCanvas();
  bindInput();
  const { shot } = readShotQuery(window.location.search);
  if (shot !== 'live') {
    // A staged screenshot: paint once, fixed, and stop. No loop, no clock.
    shotMode = true;
    paintShot(ctx, window.location.search);
    announce('Screenshot staged.');
    return;
  }
  announce('SHADE RUNNER. Ride the shade, dash the sun. SPACE holds a sun-dash, Q splashes, C plants a cactus, X jettisons sand.');
  requestAnimationFrame((now) => {
    lastTime = now;
    frame(now);
  });
}

boot();
