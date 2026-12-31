import { MODELS, getIntelMode, monthlyTokens, planTerms, poolModels, shareFor, type Allocation, type Budget, type ModelFluid, INTEL_BINS } from './data';
import {
  FLOW_MAT_BONE,
  FLOW_MAT_FLUID,
  FLOW_MAT_GAS,
  FLOW_MAT_PLASTER,
  FLOW_MAT_SLUDGE,
  FLOW_MAT_SPENT,
  FLOW_MAT_STONE,
  OBSTACLE_BY_ID,
  OBSTACLE_MATERIALS,
  buildObstacleRects,
  type CompositionId,
  type ObstacleId,
} from './obstacles';

export {
  COMPOSITION_BY_ID,
  COMPOSITION_IDS,
  COMPOSITION_PRESETS,
  FLOW_MAT_BONE,
  FLOW_MAT_CASTLE,
  FLOW_MAT_FLUID,
  FLOW_MAT_GAS,
  FLOW_MAT_PLASTER,
  FLOW_MAT_SLUDGE,
  FLOW_MAT_SPENT,
  FLOW_MAT_STONE,
  FLOW_SOLID_MATERIALS,
  OBSTACLE_BY_ID,
  OBSTACLE_IDS,
  OBSTACLE_MATERIALS,
  OBSTACLE_PRESETS,
  buildObstacleRects,
  obstacleMaterialShares,
  type CompositionId,
  type CompositionPreset,
  type ObstacleId,
  type ObstacleMaterialCode,
  type ObstacleMaterialSpec,
  type ObstaclePreset,
  type ObstacleRect,
} from './obstacles';

export const FLOW_WIDTH = 760;
export const FLOW_HEIGHT = 500;
export const FLOW_LANES = 3;
export const MIN_FLOW_LANES = 1;
export const MAX_FLOW_LANES = 6;
export const MAX_FLOW_PARTICLES = 9000;
export const DEFAULT_FLOW_MODELS: readonly number[] = [10, 0, 5]; // DeepSeek (38), Hydrogen (50), Astra (61)

/** Simulated seconds per 5-hour rolling session burst window. */
export const SESSION_WINDOW_SECONDS = 5;
/** Number of 5-hour sessions per simulated 7-day week. */
export const SESSIONS_PER_WEEK = 6;
/** Simulated seconds per 7-day weekly quota window. */
export const WEEK_WINDOW_SECONDS = SESSION_WINDOW_SECONDS * SESSIONS_PER_WEEK;
/** Weeks per month, for slicing a monthly plan into weekly quota. */
export const WEEKS_PER_MONTH = 52 / 12;
/** Simulated seconds per month: the common clock every lane shares.
 *  Subscription weeks nest inside it; pay-as-you-go caps on it. */
export const MONTH_WINDOW_SECONDS = WEEK_WINDOW_SECONDS * WEEKS_PER_MONTH;
/** Particle volume per 1M exclusive-use tokens per simulated week. */
export const WEEK_PARTICLES_PER_MILLION = 30; // at $20/month; $200 scales down 10x
/** Peak burst emission rate (particles/sec) while subscription quota remains. */
export const BURST_PARTICLES_PER_SECOND = 80;
export const CASTLE_NOZZLE_TOP = 72;

export const FLOW_BRUSH_MODES = ['focus', 'stir', 'compact'] as const;
export type FlowBrushMode = (typeof FLOW_BRUSH_MODES)[number];
export const FLOW_BRUSH_RADIUS = 56;

const FLOW_MAT_EVAPORATE = -2;
const BASE_CORROSION_RATE = 0.085;
const CASTLE_TARGET_SPACING_PX = 2.85;
const CASTLE_BOTTOM_MARGIN = 45;
const COLLAPSE_FLOOR_MARGIN = 25;
const CASTLE_BASE_BOTTOM = 180 + 43 * 5; // 395
export const FLOW_SOLID_MASK = (1 << FLOW_MAT_PLASTER) | (1 << FLOW_MAT_STONE) | (1 << FLOW_MAT_BONE);
export const FLOW_DRAIN_MASK = (1 << FLOW_MAT_FLUID) | (1 << FLOW_MAT_SPENT) | (1 << FLOW_MAT_SLUDGE);
/** Compact (/clear) brush removes spent fluid and sludge clogging pits while preserving fresh fluid and rock. */
export const FLOW_COMPACT_MASK = (1 << FLOW_MAT_SPENT) | (1 << FLOW_MAT_SLUDGE);

/** Default composite castle rects (kept exported for tests and direct inspection). */
export const FLOW_OBSTACLE_RECTS = buildObstacleRects('castle', 'native');

export interface QuotaSpec {
  /** True for pay-as-you-go APIs (steady flow, no session or weekly cap). */
  payAsYouGo: boolean;
  /** True for time-capped hardware (steady flow at hardware rate, no session or weekly cap). */
  steady: boolean;
  /** Total equal-dollar particles allotted per simulated 7-day week. */
  weekParticles: number;
  /** Maximum particles spendable in a single 5-hour rolling burst session. */
  sessionParticles: number;
  /** Instantaneous emission rate (particles/sec) while pouring. */
  emitRate: number;
  /** Seconds spent pouring during a full 5-hour session burst. */
  sessionBurstDuration: number;
  /** Seconds spent in 5-hour cooldown after exhausting one session burst. */
  sessionCooldownDuration: number;
  /** Number of consecutive heavy sessions required to exhaust the weekly pool. */
  sessionsToExhaustWeek: number;
  /** Seconds spent locked out at the weekly cap before the 7-day reset. */
  weeklyLockoutDuration: number;
  /** Simulated seconds per session window (5h; a full month for pay-as-you-go). */
  sessionWindow: number;
  /** Simulated seconds per pool window (7d; a full month for pay-as-you-go). */
  weekWindow: number;
}

export type QuotaState = 'payg' | 'pouring' | 'session_cooldown' | 'weekly_cap' | 'empty';

export interface QuotaStatus {
  state: QuotaState;
  /** Tier 1 (5h session): 1..0 remaining while pouring; 0..1 recharge in 5h cooldown; 0 on weekly cap; 1 for PAYG. */
  sessionFraction: number;
  /** Tier 2 (7d week): 1..0 remaining weekly pool; 0..1 recharge during weekly lockout; 1 for PAYG. */
  weekFraction: number;
  /** Seconds remaining until pouring resumes (next 5h session or 7d week reset; 0 while pouring/PAYG). */
  cooldownRemaining: number;
  /** 1-indexed session counter within the current week (1..SESSIONS_PER_WEEK). */
  session: number;
  /** 1-indexed simulated week counter. */
  week: number;
  /** Cumulative fluid particles actually spawned so far. */
  emittedTotal: number;
}


/** Quota for a lane spending `totalMonthlyTokens` (M) under one plan's cap shape. */
export function quotaFromTokens(totalMonthlyTokens: number, budget: Budget, kind: 'subscription' | 'payg' | 'steady', sessionShare = 0.25): QuotaSpec {
  const scale = WEEK_PARTICLES_PER_MILLION * (20 / budget);
  const emitRate = BURST_PARTICLES_PER_SECOND;
  if (kind !== 'subscription') {
    const monthParticles = Math.round(totalMonthlyTokens * scale);
    const monthWindow = WEEK_WINDOW_SECONDS * WEEKS_PER_MONTH;
    return {
      payAsYouGo: kind === 'payg', steady: kind === 'steady',
      weekParticles: monthParticles, sessionParticles: monthParticles,
      emitRate: monthParticles / monthWindow, sessionBurstDuration: monthWindow,
      sessionCooldownDuration: 0, sessionsToExhaustWeek: 1, weeklyLockoutDuration: 0,
      sessionWindow: monthWindow, weekWindow: monthWindow,
    };
  }
  const weekParticles = Math.max(1, Math.round((totalMonthlyTokens / WEEKS_PER_MONTH) * scale));
  const share = Math.max(1 / SESSIONS_PER_WEEK, Math.min(1, sessionShare));
  const sessionParticles = Math.max(1, Math.min(weekParticles, Math.ceil(weekParticles * share)));
  const sessionBurstDuration = Math.min(SESSION_WINDOW_SECONDS, sessionParticles / emitRate);
  const sessionCooldownDuration = Math.max(0, SESSION_WINDOW_SECONDS - sessionBurstDuration);
  const fullSessions = Math.floor(weekParticles / sessionParticles);
  const remainder = weekParticles - fullSessions * sessionParticles;
  const exhaustTime = remainder > 0
    ? fullSessions * SESSION_WINDOW_SECONDS + remainder / emitRate
    : Math.max(0, fullSessions - 1) * SESSION_WINDOW_SECONDS + sessionBurstDuration;
  return {
    payAsYouGo: false, steady: false, weekParticles, sessionParticles, emitRate,
    sessionBurstDuration, sessionCooldownDuration,
    sessionsToExhaustWeek: weekParticles / sessionParticles,
    weeklyLockoutDuration: Math.max(0, WEEK_WINDOW_SECONDS - exhaustTime),
    sessionWindow: SESSION_WINDOW_SECONDS, weekWindow: WEEK_WINDOW_SECONDS,
  };
}

export interface PlanLane {
  provider: string;
  plan: string;
  /** Pool entries with budget share and monthly tokens (M) at that share. */
  mix: { index: number; share: number; tokens: number }[];
  totalTokens: number;
  /** Token-weighted intelligence and corrosion power of the mix. */
  intel: number;
  power: number;
  quota: QuotaSpec;
}

/**
 * A heterogeneous plan lane: the whole budget spent across the provider's
 * pool in slider proportions. Fluid volume and corrosion are token-weighted
 * over the mix; the cap shape is the plan's (one shared pool).
 */
export function planLane(provider: string, budget: Budget, allocation: Allocation): PlanLane {
  const mix = poolModels(provider, budget).map((index) => {
    const share = shareFor(index, budget, allocation);
    return { index, share, tokens: monthlyTokens(MODELS[index], budget) * share };
  });
  const totalTokens = mix.reduce((sum, e) => sum + e.tokens, 0);
  const weight = (e: { tokens: number }) => (totalTokens > 0 ? e.tokens / totalTokens : 0);
  const intel = mix.reduce((sum, e) => sum + weight(e) * MODELS[e.index].intelligence, 0);
  const power = mix.reduce((sum, e) => sum + weight(e) * expectedCorrosionPower(MODELS[e.index]), 0);
  const rep = MODELS[mix[0]?.index ?? 0];
  const terms = planTerms(rep, budget);
  const kind = terms.steady ? 'steady' : terms.payAsYouGo ? 'payg' : 'subscription';
  const sessionShare = provider === 'Ollama Cloud' ? 1 : 0.25;
  return { provider, plan: terms.plan, mix, totalTokens, intel, power, quota: quotaFromTokens(totalTokens, budget, kind, sessionShare) };
}

/**
 * Derives a model's two-tier quota parameters from treemap_deepseek.csv volume:
 * - Subscriptions enforce a 5-hour session burst cap (Tier 1) nested inside a 7-day weekly pool
 *   (Tier 2). Consecutive heavy sessions drain the weekly pool before the week ends, triggering a
 *   weekly lockout (most sharply on small-quota frontier models).
 * - Pay-as-you-go caps at the dollar equivalent: same session share of its weekly dollar slice, same emit rate.
 */
export function modelQuota(model: ModelFluid, budget: Budget = 20, allocShare = 1): QuotaSpec {
  const scale = WEEK_PARTICLES_PER_MILLION * (20 / budget);
  const weekParticles = Math.max(1, Math.round((monthlyTokens(model, budget) * allocShare / WEEKS_PER_MONTH) * scale));
  const terms = planTerms(model, budget);
  // Commensurate caps: subscriptions share a uniform session share
  // (0.25, Google's measured 5h/weekly ratio, unless a real cap is
  // known: Fable 0.5, Ollama credits 1); pay-as-you-go caps monthly
  // only, at the dollar equivalent of the subscription, paced evenly
  // across the month. Subscriptions pour at the universal burst rate.
  const emitRate = BURST_PARTICLES_PER_SECOND;
  if (terms.payAsYouGo || terms.steady) {
    // Monthly cap only, matching the pay schedule (or the hardware
    // clock), paced evenly across the month: no session or weekly
    // wall, no front-loaded lockout. Zero tokens stays zero.
    const monthParticles = Math.round(monthlyTokens(model, budget) * allocShare * scale);
    const monthWindow = WEEK_WINDOW_SECONDS * WEEKS_PER_MONTH;
    return {
      payAsYouGo: terms.payAsYouGo ?? false,
      steady: terms.steady ?? false,
      weekParticles: monthParticles,
      sessionParticles: monthParticles,
      emitRate: monthParticles / monthWindow,
      sessionBurstDuration: monthWindow,
      sessionCooldownDuration: 0,
      sessionsToExhaustWeek: 1,
      weeklyLockoutDuration: 0,
      sessionWindow: monthWindow,
      weekWindow: monthWindow,
    };
  }
  const share = Math.max(1 / SESSIONS_PER_WEEK, Math.min(1, terms.sessionCapShare ?? 0.25));
  const sessionParticles = Math.max(1, Math.min(weekParticles, Math.ceil(weekParticles * share)));
  const sessionBurstDuration = Math.min(SESSION_WINDOW_SECONDS, sessionParticles / emitRate);
  const sessionCooldownDuration = Math.max(0, SESSION_WINDOW_SECONDS - sessionBurstDuration);
  const fullSessions = Math.floor(weekParticles / sessionParticles);
  const remainder = weekParticles - fullSessions * sessionParticles;
  const exhaustTime = remainder > 0
    ? fullSessions * SESSION_WINDOW_SECONDS + remainder / emitRate
    : Math.max(0, fullSessions - 1) * SESSION_WINDOW_SECONDS + sessionBurstDuration;
  const weeklyLockoutDuration = Math.max(0, WEEK_WINDOW_SECONDS - exhaustTime);
  return {
    payAsYouGo: terms.payAsYouGo ?? false,
    steady: false,
    weekParticles,
    sessionParticles,
    emitRate,
    sessionBurstDuration,
    sessionCooldownDuration,
    sessionsToExhaustWeek: weekParticles / sessionParticles,
    weeklyLockoutDuration,
    sessionWindow: SESSION_WINDOW_SECONDS,
    weekWindow: WEEK_WINDOW_SECONDS,
  };
}

/**
 * Corrosion power rises exponentially with Artificial Analysis Intelligence
 * Index v5.1.1 on the same 6x span (intel 38..62) as tank density:
 * DeepSeek (38) = 0.35x, Sonnet (52) = 1.00x, Fable (62) = 2.10x.
 */
export function modelCorrosionPower(intelligence: number): number {
  return 0.35 * Math.pow(6, (intelligence - 38) / 24);
}

/** Expected corrosion power over the model's intelligence distribution. */
export function expectedCorrosionPower(model: ModelFluid): number {
  if (getIntelMode() === 'mean') return modelCorrosionPower(model.intelligence);
  let sum = 0;
  for (let bin = 0; bin < INTEL_BINS; bin++) {
    const [a1, a2, a3] = model.intelMetalog;
    const u = (bin + 0.5) / INTEL_BINS;
    const logit = Math.log(u / (1 - u));
    sum += modelCorrosionPower(a1 + a2 * logit + a3 * (u - 0.5) * logit);
  }
  return sum / INTEL_BINS;
}

/** A bounded 1:1-pixel simulation for one model corroding a configurable obstacle under two-tier usage quotas. */
export class FlowSimulation {
  private sim: number | null;
  private carry = 0;
  private simW: number;
  private simH: number;
  private sessionElapsed = 0;
  private weekElapsed = 0;
  private monthElapsed = 0;
  private sessionRemaining: number;
  private weekRemaining: number;
  private session = 1;
  private week = 1;
  private weeklyLockoutStart: number | null = null;
  private emittedTotal = 0;
  private readonly initialByMaterial: Record<number, number> = {
    [FLOW_MAT_PLASTER]: 0,
    [FLOW_MAT_STONE]: 0,
    [FLOW_MAT_BONE]: 0,
  };
  readonly quota: QuotaSpec;
  readonly obstacleId: ObstacleId;
  readonly compositionId: CompositionId;
  readonly initialCastleParticles: number;

  constructor(
    private readonly model: number,
    width = FLOW_WIDTH,
    height = FLOW_HEIGHT,
    obstacleId: ObstacleId = 'castle',
    compositionId: CompositionId = 'native',
    budget: Budget = 20,
    share = 1,
    lane?: PlanLane,
  ) {
    this.simW = Math.max(120, Math.round(width));
    this.simH = Math.max(260, Math.round(height));
    this.obstacleId = obstacleId;
    this.compositionId = compositionId;
    const modelInfo = MODELS[this.model] ?? MODELS[0];
    this.quota = lane?.quota ?? modelQuota(modelInfo, budget, share);
    this.weekRemaining = this.quota.weekParticles;
    this.sessionRemaining = Math.min(this.quota.sessionParticles, this.weekRemaining);

    const offsetX = (this.simW - FLOW_WIDTH) / 2;
    const offsetY = (this.simH - CASTLE_BOTTOM_MARGIN) - CASTLE_BASE_BOTTOM;

    const sim = Module._pvfs_new_sim!(MAX_FLOW_PARTICLES, 8, 12000, 1024);
    this.sim = sim;
    Module._pvfs_set_sim_size!(sim, this.simW, this.simH, 0, 0, 1);
    Module._pvfs_set_max_particles!(sim, MAX_FLOW_PARTICLES);
    Module._pvfs_set_sim_gravity!(sim, 0, 0.16);
    for (let m = 0; m < 7; m++) Module._pvfs_add_material!(sim, 1, 2, 0.25, 0.25);
    Module._pvfs_set_parameters!(sim, 7.2, 0.04, 0.22, 3.2, 1.05, 1.4, 1.55, 0.8);

    // Fluid, sludge, spent fluid, and buoyant fizz gas.
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_FLUID, 1.05, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_SLUDGE, 1.55, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_SPENT, 0.8, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_GAS, 0.2, -0.5, 0.1);

    Module._pvfs_set_material_phase?.(sim, FLOW_MAT_FLUID, 0, 0, FLOW_MAT_SPENT, 1.0, 0);
    Module._pvfs_set_material_phase?.(sim, FLOW_MAT_GAS, 0.03, 1.4, FLOW_MAT_EVAPORATE, 0, 0);

    // Composite obstacle materials: soft sandstone, cut stone, and hard iron-granite bones.
    const preset = OBSTACLE_BY_ID[obstacleId] ?? OBSTACLE_BY_ID.castle;
    const solidGravityScale = preset.loadBearing ? 0.6 : 1.0;
    for (const spec of OBSTACLE_MATERIALS) {
      Module._pvfs_set_material_physics?.(sim, spec.id, spec.density, solidGravityScale, spec.viscosity);
      Module._pvfs_set_material_phase?.(sim, spec.id, 0, 0, FLOW_MAT_SLUDGE, 1.0, 0.28);
      Module._pvfs_set_material_springs?.(
        sim,
        spec.id,
        spec.springStiffness,
        spec.springYield,
        spec.springPlasticity,
        spec.springBreakCharge,
        0,
      );
    }

    // Cap spacingRatio at <= 0.72 * kernelRadius so locked solid walls stay watertight without excessive particle counts.
    const kr = Module._pvfs_get_kernel_radius?.(sim) || 5.0;
    const spacingRatio = Math.max(0.48, Math.min(0.72, CASTLE_TARGET_SPACING_PX / kr));
    const springRadius = Math.min(0.95, spacingRatio * (preset.loadBearing ? 1.35 : 1.28));

    const rects = buildObstacleRects(obstacleId, compositionId);
    let castleParticles = 0;
    for (const [x1, y1, x2, y2, mat, locked] of rects) {
      const added = Module._pvfs_add_solid_rect_aligned?.(
        sim,
        mat,
        x1 + offsetX,
        y1 + offsetY,
        x2 + offsetX,
        y2 + offsetY,
        spacingRatio,
        locked,
        0,
        offsetX,
        offsetY,
      ) ?? 0;
      castleParticles += added;
      this.initialByMaterial[mat] = (this.initialByMaterial[mat] ?? 0) + added;
    }
    this.initialCastleParticles = castleParticles;

    if (preset.loadBearing) {
      Module._pvfs_build_springs_mask?.(sim, FLOW_SOLID_MASK, springRadius);
    }
    const baseRate = BASE_CORROSION_RATE * (budget / 20) * (lane?.power ?? expectedCorrosionPower(modelInfo));
    for (const spec of OBSTACLE_MATERIALS) {
      Module._pvfs_set_reaction?.(
        sim,
        FLOW_MAT_FLUID,
        spec.id,
        baseRate * spec.wearMultiplier,
        spec.stoich,
        FLOW_MAT_GAS,
        spec.gasChance,
        spec.fizzImpulse,
      );
    }
  }

  get handle(): number | null { return this.sim; }
  get width(): number { return this.simW; }
  get height(): number { return this.simH; }

  /** Current two-tier (5h session + 7d weekly) quota status for HUD display and nozzle state. */
  getQuotaStatus(): QuotaStatus {
    if (this.quota.weekParticles === 0) {
      return {
        state: 'empty',
        sessionFraction: 0,
        weekFraction: 0,
        cooldownRemaining: 0,
        session: this.session,
        week: this.week,
        emittedTotal: this.emittedTotal,
      };
    }
    if (this.weekRemaining === 0) {
      const remaining = Math.max(0, this.quota.weekWindow - this.weekElapsed);
      const lockStart = this.weeklyLockoutStart ?? 0;
      const lockSpan = Math.max(1e-6, this.quota.weekWindow - lockStart);
      const recharge = Math.max(0, Math.min(1, (this.weekElapsed - lockStart) / lockSpan));
      return {
        state: 'weekly_cap',
        sessionFraction: 0,
        weekFraction: recharge,
        cooldownRemaining: remaining,
        session: this.session,
        week: this.week,
        emittedTotal: this.emittedTotal,
      };
    }
    const weekFraction = Math.max(0, Math.min(1, this.weekRemaining / this.quota.weekParticles));
    if (this.sessionRemaining > 0) {
      return {
        state: 'pouring',
        sessionFraction: Math.max(0, Math.min(1, this.sessionRemaining / this.quota.sessionParticles)),
        weekFraction,
        cooldownRemaining: 0,
        session: this.session,
        week: this.week,
        emittedTotal: this.emittedTotal,
      };
    }
    const remaining = Math.max(0, this.quota.sessionWindow - this.sessionElapsed);
    const cdElapsed = Math.max(0, this.sessionElapsed - this.quota.sessionBurstDuration);
    const recharge = this.quota.sessionCooldownDuration > 1e-6
      ? Math.max(0, Math.min(1, cdElapsed / this.quota.sessionCooldownDuration))
      : 1;
    return {
      state: 'session_cooldown',
      sessionFraction: recharge,
      weekFraction,
      cooldownRemaining: remaining,
      session: this.session,
      week: this.week,
      emittedTotal: this.emittedTotal,
    };
  }

  /**
   * Resizes the 1:1 simulation domain without stretching: keeps the obstacle
   * centered horizontally and anchored at the bottom while preserving corrosion state.
   */
  resize(width: number, height: number): void {
    const sim = this.sim;
    const nextW = Math.max(120, Math.round(width));
    const nextH = Math.max(260, Math.round(height));
    if (nextW === this.simW && nextH === this.simH) return;
    const dx = (nextW - this.simW) / 2;
    const dy = nextH - this.simH;
    if (sim !== null) {
      Module._pvfs_set_sim_size!(sim, nextW, nextH, dx, dy, 0);
    }
    this.simW = nextW;
    this.simH = nextH;
  }

  /** Remaining fraction [0, 1] of initial structural integrity for one obstacle material. */
  getMaterialIntegrity(materialId: number): number {
    const sim = this.sim;
    const initial = this.initialByMaterial[materialId] ?? 0;
    if (sim === null || initial <= 0) return 0;
    const count = Module._pvfs_get_particle_count?.(sim) ?? 0;
    if (count === 0 || !Module.HEAPU8 || !Module.HEAPF32) return 0;
    const pos = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
    const mats = new Uint8Array(Module.HEAPU8.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
    const charges = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_charges!(sim), count);
    const collapseY = this.simH - COLLAPSE_FLOOR_MARGIN;
    let integrity = 0;
    for (let i = 0; i < count; i++) {
      if (mats[i] === materialId && pos[2 * i + 1] <= collapseY) integrity += charges[i];
    }
    return Math.max(0, Math.min(1, integrity / initial));
  }

  /** Remaining fraction [0, 1] of initial composite obstacle standing above the collapse floor. */
  getCastleIntegrity(): number {
    const sim = this.sim;
    if (sim === null || this.initialCastleParticles <= 0) return 0;
    const count = Module._pvfs_get_particle_count?.(sim) ?? 0;
    if (count === 0 || !Module.HEAPU8 || !Module.HEAPF32) return 0;
    const pos = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
    const mats = new Uint8Array(Module.HEAPU8.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
    const charges = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_charges!(sim), count);
    const collapseY = this.simH - COLLAPSE_FLOOR_MARGIN;
    let integrity = 0;
    for (let i = 0; i < count; i++) {
      const m = mats[i];
      if ((m === FLOW_MAT_PLASTER || m === FLOW_MAT_STONE || m === FLOW_MAT_BONE) && pos[2 * i + 1] <= collapseY) {
        integrity += charges[i];
      }
    }
    return Math.max(0, Math.min(1, integrity / this.initialCastleParticles));
  }

  /** Fraction [0, 1] of initial obstacle particles that detached and collapsed onto the floor. */
  getCollapsedShare(): number {
    const sim = this.sim;
    if (sim === null || this.initialCastleParticles <= 0) return 0;
    const count = Module._pvfs_get_particle_count?.(sim) ?? 0;
    if (count === 0 || !Module.HEAPU8 || !Module.HEAPF32) return 0;
    const pos = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_positions!(sim), count * 2);
    const mats = new Uint8Array(Module.HEAPU8.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
    const collapseY = this.simH - COLLAPSE_FLOOR_MARGIN;
    let fallen = 0;
    for (let i = 0; i < count; i++) {
      const m = mats[i];
      if ((m === FLOW_MAT_PLASTER || m === FLOW_MAT_STONE || m === FLOW_MAT_BONE) && pos[2 * i + 1] > collapseY) {
        fallen += 1;
      }
    }
    return Math.max(0, Math.min(1, fallen / this.initialCastleParticles));
  }

  /**
   * Applies the interactive prompt-guidance brush in local lane coordinates:
   * - `focus`: attracts falling streams toward a target joint/seam (prompt focus).
   * - `stir`: sweeps and splashes fluid along pointer velocity (manual steering).
   * - `compact`: vacuums spent fluid & sludge clogging a pit without touching fresh fluid or rock (`/clear`).
   */
  applyBrush(
    mode: FlowBrushMode,
    x: number,
    y: number,
    vx = 0,
    vy = 0,
    radius = FLOW_BRUSH_RADIUS,
  ): void {
    const sim = this.sim;
    if (sim === null || !(radius > 0)) return;
    if (mode === 'focus') {
      Module._pvfs_attract_particles?.(sim, x, y, radius * 1.9, 2.8);
    } else if (mode === 'stir') {
      const clampedVx = Math.max(-14, Math.min(14, vx));
      const clampedVy = Math.max(-14, Math.min(14, vy));
      Module._pvfs_drag_particles?.(sim, x, y, radius, clampedVx, clampedVy);
    } else if (mode === 'compact') {
      Module._pvfs_delete_particles_masked?.(sim, x, y, radius * 0.72, FLOW_COMPACT_MASK);
    }
  }

  step(dt: number, velocity = 1, emitEnabled = true): void {
    const sim = this.sim;
    if (sim === null) return;
    const safeDt = Math.max(0, dt);

    let emit = 0;
    if (emitEnabled && safeDt > 0) {

        let remDt = safeDt;
        while (remDt > 1e-9) {
          const toSessionReset = this.quota.sessionWindow - this.sessionElapsed;
          const toWeekReset = this.quota.weekWindow - this.weekElapsed;
          const toMonthReset = MONTH_WINDOW_SECONDS - this.monthElapsed;
          const slice = Math.min(remDt, toSessionReset, toWeekReset, toMonthReset);
          const avail = Math.min(this.sessionRemaining, this.weekRemaining);
          if (avail > 0) {
            this.carry += this.quota.emitRate * slice;
            const n = Math.min(avail, Math.floor(this.carry));
            this.carry -= n;
            this.sessionRemaining -= n;
            this.weekRemaining -= n;
            emit += n;
            if (this.weekRemaining === 0 && this.weeklyLockoutStart === null) {
              this.weeklyLockoutStart = Math.min(this.quota.weekWindow, this.weekElapsed + slice);
              this.carry = 0;
            } else if (this.sessionRemaining === 0) {
              this.carry = 0;
            }
          }
          this.sessionElapsed += slice;
          this.weekElapsed += slice;
          this.monthElapsed += slice;
          remDt -= slice;
          if (this.monthElapsed >= MONTH_WINDOW_SECONDS - 1e-9) {
            // Common month boundary: every lane resets together.
            this.monthElapsed = 0;
            this.weekElapsed = 0;
            this.sessionElapsed = 0;
            this.week = 1;
            this.session = 1;
            this.weekRemaining = this.quota.weekParticles;
            this.sessionRemaining = Math.min(this.quota.sessionParticles, this.weekRemaining);
            this.weeklyLockoutStart = null;
            this.carry = 0;
          } else if (this.weekElapsed >= this.quota.weekWindow - 1e-9) {
            this.weekElapsed = 0;
            this.sessionElapsed = 0;
            this.week += 1;
            this.session = 1;
            this.weekRemaining = this.quota.weekParticles;
            this.sessionRemaining = Math.min(this.quota.sessionParticles, this.weekRemaining);
            this.weeklyLockoutStart = null;
            this.carry = 0;
          } else if (this.sessionElapsed >= this.quota.sessionWindow - 1e-9) {
            this.sessionElapsed = 0;
            this.session = Math.min(SESSIONS_PER_WEEK, this.session + 1);
            this.sessionRemaining = Math.min(this.quota.sessionParticles, this.weekRemaining);
            this.carry = 0;
          }
        }
    }

    const midX = this.simW / 2;
    if (emit > 0) {
      const rawAdded = Module._pvfs_add_particles_vel!(
        sim,
        emit,
        FLOW_MAT_FLUID,
        midX - 35,
        CASTLE_NOZZLE_TOP,
        midX + 35,
        CASTLE_NOZZLE_TOP + 7,
        0,
        3 * velocity,
        0.3,
      );
      const added = typeof rawAdded === 'number' && Number.isFinite(rawAdded)
        ? Math.max(0, Math.min(emit, rawAdded))
        : emit;
      this.emittedTotal += added;
      const unspawned = emit - added;
      if (unspawned > 0) {
        this.sessionRemaining = Math.min(this.quota.sessionParticles, this.sessionRemaining + unspawned);
        this.weekRemaining = Math.min(this.quota.weekParticles, this.weekRemaining + unspawned);
        if (this.weekRemaining > 0) this.weeklyLockoutStart = null;
      }
    }
    Module._pvfs_update_sim_before_collisions!(sim, safeDt * 60);
    Module._pvfs_update_sim_after_collisions!(sim, safeDt * 60);
    // Drain only runoff materials along the bottom floor; obstacle solids are excluded by FLOW_DRAIN_MASK.
    for (let x = 0; x <= this.simW; x += 28) {
      Module._pvfs_delete_particles_masked!(sim, x, this.simH + 20, 28, FLOW_DRAIN_MASK);
    }
  }

  destroy(): void {
    if (this.sim !== null) Module._pvfs_delete_sim!(this.sim);
    this.sim = null;
  }
}