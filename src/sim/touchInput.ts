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
  /** Angle in radians for directional ring indicator */
  angleRad: number;
}

export interface RadialButtonPlacement {
  id: string;
  /** Center X relative to the right-bottom cluster box (px from left of cluster) */
  cx: number;
  /** Center Y relative to the right-bottom cluster box (px from top of cluster) */
  cy: number;
  /** Button diameter in pixels */
  size: number;
}

export interface MobileSkillClusterLayout {
  width: number;
  height: number;
  primary: RadialButtonPlacement;
  arcSkills: RadialButtonPlacement[]; // Slots 2..5 (indices 1..4)
  dodge: RadialButtonPlacement;
  channel: RadialButtonPlacement;
  ultimate: RadialButtonPlacement;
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
    return { x: 0, z: 0, magnitude: 0, knobX: 0, knobY: 0, angleRad: 0 };
  }

  const clampedDist = Math.min(dist, safeRadius);
  const dirX = dx / dist;
  const dirY = dy / dist;
  const knobX = dirX * clampedDist;
  const knobY = dirY * clampedDist;
  const angleRad = Math.atan2(dy, dx);

  const rawMag = clampedDist / safeRadius;
  if (rawMag <= deadzone) {
    return { x: 0, z: 0, magnitude: 0, knobX, knobY, angleRad };
  }

  const rescaledMag = Math.min(1, (rawMag - deadzone) / Math.max(0.01, 1 - deadzone));
  return {
    x: dirX * rescaledMag,
    z: dirY * rescaledMag,
    magnitude: rescaledMag,
    knobX,
    knobY,
    angleRad,
  };
}

/**
 * Computes non-overlapping circular button centers for an ergonomic mobile ARPG
 * right-thumb radial skill wheel (Primary Attack/Skill 1 + 4 Arc Skills + Dodge + Channel + Ultimate).
 * All coordinates are expressed in CSS pixels inside a [width x height] cluster container.
 */
export function computeMobileSkillClusterLayout(compact: boolean): MobileSkillClusterLayout {
  const scale = compact ? 0.84 : 1.0;
  const width = Math.round(332 * scale);
  const height = Math.round(264 * scale);

  // Primary skill anchor (Slot 1) at bottom-right thumb resting spot
  const anchorX = Math.round(270 * scale);
  const anchorY = Math.round(206 * scale);
  const primarySize = Math.round(78 * scale);

  // Inner concentric arc: 4 Equipped Skills (Slots 2..5) with generous clearance for icons & captions
  const skillSize = Math.round(54 * scale);
  const arcRadius = Math.round(114 * scale);
  const arcAnglesDeg = [184, 147, 111, 74];
  const arcSkills: RadialButtonPlacement[] = arcAnglesDeg.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    return {
      id: `slot-${idx + 2}`,
      cx: Math.round(anchorX + Math.cos(rad) * arcRadius),
      cy: Math.round(anchorY - Math.sin(rad) * arcRadius),
      size: skillSize,
    };
  });

  // Outer tactical arc: Dodge (bottom-left), Channel (mid-left), Ultimate (upper-left crown)
  const dodge: RadialButtonPlacement = {
    id: 'dodge',
    cx: Math.round(82 * scale),
    cy: Math.round(216 * scale),
    size: Math.round(54 * scale),
  };

  const channel: RadialButtonPlacement = {
    id: 'channel',
    cx: Math.round(98 * scale),
    cy: Math.round(142 * scale),
    size: Math.round(52 * scale),
  };

  const ultimate: RadialButtonPlacement = {
    id: 'ultimate',
    cx: Math.round(146 * scale),
    cy: Math.round(64 * scale),
    size: Math.round(64 * scale),
  };

  return {
    width,
    height,
    primary: {
      id: 'slot-1',
      cx: anchorX,
      cy: anchorY,
      size: primarySize,
    },
    arcSkills,
    dodge,
    channel,
    ultimate,
  };
}

/**
 * Returns remaining cooldown ratio clamped to [0, 1] for SVG radial cooldown sweeps.
 */
export function computeCooldownRatio(remaining: number, total: number): number {
  if (remaining <= 0 || total <= 0) return 0;
  return Math.max(0, Math.min(1, remaining / total));
}
