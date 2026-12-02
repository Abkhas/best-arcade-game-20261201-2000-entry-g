// SHADE RUNNER — every number the game is tuned by, in one place.
//
// The tuning is the design: the sun is the enemy, shade is the safe zone,
// and every resource pulls against the others. WATER drains in the sun and
// refills from cactus fruit; SAND is earned by sun-dashes and spent on
// cacti; the multiplier climbs the longer SABLE stays in the sun and resets
// the moment she reaches shade.

export const VIEW = { width: 1280, height: 800 };

// The one save state every screenshot shares (WAVE 9, HIGH NOON).
export const SAVE = {
  wave: 9,
  wavesTotal: 12,
  score: 128400,
  best: 128400,
  runs: 31,
  lives: 3,
  sand: 8,
  water: 72, // percent
  timerSeconds: 65, // 1:05 — wave ends
  nextWaveSeconds: 4,
  sunDegrees: 98,
  bossHp: 6,
  bossHpMax: 8,
  multiplier: 8,
  sunDashGain: 1200,
  scorpionDistanceM: 8,
  jettisonSeconds: 8,
};

// The twelve named waves. Each wave is a different pattern, not a number.
export const WAVES = [
  { name: 'FIRST LIGHT', note: 'long shadows, calm sand' },
  { name: 'HEAT HAZE', note: 'scorpions arrive' },
  { name: 'THE DEVIL', note: 'boss: THE DUST DEVIL' },
  { name: 'SANDSTORM', note: 'wind shoves the board' },
  { name: 'THE WALL', note: 'a wall of dunes' },
  { name: 'MIRAGE', note: 'false shade' },
  { name: 'WHITEOUT', note: 'sand and shade pour down' },
  { name: 'THE DEVIL RETURNS', note: 'boss, faster' },
  { name: 'HIGH NOON', note: 'sun at its peak, shade narrowest' },
  { name: 'SCORPION NEST', note: 'scorpions pour out' },
  { name: 'THE LONG SHADE', note: 'long shade, longest dashes' },
  { name: 'SUNSET', note: 'sun drops, shadows stretch' },
];

// The boss's three moves, in order, each with its cost and its answer.
export const DEVIL_MOVES = [
  { name: 'SPIN', text: 'dust wall — dash window', cost: 'dash through', answer: 'SPACE' },
  { name: 'SCOUR', text: 'sweeps the dune, buries shade', cost: 'find new shade', answer: 'ride to shade' },
  { name: 'HOWL', text: 'sucks everything in', cost: 'SPLASH or die', answer: 'Q' },
];

// The three spend decisions on the cover, each with its key, cost and trade.
export const DECISIONS = [
  { key: 'SPACE', name: 'SUN-DASH', cost: 'HOLD in the sun', effect: 'multiplier climbs to ×16 · WATER −2/s', risk: 'shade is safe — but the multiplier resets' },
  { key: 'Q', name: 'SPLASH', cost: '2 WATER', effect: 'cools the sand ahead — a shady lane for 5 s', risk: 'water is also life' },
  { key: 'C', name: 'PLANT CACTUS', cost: '3 SAND', effect: 'new cactus grows shade + drops 12 SAND next wave', risk: 'score now vs harvest later' },
];

// The sacrifice: jettison sand or lose the board (a life).
export const JETTISON = {
  key: 'X', name: 'JETTISON', cost: 5,
  text: 'DUMP 5 SAND OR LOSE THE BOARD',
  seconds: 8,
};

// The three pick-1-of-3 cards between waves (shot 2).
export const PICKS = [
  { name: 'LONGER BOARD', cost: 'FREE', effect: '+40% board — longer dashes, steadier in wind', bonus: 'SET BONUS: +2 SAND per sun-dash' },
  { name: '+1 WATER', cost: 'FREE', effect: 'carry one more waterskin — WATER cap 100%', bonus: 'SET BONUS: fruit refills +2' },
  { name: 'FASTER DASH', cost: 'FREE', effect: 'dash charges twice as fast in the sun', bonus: 'SET BONUS: multiplier holds 3 s in shade' },
];

// The game-over proof. Every line is a count times a value, and the lines
// add up to exactly the final score: 128,400.
export const PROOF = [
  { label: 'SUN-DASHES', count: 36, value: 1200, total: 43200 },
  { label: 'CACTUS PLANTED', count: 9, value: 3600, total: 32400 },
  { label: 'BOSS SLAIN: THE DUST DEVIL', count: 1, value: 28000, total: 28000 },
  { label: 'MAX MULTIPLIER ×8 BONUS', count: 1, value: 12800, total: 12800 },
  { label: 'WATER DRUNK', count: 15, value: 400, total: 6000 },
  { label: 'SCORPIONS DODGED', count: 20, value: 300, total: 6000 },
];
export const PROOF_TOTAL = PROOF.reduce((sum, row) => sum + row.total, 0); // 128,400

// Player tuning.
export const PLAYER = {
  startX: 300,
  startY: 560,
  speed: 340, // px/s across the sand
  dashSpeed: 780,
  dashChargePerSecond: 2, // multiplier points per second held in the sun
  maxMultiplier: 16,
  waterDrainPerSecond: 2, // while charging in the sun
  splashCost: 2,
  splashCooldownSeconds: 5,
  plantCost: 3,
  jettisonCost: 5,
  faintSeconds: 3, // WATER 0% = faint, vulnerable, not game over
};

// The world the shots stage: dune bands, cacti, rocks, bones, oasis, birds.
export const WORLD = {
  horizonY: 300,
  groundY: 330,
  sunX: 1080,
  sunY: 120,
  sunRadius: 74,
  devilX: 1010,
  devilY: 330,
  devilRadius: 150,
  sableX: 470,
  sableY: 560,
  scorpionCount: 5,
};
