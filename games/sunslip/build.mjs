import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const template = await readFile('src/index.html', 'utf8');
const license = await readFile('node_modules/three/LICENSE', 'utf8');
const marker = '<script type="module" src="./main.js"></script>';
if (!template.includes(marker)) throw new Error('Missing game entry in src/index.html');

const bundle = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  legalComments: 'none',
  write: false
});
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = template.replace(marker, () => '<script>' + js + '</script>');
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html + '\r\n\n<!--\n' + license + '\n-->');
