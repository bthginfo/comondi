import { COACH_SPORTS } from "./sport-ids.mjs";
import type { CoachKind, CoachLocale, CoachPitch, CoachPlay } from "./model";

export { COACH_SPORTS };
export type CoachSport = (typeof COACH_SPORTS)[number];
type Copy = readonly [de: string, en: string];
type Sport = {
  name: Copy;
  ball: Copy;
  run: Copy;
  pass: Copy;
  kick: Copy;
  objects: readonly CoachKind[];
  standards: readonly CoachKind[];
  pitches: readonly CoachPitch[];
};

const common = ["zone", "ring", "label", "cone", "gate"] as const;
const fields = ["full", "half", "whiteboard"] as const;
const longNet = ["full", "half", "service", "whiteboard"] as const;
export const coachSports = {
  rugby: {
    name: ["Rugby Union", "Rugby union"],
    ball: ["Ball", "Ball"],
    run: ["Laufweg", "Run"],
    pass: ["Pass", "Pass"],
    kick: ["Kick", "Kick"],
    objects: [...common, "pad", "flag"],
    standards: ["ruck", "scrum", "lineout"],
    pitches: ["full", "half", "22", "whiteboard"],
  },
  football: {
    name: ["Fußball", "Football"],
    ball: ["Fußball", "Football"],
    run: ["Laufweg", "Run"],
    pass: ["Pass", "Pass"],
    kick: ["Schuss", "Shot"],
    objects: [...common, "goal", "mannequin", "flag"],
    standards: ["corner", "free-kick", "penalty"],
    pitches: ["full", "half", "penalty-area", "whiteboard"],
  },
  "ice-hockey": {
    name: ["Eishockey", "Ice hockey"],
    ball: ["Puck", "Puck"],
    run: ["Laufweg auf dem Eis", "Skating route"],
    pass: ["Puckpass", "Puck pass"],
    kick: ["Schuss", "Shot"],
    objects: [...common, "goal", "bumper"],
    standards: ["faceoff", "power-play"],
    pitches: ["full", "half", "zone", "whiteboard"],
  },
  basketball: {
    name: ["Basketball", "Basketball"],
    ball: ["Basketball", "Basketball"],
    run: ["Cut / Laufweg", "Cut / movement"],
    pass: ["Pass", "Pass"],
    kick: ["Wurf", "Shot"],
    objects: [...common, "basket", "screen"],
    standards: ["inbound", "free-throw"],
    pitches: ["full", "half", "whiteboard"],
  },
  handball: {
    name: ["Handball", "Handball"],
    ball: ["Handball", "Handball"],
    run: ["Laufweg", "Run"],
    pass: ["Pass", "Pass"],
    kick: ["Torwurf", "Shot"],
    objects: [...common, "goal", "screen"],
    standards: ["free-throw", "penalty"],
    pitches: fields,
  },
  volleyball: {
    name: ["Volleyball", "Volleyball"],
    ball: ["Volleyball", "Volleyball"],
    run: ["Laufweg", "Movement"],
    pass: ["Zuspiel", "Set"],
    kick: ["Angriff / Aufschlag", "Attack / serve"],
    objects: [...common, "net", "target"],
    standards: ["block", "serve"],
    pitches: longNet,
  },
  tennis: {
    name: ["Tennis", "Tennis"],
    ball: ["Tennisball", "Tennis ball"],
    run: ["Laufweg", "Movement"],
    pass: ["Ballwechsel", "Rally ball"],
    kick: ["Schlag", "Stroke"],
    objects: [...common, "net", "target"],
    standards: ["serve", "return"],
    pitches: [...longNet, "doubles"],
  },
  "table-tennis": {
    name: ["Tischtennis", "Table tennis"],
    ball: ["Tischtennisball", "Table tennis ball"],
    run: ["Beinarbeit", "Footwork"],
    pass: ["Ballwechsel", "Rally ball"],
    kick: ["Schlag", "Stroke"],
    objects: [...common, "net", "target"],
    standards: ["serve", "return"],
    pitches: longNet,
  },
  badminton: {
    name: ["Badminton", "Badminton"],
    ball: ["Federball", "Shuttlecock"],
    run: ["Laufweg", "Movement"],
    pass: ["Zuspiel", "Feeding"],
    kick: ["Schlag", "Stroke"],
    objects: [...common, "net", "target"],
    standards: ["serve", "return"],
    pitches: [...longNet, "doubles"],
  },
  "field-hockey": {
    name: ["Feldhockey", "Field hockey"],
    ball: ["Hockeyball", "Hockey ball"],
    run: ["Laufweg", "Run"],
    pass: ["Pass", "Pass"],
    kick: ["Schuss", "Shot"],
    objects: [...common, "goal", "mannequin", "flag"],
    standards: ["corner", "penalty"],
    pitches: ["full", "half", "zone", "whiteboard"],
  },
  futsal: {
    name: ["Futsal", "Futsal"],
    ball: ["Futsalball", "Futsal ball"],
    run: ["Laufweg", "Run"],
    pass: ["Pass", "Pass"],
    kick: ["Schuss", "Shot"],
    objects: [...common, "goal", "mannequin"],
    standards: ["corner", "free-kick", "penalty"],
    pitches: fields,
  },
  "american-football": {
    name: ["American Football", "American football"],
    ball: ["Football", "Football"],
    run: ["Route", "Route"],
    pass: ["Vorwärtspass", "Forward pass"],
    kick: ["Kick", "Kick"],
    objects: [...common, "pad"],
    standards: ["snap", "first-down"],
    pitches: ["full", "half", "zone", "whiteboard"],
  },
} satisfies Record<CoachSport, Sport>;

/** Where number 1 keeps a goal: the goals in metres of the field, and how far around them the keeper is at home. */
export const keeperGoals: Partial<
  Record<CoachSport, { goals: readonly (readonly [number, number])[]; reach: number }>
> = {
  football: {
    goals: [
      [0, 34],
      [105, 34],
    ],
    reach: 10,
  },
  futsal: {
    goals: [
      [0, 10],
      [40, 10],
    ],
    reach: 4.5,
  },
  handball: {
    goals: [
      [0, 10],
      [40, 10],
    ],
    reach: 5,
  },
  "field-hockey": {
    goals: [
      [0, 27.5],
      [91.4, 27.5],
    ],
    reach: 8,
  },
  "ice-hockey": {
    goals: [
      [4, 15],
      [56, 15],
    ],
    reach: 3,
  },
};

export const localized = (value: Copy, locale: CoachLocale) => value[locale === "de" ? 0 : 1];
export const coachSport = (play: Pick<CoachPlay, "sport">): CoachSport => play.sport ?? "rugby";
export const sportName = (sport: CoachSport, locale: CoachLocale) => localized(coachSports[sport].name, locale);

const shared = ["attack", "defence", "ball", "run", "pass", "kick", "line"] as const;
export function sportPieces(sport: CoachSport): readonly CoachKind[] {
  const { objects, standards } = coachSports[sport];
  return [...shared, ...objects, ...standards];
}
