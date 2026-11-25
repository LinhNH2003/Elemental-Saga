export interface JoystickVector {
  /** Normalized horizontal movement in [-1, 1] */
  x: number;
  /** Normalized depth movement in [-1, 1] (down screen = +z) */
  z: number;
  /** Normalized radial strength in [0, 1] */
  magnitude: number;
  /** Clamped visual thumb knob offset X in pixels */
  knobX: number;
  /** Clamped visual thumb knob offset Y in pixels */
  knobY: number;
}

/**
 * Pure deterministic virtual-joystick vector mapping with deadzone & circular clamp.
 * Decoupled from DOM/React so it can be unit-tested directly under node:test.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): JoystickVector {
  const safeRadius = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);
  if (dist === 0) {
    return { x: 0, z: 0, magnitude: 0, knobX: 0, knobY: 0 };
  }

  const clampedDist = Math.min(dist, safeRadius);
  const dirX = dx / dist;
  const dirY = dy / dist;
  const knobX = dirX * clampedDist;
  const knobY = dirY * clampedDist;

  const rawMag = clampedDist / safeRadius;
  if (rawMag <= deadzone) {
    return { x: 0, z: 0, magnitude: 0, knobX, knobY };
  }

  const rescaledMag = Math.min(1, (rawMag - deadzone) / Math.max(0.01, 1 - deadzone));
  return {
    x: dirX * rescaledMag,
    z: dirY * rescaledMag,
    magnitude: rescaledMag,
    knobX,
    knobY,
  };
}
