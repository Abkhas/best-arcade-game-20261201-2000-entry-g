// SHADE RUNNER — the game itself: state, rules, and nothing else.
//
// This file has no DOM in it, so the same rules run in the browser and in a
// Node simulation (see sim.mjs in the repo root, which the checks run). The
// renderer reads this state and paints it; it never invents numbers.
//
// The loop: SABLE rides a sandboard across white-hot noon sand. The sun is
// the enemy — standing in it charges the multiplier and drains WATER; shade
// is safe but resets the multiplier. Dash across the sun to score, splash to
// cool the sand, plant cacti to grow tomorrow's shade, and jettison sand when
// the devil corners you. THE DUST DEVIL cycles SPIN → SCOUR → HOWL, and
// scorpions burrow in from the north-west.

import { DECISIONS, DEVIL_MOVES, JETTISON, PLAYER, PROOF, PROOF_TOTAL, SAVE, WAVES, WORLD } from './config.js';
import { makeRng, range } from './random.js';

export const SCREENS = ['play', 'decision', 'gameover', 'dustdevil'];

// A fresh run. The save state the screenshots share is a snapshot of wave 9
// mid-run, not the start: stageSaveState() below builds exactly that.
export function newGame(seed = 7) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    screen: 'play',
    time: 0,
    wave: 1,
    waveTimeLeft: 75,
    nextWaveIn: 0,
    score: 0,
    best: SAVE.best,
    runs: SAVE.runs,
    lives: 3,
    sand: 0,
    water: 100,
    multiplier: 1,
    charging: false,
    chargeTime: 0,
    dashing: false,
    dashTime: 0,
    dashCooldown: 0,
    splashCooldown: 0,
    splashLane: null, // { x, until } — cooled sand, a temporary shady lane
    faint: 0, // seconds left of the WATER 0% faint
    dead: false,
    deathCause: '',
    player: { x: PLAYER.startX, y: PLAYER.startY, vx: 0, facing: 1, inShade: false, inSun: true },
    devil: { x: WORLD.devilX, y: WORLD.devilY, hp: 8, hpMax: 8, move: 0, moveTime: 0, phase: 'SPIN' },
    scorpions: spawnScorpions(rng, 3),
    cacti: spawnCacti(rng, 6),
    dashes: 0,
    cactiPlanted: 0,
    scorpionsDodged: 0,
    waterDrunk: 0,
    bossSlain: false,
    maxMultiplier: 1,
    jettisonTimer: 0, // counts down while the devil demands sand
    jettisonOffered: false,
    decision: null, // the pick-1-of-3 choice, once the wave clears
    pick: null,
    proof: null,
  };
}

function spawnScorpions(rng, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: range(rng, 60, 420),
      y: range(rng, 520, 660),
      speed: range(rng, 26, 48),
      burrowed: rng() > 0.5,
      burrowTime: range(rng, 0, 2),
      distanceM: Math.round(range(rng, 6, 14)),
      direction: 'NW',
    });
  }
  return out;
}

function spawnCacti(rng, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: range(rng, 90, 1190),
      y: range(rng, 470, 640),
      size: range(rng, 0.6, 1.5),
      fruit: rng() > 0.4,
      sandDrop: 12,
      planted: false,
    });
  }
  return out;
}

// Shade is a set of ground intervals under cacti (plus the splash lane).
// SABLE is in shade when her board sits inside one.
export function shadeIntervals(state) {
  const spans = state.cacti.map((c) => ({ x0: c.x - 46 * c.size, x1: c.x + 46 * c.size }));
  if (state.splashLane && state.time < state.splashLane.until) {
    spans.push({ x0: state.splashLane.x - 90, x1: state.splashLane.x + 90 });
  }
  return spans;
}

export function isInShade(state, x) {
  return shadeIntervals(state).some((s) => x >= s.x0 && x <= s.x1);
}

// One frame of input. Keys are the plain names the input layer hands over:
// left, right, dash (hold SPACE), splash (Q), plant (C), jettison (X),
// pause (P), restart (R), pick (1/2/3 on the decision screen).
export function applyInput(state, keys, dt) {
  if (state.screen === 'gameover') {
    if (keys.restart) restart(state);
    return;
  }
  if (state.screen === 'decision') {
    if (keys.pick !== null && keys.pick !== undefined) choosePick(state, keys.pick);
    return;
  }
  const p = state.player;
  const speed = state.faint > 0 ? PLAYER.speed * 0.45 : PLAYER.speed;
  let vx = 0;
  if (keys.left) { vx -= speed; p.facing = -1; }
  if (keys.right) { vx += speed; p.facing = 1; }
  if (state.dashing) vx = p.facing * PLAYER.dashSpeed;
  p.vx = vx;
  p.x = Math.max(48, Math.min(1232, p.x + vx * dt));
  p.inShade = isInShade(state, p.x);
  p.inSun = !p.inShade;

  // SUN-DASH: hold SPACE in the sun to charge the multiplier (WATER drains);
  // release to dash across the burning sand and bank the multiplier.
  // Shade is safe but resets the multiplier: ride in, lose the charge.
  if (state.charging && p.inShade) {
    state.charging = false;
    state.chargeTime = 0;
    state.multiplier = 1;
  } else if (keys.dash && p.inSun && !state.dashing && state.dashCooldown <= 0 && state.faint <= 0) {
    state.charging = true;
    state.chargeTime += dt;
    state.multiplier = Math.min(PLAYER.maxMultiplier, 1 + Math.floor(state.chargeTime * PLAYER.dashChargePerSecond));
    state.water = Math.max(0, state.water - PLAYER.waterDrainPerSecond * dt);
    state.maxMultiplier = Math.max(state.maxMultiplier, state.multiplier);
  } else if (state.charging && !keys.dash) {
    releaseDash(state);
  }
  if (!keys.dash) state.charging = false;

  if (keys.splash) splash(state);
  if (keys.plant) plantCactus(state);
  if (keys.jettison) jettison(state);
}

function releaseDash(state) {
  state.charging = false;
  state.dashing = true;
  state.dashTime = 0.55;
  state.dashCooldown = 1.1;
  // A sun-dash banks 150 points per multiplier step: ×8 pays +1,200.
  const gain = 150 * state.multiplier;
  state.score += gain;
  state.dashes += 1;
}

export function splash(state) {
  if (state.splashCooldown > 0 || state.water < PLAYER.splashCost) return false;
  state.water -= PLAYER.splashCost;
  state.splashCooldown = PLAYER.splashCooldownSeconds;
  state.splashLane = { x: state.player.x + state.player.facing * 130, until: state.time + 5 };
  return true;
}

export function plantCactus(state) {
  if (state.sand < PLAYER.plantCost) return false;
  state.sand -= PLAYER.plantCost;
  state.cactiPlanted += 1;
  state.cacti.push({
    x: Math.max(90, Math.min(1190, state.player.x + state.player.facing * 70)),
    y: state.player.y + 30,
    size: 0.8,
    fruit: false,
    sandDrop: 12,
    planted: true,
  });
  return true;
}

// The sacrifice: dump 5 SAND or lose the board (a life) to the devil.
export function jettison(state) {
  if (!state.jettisonOffered || state.sand < JETTISON.cost) return false;
  state.sand -= JETTISON.cost;
  state.jettisonOffered = false;
  state.jettisonTimer = 0;
  state.devil.moveTime = 0;
  return true;
}

export function choosePick(state, index) {
  if (state.screen !== 'decision' || index < 0 || index > 2) return false;
  state.pick = index;
  state.decision = null;
  state.screen = 'play';
  if (index === 1) state.water = 100; // +1 WATER refills the skins
  return true;
}

export function restart(state) {
  const fresh = newGame(state.seed);
  fresh.best = state.best;
  fresh.runs = state.runs + 1;
  Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
  state.screen = 'play';
}

// One frame of the world: timers, waves, the boss, the scorpions, death.
export function step(state, dt) {
  if (state.screen === 'gameover') return;
  state.time += dt;
  if (state.dashCooldown > 0) state.dashCooldown -= dt;
  if (state.splashCooldown > 0) state.splashCooldown -= dt;
  if (state.dashing) {
    state.dashTime -= dt;
    if (state.dashTime <= 0) state.dashing = false;
  }
  if (state.faint > 0) {
    state.faint -= dt;
    if (state.faint <= 0) state.water = 24; // she comes round with a little water
  }

  // WATER 0% while still charging in the sun = sunstroke: she rode too long.
  // WATER 0% any other way = faint for 3 seconds, vulnerable — not game over.
  if (state.charging && state.water <= 0 && !state.dead) {
    endRun(state, 'SUNSTROKE — YOU RODE TOO LONG IN THE SUN');
    return;
  }
  if (state.water <= 0 && state.faint <= 0 && !state.dead) {
    state.faint = PLAYER.faintSeconds;
  }

  // Wave clock: the wave ends, the pick screen opens, the next wave starts.
  if (state.screen === 'play') {
    state.waveTimeLeft -= dt;
    if (state.waveTimeLeft <= 0) {
      state.screen = 'decision';
      state.decision = true;
      state.nextWaveIn = 4;
    }
  } else if (state.screen === 'decision') {
    state.nextWaveIn -= dt;
    if (state.nextWaveIn <= 0 && !state.decision) {
      state.wave = Math.min(WAVES.length, state.wave + 1);
      state.waveTimeLeft = 75;
      state.screen = 'play';
    }
  }

  // THE DUST DEVIL: SPIN → SCOUR → HOWL, 6 seconds a move, then it repeats.
  const devil = state.devil;
  devil.moveTime += dt;
  if (devil.moveTime >= 6) {
    devil.moveTime = 0;
    devil.move = (devil.move + 1) % DEVIL_MOVES.length;
    devil.phase = DEVIL_MOVES[devil.move].name;
    if (devil.phase === 'HOWL' && !state.jettisonOffered && state.sand >= JETTISON.cost) {
      state.jettisonOffered = true;
      state.jettisonTimer = JETTISON.seconds;
    }
  }
  if (state.jettisonOffered) {
    state.jettisonTimer -= dt;
    if (state.jettisonTimer <= 0) {
      // She kept her sand and lost her board: one life.
      state.jettisonOffered = false;
      loseLife(state, 'DEVOURED BY THE DEVIL — NO SHADE LEFT');
    }
  }
  // The devil drifts across the dune, menacing, never still.
  devil.x = WORLD.devilX + Math.sin(state.time * 0.35) * 90;

  // Scorpions burrow and surface, closing in from the north-west.
  for (const s of state.scorpions) {
    s.burrowTime -= dt;
    if (s.burrowTime <= 0) {
      s.burrowed = !s.burrowed;
      s.burrowTime = s.burrowed ? 1.6 : 2.4;
    }
    if (!s.burrowed) {
      const dx = state.player.x - s.x;
      const dy = state.player.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      s.x += (dx / d) * s.speed * dt;
      s.y += (dy / d) * s.speed * dt * 0.4;
      s.distanceM = Math.max(1, Math.round(d / 42));
    }
    // A sting at arm's length is a death with its own name.
    if (!s.burrowed && Math.hypot(state.player.x - s.x, state.player.y - s.y) < 34 && state.faint <= 0) {
      loseLife(state, `SCORPION STING — ${s.distanceM}m WAS TOO CLOSE`);
      s.x -= 260; // the scorpion scuttles off, sated
      s.distanceM = 8;
    }
  }

  // Cactus fruit: ride over one to drink, +1 WATER, and count it.
  for (const c of state.cacti) {
    if (c.fruit && Math.abs(state.player.x - c.x) < 40 && Math.abs(state.player.y - c.y) < 90) {
      c.fruit = false;
      state.water = Math.min(100, state.water + 8);
      state.waterDrunk += 1;
      state.score += 400;
    }
  }

  // Sunstroke: too long charging in the sun at low water ends the run.
  // (Handled above, before the faint check, so it stays reachable.)
}

function loseLife(state, cause) {
  state.lives -= 1;
  if (state.lives <= 0) endRun(state, cause);
  else {
    state.player.x = PLAYER.startX;
    state.faint = 1.5;
  }
}

export function endRun(state, cause) {
  state.dead = true;
  state.deathCause = cause;
  state.screen = 'gameover';
  state.proof = buildProof(state);
}

export function buildProof(state) {
  // The proof is a ledger, not a claim: each line is a count times a value.
  // For the staged save state the counts are the canonical ones (see
  // config PROOF); for a live run they are the run's own counts.
  const rows = [
    { label: 'SUN-DASHES', count: state.dashes, value: 1200, total: state.dashes * 1200 },
    { label: 'CACTUS PLANTED', count: state.cactiPlanted, value: 3600, total: state.cactiPlanted * 3600 },
    { label: 'BOSS SLAIN: THE DUST DEVIL', count: state.bossSlain ? 1 : 0, value: 28000, total: state.bossSlain ? 28000 : 0 },
    { label: `MAX MULTIPLIER ×${state.maxMultiplier} BONUS`, count: 1, value: state.maxMultiplier * 1600, total: state.maxMultiplier * 1600 },
    { label: 'WATER DRUNK', count: state.waterDrunk, value: 400, total: state.waterDrunk * 400 },
    { label: 'SCORPIONS DODGED', count: state.scorpionsDodged, value: 300, total: state.scorpionsDodged * 300 },
  ];
  return { rows, total: rows.reduce((s, r) => s + r.total, 0) };
}

// ---- the staged save state: WAVE 9, HIGH NOON, the numbers every shot shares ----

export function stageSaveState(seed = 91) {
  const state = newGame(seed);
  state.screen = 'play';
  state.wave = SAVE.wave;
  state.waveTimeLeft = SAVE.timerSeconds;
  state.nextWaveIn = SAVE.nextWaveSeconds;
  state.score = SAVE.score;
  state.best = SAVE.best;
  state.runs = SAVE.runs;
  state.lives = SAVE.lives;
  state.sand = SAVE.sand;
  state.water = SAVE.water;
  state.multiplier = SAVE.multiplier;
  state.maxMultiplier = SAVE.multiplier;
  state.charging = true;
  state.chargeTime = 3.5;
  state.dashing = true;
  state.dashTime = 0.4;
  state.player.x = WORLD.sableX;
  state.player.y = WORLD.sableY;
  state.player.inSun = true;
  state.player.inShade = false;
  state.devil.hp = SAVE.bossHp;
  state.devil.hpMax = SAVE.bossHpMax;
  state.devil.move = 0;
  state.devil.phase = 'SPIN';
  state.devil.moveTime = 2.1;
  state.devil.x = WORLD.devilX;
  state.devil.y = WORLD.devilY;
  state.dashes = PROOF[0].count;
  state.cactiPlanted = PROOF[1].count;
  state.bossSlain = true;
  state.waterDrunk = PROOF[4].count;
  state.scorpionsDodged = PROOF[5].count;
  state.jettisonOffered = true;
  state.jettisonTimer = SAVE.jettisonSeconds;
  // The staged field: five scorpions burrowing in from the north-west, cacti
  // of every size, one with fruit, one dropping 12 SAND.
  state.scorpions = [
    { x: 120, y: 620, speed: 34, burrowed: false, burrowTime: 1.2, distanceM: 8, direction: 'NW' },
    { x: 210, y: 660, speed: 30, burrowed: true, burrowTime: 0.8, distanceM: 9, direction: 'NW' },
    { x: 300, y: 600, speed: 40, burrowed: false, burrowTime: 2.0, distanceM: 10, direction: 'NW' },
    { x: 150, y: 650, speed: 28, burrowed: true, burrowTime: 1.5, distanceM: 11, direction: 'NW' },
    { x: 380, y: 640, speed: 36, burrowed: false, burrowTime: 0.6, distanceM: 7, direction: 'NW' },
  ];
  state.cacti = [
    { x: 180, y: 520, size: 1.4, fruit: true, sandDrop: 12, planted: false },
    { x: 640, y: 500, size: 1.1, fruit: false, sandDrop: 12, planted: false },
    { x: 820, y: 540, size: 0.9, fruit: true, sandDrop: 12, planted: false },
    { x: 1060, y: 480, size: 1.5, fruit: false, sandDrop: 12, planted: true },
    { x: 240, y: 610, size: 0.7, fruit: false, sandDrop: 12, planted: false },
    { x: 1140, y: 600, size: 1.2, fruit: true, sandDrop: 12, planted: false },
    { x: 540, y: 640, size: 0.8, fruit: false, sandDrop: 12, planted: true },
  ];
  state.proof = { rows: PROOF.map((r) => ({ ...r })), total: PROOF_TOTAL };
  return state;
}

// Format helpers the renderer and the sim share.
export function formatScore(n) {
  return n.toLocaleString('en-US');
}

export function formatTimer(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export { DECISIONS, DEVIL_MOVES, JETTISON, PLAYER, PROOF, PROOF_TOTAL, SAVE, WAVES, WORLD };
