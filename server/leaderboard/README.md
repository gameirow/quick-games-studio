# Studio leaderboard (Cloudflare Worker + D1)

One Worker serves the online leaderboards for every studio game. It has no dependencies, runs on
Cloudflare's free tier (about 100k requests a day) and doesn't go to sleep when traffic is quiet.

- `POST /v1/<game>/score` records a run. Only a player's best counts, kept per week and all time.
- `GET /v1/<game>/top?board=week|all` returns the top 10, plus the player's own row.
- `GET /privacy` is the privacy notice the games link to. CrazyGames asks for one when a game
  stores player data.

Weeks reset on **Monday 09:00 UTC**, the same moment as CrazyGames' own leaderboard seasons.

## CrazyGames rules this follows

These rules come from docs.crazygames.com (Requirements → Account integration, Technical; SDK → User, Leaderboards):

- **No typed names.** Signed-in players appear under their CrazyGames username. Guests get a
  generated name such as "Turbo Intern #42", so nobody has to moderate player text.
- **Verified identity.** The game sends the SDK's signed user token. The Worker checks its
  signature against CrazyGames' public keys and checks that it was issued for *your* game ID. A user
  ID sent by the browser is never trusted.
- **Privacy notice.** The Top tab shows a one-line notice with a link to `/privacy`.
- **CrazyGames' own leaderboard** is invite-only. Once your game is invited, set the API key secret
  (step 6). The Worker then also sends each signed-in player's new weekly best to CrazyGames.
  CrazyGames recommends sending scores from your own server rather than from the game.

## Score checks

The Worker refuses:
- a score above the game's maximum in `src/games.ts`. For Yeet & Upgrade that is 35,000 m: `games/yeet-and-upgrade/scripts/maxdist.ts` found 25,727 m as the best flight a fully upgraded CEO (top promotion) can make;
- unknown games and bad input;
- more than 30 requests a minute from one IP, and more than 8 a minute from one player.

The game itself only sends a run that beats your best this week. That blocks casual cheating. A
determined cheater can still send a fake score under the cap; you can then delete it with the
command in step 7.

## Staying inside the free plan

The free plan never bills: past its daily limits, requests fail until midnight UTC, and the game
then just shows "can't be reached right now". So what matters is how fast the limits are used up.
The daily limits are 100k requests, 5M database rows read and 100k rows written.

- **Read cost doesn't grow with the number of players.**
  - Totals and ranks far down the board come from `hist`, a running count of players per score
    bucket (`floor(sqrt(score))`, about 100 buckets).
  - Exact ranks are only counted among the top 100.
  - The top-10 list and the histogram are cached in memory for 10 s.
- **Far-down ranks are estimates**, which the game shows as "Top 25%".
  - On a 5,000-player test board, estimates were at most 18 places off and never more than 1
    percentage point off.
- **Writes happen only when a run beats the player's best** (on either board).

Measured on a local board of 5,000 players. Every response carries `X-Rows-Read` / `X-Rows-Written`
headers, so you can check the live numbers too:

| Request | Before | Now |
|---|---|---|
| Submit a run (median player) | 15,005 rows read | 287 read, 8 written |
| Submit an improved run | 17,054 read | 293 read, 8 written |
| Top 10 with your own row | 7,296 read | 163 read (0 when cached) |
| Top 10 only | 5,023 read | 63 read (0 when cached) |

Rough free-plan capacity: about 12,000 improved runs a day, with writes as the limit. Board views
cost almost nothing. Weekly boards older than 8 weeks are deleted now and then.

## Deploy (about 10 minutes)

Run these in `server/leaderboard`.

1. Create a free Cloudflare account at dash.cloudflare.com (you need to do this yourself).
2. Log in once:
   ```powershell
   npx wrangler login
   ```
3. Create the database, then paste the `database_id` it prints into `wrangler.jsonc`:
   ```powershell
   npx wrangler d1 create qgs-leaderboard
   ```
4. Create the tables, then deploy:
   ```powershell
   npm run db:remote
   ```
   ```powershell
   npm run deploy
   ```
   The deploy prints your URL, e.g. `https://qgs-leaderboard.<you>.workers.dev`.
5. Point the game at it: create `games/yeet-and-upgrade/.env.production` holding
   `VITE_LEADERBOARD_URL=https://qgs-leaderboard.<you>.workers.dev`, then run `npm run package` in the game folder.
6. **When the game is live on CrazyGames:**
   - Signed-in names: put the game ID from the Developer Portal (shown below the game name) in
     `wrangler.jsonc` as `"vars": { "CG_GAME_ID_YEET": "12345" }` and redeploy. Until then,
     everyone plays as a guest.
   - Also uncomment the CrazyGames SDK `<script>` tag in the game's `index.html`.
   - If CrazyGames invites the game to its own leaderboard, set the API key it gives you:
     `npx wrangler secret put CG_LB_KEY_YEET`
7. To remove a cheater's entries:
   `npx wrangler d1 execute qgs-leaderboard --remote --command "DELETE FROM scores WHERE game='yeet-and-upgrade' AND name='Sneaky Clerk #12'"`

## Local testing

```powershell
npm install
```
```powershell
npm run db:local
```
```powershell
npm run dev
```

The game's `.env.development.local` already points `npm run dev` at `http://127.0.0.1:8787`.

Benchmark: `node test/seed.mjs 5000 <week key, e.g. w2026-12-07>`, then
`npx wrangler d1 execute qgs-leaderboard --local --file=test/seed.sql`, then `npm run dev` and `node test/bench.mjs`.
Delete `.wrangler/state` afterwards to empty the local database.

`test/token-test.mjs` checks the sign-in rules end to end, using a throwaway signing key. Start the
Worker as its header says, then run `node test/token-test.mjs`. On 2026-12-09, all 6 cases passed:
- a valid token is accepted;
- tokens for another game, expired tokens, tokens signed by another key, an unknown key ID, and a
  token edited after signing all fall back to guest.

Not verifiable locally: the per-minute rate limits (the local emulator doesn't enforce them). Check
them after the first deploy.

## Adding another game

1. Add an entry to `GAMES` in `src/games.ts`: its slug, maximum score, and the names of its
   game-ID variable and API key secret. Then redeploy.
2. In the game, use `new Scoreboard('<slug>', import.meta.env.VITE_LEADERBOARD_URL)` from
   `shared/scoreboard.ts`.
