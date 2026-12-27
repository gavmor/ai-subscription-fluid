export interface MotionPlatform {
  isAndroid: boolean;
  isWindows: boolean;
  isiPad: boolean;
}

export interface AccelerometerSample {
  x: number | null;
  y: number | null;
  z?: number | null;
}

const STANDARD_GRAVITY = 9.80665;
const MAX_GRAVITY_G = 2.5;
const MIN_TOTAL_ACCEL = 0.5;

/** Detects OS/tablet quirks for DeviceMotionEvent.accelerationIncludingGravity. */
export function detectMotionPlatform(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0,
): MotionPlatform {
  const isAndroid = userAgent.includes('Android');
  const isWindows = userAgent.includes('Windows');
  const isiPad = userAgent.includes('iPad')
    || (!userAgent.includes('iPhone') && userAgent.includes('Mac') && maxTouchPoints > 1);
  return { isAndroid, isWindows, isiPad };
}

function normalizeQuadrant(angle: number): 0 | 90 | 180 | 270 {
  const snapped = Math.round(angle / 90) * 90;
  const mod = ((snapped % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

/**
 * Maps a raw DeviceMotionEvent.accelerationIncludingGravity reading into pvfs2d
 * gravity units (where (0, 1) is 1g straight down on screen), following Grant Kot's
 * liquid-layers-wasm orientation/platform conventions.
 *
 * Returns null when the reading is missing, non-finite, or an all-zero desktop stub.
 */
export function accelerometerToGravity(
  sample: AccelerometerSample | null | undefined,
  screenAngle: number,
  platform: MotionPlatform,
  invert = false,
): [number, number] | null {
  if (!sample) return null;
  const { x, y, z } = sample;
  if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const safeZ = z !== null && z !== undefined && Number.isFinite(z) ? z : 0;
  if (Math.hypot(x, y, safeZ) < MIN_TOTAL_ACCEL) return null;

  const angle = normalizeQuadrant(platform.isiPad ? screenAngle - 90 : screenAngle);
  let gravX = 0;
  let gravY = 0;
  switch (angle) {
    case 0:
      gravX = x;
      gravY = -y;
      break;
    case 90:
      gravX = -y;
      gravY = -x;
      break;
    case 180:
      gravX = -x;
      gravY = y;
      break;
    case 270:
      gravX = y;
      gravY = x;
      break;
  }

  gravX /= STANDARD_GRAVITY;
  gravY /= STANDARD_GRAVITY;

  if (platform.isAndroid || platform.isWindows) {
    gravX = -gravX;
    gravY = -gravY;
  }

  if (platform.isiPad && (angle === 90 || angle === 270)) {
    gravX = -gravX;
    gravY = -gravY;
  }

  if (invert) {
    gravX = -gravX;
    gravY = -gravY;
  }

  const mag = Math.hypot(gravX, gravY);
  if (mag > MAX_GRAVITY_G) {
    const scale = MAX_GRAVITY_G / mag;
    gravX *= scale;
    gravY *= scale;
  }

  return [gravX, gravY];
}

/**
 * Requests iOS 13+ Safari motion permission if required (must be invoked from a user gesture).
 * Resolves to true when devicemotion listeners can be attached.
 */
export async function requestMotionPermission(): Promise<boolean> {
  if (typeof DeviceMotionEvent === 'undefined') return false;
  const maybeReq = (DeviceMotionEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  }).requestPermission;
  if (typeof maybeReq !== 'function') return true;
  try {
    return (await maybeReq()) === 'granted';
  } catch {
    return false;
  }
}
