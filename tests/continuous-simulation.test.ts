import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOW_OBSTACLE_RECTS, FlowSimulation } from '../src/flowSimulation.ts';

test('flow emits each model, collides with controls, drains and stops after destroy', () => {
  const emitted: number[] = [];
  let updates = 0, collisions = 0, drains = 0, deleted = 0;
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity() {}, _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_add_particles_vel: (_s: number, n: number, id: number) => { emitted.push(id); return n; },
    _pvfs_update_sim_before_collisions: () => updates++,
    _pvfs_collide_particles_rect: () => collisions++,
    _pvfs_update_sim_after_collisions() {}, _pvfs_delete_particles: () => drains++,
    _pvfs_delete_sim: () => deleted++,
  } });
  const flow = new FlowSimulation();
  flow.step(1 / 30, 1, 1);
  assert.deepEqual(emitted, [0,1,2,3,4,5,6,7,8,9]);
  assert.equal(updates, 1);
  assert.equal(collisions, 10 * FLOW_OBSTACLE_RECTS.length);
  assert.equal(drains, 10);
  flow.destroy();
  flow.step(1 / 30, 1, 1);
  assert.equal(updates, 1);
  assert.equal(deleted, 1);
});
