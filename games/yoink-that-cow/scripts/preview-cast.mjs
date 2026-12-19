/** node scripts/preview-cast.mjs [output.html] — offline inspection copy, outside dist. */
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const names = {
  babydino: 'Baby dinosaur', trike: 'Triceratops', longneck: 'Long-neck', trex: 'T. rex',
  pigeon: 'Pigeon', keeper: 'Zookeeper', toad: 'Toad', gator: 'Alligator',
  bat: 'Fruit bat', ghost: 'Ghost', monkey: 'Monkey', zebra: 'Zebra',
  elephant: 'Elephant', lion: 'Lion', ostrich: 'Ostrich',
};
const assets = {};
for (const name of Object.keys(names)) {
  const path = './art/' + name + '.glb';
  assets[path] = 'data:model/gltf-binary;base64,' + readFileSync('public/' + path).toString('base64');
}
const js = await build({entryPoints:['scripts/studio.js'], bundle:true, write:false, minify:true, format:'iife'});
writeFileSync(process.argv[2] || 'animal-preview.html', `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Yoink That Cow! · Character studio</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#163748;background:#f6f1e4;font:16px system-ui,sans-serif}
header,footer,nav{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;padding:12px}
header{background:#163748;color:white;justify-content:space-between;padding:15px 4vw}strong{font:900 20px system-ui;letter-spacing:-.7px;color:#ffcc55}
select,button{font:inherit;font-weight:700;border:1px solid #16374833;background:#fffdfa;color:#163748;border-radius:12px;padding:8px 13px;cursor:pointer}
[aria-pressed=true]{background:#ffcb54;box-shadow:0 2px #b9731c}
main{position:relative;background:radial-gradient(ellipse at 50% 45%,#fcffed,#bcdfdb 78%,#9aced0)}
canvas{display:block;width:100%;height:62vh;touch-action:none;cursor:grab}
footer{padding-top:2px;font-size:13px;font-weight:600;opacity:.76}
@media(max-width:600px){header{justify-content:center}canvas{height:52vh}button{padding:7px 10px}}
</style>
<header><strong>YOINK THAT COW!</strong><div><button id="prev" aria-label="Previous">‹</button>
<select aria-label="Character">${Object.entries(names).map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')}</select>
<button id="next" aria-label="Next">›</button></div></header>
<main><canvas></canvas></main>
<nav><button data-pose="calm" aria-pressed="true">Calm</button><button data-pose="run">Run</button>
<button data-pose="yank">Yank!</button><button id="spin">Rotate</button><button id="wire">Wireframe</button><button id="reset">Reset view</button></nav>
<footer>Drag to turn · Scroll to zoom · Arrow keys to switch animals</footer>
<script>window.assets=${JSON.stringify(assets)};${js.outputFiles[0].text.replaceAll('</script','<\\/script')}</script></html>`);

