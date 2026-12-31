import { test } from 'node:test';
import assert from 'node:assert/strict';
import createPVFS from 'liquid-layers-wasm';
import {
  DEFAULT_FLOW_MODELS,
  FLOW_LANES,
  FLOW_MAT_BONE,
  FLOW_MAT_GAS,
  FLOW_MAT_PLASTER,
  FLOW_MAT_SLUDGE,
  FLOW_MAT_STONE,
  FLOW_WIDTH,
  FLOW_HEIGHT,
  FlowSimulation,
  MAX_FLOW_PARTICLES,
} from '../src/flowSimulation.ts';

const isSolid = (m: number) => m === FLOW_MAT_PLASTER || m === FLOW_MAT_STONE || m === FLOW_MAT_BONE;

test('real wasm corrosive flow strips soft sandstone faster than hard iron-granite bones under two-tier quotas', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });

  const runModel = (modelIdx: number, frames = 420, velocity = 1) => {
    const flow = new FlowSimulation(modelIdx);
    let sawGas = false, sawFlash = false, sawSludge = false, sawSessionCooldown = false, sawWeeklyCap = false;
    try {
      for (let frame = 0; frame < frames; frame++) {
        flow.step(1 / 60, velocity);
        const status = flow.getQuotaStatus();
        if (status.state === 'session_cooldown') sawSessionCooldown = true;
        if (status.state === 'weekly_cap') sawWeeklyCap = true;
        const count = m._pvfs_get_particle_count(flow.handle!);
        assert.ok(count > 0 && count <= MAX_FLOW_PARTICLES, `frame ${frame}: invalid particle count ${count}`);
        const mats = new Uint8Array(m.HEAPU8.buffer, m._pvfs_get_particle_material_ids(flow.handle!), count);
        const flash = new Uint8Array(m.HEAPU8.buffer, m._pvfs_get_particle_reaction_flash(flow.handle!), count);
        if (!sawGas && mats.includes(FLOW_MAT_GAS)) sawGas = true;
        if (!sawSludge && mats.includes(FLOW_MAT_SLUDGE)) sawSludge = true;
        if (!sawFlash && flash.some((v) => v > 0)) sawFlash = true;
      }
      const count = m._pvfs_get_particle_count(flow.handle!);
      const pos = new Float32Array(m.HEAPF32.buffer, m._pvfs_get_particle_positions(flow.handle!), count * 2);
      assert.ok(pos.every(Number.isFinite), 'all particle positions stay finite');
      assert.equal(m._pvfs_get_dropped_count(flow.handle!), 0, 'zero NaN drops');
      const mats = new Uint8Array(m.HEAPU8.buffer, m._pvfs_get_particle_material_ids(flow.handle!), count);
      let castleRemaining = 0;
      for (let i = 0; i < count; i++) if (isSolid(mats[i])) castleRemaining++;
      return {
        initialCastle: flow.initialCastleParticles,
        castleRemaining,
        integrity: flow.getCastleIntegrity(),
        plasterIntegrity: flow.getMaterialIntegrity(FLOW_MAT_PLASTER),
        stoneIntegrity: flow.getMaterialIntegrity(FLOW_MAT_STONE),
        boneIntegrity: flow.getMaterialIntegrity(FLOW_MAT_BONE),
        status: flow.getQuotaStatus(),
        sawGas,
        sawSludge,
        sawFlash,
        sawSessionCooldown,
        sawWeeklyCap,
      };
    } finally { flow.destroy(); }
  };

  const fable = runModel(5, 1020, 1);    // Astra on Plus (bursts -> 5h cooldowns -> 7d weekly cap)
  const deepseek = runModel(10, 420, 1); // pay-as-you-go API (steady uncapped stream)
  const hydro = runModel(0, 360, 1.5);  // Hydrogen high jet velocity stability & differential wear check

  assert.ok(fable.castleRemaining < fable.initialCastle, `Astra corroded castle (${fable.initialCastle} -> ${fable.castleRemaining})`);
  assert.ok(fable.integrity < 0.99 && fable.plasterIntegrity < 0.95,
    `Astra reduced castle integrity (${(fable.integrity * 100).toFixed(1)}%, sandstone ${(fable.plasterIntegrity * 100).toFixed(1)}%)`);
  assert.ok(fable.sawSludge, 'dissolved castle formed sludge');
  assert.ok(fable.sawGas, 'reaction nucleated rising gas bubbles');
  assert.ok(fable.sawFlash, 'reaction boundary triggered reactionFlash');
  assert.equal(fable.sawSessionCooldown, true, 'Astra entered 5h session cooldown after Session 1 burst');
  assert.equal(fable.sawWeeklyCap, true, 'Astra hit 7d weekly cap after Session 2 burst');
  assert.equal(fable.status.state, 'weekly_cap');

  assert.equal(deepseek.sawSessionCooldown, false, 'DeepSeek monthly cap only: no session cooldown');
  assert.equal(deepseek.sawWeeklyCap, false, 'DeepSeek pay-as-you-go never hits weekly cap');
  assert.notEqual(deepseek.status.state, 'weekly_cap');
  assert.ok(deepseek.castleRemaining < deepseek.initialCastle, 'DeepSeek corroded castle steadily');

  assert.ok(hydro.castleRemaining < hydro.initialCastle, `Hydrogen corroded castle (${hydro.initialCastle} -> ${hydro.castleRemaining})`);
  assert.equal(hydro.sawSessionCooldown, true, 'Hydrogen enters 5h session cooldown after its 4.2s burst');
  assert.ok(hydro.plasterIntegrity < hydro.boneIntegrity,
    `soft sandstone (${(hydro.plasterIntegrity * 100).toFixed(1)}%) eroded significantly faster than hard iron-granite bones (${(hydro.boneIntegrity * 100).toFixed(1)}%)`);
  assert.ok(hydro.stoneIntegrity < hydro.boneIntegrity,
    `cut stone (${(hydro.stoneIntegrity * 100).toFixed(1)}%) eroded faster than hard iron-granite bones (${(hydro.boneIntegrity * 100).toFixed(1)}%)`);
});

test('real wasm flow resize keeps 1:1 pixels, anchors composite castle at bottom, and preserves corrosion state', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });
  const flow = new FlowSimulation(0, 253, 500); // Hydrogen (4.24s burst per 5s session)
  const castleBounds = () => {
    const count = m._pvfs_get_particle_count(flow.handle!);
    const pos = new Float32Array(m.HEAPF32.buffer, m._pvfs_get_particle_positions(flow.handle!), count * 2);
    const mats = new Uint8Array(m.HEAPU8.buffer, m._pvfs_get_particle_material_ids(flow.handle!), count);
    const charges = new Float32Array(m.HEAPF32.buffer, m._pvfs_get_particle_charges(flow.handle!), count);
    let sumX = 0, maxY = -Infinity, n = 0;
    for (let i = 0; i < count; i++) {
      // Measure intact anchored castle particles (unlocked corroded crumbs < 0.28 fall freely to the floor).
      if (isSolid(mats[i]) && charges[i] >= 0.28) {
        sumX += pos[2 * i];
        if (pos[2 * i + 1] > maxY) maxY = pos[2 * i + 1];
        n++;
      }
    }
    return { meanX: n ? sumX / n : 0, maxY };
  };
  try {
    for (let f = 0; f < 180; f++) flow.step(1 / 60, 1);
    const beforeIntegrity = flow.getCastleIntegrity();
    assert.ok(beforeIntegrity < 1, 'corrosion started before resize');

    flow.resize(640, 1080);
    assert.equal(flow.width, 640);
    assert.equal(flow.height, 1080);
    for (let f = 0; f < 240; f++) flow.step(1 / 60, 1);
    const fsBounds = castleBounds();
    assert.ok(Math.abs(fsBounds.meanX - 320) < 15, `castle centered horizontally (${fsBounds.meanX.toFixed(1)} vs 320)`);
    assert.ok(fsBounds.maxY > 980 && fsBounds.maxY < 1070, `castle anchored near bottom (${fsBounds.maxY.toFixed(1)} in 1080px tall lane)`);
    assert.ok(flow.getCastleIntegrity() < beforeIntegrity, 'corrosion continued cleanly after resize');

    flow.resize(253, 500);
    assert.equal(flow.width, 253);
    assert.equal(flow.height, 500);
    for (let f = 0; f < 120; f++) flow.step(1 / 60, 1);
    const cardBounds = castleBounds();
    assert.ok(Math.abs(cardBounds.meanX - 126.5) < 15, `castle returned centered (${cardBounds.meanX.toFixed(1)} vs 126.5)`);
    assert.ok(cardBounds.maxY > 400 && cardBounds.maxY < 490, `castle anchored near card bottom (${cardBounds.maxY.toFixed(1)})`);
    assert.equal(m._pvfs_check_finite(flow.handle!), -1);
    assert.equal(m._pvfs_get_dropped_count(flow.handle!), 0);
  } finally { flow.destroy(); }
});

test('three side-by-side comparison lanes run independently with distinct quota schedules at 1:1 pixels', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });
  const laneW = Math.floor(FLOW_WIDTH / FLOW_LANES);
  const lanes = DEFAULT_FLOW_MODELS.map((idx) => new FlowSimulation(idx, laneW, FLOW_HEIGHT));
  try {
    // Run 3 seconds: DeepSeek is PAYG pouring; Hydrogen and Astra have drained their session allowances into 5h cooldown.
    for (let f = 0; f < 180; f++) {
      for (const lane of lanes) lane.step(1 / 60, 1);
    }
    assert.equal(lanes[0].getQuotaStatus().state, 'pouring');
    assert.equal(lanes[1].getQuotaStatus().state, 'session_cooldown');
    assert.equal(lanes[2].getQuotaStatus().state, 'session_cooldown');

    const fsLaneW = Math.floor(1920 / FLOW_LANES);
    for (const lane of lanes) lane.resize(fsLaneW, 1080);
    for (let f = 0; f < 360; f++) {
      for (const lane of lanes) lane.step(1 / 60, 1);
    }
    // By t = 9s Astra is in session cooldown; run on to its 7d weekly cap.
    for (let f = 0; f < 480; f++) {
      for (const lane of lanes) lane.step(1 / 60, 1);
    }
    assert.equal(lanes[2].getQuotaStatus().state, 'weekly_cap');
    const [deepseekInt, hydrogenInt, fableInt] = lanes.map((l) => l.getCastleIntegrity());
    assert.ok(hydrogenInt < fableInt,
      `Hydrogen's larger quota eroded more total castle (${(hydrogenInt * 100).toFixed(1)}%) than capped Astra (${(fableInt * 100).toFixed(1)}%)`);
    assert.ok(deepseekInt < 1 && fableInt < 1, 'all three lanes corroded their castles');
    for (const lane of lanes) {
      assert.equal(m._pvfs_check_finite(lane.handle!), -1);
      assert.equal(m._pvfs_get_dropped_count(lane.handle!), 0);
    }
  } finally {
    for (const lane of lanes) lane.destroy();
  }
});

test('all six obstacle shapes run stably, vault iron-granite dome is watertight, and soft vs armored contrast is large', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });
  const { FLOW_MAT_FLUID, FLOW_MAT_SPENT, OBSTACLE_IDS } = await import('../src/flowSimulation.ts');

  for (const id of OBSTACLE_IDS) {
    const flow = new FlowSimulation(0, 253, 500, id, 'native');
    try {
      assert.ok(flow.initialCastleParticles > 500 && flow.initialCastleParticles < 4500,
        `${id}: unexpected initial solid particle count ${flow.initialCastleParticles}`);
      for (let f = 0; f < 180; f++) flow.step(1 / 60, 1);
      assert.ok(flow.getCastleIntegrity() < 1, `${id}: corrosion progressed`);
      assert.equal(m._pvfs_check_finite(flow.handle!), -1, `${id}: all particles finite`);
      assert.equal(m._pvfs_get_dropped_count(flow.handle!), 0, `${id}: zero NaN drops`);
    } finally {
      flow.destroy();
    }
  }

  // Watertightness check: Armored Vault iron-granite dome stops falling fluid from reaching the soft core.
  const vault = new FlowSimulation(0, 253, 500, 'vault', 'native');
  try {
    const offsetY = (500 - 45) - (180 + 43 * 5);
    let leakedInside = 0;
    for (let f = 0; f < 300; f++) {
      vault.step(1 / 60, 1);
      const count = m._pvfs_get_particle_count(vault.handle!);
      const pos = new Float32Array(m.HEAPF32.buffer, m._pvfs_get_particle_positions(vault.handle!), count * 2);
      const mats = new Uint8Array(m.HEAPU8.buffer, m._pvfs_get_particle_material_ids(vault.handle!), count);
      for (let i = 0; i < count; i++) {
        if (mats[i] === FLOW_MAT_FLUID || mats[i] === FLOW_MAT_SPENT) {
          const x = pos[2 * i], y = pos[2 * i + 1];
          if (x > 91 && x < 161 && y > offsetY + 245 && y < offsetY + 355) leakedInside++;
        }
      }
    }
    assert.equal(leakedInside, 0, 'zero fluid particles leaked through the watertight iron-granite vault dome');
    assert.equal(vault.getMaterialIntegrity(FLOW_MAT_PLASTER), 1, 'soft sandstone treasury stayed 100% protected inside vault');
    assert.ok(vault.getMaterialIntegrity(FLOW_MAT_BONE) > 0.97, 'iron-granite dome stayed >97% intact');
  } finally {
    vault.destroy();
  }

  // Same shape (vault): soft sandstone erodes dramatically faster than reinforced armor.
  const softVault = new FlowSimulation(0, 253, 500, 'vault', 'soft');
  const armoredVault = new FlowSimulation(0, 253, 500, 'vault', 'armored');
  try {
    for (let f = 0; f < 300; f++) {
      softVault.step(1 / 60, 1);
      armoredVault.step(1 / 60, 1);
    }
    const softInt = softVault.getCastleIntegrity();
    const armoredInt = armoredVault.getCastleIntegrity();
    assert.ok(armoredInt - softInt > 0.08,
      `expected exaggerated wear gap: soft vault ${(softInt * 100).toFixed(1)}% vs armored vault ${(armoredInt * 100).toFixed(1)}%`);
  } finally {
    softVault.destroy();
    armoredVault.destroy();
  }
});

test('load-bearing obstacles hold 100% dry, collapse when joints corrode, and respond cleanly to focus & compact brushes', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });
  const { FLOW_MAT_FLUID } = await import('../src/flowSimulation.ts');

  for (const id of ['deptree', 'keystone'] as const) {
    // Dry stability: 1800 frames idle without spontaneous snapping or collapse.
    const dry = new FlowSimulation(0, 253, 500, id, 'native');
    try {
      for (let f = 0; f < 1800; f++) dry.step(1 / 60, 1, false);
      assert.equal(dry.getCastleIntegrity(), 1, `${id}: stays 100% intact when dry`);
      assert.equal(dry.getCollapsedShare(), 0, `${id}: zero dry collapse`);
      assert.equal(m._pvfs_check_finite(dry.handle!), -1, `${id}: dry sim finite`);
    } finally {
      dry.destroy();
    }

    // Wet collapse: corroding the load-bearing joints drops a large share onto the floor.
    // DeepSeek's $20/month stream is sparse at the monthly particle scale, so run longer.
    const wet = new FlowSimulation(10, 253, 500, id, 'native');
    try {
      for (let f = 0; f < 2160; f++) wet.step(1 / 60, 1.2);
      const minCollapse = id === 'keystone' ? 0.10 : 0.15;
      assert.ok(wet.getCollapsedShare() > minCollapse,
        `${id}: expected >${minCollapse * 100}% structural collapse once joints sever (got ${(wet.getCollapsedShare() * 100).toFixed(1)}%)`);
      assert.ok(wet.getCastleIntegrity() < 0.75,
        `${id}: standing integrity reflects collapsed mass (${(wet.getCastleIntegrity() * 100).toFixed(1)}%)`);
      assert.equal(m._pvfs_check_finite(wet.handle!), -1, `${id}: wet sim finite`);
      assert.equal(m._pvfs_get_dropped_count(wet.handle!), 0, `${id}: zero NaN drops`);
    } finally {
      wet.destroy();
    }
  }

  // Focus brush steers falling fluid sideways without breaking dry springs, and compact preserves solid rock.
  const guided = new FlowSimulation(0, 253, 500, 'deptree', 'native');
  try {
    for (let f = 0; f < 180; f++) {
      guided.applyBrush('focus', 66, 230);
      guided.step(1 / 60, 1);
    }
    const count = m._pvfs_get_particle_count(guided.handle!);
    const pos = new Float32Array(m.HEAPF32.buffer, m._pvfs_get_particle_positions(guided.handle!), count * 2);
    const mats = new Uint8Array(m.HEAPU8.buffer, m._pvfs_get_particle_material_ids(guided.handle!), count);
    let sumX = 0, nFluid = 0;
    for (let i = 0; i < count; i++) {
      if (mats[i] === FLOW_MAT_FLUID) { sumX += pos[2 * i]; nFluid++; }
    }
    assert.ok(nFluid > 0 && sumX / nFluid < 112,
      `focus brush pulled stream left of center 126.5 (mean x ${(sumX / Math.max(1, nFluid)).toFixed(1)})`);

    const solidBefore = guided.getCastleIntegrity();
    guided.applyBrush('compact', 126, 300, 0, 0, 220);
    assert.equal(guided.getCastleIntegrity(), solidBefore, 'compact brush leaves obstacle rock untouched');
    assert.equal(m._pvfs_check_finite(guided.handle!), -1);
  } finally {
    guided.destroy();
  }
});
