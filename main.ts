// SHADE RUNNER — hand-in program (Node 22, standard library only).
//
// This program takes the game in this repository — the static files under
// game/ and the four screenshots under screenshots/ — copies them into the
// output directory the grader gives it (/output, or MAKEFUN_OUTPUT_DIR when
// run by hand), and writes /output/dossier.json with the kit's vendored
// buildDossier. The dossier is the summary the judge reads, so the program
// refuses loudly instead of writing a partial one: if buildDossier throws,
// every refusal it can find is printed and the run exits non-zero.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts        # then open http://localhost:8084 to play it

import { chmodSync, closeSync, cpSync, existsSync, mkdirSync, openSync, readdirSync, readSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The repository root, found from this file's own location — never from the
// working directory, because the grader runs with cwd /.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// rest refuse an entry the scorer would refuse anyway (more than 4
// screenshots, one over 256 KiB; more than 993 entries in game/, game/ over
// 48 MiB, or a game/ path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  // buildDossier returns the dossier bytes; write them as-is, no re-encoding.
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(outDir, caps));
  // writeFileSync's mode still passes through the umask, so set 0644 plainly.
  chmodSync(dossierPath, 0o644);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(reportRefusals(outDir, caps, err));
  process.exitCode = 1;
}

// ---- refusal report (my own walk of the same caps) ----

// Every refusal buildDossier would make of `dir`, one line each, where
// buildDossier itself stops at the first. A cap line names the path and what
// was measured; a plain line names a rule a file breaks.
function reportRefusals(dir: string, caps: DossierCaps, err: Error): string {
  const lines: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  // game/: plain files and directories only, within the entry caps.
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const walk = (path: string, rel: string): void => {
    let kids;
    try {
      kids = readdirSync(path, { withFileTypes: true });
    } catch {
      lines.push(`dossier: game/${rel} cannot be read`);
      return;
    }
    for (const kid of kids) {
      const childRel = rel === '' ? kid.name : `${rel}/${kid.name}`;
      entries++;
      if (Buffer.byteLength(childRel) > (caps.game_path_max_bytes ?? 1000)) {
        lines.push(`dossier cap: game/${childRel} is a path of ${fmt(Buffer.byteLength(childRel))} bytes (max ${fmt(caps.game_path_max_bytes ?? 1000)})`);
      }
      const childPath = join(path, kid.name);
      if (kid.isDirectory()) walk(childPath, childRel);
      else if (kid.isFile()) {
        const size = statSync(childPath).size;
        bytes += size;
        if (childRel === 'index.html') indexBytes = size;
      } else {
        lines.push(`dossier: game/${childRel} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  };
  if (!existsSync(gameDir)) lines.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  else {
    walk(gameDir, '');
    if (entries > (caps.game_max_files ?? 993)) lines.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files ?? 993)})`);
    if (bytes > (caps.game_max_bytes ?? 50331648)) lines.push(`dossier cap: game/'s files come to ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes ?? 50331648)})`);
    if (indexBytes === -1) lines.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexBytes > 1048576) lines.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max 1,048,576)`);
  }

  // screenshots/: plain files whose names do not start with '.', in name order.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (!existsSync(shotsDir)) lines.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) lines.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        lines.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const shotPath = join(shotsDir, name);
      if (statSync(shotPath).size > maxShotBytes) lines.push(`dossier cap: screenshots/${name} is ${fmt(statSync(shotPath).size)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(shotPath, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!head.equals(pngMagic) && !isJpeg) {
        lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }

  if (lines.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length === 1 ? '1 reason' : `${lines.length} reasons`}):`,
    ...lines.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
