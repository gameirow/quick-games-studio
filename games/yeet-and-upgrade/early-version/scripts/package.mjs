/**
 * Post-build portal packager (run via `npm run package`, after tsc + vite build):
 *  - verifies dist/ total size ≤ 20 MB and < 1,500 files (CrazyGames limits)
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
const MAX_BYTES = 20 * 1024 * 1024;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(dist);
const total = files.reduce((a, f) => a + statSync(f).size, 0);
const html = readFileSync(join(dist, 'index.html'), 'utf8');

const fail = (msg) => {
  console.error(`✖ ${msg}`);
  process.exit(1);
};
if (total > MAX_BYTES) fail(`dist/ is ${(total / 1048576).toFixed(2)} MB (limit 20 MB)`);
if (files.length >= 1500) fail(`dist/ has ${files.length} files (limit < 1,500)`);
if (/(src|href)="\/(?!\/)/.test(html)) fail('index.html contains absolute "/" asset paths; set base: "./"');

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

const zipName = `${slug}-crazygames.zip`;
const zip = Buffer.concat([...locals, centralBuf, end]);
writeFileSync(join(root, zipName), zip);
console.log(`✔ dist/: ${files.length} files, ${(total / 1024).toFixed(1)} KB (limit 20 MB)`);
console.log(`✔ ${zipName}: ${(zip.length / 1024).toFixed(1)} KB`);
