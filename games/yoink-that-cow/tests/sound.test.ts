import assert from 'node:assert/strict';
import { test } from 'node:test';

// Node has no Web Audio: a bare buffer is all the synth needs to render into.
class FakeBuffer { length: number; private d: Float32Array; constructor(o: { length: number }) { this.length = o.length; this.d = new Float32Array(o.length); } getChannelData() { return this.d; } }
(globalThis as unknown as { AudioBuffer: unknown }).AudioBuffer = FakeBuffer;
const sound = await import('../src/sound.ts');

test('every sound, the guns\' own included, renders finite and audible', { timeout: 120_000 }, async () => {
  await Promise.all((['moo', 'cluck', 'trombone', 'sweet', 'flush'] as const).map((g) => sound.prepare(g)));
  while (sound.check().waiting > 0) await new Promise((ok) => setTimeout(ok, 50));
  const { bad, built } = sound.check();
  assert.ok(built > 150, `only ${built} sounds built`);
  assert.deepEqual(bad, [], `broken or silent: ${bad.join(', ')}`);
});
