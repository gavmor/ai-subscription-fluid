import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOW_OBSTACLE_RECTS, FlowSimulation, laneY } from '../src/flowSimulation.ts';
import { MODELS } from '../src/data.ts';

test('every chip rectangle is sent to the solver at each lane position', () => {
  const collisions: number[][] = [];
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity() {}, _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_add_particles_vel() {}, _pvfs_update_sim_before_collisions() {},
    _pvfs_collide_particles_rect: (_sim: number, ...rect: number[]) => collisions.push(rect),
    _pvfs_update_sim_after_collisions() {}, _pvfs_delete_particles() {}, _pvfs_delete_sim() {},
  } });
  const flow = new FlowSimulation();
  flow.step(1 / 30, 1, 1);
  assert.ok(FLOW_OBSTACLE_RECTS.length > 1, 'chip has a body and pins');
  const minX = Math.min(...FLOW_OBSTACLE_RECTS.map(r => r[0]));
  const maxX = Math.max(...FLOW_OBSTACLE_RECTS.map(r => r[2]));
  assert.ok(maxX - minX >= 30, 'chip is substantially wider than the old coupon');
  assert.deepEqual(collisions, MODELS.flatMap((_, i) => FLOW_OBSTACLE_RECTS.map(
    ([x1, y1, x2, y2]) => [x1, y1 + laneY(i), x2, y2 + laneY(i)],
  )));
  flow.destroy();
});