// SHADE RUNNER — the painting. This file draws and nothing else.
//
// The look is noon in a white-hot desert: blinding white sand, blue sky, a
// hard sun, and dark-green shade pools under every cactus. Everything is
// painted with gradients, layered dune ridges and seeded speckles — no flat
// vector shapes, no pasted art. The same paint functions draw the live game
// and the four staged shots; shots pass a fixed seed and a fixed time, so a
// shot renders byte-identical every time.
//
// Layout (1280×800), one skin of sun-bleached wood + sand + parchment:
//   score top-right, inside the sun disc · lives bottom-left (waterskins)
//   wave timeline horizontal across the top · boss-next strip vertical right
//   three decision cards horizontal along the bottom · goal placard top-left
//   the middle of the frame is the world: nothing but numbers ON objects
//   and one "SUN-DASH! +1,200" where the dash happens.

import { DECISIONS, DEVIL_MOVES, JETTISON, PICKS, PROOF, PROOF_TOTAL, SAVE, WAVES } from './config.js';
import { formatScore, formatTimer, shadeIntervals } from './world.js';
import { makeRng, range } from './random.js';

export const W = 1280;
export const H = 800;

const SERIF = '"Georgia", "Noto Serif", "DejaVu Serif", serif';
const SANS = '"Noto Sans", "DejaVu Sans", sans-serif';

// Palettes: high noon, and the dusk the boss shot changes the world to.
export const NOON = {
  skyTop: '#6fb7ee', skyMid: '#a8dcf5', skyLow: '#ffe9b0',
  sunCore: '#fff3a0', sunMid: '#ffd23e', sunRim: '#ff9d00',
  sandFar: '#f2dfae', sandMid: '#eed49b', sandNear: '#f7e8c3',
  duneLine: '#d9b878', shade: '#1f5c33', shadeSoft: 'rgba(31,92,51,0.55)',
  cactus: '#2e7d32', cactusLight: '#57a639', cactusDark: '#174d20',
  devil: '#8a5a2b', devilDark: '#5d3a17', dust: '#c9a06a',
  rock: '#9a8a72', bone: '#efe6cf', scorpion: '#4a2c14',
  wood: '#b98a4e', woodDark: '#8a5a2b', parchment: '#f3e2b8', ink: '#3a2410',
  accent: '#ff7a00', danger: '#c22e12', water: '#1f7fd0',
};
export const DUSK = {
  skyTop: '#5a3a6e', skyMid: '#e85d3c', skyLow: '#ffb347',
  sunCore: '#ffe9a8', sunMid: '#ff9d2e', sunRim: '#e85d1e',
  sandFar: '#d99a5e', sandMid: '#e8a56a', sandNear: '#f0b878',
  duneLine: '#a86a3a', shade: '#3d1e4d', shadeSoft: 'rgba(61,30,77,0.6)',
  cactus: '#2a5c2e', cactusLight: '#4d8a44', cactusDark: '#142f16',
  devil: '#7a3a1e', devilDark: '#4a1e0c', dust: '#b97a4a',
  rock: '#7a5a48', bone: '#d8c8a8', scorpion: '#3a1c0e',
  wood: '#a87a42', woodDark: '#6e4520', parchment: '#e8d0a0', ink: '#2e1a08',
  accent: '#ff8a2a', danger: '#b02010', water: '#2a6fb0',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align = 'center', baseline = 'middle') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function outlinedText(ctx, s, x, y, font, color, outline, width = 4) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = width;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---- the world ----

function paintSky(ctx, pal, t, rng) {
  const g = ctx.createLinearGradient(0, 0, 0, 330);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 330);
  // Heat haze: pale wavy bands just above the horizon.
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 5; i++) {
    const y = 262 + i * 9;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = y + Math.sin(x * 0.02 + i * 1.7 + t * 0.6) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.restore();
  // Vultures circling, high and far.
  ctx.strokeStyle = 'rgba(40,30,20,0.75)';
  ctx.lineWidth = 2.5;
  const birds = [[240, 90, 26], [330, 130, 20], [700, 70, 24], [880, 150, 18]];
  for (const [bx, by, s] of birds) {
    const flap = Math.sin(t * 1.3 + bx) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - s, by + flap);
    ctx.quadraticCurveTo(bx - s * 0.4, by - 7, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.4, by - 7, bx + s, by + flap);
    ctx.stroke();
  }
}

function paintSun(ctx, pal, x, y, r) {
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.4);
  glow.addColorStop(0, 'rgba(255,210,62,0.5)');
  glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5);
  // Short hard rays, noon-straight.
  ctx.strokeStyle = pal.sunMid;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8));
    ctx.lineTo(x + Math.cos(a) * (r + 26), y + Math.sin(a) * (r + 26));
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, pal.sunCore);
  g.addColorStop(0.6, pal.sunMid);
  g.addColorStop(1, pal.sunRim);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function paintDunes(ctx, pal, rng, dusk) {
  // Three ridges, far to near, each a painted gradient with a light crest.
  const ridges = [
    { y: 330, amp: 26, fill: pal.sandFar, crest: 'rgba(255,255,255,0.55)' },
    { y: 430, amp: 34, fill: pal.sandMid, crest: 'rgba(255,244,200,0.5)' },
    { y: 560, amp: 40, fill: pal.sandNear, crest: 'rgba(255,255,255,0.4)' },
  ];
  const seeds = [3, 11, 23];
  ridges.forEach((ridge, ri) => {
    const r2 = makeRng(seeds[ri]);
    const pts = [];
    for (let x = 0; x <= W; x += 64) pts.push([x, ridge.y + (r2() - 0.5) * ridge.amp]);
    const g = ctx.createLinearGradient(0, ridge.y - ridge.amp, 0, ridge.y + 260);
    g.addColorStop(0, ridge.fill);
    g.addColorStop(1, pal.sandNear);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i];
      const [qx, qy] = pts[i - 1];
      ctx.quadraticCurveTo((qx + px) / 2, (qy + py) / 2 - 14, px, py);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // Crest highlight, a pale line the sun catches.
    ctx.strokeStyle = ridge.crest;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i];
      const [qx, qy] = pts[i - 1];
      ctx.quadraticCurveTo((qx + px) / 2, (qy + py) / 2 - 14, px, py);
    }
    ctx.stroke();
  });
  // Sand speckles: hundreds of seeded grains, denser near the board.
  for (let i = 0; i < 700; i++) {
    const x = rng() * W;
    const y = 340 + rng() * 450;
    const a = 0.05 + rng() * 0.16;
    ctx.fillStyle = rng() > 0.5 ? `rgba(120,85,30,${a})` : `rgba(255,255,255,${a + 0.08})`;
    ctx.fillRect(x, y, 1.6 + rng() * 2, 1.6 + rng() * 2);
  }
  // Board tracks: two curving trails across the near sand.
  ctx.strokeStyle = 'rgba(120,85,30,0.35)';
  ctx.lineWidth = 4;
  for (const [y0, wob] of [[640, 12], [668, 18]]) {
    ctx.beginPath();
    for (let x = 40; x <= 1240; x += 20) {
      const y = y0 + Math.sin(x * 0.008 + wob) * 10;
      if (x === 40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Bones and rocks scattered, painted, never flat.
  paintRock(ctx, pal, 150, 700, 46, rng);
  paintRock(ctx, pal, 1180, 690, 38, rng);
  paintRock(ctx, pal, 980, 430, 26, rng);
  paintBones(ctx, pal, 860, 720);
  paintBones(ctx, pal, 330, 740);
}

function paintRock(ctx, pal, x, y, s, rng) {
  ctx.fillStyle = pal.rock;
  ctx.beginPath();
  ctx.ellipse(x, y, s, s * 0.62, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.25, y - s * 0.22, s * 0.5, s * 0.28, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(60,40,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.3, y + s * 0.18, s * 0.45, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintBones(ctx, pal, x, y) {
  ctx.strokeStyle = pal.bone;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 26, y);
  ctx.quadraticCurveTo(x, y - 10, x + 26, y + 2);
  ctx.stroke();
  ctx.fillStyle = pal.bone;
  for (const [bx, by] of [[x - 26, y], [x + 26, y + 2]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintOasis(ctx, pal) {
  // Far away, small: three palms and a blue glint, so the desert has depth.
  const x0 = 1050;
  const y0 = 318;
  ctx.fillStyle = 'rgba(31,127,208,0.85)';
  ctx.beginPath();
  ctx.ellipse(x0 + 60, y0 + 6, 46, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(x0 + 52, y0 + 4, 26, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [px, lean] of [[x0, -0.2], [x0 + 34, 0.15], [x0 + 66, -0.08]]) {
    ctx.strokeStyle = '#5d4020';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px, y0 + 4);
    ctx.quadraticCurveTo(px + lean * 30, y0 - 26, px + lean * 44, y0 - 44);
    ctx.stroke();
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 4;
    for (let f = 0; f < 5; f++) {
      const a = -Math.PI * 0.85 + (f / 4) * Math.PI * 0.7;
      ctx.beginPath();
      ctx.moveTo(px + lean * 44, y0 - 44);
      ctx.quadraticCurveTo(
        px + lean * 44 + Math.cos(a) * 20, y0 - 44 + Math.sin(a) * 14,
        px + lean * 44 + Math.cos(a) * 34, y0 - 44 + Math.sin(a) * 22,
      );
      ctx.stroke();
    }
  }
}

function paintShadePools(ctx, state, pal) {
  // Shade pools under every cactus: dark green, pooled like water.
  for (const c of state.cacti) {
    const w = 58 * c.size;
    const g = ctx.createRadialGradient(c.x, c.y + 26, 4, c.x, c.y + 26, w);
    g.addColorStop(0, pal.shade);
    g.addColorStop(0.7, pal.shadeSoft);
    g.addColorStop(1, 'rgba(31,92,51,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 26, w, w * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The splash lane: a cooled strip of sand, visibly damp and dark.
  if (state.splashLane && state.time < state.splashLane.until) {
    ctx.fillStyle = 'rgba(31,92,51,0.35)';
    rr(ctx, state.splashLane.x - 90, state.player.y - 6, 180, 34, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(31,127,208,0.8)';
    ctx.lineWidth = 2;
    rr(ctx, state.splashLane.x - 90, state.player.y - 6, 180, 34, 17);
    ctx.stroke();
  }
}

function paintCactus(ctx, c, pal, t) {
  const x = c.x;
  const y = c.y;
  const s = c.size;
  const sway = Math.sin(t * 0.8 + x * 0.01) * 1.5;
  // Shadow falls long to the north-east at noon.
  ctx.fillStyle = 'rgba(20,60,35,0.5)';
  ctx.beginPath();
  ctx.ellipse(x + 26 * s, y + 30 * s, 30 * s, 7 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x + sway, y);
  ctx.scale(s, s);
  // Trunk: rounded, shaded, with a sunlit left edge.
  const trunk = ctx.createLinearGradient(-14, 0, 14, 0);
  trunk.addColorStop(0, pal.cactusLight);
  trunk.addColorStop(0.45, pal.cactus);
  trunk.addColorStop(1, pal.cactusDark);
  ctx.fillStyle = trunk;
  rr(ctx, -14, -92, 28, 96, 13);
  ctx.fill();
  // Arms, one each side, bent up.
  rr(ctx, -34, -58, 20, 44, 9);
  ctx.fill();
  rr(ctx, 14, -72, 20, 52, 9);
  ctx.fill();
  rr(ctx, -34, -58, 20, 14, 7);
  ctx.fill();
  rr(ctx, 14, -72, 20, 14, 7);
  ctx.fill();
  // Ridges and spines: short pale strokes down the trunk.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (const lx of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.moveTo(lx, -84);
    ctx.lineTo(lx, -6);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20,60,25,0.8)';
  for (let i = 0; i < 7; i++) {
    const sy = -80 + i * 12;
    ctx.beginPath();
    ctx.moveTo(-14, sy);
    ctx.lineTo(-19, sy + 3);
    ctx.moveTo(14, sy + 4);
    ctx.lineTo(19, sy + 7);
    ctx.stroke();
  }
  // Fruit: red-gold, and the number on the branch is the harvest.
  if (c.fruit) {
    ctx.fillStyle = '#e8483c';
    ctx.beginPath();
    ctx.arc(-24, -62, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(24, -76, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-26, -64, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The harvest number sits ON the branch, in the world.
  if (c.planted || c.sandDrop) {
    outlinedText(ctx, '12', x + 24 * s, y - 76 * s, `bold ${Math.round(15 * s)}px ${SERIF}`, '#ffe9b0', 'rgba(40,25,8,0.9)', 3);
  }
}

function paintScorpion(ctx, s, pal, t) {
  const x = s.x;
  const y = s.y;
  const bob = Math.sin(t * 2 + x * 0.05) * 2;
  if (s.burrowed) {
    // Burrowed: only the tail tip and a mound of kicked-up sand show.
    ctx.fillStyle = pal.sandMid;
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.scorpion;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.quadraticCurveTo(x + 8, y - 22, x + 2, y - 30);
    ctx.stroke();
    ctx.fillStyle = pal.scorpion;
    ctx.beginPath();
    ctx.moveTo(x - 2, y - 34);
    ctx.lineTo(x + 6, y - 28);
    ctx.lineTo(x - 4, y - 26);
    ctx.closePath();
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(x, y + bob);
  // Legs first, so the body sits over them.
  ctx.strokeStyle = pal.scorpion;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 3; leg++) {
      const lx = -8 + leg * 8;
      ctx.beginPath();
      ctx.moveTo(lx, 2);
      ctx.lineTo(lx + side * 14, 10 + leg * 2);
      ctx.stroke();
    }
  }
  // Body: segmented, dark, with a pale stripe — nothing like a rock.
  ctx.fillStyle = pal.scorpion;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,200,120,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, -3, 16, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head + pincers, reaching forward.
  ctx.fillStyle = pal.scorpion;
  ctx.beginPath();
  ctx.ellipse(20, -2, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pal.scorpion;
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(24, -2);
    ctx.quadraticCurveTo(34, -2 + side * 8, 40, -4 + side * 12);
    ctx.stroke();
    ctx.fillStyle = pal.scorpion;
    ctx.beginPath();
    ctx.arc(41, -4 + side * 12, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // The curved tail, up over the back, stinger ready.
  ctx.strokeStyle = pal.scorpion;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(-30, -18, -24, -34);
  ctx.quadraticCurveTo(-20, -44, -10, -42);
  ctx.stroke();
  ctx.fillStyle = '#c22e12';
  ctx.beginPath();
  ctx.moveTo(-10, -46);
  ctx.lineTo(-2, -38);
  ctx.lineTo(-14, -36);
  ctx.closePath();
  ctx.fill();
  // Eyes: two red dots, so the threat reads at a glance.
  ctx.fillStyle = '#ff4a2a';
  ctx.beginPath();
  ctx.arc(22, -5, 2, 0, Math.PI * 2);
  ctx.arc(26, -4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Distance in the sand, ticking as it closes in.
  outlinedText(ctx, `${s.distanceM}m`, x, y + 34, `bold 15px ${SERIF}`, '#3a2410', 'rgba(255,244,200,0.9)', 3);
}

function paintDevil(ctx, state, pal, t) {
  const d = state.devil;
  const x = d.x;
  const y = d.y;
  const spin = t * 1.8;
  // The devil's shadow on the sand, moving with it.
  ctx.fillStyle = 'rgba(40,20,8,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 96, 120, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // The column: ONE continuous tapered body with wavy edges — a dust devil,
  // not a stack of plates. Wide and dusty at the base, narrow at the top.
  const body = ctx.createLinearGradient(x - 70, 0, x + 70, 0);
  body.addColorStop(0, 'rgba(93,58,23,0.55)');
  body.addColorStop(0.35, 'rgba(201,160,106,0.95)');
  body.addColorStop(0.65, 'rgba(138,90,43,0.95)');
  body.addColorStop(1, 'rgba(93,58,23,0.55)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - 62, y + 88);
  const left = [];
  const right = [];
  for (let i = 0; i <= 8; i++) {
    const f = i / 8;
    const cy = y + 88 - f * 216;
    const w = 62 - f * 30 + Math.sin(spin + i * 1.1) * 7;
    left.push([x - w, cy]);
    right.push([x + w, cy]);
  }
  for (const [lx, ly] of left) ctx.lineTo(lx, ly);
  // Round the cap: the column narrows to a soft point, not a cut edge.
  ctx.quadraticCurveTo(x, y - 152, right[right.length - 1][0], right[right.length - 1][1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
  // Swirl strokes winding up the column, so the spin reads.
  ctx.strokeStyle = 'rgba(60,35,12,0.55)';
  ctx.lineWidth = 4;
  for (let s = 0; s < 3; s++) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const f = i / 24;
      const cy = y + 80 - f * 200;
      const w = (56 - f * 28) * 0.8;
      const px = x + Math.sin(spin * 1.4 + s * 2.1 + f * 5.2) * w;
      if (i === 0) ctx.moveTo(px, cy); else ctx.lineTo(px, cy);
    }
    ctx.stroke();
  }
  // Dust puffs at the base, kicked up as it moves.
  ctx.fillStyle = 'rgba(201,160,106,0.7)';
  for (let i = 0; i < 6; i++) {
    const a = spin * 0.9 + i * 1.05;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 58, y + 82 + Math.sin(a * 2) * 5, 8 + (i % 3) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Debris caught in the spin: rocks, bones, a broken board.
  const debris = [
    [0.4, 40, 6], [1.9, 66, 5], [3.1, 30, 7], [4.4, 58, 4], [5.6, 24, 6],
  ];
  for (const [a, r, s] of debris) {
    const ang = spin * 0.7 + a;
    const dx = x + Math.cos(ang) * r;
    const dy = y + 20 - (a * 22) % 170 + Math.sin(ang * 2) * 8;
    ctx.fillStyle = pal.rock;
    ctx.beginPath();
    ctx.arc(dx, dy, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(dx - 1.5, dy - 1.5, s * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyes inside the dust: two hard yellow slits that find SABLE.
  const ey = y - 60;
  ctx.fillStyle = '#ffe14a';
  ctx.beginPath();
  ctx.ellipse(x - 22, ey, 12, 7, 0.15, 0, Math.PI * 2);
  ctx.ellipse(x + 22, ey, 12, 7, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a0e04';
  ctx.beginPath();
  ctx.ellipse(x - 22, ey, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 22, ey, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // HP lives in the whirl, on a scorched tag.
  ctx.fillStyle = 'rgba(40,20,8,0.85)';
  rr(ctx, x - 44, y + 30, 88, 26, 8);
  ctx.fill();
  ctx.strokeStyle = pal.dust;
  ctx.lineWidth = 2;
  rr(ctx, x - 44, y + 30, 88, 26, 8);
  ctx.stroke();
  text(ctx, `HP ${d.hp}/${d.hpMax}`, x, y + 44, `bold 16px ${SERIF}`, '#ffe9b0');
}

function paintSable(ctx, state, pal, t) {
  const p = state.player;
  const x = p.x;
  const y = p.y;
  const lean = p.vx !== 0 ? 0.22 * p.facing : 0.14;
  const bob = state.dashing ? 0 : Math.sin(t * 6) * 1.5;
  // Sand spray kicked up behind the board.
  ctx.fillStyle = 'rgba(247,232,195,0.9)';
  for (let i = 0; i < 12; i++) {
    const sx = x - p.facing * (18 + i * 6);
    const sy = y + 12 - Math.abs(Math.sin(i * 2.3)) * 10 - i * 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // Speed lines when dashing.
  if (state.dashing) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const ly = y - 30 + i * 18;
      ctx.beginPath();
      ctx.moveTo(x - p.facing * 46, ly);
      ctx.lineTo(x - p.facing * (96 + i * 12), ly);
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(lean * 0.4);
  // Board: sun-bleached wood, nose up, the multiplier painted on it.
  const boardG = ctx.createLinearGradient(-52, 0, 52, 0);
  boardG.addColorStop(0, '#8a5a2b');
  boardG.addColorStop(0.5, '#d9a75e');
  boardG.addColorStop(1, '#8a5a2b');
  ctx.fillStyle = boardG;
  ctx.beginPath();
  ctx.ellipse(0, 8, 54, 9, -0.06 * p.facing, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d3a17';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 8, 54, 9, -0.06 * p.facing, 0, Math.PI * 2);
  ctx.stroke();
  // Legs: bent, driving the board.
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -34);
  ctx.lineTo(-20, -8);
  ctx.moveTo(12, -36);
  ctx.lineTo(18, -8);
  ctx.stroke();
  // Torso: a bright rust-red poncho, the one warm shape on the white sand.
  ctx.fillStyle = '#c23a1e';
  ctx.beginPath();
  ctx.moveTo(-20, -36);
  ctx.quadraticCurveTo(-26, -62, -6, -66);
  ctx.quadraticCurveTo(14, -66, 16, -38);
  ctx.quadraticCurveTo(4, -30, -20, -36);
  ctx.fill();
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(-20, -36);
  ctx.quadraticCurveTo(-24, -54, -10, -62);
  ctx.quadraticCurveTo(-18, -44, -20, -36);
  ctx.fill();
  // Arms out for balance, one holding the waterskin strap.
  ctx.strokeStyle = '#c23a1e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-12, -56);
  ctx.lineTo(-34, -44);
  ctx.moveTo(8, -58);
  ctx.lineTo(30, -48);
  ctx.stroke();
  // Head + wide-brim hat, face in shadow under the brim.
  ctx.fillStyle = '#8a5a3c';
  ctx.beginPath();
  ctx.arc(0, -74, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c56a';
  ctx.beginPath();
  ctx.ellipse(0, -80, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b98a4e';
  ctx.beginPath();
  ctx.ellipse(0, -84, 11, 7, 0, Math.PI, 0);
  ctx.fill();
  // Scarf: orange, streaming behind in the wind.
  ctx.strokeStyle = '#ff7a00';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-4, -66);
  ctx.quadraticCurveTo(-30, -70 + Math.sin(t * 5) * 4, -52, -60 + Math.sin(t * 5 + 1) * 6);
  ctx.stroke();
  ctx.restore();
  // The multiplier lives ON the board, in the world.
  outlinedText(ctx, `×${state.multiplier}`, x, y + 8, `bold 17px ${SERIF}`, '#fff', 'rgba(40,20,8,0.95)', 4);
  // Charging glow: the hotter the dash, the brighter the board.
  if (state.charging) {
    ctx.save();
    ctx.globalAlpha = 0.25 + state.chargeTime * 0.08;
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 66, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // WATER drops around her shrink as she dries out.
  const drops = Math.round((state.water / 100) * 12);
  for (let i = 0; i < drops; i++) {
    const a = (i / 12) * Math.PI * 2 + t * 0.2;
    const dx = x + Math.cos(a) * 62;
    const dy = y - 40 + Math.sin(a) * 30;
    ctx.fillStyle = 'rgba(31,127,208,0.85)';
    ctx.beginPath();
    ctx.arc(dx, dy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD: one skin, five edge clusters, nothing in the middle ----

function paintWoodPanel(ctx, x, y, w, h, pal) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, pal.wood);
  g.addColorStop(1, pal.woodDark);
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,16,0.9)';
  ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = pal.parchment;
  rr(ctx, x + 5, y + 5, w - 10, h - 10, 7);
  ctx.fill();
}

function paintGoalPlacard(ctx, state, pal, noteOverride) {
  paintWoodPanel(ctx, 22, 20, 330, 66, pal);
  text(ctx, 'GOAL: RIDE THE SHADE — DASH THE SUN', 187, 40, `bold 15px ${SERIF}`, pal.ink);
  text(ctx, noteOverride || `${WAVES[state.wave - 1].name} · ${WAVES[state.wave - 1].note}`, 187, 66, `13px ${SERIF}`, '#6b4423');
}

function paintWaveTimeline(ctx, state, pal) {
  const cx = 640;
  const y = 34;
  const gap = 30;
  const x0 = cx - (SAVE.wavesTotal - 1) * gap / 2;
  ctx.strokeStyle = 'rgba(58,36,16,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x0 + (SAVE.wavesTotal - 1) * gap, y);
  ctx.stroke();
  for (let i = 0; i < SAVE.wavesTotal; i++) {
    const x = x0 + i * gap;
    const done = i < state.wave - 1;
    const active = i === state.wave - 1;
    ctx.fillStyle = active ? pal.accent : done ? '#2e7d32' : 'rgba(255,255,255,0.85)';
    ctx.strokeStyle = 'rgba(58,36,16,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, active ? 11 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (active) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  text(ctx, `WAVE ${state.wave}/${SAVE.wavesTotal}`, cx, 62, `bold 16px ${SERIF}`, pal.ink);
}

function paintSunScore(ctx, state, pal, sunY = 118) {
  // The score lives inside the sun disc, top-right.
  paintSun(ctx, pal, 1080, sunY, 72);
  outlinedText(ctx, 'SCORE', 1080, sunY - 22, `bold 13px ${SERIF}`, '#fff', 'rgba(120,50,0,0.9)', 3);
  outlinedText(ctx, formatScore(state.score), 1080, sunY + 6, `bold 27px ${SERIF}`, '#fff', 'rgba(120,50,0,0.95)', 4);
  outlinedText(ctx, `BEST ${formatScore(state.best)} · RUNS ${state.runs}`, 1080, sunY + 32, `bold 12px ${SERIF}`, '#fff', 'rgba(120,50,0,0.9)', 3);
}

function paintBossStrip(ctx, state, pal) {
  const x = 1212;
  const y = 218;
  const w = 56;
  const h = 300;
  paintWoodPanel(ctx, x, y, w, h, pal);
  // The name, horizontal on two lines — the strip is too narrow to rotate it.
  text(ctx, 'DUST', x + w / 2, y + 22, `bold 14px ${SERIF}`, pal.ink);
  text(ctx, 'DEVIL', x + w / 2, y + 40, `bold 14px ${SERIF}`, pal.ink);
  // Next-move strip: SPIN → SCOUR → HOWL, the current one lit.
  const moves = DEVIL_MOVES;
  moves.forEach((m, i) => {
    const my = y + 56 + i * 62;
    const current = state.devil.move === i;
    ctx.fillStyle = current ? pal.accent : 'rgba(58,36,16,0.25)';
    rr(ctx, x + 8, my, w - 16, 50, 8);
    ctx.fill();
    ctx.save();
    ctx.translate(x + w / 2, my + 25);
    ctx.rotate(-Math.PI / 2);
    text(ctx, m.name, 0, 0, `bold 12px ${SERIF}`, current ? '#fff' : pal.ink);
    ctx.restore();
  });
  text(ctx, `HP ${state.devil.hp}/${state.devil.hpMax}`, x + w / 2, y + h - 14, `bold 13px ${SERIF}`, pal.ink);
}

function paintLivesWater(ctx, state, pal) {
  const x = 22;
  const y = 700;
  paintWoodPanel(ctx, x, y, 250, 76, pal);
  text(ctx, 'LIVES', x + 34, y + 22, `bold 14px ${SERIF}`, pal.ink, 'left');
  // Three waterskins: full ones hold water, an empty one is a life lost.
  for (let i = 0; i < 3; i++) {
    const wx = x + 26 + i * 34;
    const wy = y + 48;
    const alive = i < state.lives;
    ctx.fillStyle = alive ? '#7a4a22' : 'rgba(122,74,34,0.3)';
    ctx.beginPath();
    ctx.ellipse(wx, wy, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alive ? '#1f7fd0' : 'rgba(31,127,208,0.25)';
    ctx.beginPath();
    ctx.ellipse(wx, wy + 4, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 4, wy - 14);
    ctx.lineTo(wx + 4, wy - 14);
    ctx.stroke();
  }
  // WATER bar + number, the fourth vital.
  const bx = x + 128;
  const by = y + 34;
  ctx.fillStyle = 'rgba(58,36,16,0.35)';
  rr(ctx, bx, by, 104, 16, 8);
  ctx.fill();
  ctx.fillStyle = state.water > 30 ? '#1f7fd0' : '#c22e12';
  rr(ctx, bx, by, Math.max(8, 104 * (state.water / 100)), 16, 8);
  ctx.fill();
  text(ctx, `WATER ${Math.round(state.water)}%`, bx + 52, by + 32, `bold 13px ${SERIF}`, pal.ink);
}

function paintTimer(ctx, state, pal, sunLabel) {
  const x = 1258;
  const y = 700;
  paintWoodPanel(ctx, x - 250, y, 250, 76, pal);
  text(ctx, `${formatTimer(state.waveTimeLeft)} — WAVE ENDS`, x - 125, y + 20, `bold 16px ${SERIF}`, pal.ink);
  text(ctx, `NEXT WAVE IN 0:0${state.nextWaveIn}`, x - 125, y + 42, `13px ${SERIF}`, '#6b4423');
  text(ctx, sunLabel || `SUN ${SAVE.sunDegrees}° — NOON PEAK`, x - 125, y + 62, `13px ${SERIF}`, '#6b4423');
}

function paintJettisonBanner(ctx, state, pal) {
  if (!state.jettisonOffered) return;
  const secs = Math.max(0, Math.ceil(state.jettisonTimer));
  const w = 560;
  const x = 640 - w / 2;
  ctx.fillStyle = 'rgba(194,46,18,0.92)';
  rr(ctx, x, 76, w, 40, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffe9b0';
  ctx.lineWidth = 2;
  rr(ctx, x, 76, w, 40, 10);
  ctx.stroke();
  text(ctx, `[X] ${JETTISON.text} — ${secs} s TO DECIDE`, 640, 97, `bold 17px ${SERIF}`, '#ffe9b0');
}

function paintDecisionCards(ctx, state, pal) {
  // Three cards squeezed between the two corner panels: lives on the left,
  // timer on the right, cards in the middle — nothing overlaps.
  const cards = DECISIONS;
  const w = 220;
  const h = 104;
  const gap = 16;
  const total = cards.length * w + (cards.length - 1) * gap;
  let x = 640 - total / 2;
  const y = 668;
  cards.forEach((c, i) => {
    paintWoodPanel(ctx, x, y, w, h, pal);
    // Key chip, top-left of the card — wide enough for the whole key name.
    ctx.fillStyle = pal.accent;
    rr(ctx, x + 10, y + 10, 44, 24, 6);
    ctx.fill();
    text(ctx, c.key, x + 32, y + 23, `bold 12px ${SERIF}`, '#fff');
    text(ctx, c.name, x + 62, y + 23, `bold 16px ${SERIF}`, pal.ink, 'left');
    // Effect wrapped to two lines at 12px; risk on its own line.
    const wrap = (s, max) => {
      const words = s.split(' ');
      let line = '';
      const lines = [];
      for (const word of words) {
        if ((line + ' ' + word).trim().length > max) { lines.push(line.trim()); line = word; }
        else line += ' ' + word;
      }
      lines.push(line.trim());
      return lines;
    };
    wrap(`${c.cost} — ${c.effect}`, 30).slice(0, 2).forEach((ln, li) => {
      text(ctx, ln, x + 12, y + 50 + li * 16, `12px ${SERIF}`, '#4a2c14', 'left');
    });
    text(ctx, c.risk, x + 12, y + 88, `italic 11px ${SERIF}`, '#6b4423', 'left');
    if (i === 0) {
      // The live multiplier rides on the sun-dash card.
      text(ctx, `NOW ×${state.multiplier}`, x + w - 10, y + 23, `bold 13px ${SERIF}`, '#c22e12', 'right');
    }
    x += w + gap;
  });
  // The sand pouch: what the decisions spend.
  paintWoodPanel(ctx, 640 - 78, y - 44, 156, 34, pal);
  text(ctx, `SAND ${state.sand} in the pouch`, 640, y - 26, `bold 13px ${SERIF}`, pal.ink);
}

function paintHeadline(ctx, state, pal, headline, sub, size = 64, cx = 560) {
  outlinedText(ctx, headline, cx, 196, `bold ${size}px ${SERIF}`, '#fff', 'rgba(194,80,0,0.9)', 8);
  if (sub) outlinedText(ctx, sub, cx, 248, `bold 22px ${SERIF}`, '#ffe9b0', 'rgba(120,50,0,0.9)', 5);
}

function paintSunDashCallout(ctx, state, pal) {
  // The one in-world shout: where the dash happens, what it paid.
  // The gain is 150 per multiplier step, so it tracks the live multiplier.
  const x = state.player.x + 40;
  const y = state.player.y - 108;
  outlinedText(ctx, `SUN-DASH! +${formatScore(150 * state.multiplier)}`, x, y, `bold 30px ${SERIF}`, '#fff', 'rgba(194,80,0,0.95)', 6);
  outlinedText(ctx, 'WATER +1', 180, 448, `bold 18px ${SERIF}`, '#ffe9b0', 'rgba(20,60,25,0.9)', 4);
}

// ---- the four screens ----

function paintWorld(ctx, state, opts) {
  const pal = opts.dusk ? DUSK : NOON;
  const rng = makeRng(opts.seed);
  const t = opts.time;
  paintSky(ctx, pal, t, rng);
  paintDunes(ctx, pal, rng, opts.dusk);
  paintOasis(ctx, pal);
  paintShadePools(ctx, state, pal);
  // Cacti far to near, so the near ones overlap the far.
  const sorted = state.cacti.slice().sort((a, b) => a.y - b.y);
  for (const c of sorted) paintCactus(ctx, c, pal, t);
  for (const s of state.scorpions) paintScorpion(ctx, s, pal, t);
  paintDevil(ctx, state, pal, t);
  paintSable(ctx, state, pal, t);
  return pal;
}

function paintCover(ctx, state, opts) {
  const pal = paintWorld(ctx, state, opts);
  // The headline names the live wave and the live multiplier — never a
  // number from another run. (The staged save state is wave 9, ×8, so the
  // cover still reads HIGH NOON! ×8.)
  const devilVerb = { SPIN: 'SPINS', SCOUR: 'SCOURS', HOWL: 'HOWLS' }[state.devil.phase] || 'SPINS';
  paintHeadline(ctx, state, pal, `${WAVES[state.wave - 1].name}! ×${state.multiplier}`, `THE DEVIL ${devilVerb} — DASH THE SUN`);
  paintSunDashCallout(ctx, state, pal);
  paintGoalPlacard(ctx, state, pal);
  paintWaveTimeline(ctx, state, pal);
  paintSunScore(ctx, state, pal);
  paintBossStrip(ctx, state, pal);
  paintJettisonBanner(ctx, state, pal);
  paintLivesWater(ctx, state, pal);
  paintTimer(ctx, state, pal);
  paintDecisionCards(ctx, state, pal);
  // The rule, one sentence, on the cover — in the sky band, clear of the
  // scorpions and the sand pouch below.
  text(ctx, 'RIDE THE SHADE — DASH THE SUN. THE LONGER IN THE SUN, THE BRIGHTER THE SCORE.', 640, 302, `italic bold 15px ${SERIF}`, pal.ink);
}

function paintDecision(ctx, state, opts) {
  const pal = paintWorld(ctx, state, opts);
  // Dim the world so the choice is the picture.
  ctx.fillStyle = 'rgba(20,15,5,0.45)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'WAVE CLEAR — PICK 1 OF 3', 640, 120, `bold 52px ${SERIF}`, '#fff', 'rgba(120,50,0,0.9)', 7);
  text(ctx, `SCORE ${formatScore(state.score)} · BEST ${formatScore(state.best)} · RUNS ${state.runs}`, 640, 168, `bold 19px ${SERIF}`, '#ffe9b0');
  text(ctx, `WAVE ${state.wave} CLEAR — WAVE ${state.wave + 1} NEXT · ${WAVES[state.wave].name}`, 640, 196, `16px ${SERIF}`, '#ffe9b0');
  const w = 320;
  const h = 300;
  const gap = 28;
  let x = 640 - (3 * w + 2 * gap) / 2;
  const y = 250;
  PICKS.forEach((pick, i) => {
    paintWoodPanel(ctx, x, y, w, h, pal);
    ctx.fillStyle = pal.accent;
    rr(ctx, x + w / 2 - 22, y + 18, 44, 30, 8);
    ctx.fill();
    text(ctx, `${i + 1}`, x + w / 2, y + 34, `bold 18px ${SERIF}`, '#fff');
    text(ctx, pick.name, x + w / 2, y + 84, `bold 24px ${SERIF}`, pal.ink);
    text(ctx, pick.cost, x + w / 2, y + 116, `bold 15px ${SERIF}`, '#2e7d32');
    // Wrap the effect over two lines.
    const words = pick.effect.split(' ');
    let line = '';
    const lines = [];
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 26) { lines.push(line.trim()); line = word; }
      else line += ' ' + word;
    }
    lines.push(line.trim());
    lines.forEach((ln, li) => text(ctx, ln, x + w / 2, y + 150 + li * 22, `15px ${SERIF}`, '#4a2c14'));
    text(ctx, pick.bonus, x + w / 2, y + 232, `italic bold 13px ${SERIF}`, '#6b4423');
    ctx.fillStyle = '#2e7d32';
    rr(ctx, x + w / 2 - 62, y + h - 48, 124, 32, 8);
    ctx.fill();
    text(ctx, 'TAKE IT', x + w / 2, y + h - 31, `bold 16px ${SERIF}`, '#fff');
    x += w + gap;
  });
  text(ctx, 'PRESS 1, 2 OR 3 — OR CLICK A CARD', 640, 600, `bold 16px ${SERIF}`, '#ffe9b0');
  text(ctx, 'LIVES 3 · SAND 8 · WATER 72% — the same run, the same pouch', 640, 628, `15px ${SERIF}`, '#ffe9b0');
}

function paintGameOver(ctx, state, opts) {
  const pal = paintWorld(ctx, state, opts);
  ctx.fillStyle = 'rgba(20,10,5,0.55)';
  ctx.fillRect(0, 0, W, H);
  outlinedText(ctx, 'GAME OVER — SUNSTROKE', 640, 110, `bold 56px ${SERIF}`, '#fff', 'rgba(120,20,0,0.95)', 8);
  text(ctx, state.deathCause || 'SUNSTROKE — YOU RODE TOO LONG IN THE SUN', 640, 158, `italic bold 20px ${SERIF}`, '#ffe9b0');
  outlinedText(ctx, `FINAL SCORE ${formatScore(state.score)}`, 640, 228, `bold 44px ${SERIF}`, '#ffd23e', 'rgba(120,50,0,0.95)', 6);
  // The proof: six lines that add up to the final score, in plain sight.
  const rows = state.proof ? state.proof.rows : PROOF;
  const total = state.proof ? state.proof.total : PROOF_TOTAL;
  const px = 640 - 330;
  const py = 268;
  paintWoodPanel(ctx, px, py, 660, 300, pal);
  rows.forEach((row, i) => {
    const ry = py + 34 + i * 36;
    text(ctx, row.label, px + 24, ry, `bold 16px ${SERIF}`, pal.ink, 'left');
    text(ctx, `${row.count} × ${formatScore(row.value)}`, px + 400, ry, `15px ${SERIF}`, '#4a2c14');
    text(ctx, formatScore(row.total), px + 636, ry, `bold 16px ${SERIF}`, pal.ink, 'right');
  });
  ctx.strokeStyle = 'rgba(58,36,16,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 258);
  ctx.lineTo(px + 636, py + 258);
  ctx.stroke();
  text(ctx, 'TOTAL', px + 24, py + 282, `bold 18px ${SERIF}`, pal.ink, 'left');
  text(ctx, formatScore(total), px + 636, py + 282, `bold 20px ${SERIF}`, '#c22e12', 'right');
  text(ctx, `BEST ${formatScore(state.best)} · RUNS ${state.runs} · WAVE ${state.wave}/${SAVE.wavesTotal}`, 640, 612, `bold 18px ${SERIF}`, '#ffe9b0');
  text(ctx, 'PRESS R — INSTANT RESTART', 640, 650, `bold 22px ${SERIF}`, '#fff');
  text(ctx, 'LIVES 3 · SAND 8 · WATER 72% — the same run that ended here', 640, 682, `15px ${SERIF}`, '#ffe9b0');
}

function paintDustDevil(ctx, state, opts) {
  // The same dune at DUSK: the sun drops, the shadows stretch, the devil
  // howls. The world changes; the save state does not.
  const pal = paintWorld(ctx, state, { ...opts, dusk: true });
  paintHeadline(ctx, state, pal, 'DUSK FALLS — THE DEVIL HOWLS', 'THE DEVIL\u2019S SHADOW STRETCHES ACROSS THE DUNE', 50, 520);
  paintSunDashCallout(ctx, state, pal);
  paintGoalPlacard(ctx, state, pal, 'DUSK FALLS · shadows stretch long');
  paintWaveTimeline(ctx, state, pal);
  paintSunScore(ctx, state, pal, 196);
  paintBossStrip(ctx, state, pal);
  paintJettisonBanner(ctx, state, pal);
  paintLivesWater(ctx, state, pal);
  paintTimer(ctx, state, pal, 'SUN 12° — DUSK FALLS');
  paintDecisionCards(ctx, state, pal);
  text(ctx, 'RIDE THE SHADE — DASH THE SUN. THE LONGER IN THE SUN, THE BRIGHTER THE SCORE.', 640, 302, `italic bold 15px ${SERIF}`, pal.ink);
}

// ---- entry point: paint one shot, or the live game ----

// opts: { shot: 'cover'|'decision'|'gameover'|'dustdevil'|'live', seed, time, dusk }
export function paint(ctx, state, opts) {
  ctx.clearRect(0, 0, W, H);
  switch (opts.shot) {
    case 'decision': paintDecision(ctx, state, opts); break;
    case 'gameover': paintGameOver(ctx, state, opts); break;
    case 'dustdevil': paintDustDevil(ctx, state, opts); break;
    case 'live': paintCover(ctx, state, opts); break;
    case 'cover':
    default: paintCover(ctx, state, opts); break;
  }
}

export { paintBones, paintCactus, paintDevil, paintRock, paintSable, paintScorpion, paintSun, paintWorld };
