/**
 * Delegates to the studio-wide multi-portal packager (scripts/package-game.mjs).
 * Keeps legacy `npm run package` (writing <slug>-crazygames[-basic].zip into the game root)
 * working identically, while `--portal <name>` / `npm run package:all` write into dist-portals/.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const gameRoot = fileURLToPath(new URL('..', import.meta.url));
const studioPackager = resolve(gameRoot, '../../scripts/package-game.mjs');
const userArgs = process.argv.slice(2);

// When invoked via legacy `npm run package` (no CLI args), preserve --skip-build & game-root output.
const args =
  userArgs.length === 0
    ? ['--game', gameRoot, '--skip-build', '--out-dir', '.']
    : ['--game', gameRoot, ...userArgs];

const res = spawnSync(process.execPath, [studioPackager, ...args], {
  cwd: gameRoot,
  env: process.env,
  stdio: 'inherit',
});
process.exit(res.status ?? 1);
