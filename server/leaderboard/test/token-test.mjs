// End-to-end test of CrazyGames token checks against a local `wrangler dev`.
// Signs tokens with a throwaway RSA key and serves its JWKS, so the Worker must be started with:
//   npx wrangler dev --port 8787 --var CG_GAME_ID_YEET:test-game --var CG_JWKS_URL:http://127.0.0.1:8799/jwks.json
import http from 'node:http';
import { generateKeyPairSync, createSign, randomBytes } from 'node:crypto';

const WORKER = 'http://127.0.0.1:8787/v1/yeet-and-upgrade/score';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'ingame-auth', alg: 'RS256', use: 'sig' };
const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;

const b64url = (buf) => Buffer.from(buf).toString('base64url');
function sign(payload, { kid = 'ingame-auth', key = privateKey } = {}) {
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid }));
  const body = b64url(JSON.stringify(payload));
  const s = createSign('RSA-SHA256').update(`${head}.${body}`).sign(key);
  return `${head}.${body}.${b64url(s)}`;
}

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ keys: [jwk] }));
});
await new Promise((r) => server.listen(8799, '127.0.0.1', r));

const now = Math.floor(Date.now() / 1000);
const good = { userId: 'UserAbc123', gameId: 'test-game', username: 'RustyCake.ZU9H', iat: now, exp: now + 3600 };
const guest = randomBytes(12).toString('hex');
const valid = sign(good);
const [h, , s] = valid.split('.');
const cases = [
  ['valid token -> signed-in player', sign(good), 'c:UserAbc123'],
  ['token for another game -> guest', sign({ ...good, gameId: 'other-game' }), 'g:'],
  ['expired token -> guest', sign({ ...good, exp: now - 10 }), 'g:'],
  ['signed by a different key -> guest', sign(good, { key: other }), 'g:'],
  ['unknown key id -> guest', sign(good, { kid: 'nope' }), 'g:'],
  ['payload edited after signing -> guest', `${h}.${b64url(JSON.stringify({ ...good, userId: 'Victim999' }))}.${s}`, 'g:'],
];

let failed = 0;
for (const [label, token, want] of cases) {
  const res = await fetch(WORKER, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score: 777, token, guest }),
  });
  const data = await res.json();
  const key = data.player?.key ?? `(error ${res.status} ${data.error})`;
  const ok = want === 'g:' ? key.startsWith('g:') : key === want;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${key}${data.player ? ' "' + data.player.name + '"' : ''}`);
}
server.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
