// Prints database rows read/written per request (from the Worker's X-Rows-* headers).
// Run against `wrangler dev` after seeding: node test/seed.mjs 5000 <weekKey> + d1 execute.
import { randomBytes } from 'node:crypto';
const B = 'http://127.0.0.1:8787/v1/yeet-and-upgrade';
const guest = randomBytes(12).toString('hex');
const guest2 = randomBytes(12).toString('hex');
let key = '';
const show = async (label, res) => {
  const body = await res.json();
  if (body.player) key = body.player.key;
  const r = res.headers.get('x-rows-read'), w = res.headers.get('x-rows-written');
  const info = body.week ? `week #${body.week.rank}${body.week.approx ? ' (top ' + body.week.top + '%)' : ''} of ${body.week.total}` : body.entries ? `${body.entries.length} rows, me ${JSON.stringify(body.me)}, total ${body.total}` : JSON.stringify(body);
  console.log(`${label.padEnd(42)} read ${String(r).padStart(6)}  written ${String(w).padStart(3)}  | ${info}`);
};
const post = (score, g) => fetch(B + '/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ score, guest: g }) });
await show('submit: new player, median score (935)', await post(935, guest));
await show('submit: same player improves (1000)', await post(1000, guest));
await show('top 10 this week, with my row', await fetch(`${B}/top?board=week&limit=10&me=${encodeURIComponent(key)}`));
await show('top 10 all time, no row', await fetch(`${B}/top?board=all&limit=10`));
await show('submit: new player, top-10 score (8500)', await post(8500, guest2));
