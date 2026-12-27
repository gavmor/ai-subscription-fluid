import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowMetrics } from '../src/flow.ts';

test('flow rate and velocity independently determine stream width and transit time', () => {
  const base = flowMetrics(1, 1);
  assert.ok(flowMetrics(2, 1).width > base.width);
  assert.ok(flowMetrics(1, 2).width < base.width);
  assert.ok(flowMetrics(1, 2).transit < base.transit);
});
