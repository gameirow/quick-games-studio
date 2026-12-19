/**
 * Opens up the sharpest corners of every circuit by nudging the map's control points.
 *
 *   node scripts/widen_corners.mjs           report only
 *   node scripts/widen_corners.mjs --write   also rewrite the points in src/config.ts
 *
 * A corner is "too sharp" when the road turns more than TARGET_DEG within WINDOW_M metres of road.
 * Points move at most MAX_MOVE_M from where they started, and a move is refused if it brings two
 * parts of the road that are far apart along the lap closer than MIN_GAP_M (or closer than they
 * already were, if the map started tighter than that).
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';

const WINDOW_M = 40;
const TARGET_DEG = 68;
const MAX_MOVE_M = 45;
const MIN_GAP_M = 46;
/** Two road points closer than this along the lap are neighbours, not separate parts of the road. */
const NEIGHBOUR_ARC_M = 170;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const configPath = join(root, 'src', 'config.ts');
const write = process.argv.includes('--write');

const tmp = mkdtempSync(join(tmpdir(), 'widen-'));
const bundled = join(tmp, 'config.mjs');
execFileSync(process.execPath, [join(root, 'node_modules', 'esbuild', 'bin', 'esbuild'), configPath, '--bundle', '--format=esm', '--platform=node', `--outfile=${bundled}`, '--log-level=error']);
const { ORDERS } = await import(pathToFileURL(bundled).href);

function sampleTrack(points, closed, step) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'catmullrom', 0.42);
  const length = curve.getLength();
  const n = Math.max(50, Math.round(length / step));
  const pos = [];
  const yaw = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = curve.getPointAt(closed && i === n ? 0 : u);
    const t = curve.getTangentAt(closed && i === n ? 0 : u);
    pos.push([p.x, p.z]);
    yaw.push(Math.atan2(t.x, t.z));
  }
  return { length, n, ds: length / n, pos, yaw };
}

const wrap = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

/** Largest turn (degrees) within any WINDOW_M stretch, plus a penalty summed over every stretch. */
function sharpness(tr, closed) {
  const w = Math.max(1, Math.round(WINDOW_M / tr.ds));
  let worst = 0;
  let penalty = 0;
  const last = closed ? tr.n : tr.n - w;
  for (let i = 0; i < last; i++) {
    const j = (i + w) % tr.n;
    // accumulate so S-bends are not mistaken for straight road
    let turn = 0;
    for (let k = i; k < i + w; k++) turn += wrap(tr.yaw[(k + 1) % tr.n] - tr.yaw[k % tr.n]);
    const deg = Math.abs(turn) * (180 / Math.PI);
    if (deg > worst) worst = deg;
    if (deg > TARGET_DEG) penalty += (deg - TARGET_DEG) ** 2;
    void j;
  }
  return { worst, penalty };
}

/** Smallest distance between two road points that are not neighbours along the lap. */
function minGap(tr, closed) {
  const stride = Math.max(1, Math.round(5 / tr.ds));
  const idx = [];
  for (let i = 0; i < tr.n; i += stride) idx.push(i);
  let best = Infinity;
  for (let a = 0; a < idx.length; a++) {
    for (let b = a + 1; b < idx.length; b++) {
      let arc = (idx[b] - idx[a]) * tr.ds;
      if (closed) arc = Math.min(arc, tr.length - arc);
      if (arc < NEIGHBOUR_ARC_M) continue;
      const [x1, z1] = tr.pos[idx[a]];
      const [x2, z2] = tr.pos[idx[b]];
      const d = Math.hypot(x1 - x2, z1 - z2);
      if (d < best) best = d;
    }
  }
  return best;
}

function score(points, closed, original) {
  const tr = sampleTrack(points, closed, 2);
  const s = sharpness(tr, closed);
  let moved = 0;
  for (let i = 0; i < points.length; i++) moved += (points[i][0] - original[i][0]) ** 2 + (points[i][1] - original[i][1]) ** 2;
  return { tr, ...s, cost: s.penalty + moved * 0.02 };
}

const results = [];
const newPoints = [];
for (const order of ORDERS) {
  const closed = Boolean(order.closedLoop);
  const original = order.points.map((p) => [...p]);
  const pts = order.points.map((p) => [...p]);
  const before = score(pts, closed, original);
  const gapLimit = Math.min(MIN_GAP_M, minGap(before.tr, closed));
  let cur = before;

  const dirs = [];
  for (let a = 0; a < 8; a++) dirs.push([Math.cos((a * Math.PI) / 4), Math.sin((a * Math.PI) / 4)]);
  for (const step of [8, 4, 2, 1]) {
    let improved = true;
    let rounds = 0;
    while (improved && rounds < 12) {
      improved = false;
      rounds++;
      for (let i = 0; i < pts.length; i++) {
        for (const [dx, dz] of dirs) {
          const nx = pts[i][0] + dx * step;
          const nz = pts[i][1] + dz * step;
          if (Math.hypot(nx - original[i][0], nz - original[i][1]) > MAX_MOVE_M) continue;
          const prev = pts[i];
          pts[i] = [nx, nz];
          const cand = score(pts, closed, original);
          if (cand.cost < cur.cost - 1e-6 && minGap(cand.tr, closed) >= gapLimit) {
            cur = cand;
            improved = true;
          } else {
            pts[i] = prev;
          }
        }
      }
    }
  }
  const rounded = pts.map(([x, z]) => [Math.round(x), Math.round(z)]);
  const final = score(rounded, closed, original);
  newPoints.push(rounded);
  const maxMove = Math.max(...rounded.map((p, i) => Math.hypot(p[0] - original[i][0], p[1] - original[i][1])));
  results.push({
    id: order.id,
    name: order.name,
    'worst turn before': `${before.worst.toFixed(0)}°`,
    'worst turn after': `${final.worst.toFixed(0)}°`,
    'closest gap before': `${minGap(before.tr, closed).toFixed(0)}m`,
    'closest gap after': `${minGap(final.tr, closed).toFixed(0)}m`,
    'max point move': `${maxMove.toFixed(0)}m`,
    'length change': `${(final.tr.length - before.tr.length).toFixed(0)}m`,
  });
  process.stdout.write(`.`);
}
process.stdout.write(`\n(turn = most the road turns within ${WINDOW_M} m; target ${TARGET_DEG}°)\n`);
console.table(results);

if (write) {
  let src = readFileSync(configPath, 'utf8');
  const start = src.indexOf('export const ORDERS');
  let cursor = start;
  for (const pts of newPoints) {
    const open = src.indexOf('points: [', cursor);
    const close = src.indexOf('\n    ],', open);
    const lines = [];
    for (let i = 0; i < pts.length; i += 6) lines.push('      ' + pts.slice(i, i + 6).map(([x, z]) => `[${x}, ${z}]`).join(', ') + ',');
    const replacement = `points: [\n${lines.join('\n')}`;
    src = src.slice(0, open) + replacement + src.slice(close);
    cursor = open + replacement.length;
  }
  writeFileSync(configPath, src);
  console.log('Wrote new points to src/config.ts');
}
