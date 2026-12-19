// Bundles scripts/drive_test.ts with esbuild and runs it. See that file for what it does.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(mkdtempSync(join(tmpdir(), 'drive-')), 'drive_test.mjs');
execFileSync(process.execPath, [
  join(root, 'node_modules', 'esbuild', 'bin', 'esbuild'),
  join(root, 'scripts', 'drive_test.ts'),
  '--bundle', '--format=esm', '--platform=node', `--outfile=${out}`, '--log-level=error',
  `--alias:three=${join(root, 'node_modules', 'three')}`,
]);
await import(pathToFileURL(out).href);
