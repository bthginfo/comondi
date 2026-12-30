import type { FilmSource } from "../film";

const folder = "/comondi/miniwelten";
/** Changes with every new rendering, so browsers do not mix old and new pictures. */
export const version = "1";

/** Single pictures: name → size in pixels. */
export const stills = {
  team: [680, 680],
  hands: [680, 680],
  energy: [680, 680],
  craft: [680, 680],
  talk: [680, 680],
  solution: [680, 680],
  tempo: [680, 680],
  hill: [680, 680],
  handover: [680, 680],
  camp: [680, 680],
  switch: [680, 680],
  easel: [680, 680],
  post: [680, 680],
  archive: [680, 680],
  info: [680, 680],
  "world-0": [480, 480],
  "world-1": [480, 480],
  "world-2": [480, 480],
  "world-3": [480, 480],
  "horizon-0": [1480, 720],
  "horizon-1": [1480, 720],
  "horizon-2": [1480, 720],
  "horizon-3": [1480, 720],
  station: [1760, 720],
  arrival: [1480, 640],
  cities: [1760, 700],
  bridge: [1760, 560],
  crane: [900, 640],
  train: [1200, 220],
  loco: [1000, 520],
  window: [1000, 1000],
  "top-front": [420, 180],
  "top-middle": [420, 180],
  "top-end": [420, 180],
  "wagon-0": [900, 300],
  "wagon-1": [900, 300],
  "wagon-2": [900, 300],
  "wagon-3": [900, 300],
  "wagon-4": [900, 300],
  "robot-wave": [420, 520],
  "robot-carry": [420, 520],
  "robot-point": [420, 520],
  "robot-stand": [420, 520],
  "folk-0": [420, 420],
  "folk-1": [420, 420],
  "folk-2": [420, 420],
  "folk-3": [420, 420],
} as const satisfies Record<string, readonly [number, number]>;
export type StillName = keyof typeof stills | `pair-${number}${number}`;

export const still = (name: StillName) => `${folder}/${name}.webp?v=${version}`;
export const stillSize = (name: StillName): readonly [number, number] =>
  name in stills ? stills[name as keyof typeof stills] : [1120, 620];

/** The ride: 12 pictures per leg, stops at all worlds together and at each single world. */
export const ride: FilmSource = {
  folder: `${folder}/fahrt`,
  count: 49,
  stops: [0, 12, 24, 36, 48],
  version,
};
export const rideSize = { large: [1440, 810], small: [800, 800] } as const;

/** One turn of a world: 36 pictures, 10 degrees apart. */
export const turnFrames = 36;
/** The view from the front in full size, for a world at rest. */
export const frontPicture = (world: number) => `${folder}/welt-${world}/front.webp?v=${version}`;
export const turnPicture = (world: number, frame: number) =>
  `${folder}/welt-${world}/${String(frame).padStart(2, "0")}.webp?v=${version}`;
