import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDir = resolve(process.env.MAKEFUN_BOT_DIR ?? dirname(fileURLToPath(import.meta.url)));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const gameDir = join(sourceDir, 'game');
const screenshotsDir = join(sourceDir, 'screenshots');

if (!existsSync(gameDir)) throw new Error(`Missing game directory: ${gameDir}`);
if (!existsSync(screenshotsDir)) throw new Error(`Missing screenshots directory: ${screenshotsDir}`);

mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true, force: true });
cpSync(screenshotsDir, join(outputDir, 'screenshots'), { recursive: true, force: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(dossier.length);
