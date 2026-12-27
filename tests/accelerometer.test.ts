import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accelerometerToGravity, detectMotionPlatform } from '../src/accelerometer.ts';
import { FluidTank } from '../src/fluid.ts';

const G = 9.80665;
const approx = (actual: number, expected: number, eps = 1e-4) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);

test('detectMotionPlatform distinguishes Android, Windows, iPhone, and iPadOS', () => {
  assert.deepEqual(
    detectMotionPlatform('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5),
    { isAndroid: true, isWindows: false, isiPad: false },
  );
  assert.deepEqual(
    detectMotionPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5),
    { isAndroid: false, isWindows: false, isiPad: false },
  );
  assert.deepEqual(
    detectMotionPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5),
    { isAndroid: false, isWindows: false, isiPad: true },
  );
  assert.deepEqual(
    detectMotionPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0),
    { isAndroid: false, isWindows: false, isiPad: false },
  );
});

test('accelerometerToGravity maps upright and tilted readings consistently on Android and iPhone', () => {
  const android = { isAndroid: true, isWindows: false, isiPad: false };
  const iphone = { isAndroid: false, isWindows: false, isiPad: false };

  // Upright portrait: gravity pulls straight down (0, +1).
  const aUp = accelerometerToGravity({ x: 0, y: G, z: 0 }, 0, android)!;
  approx(aUp[0], 0);
  approx(aUp[1], 1);

  const iUp = accelerometerToGravity({ x: 0, y: -G, z: 0 }, 0, iphone)!;
  approx(iUp[0], 0);
  approx(iUp[1], 1);

  // Tilted right in portrait: gravity pulls right (+x) and down (+y).
  const aRight = accelerometerToGravity({ x: -G / 2, y: G * 0.866, z: 0 }, 0, android)!;
  assert.ok(aRight[0] > 0.45 && aRight[1] > 0.8);

  const iRight = accelerometerToGravity({ x: G / 2, y: -G * 0.866, z: 0 }, 0, iphone)!;
  assert.ok(iRight[0] > 0.45 && iRight[1] > 0.8);

  // Landscape 90deg (CCW): device +x points up toward sky -> Android reads x = +G -> gravity pulls down (+y).
  const aLand90 = accelerometerToGravity({ x: G, y: 0, z: 0 }, 90, android)!;
  approx(aLand90[0], 0);
  approx(aLand90[1], 1);

  // Landscape 270deg (CW): device -x points up toward sky -> Android reads x = -G -> gravity pulls down (+y).
  const aLand270 = accelerometerToGravity({ x: -G, y: 0, z: 0 }, 270, android)!;
  approx(aLand270[0], 0);
  approx(aLand270[1], 1);

  // Invert flag flips both axes.
  const inverted = accelerometerToGravity({ x: 0, y: G, z: 0 }, 0, android, true)!;
  approx(inverted[0], 0);
  approx(inverted[1], -1);
});

test('accelerometerToGravity ignores missing/desktop-zero samples and clamps hard shakes', () => {
  const android = { isAndroid: true, isWindows: false, isiPad: false };
  assert.equal(accelerometerToGravity(null, 0, android), null);
  assert.equal(accelerometerToGravity({ x: null, y: null, z: null }, 0, android), null);
  assert.equal(accelerometerToGravity({ x: 0, y: 0, z: 0 }, 0, android), null);

  // Phone flat on table (z = 1g, x = y = 0) is a real reading -> (0, 0) gravity in screen plane.
  const flat = accelerometerToGravity({ x: 0, y: 0, z: G }, 0, android)!;
  approx(flat[0], 0);
  approx(flat[1], 0);

  // Extreme 10g shake is clamped to 2.5g magnitude.
  const shake = accelerometerToGravity({ x: -10 * G, y: 0, z: 0 }, 0, android)!;
  approx(Math.hypot(shake[0], shake[1]), 2.5);
  assert.ok(shake[0] > 0);
});

test('FluidTank setGravity/resetGravity forwards gravity to pvfs2d and preserves it across resize', () => {
  const gravCalls: number[][] = [];
  Object.assign(globalThis, {
    window: { matchMedia: () => ({ matches: false }) },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    Module: {
      _pvfs_new_sim: () => 1,
      _pvfs_set_sim_size() {},
      _pvfs_set_max_particles() {},
      _pvfs_add_material() {},
      _pvfs_set_parameters() {},
      _pvfs_add_particles() {},
      _pvfs_move_sim() {},
      _pvfs_delete_sim() {},
      _pvfs_set_sim_gravity: (_sim: number, x: number, y: number) => gravCalls.push([x, y]),
    },
  });
  const canvas = {
    width: 760,
    height: 500,
    getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(760 * 500 * 4) }) }),
    addEventListener() {},
    removeEventListener() {},
  } as unknown as HTMLCanvasElement;

  const tank = new FluidTank(canvas, () => {});
  tank.start();
  tank.setGravity(0.6, 0.8);
  assert.deepEqual(gravCalls.at(-1), [0.6, 0.8]);
  tank.resize(1080, 1920);
  assert.deepEqual(gravCalls.at(-1), [0.6, 0.8], 'resize preserves active tilt gravity');
  tank.resetGravity();
  assert.deepEqual(gravCalls.at(-1), [0, 1], 'resetGravity restores straight-down 1g');
  tank.destroy();
});
