/**
 * The pvfs2d solver (kotsoft/liquid-layers-wasm), compiled with Emscripten
 * as a single-file classic script (public/pvfs_single.js, wasm inlined).
 * It populates the global `Module` object declared in index.html.
 */
interface PvfsModule {
  HEAPF32: Float32Array;
  HEAPU8: Uint8Array;
  _pvfs_new_sim(
    reserveParticles: number,
    reserveMaterials: number,
    reserveCells: number,
    reserveLocal: number,
  ): number;
  _pvfs_delete_sim(sim: number): void;
  _pvfs_set_sim_size(
    sim: number,
    width: number,
    height: number,
    moveX: number,
    moveY: number,
    firstTime: number,
  ): void;
  _pvfs_add_material(
    sim: number,
    particleMass: number,
    restDensity: number,
    stiffness: number,
    stiffnessNear: number,
  ): void;
  _pvfs_set_parameters(
    sim: number,
    sameSurfaceTension: number,
    diffSurfaceTension: number,
    stiffness: number,
    stiffnessNear: number,
    pMass0: number,
    pMass1: number,
    pMass2: number,
    pMass3: number,
  ): void;
  _pvfs_add_particles(
    sim: number,
    count: number,
    materialId: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): number;
  _pvfs_add_particles_vel(
    sim: number,
    count: number,
    materialId: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    vx: number,
    vy: number,
    jitter: number,
  ): number;
  _pvfs_move_sim(sim: number, moveX: number, moveY: number): void;
  _pvfs_set_max_particles(sim: number, maxParticles: number): void;
  _pvfs_set_sim_gravity(sim: number, x: number, y: number): void;
  _pvfs_delete_particles(sim: number, centerX: number, centerY: number, radius: number): void;
  _pvfs_collide_particles_rect(sim: number, minX: number, minY: number, maxX: number, maxY: number): void;
  _pvfs_update_sim_before_collisions(sim: number, dt: number): void;
  _pvfs_update_sim_after_collisions(sim: number, dt: number): void;
  _pvfs_drag_particles(
    sim: number,
    centerX: number,
    centerY: number,
    radius: number,
    velX: number,
    velY: number,
  ): void;
  _pvfs_vortex_sim(sim: number, centerX: number, centerY: number, radius: number, strength: number): void;
  _pvfs_get_particle_count(sim: number): number;
  _pvfs_get_particle_positions(sim: number): number;
  _pvfs_get_particle_material_ids(sim: number): number;
}

declare const Module: Partial<PvfsModule>;
