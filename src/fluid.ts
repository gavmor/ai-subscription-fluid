import { MODELS } from './data';

export const TANK_WIDTH = 760;
export const TANK_HEIGHT = 500;
const TOTAL_PARTICLES = 22_000;
const SUM = MODELS.reduce((s, d) => s + d.tokensPerDollar, 0);

/** Precomputed ABGR pixels for ImageData rendering (little-endian). */
const PIXELS = MODELS.map((d) => {
  const n = parseInt(d.color.slice(1), 16);
  const alpha = Math.round(255 * (0.35 + 0.65 * ((d.intelligence - 38) / 24)));
  return ((alpha << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
});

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
export class FluidTank {
  private sim: number | null = null;
  private running: boolean;
  private creamRises = false;
  private substeps = 2;
  private pointer: PointerState | null = null;
  private raf = 0;
  private lastFrame = 0;
  private fpsFrames = 0;
  private fpsSince = 0;
  private simMs = 0;
  private readonly img: ImageData;
  private readonly buf32: Uint32Array;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onStats: (stats: FrameStats) => void,
  ) {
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
    const waitReady = () => {
      if (Module._pvfs_new_sim) {
        this.init();
        this.raf = requestAnimationFrame(this.loop);
      } else {
        setTimeout(waitReady, 30);
      }
    };
    waitReady();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    if (this.sim !== null) Module._pvfs_delete_sim?.(this.sim);
    this.sim = null;
  }

  setCreamRises(creamRises: boolean): void {
    this.creamRises = creamRises;
    if (this.sim !== null) this.init();
  }

  setRunning(running: boolean): void {
    this.running = running;
  }

  reset(): void {
    if (this.sim !== null) this.init();
  }

  stir(): void {
    if (this.sim !== null) {
      Module._pvfs_vortex_sim?.(this.sim, TANK_WIDTH / 2, TANK_HEIGHT - 170, 420, 2.2);
    }
  }

  private mass(intelligence: number): number {
    return 0.25 * Math.pow(6, (this.creamRises ? 62 - intelligence : intelligence - 38) / 24);
  }

  private init(): void {
    if (this.sim !== null) Module._pvfs_delete_sim?.(this.sim);
    const sim = Module._pvfs_new_sim!(26_000, 10, 12_000, 512);
    this.sim = sim;
    Module._pvfs_set_sim_size!(sim, TANK_WIDTH, TANK_HEIGHT, 0, 0, 1);
    for (const d of MODELS) {
      Module._pvfs_add_material!(sim, this.mass(d.intelligence), 2.0, 0.25, 0.25);
    }
    Module._pvfs_set_parameters!(
      sim, 8, 0, 0.1, 2,
      this.mass(MODELS[0].intelligence), this.mass(MODELS[1].intelligence),
      this.mass(MODELS[2].intelligence), this.mass(MODELS[3].intelligence),
    );
    // Pour in density order: heaviest bands at the bottom.
    const order = MODELS.map((_, i) => i)
      .sort((a, b) => this.mass(MODELS[b].intelligence) - this.mass(MODELS[a].intelligence));
    let yBottom = TANK_HEIGHT - 6;
    for (const i of order) {
      const d = MODELS[i];
      const bandH = (440 * d.tokensPerDollar) / SUM;
      Module._pvfs_add_particles!(
        sim, Math.round((TOTAL_PARTICLES * d.tokensPerDollar) / SUM), i,
        8, yBottom - bandH, TANK_WIDTH - 8, yBottom,
      );
      yBottom -= bandH;
    }
  }

  private loop = (now: number): void => {
    if (this.lastFrame) {
      const dt = now - this.lastFrame;
      if (dt > 26 && this.substeps > 1) this.substeps = 1;
      else if (dt < 15 && this.substeps < 2) this.substeps = 2;
    }
    this.lastFrame = now;
    this.draw();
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

  private draw(): void {
    const ctx = this.canvas.getContext('2d')!;
    if (this.sim === null) {
      ctx.clearRect(0, 0, TANK_WIDTH, TANK_HEIGHT);
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Loading fluid solver…', TANK_WIDTH / 2, TANK_HEIGHT / 2);
      return;
    }
    const sim = this.sim;
    if (this.running) {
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
      if (x > 1 && x < TANK_WIDTH - 2 && y > 1 && y < TANK_HEIGHT - 2) {
        const o = y * TANK_WIDTH + x;
        this.buf32[o - TANK_WIDTH - 1] = px;
        this.buf32[o - TANK_WIDTH] = px;
        this.buf32[o - TANK_WIDTH + 1] = px;
        this.buf32[o - 1] = px;
        this.buf32[o] = px;
        this.buf32[o + 1] = px;
        this.buf32[o + TANK_WIDTH - 1] = px;
        this.buf32[o + TANK_WIDTH] = px;
        this.buf32[o + TANK_WIDTH + 1] = px;
      }
    }
    ctx.putImageData(this.img, 0, 0);
  }

  private toSim(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * TANK_WIDTH) / r.width,
      ((e.clientY - r.top) * TANK_HEIGHT) / r.height,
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
