export type Budget = 20 | 200;

export interface PlanTerms {
  /** Subscription tier or billing mode at this monthly budget. */
  plan: string;
  /** True for pay-as-you-go API models (steady stream, no quota cooldown). */
  payAsYouGo?: boolean;
  /** Share of a model's weekly budget spendable in one short (5h) burst session. */
  sessionCapShare?: number;
  /** Hypothetical exclusive-use million tokens per fee dollar. */
  tokensPerDollar: number;
}

export interface ModelFluid {
  provider: string;
  name: string;
  /** Terms at each equal monthly budget: best plan that fits it. */
  terms: Record<Budget, PlanTerms>;
  /** Artificial Analysis Intelligence Index v5.1. */
  intelligence: number;
  /** Blended API price, USD per 1M tokens, 3:1 uncached input/output. */
  blendedPrice: number;
  color: string;
}

export function planTerms(model: ModelFluid, budget: Budget): PlanTerms {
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
  { provider: 'Google', name: 'Hydrogen', intelligence: 50, blendedPrice: 3, color: '#3a6bc2', terms: {
    20: { plan: 'Google AI Pro', sessionCapShare: 0.25, tokensPerDollar: 8.7389 },
    200: { plan: 'Ultra 20x', sessionCapShare: 0.25, tokensPerDollar: 15.8175 } } },
  { provider: 'Google', name: 'Neon', intelligence: 59, blendedPrice: 6, color: '#3a6bc2', terms: {
    20: { plan: 'Google AI Pro', sessionCapShare: 0.28, tokensPerDollar: 4.3694 },
    200: { plan: 'Ultra 20x', sessionCapShare: 0.28, tokensPerDollar: 7.9087 } } },
  { provider: 'Google', name: 'Carbon', intelligence: 55, blendedPrice: 8, color: '#3a6bc2', terms: {
    20: { plan: 'Google AI Pro', sessionCapShare: 0.34, tokensPerDollar: 1.0833 },
    200: { plan: 'Ultra 20x', sessionCapShare: 0.34, tokensPerDollar: 1.9772 } } },
  { provider: 'OpenAI', name: 'Terra', intelligence: 47, blendedPrice: 2, color: '#2e7d6b', terms: {
    20: { plan: 'ChatGPT Plus', sessionCapShare: 0.25, tokensPerDollar: 14.8417 },
    200: { plan: 'ChatGPT Pro 200', sessionCapShare: 0.25, tokensPerDollar: 9.9558 } } },
  { provider: 'OpenAI', name: 'Sol', intelligence: 54, blendedPrice: 4, color: '#2e7d6b', terms: {
    20: { plan: 'ChatGPT Plus', sessionCapShare: 0.28, tokensPerDollar: 7.4208 },
    200: { plan: 'ChatGPT Pro 200', sessionCapShare: 0.28, tokensPerDollar: 4.9779 } } },
  { provider: 'OpenAI', name: 'Astra', intelligence: 61, blendedPrice: 16, color: '#2e7d6b', terms: {
    20: { plan: 'ChatGPT Plus', sessionCapShare: 0.34, tokensPerDollar: 1.8552 },
    200: { plan: 'ChatGPT Pro 200', sessionCapShare: 0.34, tokensPerDollar: 1.2445 } } },
  { provider: 'Anthropic', name: 'Sonnet', intelligence: 52, blendedPrice: 4, color: '#c25e3a', terms: {
    20: { plan: 'Claude Pro', sessionCapShare: 0.28, tokensPerDollar: 11.1042 },
    200: { plan: 'Claude Ultra', sessionCapShare: 0.28, tokensPerDollar: 10.6933 } } },
  { provider: 'Anthropic', name: 'Opus', intelligence: 55, blendedPrice: 8, color: '#c25e3a', terms: {
    20: { plan: 'Claude Pro', sessionCapShare: 0.30, tokensPerDollar: 5.5521 },
    200: { plan: 'Claude Ultra', sessionCapShare: 0.30, tokensPerDollar: 5.3466 } } },
  { provider: 'Anthropic', name: 'Fable', intelligence: 62, blendedPrice: 16, color: '#c25e3a', terms: {
    20: { plan: 'usage credits at list', payAsYouGo: true, tokensPerDollar: 0.0625 },
    200: { plan: 'Claude Ultra, 50% cap', sessionCapShare: 0.50, tokensPerDollar: 1.3366 } } },
  { provider: 'compute.cheap', name: 'DeepSeek', intelligence: 38, blendedPrice: 0.1641, color: '#7a4fa3', terms: {
    20: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 6.0938 },
    200: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 6.0938 } } },
  { provider: 'Mistral', name: 'Mistral 5 Flash', intelligence: 37, blendedPrice: 0.3075, color: '#e07b00', terms: {
    20: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 3.252 },
    200: { plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 3.252 } } },
  { provider: 'OpenRouter', name: 'Kimi K3.2 Flash', intelligence: 43, blendedPrice: 0.5539, color: '#5b5bd6', terms: {
    20: { plan: 'pay-as-you-go credits', payAsYouGo: true, tokensPerDollar: 1.8055 },
    200: { plan: 'pay-as-you-go credits', payAsYouGo: true, tokensPerDollar: 1.8055 } } },
  { provider: 'Ollama Cloud', name: 'Kimi K3.1 Pro', intelligence: 43, blendedPrice: 4, color: '#4d4d4d', terms: {
    20: { plan: 'Cloud Pro credits', sessionCapShare: 1, tokensPerDollar: 0.75 },
    200: { plan: 'Cloud Max + credits', sessionCapShare: 1, tokensPerDollar: 0.5 } } },
];

export const PROVIDERS: { name: string; color: string }[] = [
  { name: 'Google', color: '#3a6bc2' },
  { name: 'OpenAI', color: '#2e7d6b' },
  { name: 'Anthropic', color: '#c25e3a' },
  { name: 'compute.cheap', color: '#7a4fa3' },
  { name: 'Mistral', color: '#e07b00' },
  { name: 'OpenRouter', color: '#5b5bd6' },
  { name: 'Ollama Cloud', color: '#4d4d4d' },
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

/** Tank's initial headline dollars: one budget month per model. */
export function initialDollars(budget: Budget): number {
  return MODELS.length * budget;
}

/** Particles representing one budget month of this model, on the tank's scale. */
export function particlesPerMonth(model: ModelFluid, budget: Budget, totalParticles: number, sum: number): number {
  return Math.round((totalParticles * monthlyTokens(model, budget)) / sum);
}
