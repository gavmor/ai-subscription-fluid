import { MODELS } from './data';

export const FLOW_WIDTH = 760;
export const FLOW_HEIGHT = 500;
export const MAX_FLOW_PARTICLES = 6000;

// Traced from the supplied castle image, including its window and doorway.
// The solver exposes rectangle collisions, so the same raster runs are painted
// and passed to pvfs: the visible approximation is also the physical one.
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

/** A bounded once-through simulation for one selected model. */
export class FlowSimulation {
  private sim: number | null;
  private carry = 0;

  constructor(private readonly model: number) {
    const sim = Module._pvfs_new_sim!(MAX_FLOW_PARTICLES, MODELS.length, 12000, 512);
    this.sim = sim;
    Module._pvfs_set_sim_size!(sim, FLOW_WIDTH, FLOW_HEIGHT, 0, 0, 1);
    Module._pvfs_set_max_particles!(sim, MAX_FLOW_PARTICLES);
    Module._pvfs_set_sim_gravity!(sim, 0, 0.08);
    for (const _model of MODELS) Module._pvfs_add_material!(sim, 1, 2, 0.25, 0.25);
    Module._pvfs_set_parameters!(sim, 8, 0, 0.1, 2, 1, 1, 1, 1);
  }

  get handle(): number | null { return this.sim; }

  step(dt: number, rate: number, velocity: number): void {
    const sim = this.sim;
    if (sim === null) return;
    this.carry += 80 * rate * dt;
    const n = Math.floor(this.carry);
    this.carry -= n;
    if (n) Module._pvfs_add_particles_vel!(sim, n, this.model, 345, 35, 415, 42, 0, 3 * velocity, 0.3);
    Module._pvfs_update_sim_before_collisions!(sim, dt * 60);
    for (const rect of FLOW_OBSTACLE_RECTS) Module._pvfs_collide_particles_rect!(sim, ...rect);
    Module._pvfs_update_sim_after_collisions!(sim, dt * 60);
    for (let x = 0; x <= FLOW_WIDTH; x += 150) Module._pvfs_delete_particles!(sim, x, FLOW_HEIGHT + 35, 100);
  }

  destroy(): void {
    if (this.sim !== null) Module._pvfs_delete_sim!(this.sim);
    this.sim = null;
  }
}