import { MODELS } from './data';

export const FLOW_WIDTH = 760;
export const FLOW_HEIGHT = 500;
export const MAX_FLOW_PARTICLES = 6000;
export const laneY = (i: number) => 28 + 44 * i;
export const CONTROL_X = 410;

/** Solid chip silhouette: body and three pins on either side, relative to lane centre. */
export const FLOW_OBSTACLE_RECTS: readonly (readonly [number, number, number, number])[] = [
  [CONTROL_X, -12, CONTROL_X + 24, 12],
  [CONTROL_X - 6, -9, CONTROL_X, -6],
  [CONTROL_X - 6, -1.5, CONTROL_X, 1.5],
  [CONTROL_X - 6, 6, CONTROL_X, 9],
  [CONTROL_X + 24, -9, CONTROL_X + 30, -6],
  [CONTROL_X + 24, -1.5, CONTROL_X + 30, 1.5],
  [CONTROL_X + 24, 6, CONTROL_X + 30, 9],
];

/** A bounded once-through pvfs simulation with identical solid chips. */
export class FlowSimulation {
  private sim: number | null;
  private carry = MODELS.map(() => 0);

  constructor() {
    const sim = Module._pvfs_new_sim!(MAX_FLOW_PARTICLES, MODELS.length, 12000, 512);
    this.sim = sim;
    Module._pvfs_set_sim_size!(sim, FLOW_WIDTH, FLOW_HEIGHT, 0, 0, 1);
    Module._pvfs_set_max_particles!(sim, MAX_FLOW_PARTICLES);
    Module._pvfs_set_sim_gravity!(sim, 0.08, 0);
    for (const _model of MODELS) Module._pvfs_add_material!(sim, 1, 2, 0.25, 0.25);
    Module._pvfs_set_parameters!(sim, 8, 0, 0.1, 2, 1, 1, 1, 1);
  }

  get handle(): number | null { return this.sim; }

  step(dt: number, rate: number, velocity: number): void {
    const sim = this.sim;
    if (sim === null) return;
    for (let i = 0; i < MODELS.length; i++) {
      const y = laneY(i);
      this.carry[i] += 35 * rate * dt;
      const n = Math.floor(this.carry[i]);
      this.carry[i] -= n;
      if (n) Module._pvfs_add_particles_vel!(sim, n, i, 145, y - 5, 151, y + 5, 3 * velocity, 0, 0.3);
    }
    Module._pvfs_update_sim_before_collisions!(sim, dt * 60);
    for (let i = 0; i < MODELS.length; i++) {
      const y = laneY(i);
      for (const [x1, y1, x2, y2] of FLOW_OBSTACLE_RECTS) {
        Module._pvfs_collide_particles_rect!(sim, x1, y + y1, x2, y + y2);
      }
    }
    Module._pvfs_update_sim_after_collisions!(sim, dt * 60);
    for (let i = 0; i < MODELS.length; i++) Module._pvfs_delete_particles!(sim, 680, laneY(i), 32);
  }

  destroy(): void {
    if (this.sim !== null) Module._pvfs_delete_sim!(this.sim);
    this.sim = null;
  }
}
