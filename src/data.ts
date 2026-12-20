export interface ModelFluid {
  provider: string;
  name: string;
  /** Hypothetical exclusive-use million tokens per fee dollar. */
  tokensPerDollar: number;
  /** Artificial Analysis Intelligence Index v5.1. */
  intelligence: number;
  color: string;
}

export const MODELS: ModelFluid[] = [
  { provider: 'Google', name: 'Hydrogen', tokensPerDollar: 15.8175, intelligence: 50, color: '#3a6bc2' },
  { provider: 'Google', name: 'Neon', tokensPerDollar: 7.9087, intelligence: 59, color: '#3a6bc2' },
  { provider: 'Google', name: 'Carbon', tokensPerDollar: 1.9772, intelligence: 55, color: '#3a6bc2' },
  { provider: 'OpenAI', name: 'Terra', tokensPerDollar: 14.8417, intelligence: 47, color: '#2e7d6b' },
  { provider: 'OpenAI', name: 'Sol', tokensPerDollar: 7.4208, intelligence: 54, color: '#2e7d6b' },
  { provider: 'OpenAI', name: 'Astra', tokensPerDollar: 1.8552, intelligence: 61, color: '#2e7d6b' },
  { provider: 'Anthropic', name: 'Sonnet', tokensPerDollar: 11.1042, intelligence: 52, color: '#c25e3a' },
  { provider: 'Anthropic', name: 'Opus', tokensPerDollar: 5.5521, intelligence: 55, color: '#c25e3a' },
  { provider: 'Anthropic', name: 'Fable', tokensPerDollar: 1.3366, intelligence: 62, color: '#c25e3a' },
  { provider: 'compute.cheap', name: 'DeepSeek', tokensPerDollar: 6.0938, intelligence: 38, color: '#7a4fa3' },
];

export const PROVIDERS: { name: string; color: string }[] = [
  { name: 'Google', color: '#3a6bc2' },
  { name: 'OpenAI', color: '#2e7d6b' },
  { name: 'Anthropic', color: '#c25e3a' },
  { name: 'compute.cheap', color: '#7a4fa3' },
];
