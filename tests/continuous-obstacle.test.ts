import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOW_MAT_CASTLE, FLOW_MAT_FLUID, FLOW_OBSTACLE_RECTS, FlowSimulation } from '../src/flowSimulation.ts';

test('castle solid particles are spawned from FLOW_OBSTACLE_RECTS with springs and openings intact', () => {
  const solidRects: number[][] = [];
  const springBuilds: number[][] = [];
  const reactions: number[][] = [];
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity() {}, _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_set_material_physics() {}, _pvfs_set_material_phase() {}, _pvfs_set_material_springs() {},
    _pvfs_add_solid_rect: (_sim: number, mat: number, x1: number, y1: number, x2: number, y2: number, _sp: number, locked: number) => {
      solidRects.push([mat, x1, y1, x2, y2, locked]);
      return 10;
    },
    _pvfs_build_springs: (_sim: number, mat: number, r: number) => { springBuilds.push([mat, r]); return 1; },
    _pvfs_set_reaction: (_sim: number, ...args: number[]) => { reactions.push(args); },
    _pvfs_clear_reactions() {},
    _pvfs_add_particles_vel() {}, _pvfs_update_sim_before_collisions() {},
    _pvfs_update_sim_after_collisions() {}, _pvfs_delete_particles() {}, _pvfs_delete_sim() {},
  } });

  const flow = new FlowSimulation(0);
  assert.equal(solidRects.length, FLOW_OBSTACLE_RECTS.length);
  assert.ok(solidRects.every(([mat, , , , , locked]) => mat === FLOW_MAT_CASTLE && locked === 1));
  assert.equal(flow.initialCastleParticles, FLOW_OBSTACLE_RECTS.length * 10);
  assert.equal(springBuilds.length, 1);
  assert.equal(springBuilds[0][0], FLOW_MAT_CASTLE);
  assert.equal(reactions.length, 1);
  assert.equal(reactions[0][0], FLOW_MAT_FLUID);
  assert.equal(reactions[0][1], FLOW_MAT_CASTLE);
  assert.ok(reactions[0][2] > 0, 'corrosion rate positive by default');

  const solid = (x: number, y: number) => FLOW_OBSTACLE_RECTS.some(([x1, y1, x2, y2]) => x >= x1 && x < x2 && y >= y1 && y < y2);
  assert.ok(solid(380, 185), 'pointed central tower');
  assert.ok(!solid(380, 235), 'tower window');
  assert.ok(solid(330, 330), 'castle walls');
  assert.ok(!solid(380, 390), 'doorway');
  flow.destroy();
});