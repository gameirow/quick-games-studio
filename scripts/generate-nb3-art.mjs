/**
 * Nano Banana 3 (gemini-nano-banana-3) Game Art Generator for Quick Games Studio.
 *
 * Uses your GEMINI_API_KEY (e.g., from Google AI Studio with Google AI Pro monthly credits).
 * Generates native RGBA transparent PNG sprites, seamless arena backdrops, and 16:9 CrazyGames thumbnails
 * directly into games/<slug>/public/art/ so the games pick them up automatically.
 *
 * Usage:
 *   npm install @google/genai   (in quick-games-studio root or scripts/)
 *   $env:GEMINI_API_KEY="your_key_here"
 *   node scripts/generate-nb3-art.mjs --game all
 *   node scripts/generate-nb3-art.mjs --game chomp-crown --only thumbnail
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

const ASSETS = {
  'chomp-crown': [
    {
      key: 'thumbnail',
      out: 'games/chomp-crown/public/art/thumbnail.png',
      aspectRatio: '16:9',
      background: 'opaque',
      imageSize: '1K',
      prompt:
        'Ultra-high-CTR CrazyGames thumbnail, ZERO text, ZERO letters, ZERO UI. Bold close-up action shot legible at 320x180: a chunky glossy emerald-and-gold toy-arcade cartoon snake wearing a tilted shiny gold crown, wide mischievous eyes, mouth open chomping a glowing golden apple, while a goofy coral-pink rival snake bursts into colorful sparkling candy gems and confetti in the sunny toy-park arena behind it. Juicy illustrated 3D-shaded toy-arcade style, thick clean outlines, glossy specular highlights, high contrast.',
    },
    {
      key: 'head',
      out: 'games/chomp-crown/public/art/snake-head.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single top-down 2D game sprite centered cleanly with generous padding: cute chunky glossy emerald-green toy-arcade snake head facing right (+X direction), big expressive cartoon eyes, tiny golden crown perched on top, cheeky smile, glossy toy vinyl highlights, thick dark-emerald comic outline, crisp edges, no drop shadow, transparent background.',
    },
    {
      key: 'rivalHead',
      out: 'games/chomp-crown/public/art/rival-head.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single top-down 2D game sprite centered cleanly with generous padding: goofy chunky glossy coral-orange toy-arcade rival snake head facing right (+X direction), wide silly cartoon eyes, tiny mischievous smirk, glossy toy vinyl shading, thick dark outline, crisp edges, no drop shadow, transparent background.',
    },
    {
      key: 'goldenFruit',
      out: 'games/chomp-crown/public/art/golden-fruit.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single top-down 2D arcade game pickup icon centered cleanly: a plump glossy golden candy apple with a tiny sparkly star leaf and warm shiny specular highlights, chunky illustrated toy-arcade game art style, crisp outline, no drop shadow, transparent background.',
    },
    {
      key: 'mysteryEgg',
      out: 'games/chomp-crown/public/art/mystery-egg.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single 2D arcade game item sprite centered cleanly: a glossy rainbow-spotted mystery surprise toy egg with a shiny gold ribbon band and subtle magical sparkle stars, juicy Nintendo-like toy-arcade game art style, bold clean outline, no drop shadow, transparent background.',
    },
    {
      key: 'chest',
      out: 'games/chomp-crown/public/art/mystery-chest.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single 2D mobile/web game UI icon centered cleanly: a chunky glossy royal-purple and gold toy-arcade treasure chest with a cute golden crown emblem lock, bright polished cartoon shading, thick outline, no drop shadow, transparent background.',
    },
    {
      key: 'arenaTile',
      out: 'games/chomp-crown/public/art/arena-tile.png',
      aspectRatio: '1:1',
      background: 'opaque',
      imageSize: '1K',
      prompt:
        'Seamless tileable top-down 2D game arena floor texture: soft sunlit pastel mint-and-cream toy playmat tiles with very subtle rounded geometric grid seams, faint pastel star speckles, low contrast so bright foreground game sprites pop clearly, clean illustrated toy-arcade style.',
    },
  ],
  'neon-vine': [
    {
      key: 'thumbnail',
      out: 'games/neon-vine/public/art/thumbnail.png',
      aspectRatio: '16:9',
      background: 'opaque',
      imageSize: '1K',
      prompt:
        'Ultra-high-CTR CrazyGames thumbnail, ZERO text, ZERO letters, ZERO UI. Bold close-up action shot legible at 320x180: a sleek glowing cyber-botanical neon snake made of luminous emerald circuit-vines and magenta bioluminescent petals lunging across a dark obsidian hex-grid greenhouse toward a radiant glowing golden cyber-lotus fruit, sparks and neon pollen trailing behind. High-contrast cyber-botanical neon illustrated art style, crisp silhouette, vibrant cyan, emerald, magenta and gold glow.',
    },
    {
      key: 'head',
      out: 'games/neon-vine/public/art/snake-head.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single top-down 2D game sprite centered cleanly with generous padding: sleek cyber-botanical neon serpent head facing right (+X direction), glowing emerald circuit-leaf scales, luminous cyan visor eyes, tiny glowing magenta petal crest, razor-crisp edges, vibrant bioluminescent neon accents, no outer drop shadow, transparent background.',
    },
    {
      key: 'lotusFruit',
      out: 'games/neon-vine/public/art/lotus-fruit.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single top-down 2D game pickup icon centered cleanly: a radiant cyber-botanical glowing neon lotus berry with translucent magenta-gold holographic petals and a bright energy core, crisp stylized sci-fi botanical art, no drop shadow, transparent background.',
    },
    {
      key: 'glitchPod',
      out: 'games/neon-vine/public/art/glitch-pod.png',
      aspectRatio: '1:1',
      background: 'transparent',
      imageSize: '1K',
      prompt:
        'Single top-down 2D game mystery pickup icon centered cleanly: a crystalline cyber-botanical mystery seed pod glowing electric cyan and ultraviolet with tiny floating geometric circuit spores around its core, crisp stylized game sprite, no drop shadow, transparent background.',
    },
    {
      key: 'arenaTile',
      out: 'games/neon-vine/public/art/arena-tile.png',
      aspectRatio: '1:1',
      background: 'opaque',
      imageSize: '1K',
      prompt:
        'Seamless tileable top-down 2D game floor texture: deep midnight obsidian greenhouse floor with ultra-subtle dark emerald circuit veins and faint geometric grid lines, low contrast dark backdrop so bright neon foreground snakes and fruits pop vividly, cyber-botanical aesthetic.',
    },
  ],
};

function parseArgs() {
  const args = process.argv.slice(2);
  let game = 'all';
  let only = '';
  let force = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--game' && args[i + 1]) game = args[++i];
    else if (args[i] === '--only' && args[i + 1]) only = args[++i];
    else if (args[i] === '--force') force = true;
  }
  return { game, only, force };
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('Missing GEMINI_API_KEY environment variable.');
    console.error('Claim your Google AI Pro monthly credits at https://aistudio.google.com, create an API key, then run:');
    console.error('  $env:GEMINI_API_KEY="YOUR_KEY"; node scripts/generate-nb3-art.mjs --game all');
    process.exit(1);
  }

  let GoogleGenAI;
  try {
    ({ GoogleGenAI } = await import('@google/genai'));
  } catch {
    console.error('Package @google/genai not installed yet. Run: npm install @google/genai');
    process.exit(1);
  }

  const { game, only, force } = parseArgs();
  const targets =
    game === 'all'
      ? [...ASSETS['chomp-crown'], ...ASSETS['neon-vine']]
      : ASSETS[game];

  if (!targets) {
    console.error(`Unknown --game "${game}". Use: all | chomp-crown | neon-vine`);
    process.exit(1);
  }

  const filtered = only ? targets.filter((a) => a.key === only) : targets;
  if (filtered.length === 0) {
    console.error(`No asset matching --only "${only}".`);
    process.exit(1);
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta', timeout: 300_000 },
  });

  console.log(`Generating ${filtered.length} Nano Banana 3 asset(s)...`);

  for (const spec of filtered) {
    const absOut = join(root, spec.out);
    if (!force && existsSync(absOut)) {
      console.log(`  [skip] ${spec.out} (already exists; pass --force to overwrite)`);
      continue;
    }

    process.stdout.write(`  [nb3]  ${spec.key} (${spec.background}, ${spec.aspectRatio})... `);
    try {
      const resp = await ai.interactions.create({
        model: 'gemini-nano-banana-3',
        input: spec.prompt,
        response_modalities: ['text', 'image'],
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'image',
          background: spec.background,
          mime_type: 'image/png',
          aspect_ratio: spec.aspectRatio,
          image_size: spec.imageSize,
        },
      });

      const img = resp.output_image;
      if (!img?.data) {
        console.log('FAILED (no image returned)');
        continue;
      }

      mkdirSync(dirname(absOut), { recursive: true });
      writeFileSync(absOut, Buffer.from(img.data, 'base64'));
      console.log(`SAVED -> ${spec.out}`);
    } catch (err) {
      console.log(`ERROR: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

void main();
