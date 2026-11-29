// main.ts — the hand-in program for EMBER QUAY (Node 22, stdlib only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the vendored make.fun
// library, exactly as the kit asks. Outside the grader, the environment
// variable MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: the same repository always writes the
// same bytes, so the grader's two runs agree.

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, from the kit: only text_max_bytes shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of checkEntry(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// One line of proof on a good run: what was handed in and how big it is.
if (process.exitCode !== 1) {
  const gameBytes = treeBytes(join(out, 'game'));
  const shotBytes = treeBytes(join(out, 'screenshots'));
  const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
  console.log(`main.ts: wrote ${out}/ (game ${gameBytes} bytes, screenshots ${shotBytes} bytes, dossier.json ${dossierBytes} bytes)`);
}

// Total bytes of the plain files under a directory, one level deep walk.
function treeBytes(dir: string): number {
  let total = 0;
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const at = rel === '' ? dir : join(dir, rel);
    for (const e of readdirSync(at, { withFileTypes: true })) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const st = lstatSync(join(dir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) total += st.size;
    }
  }
  return total;
}

// ---- local pre-checks ----------------------------------------------------
// A short, independent re-check of the caps buildDossier enforces, so a
// failed local run says which file is over which cap instead of only
// naming the first refusal. It reads directory listings and each
// screenshot's first 8 bytes, nothing more.

function checkEntry(dir: string): string[] {
  const found: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    found.push('game/ is missing (the playable game lives there, index.html at its root)');
  } else {
    let entries = 0;
    let bytes = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const at = rel === '' ? gameDir : join(gameDir, rel);
      for (const e of readdirSync(at, { withFileTypes: true })) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries++;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
          found.push(`game/${path} is a path of ${fmt(Buffer.byteLength(path))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
        }
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) bytes += st.size;
        else found.push(`game/${path} is not a plain file (game/ holds plain files and directories only)`);
      }
    }
    if (entries > caps.game_max_files!) found.push(`game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files!)})`);
    if (bytes > caps.game_max_bytes!) found.push(`game/'s files come to ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes!)})`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('game/index.html is missing (the page a browser opens)');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) found.push(`game/index.html is ${fmt(lstatSync(index).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing (it holds 3 or 4 screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length < 3) found.push(`screenshots/ holds ${shots.length} image(s), need 3 or 4`);
    if (shots.length > 4) found.push(`screenshots/ holds ${shots.length} images (max 4)`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > DOSSIER_MAX_BYTES) found.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(DOSSIER_MAX_BYTES)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return found;
}
