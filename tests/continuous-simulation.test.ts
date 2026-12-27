import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOW_DRAIN_MASK,
  FLOW_MAT_FLUID,
  FLOW_SOLID_MASK,
  FlowSimulation,
  QUOTA_CYCLE_SECONDS,
  modelCorrosionPower,
  modelQuota,
} from '../src/flowSimulation.ts';
import { MODELS } from '../src/data.ts';

function mockModule() {
  const emitted: number[][] = [], gravity: number[][] = [], reactions: number[][] = [], drainMasks: number[] = [];
  let updates = 0, deleted = 0;
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity: (_s: number, ...g: number[]) => gravity.push(g), _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_set_material_physics() {}, _pvfs_set_material_phase() {}, _pvfs_set_material_springs() {},
    _pvfs_add_solid_rect_aligned: () => 5, _pvfs_build_springs_mask: () => 1,
    _pvfs_set_reaction: (_s: number, ...args: number[]) => reactions.push(args),
    _pvfs_add_particles_vel: (_s: number, ...args: number[]) => { emitted.push(args); return args[0]; },
    _pvfs_update_sim_before_collisions: () => updates++,
    _pvfs_update_sim_after_collisions() {},
    _pvfs_delete_particles_masked: (_s: number, _x: number, _y: number, _r: number, mask: number) => drainMasks.push(mask),
    _pvfs_delete_sim: () => deleted++,
  } });
  return { emitted, gravity, reactions, drainMasks, getUpdates: () => updates, getDeleted: () => deleted };
}

test('flow emits fluid downward, scales corrosion power exponentially with intelligence, and stops after destroy', () => {
  const mock = mockModule();

  const flow = new FlowSimulation(8); // Fable (intel 62)
  const slowFlow = new FlowSimulation(9); // DeepSeek (intel 38)
  const ratio = modelCorrosionPower(MODELS[8].intelligence) / modelCorrosionPower(MODELS[9].intelligence);
  assert.ok(Math.abs(ratio - 6) < 1e-6, `6x span from intel 38 to 62 (got ${ratio})`);
  assert.equal(mock.reactions.length, 6, '3 obstacle reactions registered per simulation');
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(mock.reactions[i][2] / mock.reactions[i + 3][2] - 6) < 1e-6,
      `obstacle material ${i} reaction rate scales 6x from intel 38 to 62`);
  }
  slowFlow.destroy();

  flow.step(1 / 30, 1, 1);
  assert.equal(mock.emitted.length, 1);
  assert.equal(mock.emitted[0][1], FLOW_MAT_FLUID);
  assert.equal(mock.emitted[0][6], 0);
  assert.ok(mock.emitted[0][7] > 0);
  assert.deepEqual(mock.gravity[0], [0, 0.16]);
  assert.equal(mock.getUpdates(), 1);
  assert.ok(mock.drainMasks.length > 0);
  assert.ok(mock.drainMasks.every((m) => m === FLOW_DRAIN_MASK && (m & FLOW_SOLID_MASK) === 0),
    'floor drains only target runoff materials and never obstacle solids');

  flow.destroy();
  flow.step(1 / 30, 1, 1);
  assert.equal(mock.getUpdates(), 1);
  assert.equal(mock.getDeleted(), 2);
});

test('subscription models burst their per-dollar quota, stop emitting during cooldown, and refill on the next cycle', () => {
  const mock = mockModule();
  const fableSpec = modelQuota(MODELS[8]); // Fable (Ultra, 50% cap)
  const hydroSpec = modelQuota(MODELS[0]); // Hydrogen (Ultra 20x)
  assert.equal(fableSpec.payAsYouGo, false);
  assert.ok(fableSpec.cooldownDuration > hydroSpec.cooldownDuration, 'Fable spends more time in cooldown than Hydrogen');
  assert.ok(hydroSpec.cycleParticles > fableSpec.cycleParticles * 10, 'Hydrogen has >10x Fable token quota per dollar');

  const flow = new FlowSimulation(8); // Fable
  try {
    assert.equal(flow.getQuotaStatus().state, 'pouring');
    // Step 1 second (60 frames): Fable bursts all ~67 particles in 0.67s then enters cooldown.
    for (let f = 0; f < 60; f++) flow.step(1 / 60, 1, 1);
    const duringCooldown = flow.getQuotaStatus();
    assert.equal(duringCooldown.state, 'cooldown');
    assert.equal(duringCooldown.emittedTotal, fableSpec.cycleParticles);
    assert.ok(duringCooldown.cooldownRemaining > 8 && duringCooldown.cooldownRemaining < 9.5);

    // Step 5 more seconds in the middle of cooldown: zero new emissions.
    const callsBefore = mock.emitted.length;
    for (let f = 0; f < 300; f++) flow.step(1 / 60, 1, 1);
    assert.equal(mock.emitted.length, callsBefore, 'no particles emitted during cooldown');
    assert.equal(flow.getQuotaStatus().state, 'cooldown');

    // Finish the 10-second cycle and step slightly into cycle 2: quota refills and pouring resumes.
    for (let f = 0; f < 250; f++) flow.step(1 / 60, 1, 1);
    const cycle2 = flow.getQuotaStatus();
    assert.equal(cycle2.cycle, 2);
    assert.equal(cycle2.state, 'pouring');
    assert.ok(cycle2.emittedTotal > fableSpec.cycleParticles, 'pouring resumed after cooldown reset');
  } finally {
    flow.destroy();
  }
});

test('pay-as-you-go models pour steadily across full cycles with zero cooldown', () => {
  const mock = mockModule();
  const deepseekSpec = modelQuota(MODELS[9]);
  assert.equal(deepseekSpec.payAsYouGo, true);
  assert.equal(deepseekSpec.cooldownDuration, 0);

  const flow = new FlowSimulation(9); // DeepSeek
  try {
    const frames = QUOTA_CYCLE_SECONDS * 60;
    for (let f = 0; f < frames; f++) {
      flow.step(1 / 60, 1, 1);
      const status = flow.getQuotaStatus();
      assert.equal(status.state, 'payg');
      assert.equal(status.cooldownRemaining, 0);
      assert.equal(status.barFraction, 1);
    }
    const afterCycle = flow.getQuotaStatus();
    assert.ok(Math.abs(afterCycle.emittedTotal - deepseekSpec.cycleParticles) <= 1,
      `expected ~${deepseekSpec.cycleParticles} particles over 1 cycle, got ${afterCycle.emittedTotal}`);
    assert.ok(mock.emitted.length > 200, 'steady emissions throughout the cycle');
  } finally {
    flow.destroy();
  }
});

test('applyBrush dispatches focus, clamped stir, and rock-safe compact (/clear) calls', async () => {
  const { FLOW_COMPACT_MASK } = await import('../src/flowSimulation.ts');
  const attracts: number[][] = [];
  const drags: number[][] = [];
  const deletes: number[][] = [];
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity() {}, _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_set_material_physics() {}, _pvfs_set_material_phase() {}, _pvfs_set_material_springs() {},
    _pvfs_add_solid_rect_aligned: () => 5, _pvfs_build_springs_mask: () => 1,
    _pvfs_set_reaction() {}, _pvfs_add_particles_vel: () => 1,
    _pvfs_update_sim_before_collisions() {}, _pvfs_update_sim_after_collisions() {},
    _pvfs_attract_particles: (_s: number, ...args: number[]) => attracts.push(args),
    _pvfs_drag_particles: (_s: number, ...args: number[]) => drags.push(args),
    _pvfs_delete_particles_masked: (_s: number, ...args: number[]) => deletes.push(args),
    _pvfs_delete_sim() {},
  } });

  const flow = new FlowSimulation(0);
  try {
    flow.applyBrush('focus', 80, 220);
    assert.equal(attracts.length, 1);
    assert.equal(attracts[0][0], 80);
    assert.equal(attracts[0][1], 220);
    assert.ok(attracts[0][2] > 90 && attracts[0][3] > 0, 'focus brush attracts with wide pull radius');

    flow.applyBrush('stir', 110, 260, 40, -50);
    assert.equal(drags.length, 1);
    assert.deepEqual(drags[0].slice(3), [14, -14], 'stir brush clamps extreme pointer velocities');

    flow.applyBrush('compact', 120, 300);
    assert.equal(deletes.length, 1);
    const mask = deletes[0][3];
    assert.equal(mask, FLOW_COMPACT_MASK);
    assert.equal(mask & FLOW_SOLID_MASK, 0, 'compact brush never deletes obstacle solids');
    assert.equal(mask & (1 << FLOW_MAT_FLUID), 0, 'compact brush preserves fresh active fluid');
  } finally {
    flow.destroy();
  }
});