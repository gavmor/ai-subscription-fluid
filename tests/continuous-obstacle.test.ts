import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOW_MAT_BONE,
  FLOW_MAT_FLUID,
  FLOW_MAT_PLASTER,
  FLOW_MAT_STONE,
  FLOW_OBSTACLE_RECTS,
  FLOW_SOLID_MATERIALS,
  FlowSimulation,
} from '../src/flowSimulation.ts';

test('composite castle spawns soft sandstone, cut stone, and hard iron-granite bones with springs and openings intact', () => {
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
  const solidSet = new Set<number>(FLOW_SOLID_MATERIALS);
  assert.equal(solidRects.length, FLOW_OBSTACLE_RECTS.length);
  assert.ok(solidRects.every(([mat, , , , , locked]) => solidSet.has(mat) && locked === 1));
  for (const mat of FLOW_SOLID_MATERIALS) {
    assert.ok(solidRects.some(([m]) => m === mat), `expected rects for obstacle material ${mat}`);
  }
  assert.equal(flow.initialCastleParticles, FLOW_OBSTACLE_RECTS.length * 10);

  assert.equal(springBuilds.length, FLOW_SOLID_MATERIALS.length);
  assert.deepEqual(springBuilds.map(([m]) => m), [...FLOW_SOLID_MATERIALS]);

  assert.equal(reactions.length, FLOW_SOLID_MATERIALS.length);
  assert.ok(reactions.every(([attacker]) => attacker === FLOW_MAT_FLUID));
  const rateByMat = new Map(reactions.map(([, target, rate]) => [target, rate]));
  const plasterRate = rateByMat.get(FLOW_MAT_PLASTER)!;
  const stoneRate = rateByMat.get(FLOW_MAT_STONE)!;
  const boneRate = rateByMat.get(FLOW_MAT_BONE)!;
  assert.ok(plasterRate > stoneRate && stoneRate > boneRate && boneRate > 0,
    `expected corrosion rates sandstone (${plasterRate}) > stone (${stoneRate}) > bone (${boneRate}) > 0`);

  const solid = (x: number, y: number) => FLOW_OBSTACLE_RECTS.some(([x1, y1, x2, y2]) => x >= x1 && x < x2 && y >= y1 && y < y2);
  const matAt = (x: number, y: number) => FLOW_OBSTACLE_RECTS.find(([x1, y1, x2, y2]) => x >= x1 && x < x2 && y >= y1 && y < y2)?.[4];
  assert.ok(solid(380, 185), 'pointed central tower');
  assert.equal(matAt(380, 185), FLOW_MAT_PLASTER, 'soft sandstone spire tip');
  assert.equal(matAt(380, 282), FLOW_MAT_BONE, 'hard iron-granite rampart tie-beam');
  assert.ok(!solid(380, 235), 'tower window remains open');
  assert.ok(solid(330, 330), 'castle walls');
  assert.ok(!solid(380, 390), 'doorway remains open');
  flow.destroy();
});