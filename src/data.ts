export type Budget = 20 | 200;

export interface PlanTerms {
  /** Subscription tier or billing mode at this monthly budget. */
  plan: string;
  /** True for pay-as-you-go API models (steady stream, no quota cooldown). */
  payAsYouGo?: boolean;
  /** True for time-capped hardware (steady stream at hardware rate, no session/weekly wall). */
  steady?: boolean;
  /** Share of a model's weekly budget spendable in one short (5h) burst session. */
  sessionCapShare?: number;
  /** False when the model is not in this plan's pool at all (Fable on Claude Pro: usage credits only, extra beyond the fee). */
  inPool?: boolean;
  /** Hypothetical exclusive-use million tokens per fee dollar. */
  tokensPerDollar: number;
}

export interface ModelFluid {
  provider: string;
  name: string;
  /** Terms at each equal monthly budget: best plan that fits it. */
  terms: Record<Budget, PlanTerms>;
  /** Artificial Analysis Intelligence Index v5.1.1. */
  intelligence: number;
  /** 3-term Metalog coefficients [a1,a2,a3] for intelligence distribution across sources. */
  intelMetalog: [number, number, number];
  /** Blended API price, USD per 1M tokens, 3:1 uncached input/output. */
  blendedPrice: number;
  color: string;
}

export type GooglePool = 'antigravity' | 'third-party';

/**
 * Google AI Ultra's separate monthly pool for third-party apps (Hermes,
 * OpenCode, ...) is unpublished. User reports put it at ~580M-710M
 * tokens; the lower, ~$183.5 of list-price usage, is modelled here.
 * It exists only on Ultra, so it replaces Google's $200 terms.
 */
export const THIRD_PARTY_POOL_USD = 183.5;

let googlePool: GooglePool = 'third-party';

export function setGooglePool(pool: GooglePool): void {
  googlePool = pool;
}

export type MetaPool = 'third-party' | 'api';
let metaPool: MetaPool = 'third-party';
export function setMetaPool(pool: MetaPool): void { metaPool = pool; }

export function planTerms(model: ModelFluid, budget: Budget): PlanTerms {
  if (model.provider === 'Meta' && metaPool === 'third-party') {
    // Muse Code subscription credentials are first-party only
    // (attestation-enforced since 2026-10-29): third-party allowance 0.
    return { plan: 'Muse Code sub · 3rd-party allowance 0', payAsYouGo: true, tokensPerDollar: 0 };
  }
  if (budget === 200 && model.provider === 'Google' && googlePool === 'third-party') {
    return {
      plan: 'Ultra, third-party-apps pool',
      tokensPerDollar: THIRD_PARTY_POOL_USD / model.blendedPrice / budget,
    };
  }
  return model.terms[budget];
}

// Equal monthly budget for every model, $20 or $200: best plan that
// fits the budget, pay-as-you-go spending it literally. Wokey medians:
// Google AI Pro $121/week Neon/Hydrogen, $40/week Carbon; Ultra 20x
// $2,190/week, $730/week Carbon; ChatGPT Plus $137/week, Pro 200
// $919/week; Claude Pro $205/week, Ultra $1,974/week. Fable is not
// included on Claude Pro (usage credits at list) and capped at half
// of Claude Ultra's weekly pool. Ollama Cloud credits are 3.0x the
// fee (Pro $20->$60, Max $100->$300; at $200, Max plus $100 of
// further credits). Mistral/OpenRouter pay-as-you-go at 1.0x.
export const MODELS: ModelFluid[] = [
  { provider: 'Google', name: 'Hydrogen', intelligence: 51, intelMetalog: [51.1437, 1.4574, -0.2751], blendedPrice: 3, color: '#3a6bc2', terms: {
    20: { plan: 'Google AI Pro', tokensPerDollar: 8.7389 },
    200: { plan: 'Ultra 20x', tokensPerDollar: 15.8175 } } },
  { provider: 'Google', name: 'Neon', intelligence: 59, intelMetalog: [59.1131, 0.5998, 1.2348], blendedPrice: 6, color: '#3a6bc2', terms: {
    20: { plan: 'Google AI Pro', tokensPerDollar: 4.3694 },
    200: { plan: 'Ultra 20x', tokensPerDollar: 7.9087 } } },
  { provider: 'Google', name: 'Carbon', intelligence: 55, intelMetalog: [56.8697, 1.5792, 1.4023], blendedPrice: 8, color: '#3a6bc2', terms: {
    20: { plan: 'Google AI Pro', tokensPerDollar: 1.0833 },
    200: { plan: 'Ultra 20x', tokensPerDollar: 1.9772 } } },
  { provider: 'OpenAI', name: 'Terra', intelligence: 47, intelMetalog: [47.7287, 2.3086, -1.1199], blendedPrice: 2, color: '#2e7d6b', terms: {
    20: { plan: 'ChatGPT Plus', tokensPerDollar: 14.8417 },
    200: { plan: 'ChatGPT Pro 200', tokensPerDollar: 9.9558 } } },
  { provider: 'OpenAI', name: 'Sol', intelligence: 54, intelMetalog: [52.6852, 3.0051, -1.8681], blendedPrice: 4, color: '#2e7d6b', terms: {
    20: { plan: 'ChatGPT Plus', tokensPerDollar: 7.4208 },
    200: { plan: 'ChatGPT Pro 200', tokensPerDollar: 4.9779 } } },
  { provider: 'OpenAI', name: 'Astra', intelligence: 61, intelMetalog: [65.422, 1.7135, 0.3023], blendedPrice: 16, color: '#2e7d6b', terms: {
    20: { plan: 'ChatGPT Plus', tokensPerDollar: 1.8552 },
    200: { plan: 'ChatGPT Pro 200', tokensPerDollar: 1.2445 } } },
  // Haiku is in every Claude plan's pool; listed first, as the smallest Anthropic model.
  { provider: 'Anthropic', name: 'Haiku', intelligence: 34, intelMetalog: [34.5595, 1.9932, -1.729], blendedPrice: 0.2, color: '#c25e3a', terms: {
    20: { plan: 'Claude Pro', tokensPerDollar: 222.0833 },
    200: { plan: 'Claude Ultra', tokensPerDollar: 213.8667 } } },
  { provider: 'Anthropic', name: 'Sonnet', intelligence: 52, intelMetalog: [49.0824, 2.3785, 2.584], blendedPrice: 4, color: '#c25e3a', terms: {
    20: { plan: 'Claude Pro', tokensPerDollar: 11.1042 },
    200: { plan: 'Claude Ultra', tokensPerDollar: 10.6933 } } },
  { provider: 'Anthropic', name: 'Opus', intelligence: 55, intelMetalog: [54.7812, 1.0842, -0.6076], blendedPrice: 8, color: '#c25e3a', terms: {
    20: { plan: 'Claude Pro', tokensPerDollar: 5.5521 },
    200: { plan: 'Claude Ultra', tokensPerDollar: 5.3466 } } },
  { provider: 'Anthropic', name: 'Fable', intelligence: 62, intelMetalog: [58.6522, 1.5945, -0.5241], blendedPrice: 16, color: '#c25e3a', terms: {
    20: { plan: 'not in Claude Pro (credits only)', payAsYouGo: true, inPool: false, tokensPerDollar: 0.0625 },
    200: { plan: 'Claude Ultra, 50% cap', sessionCapShare: 0.50, tokensPerDollar: 1.3366 } } },
  { provider: 'compute.cheap', name: 'DeepSeek', intelligence: 40, intelMetalog: [38.1112, 2.6662, -1.3471], blendedPrice: 0.1641, color: '#7a4fa3', terms: {
    20: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 6.0938 },
    200: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 6.0938 } } },
  { provider: 'Mistral', name: 'Mistral 5 Flash', intelligence: 37, intelMetalog: [37.9898, 1.4045, 1.6522], blendedPrice: 0.3075, color: '#e07b00', terms: {
    20: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 3.252 },
    200: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 3.252 } } },
  { provider: 'OpenRouter', name: 'Kimi K3.2 Flash', intelligence: 44, intelMetalog: [43.2078, 0.524, -0.6544], blendedPrice: 0.5539, color: '#5b5bd6', terms: {
    20: { plan: 'pay-as-you-go credits', payAsYouGo: true, tokensPerDollar: 1.8055 },
    200: { plan: 'pay-as-you-go credits', payAsYouGo: true, tokensPerDollar: 1.8055 } } },
  { provider: 'Ollama Cloud', name: 'Kimi K3.1 Pro', intelligence: 43, intelMetalog: [42.5967, 2.0031, 1.1051], blendedPrice: 4, color: '#4d4d4d', terms: {
    20: { plan: 'Cloud Pro credits', sessionCapShare: 1, tokensPerDollar: 0.75 },
    200: { plan: 'Cloud Max + credits', sessionCapShare: 1, tokensPerDollar: 0.5 } } },
  // Luna is in every ChatGPT pool; Helium succeeded Hydrogen as Google's
  // everyday model (same price, Intel 55 vs 50). Helium's Antigravity
  // quota weight is unmeasured; modelled at Hydrogen's 1x.
  { provider: 'OpenAI', name: 'Luna', intelligence: 24, intelMetalog: [29.7272, 2.3542, -0.0416], blendedPrice: 0.2, color: '#2e7d6b', terms: {
    20: { plan: 'ChatGPT Plus', tokensPerDollar: 148.417 },
    200: { plan: 'ChatGPT Pro 200', tokensPerDollar: 99.5585 } } },
  { provider: 'Google', name: 'Helium', intelligence: 55, intelMetalog: [53.0202, 1.8371, -1.175], blendedPrice: 3, color: '#3a6bc2', terms: {
    20: { plan: 'Google AI Pro', tokensPerDollar: 8.7389 },
    200: { plan: 'Ultra 20x', tokensPerDollar: 15.8175 } } },
  // Local RTX 3090 running Qwen4-35B-A3B (AA v5.1.1 Intel 24; hosted
  // list $0.06/$0.36, blended $0.135). Used card ~$1,690 (Dec 2026
  // eBay sold median) amortized over 36 months = $46.94/mo capital,
  // which alone exceeds a $20 budget: zero tokens there, honestly.
  // At $200: capital + 450W at $0.30/kWh running 24/7 = $144.14/mo,
  // decode measured 226 tok/s (vLLM, MTP) = 585.8M output tokens/mo,
  // x2.667 output-to-blended price ratio = 1,562M blended-equivalent.
  // Full utilization assumed, like every subscription here; the
  // remaining $56 of the $200 budget is unspent (time-capped).
  // Pacing is steady at hardware rate: no 5h session, no 7d pool.
  // Intelligence spread is assumed (a2 = 1.5), not fitted from the
  // eight sources in intelligence-sources.md, which has no Qwen4 row.
  { provider: 'Local RTX 3090', name: 'Qwen4 35B', intelligence: 24, intelMetalog: [24, 1.5, 0], blendedPrice: 0.135, color: '#b87333', terms: {
    20: { plan: 'capital alone $47/mo: over budget', steady: true, tokensPerDollar: 0 },
    200: { plan: 'card $1,690/36mo + electricity, 24/7', steady: true, tokensPerDollar: 7.8106 } } },
  // Meta: Muse Code subscription is first-party only, so the
  // third-party allowance is exactly 0 (default view). API terms are
  // Meta Model API Standard list (2026-12-31): Ember 1.1 $0.07/$0.35
  // (AA v5.1.1 Intel 37), Spark 1.3 $1.25/$4.25 (no v5.1.1 score;
  // 37 is its v5 score, labelled assumed), Wonder $4/$20 (Intel 40).
  // Intelligence spreads assumed (a2 = 1.5), not fitted.
  { provider: 'Meta', name: 'Muse Ember 1.1', intelligence: 37, intelMetalog: [37, 1.5, 0], blendedPrice: 0.14, color: '#0082fb', terms: {
    20: { plan: 'Meta Model API', payAsYouGo: true, tokensPerDollar: 7.1429 },
    200: { plan: 'Meta Model API', payAsYouGo: true, tokensPerDollar: 7.1429 } } },
  { provider: 'Meta', name: 'Muse Spark 1.3', intelligence: 37, intelMetalog: [37, 1.5, 0], blendedPrice: 2, color: '#0082fb', terms: {
    20: { plan: 'Meta Model API', payAsYouGo: true, tokensPerDollar: 0.5 },
    200: { plan: 'Meta Model API', payAsYouGo: true, tokensPerDollar: 0.5 } } },
  { provider: 'Meta', name: 'Muse Wonder', intelligence: 40, intelMetalog: [40, 1.5, 0], blendedPrice: 8, color: '#0082fb', terms: {
    20: { plan: 'Meta Model API', payAsYouGo: true, tokensPerDollar: 0.125 },
    200: { plan: 'Meta Model API', payAsYouGo: true, tokensPerDollar: 0.125 } } },
  // Grok 5 (SpaceXSI, beta 2026-12-31): AA v5.1.1 Intel 60.
  // List $2/$6 (blended $3); beta API pricing 50% off, modelled at
  // the beta rate. X Subscription pool size is unpublished
  // (multipliers only), so this is the API lane. Spread assumed.
  { provider: 'SpaceXSI', name: 'Grok 5', intelligence: 60, intelMetalog: [60, 1.5, 0], blendedPrice: 3, color: '#111111', terms: {
    20: { plan: 'API beta, 50% off list', payAsYouGo: true, tokensPerDollar: 0.6667 },
    200: { plan: 'API beta, 50% off list', payAsYouGo: true, tokensPerDollar: 0.6667 } } },
];

export const PROVIDERS: { name: string; color: string }[] = [
  { name: 'Google', color: '#3a6bc2' },
  { name: 'OpenAI', color: '#2e7d6b' },
  { name: 'Anthropic', color: '#c25e3a' },
  { name: 'compute.cheap', color: '#7a4fa3' },
  { name: 'Mistral', color: '#e07b00' },
  { name: 'OpenRouter', color: '#5b5bd6' },
  { name: 'Ollama Cloud', color: '#4d4d4d' },
  { name: 'Local RTX 3090', color: '#b87333' },
  { name: 'Meta', color: '#0082fb' },
  { name: 'SpaceXSI', color: '#111111' },
];

/**
 * Spigot nozzle radius in px. Area is proportional to tokens per API
 * dollar (1 / blendedPrice), so radius scales as 1/sqrt(price):
 * DeepSeek is a firehose (~98px), Fable/Astra a narrow drip (~10px).
 */
export function spigotRadius(model: ModelFluid): number {
  return 39.6 / Math.sqrt(model.blendedPrice);
}

/**
 * Million tokens the equal monthly budget buys at full, exclusive
 * use. Every pour is the same commitment, so subscription and
 * pay-as-you-go volumes are commensurate.
 */
export function monthlyTokens(model: ModelFluid, budget: Budget): number {
  return planTerms(model, budget).tokensPerDollar * budget;
}

/**
 * How each provider's one monthly budget is split across the models
 * in its pool at that budget: shares per provider aligned with
 * poolModels(), summing to 1. Models not in the pool (Fable on
 * Claude Pro) hold no share. A shared pool is bought once and
 * divided, not counted once per model.
 */
export type Allocation = Record<Budget, Record<string, number[]>>;

/** Indices of a provider's pool models at this budget, ordered by intelligence ascending. */
export function poolModels(provider: string, budget: Budget): number[] {
  return MODELS
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => m.provider === provider && planTerms(m, budget).inPool !== false)
    .sort((a, b) => a.m.intelligence - b.m.intelligence)
    .map(({ i }) => i);
}

export function defaultAllocation(): Allocation {
  const alloc = { 20: {}, 200: {} } as Allocation;
  for (const budget of [20, 200] as Budget[]) {
    for (const provider of new Set(MODELS.map((m) => m.provider))) {
      const n = poolModels(provider, budget).length;
      alloc[budget][provider] = Array.from({ length: n }, () => 1 / n);
    }
  }
  return alloc;
}

export function shareFor(modelIndex: number, budget: Budget, alloc: Allocation): number {
  const model = MODELS[modelIndex];
  const pool = poolModels(model.provider, budget);
  const pos = pool.indexOf(modelIndex);
  return pos === -1 ? 0 : (alloc[budget][model.provider]?.[pos] ?? 1 / pool.length);
}

/**
 * Move divider k of an n-way split to `position` (0..1 cumulative):
 * segments left of the divider rescale to sum to position keeping
 * their ratios; segments right rescale to 1-position keeping theirs.
 */
export function scrubShares(shares: readonly number[], divider: number, position: number): number[] {
  const pos = Math.max(0, Math.min(1, position));
  const left = shares.slice(0, divider + 1);
  const right = shares.slice(divider + 1);
  const scale = (group: number[], total: number) => {
    const denom = group.reduce((s, x) => s + x, 0);
    return denom > 0 ? group.map((x) => (total * x) / denom) : group.map(() => total / group.length);
  };
  return [...scale(left, pos), ...scale(right, 1 - pos)];
}

/** Tank's initial headline dollars: one budget month per provider. */
export function initialDollars(budget: Budget): number {
  return new Set(MODELS.map((m) => m.provider)).size * budget;
}

/** Particles representing one budget month of this model, on the tank's scale. */
export function particlesPerMonth(model: ModelFluid, budget: Budget, share: number, totalParticles: number, sum: number): number {
  return Math.round((totalParticles * monthlyTokens(model, budget) * share) / sum);
}


/**
 * Intelligence is brightness: OKLCH lightness scaled across the
 * intelligence range at constant chroma and hue, so brighter never
 * reads as less saturated. (HSL lightness failed that: chroma peaks
 * at 50% lightness, so Hydrogen looked more saturated than Carbon.
 * Alpha was rejected: stacking confounded brightness with density.
 * Saturation was rejected: weak ordering, low end loses provider hue.)
 */
export function modelRgb(model: ModelFluid, intelligence: number = model.intelligence): [number, number, number] {
  const n = parseInt(model.color.slice(1), 16);
  const srgb = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const lin = srgb.map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const [r, g, b] = lin;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s2 = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L0 = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s2;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s2;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s2;
  const chroma = Math.hypot(A, B);
  const hue = Math.atan2(B, A);
  const t = Math.max(0, Math.min(1, (intelligence - 24) / 46));
  const L = 0.32 + 0.48 * t;
  void L0;
  const a2 = chroma * Math.cos(hue), b2 = chroma * Math.sin(hue);
  const l2 = Math.pow(L + 0.3963377774 * a2 + 0.2158037573 * b2, 3);
  const m2 = Math.pow(L - 0.1055613458 * a2 - 0.0638541728 * b2, 3);
  const s3 = Math.pow(L - 0.0894841775 * a2 - 1.2914855480 * b2, 3);
  const out = [
    4.0767416621 * l2 - 3.3077115913 * m2 + 0.2309699292 * s3,
    -1.2684380046 * l2 + 2.6097574011 * m2 - 0.3413193965 * s3,
    -0.0041960863 * l2 - 0.7034186147 * m2 + 1.7076147010 * s3,
  ];
  return out.map((v) => {
    const srgbV = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, srgbV)) * 255);
  }) as [number, number, number];
}

export function modelColor(model: ModelFluid): string {
  const [r, g, b] = modelRgb(model);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Metalog quantile (sipkit/gavmor): intelligence draw at uniform u. */
export function sampleIntelligence(model: ModelFluid, u: number): number {
  const [a1, a2, a3] = model.intelMetalog;
  const p = Math.min(0.999, Math.max(0.001, u));
  const logit = Math.log(p / (1 - p));
  return a1 + a2 * logit + a3 * (p - 0.5) * logit;
}

export const INTEL_BINS = 7;
export type IntelMode = 'metalog' | 'mean';
let intelMode: IntelMode = 'metalog';
export function setIntelMode(mode: IntelMode): void { intelMode = mode; }
export function getIntelMode(): IntelMode { return intelMode; }
/** Representative intelligence per equal-probability bin (bin centres). */
export function binIntelligence(model: ModelFluid, bin: number): number {
  return intelMode === 'mean' ? model.intelligence : sampleIntelligence(model, (bin + 0.5) / INTEL_BINS);
}
export function intelP10P90(model: ModelFluid): [number, number] {
  return [sampleIntelligence(model, 0.1), sampleIntelligence(model, 0.9)];
}
