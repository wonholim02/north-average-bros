import { A } from '../core/Coordinates';
import type { AirportId, ZoneId } from './types';

export type AirportInfo = {
  id: AirportId;
  zone: ZoneId;
  code: string;
  title: string;
  arrive: { x: number; z: number; yaw: number };
};

/** SFO sits on the bay shore between San Jose and the city. Design-space meters; buildCalifornia scales the zone. */
export const BAY_SCALE = 0.5;
export const SFO = { x: 150, z: -980 };

export function scaleBayAnchors(): void {
  SFO.x *= BAY_SCALE;
  SFO.z *= BAY_SCALE;
  const sjc = AIRPORTS.sjc.arrive;
  const sfo = AIRPORTS.sfo.arrive;
  sjc.x *= BAY_SCALE;
  sjc.z *= BAY_SCALE;
  sfo.x = SFO.x - 55 * BAY_SCALE;
  sfo.z = SFO.z + 70 * BAY_SCALE;
}

export const AIRPORTS: Record<AirportId, AirportInfo> = {
  atl: {
    id: 'atl',
    zone: 'atlanta',
    code: 'ATL',
    title: 'ATLANTA, GA',
    arrive: { x: A.atl.x - 6, z: A.atl.z + 46, yaw: 0 },
  },
  sjc: {
    id: 'sjc',
    zone: 'sanjose',
    code: 'SJC',
    title: 'SAN JOSE, CA',
    arrive: { x: 36, z: 132, yaw: 0 },
  },
  sfo: {
    id: 'sfo',
    zone: 'sanjose',
    code: 'SFO',
    title: 'SAN FRANCISCO, CA',
    arrive: { x: SFO.x - 55, z: SFO.z + 70, yaw: Math.PI },
  },
};

export function otherAirports(from: AirportId): AirportInfo[] {
  return (Object.keys(AIRPORTS) as AirportId[])
    .filter((id) => id !== from)
    .map((id) => AIRPORTS[id]);
}
