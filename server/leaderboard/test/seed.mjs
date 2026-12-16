// Writes test/seed.sql: N fake players for this week and all time (local benchmarking only).
import fs from 'node:fs';
const N = Number(process.argv[2] || 5000);
const week = process.argv[3];
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const lines = [];
const hist = new Map();
for (let i = 0; i < N; i++) {
  // Most players land a few hundred metres; a long tail reaches the weekend zone.
  const score = Math.max(5, Math.min(9000, Math.round(Math.exp(5.6 + rnd() * 1.4 + rnd() * 1.1))));
  for (const period of [week, 'all']) {
    const hk = period + "|" + Math.floor(Math.sqrt(score));
    hist.set(hk, (hist.get(hk) || 0) + 1);
    lines.push(`('yeet-and-upgrade','${period}','g:seed${i}','Seed Player #${i}',${score},${1000 + i})`);
  }
}
let sql = '';
for (let i = 0; i < lines.length; i += 500) sql += `INSERT INTO scores (game, period, player, name, score, updated_at) VALUES ${lines.slice(i, i + 500).join(',')};\n`;
const h = [...hist].map(([k, n]) => { const [p, b] = k.split("|"); return `('yeet-and-upgrade','${p}',${b},${n})`; });
sql += `INSERT INTO hist (game, period, bucket, n) VALUES ${h.join(",")};
`;
fs.writeFileSync(new URL('./seed.sql', import.meta.url), sql);
console.log(`seed.sql: ${N} players x 2 boards`);
