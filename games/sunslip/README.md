# SUNSLIP 2.0

Open **index.html** directly in a WebGL 2 browser. The game works offline and needs no install.

**Storm Chase** takes you through seven regions on an endless slope. Collect gold rings, follow turquoise launch ramps and avoid marked rocks. Chain carves, close calls and varied tricks to earn Sunrush, which grants speed, protection and double points. The browser stores your best score and distance locally when storage is available.

**Free Ride** lets you choose any starting region and ride without the storm.

| Action | Controls |
| --- | --- |
| Carve, tuck, brake | A/D, W, S or arrow keys |
| Jump | Space |
| Spin or flip | Tap A/D or W/S while airborne |
| Grab | Hold Shift in the air |
| Look back, cycle camera, hide HUD | Q, C, H |
| Pause, restart | Esc or P, R |
| Fullscreen, sound, music | F, M, N |
| Slow motion in Free Ride | Hold E |

On touchscreens use the arrows to turn or spin. In the air, Tuck and Brake flip, and Jump grabs.

## Development

Use Node.js 22 and run `npm ci` in this directory.

- `npm run dev` starts Vite with the editable files in `src/`.
- `npm run build` bundles the game and Three.js into a standalone `dist/index.html`.
- `npm run preview` serves the production build.
- `npm run offline` builds and refreshes the checked-in playable copy at the root of this folder.

The Three.js MIT license is embedded in the offline HTML.
