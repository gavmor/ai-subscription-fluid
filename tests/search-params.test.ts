import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  creamRisesParser,
  flowModelsParser,
  flowRateParser,
  flowVelocityParser,
  modeParser,
} from '../src/searchParams.ts';
import { DEFAULT_FLOW_MODELS } from '../src/flowSimulation.ts';

test('modeParser validates tank/flow modes with default tank', () => {
  assert.equal(modeParser.parse('flow'), 'flow');
  assert.equal(modeParser.parse('tank'), 'tank');
  assert.equal(modeParser.parse('bogus'), null);
  assert.equal(modeParser.defaultValue, 'tank');
});

test('creamRisesParser parses booleans with default false', () => {
  assert.equal(creamRisesParser.parse('true'), true);
  assert.equal(creamRisesParser.parse('false'), false);
  assert.equal(creamRisesParser.defaultValue, false);
});

test('flowModelsParser round-trips model slugs, accepts numeric indices, and rejects invalid tuples', () => {
  assert.deepEqual(flowModelsParser.parse('deepseek,hydrogen,fable'), [9, 0, 8]);
  assert.deepEqual(flowModelsParser.parse('Opus,ASTRA,Sonnet'), [7, 5, 6]);
  assert.deepEqual(flowModelsParser.parse('0,1,2'), [0, 1, 2]);
  assert.equal(flowModelsParser.serialize([9, 0, 8]), 'deepseek,hydrogen,fable');
  assert.equal(flowModelsParser.parse('deepseek,fable'), null);
  assert.equal(flowModelsParser.parse('deepseek,unknown,fable'), null);
  assert.equal(flowModelsParser.parse('0,99,2'), null);
  assert.deepEqual(flowModelsParser.defaultValue, [...DEFAULT_FLOW_MODELS]);
  assert.equal(flowModelsParser.eq([9, 0, 8], [9, 0, 8]), true);
  assert.equal(flowModelsParser.eq([9, 0, 8], [9, 1, 8]), false);
});

test('flowRateParser and flowVelocityParser clamp to [0.5, 2] at 0.1 resolution', () => {
  assert.equal(flowRateParser.parse('1.5'), 1.5);
  assert.equal(flowRateParser.parse('5'), 2);
  assert.equal(flowRateParser.parse('0.1'), 0.5);
  assert.equal(flowRateParser.parse('1.26'), 1.3);
  assert.equal(flowRateParser.parse('nan'), null);
  assert.equal(flowVelocityParser.parse('1.8'), 1.8);
  assert.equal(flowVelocityParser.serialize(1.5), '1.5');
});
