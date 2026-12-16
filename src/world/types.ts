import type { Group } from 'three';
import type { ColliderBox } from './geom';

export type ZoneId = 'atlanta' | 'sanjose';
export type AirportId = 'atl' | 'sjc' | 'sfo';

export type BoardingPad = {
  airport: AirportId;
  x: number;
  z: number;
  radius: number;
};

export type RoadLine = { pts: { x: number; z: number }[]; kind: 'street' | 'highway' | 'avenue' | 'path' };

export type Plot = {
  x: number;
  z: number;
  w: number;
  d: number;
  yaw?: number;
  /** World-space ring, scaled with the rest of the plot. */
  poly?: { x: number; z: number }[];
  kind: 'building' | 'field' | 'lot' | 'water';
  label?: string;
  round?: boolean;
};
export type Marker = { x: number; z: number; label: string; color: string; priority?: boolean };
export type WaterRect = { x: number; z: number; w: number; d: number };

export type TeslaSpawn = {
  x: number;
  z: number;
  y?: number;
  yaw: number;
  style: 'sedan' | 'cyber' | 'bus';
  color: number;
};

export type ZoneBuild = {
  id: ZoneId;
  root: Group;
  core: Group;
  colliders: ColliderBox[];
  roads: RoadLine[];
  plots: Plot[];
  markers: Marker[];
  water: WaterRect[];
  districtAt: (x: number, z: number) => string;
  start: { x: number; z: number; yaw: number };
  gates: BoardingPad[];
  teslas: TeslaSpawn[];
  pickups: { weapon: string; x: number; z: number }[];
  spots: { x: number; z: number; name: string; line: string }[];
  tick: (dt: number) => void;
  fog: number;
  sun: number;
};
