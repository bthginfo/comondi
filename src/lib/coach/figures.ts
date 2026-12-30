import { hexToOklch } from "../cms-accent";
import { shirtOf, type CoachKit, type CoachShirt } from "./kit";
import type { CoachKind, CoachLocale, CoachPiece, CoachTone } from "./model";
import type { describeCoachTrack } from "./motion-dom";
import { plainBall, sportBall, sportStandard, standardName } from "./sport-fields";
import { keeperGoals, type CoachSport } from "./sports";
import type { CoachLook } from "./surface";
import { applyLinear, type CoachView, type Point } from "./view";

/** Everything that can be put on the field, drawn around its own centre in units of a shirt 46 wide. */
export type Pose = ReturnType<typeof describeCoachTrack>;
export interface FigureStyle {
  sport: CoachSport;
  look: CoachLook;
  kit: CoachKit;
  locale: CoachLocale;
  /** Dark ink on ice, wood, a white board or paper. */
  dark: boolean;
  names: boolean;
  /** Prefix of the shared gradients. */
  key: string;
}

export const routeKinds: ReadonlySet<CoachKind> = new Set(["run", "pass", "kick"]);
export const isArrowKind = (kind: CoachKind) => routeKinds.has(kind) || kind === "line";
export const isAreaKind = (kind: CoachKind) => kind === "zone" || kind === "ring";
export const isPlayerKind = (kind: CoachKind) => kind === "attack" || kind === "defence";

/** `bright` on grass and other deep grounds, `ink` on ice, wood and paper, `body` for cloth and equipment. */
export const coachTones: Record<CoachTone, { bright: string; ink: string; body: string }> = {
  sky: { bright: "#8fd0ff", ink: "#1557b0", body: "#2f7fe0" },
  coral: { bright: "#ffb09c", ink: "#b0301f", body: "#e5533d" },
  mint: { bright: "#b8f5a8", ink: "#1f6b34", body: "#3fae5a" },
  amber: { bright: "#ffc64a", ink: "#9a4a06", body: "#f59a1f" },
  violet: { bright: "#d9c4ff", ink: "#5f3bb0", body: "#8a5cf0" },
  white: { bright: "#ffffff", ink: "#25313a", body: "#f4f6f5" },
};
const routeInk = {
  run: { bright: "#ffffff", ink: "#17232d" },
  rival: { bright: "#ffb09c", ink: "#a02a1c" },
  pass: { bright: "#ffe66b", ink: "#0d4fa8" },
  kick: { bright: "#ffc64a", ink: "#a33f05" },
  line: { bright: "#ffffff", ink: "#3b4852" },
  zone: { bright: "#fff3a6", ink: "#0d4fa8" },
  ring: { bright: "#ffffff", ink: "#17232d" },
  label: { bright: "#ffffff", ink: "#17232d" },
} as const;

export function escapeCoachText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/gu, "\ufffd")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
const n = (value: number) => Math.round(value * 100) / 100;

/** "10 Lena" is number 10 on the shirt and Lena below it. */
export function splitCoachLabel(label: string): { number: string; name: string } {
  const text = label.trim();
  const match = text.match(/^(\d{1,3}|\p{Lu}{1,3})(?:[\s.:–-]+(.+))?$/u);
  if (match) return { number: match[1], name: match[2] ?? "" };
  if (text.length <= 2) return { number: text, name: "" };
  return { number: Array.from(text)[0].toLocaleUpperCase("de"), name: text };
}
/** Width of a line in the system face; good to a few per cent, and the same on the server and in an exported file. */
export function textWidth(text: string, size: number) {
  let units = 0;
  for (const letter of text)
    units += /[iljI.,:;'!|]/u.test(letter)
      ? 0.29
      : /[frt ()\-/]/u.test(letter)
        ? 0.37
        : /[mwMW]/u.test(letter)
          ? 0.88
          : /[A-ZÄÖÜ]/u.test(letter)
            ? 0.68
            : 0.56;
  return units * size;
}

export function pieceInk(piece: CoachPiece, style: FigureStyle, rival = false) {
  const tone = style.dark ? "ink" : "bright";
  if (piece.tone) return coachTones[piece.tone][tone];
  if (style.look !== "field" && piece.kind !== "zone") return style.dark ? "#17232d" : "#f2f6f1";
  if (piece.kind === "run" && rival) return routeInk.rival[tone];
  return (routeInk[piece.kind as keyof typeof routeInk] ?? routeInk.label)[tone];
}

export function shirtFor(piece: CoachPiece, style: FigureStyle): CoachShirt {
  const own = piece.kind === "attack";
  if (piece.tone) return shirtOf(coachTones[piece.tone].body, !own);
  const { number } = splitCoachLabel(piece.label);
  const keeper = style.sport in keeperGoals && (number === "1" || number === "TW" || number === "GK");
  if (keeper) return own ? style.kit.keeper : { ...style.kit.keeper, hoop: style.kit.keeper.sleeve };
  return own ? style.kit.own : style.kit.rival;
}

/** Soft contact shadow; `key` names the gradient in the defs of the picture. */
const contact = (style: FigureStyle, x: number, y: number, rx: number, ry: number, opacity = 1) =>
  style.look === "field"
    ? `<ellipse class="cf-shadow" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${style.key}-shadow)" opacity="${opacity}"/>`
    : "";
export const figureDefs = (key: string) =>
  `<radialGradient id="${key}-shadow"><stop offset="0" stop-color="#020a06" stop-opacity=".62"/><stop offset=".55" stop-color="#020a06" stop-opacity=".34"/><stop offset="1" stop-color="#020a06" stop-opacity="0"/></radialGradient>`;

const torso = "M-8.4-20Q0-14.4 8.4-20L16.2-16.8 14.4-4V17.6Q0 20.8-14.4 17.6V-4L-16.2-16.8Z";
const sleeves = "M-16.2-16.8L-24.4-5.2-16.4.4-14.4-3.4V-13ZM16.2-16.8L24.4-5.2 16.4.4 14.4-3.4V-13Z";
const outline =
  "M-8.4-20Q0-14.4 8.4-20L16.2-16.8 24.4-5.2 16.4.4 14.4-3V17.6Q0 20.8-14.4 17.6V-3L-16.4.4-24.4-5.2-16.2-16.8Z";

function numberSize(text: string) {
  const length = Array.from(text).length;
  return length > 2 ? 13.5 : length === 2 ? 19 : 21.5;
}
const numeral = (text: string, fill: string, y = 7, size = numberSize(text)) =>
  `<text y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}" font-weight="800" letter-spacing="-.4">${escapeCoachText(text)}</text>`;

function nameTag(name: string, y: number, style: FigureStyle) {
  if (!name || !style.names) return "";
  const text = name.length > 18 ? name.slice(0, 17).trimEnd() + "…" : name;
  if (style.look !== "field")
    return `<text y="${y + 10}" text-anchor="middle" fill="${style.dark ? "#17232d" : "#f2f6f1"}" font-size="13" font-weight="600">${escapeCoachText(text)}</text>`;
  const width = textWidth(text, 12.5) + 14;
  return `<g class="cf-name"><rect x="${n(-width / 2)}" y="${y - 3}" width="${n(width)}" height="18" rx="9" fill="#0a1512" fill-opacity=".78"/><text y="${y + 10.4}" text-anchor="middle" fill="#fff" font-size="12.5" font-weight="600">${escapeCoachText(text)}</text></g>`;
}

const flatGround = (style: FigureStyle) => (style.look === "paper" ? "#ffffff" : style.dark ? "#f4f6f3" : "#1f2e2a");

/** Eleven against eleven in a picture as wide as a thumb: a dot in the colour of the shirt says more than a number. */
const dotted = (view: CoachView) => view.figure < 0.4;
function player(piece: CoachPiece, style: FigureStyle, dot = false) {
  const { number, name } = splitCoachLabel(piece.label);
  const own = piece.kind === "attack";
  if (style.look !== "field") {
    // Coaches' shorthand on a blackboard: circles against crosses.
    const ink = piece.tone ? coachTones[piece.tone][style.dark ? "ink" : "bright"] : style.dark ? "#17232d" : "#f2f6f1";
    const ground = flatGround(style);
    return own
      ? `<circle r="17" fill="${ground}" stroke="${ink}" stroke-width="2.6"/>${numeral(number, ink, 6.4, number.length > 2 ? 12 : 17.5)}${nameTag(name, 22, style)}`
      : `<path d="M-12-13.4Q-1-1 12.4 12.6M12-13Q1 0-12.6 13.2" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>${number ? `<text x="15" y="17" fill="${ink}" font-size="12.5" font-weight="700" stroke="${ground}" stroke-width="3.4" paint-order="stroke">${escapeCoachText(number)}</text>` : ""}${nameTag(name, 22, style)}`;
  }
  const shirt = shirtFor(piece, style);
  if (dot) return `<circle r="16" fill="${shirt.body}" stroke="${shirt.hoop ?? shirt.edge}" stroke-width="5"/>`;
  return `<path d="${sleeves}" fill="${shirt.sleeve}"/><path d="${torso}" fill="${shirt.body}"/>
    ${shirt.hoop ? `<path d="M-14.9-9.4H14.9L14.5-5.2H-14.5ZM-14.4 11.8H14.4V15.6H-14.4Z" fill="${shirt.hoop}"/>` : ""}
    <path d="M-8.4-20Q0-14.4 8.4-20 6-12.6 0-12.4T-8.4-20Z" fill="${shirt.sleeve}"/>
    <path d="M14.4 17.6Q0 20.8-14.4 17.6V13Q2 16 8.4-16.6L16.2-16.8 14.4-4Z" fill="#04100b" opacity=".12"/>
    <path d="M-15.4-15.6L-22.8-5.2M-13-5V15" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".36" fill="none"/>
    <path d="${outline}" fill="none" stroke="${shirt.edge}" stroke-width="1.35" stroke-linejoin="round"/>
    ${numeral(number, shirt.ink, shirt.hoop ? 9 : 7.4, shirt.hoop ? numberSize(number) * 0.9 : undefined)}${nameTag(name, 24, style)}`;
}

function equipment(piece: CoachPiece, style: FigureStyle): string {
  const tone = piece.tone ? coachTones[piece.tone] : undefined;
  const flat = style.look !== "field";
  const ink = flat ? (style.dark ? "#17232d" : "#f2f6f1") : "#0c1814";
  const body = (fallback: string) => (flat ? "none" : (tone?.body ?? fallback));
  const line = tone && flat ? tone[style.dark ? "ink" : "bright"] : ink;
  const cone = (x: number) =>
    flat
      ? `<path d="M${x} -9L${x + 9} 8H${x - 9}Z" fill="none" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/>`
      : `<g transform="translate(${x} 0)">${contact(style, 3, 7, 15, 6)}<path d="M-11.4 4.6C-8 .4-5.2-5.6-3.7-7.6H3.7C5.2-5.6 8 .4 11.4 4.6A11.4 4.8 0 0 1-11.4 4.6Z" fill="${tone?.body ?? "#ff7a1f"}" stroke="#7a2f05" stroke-width="1"/>
        <path d="M-6.6 0Q0 2.6 6.6 0" stroke="#fff" stroke-width="2" fill="none" opacity=".85"/><ellipse cy="-7.6" rx="3.7" ry="1.6" fill="#5c2205"/><path d="M-8.6 3Q-6.4.2-4.6-4" stroke="#fff" stroke-width="1.2" opacity=".55" fill="none" stroke-linecap="round"/></g>`;
  switch (piece.kind) {
    case "cone":
      return cone(0);
    case "gate":
      return `<path d="M-13 2H13" stroke="${flat ? line : "#fff"}" stroke-width="1.8" stroke-dasharray="4 4" opacity=".8"/>${cone(-20)}${cone(20)}`;
    case "pad":
      return `${contact(style, 3, 13, 28, 8)}<rect x="-24" y="-11" width="48" height="22" rx="10" fill="${body("#e5533d")}" stroke="${line}" stroke-width="1.4"/><path d="M-12-10.4V10.4M12-10.4V10.4" stroke="${flat ? line : "#fff"}" stroke-width="3" opacity=".75"/>${flat ? "" : '<path d="M-17-7H17" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>'}`;
    case "flag":
      return `${contact(style, 4, 14, 13, 5)}<path d="M-6 14V-20" stroke="${flat ? line : "#f3f6f4"}" stroke-width="2.6" stroke-linecap="round"/><path d="M-5-19Q4-23 15-17Q10-13 14-6Q4-11-5-7Z" fill="${body("#8a5cf0")}" stroke="${line}" stroke-width="1.1" stroke-linejoin="round"/>`;
    case "goal":
      return `${contact(style, 4, 13, 28, 8)}<path d="M-23 10V-10H23V10" fill="${flat ? "none" : "#ffffff22"}"/><path d="M-16-10l3 16M-8-10l1.5 16M0-10V6M8-10L6.5 6M16-10L13 6M-23-3H23M-21 3H21" stroke="${flat ? line : "#fff"}" stroke-width=".9" opacity=".6"/><path d="M-23 11V-11H23V11" fill="none" stroke="${flat ? line : "#fff"}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>${flat ? "" : `<path d="M-24.7 12V-12.7H24.7V12" fill="none" stroke="${tone?.body ?? "#0c1814"}" stroke-opacity=".7" stroke-width="1"/>`}`;
    case "mannequin":
      return `${contact(style, 3, 17, 16, 6)}<path d="M-1.4 8V17M-8 17.5H8" stroke="${flat ? line : "#d5dcd8"}" stroke-width="2.6" stroke-linecap="round"/><path d="M0-22a5.6 5.6 0 0 1 4.2 9.2C10.5-11 13-7 13 0V9H-13V0C-13-7-10.5-11-4.2-12.8A5.6 5.6 0 0 1 0-22Z" fill="${body("#f2c230")}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round"/>`;
    case "bumper":
      return `${contact(style, 3, 11, 27, 7)}<rect x="-24" y="-8" width="48" height="16" rx="5" fill="${body("#2f7fe0")}" stroke="${line}" stroke-width="1.3"/><path d="M-12-8V8M0-8V8M12-8V8" stroke="${flat ? line : "#fff"}" stroke-width="1.4" opacity=".7"/>`;
    case "basket":
      return `${contact(style, 3, 15, 17, 6)}<path d="M-19-14H19" stroke="${flat ? line : "#fff"}" stroke-width="4" stroke-linecap="round"/><path d="M-9-4L-5.5 11H5.5L9-4M-4-3L2 11M4-3L-2 11" fill="none" stroke="${flat ? line : "#fff"}" stroke-width="1.2" opacity=".85"/><ellipse cy="-5" rx="11" ry="4.4" fill="none" stroke="${flat ? line : (tone?.body ?? "#e8541e")}" stroke-width="2.8"/>`;
    case "screen":
      return `<path d="M-17-5H17M0-5V15" fill="none" stroke="${flat ? line : "#0c1814"}" stroke-opacity="${flat ? 1 : 0.5}" stroke-width="7.5" stroke-linecap="round"/><path d="M-17-5H17M0-5V15" fill="none" stroke="${flat ? line : (tone?.body ?? "#fff")}" stroke-width="5" stroke-linecap="round"/>`;
    case "net":
      return `${contact(style, 3, 14, 28, 6)}<path d="M-23-8H23V6H-23Z" fill="${flat ? "none" : "#0c18144d"}"/><path d="M-16-8V6M-8-8V6M0-8V6M8-8V6M16-8V6M-23-1H23" stroke="${flat ? line : "#fff"}" stroke-width=".9" opacity=".6"/><path d="M-23 13V-10M23 13V-10" stroke="${flat ? line : "#dfe6e2"}" stroke-width="3" stroke-linecap="round"/><path d="M-23-8.5H23" stroke="${flat ? line : (tone?.body ?? "#fff")}" stroke-width="3"/>`;
    case "target":
      return `<circle r="17" fill="${flat ? "none" : "#fff"}" fill-opacity=".9" stroke="${line}" stroke-width="1.2"/><circle r="11.5" fill="none" stroke="${flat ? line : (tone?.body ?? "#e5533d")}" stroke-width="4.6"/><circle r="4" fill="${flat ? line : (tone?.body ?? "#e5533d")}"/>`;
    default:
      return "";
  }
}

function marker(piece: CoachPiece, style: FigureStyle) {
  const word = piece.label.trim() || standardName(piece.kind, style.sport, style.locale);
  const width = textWidth(word, 13.5) + 22;
  const flat = style.look !== "field";
  const dot = piece.tone ? coachTones[piece.tone].bright : "#ffe66b";
  return `<circle r="4.6" fill="${flat ? (style.dark ? "#17232d" : "#f2f6f1") : dot}" stroke="#0a1512" stroke-width="1.4"/>
    <path d="M-4.6-7.5L0-3 4.6-7.5Z" fill="#0a1512" fill-opacity="${flat && !style.dark ? 0 : 0.88}"/>
    <rect x="${n(-width / 2)}" y="-31" width="${n(width)}" height="24" rx="8" fill="${flat && !style.dark ? "none" : "#0a1512"}" fill-opacity=".88"${flat && !style.dark ? ' stroke="#f2f6f1" stroke-width="1.6"' : ""}/>
    <text y="-14.2" text-anchor="middle" fill="#fff" font-size="13.5" font-weight="700">${escapeCoachText(word)}</text>`;
}

/** Hit area in picture units before scaling; fingers get more room on the stage. */
export const figureRadius = (kind: CoachKind) =>
  kind === "ball" ? 17 : kind === "cone" ? 18 : isPlayerKind(kind) ? 25 : 27;

/** From the middle of a figure down to where it touches the ground; board.module.css has the same numbers as --foot. */
export function figureFoot(kind: CoachKind) {
  if (isPlayerKind(kind)) return 19;
  const feet: Partial<Record<CoachKind, number>> = {
    ball: 6,
    cone: 7,
    gate: 7,
    pad: 11,
    bumper: 9,
    flag: 14,
    goal: 12,
    net: 13,
    basket: 15,
    mannequin: 17,
  };
  return feet[kind] ?? 0;
}

/** The upright part of a figure, standing on its point. */
export function drawFigure(
  piece: CoachPiece,
  style: FigureStyle,
  view: CoachView,
  pose?: Pose,
  beside: readonly [number, number] = [0, 0],
) {
  const size = n(view.figure);
  const turn = view.turned ? -90 : 0;
  const upright = (content: string) => `<g class="cf" transform="scale(${size})">${content}</g>`;
  if (isPlayerKind(piece.kind))
    return (
      `<g class="cf-ground" transform="scale(${size})">${contact(style, 3, 19, 21, 7.4)}</g>` +
      upright(player(piece, style, dotted(view)))
    );
  if (piece.kind === "ball") {
    const fill = piece.tone ? coachTones[piece.tone].body : undefined;
    const flat = style.look !== "field";
    const ball = flat
      ? plainBall(style.sport, pieceInk(piece, style), flatGround(style))
      : sportBall(style.sport, fill);
    const [x, y] = beside.map(n);
    const spin = style.sport === "rugby" || style.sport === "american-football" ? " rotate(-32)" : "";
    return `<g class="cf-ground" transform="scale(${size})"><g data-motion-shadow="" opacity="${pose?.shadow ?? 0.48}" transform="${pose?.ground ?? `translate(${n(1 + x)} ${n(4 + y)})`}">${contact(style, 1.5, 4.5, 13, 6)}</g></g>${upright(`<g data-motion-ball="" transform="${pose?.ball ?? `translate(${x} ${y})${spin}`}">${ball}</g>`)}`;
  }
  if (sportStandard[piece.kind]) return upright(marker(piece, style));
  if (piece.kind === "label") {
    const ink = pieceInk(piece, style);
    const light = hexToOklch(ink).l > 0.6;
    return upright(
      `<text text-anchor="middle" y="6" fill="${ink}" stroke="${light ? "#06120d" : "#ffffff"}" stroke-opacity="${style.look === "field" ? 0.55 : 0}" stroke-width="4" paint-order="stroke" font-size="18" font-weight="700">${escapeCoachText(piece.label) || "…"}</text>`,
    );
  }
  const caption = piece.label ? (piece.kind === "cone" ? "" : nameTag(piece.label, 18, style)) : "";
  return upright(
    `<g transform="rotate(${turn})"><g data-motion-gear="" transform="${pose?.gear ?? `rotate(${n(piece.angle ?? 0)})`}"><g transform="rotate(${-turn})">${equipment(piece, style)}</g></g></g>${caption}`,
  );
}

/** Zones and rings lie on the ground. `corner` is the opposite corner relative to the start, in picture units. */
export function drawArea(piece: CoachPiece, style: FigureStyle, view: CoachView, selected: boolean) {
  const corner = applyLinear(view.board, piece.width ?? 150, piece.height ?? 90);
  const [x, y] = [Math.min(0, corner.x), Math.min(0, corner.y)];
  const [width, height] = [Math.abs(corner.x), Math.abs(corner.y)];
  const ink = pieceInk(piece, style);
  const flat = style.look !== "field";
  const shape =
    piece.kind === "ring"
      ? `<ellipse cx="${n(x + width / 2)}" cy="${n(y + height / 2)}" rx="${n(width / 2)}" ry="${n(height / 2)}"`
      : `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${n(Math.min(14, width / 6, height / 6))}"`;
  const size = 13.5 * Math.min(1.25, Math.max(0.85, view.figure));
  const text = piece.label.trim();
  const label = text
    ? `<text x="${n(x + width / 2)}" y="${n(y + Math.min(height / 2 + size * 0.35, size * 1.7))}" text-anchor="middle" fill="${ink}" stroke="${style.dark ? "#fff" : "#06120d"}" stroke-opacity="${flat ? 0 : 0.5}" stroke-width="3.4" paint-order="stroke" font-size="${n(size)}" font-weight="700">${escapeCoachText(text)}</text>`
    : "";
  return `${shape} fill="${ink}" fill-opacity="${flat ? 0.08 : style.dark ? 0.14 : 0.2}" stroke="${ink}" stroke-opacity="${selected ? 1 : 0.88}" stroke-width="${selected ? 2.6 : 1.8}"${piece.kind === "ring" || flat ? ' stroke-dasharray="7 6"' : ""}/>${label}`;
}

type Curve = { end: Point; control: Point };
/** The stored bend is measured across the straight line between start and end, in board units. */
export function routeCurve(piece: CoachPiece, view: CoachView): Curve {
  const dx = (piece.x2 ?? (piece.x > 850 ? piece.x - 100 : piece.x + 100)) - piece.x;
  const dy = (piece.y2 ?? piece.y) - piece.y;
  const length = Math.hypot(dx, dy) || 1;
  const curve = piece.curve ?? 0;
  return {
    end: applyLinear(view.board, dx, dy),
    control: applyLinear(view.board, dx / 2 - (dy / length) * curve, dy / 2 + (dx / length) * curve),
  };
}
export const curvePoint = ({ end, control }: Curve, t: number): Point => ({
  x: 2 * (1 - t) * t * control.x + t * t * end.x,
  y: 2 * (1 - t) * t * control.y + t * t * end.y,
});

/**
 * An arrow as on television: it starts thin at the player and grows towards its head. Solid is a run, dashes are a
 * pass, a double line is a shot. Everything is one filled shape, so it stays crisp at any size.
 */
export function routeShape(kind: CoachKind, curve: Curve, size: number) {
  const steps = 40;
  const samples = Array.from({ length: steps + 1 }, (_, index) => ({ ...curvePoint(curve, index / steps), at: 0 }));
  for (let index = 1; index <= steps; index++)
    samples[index].at =
      samples[index - 1].at +
      Math.hypot(samples[index].x - samples[index - 1].x, samples[index].y - samples[index - 1].y);
  const total = samples[steps].at || 1;
  const along = (distance: number) => {
    const goal = Math.max(0, Math.min(total, distance));
    let index = 1;
    while (index < steps && samples[index].at < goal) index++;
    const [from, to] = [samples[index - 1], samples[index]];
    const share = to.at > from.at ? (goal - from.at) / (to.at - from.at) : 0;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const length = Math.hypot(dx, dy) || 1;
    return { x: from.x + dx * share, y: from.y + dy * share, nx: -dy / length, ny: dx / length };
  };
  const plain = kind === "line";
  const head = plain ? 0 : Math.min(17 * size, total * 0.5);
  const body = total - head * 0.72;
  const half = (distance: number) =>
    (plain ? 1.5 : 0.8 + 1.35 * Math.min(1, distance / Math.min(total, 260 * size))) * size;
  const ribbon = (from: number, to: number, beside = 0, share = 1) => {
    const count = Math.max(2, Math.ceil((to - from) / (14 * size)));
    const [there, back]: [string[], string[]] = [[], []];
    for (let index = 0; index <= count; index++) {
      const distance = from + ((to - from) * index) / count;
      const point = along(distance);
      const width = half(distance) * share;
      const [left, right] = [beside + width, beside - width];
      there.push(`${n(point.x + point.nx * left)} ${n(point.y + point.ny * left)}`);
      back.unshift(`${n(point.x + point.nx * right)} ${n(point.y + point.ny * right)}`);
    }
    return `M${there.join("L")}L${back.join("L")}Z`;
  };
  let path = "";
  if (kind === "run") path = ribbon(0, body);
  else if (kind === "kick") path = ribbon(0, body, 2.9 * size, 0.62) + ribbon(0, body, -2.9 * size, 0.62);
  else {
    // Whole dashes only: the pattern is stretched to end right before the head.
    const [dash, gap] = plain ? [14 * size, 8 * size] : [12 * size, 7.5 * size];
    const count = Math.max(1, Math.round((body + gap) / (dash + gap)));
    const pitch = (body + gap) / count;
    for (let index = 0; index < count; index++)
      path += ribbon(index * pitch, Math.max(index * pitch + 1, (index + 1) * pitch - gap));
  }
  if (!plain) {
    const tip = along(total);
    const neck = along(total - head);
    const notch = along(total - head * 0.72);
    const wide = 6.6 * size * Math.min(1, head / (17 * size));
    path += `M${n(tip.x)} ${n(tip.y)}L${n(neck.x + neck.nx * wide)} ${n(neck.y + neck.ny * wide)}L${n(notch.x)} ${n(notch.y)}L${n(neck.x - neck.nx * wide)} ${n(neck.y - neck.ny * wide)}Z`;
  }
  return path;
}

export function drawRoute(piece: CoachPiece, style: FigureStyle, view: CoachView, rival: boolean, quiet: boolean) {
  const curve = routeCurve(piece, view);
  const size = Math.max(dotted(view) ? 0.46 : 0.72, view.figure);
  const ink = pieceInk(piece, style, rival);
  const shape = routeShape(piece.kind, curve, size);
  // A long line carries its name at one end, where fewer figures stand.
  const middle = curvePoint(curve, piece.kind === "line" ? 0.08 : 0.5);
  const label = piece.label
    ? `<text x="${n(middle.x)}" y="${n(middle.y - 13)}" text-anchor="middle" fill="${ink}" stroke="${style.dark ? "#fff" : "#06120d"}" stroke-opacity=".6" stroke-width="3.6" paint-order="stroke" font-size="${n(14 * Math.min(1.2, size))}" font-weight="700">${escapeCoachText(piece.label)}</text>`
    : "";
  const shadow =
    style.look === "field" && !style.dark
      ? `<path d="${shape}" transform="translate(1 2)" fill="#03100a" opacity=".34"/>`
      : "";
  return `<path data-route-hit="" d="M0 0Q${n(curve.control.x)} ${n(curve.control.y)} ${n(curve.end.x)} ${n(curve.end.y)}" fill="none" stroke="#000" stroke-opacity="0" stroke-width="24" pointer-events="stroke"/>
    <g class="cr"${quiet ? ' opacity=".6"' : ""}>${shadow}<path d="${shape}" fill="${ink}"/></g>${label}`;
}
