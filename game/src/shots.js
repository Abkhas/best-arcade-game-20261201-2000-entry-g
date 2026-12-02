// SHADE RUNNER — staging the four screenshots.
//
// A shot is a URL, not a special build: ?shot=cover|decision|gameover|
// dustdevil&seed=91 paints one fixed frame of the staged save state and
// stops. The frame is a pure function of the seed and the shot name, so two
// renders of the same shot are byte-identical (cover-freeze), and the live
// game paints the same code path with a running clock.
//
//   ?shot=cover&seed=91      live play, WAVE 9 HIGH NOON
//   ?shot=decision&seed=91   WAVE CLEAR — PICK 1 OF 3
//   ?shot=gameover&seed=91   GAME OVER — SUNSTROKE + proof
//   ?shot=dustdevil&seed=91  boss fight at DUSK, world changed

import { stageSaveState } from './world.js';
import { paint } from './render.js';

export const SHOTS = {
  cover: { file: '01-cover.jpg', query: '?shot=cover&seed=91' },
  decision: { file: '02-decision.jpg', query: '?shot=decision&seed=91' },
  gameover: { file: '03-gameover.jpg', query: '?shot=gameover&seed=91' },
  dustdevil: { file: '04-dustdevil.jpg', query: '?shot=dustdevil&seed=91' },
};

export function readShotQuery(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot') || 'live';
  const seed = Number(params.get('seed') || '91');
  return { shot, seed: Number.isFinite(seed) ? seed : 91 };
}

// Paint one staged shot, once, and say when it is ready. The state is the
// canonical save state, tuned per shot: the decision screen opens the pick
// cards, the game-over screen ends the run with its cause, the dust-devil
// screen puts the boss in its HOWL phase.
export function paintShot(ctx, search) {
  const { shot, seed } = readShotQuery(search);
  const state = stageSaveState(seed);
  const opts = { shot, seed, time: 0, dusk: false };
  if (shot === 'decision') {
    state.screen = 'decision';
    state.decision = true;
    state.nextWaveIn = 4;
  } else if (shot === 'gameover') {
    state.screen = 'gameover';
    state.dead = true;
    state.deathCause = 'SUNSTROKE — YOU RODE TOO LONG IN THE SUN';
  } else if (shot === 'dustdevil') {
    state.devil.move = 2;
    state.devil.phase = 'HOWL';
    state.devil.moveTime = 1.4;
    state.devil.hp = 6;
    state.jettisonOffered = true;
    state.jettisonTimer = 8;
    opts.dusk = true;
  }
  paint(ctx, state, opts);
  // The screenshot harness waits for this flag before capturing.
  window.__shotReady = true;
  window.__shotName = shot;
  return state;
}
