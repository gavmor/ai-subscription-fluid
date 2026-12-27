import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOW_MAT_FLUID, FlowSimulation, modelCorrosionPower } from '../src/flowSimulation.ts';
import { MODELS } from '../src/data.ts';

test('flow emits fluid downward, scales corrosion power exponentially with intelligence, and stops after destroy', () => {
  const emitted: number[][] = [], gravity: number[][] = [], reactions: number[][] = [];
  let updates = 0, drains = 0, deleted = 0;
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity: (_s: number, ...g: number[]) => gravity.push(g), _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_set_material_physics() {}, _pvfs_set_material_phase() {}, _pvfs_set_material_springs() {},
    _pvfs_add_solid_rect: () => 5, _pvfs_build_springs: () => 1,
    _pvfs_set_reaction: (_s: number, ...args: number[]) => reactions.push(args),
    _pvfs_add_particles_vel: (_s: number, ...args: number[]) => { emitted.push(args); return args[0]; },
    _pvfs_update_sim_before_collisions: () => updates++,
    _pvfs_update_sim_after_collisions() {}, _pvfs_delete_particles: () => drains++,
    _pvfs_delete_sim: () => deleted++,
  } });

  const flow = new FlowSimulation(8); // Fable (intel 62)
  const slowFlow = new FlowSimulation(9); // DeepSeek (intel 38)
  const ratio = modelCorrosionPower(MODELS[8].intelligence) / modelCorrosionPower(MODELS[9].intelligence);
  assert.ok(Math.abs(ratio - 6) < 1e-6, `6x span from intel 38 to 62 (got ${ratio})`);
  assert.ok(Math.abs(reactions[0][2] / reactions[1][2] - 6) < 1e-6, 'reaction rate scales directly with intelligence power');
  slowFlow.destroy();

  flow.step(1 / 30, 1, 1);
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0][1], FLOW_MAT_FLUID);
  assert.equal(emitted[0][6], 0);
  assert.ok(emitted[0][7] > 0);
  assert.deepEqual(gravity[0], [0, 0.16]);
  assert.equal(updates, 1);
  assert.ok(drains > 0);

  flow.destroy();
  flow.step(1 / 30, 1, 1);
  assert.equal(updates, 1);
  assert.equal(deleted, 2);
});