import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOW_MAT_BONE,
  FLOW_MAT_FLUID,
  FLOW_MAT_PLASTER,
  FLOW_MAT_STONE,
  FLOW_OBSTACLE_RECTS,
  FLOW_SOLID_MASK,
  FLOW_SOLID_MATERIALS,
  FlowSimulation,
} from '../src/flowSimulation.ts';

test('composite castle spawns soft sandstone, cut stone, and hard iron-granite bones with springs and openings intact', () => {
  const solidRects: number[][] = [];
  const springMasks: number[][] = [];
  const reactions: number[][] = [];
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity() {}, _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_set_material_physics() {}, _pvfs_set_material_phase() {}, _pvfs_set_material_springs() {},
    _pvfs_add_solid_rect_aligned: (
      _sim: number, mat: number, x1: number, y1: number, x2: number, y2: number,
      _sp: number, locked: number, _bs: number, ox: number, oy: number,
    ) => {
      solidRects.push([mat, x1, y1, x2, y2, locked, ox, oy]);
      return 10;
    },
    _pvfs_build_springs_mask: (_sim: number, mask: number, r: number) => { springMasks.push([mask, r]); return 1; },
    _pvfs_set_reaction: (_sim: number, ...args: number[]) => { reactions.push(args); },
    _pvfs_clear_reactions() {},
    _pvfs_add_particles_vel() {}, _pvfs_update_sim_before_collisions() {},
    _pvfs_update_sim_after_collisions() {}, _pvfs_delete_particles_masked() {}, _pvfs_delete_sim() {},
  } });

  const flow = new FlowSimulation(0);
  const solidSet = new Set<number>(FLOW_SOLID_MATERIALS);
  assert.equal(solidRects.length, FLOW_OBSTACLE_RECTS.length);
  assert.ok(solidRects.every(([mat, , , , , locked]) => solidSet.has(mat) && locked === 1));
  for (const mat of FLOW_SOLID_MATERIALS) {
    assert.ok(solidRects.some(([m]) => m === mat), `expected rects for obstacle material ${mat}`);
  }
  assert.equal(flow.initialCastleParticles, FLOW_OBSTACLE_RECTS.length * 10);

  assert.equal(springMasks.length, 0, 'fully locked obstacles skip redundant spring networks');

  // Load-bearing obstacles weld cross-material springs across sandstone, stone, and iron-granite.
  const depTree = new FlowSimulation(0, undefined, undefined, 'deptree', 'native');
  assert.equal(springMasks.length, 1);
  assert.equal(springMasks[0][0], FLOW_SOLID_MASK);
  depTree.destroy();

  assert.equal(reactions.length, FLOW_SOLID_MATERIALS.length * 2);
  assert.ok(reactions.every(([attacker]) => attacker === FLOW_MAT_FLUID));
  const rateByMat = new Map(reactions.slice(0, FLOW_SOLID_MATERIALS.length).map(([, target, rate]) => [target, rate]));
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

test('all eight obstacle blueprints have 42x32 grids, distinct silhouettes, selective anchors on load-bearing shapes, and valid composition remaps', async () => {
  const {
    COMPOSITION_IDS,
    OBSTACLE_PRESETS,
    buildObstacleRects,
    obstacleMaterialShares,
  } = await import('../src/flowSimulation.ts');

  assert.equal(OBSTACLE_PRESETS.length, 8);
  const signatures = new Set<string>();
  for (const preset of OBSTACLE_PRESETS) {
    assert.equal(preset.grid.length, 42, `${preset.id} must be 42 rows tall`);
    for (const row of preset.grid) {
      assert.equal(row.length, 32, `${preset.id} row must be 32 cols wide`);
      assert.match(row, /^[.S#B]+$/, `${preset.id} row contains only valid material chars`);
    }
    const nativeShares = obstacleMaterialShares(preset.id, 'native');
    assert.ok(nativeShares[FLOW_MAT_PLASTER] > 0, `${preset.id} native has sandstone`);
    assert.ok(nativeShares[FLOW_MAT_STONE] > 0, `${preset.id} native has cut stone`);
    assert.ok(nativeShares[FLOW_MAT_BONE] > 0, `${preset.id} native has iron-granite bones`);
    signatures.add(preset.grid.join(''));

    for (const comp of COMPOSITION_IDS) {
      const rects = buildObstacleRects(preset.id, comp);
      assert.ok(rects.length > 0, `${preset.id}:${comp} yields obstacle rects`);
      if (preset.loadBearing) {
        assert.ok(rects.some((r) => r[5] === 1), `${preset.id}:${comp} has locked anchor pins`);
        assert.ok(rects.some((r) => r[5] === 0), `${preset.id}:${comp} has unlocked spring-suspended spans`);
      } else {
        assert.ok(rects.every((r) => r[5] === 1), `${preset.id}:${comp} is fully anchored`);
      }
    }

    // Composition invariants
    const softShares = obstacleMaterialShares(preset.id, 'soft');
    assert.equal(softShares[FLOW_MAT_PLASTER], 1);
    const stoneShares = obstacleMaterialShares(preset.id, 'stone');
    assert.equal(stoneShares[FLOW_MAT_STONE], 1);
    const armoredShares = obstacleMaterialShares(preset.id, 'armored');
    assert.equal(armoredShares[FLOW_MAT_PLASTER], 0);
    const invertedShares = obstacleMaterialShares(preset.id, 'inverted');
    assert.ok(Math.abs(invertedShares[FLOW_MAT_PLASTER] - nativeShares[FLOW_MAT_BONE]) < 1e-9);
    assert.ok(Math.abs(invertedShares[FLOW_MAT_BONE] - nativeShares[FLOW_MAT_PLASTER]) < 1e-9);
  }
  assert.equal(signatures.size, 8, 'all eight obstacle shapes are distinct');
});