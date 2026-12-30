import { deriveCmsAccent } from "../cms-accent";
import { legendArt, legendKinds } from "./art";
import { coachKit, type CoachBrand } from "./kit";
import type { CoachPlay } from "./model";
import { coachSport, coachSports, localized } from "./sports";
import { coachGround, type CoachLook } from "./surface";

/** Colours of the website for shirts and bars, and how the field is drawn. */
export interface CoachExportOptions {
  brand?: CoachBrand;
  look?: CoachLook;
  /** Texture of the ground as a data address, see coach-texture.ts. */
  texture?: string;
}

export const inWords = (play: CoachPlay) => (de: string, en: string) => (play.locale === "en" ? en : de);

/** The bars around the field have the same colours as in the studio. */
export const exportColors = (brand: CoachBrand | undefined) => deriveCmsAccent(brand ?? {});

export function planEntries(play: CoachPlay): [label: string, value: string][] {
  const plan = play.plan;
  if (!plan) return [];
  const t = inWords(play);
  const entries: [string, string | undefined][] = [
    [t("Lernziel", "Objective"), plan.objective],
    [t("Spielerzahl", "Players"), plan.players],
    [t("Feldgröße", "Space"), plan.area],
    [t("Material", "Equipment"), plan.equipment],
    [t("Dauer", "Duration"), plan.minutes ? String(plan.minutes) + " min" : undefined],
    [t("Steigerung", "Progression"), plan.progression],
  ];
  return entries.flatMap(([label, value]) => (value?.trim() ? [[label, value.trim()]] : []));
}

/** Only what the play really shows: nobody has to look up a shot that is not there. */
export function legendEntries(play: CoachPlay, { brand, look = "field" }: CoachExportOptions) {
  const t = inWords(play);
  const sport = coachSport(play);
  const kit = coachKit(brand, coachGround(sport, play.pitch, look).base);
  const used = new Set(play.frames.flatMap(frame => frame.items.map(piece => piece.kind)));
  const words = {
    attack: t("Eigenes Team", "Own team"),
    defence: t("Gegner", "Opponents"),
    run: localized(coachSports[sport].run, play.locale),
    pass: localized(coachSports[sport].pass, play.locale),
    kick: localized(coachSports[sport].kick, play.locale),
  };
  return legendKinds
    .filter(kind => used.has(kind))
    .map(kind => ({ text: words[kind], ...legendArt(kind, { sport, kit, look }) }));
}
