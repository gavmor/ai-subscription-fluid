import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOW_OBSTACLE_RECTS, FlowSimulation } from '../src/flowSimulation.ts';

test('flow emits only the selected model downward and stops after destroy', () => {
  const emitted: number[][] = [], gravity: number[][] = [];
  let updates = 0, collisions = 0, drains = 0, deleted = 0;
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity: (_s: number, ...g: number[]) => gravity.push(g), _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_add_particles_vel: (_s: number, ...args: number[]) => { emitted.push(args); },
    _pvfs_update_sim_before_collisions: () => updates++,
    _pvfs_collide_particles_rect: () => collisions++,
    _pvfs_update_sim_after_collisions() {}, _pvfs_delete_particles: () => drains++,
    _pvfs_delete_sim: () => deleted++,
  } });
  const flow = new FlowSimulation(3);
  flow.step(1 / 30, 1, 1);
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0][1], 3);
  assert.equal(emitted[0][6], 0);
  assert.ok(emitted[0][7] > 0);
  assert.deepEqual(gravity, [[0, 0.08]]);
  assert.equal(updates, 1);
  assert.equal(collisions, FLOW_OBSTACLE_RECTS.length);
  assert.ok(drains > 0);
  flow.destroy();
  flow.step(1 / 30, 1, 1);
  assert.equal(updates, 1);
  assert.equal(deleted, 1);
});