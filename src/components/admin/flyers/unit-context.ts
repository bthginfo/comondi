// Anzeigeeinheit der Zahlenfelder. Das Dokument speichert immer mm (Schrift in pt). Bei digitalen Formaten zeigt das
// Studio Pixel an: 1 px = 0,25 mm. Die Umrechnung passiert nur in der Anzeige (controls.tsx → NumberField).
import { createContext, useContext } from "react";
import { MM_PER_PX } from "@/lib/flyers/formats";
import { PT_PER_MM } from "@/lib/flyers/units";

export type DisplayUnit = "mm" | "px";
export const UnitContext = createContext<DisplayUnit>("mm");
export const useDisplayUnit = () => useContext(UnitContext);

/** Faktor von der gespeicherten Einheit zur angezeigten (mm → px, pt → px). */
export function displayFactor(unit: string | undefined, display: DisplayUnit): { factor: number; label?: string } {
  if (display !== "px") return { factor: 1, label: unit };
  if (unit === "mm") return { factor: 1 / MM_PER_PX, label: "px" };
  if (unit === "pt") return { factor: 1 / PT_PER_MM / MM_PER_PX, label: "px" };
  return { factor: 1, label: unit };
}
