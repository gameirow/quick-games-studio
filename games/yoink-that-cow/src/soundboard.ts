import { names, play, prepare, unlock } from './sound.ts';

/** ?sounds: every sound as a button, the new ones first, so they can be judged by ear. */
const NEW: [string, string][] = [
  ['tromShot', 'Slide Trombone: shot'], ['tromTugUp', 'Trombone tug 1'], ['tromTugDown', 'Trombone tug 2'], ['tromTugBlip', 'Trombone tug 3'], ['tromSad', 'Trombone stretch 1'], ['tromGliss', 'Trombone stretch 2'], ['tromWobble', 'Trombone stretch 3'], ['tromPop', 'Trombone launch 1'], ['tromTaDa', 'Trombone launch 2'], ['tromBlat', 'Trombone launch 3'], ['sweetShot', 'Sweet Tooth: shot'], ['sweetCrunch', 'Sweet tug 1'], ['sweetRattle', 'Sweet tug 2'], ['sweetSquish', 'Sweet tug 3'], ['sweetTaffy', 'Sweet stretch 1'], ['sweetFizz', 'Sweet stretch 2'], ['sweetChew', 'Sweet stretch 3'], ['sweetPop', 'Sweet launch 1'], ['sweetClink', 'Sweet launch 2'], ['sweetBurst', 'Sweet launch 3'], ['flushShot', 'Royal Flush: shot'], ['flushLever', 'Flush tug 1'], ['flushGurgle', 'Flush tug 2'], ['flushClunk', 'Flush tug 3'], ['flushFlush', 'Flush stretch 1'], ['flushPipes', 'Flush stretch 2'], ['flushRefill', 'Flush stretch 3'], ['flushPlop', 'Flush launch 1'], ['flushFanfare', 'Flush launch 2'], ['flushSplash', 'Flush launch 3'], ['cluckShot', 'Cluck Cannon: shot'], ['cluckTugUp', 'Cluck tug 1'], ['cluckTugDown', 'Cluck tug 2'], ['cluckTugTwice', 'Cluck tug 3'], ['cluckScream', 'Cluck stretch 1'], ['cluckWheeze', 'Cluck stretch 2'], ['cluckBawk', 'Cluck stretch 3'], ['cluckPop', 'Cluck launch 1'], ['cluckBokBawk', 'Cluck launch 2'], ['cluckHonk', 'Cluck launch 3'],
  ['mooShot', 'Moo-zooka: shot'], ['mooTugUp', 'Moo-zooka tug 1'], ['mooTugGrunt', 'Moo-zooka tug 2'], ['mooTugBell', 'Moo-zooka tug 3'], ['mooStretch', 'Moo-zooka stretch 1'], ['mooCan', 'Moo-zooka stretch 2: can'], ['mooRattle', 'Moo-zooka stretch 3: bell'], ['mooTwang', 'Moo-zooka launch 1'], ['mooDing', 'Moo-zooka launch 2'], ['mooPop', 'Moo-zooka launch 3'],
  ['coin', 'Coin'], ['register', 'Fifth coin, star prize, golden catch'], ['windup', 'Clock power-up'], ['cowbell', 'Bell power-up'], ['hayBoom', 'Hay bomb'], ['shimmer', 'Golden animal appears'],
  ['clack', 'Card: a row appears'], ['tally', 'Card: YOU EARN counting'], ['chime', 'Card: a star'],
  ['stick', 'Stick 1 (old)'], ['stickThwack', 'Stick 2'], ['stickSchlop', 'Stick 3'], ['stickBoink', 'Stick 4'],
  ['thudLand', 'Landing 1 (old)'], ['thudFlump', 'Landing 2'], ['thudBonk', 'Landing 3'], ['splat', 'Splat 1 (old)'], ['splatSquish', 'Splat 2'], ['splatPlop', 'Splat 3'],
  ['twangBoing', 'Launch: jaw harp'], ['whistleSlide', 'Flight: slide whistle'], ['wrongHonk', 'Wrong: clown horn'], ['wrongKazoo', 'Wrong: sad kazoo'], ['tweets', 'Dazed: birds'], ['cuckoo', 'Dazed: cuckoo'], ['wobble', 'Dazed: wobbly spring'],
  ['strike', 'Bull: bowling pins'], ['raspberry', 'Skunk: raspberry'], ['choir', 'Golden catch: choir'], ['sadTrombone', 'No stars: sad trombone'],
];
export function soundboard(): void {
  void prepare('moo'); void prepare('cluck'); void prepare('trombone'); void prepare('sweet'); void prepare('flush'); document.getElementById('hud')?.remove(); document.getElementById('c')?.remove();
  const css = 'button{font:inherit;margin:.25em;padding:.5em .8em;border:0;border-radius:.5em;background:#f7e7c0;color:#5b3413;cursor:pointer;box-shadow:0 .15em 0 #8a5528}button:active{transform:translateY(.1em)}';
  const page = document.createElement('div'); page.style.cssText = 'position:fixed;inset:0;overflow:auto;padding:1em;background:#8a5528;color:#fff;font:700 16px "Trebuchet MS",system-ui,sans-serif';
  const known = new Set(NEW.map(([k]) => k)), rest = names().filter((k) => !known.has(k));
  page.innerHTML = `<style>${css}</style><h2>New sounds</h2><div id="new"></div><h2>Everything else</h2><div id="old"></div>`; document.body.style.overflow = 'auto'; document.body.append(page);
  const add = (where: string, k: string, label: string) => { const b = document.createElement('button'); b.textContent = label; b.title = k; b.onclick = () => { unlock(); setTimeout(() => play(k), 30); }; page.querySelector(where)!.append(b); };
  for (const [k, l] of NEW) add('#new', k, l); for (const k of rest) add('#old', k, k);
}
