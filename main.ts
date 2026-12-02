// main.ts — Sunset GP's hand-in program (Node 22, standard library
// only). It copies game/ and screenshots/ from this repository into the
// output directory and writes /output/dossier.json with buildDossier
// from vendor/makefun-game.ts, exactly as the kit's scorer rebuilds it.
// It runs twice and must write the same bytes both times, so it removes
// the output directory first and copies in a fixed order.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const src = join(here, name);
  const dst = join(outDir, name);
  if (!existsSync(src)) throw new Error(`main.ts: ${name}/ is missing from the repository`);
  cpSync(src, dst, { recursive: true, dereference: false });
}

function main(): void {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`Sunset GP: wrote ${outDir} (dossier ${dossier.length} bytes)`);
}

main();
