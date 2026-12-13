import { unscaled } from './flags';

export type GtLandmark = { id: string; name: string; x: number; z: number; r: number };

/** John Lewis Student Center anchor, meters before campus compact. */
export function studentCenterAt(): { x: number; z: number } {
  const c = unscaled(-207, -104);
  return { x: c.x - 8, z: c.z + 8 };
}

/** Kessler Campanile, meters before campus compact. */
export function campanileAt(): { x: number; z: number } {
  return unscaled(-182, -123);
}

/** Area 2 / W02 deck center, meters before campus compact. */
export function area2DeckAt(): { x: number; z: number } {
  return unscaled(-311, -113);
}

/** Unscaled world positions. Compact multiplies x/z; discovery radii are final meters. */
export function gtLandmarks(): GtLandmark[] {
  const u = (x: number, z: number) => unscaled(x, z);
  return [
    { id: 'culc', name: 'CULC', ...u(-86, -146), r: 22 },
    { id: 'gilbert', name: 'Price Gilbert', ...u(-46, -123), r: 20 },
    { id: 'crosland', name: 'Crosland', ...u(-21, -117), r: 18 },
    { id: 'mccamish', name: 'McCamish', ...u(108, -535), r: 26 },
    { id: 'baseball', name: 'Baseball Field', ...u(10, -339), r: 28 },
    { id: 'dodd', name: 'Bobby Dodd', ...u(98, -14), r: 32 },
    { id: 'student', name: 'Student Center', ...u(-207, -104), r: 24 },
    { id: 'klaus', name: 'Klaus', ...u(-67, -304), r: 28 },
    { id: 'crc', name: 'CRC', ...u(-490, -207), r: 28 },
    { id: 'west', name: 'West Village', ...u(-543, -450), r: 22 },
    { id: 'brittain', name: 'Brittain', ...u(190, -3), r: 18 },
    { id: 'tower', name: 'Tech Tower', ...u(-12, -13), r: 26 },
    { id: 'skiles', name: 'Skiles', ...u(-77, -77), r: 20 },
    { id: 'area2', name: 'Area 2 Deck', ...u(-311, -113), r: 20 },
    { id: 'ic', name: 'Instructional Center', ...u(-345, -196), r: 22 },
    { id: 'exhibit', name: 'Exhibition Hall', ...u(-367, -142), r: 18 },
    { id: 'zbar', name: 'Zbar Hall', ...u(-539, -333), r: 18 },
    { id: 'burger', name: 'Burger Bowl', ...u(-437, -387), r: 28 },
    { id: 'green', name: 'Tech Green', ...u(-136, -146), r: 22 },
    { id: 'gtpd', name: 'GTPD', ...u(-457, -570), r: 16 },
    { id: 'center', name: 'Center Street Apt', ...u(-396, -498), r: 24 },
    { id: 'coc', name: 'CoC', ...u(-137, -326), r: 18 },
    { id: 'bio', name: 'BioQuad', ...u(-98, -418), r: 24 },
    { id: 'paloma', name: 'Paloma West Midtown', ...u(-615, -106), r: 28 },
  ];
}

export const GT_LANDMARK_NAMES = new Set(gtLandmarks().map((item) => item.name));
