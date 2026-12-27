import { test } from 'node:test';
import assert from 'node:assert/strict';
import createPVFS from 'liquid-layers-wasm';
import {
  DEFAULT_FLOW_MODELS,
  FLOW_LANES,
  FLOW_MAT_CASTLE,
  FLOW_MAT_GAS,
  FLOW_MAT_SLUDGE,
  FLOW_WIDTH,
  FLOW_HEIGHT,
  FlowSimulation,
  MAX_FLOW_PARTICLES,
} from '../src/flowSimulation.ts';

test('real wasm corrosive flow etches castle into sludge and rising fizz bubbles, scaling with intelligence', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });

  const runModel = (modelIdx: number, speed = 1) => {
    const flow = new FlowSimulation(modelIdx);
    let sawGas = false, sawFlash = false, sawSludge = false;
    try {
      for (let frame = 0; frame < 600; frame++) {
        flow.step(1 / 60, speed, speed);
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
      for (let i = 0; i < count; i++) if (mats[i] === FLOW_MAT_CASTLE) castleRemaining++;
      return {
        initialCastle: flow.initialCastleParticles,
        castleRemaining,
        integrity: flow.getCastleIntegrity(),
        flips: m._pvfs_get_phase_transition_count(flow.handle!),
        sawGas,
        sawSludge,
        sawFlash,
      };
    } finally { flow.destroy(); }
  };

  const fable = runModel(8, 1);    // intelligence 62 (2.10x)
  const deepseek = runModel(9, 1); // intelligence 38 (0.35x)
  const fast = runModel(0, 2);     // Hydrogen 2x speed stability check

  assert.ok(fable.castleRemaining < fable.initialCastle, `Fable corroded castle (${fable.initialCastle} -> ${fable.castleRemaining})`);
  assert.ok(fable.integrity < 0.92, `Fable reduced castle integrity (${(fable.integrity * 100).toFixed(1)}%)`);
  assert.ok(fable.sawSludge, 'dissolved castle formed sludge');
  assert.ok(fable.sawGas, 'reaction nucleated rising gas bubbles');
  assert.ok(fable.sawFlash, 'reaction boundary triggered reactionFlash');
  assert.ok(fable.integrity < deepseek.integrity, `Fable (${(fable.integrity * 100).toFixed(1)}%) corroded significantly more than DeepSeek (${(deepseek.integrity * 100).toFixed(1)}%)`);
  assert.ok(fast.castleRemaining < fast.initialCastle, `2x speed Hydrogen corroded castle (${fast.initialCastle} -> ${fast.castleRemaining})`);
});

test('real wasm flow resize keeps 1:1 pixels, anchors castle at the bottom, and preserves corrosion state', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });
  const flow = new FlowSimulation(8, 253, 500);
  const castleBounds = () => {
    const count = m._pvfs_get_particle_count(flow.handle!);
    const pos = new Float32Array(m.HEAPF32.buffer, m._pvfs_get_particle_positions(flow.handle!), count * 2);
    const mats = new Uint8Array(m.HEAPU8.buffer, m._pvfs_get_particle_material_ids(flow.handle!), count);
    let sumX = 0, maxY = -Infinity, n = 0;
    for (let i = 0; i < count; i++) {
      if (mats[i] === FLOW_MAT_CASTLE) {
        sumX += pos[2 * i];
        if (pos[2 * i + 1] > maxY) maxY = pos[2 * i + 1];
        n++;
      }
    }
    return { meanX: n ? sumX / n : 0, maxY };
  };
  try {
    for (let f = 0; f < 180; f++) flow.step(1 / 60, 1, 1);
    const beforeIntegrity = flow.getCastleIntegrity();
    assert.ok(beforeIntegrity < 1, 'corrosion started before resize');

    flow.resize(640, 1080);
    assert.equal(flow.width, 640);
    assert.equal(flow.height, 1080);
    for (let f = 0; f < 240; f++) flow.step(1 / 60, 1, 1);
    const fsBounds = castleBounds();
    assert.ok(Math.abs(fsBounds.meanX - 320) < 15, `castle centered horizontally (${fsBounds.meanX.toFixed(1)} vs 320)`);
    assert.ok(fsBounds.maxY > 980 && fsBounds.maxY < 1070, `castle anchored near bottom (${fsBounds.maxY.toFixed(1)} in 1080px tall lane)`);
    assert.ok(flow.getCastleIntegrity() < beforeIntegrity, 'corrosion continued cleanly after resize');

    flow.resize(253, 500);
    assert.equal(flow.width, 253);
    assert.equal(flow.height, 500);
    for (let f = 0; f < 120; f++) flow.step(1 / 60, 1, 1);
    const cardBounds = castleBounds();
    assert.ok(Math.abs(cardBounds.meanX - 126.5) < 15, `castle returned centered (${cardBounds.meanX.toFixed(1)} vs 126.5)`);
    assert.ok(cardBounds.maxY > 400 && cardBounds.maxY < 490, `castle anchored near card bottom (${cardBounds.maxY.toFixed(1)})`);
    assert.equal(m._pvfs_check_finite(flow.handle!), -1);
    assert.equal(m._pvfs_get_dropped_count(flow.handle!), 0);
  } finally { flow.destroy(); }
});

test('three side-by-side comparison lanes run independently at 1:1 pixels and rank corrosion by intelligence', async () => {
  const m = await createPVFS();
  Object.assign(globalThis, { Module: m });
  const laneW = Math.floor(FLOW_WIDTH / FLOW_LANES);
  const lanes = DEFAULT_FLOW_MODELS.map((idx) => new FlowSimulation(idx, laneW, FLOW_HEIGHT));
  try {
    for (let f = 0; f < 300; f++) {
      for (const lane of lanes) lane.step(1 / 60, 1, 1);
    }
    const fsLaneW = Math.floor(1920 / FLOW_LANES);
    for (const lane of lanes) lane.resize(fsLaneW, 1080);
    for (let f = 0; f < 240; f++) {
      for (const lane of lanes) lane.step(1 / 60, 1, 1);
    }
    const [deepseekInt, hydrogenInt, fableInt] = lanes.map((l) => l.getCastleIntegrity());
    assert.ok(fableInt < hydrogenInt && hydrogenInt < deepseekInt,
      `expected monotonic corrosion by intelligence: DeepSeek ${(deepseekInt * 100).toFixed(1)}% > Hydrogen ${(hydrogenInt * 100).toFixed(1)}% > Fable ${(fableInt * 100).toFixed(1)}%`);
    for (const lane of lanes) {
      assert.equal(m._pvfs_check_finite(lane.handle!), -1);
      assert.equal(m._pvfs_get_dropped_count(lane.handle!), 0);
    }
  } finally {
    for (const lane of lanes) lane.destroy();
  }
});
