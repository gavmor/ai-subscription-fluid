export interface ModelFluid {
  provider: string;
  name: string;
  /** Subscription tier or billing mode from treemap_deepseek.csv. */
  plan: string;
  /** True for pay-as-you-go API models (steady stream, no quota cooldown). */
  payAsYouGo?: boolean;
  /** Share of a model's weekly budget spendable in one short (5h) burst session. */
  sessionCapShare?: number;
  /** Hypothetical exclusive-use million tokens per fee dollar. */
  tokensPerDollar: number;
  /** Monthly plan fee in USD; for pay-as-you-go, the monthly budget poured. */
  monthlyFee: number;
  /** Artificial Analysis Intelligence Index v5.1. */
  intelligence: number;
  /** Blended API price, USD per 1M tokens, 3:1 uncached input/output. */
  blendedPrice: number;
  color: string;
}

export const MODELS: ModelFluid[] = [
  { provider: 'Google', name: 'Hydrogen', plan: 'Ultra 20x', sessionCapShare: 0.25, tokensPerDollar: 15.8175, monthlyFee: 200, intelligence: 50, blendedPrice: 3, color: '#3a6bc2' },
  { provider: 'Google', name: 'Neon', plan: 'Ultra 20x', sessionCapShare: 0.28, tokensPerDollar: 7.9087, monthlyFee: 200, intelligence: 59, blendedPrice: 6, color: '#3a6bc2' },
  { provider: 'Google', name: 'Carbon', plan: 'Ultra 20x', sessionCapShare: 0.34, tokensPerDollar: 1.9772, monthlyFee: 200, intelligence: 55, blendedPrice: 8, color: '#3a6bc2' },
  { provider: 'OpenAI', name: 'Terra', plan: 'ChatGPT Plus', sessionCapShare: 0.25, tokensPerDollar: 14.8417, monthlyFee: 20, intelligence: 47, blendedPrice: 2, color: '#2e7d6b' },
  { provider: 'OpenAI', name: 'Sol', plan: 'ChatGPT Plus', sessionCapShare: 0.28, tokensPerDollar: 7.4208, monthlyFee: 20, intelligence: 54, blendedPrice: 4, color: '#2e7d6b' },
  { provider: 'OpenAI', name: 'Astra', plan: 'ChatGPT Plus', sessionCapShare: 0.34, tokensPerDollar: 1.8552, monthlyFee: 20, intelligence: 61, blendedPrice: 16, color: '#2e7d6b' },
  { provider: 'Anthropic', name: 'Sonnet', plan: 'Claude Pro', sessionCapShare: 0.28, tokensPerDollar: 11.1042, monthlyFee: 20, intelligence: 52, blendedPrice: 4, color: '#c25e3a' },
  { provider: 'Anthropic', name: 'Opus', plan: 'Claude Pro', sessionCapShare: 0.30, tokensPerDollar: 5.5521, monthlyFee: 20, intelligence: 55, blendedPrice: 8, color: '#c25e3a' },
  { provider: 'Anthropic', name: 'Fable', plan: 'Ultra, 50% cap', sessionCapShare: 0.50, tokensPerDollar: 1.3366, monthlyFee: 200, intelligence: 62, blendedPrice: 16, color: '#c25e3a' },
  { provider: 'compute.cheap', name: 'DeepSeek', plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 6.0938, monthlyFee: 20, intelligence: 38, blendedPrice: 0.1641, color: '#7a4fa3' },
  // Added 2026-12-28, one representative model per provider, same ruler:
  // Mistral 5 Flash API pay-as-you-go 1.0x ($0.21/$0.60, blended $0.3075);
  // Kimi K3.2 Flash via OpenRouter at list ($0.30/$1.20, blended $0.525)
  // plus the 5.5% credit-purchase fee (effective blended $0.5539);
  // Kimi K3.1 Pro on Ollama Cloud Pro/Max, $60/$300 credits for $20/$100
  // = 3.0x multiple on $2/$10 (blended $4), monthly credits with no
  // session caps, so the whole budget is burst-spendable.
  { provider: 'Mistral', name: 'Mistral 5 Flash', plan: 'pay-as-you-go API', payAsYouGo: true, tokensPerDollar: 3.252, monthlyFee: 20, intelligence: 37, blendedPrice: 0.3075, color: '#e07b00' },
  { provider: 'OpenRouter', name: 'Kimi K3.2 Flash', plan: 'pay-as-you-go credits', payAsYouGo: true, tokensPerDollar: 1.8055, monthlyFee: 20, intelligence: 43, blendedPrice: 0.5539, color: '#5b5bd6' },
  { provider: 'Ollama Cloud', name: 'Kimi K3.1 Pro', plan: 'Cloud Pro/Max credits', sessionCapShare: 1, tokensPerDollar: 0.75, monthlyFee: 20, intelligence: 43, blendedPrice: 4, color: '#4d4d4d' },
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
 * Million tokens one month of this plan buys at full, exclusive use:
 * tokens per fee dollar times the monthly fee (pay-as-you-go pours a
 * matching $20/month budget). Every pour is a purchasable month, so
 * subscription and pay-as-you-go volumes are commensurate.
 */
export function monthlyTokens(model: ModelFluid): number {
  return model.tokensPerDollar * model.monthlyFee;
}

/** Sum of monthly fees: the tank's initial headline dollars. */
export const INITIAL_DOLLARS = MODELS.reduce((sum, m) => sum + m.monthlyFee, 0);

/** Particles representing one month of this model, on the tank's scale. */
export function particlesPerMonth(model: ModelFluid, totalParticles: number, sum: number): number {
  return Math.round((totalParticles * monthlyTokens(model)) / sum);
}
