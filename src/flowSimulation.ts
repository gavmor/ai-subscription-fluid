import { MODELS } from './data';

export const FLOW_WIDTH = 760;
export const FLOW_HEIGHT = 500;
export const FLOW_LANES = 3;
export const LANE_SIM_AREA = 220_000;
export const MAX_FLOW_PARTICLES = 6000;
export const DEFAULT_FLOW_MODELS: readonly [number, number, number] = [9, 0, 8]; // DeepSeek (38), Hydrogen (50), Fable (62)

export const FLOW_MAT_FLUID = 0;
export const FLOW_MAT_CASTLE = 1;
export const FLOW_MAT_SLUDGE = 2;
export const FLOW_MAT_SPENT = 3;
export const FLOW_MAT_GAS = 4;

const FLOW_MAT_EVAPORATE = -2;
const BASE_CORROSION_RATE = 0.05;
const CORROSION_STOICH = 1.05;
const CORROSION_GAS_CHANCE = 0.28;
const CORROSION_FIZZ_IMPULSE = 0.025;
const CASTLE_RECT_INSET = 1.1;
const CASTLE_SPACING_RATIO = 0.62;
const CASTLE_SPRING_RADIUS = 0.78;

/**
 * Corrosion power rises exponentially with Artificial Analysis Intelligence
 * Index v5.1 on the same 6x span (intel 38..62) as tank density:
 * DeepSeek (38) = 0.35x, Sonnet (52) = 1.00x, Fable (62) = 2.10x.
 */
export function modelCorrosionPower(intelligence: number): number {
  return 0.35 * Math.pow(6, (intelligence - 38) / 24);
}

/**
 * Computes simulation dimensions matching a lane/canvas aspect ratio while keeping
 * total area near `targetArea` so kernelRadius, castle lattice spacing, and
 * particle dynamics stay consistent across card and fullscreen viewports.
 */
export function flowSimSize(
  canvasWidth: number,
  canvasHeight: number,
  targetArea = FLOW_WIDTH * FLOW_HEIGHT,
): [number, number] {
  const w = Math.max(1, Math.round(canvasWidth));
  const h = Math.max(1, Math.round(canvasHeight));
  if (w === FLOW_WIDTH && h === FLOW_HEIGHT && targetArea === FLOW_WIDTH * FLOW_HEIGHT) {
    return [FLOW_WIDTH, FLOW_HEIGHT];
  }
  const aspect = w / h;
  let simW = Math.round(Math.sqrt(targetArea * aspect));
  let simH = Math.round(simW / aspect);
  const minW = targetArea < 300_000 ? 250 : 360;
  const maxH = targetArea < 300_000 ? 780 : 960;
  if (simW < minW) {
    simW = minW;
    simH = Math.min(maxH, Math.max(440, Math.round(simW / aspect)));
  } else if (simH < 440) {
    simH = 440;
    simW = Math.round(simH * aspect);
  } else if (simH > maxH) {
    simH = maxH;
    simW = Math.max(minW, Math.round(simH * aspect));
  }
  return [simW, simH];
}

// Traced from the supplied castle image, including its window and doorway.
// Spawned directly as locked, spring-welded solid particles in pvfs2d so the
// visible silhouette and the corrodible physical geometry are the same particles.
const CASTLE = [
  '...............#................',
  '...............##...............',
  '..............####..............',
  '..............####..............',
  '.............######.............',
  '............########............',
  '............########............',
  '...........#########............',
  '............#######.............',
  '............#######.............',
  '............#######.............',
  '............###..##.............',
  '............##...##.............',
  '............##...##.............',
  '............##...##.............',
  '............#######.............',
  '............#######.............',
  '............#######.............',
  '......##....#########...#.......',
  '......##..###########..###......',
  '......####################......',
  '......####################......',
  '......####################......',
  '......####################......',
  '.###.######################..##.',
  '.###.######################.###.',
  '.##############################.',
  '.##############################.',
  '.##############################.',
  '.##############################.',
  '.##############################.',
  '.##############################.',
  '.##############################.',
  '.##############################.',
  '.##############################.',
  '################################',
  '##############....##############',
  '##############....##############',
  '##############....##############',
  '#############.....##############',
  '#############.....##############',
  '.############......##########...',
];

export const FLOW_OBSTACLE_RECTS: readonly (readonly [number, number, number, number])[] = (() => {
  const rects: [number, number, number, number][] = [];
  CASTLE.forEach((row, y) => {
    for (const match of row.matchAll(/#+/g)) {
      const x1 = 300 + match.index * 5, x2 = x1 + match[0].length * 5, y1 = 180 + y * 5;
      const previous = rects.find(r => r[0] === x1 && r[2] === x2 && r[3] === y1);
      if (previous) previous[3] += 5;
      else rects.push([x1, y1, x2, y1 + 5]);
    }
  });
  return rects;
})();

/** A bounded once-through simulation for one selected model corroding a castle. */
export class FlowSimulation {
  private sim: number | null;
  private carry = 0;
  private simW: number;
  private simH: number;
  private castleTop: number;
  private readonly targetArea: number;
  readonly initialCastleParticles: number;

  constructor(
    private readonly model: number,
    canvasWidth = FLOW_WIDTH,
    canvasHeight = FLOW_HEIGHT,
    targetArea = FLOW_WIDTH * FLOW_HEIGHT,
  ) {
    this.targetArea = targetArea;
    const [simW, simH] = flowSimSize(canvasWidth, canvasHeight, targetArea);
    this.simW = simW;
    this.simH = simH;
    const offsetX = (simW - FLOW_WIDTH) / 2;
    const offsetY = (simH - FLOW_HEIGHT) / 2;
    this.castleTop = 180 + offsetY;

    const sim = Module._pvfs_new_sim!(MAX_FLOW_PARTICLES, 6, 12000, 1024);
    this.sim = sim;
    Module._pvfs_set_sim_size!(sim, simW, simH, 0, 0, 1);
    Module._pvfs_set_max_particles!(sim, MAX_FLOW_PARTICLES);
    Module._pvfs_set_sim_gravity!(sim, 0, 0.16);
    for (let m = 0; m < 5; m++) Module._pvfs_add_material!(sim, 1, 2, 0.25, 0.25);
    Module._pvfs_set_parameters!(sim, 7.2, 0.04, 0.14, 2.0, 1.05, 1.35, 1.55, 0.8);

    // Density layering: SLUDGE (1.55) > CASTLE (1.35) > FLUID (1.05) > SPENT (0.80) > GAS (0.20, negative g).
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_FLUID, 1.05, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_CASTLE, 1.35, 1.0, 0.94);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_SLUDGE, 1.55, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_SPENT, 0.8, 1.0, 0.1);
    Module._pvfs_set_material_physics?.(sim, FLOW_MAT_GAS, 0.2, -0.5, 0.1);

    // Phase transitions: FLUID -> SPENT on neutralization, CASTLE -> SLUDGE (+ GAS), GAS pops at free surface.
    Module._pvfs_set_material_phase?.(sim, FLOW_MAT_FLUID, 0, 0, FLOW_MAT_SPENT, 1.0, 0);
    Module._pvfs_set_material_phase?.(sim, FLOW_MAT_CASTLE, 0, 0, FLOW_MAT_SLUDGE, 1.0, 0.28);
    Module._pvfs_set_material_phase?.(sim, FLOW_MAT_GAS, 0.03, 1.4, FLOW_MAT_EVAPORATE, 0, 0);

    // Viscoelastic bonds across intact castle particles soften and snap before chunks dissolve.
    Module._pvfs_set_material_springs?.(sim, FLOW_MAT_CASTLE, 0.35, 0.08, 0.22, 0.35, 0);

    let castleParticles = 0;
    for (const [x1, y1, x2, y2] of FLOW_OBSTACLE_RECTS) {
      castleParticles += Module._pvfs_add_solid_rect?.(
        sim,
        FLOW_MAT_CASTLE,
        x1 + offsetX + CASTLE_RECT_INSET,
        y1 + offsetY + CASTLE_RECT_INSET,
        x2 + offsetX - CASTLE_RECT_INSET,
        y2 + offsetY - CASTLE_RECT_INSET,
        CASTLE_SPACING_RATIO,
        1,
        0,
      ) ?? 0;
    }
    this.initialCastleParticles = castleParticles;
    Module._pvfs_build_springs?.(sim, FLOW_MAT_CASTLE, CASTLE_SPRING_RADIUS);

    const intelligence = MODELS[this.model]?.intelligence ?? 50;
    const rate = BASE_CORROSION_RATE * modelCorrosionPower(intelligence);
    Module._pvfs_set_reaction?.(
      sim,
      FLOW_MAT_FLUID,
      FLOW_MAT_CASTLE,
      rate,
      CORROSION_STOICH,
      FLOW_MAT_GAS,
      CORROSION_GAS_CHANCE,
      CORROSION_FIZZ_IMPULSE,
    );
  }

  get handle(): number | null { return this.sim; }
  get width(): number { return this.simW; }
  get height(): number { return this.simH; }

  /**
   * Resizes the simulation domain to match a new lane/canvas aspect ratio while
   * keeping the castle centered and preserving all corrosion progress.
   */
  resize(canvasWidth: number, canvasHeight: number): void {
    const sim = this.sim;
    const [nextW, nextH] = flowSimSize(canvasWidth, canvasHeight, this.targetArea);
    if (nextW === this.simW && nextH === this.simH) return;
    const dx = (nextW - this.simW) / 2;
    const dy = (nextH - this.simH) / 2;
    if (sim !== null) {
      // Unlock castle particles before shifting so re-locking updates lockedPositions
      // to the shifted coordinates (detached particles with charge <= unlockCharge
      // immediately re-unlock in pvfs_step_chemistry before locks apply).
      const oldRadius = Math.hypot(this.simW, this.simH) + 100;
      Module._pvfs_unlock_particles_of_material?.(sim, this.simW / 2, this.simH / 2, oldRadius, FLOW_MAT_CASTLE);
      Module._pvfs_set_sim_size!(sim, nextW, nextH, dx, dy, 0);
      const newRadius = Math.hypot(nextW, nextH) + 100;
      Module._pvfs_lock_particles_of_material?.(sim, nextW / 2, nextH / 2, newRadius, FLOW_MAT_CASTLE);
    }
    this.simW = nextW;
    this.simH = nextH;
    this.castleTop += dy;
  }

  /** Remaining fraction [0, 1] of initial castle structural integrity. */
  getCastleIntegrity(): number {
    const sim = this.sim;
    if (sim === null || this.initialCastleParticles <= 0) return 0;
    const count = Module._pvfs_get_particle_count?.(sim) ?? 0;
    if (count === 0 || !Module.HEAPU8 || !Module.HEAPF32) return 0;
    const mats = new Uint8Array(Module.HEAPU8.buffer, Module._pvfs_get_particle_material_ids!(sim), count);
    const charges = new Float32Array(Module.HEAPF32.buffer, Module._pvfs_get_particle_charges!(sim), count);
    let integrity = 0;
    for (let i = 0; i < count; i++) {
      if (mats[i] === FLOW_MAT_CASTLE) integrity += charges[i];
    }
    return Math.max(0, Math.min(1, integrity / this.initialCastleParticles));
  }

  step(dt: number, rate: number, velocity: number): void {
    const sim = this.sim;
    if (sim === null) return;
    this.carry += 95 * rate * dt;
    const n = Math.floor(this.carry);
    this.carry -= n;
    const midX = this.simW / 2;
    const nozzleY = Math.max(24, this.castleTop - 145);
    if (n) Module._pvfs_add_particles_vel!(sim, n, FLOW_MAT_FLUID, midX - 35, nozzleY, midX + 35, nozzleY + 7, 0, 3 * velocity, 0.3);
    Module._pvfs_update_sim_before_collisions!(sim, dt * 60);
    Module._pvfs_update_sim_after_collisions!(sim, dt * 60);
    for (let x = 0; x <= this.simW; x += 150) Module._pvfs_delete_particles!(sim, x, this.simH + 35, 100);
  }

  destroy(): void {
    if (this.sim !== null) Module._pvfs_delete_sim!(this.sim);
    this.sim = null;
  }
}