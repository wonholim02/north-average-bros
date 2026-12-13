import { atlantaLandmarkPoints } from './atlantaRegion';
import { FEATURE_ATLANTA_REGION, unscaled } from './flags';

export type GtLandmark = { id: string; name: string; x: number; z: number; r: number };

/** John Lewis Student Center anchor, meters before campus compact. */
export function studentCenterAt(): { x: number; z: number } {
  return unscaled(-201, -107);
}

/** Kessler Campanile, meters before campus compact. */
export function campanileAt(): { x: number; z: number } {
  return unscaled(-182, -123);
}

/** Area 2 / W02 deck center, meters before campus compact. */
export function area2DeckAt(): { x: number; z: number } {
  return unscaled(-310, -116);
}

/** Unscaled world positions. Compact multiplies x/z; discovery radii are final meters. */
export function gtLandmarks(): GtLandmark[] {
  const u = (x: number, z: number) => unscaled(x, z);
  return [
    { id: 'culc', name: 'CULC', ...u(-85, -146), r: 28 },
    { id: 'gilbert', name: 'Price Gilbert', ...u(-49, -127), r: 22 },
    { id: 'crosland', name: 'Crosland', ...u(-20, -116), r: 18 },
    { id: 'mccamish', name: 'McCamish', ...u(109, -530), r: 36 },
    { id: 'baseball', name: 'Baseball Field', ...u(7, -340), r: 42 },
    { id: 'dodd', name: 'Bobby Dodd', ...u(99, -10), r: 48 },
    { id: 'student', name: 'Student Center', ...u(-201, -107), r: 30 },
    { id: 'klaus', name: 'Klaus', ...u(-76, -308), r: 36 },
    { id: 'crc', name: 'CRC', ...u(-491, -202), r: 40 },
    { id: 'west', name: 'West Village', ...u(-530, -447), r: 24 },
    { id: 'brittain', name: 'Brittain', ...u(188, -3), r: 18 },
    { id: 'tower', name: 'Tech Tower', ...u(7, -7), r: 22 },
    { id: 'skiles', name: 'Skiles', ...u(-78, -78), r: 26 },
    { id: 'area2', name: 'Area 2 Deck', ...u(-310, -116), r: 36 },
    { id: 'ic', name: 'Instructional Center', ...u(-347, -195), r: 22 },
    { id: 'exhibit', name: 'Exhibition Hall', ...u(-367, -142), r: 22 },
    { id: 'zbar', name: 'Zbar Hall', ...u(-537, -330), r: 22 },
    { id: 'burger', name: 'Burger Bowl', ...u(-435, -391), r: 48 },
    { id: 'green', name: 'Tech Green', ...u(-136, -146), r: 28 },
    { id: 'gtpd', name: 'GTPD', ...u(-458, -569), r: 18 },
    { id: 'center', name: 'Center Street Apt', ...u(-385, -495), r: 28 },
    { id: 'coc', name: 'CoC', ...u(-133, -322), r: 22 },
    { id: 'bio', name: 'BioQuad', ...u(-96, -417), r: 18 },
    { id: 'paloma', name: 'Paloma West Midtown', ...u(-617, -110), r: 36 },
    ...(FEATURE_ATLANTA_REGION ? atlantaLandmarkPoints() : []),
  ];
}

export const GT_LANDMARK_NAMES = new Set(gtLandmarks().map((item) => item.name));
