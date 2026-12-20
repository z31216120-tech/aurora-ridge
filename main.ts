// Aurora Ridge hand-in (Node 22, standard library only).
// The playable game lives in game/ and its renders in screenshots/;
// this entry point mirrors both into the output directory (the grader's
// /output, or MAKEFUN_OUTPUT_DIR when running locally) and writes the
// dossier.json the vendored make.fun library builds from those exact
// bytes, under the scorer's caps, so what the judge reads is what the
// gate rebuilds.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
for (const dir of ['game', 'screenshots']) {
  const src = join(here, dir);
  if (!existsSync(src)) throw new Error(`Aurora Ridge: ${dir}/ is missing beside main.ts`);
  cpSync(src, join(out, dir), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Aurora Ridge handed in (${dossier.length} dossier bytes)`);
