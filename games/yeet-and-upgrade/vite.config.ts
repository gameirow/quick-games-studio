import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const studioRoot = fileURLToPath(new URL('../..', import.meta.url));
const gameRoot = fileURLToPath(new URL('.', import.meta.url));

/**
 * Dev server only: POST /__clip?name=<take>&file=<frame> saves a promo-video frame to clips/<take>/<frame>
 * (sent by __clip.take() in clip mode, see src/main.ts). Never part of a build.
 */
function clipFrames(): Plugin {
  return {
    name: 'clip-frames',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__clip', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        const q = new URL(req.url ?? '', 'http://localhost').searchParams;
        const name = (q.get('name') ?? 'clip').replace(/[^\w-]/g, '') || 'clip';
        const file = (q.get('file') ?? '').replace(/[^\w.-]/g, '');
        if (!/^[\w-]+\.(jpg|png)$/.test(file)) {
          res.statusCode = 400;
          res.end('bad file name');
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const dir = join(gameRoot, 'clips', name);
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, file), Buffer.concat(chunks));
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({
  // Relative asset paths so the build works from any portal CDN sub-folder.
  base: './',
  plugins: [clipFrames()],
  server: {
    fs: { allow: [studioRoot] },
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
});
