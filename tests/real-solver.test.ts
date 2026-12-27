import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { FLOW_OBSTACLE_RECTS, FlowSimulation, MAX_FLOW_PARTICLES } from '../src/flowSimulation.ts';

for (const speed of [1, 2]) test(`real wasm flow ${speed}x keeps particle centers outside solid castle`, async () => {
  const source = await readFile(new URL('../public/pvfs_single.js', import.meta.url), 'utf8');
  let ready!: () => void;
  const initialized = new Promise<void>(resolve => { ready = resolve; });
  const context = vm.createContext({ Module: { onRuntimeInitialized: ready }, console, WebAssembly, URL, setTimeout, clearTimeout });
  vm.runInContext(source, context);
  await initialized;
  Object.assign(globalThis, { Module: context.Module });
  const flow = new FlowSimulation(0);
  try {
    for (let frame = 0; frame < 600; frame++) {
      flow.step(1 / 60, speed, speed);
      const m = context.Module;
      const count = m._pvfs_get_particle_count(flow.handle);
      assert.ok(count > 0 && count <= MAX_FLOW_PARTICLES, `frame ${frame}: invalid particle count ${count}`);
      const pos = new Float32Array(m.HEAPF32.buffer, m._pvfs_get_particle_positions(flow.handle), count * 2);
      assert.ok(pos.every(Number.isFinite), `frame ${frame}: non-finite particle position`);
      const inside = [];
      for (let i = 0; i < count; i++) {
        const x = pos[2*i], y = pos[2*i+1];
        if (FLOW_OBSTACLE_RECTS.some(([x1,y1,x2,y2]) => x > x1 + .01 && x < x2 - .01 && y > y1 + .01 && y < y2 - .01)) inside.push([x,y]);
      }
      assert.equal(inside.length, 0, `frame ${frame}: ${JSON.stringify(inside.slice(0,3))}`);
    }
  } finally { flow.destroy(); }
});
