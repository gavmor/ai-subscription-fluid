import { INTEL_BINS, MODELS, binIntelligence, getIntelMode, defaultAllocation, modelRgb, monthlyTokens, particlesPerMonth, shareFor, spigotRadius, type Allocation, type Budget } from './data';

export const TANK_WIDTH = 760;
export const TANK_HEIGHT = 500;
const TOTAL_PARTICLES = 22_000;
const MAX_PARTICLES = 70_000;
const sumFor = (budget: Budget, alloc: Allocation) => MODELS.reduce((s, d, i) => s + monthlyTokens(d, budget) * shareFor(i, budget, alloc), 0);

/** Precomputed ABGR pixels for ImageData rendering (little-endian). */
const pixelsFor = () => MODELS.flatMap((d) =>
  Array.from({ length: INTEL_BINS }, (_, bin) => {
    const [r, g, b] = modelRgb(d, binIntelligence(d, bin));
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }),
);
let PIXELS = pixelsFor();

interface PointerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface FrameStats {
  fps: number;
  substeps: number;
  simMs: number;
}

/**
 * Particle count = tokens per dollar (volume); material mass rises
 * exponentially with intelligence (density), or falls when the cream
 * rises. Owns the pvfs sim, the render loop, and pointer stirring.
 */
interface Pour {
  modelIndex: number;
  remaining: number;
  /** Particles per second; every $1 pour lasts POUR_SECONDS. */
  rate: number;
  carry: number;
}

/** Universal pour duration: every $1 takes this long, any model. */
const POUR_SECONDS = 1.2;

export class FluidTank {
  private sim: number | null = null;
  private width = TANK_WIDTH;
  private height = TANK_HEIGHT;
  private pours: Pour[] = [];
  private running: boolean;
  private visible = true;
  private creamRises = false;
  private budget: Budget = 20;
  private allocation: Allocation = defaultAllocation();
  private gravX = 0;
  private gravY = 1;
  private substeps = 2;
  private pointer: PointerState | null = null;
  private raf = 0;
  private readyTimer: ReturnType<typeof setTimeout> | undefined;
  private started = false;
  private destroyed = false;
  private lastFrame = 0;
  private fpsFrames = 0;
  private fpsSince = 0;
  private simMs = 0;
  private img: ImageData;
  private buf32: Uint32Array;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onStats: (stats: FrameStats) => void,
    initialCreamRises = false,
  ) {
    this.creamRises = initialCreamRises;
    this.running = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d canvas context unavailable');
    this.img = ctx.createImageData(TANK_WIDTH, TANK_HEIGHT);
    this.buf32 = new Uint32Array(this.img.data.buffer);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
  }

  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.started || this.destroyed) return;
    this.started = true;
    const waitReady = () => {
      if (this.destroyed) return;
      if (Module._pvfs_new_sim) {
        this.init();
        this.raf = requestAnimationFrame(this.loop);
      } else {
        this.readyTimer = setTimeout(waitReady, 30);
      }
    };
    waitReady();
  }

  destroy(): void {
    this.destroyed = true;
    clearTimeout(this.readyTimer);
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    if (this.sim !== null) Module._pvfs_delete_sim?.(this.sim);
    this.sim = null;
  }

  refreshIntelMode(): void {
    PIXELS = pixelsFor();
    if (this.sim !== null) this.init();
  }

  setCreamRises(creamRises: boolean): void {
    if (this.creamRises === creamRises) return;
    this.creamRises = creamRises;
    if (this.sim !== null) this.init();
  }

  setBudget(budget: Budget): void {
    if (this.budget === budget) return;
    this.budget = budget;
    this.pours = [];
    if (this.sim !== null) this.init();
  }

  /** Pool terms are read from data.ts at init; this just rebuilds the tank. */
  refreshPool(): void {
    this.pours = [];
    if (this.sim !== null) this.init();
  }

  setAllocation(allocation: Allocation): void {
    this.allocation = allocation;
    this.pours = [];
    if (this.sim !== null) this.init();
  }

  setRunning(running: boolean): void {
    this.running = running;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (!visible) this.lastFrame = 0;
  }

  /** Sets gravity in pvfs2d units where (0, 1) is 1g straight down. */
  setGravity(x: number, y: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    this.gravX = x;
    this.gravY = y;
    if (this.sim !== null) {
      Module._pvfs_set_sim_gravity?.(this.sim, x, y);
    }
  }

  resetGravity(): void {
    this.setGravity(0, 1);
  }

  reset(): void {
    if (this.sim !== null) this.init();
  }

  stir(): void {
    if (this.sim !== null) {
      Module._pvfs_vortex_sim?.(this.sim, this.width / 2, this.height - 170, 420, 2.2);
    }
  }

  /** Resize the tank (full-screen enter/exit), keeping the fluid. */
  resize(width: number, height: number): void {
    const dx = (width - this.width) / 2;
    const dy = height - this.height;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    const ctx = this.canvas.getContext('2d')!;
    this.img = ctx.createImageData(width, height);
    this.buf32 = new Uint32Array(this.img.data.buffer);
    if (this.sim !== null) {
      Module._pvfs_set_sim_size!(this.sim, width, height, dx, dy, 0);
    }
  }

  /**
   * Pour one month of a model's plan from its spigot. Particle count
   * is the month's tokens on the tank scale and nozzle radius comes
   * from its blended API price, but duration is a universal constant:
   * every month pours in POUR_SECONDS, so stream density carries the
   * volume difference.
   */
  pourMonth(modelIndex: number): void {
    const model = MODELS[modelIndex];
    const total = particlesPerMonth(model, this.budget, shareFor(modelIndex, this.budget, this.allocation), TOTAL_PARTICLES, sumFor(this.budget, this.allocation));
    this.pours.push({
      modelIndex,
      remaining: total,
      rate: total / POUR_SECONDS,
      carry: 0,
    });
  }

  get particleCount(): number {
    return this.sim === null ? 0 : Module._pvfs_get_particle_count!(this.sim);
  }

  private emitPours(dtSeconds: number): void {
    if (this.sim === null || this.pours.length === 0) return;
    for (const pour of this.pours) {
      const model = MODELS[pour.modelIndex];
      const r = spigotRadius(model);
      const x = 48; // every model pours from the top-left corner
      pour.carry += pour.rate * dtSeconds;
      const n = Math.min(pour.remaining, Math.floor(pour.carry));
      pour.carry -= n;
      if (n === 0) continue;
      let added = 0;
      for (let k = 0; k < n; k++) {
        const bin = getIntelMode() === 'mean' ? 0 : Math.min(INTEL_BINS - 1, Math.floor(Math.random() * INTEL_BINS));
        added += Module._pvfs_add_particles_vel!(
          this.sim, 1, pour.modelIndex * INTEL_BINS + bin, x - r, 24, x + r, 36, 0, 3, 1.5,
        );
      }
      pour.remaining -= Math.max(added, 0);
      if (added === 0) pour.remaining = 0; // particle cap reached
    }
    this.pours = this.pours.filter((pour) => pour.remaining > 0);
  }

  private mass(intelligence: number): number {
    return 0.25 * Math.pow(6, (this.creamRises ? 62 - intelligence : intelligence - 38) / 24);
  }

  private init(): void {
    if (this.sim !== null) Module._pvfs_delete_sim?.(this.sim);
    const sim = Module._pvfs_new_sim!(MAX_PARTICLES + 4_000, MODELS.length * INTEL_BINS, 12_000, 512);
    this.sim = sim;
    Module._pvfs_set_sim_size!(sim, this.width, this.height, 0, 0, 1);
    Module._pvfs_set_sim_gravity?.(sim, this.gravX, this.gravY);
    Module._pvfs_set_max_particles!(sim, MAX_PARTICLES);
    for (const d of MODELS) {
      for (let bin = 0; bin < INTEL_BINS; bin++) {
        Module._pvfs_add_material!(sim, this.mass(binIntelligence(d, bin)), 2.0, 0.10, 0.10);
      }
    }
    Module._pvfs_set_parameters!(
      sim, 8, 0, 0.1, 2,
      this.mass(MODELS[0].intelligence), this.mass(MODELS[1].intelligence),
      this.mass(MODELS[2].intelligence), this.mass(MODELS[3].intelligence),
    );
    // Pour in density order: heaviest bands at the bottom.
    const order = MODELS.map((_, i) => i)
      .sort((a, b) => this.mass(MODELS[b].intelligence) - this.mass(MODELS[a].intelligence));
    let yBottom = this.height - 6;
    for (const i of order) {
      const d = MODELS[i];
      const bandH = ((this.height - 60) * monthlyTokens(d, this.budget) * shareFor(i, this.budget, this.allocation)) / sumFor(this.budget, this.allocation);
      const total = Math.round((TOTAL_PARTICLES * monthlyTokens(d, this.budget) * shareFor(i, this.budget, this.allocation)) / sumFor(this.budget, this.allocation));
      if (getIntelMode() === 'mean') {
        // One material per model: distinct bin materials are immiscible
        // phases in the solver and would stay mottled even at equal mass.
        Module._pvfs_add_particles!(sim, total, i * INTEL_BINS, 8, yBottom - bandH, this.width - 8, yBottom);
      } else {
        for (let bin = 0; bin < INTEL_BINS; bin++) {
          Module._pvfs_add_particles!(
            sim, Math.round(total / INTEL_BINS), i * INTEL_BINS + bin,
            8, yBottom - bandH, this.width - 8, yBottom,
          );
        }
      }
      yBottom -= bandH;
    }
  }

  private loop = (now: number): void => {
    if (!this.visible) {
      this.lastFrame = 0;
      this.raf = requestAnimationFrame(this.loop);
      return;
    }
    let dtSeconds = 1 / 60;
    if (this.lastFrame) {
      const dt = now - this.lastFrame;
      dtSeconds = Math.min(dt / 1000, 0.05);
      if (dt > 26 && this.substeps > 1) this.substeps = 1;
      else if (dt < 15 && this.substeps < 2) this.substeps = 2;
    }
    this.lastFrame = now;
    this.draw(dtSeconds);
    this.fpsFrames++;
    if (!this.fpsSince) this.fpsSince = now;
    if (now - this.fpsSince >= 500) {
      this.onStats({
        fps: Math.round((this.fpsFrames * 1000) / (now - this.fpsSince)),
        substeps: this.substeps,
        simMs: this.simMs,
      });
      this.fpsFrames = 0;
      this.fpsSince = now;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private draw(dtSeconds: number): void {
    const ctx = this.canvas.getContext('2d')!;
    if (this.sim === null) {
      ctx.clearRect(0, 0, this.width, this.height);
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Loading fluid solver…', this.width / 2, this.height / 2);
      return;
    }
    const sim = this.sim;
    if (this.running) {
      this.emitPours(dtSeconds);
      const t0 = performance.now();
      for (let s = 0; s < this.substeps; s++) {
        // Drag must be applied before update_before_collisions, or
        // update_after_collisions overwrites the drag velocities.
        if (this.pointer) {
          Module._pvfs_drag_particles!(
            sim, this.pointer.x, this.pointer.y, 120, this.pointer.vx, this.pointer.vy,
          );
        }
        Module._pvfs_update_sim_before_collisions!(sim, 1.0);
        Module._pvfs_update_sim_after_collisions!(sim, 1.0);
      }
      if (this.pointer) {
        this.pointer.vx *= 0.6;
        this.pointer.vy *= 0.6;
      }
      this.simMs = this.simMs * 0.9 + (performance.now() - t0) * 0.1;
    }
    const count = Module._pvfs_get_particle_count!(sim);
    const pos = new Float32Array(
      Module.HEAPF32!.buffer, Module._pvfs_get_particle_positions!(sim), count * 2,
    );
    const ids = new Uint8Array(
      Module.HEAPU8!.buffer, Module._pvfs_get_particle_material_ids!(sim), count,
    );
    this.buf32.fill(0);
    for (let i = 0; i < count; i++) {
      const px = PIXELS[ids[i]];
      const x = pos[i * 2] | 0;
      const y = pos[i * 2 + 1] | 0;
      if (x > 1 && x < this.width - 2 && y > 1 && y < this.height - 2) {
        const o = y * this.width + x;
        this.buf32[o - this.width - 1] = px;
        this.buf32[o - this.width] = px;
        this.buf32[o - this.width + 1] = px;
        this.buf32[o - 1] = px;
        this.buf32[o] = px;
        this.buf32[o + 1] = px;
        this.buf32[o + this.width - 1] = px;
        this.buf32[o + this.width] = px;
        this.buf32[o + this.width + 1] = px;
      }
    }
    ctx.putImageData(this.img, 0, 0);
  }


  private toSim(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * this.width) / r.width,
      ((e.clientY - r.top) * this.height) / r.height,
    ];
  }

  private onPointerDown = (e: PointerEvent): void => {
    const [x, y] = this.toSim(e);
    this.pointer = { x, y, vx: 0, vy: 0 };
    this.canvas.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointer) return;
    const [x, y] = this.toSim(e);
    this.pointer.vx = (x - this.pointer.x) * 0.9;
    this.pointer.vy = (y - this.pointer.y) * 0.9;
    this.pointer.x = x;
    this.pointer.y = y;
  };

  private onPointerUp = (): void => {
    this.pointer = null;
  };
}
