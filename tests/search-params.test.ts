import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  compositionParser,
  creamRisesParser,
  flowBrushParser,
  flowModelsParser,
  flowVelocityParser,
  modeParser,
  obstacleParser,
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

test('flowModelsParser round-trips arbitrary 1..6 lane model lists and rejects invalid inputs', () => {
  assert.deepEqual(flowModelsParser.parse('fable'), [9]);
  assert.deepEqual(flowModelsParser.parse('deepseek,fable'), [10, 9]);
  assert.deepEqual(flowModelsParser.parse('deepseek,hydrogen,fable'), [10, 0, 9]);
  assert.deepEqual(flowModelsParser.parse('Opus,ASTRA,Sonnet'), [8, 5, 7]);
  assert.deepEqual(flowModelsParser.parse('0,1,2,3,4,5'), [0, 1, 2, 3, 4, 5]);
  assert.equal(flowModelsParser.serialize([9]), 'fable');
  assert.equal(flowModelsParser.serialize([10, 0, 9]), 'deepseek,hydrogen,fable');
  assert.equal(flowModelsParser.parse(''), null);
  assert.equal(flowModelsParser.parse('0,1,2,3,4,5,6'), null);
  assert.equal(flowModelsParser.parse('deepseek,unknown,fable'), null);
  assert.equal(flowModelsParser.parse('0,99,2'), null);
  assert.deepEqual(flowModelsParser.defaultValue, [...DEFAULT_FLOW_MODELS]);
  assert.equal(flowModelsParser.eq([10, 0, 9], [10, 0, 9]), true);
  assert.equal(flowModelsParser.eq([10, 0, 9], [10, 0]), false);
  assert.equal(flowModelsParser.eq([10, 0, 9], [10, 1, 9]), false);
});

test('flowVelocityParser clamps to [0.5, 2] at 0.1 resolution', () => {
  assert.equal(flowVelocityParser.parse('1.8'), 1.8);
  assert.equal(flowVelocityParser.parse('5'), 2);
  assert.equal(flowVelocityParser.parse('0.1'), 0.5);
  assert.equal(flowVelocityParser.parse('1.26'), 1.3);
  assert.equal(flowVelocityParser.parse('nan'), null);
  assert.equal(flowVelocityParser.serialize(1.5), '1.5');
});

test('obstacleParser, compositionParser, and flowBrushParser validate presets and defaults', () => {
  assert.equal(obstacleParser.defaultValue, 'castle');
  assert.equal(obstacleParser.parse('vault'), 'vault');
  assert.equal(obstacleParser.parse('baffles'), 'baffles');
  assert.equal(obstacleParser.parse('bridge'), 'bridge');
  assert.equal(obstacleParser.parse('geode'), 'geode');
  assert.equal(obstacleParser.parse('reef'), 'reef');
  assert.equal(obstacleParser.parse('deptree'), 'deptree');
  assert.equal(obstacleParser.parse('keystone'), 'keystone');
  assert.equal(obstacleParser.parse('pyramid'), null);

  assert.equal(compositionParser.defaultValue, 'native');
  assert.equal(compositionParser.parse('soft'), 'soft');
  assert.equal(compositionParser.parse('armored'), 'armored');
  assert.equal(compositionParser.parse('inverted'), 'inverted');
  assert.equal(compositionParser.parse('adamantium'), null);

  assert.equal(flowBrushParser.defaultValue, 'focus');
  assert.equal(flowBrushParser.parse('focus'), 'focus');
  assert.equal(flowBrushParser.parse('stir'), 'stir');
  assert.equal(flowBrushParser.parse('compact'), 'compact');
  assert.equal(flowBrushParser.parse('laser'), null);
});

test('flowPlansParser round-trips provider lanes', async () => {
  const { flowPlansParser } = await import('../src/searchParams.ts');
  assert.deepEqual(flowPlansParser.parse('anthropic,compute-cheap,local-rtx-3090'),
    ['Anthropic', 'compute.cheap', 'Local RTX 3090']);
  assert.equal(flowPlansParser.serialize(['Anthropic', 'Ollama Cloud']), 'anthropic,ollama-cloud');
  assert.equal(flowPlansParser.parse('bogus'), null);
});
