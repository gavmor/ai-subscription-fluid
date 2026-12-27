import { MODELS, type ModelFluid } from './data';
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
export const DEFAULT_FLOW_MODELS: readonly number[] = [9, 0, 8]; // DeepSeek (38), Hydrogen (50), Fable (62)

/** Simulated seconds per equal-dollar quota window at 1x speed. */
export const QUOTA_CYCLE_SECONDS = 10;
/** Particle volume per 1M exclusive-use tokens per fee dollar per cycle. */
export const PARTICLES_PER_MILLION_TOKENS = 50;
/** Peak burst emission rate (particles/sec at 1x speed) while subscription quota remains. */
export const BURST_PARTICLES_PER_SECOND = 100;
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
  /** True for pay-as-you-go APIs (steady flow, no quota cap or cooldown). */
  payAsYouGo: boolean;
  /** Total particles allotted per equal-dollar quota cycle. */
  cycleParticles: number;
  /** Instantaneous emission rate (particles/sec at 1x speed) while pouring. */
  emitRate: number;
  /** Seconds spent pouring per cycle at 1x speed. */
  burstDuration: number;
  /** Seconds spent in cooldown per cycle at 1x speed (0 for PAYG). */
  cooldownDuration: number;
}

export interface QuotaStatus {
  state: 'payg' | 'pouring' | 'cooldown';
  /** 1..0 remaining quota while pouring; 0..1 recharge progress during cooldown; 1 for PAYG. */
  barFraction: number;
  /** Real seconds remaining until cooldown ends at the current speed (0 when not cooling down). */
  cooldownRemaining: number;
  /** 1-indexed quota cycle counter. */
  cycle: number;
  /** Cumulative fluid particles emitted so far. */
  emittedTotal: number;
}

/**
 * Derives a model's quota cycle parameters from treemap_deepseek.csv volume:
 * - Subscriptions burst at BURST_PARTICLES_PER_SECOND until their per-dollar
 *   quota runs out, then cool down for the rest of the QUOTA_CYCLE_SECONDS window.
 * - Pay-as-you-go APIs (DeepSeek) stream their per-dollar volume steadily with no cooldown.
 */
export function modelQuota(model: ModelFluid): QuotaSpec {
  const cycleParticles = Math.max(1, Math.round(model.tokensPerDollar * PARTICLES_PER_MILLION_TOKENS));
  if (model.payAsYouGo) {
    return {
      payAsYouGo: true,
      cycleParticles,
      emitRate: cycleParticles / QUOTA_CYCLE_SECONDS,
      burstDuration: QUOTA_CYCLE_SECONDS,
      cooldownDuration: 0,
    };
  }
  const emitRate = Math.max(BURST_PARTICLES_PER_SECOND, cycleParticles / QUOTA_CYCLE_SECONDS);
  const burstDuration = Math.min(QUOTA_CYCLE_SECONDS, cycleParticles / emitRate);
  return {
    payAsYouGo: false,
    cycleParticles,
    emitRate,
    burstDuration,
    cooldownDuration: Math.max(0, QUOTA_CYCLE_SECONDS - burstDuration),
  };
}

/**
 * Corrosion power rises exponentially with Artificial Analysis Intelligence
 * Index v5.1 on the same 6x span (intel 38..62) as tank density:
 * DeepSeek (38) = 0.35x, Sonnet (52) = 1.00x, Fable (62) = 2.10x.
 */
export function modelCorrosionPower(intelligence: number): number {
  return 0.35 * Math.pow(6, (intelligence - 38) / 24);
}

/** A bounded 1:1-pixel simulation for one model corroding a configurable obstacle under usage quotas. */
export class FlowSimulation {
  private sim: number | null;
  private carry = 0;
  private simW: number;
  private simH: number;
  private cycleElapsed = 0;
  private cycleRemaining: number;
  private cycle = 1;
  private emittedTotal = 0;
  private lastRate = 1;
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
  ) {
    this.simW = Math.max(120, Math.round(width));
    this.simH = Math.max(260, Math.round(height));
    this.obstacleId = obstacleId;
    this.compositionId = compositionId;
    const modelInfo = MODELS[this.model] ?? MODELS[0];
    this.quota = modelQuota(modelInfo);
    this.cycleRemaining = this.quota.cycleParticles;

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
    const baseRate = BASE_CORROSION_RATE * modelCorrosionPower(modelInfo.intelligence);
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

  /** Current quota/cooldown status for HUD display and nozzle state. */
  getQuotaStatus(): QuotaStatus {
    if (this.quota.payAsYouGo) {
      return {
        state: 'payg',
        barFraction: 1,
        cooldownRemaining: 0,
        cycle: this.cycle,
        emittedTotal: this.emittedTotal,
      };
    }
    if (this.cycleRemaining > 0) {
      return {
        state: 'pouring',
        barFraction: Math.max(0, Math.min(1, this.cycleRemaining / this.quota.cycleParticles)),
        cooldownRemaining: 0,
        cycle: this.cycle,
        emittedTotal: this.emittedTotal,
      };
    }
    const simRemaining = Math.max(0, QUOTA_CYCLE_SECONDS - this.cycleElapsed);
    const cdElapsed = Math.max(0, this.cycleElapsed - this.quota.burstDuration);
    const barFraction = this.quota.cooldownDuration > 1e-6
      ? Math.max(0, Math.min(1, cdElapsed / this.quota.cooldownDuration))
      : 1;
    return {
      state: 'cooldown',
      barFraction,
      cooldownRemaining: simRemaining / Math.max(0.1, this.lastRate),
      cycle: this.cycle,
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

  step(dt: number, rate: number, velocity: number): void {
    const sim = this.sim;
    if (sim === null) return;
    const safeDt = Math.max(0, dt);
    const safeRate = Math.max(0, rate);
    if (safeRate > 0) this.lastRate = safeRate;
    const simDt = safeDt * safeRate;

    let emit = 0;
    if (this.quota.payAsYouGo) {
      this.cycleElapsed += simDt;
      while (this.cycleElapsed >= QUOTA_CYCLE_SECONDS - 1e-9) {
        this.cycleElapsed = Math.max(0, this.cycleElapsed - QUOTA_CYCLE_SECONDS);
        this.cycle += 1;
      }
      this.carry += this.quota.emitRate * simDt;
      emit = Math.floor(this.carry);
      this.carry -= emit;
    } else {
      let remDt = simDt;
      while (remDt > 1e-9) {
        const toReset = QUOTA_CYCLE_SECONDS - this.cycleElapsed;
        const slice = Math.min(remDt, toReset);
        if (this.cycleRemaining > 0) {
          this.carry += this.quota.emitRate * slice;
          const n = Math.min(this.cycleRemaining, Math.floor(this.carry));
          this.carry -= n;
          this.cycleRemaining -= n;
          emit += n;
          if (this.cycleRemaining === 0) this.carry = 0;
        }
        this.cycleElapsed += slice;
        remDt -= slice;
        if (this.cycleElapsed >= QUOTA_CYCLE_SECONDS - 1e-9) {
          this.cycleElapsed = 0;
          this.cycleRemaining = this.quota.cycleParticles;
          this.carry = 0;
          this.cycle += 1;
        }
      }
    }

    const midX = this.simW / 2;
    if (emit > 0) {
      this.emittedTotal += emit;
      Module._pvfs_add_particles_vel!(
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