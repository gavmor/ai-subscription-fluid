import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOW_OBSTACLE_RECTS, FlowSimulation } from '../src/flowSimulation.ts';

test('the visible castle rectangles are exactly the solver obstacles, including openings', () => {
  const collisions: number[][] = [];
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity() {}, _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_add_particles_vel() {}, _pvfs_update_sim_before_collisions() {},
    _pvfs_collide_particles_rect: (_sim: number, ...rect: number[]) => collisions.push(rect),
    _pvfs_update_sim_after_collisions() {}, _pvfs_delete_particles() {}, _pvfs_delete_sim() {},
  } });
  const flow = new FlowSimulation(0);
  flow.step(1 / 30, 1, 1);
  assert.deepEqual(collisions, FLOW_OBSTACLE_RECTS);
  const solid = (x: number, y: number) => FLOW_OBSTACLE_RECTS.some(([x1,y1,x2,y2]) => x >= x1 && x < x2 && y >= y1 && y < y2);
  assert.ok(solid(380, 185), 'pointed central tower');
  assert.ok(!solid(380, 235), 'tower window');
  assert.ok(solid(330, 330), 'castle walls');
  assert.ok(!solid(380, 390), 'doorway');
  flow.destroy();
});