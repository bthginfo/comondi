import { drawFigure, isPlayerKind, pieceInk, routeShape, type FigureStyle } from "./figures";
import type { CoachKit } from "./kit";
import type { CoachKind, CoachLocale, CoachPiece } from "./model";
import { sportStandard } from "./sport-fields";
import type { CoachSport } from "./sports";
import { coachGround, darkInk, type CoachLook } from "./surface";
import type { CoachView } from "./view";

/** Looks at one piece from the front, at its natural size: 56 × 56 units around its centre. */
const portrait: CoachView = {
  width: 56,
  height: 56,
  board: [1, 0, 0, 1, 0, 0],
  inverse: [1, 0, 0, 1, 0, 0],
  scale: 1,
  turned: false,
  figure: 1,
  frame: { x: 0, y: 0, width: 56, height: 56 },
};
const numbers: Partial<Record<CoachKind, string>> = { attack: "10", defence: "4" };

/**
 * A small picture of a piece for buttons and lists. Shirts, balls and equipment look as they do on the field; arrows,
 * zones and texts take the colour of the text around them.
 */
export function pieceArt(
  kind: CoachKind,
  { sport, kit, piece, locale = "de" }: { sport: CoachSport; kit: CoachKit; piece?: CoachPiece; locale?: CoachLocale },
) {
  const style: FigureStyle = { sport, look: "field", kit, locale, dark: false, names: false, key: "art" };
  const shown: CoachPiece = piece ?? { id: "", kind, x: 0, y: 0, label: numbers[kind] ?? "" };
  const own = piece?.tone ? pieceInk(shown, { ...style, dark: true }) : "currentColor";
  if (kind === "run" || kind === "pass" || kind === "kick" || kind === "line") {
    const curve = { end: { x: 40, y: -30 }, control: kind === "line" ? { x: 20, y: -15 } : { x: 10, y: -28 } };
    return `<path transform="translate(-20 15)" d="${routeShape(kind, curve, 1.12)}" fill="${own}"/>`;
  }
  if (kind === "zone" || kind === "ring") {
    const shape = kind === "ring" ? '<circle r="18"' : '<rect x="-20" y="-14.5" width="40" height="29" rx="6"';
    return `${shape} fill="${own}" fill-opacity=".13" stroke="${own}" stroke-width="2.4"${kind === "ring" ? ' stroke-dasharray="6.4 5"' : ""}/>`;
  }
  if (kind === "label")
    return `<path d="M-14-11V-15H14V-11M0-15V14M-6 14H6" fill="none" stroke="${own}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (sportStandard[kind])
    return `<path d="M-13-17H13a5 5 0 0 1 5 5V1a5 5 0 0 1-5 5H5L0 12-5 6H-13a5 5 0 0 1-5-5V-12a5 5 0 0 1 5-5Z" fill="none" stroke="${own}" stroke-width="2.6" stroke-linejoin="round"/><circle cy="19" r="3" fill="${own}"/><path d="M-9-8.5H9M-9-2H3" stroke="${own}" stroke-width="2.6" stroke-linecap="round"/>`;
  const ball = kind === "ball" ? ' transform="scale(1.62)"' : isPlayerKind(kind) ? ' transform="translate(0 1)"' : "";
  // Buttons have no ground, so nothing casts a shadow.
  return `<g${ball}>${drawFigure(shown, style, portrait).replaceAll(/<ellipse class="cf-shadow"[^>]*>/gu, "")}</g>`;
}

export const legendKinds = ["attack", "defence", "run", "pass", "kick"] as const;
export type LegendKind = (typeof legendKinds)[number];
const straight = { end: { x: 39, y: 0 }, control: { x: 19.5, y: 0 } };
/**
 * An entry of the legend, drawn by the same hand and on the same ground as the play itself: 24 units high, a shirt 24
 * and a line 54 wide.
 */
export function legendArt(
  kind: LegendKind,
  { sport, kit, look = "field" }: { sport: CoachSport; kit: CoachKit; look?: CoachLook },
) {
  const figure = kind === "attack" || kind === "defence";
  if (figure && look === "field")
    return { width: 24, body: `<g transform="translate(12 12) scale(.43)">${pieceArt(kind, { sport, kit })}</g>` };
  const width = figure ? 32 : 54;
  const ground = coachGround(sport, "full", look);
  const style: FigureStyle = {
    sport,
    look,
    kit,
    locale: "de",
    dark: darkInk(sport, "full", look),
    names: false,
    key: "legend",
  };
  const shown: CoachPiece = { id: "", kind, x: 0, y: 0, label: "" };
  const drawing = figure
    ? `<g transform="translate(16 12) scale(.5)">${drawFigure(shown, style, portrait)}</g>`
    : `<path transform="translate(8 12)" d="${routeShape(kind, straight, 1.05)}" fill="${pieceInk(shown, style)}"/>`;
  return {
    width,
    body: `<rect x=".5" y=".5" width="${width - 1}" height="23" rx="7" fill="${ground.base}"${look === "paper" ? ' stroke="#c9d1cd"' : ""}/>${drawing}`,
  };
}
