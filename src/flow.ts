/** Relative rate and velocity give cross-sectional stream width and residence time. */
export function flowMetrics(rate: number, velocity: number) {
  return { width: rate / velocity, transit: 1 / velocity };
}
