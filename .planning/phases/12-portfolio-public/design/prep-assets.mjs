// Downscales real repo photos (public/*.jpg) to light mockup assets.
// Usage: SHARP_DIR=<node_modules/sharp> node prep-assets.mjs <repoRoot>
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = process.argv[2];
const require = createRequire(join(process.env.SHARP_DIR, 'package.json'));
const sharp = require('sharp');
const names = ['furtive-109', 'gauche', 'milieu', 'droite', 'furtive-1', 'IMG_1022-2', 'IMG_1684', 'oneshw_1', 'furtive-108', 'IMG_8028'];
for (const n of names) {
  const out = join(here, 'assets', n + '.jpg');
  const info = await sharp(join(root, 'public', n + '.jpg')).rotate().resize({ width: 900, withoutEnlargement: true }).jpeg({ quality: 70 }).toFile(out);
  console.log(n, info.width + 'x' + info.height, info.size);
}
