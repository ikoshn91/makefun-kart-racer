// main.ts — salin game/ + screenshots/ ke direktori output, lalu tulis dossier.json.
// Deterministik: urutan berkas terurut, tanpa timestamp. Jalankan: node main.ts [outDir]
// Output: argv[2] (uji lokal) || MAKEFUN_OUTPUT_DIR || /output (grader).
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || process.env.MAKEFUN_OUTPUT_DIR || '/output';
const outAbs = out.startsWith('/') ? out : join(root, out);

// Jangan hapus direktori output itu sendiri (mis. /output milik grader);
// buat bila belum ada, lalu bersihkan hanya artefak lama kita.
mkdirSync(outAbs, { recursive: true });
for (const name of ['game', 'screenshots', 'dossier.json']) {
  const stale = join(outAbs, name);
  if (existsSync(stale)) rmSync(stale, { recursive: true, force: true });
}

for (const dir of ['game', 'screenshots']) {
  cpSync(join(root, dir), join(outAbs, dir), { recursive: true });
}

const bytes = buildDossier(outAbs, {
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(outAbs, 'dossier.json'), bytes);
console.log('KART PANTAI: output -> ' + outAbs);
