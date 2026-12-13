import { A, ll } from '../core/Coordinates';

export type GtLandmark = { id: string; name: string; x: number; z: number; r: number };

/** John Lewis Student Center mesh origin, meters before campus compact. */
export function studentCenterAt(): { x: number; z: number } {
  return {
    x: (A.clough.x + A.library.x) / 2 + 26,
    z: (A.clough.z + A.library.z) / 2 + 46,
  };
}

/** Area 2 / W02 deck, just west of the Student Center. */
export function area2DeckAt(): { x: number; z: number } {
  const sc = studentCenterAt();
  return { x: sc.x - 58, z: sc.z + 18 };
}

function at(lat: number, lng: number): { x: number; z: number } {
  return ll(lat, lng);
}

/** Unscaled world positions. Compact multiplies x/z; discovery radii are final meters. */
export function gtLandmarks(): GtLandmark[] {
  const sc = studentCenterAt();
  const deck = area2DeckAt();
  return [
    { id: 'culc', name: 'CULC', x: A.clough.x, z: A.clough.z, r: 22 },
    { id: 'gilbert', name: 'Price Gilbert', x: A.library.x, z: A.library.z, r: 20 },
    { id: 'crosland', name: 'Crosland', x: A.crosland.x, z: A.crosland.z, r: 18 },
    { id: 'mccamish', name: 'McCamish', ...at(33.78055, -84.39275), r: 26 },
    { id: 'baseball', name: 'Baseball Field', ...at(33.77615, -84.3905), r: 28 },
    { id: 'dodd', name: 'Bobby Dodd', x: A.bobbyDodd.x, z: A.bobbyDodd.z, r: 32 },
    { id: 'student', name: 'Student Center', x: sc.x, z: sc.z, r: 24 },
    { id: 'klaus', name: 'Klaus', x: A.klaus.x, z: A.klaus.z, r: 28 },
    { id: 'crc', name: 'CRC', x: A.crc.x, z: A.crc.z, r: 28 },
    { id: 'west', name: 'West Village', ...at(33.77935, -84.40455), r: 22 },
    { id: 'brittain', name: 'Brittain', ...at(33.7737, -84.39005), r: 18 },
    { id: 'tower', name: 'Tech Tower', x: A.techTower.x, z: A.techTower.z, r: 26 },
    { id: 'skiles', name: 'Skiles', x: A.skiles.x, z: A.skiles.z, r: 20 },
    { id: 'area2', name: 'Area 2 Deck', x: deck.x, z: deck.z, r: 20 },
    { id: 'ic', name: 'Instructional Center', ...at(33.7758, -84.4012), r: 22 },
    { id: 'exhibit', name: 'Exhibition Hall', ...at(33.77435, -84.3992), r: 18 },
    { id: 'zbar', name: 'Zbar Hall', ...at(33.77815, -84.40595), r: 18 },
    { id: 'burger', name: 'Burger Bowl', ...at(33.7797, -84.40415), r: 28 },
    { id: 'green', name: 'Tech Green', ...at(33.77402, -84.3967), r: 22 },
    { id: 'gtpd', name: 'GTPD', ...at(33.7785, -84.40215), r: 16 },
    { id: 'center', name: 'Center Street Apt', ...at(33.77805, -84.40452), r: 22 },
    { id: 'coc', name: 'CoC', ...at(33.77735, -84.39535), r: 18 },
    { id: 'bio', name: 'BioQuad', ...at(33.77885, -84.39655), r: 24 },
  ];
}

export const GT_LANDMARK_NAMES = new Set(gtLandmarks().map((item) => item.name));
