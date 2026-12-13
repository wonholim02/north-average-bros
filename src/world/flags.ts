/** The old combined Metro Atlanta + Bay Area world. Kept off so campus scale and the Bay stay put. */
export const FEATURE_EXPANDED_WORLD = false;

/** Compact, drivable Metro Atlanta around the Georgia Tech core. The Bay Area stays off. */
export const FEATURE_ATLANTA_REGION = true;
export const FEATURE_BAY_AREA = false;

/**
 * Horizontal scale of the Georgia Tech campus when the expanded world is off.
 * Positions and footprints shrink together so the silhouette stays put and
 * nothing new overlaps. Street trees, people, and drivable cars stay life-size.
 */
export const CAMPUS_SCALE = 0.58;

/** Undo the campus scale so a compact (x, z) lands on that point after compacting. */
export function unscaled(x: number, z: number): { x: number; z: number } {
  return { x: x / CAMPUS_SCALE, z: z / CAMPUS_SCALE };
}
