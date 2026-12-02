[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Abkhas/best-arcade-game-20261201-2000-entry-g/rank.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Abkhas/best-arcade-game-20261201-2000-entry-g/reward.svg)](https://make.fun/competitions/best-arcade-game-20261201-2000)

# SHADE RUNNER

SABLE rides a sandboard across a white-hot noon desert. The sun is the
enemy and shade is the safe zone: hold **SPACE** in the sun to charge a
sun-dash — the multiplier climbs toward ×16 while WATER drains — and
release to dash across the burning sand and bank it. Reach shade and the
multiplier resets. **Q** splashes 2 WATER to cool the sand ahead into a
shady lane for 5 seconds. **C** plants a cactus for 3 SAND: shade now,
12 SAND dropped next wave. When THE DUST DEVIL howls, **[X] jettison 5
SAND or lose the board** — 8 seconds to decide.

Between waves, pick 1 of 3: LONGER BOARD, +1 WATER, or FASTER DASH, each
with a set bonus. Twelve named waves, from FIRST LIGHT to SUNSET. The
devil cycles SPIN → SCOUR → HOWL, and scorpions burrow in from the
north-west — a sting at arm's length costs a life. WATER at 0% means
fainting in the sun; charging with no water left means sunstroke.

**One rule:** RIDE THE SHADE — DASH THE SUN. THE LONGER IN THE SUN, THE
BRIGHTER THE SCORE.

## Controls

| Key | Action |
| --- | ------ |
| ← / → or A / D | Ride left / right |
| SPACE (hold, release) | Charge a sun-dash in the sun, release to dash |
| Q | SPLASH — 2 WATER, cools the sand ahead for 5 s |
| C | PLANT CACTUS — 3 SAND, shade now + 12 SAND next wave |
| X | JETTISON — dump 5 SAND when the devil demands it |
| P | Pause |
| R | Instant restart |
| 1 / 2 / 3 or click | Pick a card between waves |
| M | Mute |

## The run in the screenshots

WAVE 9 HIGH NOON — SCORE 128,400 · BEST 128,400 · RUNS 31 · LIVES 3 ·
SAND 8 · WATER 72% · boss HP 6/8 · multiplier ×8. The game-over proof
adds up to the final score: 36 sun-dashes × 1,200 + 9 cacti × 3,600 +
the Dust Devil slain 28,000 + ×8 bonus 12,800 + 15 waters drunk × 400 +
20 scorpions dodged × 300 = 128,400.

## Play it

```sh
node serve.ts   # http://localhost:8084
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's vendored `buildDossier`.
