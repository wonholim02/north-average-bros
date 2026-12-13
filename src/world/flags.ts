/** Outer Atlanta and the Bay Area stay in the source, but they are not built while this is false. */
export const FEATURE_EXPANDED_WORLD = false;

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
