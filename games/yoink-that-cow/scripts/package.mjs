/**
 * Post-build portal packager (run via `npm run package`, after tsc + vite build):
 *  - verifies dist/ total size ≤ 20 MB (warns above the 5 MB aim) and < 1,500 files (CrazyGames limits)
 *  - verifies no test hook (__t, simulated players, sound board) made it into the build
 *  - verifies no absolute "/assets/" paths slipped into index.html
 *  - zips dist/ into <slug>-crazygames.zip with a tiny zero-dependency ZIP writer.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const slug = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name;
const MAX_BYTES = 20 * 1024 * 1024, AIM_BYTES = 5 * 1024 * 1024;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const fail = (msg) => {
  console.error(`✖ ${msg}`);
  process.exit(1);
};

// Enable the CrazyGames SDK tag in the packaged build only (dev/local stays SDK-free).
// PORTAL=none skips this, e.g. for an itch.io build.
const portal = process.env.PORTAL ?? 'crazygames';
const htmlPath = join(dist, 'index.html');
let html = readFileSync(htmlPath, 'utf8');
if (portal === 'crazygames') {
  const tag = '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>';
  if (!html.includes(`<!-- ${tag} -->`)) fail('CrazyGames SDK tag not found in index.html');
  html = html.replace(`<!-- ${tag} -->`, tag);
  writeFileSync(htmlPath, html);
}

const files = walk(dist);
const total = files.reduce((a, f) => a + statSync(f).size, 0);
if (total > MAX_BYTES) fail(`dist/ is ${(total / 1048576).toFixed(2)} MB (limit 20 MB)`);
if (files.length >= 1500) fail(`dist/ has ${files.length} files (limit < 1,500)`);
if (/(src|href)="\/(?!\/)/.test(html)) fail('index.html contains absolute "/" asset paths; set base: "./"');
// the dev page's helpers (simulated players, the __t hook, the sound board) must never reach players
for (const f of files.filter((f) => f.endsWith('.js'))) { const js = readFileSync(f, 'utf8'); for (const hook of ['__t', 'bot.js', 'soundboard', 'New sounds']) if (js.includes(hook)) fail(`${relative(dist, f)} contains the test hook "${hook}"`); }

// --- minimal ZIP writer (deflate, no external deps) ---
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const locals = [];
const centrals = [];
let offset = 0;
for (const f of files) {
  const name = Buffer.from(relative(dist, f).split(sep).join('/'));
  const data = readFileSync(f);
  const comp = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 names
  local.writeUInt16LE(8, 8); // deflate
  local.writeUInt32LE(0x00210000, 10); // fixed DOS time/date (1980-01-01)
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(comp.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);
  locals.push(local, name, comp);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(0x00210000, 12);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(comp.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(offset, 42);
  centrals.push(central, name);
  offset += 30 + name.length + comp.length;
}
const centralBuf = Buffer.concat(centrals);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralBuf.length, 12);
end.writeUInt32LE(offset, 16);

const zipName = `${slug}-${portal === 'crazygames' ? 'crazygames' : 'web'}.zip`;
const zip = Buffer.concat([...locals, centralBuf, end]);
writeFileSync(join(root, zipName), zip);
console.log(`${total > AIM_BYTES ? '⚠' : '✔'} dist/: ${files.length} files, ${(total / 1048576).toFixed(2)} MB (aim 5 MB, limit 20 MB)`);
console.log(`✔ ${zipName}: ${(zip.length / 1024).toFixed(1)} KB`);
