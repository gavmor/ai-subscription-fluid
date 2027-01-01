import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOW_DRAIN_MASK,
  FLOW_MAT_FLUID,
  FLOW_SOLID_MASK,
  FlowSimulation,
  SESSION_WINDOW_SECONDS,
  WEEK_WINDOW_SECONDS,
  WEEKS_PER_MONTH,
  MONTH_WINDOW_SECONDS,
  modelCorrosionPower,
  modelQuota, expectedCorrosionPower } from '../src/flowSimulation.ts';
import { MODELS, planTerms, setGooglePool } from '../src/data.ts';

const DEEPSEEK = MODELS.find((m) => m.name === 'DeepSeek')!;
const FABLE = MODELS.find((m) => m.name === 'Fable')!;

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

  const flow = new FlowSimulation(5); // Astra (intel 61)
  const slowFlow = new FlowSimulation(10); // DeepSeek (intel 38)
  const ratio = modelCorrosionPower(62) / modelCorrosionPower(38);
  assert.ok(Math.abs(ratio - 6) < 1e-6, `6x span from intel 38 to 62 (got ${ratio})`);
  const astraRatio = expectedCorrosionPower(MODELS[5]) / expectedCorrosionPower(DEEPSEEK);
  assert.equal(mock.reactions.length, 6, '3 obstacle reactions registered per simulation');
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(mock.reactions[i][2] / mock.reactions[i + 3][2] - astraRatio) < 1e-6,
      `obstacle material ${i} reaction rate scales with intelligence`);
  }
  slowFlow.destroy();

  flow.step(1 / 30, 1);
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
  flow.step(1 / 30, 1);
  assert.equal(mock.getUpdates(), 1);
  assert.equal(mock.getDeleted(), 2);
});

test('subscription models enforce 5h session bursts nested inside a 7d weekly cap and refill next week', () => {
  const mock = mockModule();
  const astraSpec = modelQuota(MODELS[5]); // Astra (ChatGPT Plus)
  const hydroSpec = modelQuota(MODELS[0]); // Hydrogen (Google AI Pro)
  assert.equal(astraSpec.payAsYouGo, false);
  assert.ok(astraSpec.weeklyLockoutDuration > hydroSpec.weeklyLockoutDuration,
    'Astra spends far more time in weekly lockout than Hydrogen');
  assert.ok(hydroSpec.weekParticles > astraSpec.weekParticles * 4,
    'Hydrogen has >4x Astra weekly token quota at the same $20/month');
  assert.ok(Math.abs(astraSpec.sessionsToExhaustWeek - 4) < 0.1,
    'uniform 0.25 session share drains weekly pool in 4 sessions');

  const flow = new FlowSimulation(5); // Astra
  try {
    assert.equal(flow.getQuotaStatus().state, 'pouring');
    // Session 1 (t = 0..1.5s): Astra bursts its session particles then enters 5h session cooldown.
    for (let f = 0; f < 90; f++) flow.step(1 / 60, 1);
    const s1Cooldown = flow.getQuotaStatus();
    assert.equal(s1Cooldown.state, 'session_cooldown');
    assert.equal(s1Cooldown.session, 1);
    assert.equal(s1Cooldown.week, 1);
    assert.equal(s1Cooldown.emittedTotal, astraSpec.sessionParticles);
    assert.ok(Math.abs(s1Cooldown.weekFraction - (1 - astraSpec.sessionParticles / astraSpec.weekParticles)) < 1e-6, 'session share of 7d pool spent after Session 1');
    assert.ok(s1Cooldown.cooldownRemaining > 3.5 && s1Cooldown.cooldownRemaining <= SESSION_WINDOW_SECONDS);

    // Stay in Session 1 cooldown (t = 1.5..4.5s): zero emissions.
    const callsS1 = mock.emitted.length;
    for (let f = 0; f < 180; f++) flow.step(1 / 60, 1);
    assert.equal(mock.emitted.length, callsS1, 'no particles emitted during 5h cooldown');
    assert.equal(flow.getQuotaStatus().state, 'session_cooldown');

    // Run through Sessions 2-4 to t = 16s: Astra exhausts its pool and hits the 7d weekly cap.
    for (let f = 0; f < 690; f++) flow.step(1 / 60, 1);
    const weeklyCap = flow.getQuotaStatus();
    assert.equal(weeklyCap.state, 'weekly_cap');
    assert.equal(weeklyCap.session, 4);
    assert.equal(weeklyCap.week, 1);
    assert.equal(weeklyCap.sessionFraction, 0);
    assert.equal(weeklyCap.emittedTotal, astraSpec.weekParticles);
    assert.ok(weeklyCap.cooldownRemaining > 13 && weeklyCap.cooldownRemaining < 15);

    // Run through Sessions 5..6 (t = 16..29.5s): locked out with zero emissions.
    const callsLocked = mock.emitted.length;
    for (let f = 0; f < 810; f++) flow.step(1 / 60, 1);
    assert.equal(mock.emitted.length, callsLocked, 'no particles emitted during 7d weekly lockout');
    assert.equal(flow.getQuotaStatus().state, 'weekly_cap');

    // Cross 30s into Week 2: both tiers reset and pouring resumes.
    for (let f = 0; f < 45; f++) flow.step(1 / 60, 1);
    const week2 = flow.getQuotaStatus();
    assert.equal(week2.week, 2);
    assert.equal(week2.session, 1);
    assert.equal(week2.state, 'pouring');
    assert.ok(week2.emittedTotal > astraSpec.weekParticles, 'pouring resumed after weekly reset');
  } finally {
    flow.destroy();
  }
});

test('pay-as-you-go caps monthly only, at the dollar equivalent', () => {
  const mock = mockModule();
  const spec = modelQuota(DEEPSEEK);
  assert.equal(spec.payAsYouGo, true);
  assert.ok(Math.abs(spec.emitRate * spec.weekWindow - spec.weekParticles) < 1, 'paced evenly across the month');
  assert.equal(spec.sessionParticles, spec.weekParticles, 'no session wall: whole month spendable');
  assert.equal(spec.sessionCooldownDuration, 0, 'no hourly cap');
  assert.ok(Math.abs(spec.weekWindow - WEEK_WINDOW_SECONDS * WEEKS_PER_MONTH) < 1e-9, 'monthly window');

  const flow = new FlowSimulation(10); // DeepSeek
  try {
    let sawCooldown = false;
    let sawMonthlyCap = false;
    const frames = Math.ceil(spec.weekWindow * 60);
    for (let f = 0; f < frames; f++) {
      flow.step(1 / 60, 1);
      const st = flow.getQuotaStatus().state;
      if (st === 'session_cooldown') sawCooldown = true;
      if (st === 'weekly_cap') sawMonthlyCap = true;
    }
    assert.equal(sawCooldown, false, 'never session-cools');
    assert.equal(sawMonthlyCap, false, 'paced: never locks out');
    const after = flow.getQuotaStatus();
    assert.ok(Math.abs(after.emittedTotal - spec.weekParticles) <= 2,
      `expected ~${spec.weekParticles} particles over the month, got ${after.emittedTotal}`);
    assert.ok(mock.emitted.length > 10);
  } finally {
    flow.destroy();
  }
});

test('unspawned particles at solver capacity are refunded back to quota budgets', () => {
  let allowSpawn = false;
  Object.assign(globalThis, { Module: {
    _pvfs_new_sim: () => 1, _pvfs_set_sim_size() {}, _pvfs_set_max_particles() {},
    _pvfs_set_sim_gravity() {}, _pvfs_add_material() {}, _pvfs_set_parameters() {},
    _pvfs_set_material_physics() {}, _pvfs_set_material_phase() {}, _pvfs_set_material_springs() {},
    _pvfs_add_solid_rect_aligned: () => 5, _pvfs_build_springs_mask: () => 1,
    _pvfs_set_reaction() {},
    _pvfs_add_particles_vel: (_s: number, count: number) => (allowSpawn ? count : 0),
    _pvfs_update_sim_before_collisions() {}, _pvfs_update_sim_after_collisions() {},
    _pvfs_delete_particles_masked() {}, _pvfs_delete_sim() {},
  } });

  const flow = new FlowSimulation(5); // Astra
  try {
    // Blocked at particle cap for 0.5s: neither session nor weekly quota should leak.
    for (let f = 0; f < 30; f++) flow.step(1 / 60, 1);
    const blocked = flow.getQuotaStatus();
    assert.equal(blocked.emittedTotal, 0);
    assert.equal(blocked.sessionFraction, 1);
    assert.equal(blocked.weekFraction, 1);
    assert.equal(blocked.state, 'pouring');

    // Unblock capacity: full Session 1 quota is still available and pours completely.
    allowSpawn = true;
    for (let f = 0; f < 120; f++) flow.step(1 / 60, 1);
    const afterUnblock = flow.getQuotaStatus();
    assert.equal(afterUnblock.emittedTotal, modelQuota(MODELS[5]).sessionParticles);
    assert.equal(afterUnblock.state, 'session_cooldown');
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
test('$200 budget switches plan tiers: Fable capped subscription, Google Ultra, pay-as-you-go scales', () => {
  const fable20 = modelQuota(FABLE, 20);
  const fable200 = modelQuota(FABLE, 200);
  assert.equal(fable20.payAsYouGo, true, 'Fable at $20 is usage credits at list');
  assert.equal(fable200.payAsYouGo, false, 'Fable at $200 is Claude Ultra subscription');
  assert.ok(Math.abs(fable200.sessionsToExhaustWeek - 2) < 0.05, '50% cap drains weekly pool in 2 sessions');
  setGooglePool('antigravity');
  const hydro200 = modelQuota(MODELS[0], 200);
  assert.ok(hydro200.weekParticles > fable200.weekParticles * 10, 'Hydrogen Ultra pool dwarfs capped Fable');
  setGooglePool('third-party');
  const deepseek200 = modelQuota(DEEPSEEK, 200);
  assert.equal(deepseek200.payAsYouGo, true);
});

test('local RTX 3090 paces steadily at hardware rate, and pours nothing at $20', () => {
  const local = MODELS.find((m) => m.provider === 'Local RTX 3090');
  const at200 = modelQuota(local, 200);
  assert.equal(at200.steady, true);
  assert.equal(at200.payAsYouGo, false, 'hardware is not pay-as-you-go');
  assert.equal(at200.weeklyLockoutDuration, 0, 'no weekly wall on a card you own');
  assert.equal(at200.sessionCooldownDuration, 0, 'no 5h session wall either');
  assert.ok(Math.abs(at200.emitRate * MONTH_WINDOW_SECONDS - at200.weekParticles) < 1,
    'even pacing across the whole month clock');
  const at20 = modelQuota(local, 20);
  assert.equal(at20.weekParticles, 0, 'capital alone busts $20: zero, not one particle');
  assert.equal(at20.emitRate, 0);
});

test('Google third-party pool replaces only the $200 Google terms, by 15-55x', () => {
  for (const m of MODELS) {
    setGooglePool('antigravity');
    const base20 = planTerms(m, 20).tokensPerDollar;
    const base200 = planTerms(m, 200).tokensPerDollar;
    setGooglePool('third-party');
    assert.equal(planTerms(m, 20).tokensPerDollar, base20, `${m.name} $20 unchanged`);
    const ratio = base200 / planTerms(m, 200).tokensPerDollar;
    if (m.provider === 'Google') {
      assert.ok(ratio > 15 && ratio < 55, `${m.name} ${ratio}`);
      assert.ok(Math.abs(planTerms(m, 200).tokensPerDollar - 183.5 / m.blendedPrice / 200) < 1e-9);
    } else {
      assert.ok(ratio === 1 || (base200 === 0 && planTerms(m, 200).tokensPerDollar === 0), `${m.name} unchanged`);
    }
  }
});

test('two-scrubber allocation preserves the other ratio and sums to one pool', async () => {
  const { scrubShares, defaultAllocation, shareFor, initialDollars } = await import('../src/data.ts');
  const start = [0.5, 0.3, 0.2];
  const d0 = scrubShares(start, 0, 0.8);
  assert.ok(Math.abs(d0[0] - 0.8) < 1e-9);
  assert.ok(Math.abs(d0[1] / d0[2] - 0.3 / 0.2) < 1e-9, 'divider 0 preserves share[1]:share[2]');
  const d1 = scrubShares(start, 1, 0.6);
  assert.ok(Math.abs(d1[0] + d1[1] - 0.6) < 1e-9);
  assert.ok(Math.abs(d1[0] / d1[1] - 0.5 / 0.3) < 1e-9, 'divider 1 preserves share[0]:share[1]');
  for (const s of [d0, d1]) assert.ok(Math.abs(s[0] + s[1] + s[2] - 1) < 1e-9);
  assert.deepEqual(scrubShares([1, 0, 0], 0, 0.4), [0.4, 0.3, 0.3], 'zero ratio splits evenly');
  const alloc = defaultAllocation();
  assert.ok(Math.abs(shareFor(0, 20, alloc) - 1 / 4) < 1e-9, 'Google pool split in quarters (incl. Helium)');
  assert.equal(shareFor(10, 20, alloc), 1, 'single-model provider holds whole budget');
  assert.equal(shareFor(9, 20, alloc), 0, 'Fable not in Claude Pro pool');
  assert.ok(Math.abs(shareFor(9, 200, alloc) - 1 / 4) < 1e-9, 'Fable joins Claude Ultra pool, four-way split with Haiku');
  assert.ok(Math.abs(shareFor(6, 20, alloc) - 1 / 3) < 1e-9, 'Haiku in Claude Pro pool');
  const four = scrubShares([0.25, 0.25, 0.25, 0.25], 1, 0.8);
  assert.ok(Math.abs(four[0] + four[1] - 0.8) < 1e-9 && Math.abs(four[2] - four[3]) < 1e-9, 'four-way scrub preserves both ratios');
  assert.equal(initialDollars(20), 180, 'nine providers x $20');
  assert.equal(initialDollars(200), 1800);
});

test('all lanes share one month clock and reset together', () => {
  mockModule();
  const sub = new FlowSimulation(MODELS.findIndex((m) => m.name === 'Astra'));
  const payg = new FlowSimulation(MODELS.findIndex((m) => m.name === 'DeepSeek'));
  try {
    const frames = Math.ceil(MONTH_WINDOW_SECONDS * 60) + 30;
    for (let f = 0; f < frames; f++) { sub.step(1 / 60, 1); payg.step(1 / 60, 1); }
    assert.equal(sub.getQuotaStatus().week, 1, 'subscription week counter resets at month boundary');
    assert.equal(sub.getQuotaStatus().state, 'pouring');
    assert.equal(payg.getQuotaStatus().state, 'pouring', 'pay-as-you-go refills at the same boundary');
  } finally {
    sub.destroy(); payg.destroy();
  }
});

test('plan lanes spend the whole budget across the slider mix', async () => {
  const { planLane } = await import('../src/flowSimulation.ts');
  const { defaultAllocation, monthlyTokens, poolModels, shareFor } = await import('../src/data.ts');
  const alloc = defaultAllocation();
  for (const provider of ['Google', 'OpenAI', 'Anthropic']) {
    const lane = planLane(provider, 20, alloc);
    const expected = poolModels(provider, 20).reduce(
      (sum, i) => sum + monthlyTokens(MODELS[i], 20) * shareFor(i, 20, alloc), 0);
    assert.ok(Math.abs(lane.totalTokens - expected) < 1e-9, provider);
    assert.ok(lane.quota.weekParticles > 0, provider);
    assert.ok(lane.power > 0 && lane.intel > 0, provider);
  }
});

test('subscription session allowances always drain within their window', async () => {
  const { planLane, SESSION_WINDOW_SECONDS } = await import('../src/flowSimulation.ts');
  const { defaultAllocation } = await import('../src/data.ts');
  for (const budget of [20, 200] as const) {
    for (const provider of ['Google', 'OpenAI', 'Anthropic', 'Ollama Cloud']) {
      const lane = planLane(provider, budget, defaultAllocation());
      assert.ok(lane.quota.sessionBurstDuration <= SESSION_WINDOW_SECONDS / 2 + 1e-9,
        `${provider} $${budget} burst ${lane.quota.sessionBurstDuration}`);
      assert.ok(lane.quota.emitRate * SESSION_WINDOW_SECONDS >= lane.quota.sessionParticles,
        `${provider} $${budget} cannot spend its session`);
    }
  }
});

test('Meta third-party allowance is zero; API terms price at list', async () => {
  const { MODELS, planTerms, setMetaPool } = await import('../src/data.ts');
  const ember = MODELS.find((m) => m.name === 'Muse Ember 1.1')!;
  setMetaPool('third-party');
  assert.equal(planTerms(ember, 20).tokensPerDollar, 0);
  assert.equal(planTerms(ember, 200).tokensPerDollar, 0);
  setMetaPool('api');
  assert.ok(Math.abs(planTerms(ember, 20).tokensPerDollar - 1 / 0.14) < 0.001);
  setMetaPool('third-party');
});
