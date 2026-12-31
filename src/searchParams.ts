import { createParser, parseAsBoolean, parseAsStringLiteral } from 'nuqs';
import { MODELS, PROVIDERS } from './data';
import {
  COMPOSITION_IDS,
  DEFAULT_FLOW_MODELS,
  FLOW_BRUSH_MODES,
  MAX_FLOW_LANES,
  MIN_FLOW_LANES,
  OBSTACLE_IDS,
} from './flowSimulation';

export const APP_MODES = ['tank', 'flow'] as const;
export type AppMode = (typeof APP_MODES)[number];

export const modeParser = parseAsStringLiteral(APP_MODES)
  .withDefault('tank')
  .withOptions({ history: 'push' });

export const creamRisesParser = parseAsBoolean.withDefault(false);

const MODEL_SLUGS = MODELS.map((m) => m.name.toLowerCase());

function parseModelToken(token: string): number | null {
  const clean = token.trim().toLowerCase();
  const byName = MODEL_SLUGS.indexOf(clean);
  if (byName !== -1) return byName;
  if (/^\d+$/.test(clean)) {
    const idx = Number(clean);
    if (idx >= 0 && idx < MODELS.length) return idx;
  }
  return null;
}

export const flowModelsParser = createParser<number[]>({
  parse(queryValue) {
    if (!queryValue.trim()) return null;
    const parts = queryValue.split(',');
    if (parts.length < MIN_FLOW_LANES || parts.length > MAX_FLOW_LANES) return null;
    const indices = parts.map(parseModelToken);
    if (indices.some((idx) => idx === null)) return null;
    return indices as number[];
  },
  serialize(value) {
    return value.map((idx) => MODEL_SLUGS[idx] ?? MODEL_SLUGS[0]).join(',');
  },
  eq(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  },
}).withDefault([...DEFAULT_FLOW_MODELS]);

function createClampedStepParser(min: number, max: number) {
  return createParser<number>({
    parse(queryValue) {
      const n = Number(queryValue);
      if (!Number.isFinite(n)) return null;
      const clamped = Math.max(min, Math.min(max, n));
      return Math.round(clamped * 10) / 10;
    },
    serialize(value) {
      return (Math.round(value * 10) / 10).toString();
    },
  });
}

export const flowVelocityParser = createClampedStepParser(0.5, 2).withDefault(1);
export const obstacleParser = parseAsStringLiteral(OBSTACLE_IDS).withDefault('castle');
export const compositionParser = parseAsStringLiteral(COMPOSITION_IDS).withDefault('native');
export const flowBrushParser = parseAsStringLiteral(FLOW_BRUSH_MODES).withDefault('focus');

const providerSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const PROVIDER_SLUGS = PROVIDERS.map((p) => providerSlug(p.name));

export const flowPlansParser = createParser<string[]>({
  parse(queryValue) {
    if (!queryValue.trim()) return null;
    const parts = queryValue.split(',').map((t) => t.trim().toLowerCase());
    if (parts.length < MIN_FLOW_LANES || parts.length > MAX_FLOW_LANES) return null;
    const names = parts.map((slug) => {
      const i = PROVIDER_SLUGS.indexOf(slug);
      return i === -1 ? null : PROVIDERS[i].name;
    });
    if (names.some((n) => n === null)) return null;
    return names as string[];
  },
  serialize(value) {
    return value.map(providerSlug).join(',');
  },
  eq(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  },
}).withDefault(['compute.cheap', 'Google', 'OpenAI']);
