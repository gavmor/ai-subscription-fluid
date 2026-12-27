import { MODELS, type ModelFluid } from './data';

export const FLOW_WIDTH = 760;
export const FLOW_HEIGHT = 500;
export const FLOW_LANES = 3;
export const MAX_FLOW_PARTICLES = 6000;
export const DEFAULT_FLOW_MODELS: readonly [number, number, number] = [9, 0, 8]; // DeepSeek (38), Hydrogen (50), Fable (62)

export const FLOW_MAT_FLUID = 0;
export const FLOW_MAT_STONE = 1;
/** Backwards-compatible alias for medium masonry stone. */
export const FLOW_MAT_CASTLE = FLOW_MAT_STONE;
export const FLOW_MAT_SLUDGE = 2;
export const FLOW_MAT_SPENT = 3;
export const FLOW_MAT_GAS = 4;
/** Soft sandstone / plaster exterior cladding and battlements (erodes quickly). */
export const FLOW_MAT_PLASTER = 5;
/** Hard iron-granite internal skeleton ("bones" — resists corrosion). */
export const FLOW_MAT_BONE = 6;

export const FLOW_SOLID_MATERIALS = [FLOW_MAT_PLASTER, FLOW_MAT_STONE, FLOW_MAT_BONE] as const;

export interface ObstacleMaterialSpec {
  id: number;
  code: 'S' | '#' | 'B';
  label: string;
  /** Relative corrosion rate multiplier (>1 softer, <1 harder). */
  wearMultiplier: number;
  /** Stoichiometric neutralization factor (higher = neutralizes acid faster). */
  stoich: number;
  gasChance: number;
  fizzImpulse: number;
  density: number;
  viscosity: number;
  springStiffness: number;
  springBreakCharge: number;
  intactRgb: readonly [number, number, number];
  pittedRgb: readonly [number, number, number];
  swatchHex: string;
}

export const OBSTACLE_MATERIALS: readonly ObstacleMaterialSpec[] = [
  {
    id: FLOW_MAT_PLASTER,
    code: 'S',
    label: 'Sandstone (soft)',
    wearMultiplier: 2.6,
    stoich: 0.55,
    gasChance: 0.36,
    fizzImpulse: 0.032,
    density: 1.25,
    viscosity: 0.9,
    springStiffness: 0.22,
    springBreakCharge: 0.5,
    intactRgb: [204, 184, 148],
    pittedRgb: [122, 96, 66],
    swatchHex: '#ccb894',
  },
  {
    id: FLOW_MAT_STONE,
    code: '#',
    label: 'Cut stone',
    wearMultiplier: 1.0,
    stoich: 1.05,
    gasChance: 0.26,
    fizzImpulse: 0.025,
    density: 1.35,
    viscosity: 0.94,
    springStiffness: 0.35,
    springBreakCharge: 0.35,
    intactRgb: [142, 149, 158],
    pittedRgb: [73, 54, 43],
    swatchHex: '#8e959e',
  },
  {
    id: FLOW_MAT_BONE,
    code: 'B',
    label: 'Iron-granite bones (hard)',
    wearMultiplier: 0.08,
    stoich: 3.0,
    gasChance: 0.12,
    fizzImpulse: 0.014,
    density: 1.5,
    viscosity: 0.98,
    springStiffness: 0.55,
    springBreakCharge: 0.2,
    intactRgb: [78, 88, 102],
    pittedRgb: [98, 56, 44],
    swatchHex: '#4e5866',
  },
];

const OBSTACLE_MAT_BY_CODE: Record<string, number> = {
  S: FLOW_MAT_PLASTER,
  '#': FLOW_MAT_STONE,
  B: FLOW_MAT_BONE,
};

/** Simulated seconds per equal-dollar quota window at 1x speed. */
export const QUOTA_CYCLE_SECONDS = 10;
/** Particle volume per 1M exclusive-use tokens per fee dollar per cycle. */
export const PARTICLES_PER_MILLION_TOKENS = 50;
/** Peak burst emission rate (particles/sec at 1x speed) while subscription quota remains. */
export const BURST_PARTICLES_PER_SECOND = 100;
export const CASTLE_NOZZLE_TOP = 72;

const FLOW_MAT_EVAPORATE = -2;
const BASE_CORROSION_RATE = 0.05;
const CASTLE_RECT_INSET = 1.1;
const CASTLE_TARGET_SPACING_PX = 3.2;
const CASTLE_BOTTOM_MARGIN = 45;
const CASTLE_BASE_BOTTOM = 180 + 43 * 5; // 395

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

// Traced from the supplied castle silhouette (window + doorway intact), layered into
// three structural materials: soft sandstone facade/battlements (S), cut stone walls (#),
// and hard iron-granite internal bones (B: spire spine, window frame, tie-beams, ribs, plinth).
const CASTLE = [
  '...............S................',
  '...............SS...............',
  '..............SSSS..............',
  '..............S##S..............',
  '.............S#BB#S.............',
  '............S##BB##S............',
  '............S##BB##S............',
  '...........SS##BB##S............',
  '............S##BB#S.............',
  '............S#BBB#S.............',
  '............SBBBBBS.............',
  '............BB#..BB.............',
  '............BB...BB.............',
  '............BB...BB.............',
  '............BB...BB.............',
  '............SBBBBBS.............',
  '............S##BB#S.............',
  '............S##BB#S.............',
  '......SS....S##BB###S...S.......',
  '......SS..SS###BB###S..SSS......',
  '......SS#######BB#######SS......',
  '......SS#######BB#######SS......',
  '......SSBBBBBBBBBBBBBBBBSS......',
  '......SS#B#####BB#####B#SS......',
  '.SSS.SSS#B#####BB#####B#SSS..SS.',
  '.SSS.SSS#B#####BB#####B#SSS.SSS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BB#######BB#######BB###SS.',
  '.SS###BBBBBBBBBBBBBBBBBBBB###SS.',
  '.SS###BBBBBBBBBBBBBBBBBBBB###SS.',
  'SSS###BB####BBBBBBBB####BB###SSS',
  'SSS###BB####BB....BB####BB###SSS',
  'SSS###BB####BB....BB####BB###SSS',
  'SSS###BB####BB....BB####BB###SSS',
  'SSS###BB###BB.....BB####BB###SSS',
  'SSS###BBBBBBB.....BBBBBBBB###SSS',
  '.SSBBBBBBBBBB......BBBBBBBBSS...',
];

export const FLOW_OBSTACLE_RECTS: readonly (readonly [number, number, number, number, number])[] = (() => {
  const rects: [number, number, number, number, number][] = [];
  CASTLE.forEach((row, y) => {
    for (const match of row.matchAll(/S+|#+|B+/g)) {
      const mat = OBSTACLE_MAT_BY_CODE[match[0][0]];
      const x1 = 300 + match.index * 5, x2 = x1 + match[0].length * 5, y1 = 180 + y * 5;
      const previous = rects.find(r => r[0] === x1 && r[2] === x2 && r[3] === y1 && r[4] === mat);
      if (previous) previous[3] += 5;
      else rects.push([x1, y1, x2, y1 + 5, mat]);
    }
  });
  return rects;
})();

/** A bounded 1:1-pixel simulation for one model corroding a composite castle under usage quotas. */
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
  readonly initialCastleParticles: number;

  constructor(private readonly model: number, width = FLOW_WIDTH, height = FLOW_HEIGHT) {
    this.simW = Math.max(180, Math.round(width));
    this.simH = Math.max(260, Math.round(height));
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
    Module._pvfs_set_parameters!(sim, 7.2, 0.04, 0.14, 2.0, 1.05, 1.35, 1.55, 0.8);

    // Fluid, sludge, spent fluid, and buoyant fizz gas.
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_FLUID, 1.05, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_SLUDGE, 1.55, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_SPENT, 0.8, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_GAS, 0.2, -0.5, 0.1);

    Module._pvfs_set_material_phase?.(sim, FLOW_MAT_FLUID, 0, 0, FLOW_MAT_SPENT, 1.0, 0);
    Module._pvfs_set_material_phase?.(sim, FLOW_MAT_GAS, 0.03, 1.4, FLOW_MAT_EVAPORATE, 0, 0);

    // Composite castle materials: soft sandstone, medium stone, and hard iron-granite bones.
    for (const spec of OBSTACLE_MATERIALS) {
      Module._pvfs_set_material_physics?.(sim, spec.id, spec.density, 1.0, spec.viscosity);
      Module._pvfs_set_material_phase?.(sim, spec.id, 0, 0, FLOW_MAT_SLUDGE, 1.0, 0.28);
      Module._pvfs_set_material_springs?.(sim, spec.id, spec.springStiffness, 0.08, 0.22, spec.springBreakCharge, 0);
    }

    // Keep physical castle particle spacing consistent (~3.2 px) regardless of viewport size.
    const kr = Module._pvfs_get_kernel_radius?.(sim) || 5.0;
    const spacingRatio = Math.max(0.45, Math.min(0.88, CASTLE_TARGET_SPACING_PX / kr));
    const springRadius = Math.min(0.95, spacingRatio * 1.28);

    let castleParticles = 0;
    for (const [x1, y1, x2, y2, mat] of FLOW_OBSTACLE_RECTS) {
      const added = Module._pvfs_add_solid_rect?.(
        sim,
        mat,
        x1 + offsetX + CASTLE_RECT_INSET,
        y1 + offsetY + CASTLE_RECT_INSET,
        x2 + offsetX - CASTLE_RECT_INSET,
        y2 + offsetY - CASTLE_RECT_INSET,
        spacingRatio,
        1,
        0,
      ) ?? 0;
      castleParticles += added;
      this.initialByMaterial[mat] = (this.initialByMaterial[mat] ?? 0) + added;
    }
    this.initialCastleParticles = castleParticles;

    const baseRate = BASE_CORROSION_RATE * modelCorrosionPower(modelInfo.intelligence);
    for (const spec of OBSTACLE_MATERIALS) {
      Module._pvfs_build_springs?.(sim, spec.id, springRadius);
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
   * Resizes the 1:1 simulation domain without stretching: keeps the composite castle
   * centered horizontally and anchored at the bottom while preserving corrosion state.
   */
  resize(width: number, height: number): void {
    const sim = this.sim;
    const nextW = Math.max(180, Math.round(width));
    const nextH = Math.max(260, Math.round(height));
    if (nextW === this.simW && nextH === this.simH) return;
    const dx = (nextW - this.simW) / 2;
    const dy = nextH - this.simH;
    if (sim !== null) {
      const oldRadius = Math.hypot(this.simW, this.simH) + 100;
      for (const mat of FLOW_SOLID_MATERIALS) {
        Module._pvfs_unlock_particles_of_material?.(sim, this.simW / 2, this.simH / 2, oldRadius, mat);
      }
      Module._pvfs_set_sim_size!(sim, nextW, nextH, dx, dy, 0);
      const newRadius = Math.hypot(nextW, nextH) + 100;
      for (const mat of FLOW_SOLID_MATERIALS) {
        Module._pvfs_lock_particles_of_material?.(sim, nextW / 2, nextH / 2, newRadius, mat);
      }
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
    const mats = new Uint8Array(Module.HEAPU8.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
    const charges = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_charges!(sim), count);
    let integrity = 0;
    for (let i = 0; i < count; i++) {
      if (mats[i] === materialId) integrity += charges[i];
    }
    return Math.max(0, Math.min(1, integrity / initial));
  }

  /** Remaining fraction [0, 1] of initial composite castle structural integrity. */
  getCastleIntegrity(): number {
    const sim = this.sim;
    if (sim === null || this.initialCastleParticles <= 0) return 0;
    const count = Module._pvfs_get_particle_count?.(sim) ?? 0;
    if (count === 0 || !Module.HEAPU8 || !Module.HEAPF32) return 0;
    const mats = new Uint8Array(Module.HEAPU8.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
    const charges = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_charges!(sim), count);
    let integrity = 0;
    for (let i = 0; i < count; i++) {
      const m = mats[i];
      if (m === FLOW_MAT_PLASTER || m === FLOW_MAT_STONE || m === FLOW_MAT_BONE) {
        integrity += charges[i];
      }
    }
    return Math.max(0, Math.min(1, integrity / this.initialCastleParticles));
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
    for (let x = 0; x <= this.simW; x += 150) Module._pvfs_delete_particles!(sim, x, this.simH + 35, 100);
  }

  destroy(): void {
    if (this.sim !== null) Module._pvfs_delete_sim!(this.sim);
    this.sim = null;
  }
}