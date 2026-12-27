import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FluidTank } from '../src/fluid.ts';

test('destroy cancels solver readiness polling so a switched-away tank cannot start', async () => {
  let frames = 0;
  Object.assign(globalThis, {
    window: { matchMedia: () => ({ matches: false }) },
    Module: {},
    requestAnimationFrame: () => ++frames,
    cancelAnimationFrame: () => {},
  });
  const canvas = {
    getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(760 * 500 * 4) }) }),
    addEventListener() {}, removeEventListener() {},
  } as unknown as HTMLCanvasElement;
  const tank = new FluidTank(canvas, () => {});
  tank.start();
  tank.destroy();
  (globalThis as any).Module._pvfs_new_sim = () => { throw new Error('destroyed tank started'); };
  await new Promise((resolve) => setTimeout(resolve, 70));
  assert.equal(frames, 0);
});
