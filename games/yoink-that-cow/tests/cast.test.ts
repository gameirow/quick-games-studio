import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, MeshLambertMaterial, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Rig } from '../src/rig.ts';
import { kinds } from '../src/rules/places.ts';

const cast = new Set((['savanna', 'dino', 'city', 'swamp'] as const).flatMap(kinds));
cast.delete('penguin'); // shared with Frozen Bay
for (const kind of cast) {
  test(kind + ' exports a single skinned model that can run and stretch', async () => {
    const bytes = readFileSync(new URL('../public/art/' + kind + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
    const meshes: SkinnedMesh[] = [];
    scene.traverse(o => { if (o instanceof SkinnedMesh) meshes.push(o); });
    assert.equal(meshes.length, 1);
    const geo = meshes[0].geometry;
    assert.equal(geo.attributes.color.count, geo.attributes.position.count);
    const rig = new Rig({ kind, scene, material: new MeshLambertMaterial({vertexColors:true}) });
    for (const t of [0, 0.5, 1]) {
      rig.setFace(t, 1 + t * 0.85, 0.4 * (1 - t));
      rig.setLegs(3 * t, 1 - t, t);
      rig.setWings(t);
      rig.flop(1 / 60, t * 14);
      rig.setNeck(1 + t * (kind === 'longneck' || kind === 'ostrich' ? 3.1 : .9), .8 * t);
      rig.root.updateMatrixWorld(true);
      const box = new Box3().setFromObject(rig.root, true);
      assert.ok([...box.min, ...box.max].every(Number.isFinite));
      assert.ok(box.max.y - box.min.y > .7);
    }
  });
}
