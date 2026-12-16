/**
 * Studio-wide multi-portal HTML5 packager (zero external dependencies).
 *
 * Usage (from inside any game folder, e.g. games/yeet-and-upgrade):
 *   node ../../scripts/package-game.mjs --portal all
 *   node ../../scripts/package-game.mjs --portal playgama
 *   node ../../scripts/package-game.mjs --portal gamepix
 *   node ../../scripts/package-game.mjs --portal itch
 *   node ../../scripts/package-game.mjs --portal crazygames
 *   node ../../scripts/package-game.mjs --portal crazygames --basic
 *   node ../../scripts/package-game.mjs --portal poki
 *   node ../../scripts/package-game.mjs --portal gamedistribution
 *   node ../../scripts/package-game.mjs --portal lagged
 *   node ../../scripts/package-game.mjs --portal y8
 *   node ../../scripts/package-game.mjs --portal gamemonetize
 *
 * Options:
 *   --game <path>       Path to game directory (defaults to cwd)
 *   --portal <name>     Target portal or "all" (falls back to PORTAL env var, then "crazygames")
 *   --basic             Build with VITE_ADS=off (for CrazyGames Basic Launch)
 *   --skip-build        Skip tsc + vite build and package existing dist/
 *   --out-dir <path>    Output directory for ZIPs (defaults to dist-portals/ inside the game folder;
 *                       set --out-dir . to write into the game root)
 *
 * Portal IDs (only needed for gamedistribution, lagged, y8, gamemonetize):
 *   Put them in <game>/portals.json or set env vars:
 *     GD_GAME_ID, LAGGED_DEV_ID, LAGGED_PUBLISHER_ID, Y8_APP_ID, Y8_GAME_ID, GM_GAME_ID
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';

const MAX_BYTES = 20 * 1024 * 1024;
const POKI_WARN_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 1500;

const STOREFRONT_COVERS = new Set([
  'art/thumbnail.png',
  'art/thumbnail.jpg',
  'art/cover-square.png',
  'art/cover-portrait.png',
]);

const ALL_PORTALS = [
  'playgama',
  'gamepix',
  'itch',
  'crazygames',
  'crazygames-basic',
  'poki',
  'gamedistribution',
  'lagged',
  'y8',
  'gamemonetize',
];

function parseArgs(argv) {
  const opts = {
    gameDir: process.cwd(),
    portal: process.env.PORTAL ?? 'crazygames',
    basic: process.env.VITE_ADS === 'off',
    skipBuild: false,
    outDir: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--game' && argv[i + 1]) opts.gameDir = resolve(argv[++i]);
    else if (a === '--portal' && argv[i + 1]) opts.portal = argv[++i].toLowerCase();
    else if (a === '--basic') opts.basic = true;
    else if (a === '--skip-build') opts.skipBuild = true;
    else if (a === '--out-dir' && argv[i + 1]) opts.outDir = argv[++i];
  }
  return opts;
}

function fail(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function loadPortalConfig(gameRoot) {
  const cfgPath = join(gameRoot, 'portals.json');
  let fileCfg = {};
  if (existsSync(cfgPath)) {
    try {
      fileCfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
    } catch (err) {
      fail(`Invalid JSON in ${cfgPath}: ${err.message}`);
    }
  }
  return {
    playgama: fileCfg.playgama ?? {},
    gamedistribution: {
      gameId: process.env.GD_GAME_ID || fileCfg.gamedistribution?.gameId || '',
    },
    lagged: {
      devId: process.env.LAGGED_DEV_ID || fileCfg.lagged?.devId || '',
      publisherId: process.env.LAGGED_PUBLISHER_ID || fileCfg.lagged?.publisherId || '',
    },
    y8: {
      appId: process.env.Y8_APP_ID || fileCfg.y8?.appId || '',
      gameId: process.env.Y8_GAME_ID || fileCfg.y8?.gameId || '',
    },
    gamemonetize: {
      gameId: process.env.GM_GAME_ID || fileCfg.gamemonetize?.gameId || '',
    },
  };
}

function runNodeTool(gameRoot, binRelPath, args, extraEnv = {}) {
  const binPath = join(gameRoot, 'node_modules', binRelPath);
  if (!existsSync(binPath)) {
    fail(`Missing ${binPath}. Run "npm install" inside ${gameRoot} first.`);
  }
  const res = spawnSync(process.execPath, [binPath, ...args], {
    cwd: gameRoot,
    env: { ...process.env, ...extraEnv },
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    fail(`${binRelPath} ${args.join(' ')} exited with status ${res.status ?? 1}`);
  }
}

/**
 * Strip any commented-out portal SDK references from index.html so no competitor portal URL
 * ever appears in a packaged build's HTML.
 */
function stripPortalComments(html) {
  return html
    .replace(/<!--[\s\S]*?Portal SDK script tags[\s\S]*?-->\s*/gi, '')
    .replace(/<!--\s*<script[^>]+(?:crazygames|poki|playgama|gamedistribution|gamepix|lagged|y8|gamemonetize)[^>]*><\/script>\s*-->\s*/gi, '');
}

function injectIntoHead(html, snippet) {
  if (!snippet) return html;
  const clean = stripPortalComments(html);
  const headMatch = clean.match(/<head[^>]*>/i);
  if (!headMatch) fail('index.html has no <head> tag');
  const idx = headMatch.index + headMatch[0].length;
  return `${clean.slice(0, idx)}\n    ${snippet.trim()}${clean.slice(idx)}`;
}

const EVENT_BRIDGE_SNIPPET =
  `window.__PORTAL_EVENTS__=window.__PORTAL_EVENTS__||[];` +
  `window.__PORTAL_ON_EVENT__=function(p,e){if(window.__PORTAL_SDK_EVENT_HANDLER__){window.__PORTAL_SDK_EVENT_HANDLER__(p,e);}else{window.__PORTAL_EVENTS__.push([p,e]);}};`;

function getPortalPlan(target, cfg) {
  switch (target) {
    case 'crazygames':
      return {
        key: 'crazygames',
        adsOff: false,
        suffix: 'crazygames',
        headSnippet: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
        extraFiles: [],
      };
    case 'crazygames-basic':
      return {
        key: 'crazygames-basic',
        adsOff: true,
        suffix: 'crazygames-basic',
        headSnippet: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
        extraFiles: [],
      };
    case 'poki':
      return {
        key: 'poki',
        adsOff: false,
        suffix: 'poki',
        headSnippet: '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>',
        extraFiles: [],
        warnBytes: POKI_WARN_BYTES,
      };
    case 'playgama': {
      const bridgeConfig =
        cfg.playgama && Object.keys(cfg.playgama).length > 0
          ? cfg.playgama
          : {
              advertisement: { interstitial: { autoShow: [] } },
              payments: { products: [] },
              leaderboards: [],
              social: { shares: [], invites: [], posts: [] },
              platforms: {},
            };
      return {
        key: 'playgama',
        adsOff: false,
        suffix: 'playgama',
        headSnippet: '<script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>',
        extraFiles: [
          {
            name: 'playgama-bridge-config.json',
            data: Buffer.from(JSON.stringify(bridgeConfig, null, 2) + '\n', 'utf8'),
          },
        ],
      };
    }
    case 'gamepix':
      return {
        key: 'gamepix',
        adsOff: false,
        suffix: 'gamepix',
        headSnippet: '<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>',
        extraFiles: [],
      };
    case 'gamedistribution': {
      const gameId = cfg.gamedistribution.gameId;
      if (!gameId) {
        return {
          key: 'gamedistribution',
          missingId: 'gamedistribution.gameId in portals.json (or GD_GAME_ID env var)',
        };
      }
      const snippet = [
        `<script>`,
        `window.__PORTAL_CONFIG__=${JSON.stringify({ portal: 'gamedistribution', gamedistribution: { gameId } })};`,
        EVENT_BRIDGE_SNIPPET,
        `window["GD_OPTIONS"]={gameId:${JSON.stringify(gameId)},debug:false,onEvent:function(e){window.__PORTAL_ON_EVENT__("gamedistribution",e);}};`,
        `(function(d,s,id){var js,fjs=d.getElementsByTagName(s)[0];if(d.getElementById(id))return;js=d.createElement(s);js.id=id;js.src="https://html5.api.gamedistribution.com/main.min.js";fjs.parentNode.insertBefore(js,fjs);}(document,"script","gamedistribution-jssdk"));`,
        `</script>`,
      ].join('');
      return {
        key: 'gamedistribution',
        adsOff: false,
        suffix: 'gamedistribution',
        headSnippet: snippet,
        extraFiles: [],
      };
    }
    case 'lagged': {
      const { devId, publisherId } = cfg.lagged;
      if (!devId || !publisherId) {
        return {
          key: 'lagged',
          missingId: 'lagged.devId + lagged.publisherId in portals.json (or LAGGED_DEV_ID / LAGGED_PUBLISHER_ID)',
        };
      }
      const snippet = [
        `<script>window.__PORTAL_CONFIG__=${JSON.stringify({ portal: 'lagged', lagged: { devId, publisherId } })};</script>`,
        `<script src="https://lagged.com/api/rev-share/lagged.js"></script>`,
      ].join('\n    ');
      return {
        key: 'lagged',
        adsOff: false,
        suffix: 'lagged',
        headSnippet: snippet,
        extraFiles: [],
      };
    }
    case 'y8': {
      const { appId, gameId } = cfg.y8;
      if (!appId || !gameId) {
        return {
          key: 'y8',
          missingId: 'y8.appId + y8.gameId in portals.json (or Y8_APP_ID / Y8_GAME_ID)',
        };
      }
      const snippet = [
        `<script>window.__PORTAL_CONFIG__=${JSON.stringify({ portal: 'y8', y8: { appId, gameId } })};</script>`,
        `<script src="https://cdn.y8.com/minimal-sdk/2-0/y8.min.js" async></script>`,
      ].join('\n    ');
      return {
        key: 'y8',
        adsOff: false,
        suffix: 'y8',
        headSnippet: snippet,
        extraFiles: [],
      };
    }
    case 'gamemonetize': {
      const gameId = cfg.gamemonetize.gameId;
      if (!gameId) {
        return {
          key: 'gamemonetize',
          missingId: 'gamemonetize.gameId in portals.json (or GM_GAME_ID env var)',
        };
      }
      const snippet = [
        `<script>`,
        `window.__PORTAL_CONFIG__=${JSON.stringify({ portal: 'gamemonetize', gamemonetize: { gameId } })};`,
        EVENT_BRIDGE_SNIPPET,
        `window.SDK_OPTIONS={gameId:${JSON.stringify(gameId)},onEvent:function(e){window.__PORTAL_ON_EVENT__("gamemonetize",e);}};`,
        `(function(a,b,c){var d=a.getElementsByTagName(b)[0];a.getElementById(c)||(a=a.createElement(b),a.id=c,a.src="https://api.gamemonetize.com/sdk.js",d.parentNode.insertBefore(a,d));})(document,"script","gamemonetize-sdk");`,
        `</script>`,
      ].join('');
      return {
        key: 'gamemonetize',
        adsOff: false,
        suffix: 'gamemonetize',
        headSnippet: snippet,
        extraFiles: [],
      };
    }
    case 'itch':
    case 'web':
    case 'none':
      return {
        key: target,
        adsOff: true,
        suffix: target === 'none' ? 'web' : target,
        headSnippet: '',
        extraFiles: [],
      };
    default:
      fail(
        `Unknown portal "${target}". Supported: all, crazygames, poki, playgama, gamepix, gamedistribution, lagged, y8, gamemonetize, itch, web`,
      );
  }
}

// --- minimal zero-dependency ZIP writer (deflate level 9) ---
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function createZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name: relName, data } of entries) {
    const name = Buffer.from(relName, 'utf8');
    const comp = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(0x00210000, 10);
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
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...locals, centralBuf, end]);
}

function readDistSnapshot(distDir) {
  const allFiles = walk(distDir);
  const entries = [];
  for (const fullPath of allFiles) {
    const rel = relative(distDir, fullPath).split(sep).join('/');
    if (STOREFRONT_COVERS.has(rel)) continue;
    entries.push({ name: rel, data: readFileSync(fullPath) });
  }
  return entries;
}

function packageSnapshot(snapshot, plan, slug, outDir) {
  let html = '';
  const entries = snapshot.map((entry) => {
    if (entry.name === 'index.html') {
      const rawHtml = entry.data.toString('utf8');
      html = plan.headSnippet ? injectIntoHead(rawHtml, plan.headSnippet) : stripPortalComments(rawHtml);
      return { name: 'index.html', data: Buffer.from(html, 'utf8') };
    }
    return entry;
  });

  if (!html) fail('dist/index.html not found');
  if (/(src|href)="\/(?!\/)/.test(html)) {
    fail('index.html contains absolute "/" asset paths; set base: "./" in vite.config.ts');
  }

  for (const extra of plan.extraFiles) {
    entries.push(extra);
  }

  const totalBytes = entries.reduce((sum, e) => sum + e.data.length, 0);
  if (totalBytes > MAX_BYTES) {
    fail(`[${plan.key}] bundle is ${(totalBytes / 1048576).toFixed(2)} MB (limit 20 MB)`);
  }
  if (entries.length >= MAX_FILES) {
    fail(`[${plan.key}] bundle has ${entries.length} files (limit < ${MAX_FILES})`);
  }

  mkdirSync(outDir, { recursive: true });
  const zipName = `${slug}-${plan.suffix}.zip`;
  const zipPath = join(outDir, zipName);
  const zipBuf = createZip(entries);
  writeFileSync(zipPath, zipBuf);

  const warn =
    plan.warnBytes && totalBytes > plan.warnBytes
      ? `  ⚠ ${(totalBytes / 1048576).toFixed(2)} MB exceeds Poki's ~8 MB initial-load guideline`
      : '';
  console.log(
    `✔ [${plan.key.padEnd(16)}] ${zipName} — ${entries.length} files, ${(totalBytes / 1024).toFixed(1)} KB raw / ${(zipBuf.length / 1024).toFixed(1)} KB zip${warn}`,
  );
  return zipPath;
}

// --- main ---
const opts = parseArgs(process.argv.slice(2));
const gameRoot = resolve(opts.gameDir);
const pkgPath = join(gameRoot, 'package.json');
if (!existsSync(pkgPath)) fail(`No package.json found in ${gameRoot}`);
const slug = JSON.parse(readFileSync(pkgPath, 'utf8')).name;
const cfg = loadPortalConfig(gameRoot);
const distDir = join(gameRoot, 'dist');
const outDir = opts.outDir ? resolve(gameRoot, opts.outDir) : join(gameRoot, 'dist-portals');

let requestedTargets;
if (opts.portal === 'all') {
  requestedTargets = ALL_PORTALS;
} else if (opts.portal === 'crazygames' && opts.basic) {
  requestedTargets = ['crazygames-basic'];
} else {
  requestedTargets = [opts.portal];
}

const plans = [];
const skipped = [];
for (const target of requestedTargets) {
  const plan = getPortalPlan(target, cfg);
  if (plan.missingId) {
    if (opts.portal === 'all') {
      skipped.push(plan);
    } else {
      fail(`Cannot package "${target}" yet — missing ${plan.missingId}`);
    }
  } else {
    plans.push(plan);
  }
}

const needAdsOn = plans.some((p) => !p.adsOff);
const needAdsOff = plans.some((p) => p.adsOff);

if (!opts.skipBuild) {
  console.log(`→ Typechecking ${slug}...`);
  runNodeTool(gameRoot, 'typescript/bin/tsc', ['--noEmit']);
}

let snapshotAdsOn = null;
let snapshotAdsOff = null;

if (opts.skipBuild) {
  if (!existsSync(distDir)) fail(`--skip-build passed, but ${distDir} does not exist`);
  const snap = readDistSnapshot(distDir);
  snapshotAdsOn = snap;
  snapshotAdsOff = snap;
} else {
  if (needAdsOn) {
    console.log(`→ Building ${slug} (ads enabled)...`);
    runNodeTool(gameRoot, 'vite/bin/vite.js', ['build'], { VITE_ADS: 'on' });
    snapshotAdsOn = readDistSnapshot(distDir);
  }
  if (needAdsOff) {
    console.log(`→ Building ${slug} (VITE_ADS=off for Basic Launch / itch / web)...`);
    runNodeTool(gameRoot, 'vite/bin/vite.js', ['build'], { VITE_ADS: 'off' });
    snapshotAdsOff = readDistSnapshot(distDir);
  }
}

console.log(`\n→ Packaging into ${relative(gameRoot, outDir) || '.'}/`);
for (const plan of plans) {
  const snap = plan.adsOff ? snapshotAdsOff : snapshotAdsOn;
  packageSnapshot(snap, plan, slug, outDir);
}

if (skipped.length > 0) {
  console.log('\nℹ Skipped portals that still need dashboard IDs (fill in portals.json to enable):');
  for (const s of skipped) {
    console.log(`  - ${s.key}: set ${s.missingId}`);
  }
}
