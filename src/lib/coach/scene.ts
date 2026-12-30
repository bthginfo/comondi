import { coachFieldLayout } from "./field-layout";
import {
  coachTones,
  drawArea,
  drawFigure,
  drawRoute,
  escapeCoachText,
  figureDefs,
  isAreaKind,
  isArrowKind,
  isPlayerKind,
  pieceInk,
  routeKinds,
  type FigureStyle,
  type Pose,
} from "./figures";
import { coachKit, type CoachBrand, type CoachKit } from "./kit";
import { frameAt, frameTimes, type CoachLocale, type CoachPiece, type CoachPlay } from "./model";
import { coachMotionProgress, coachTracks, sampleCoachPieces, sampleCoachTrack, type CoachTrack } from "./motion";
import { besideCarrier, describeCoachTrack, viewTracks } from "./motion-dom";
import { coachSport, sportName } from "./sports";
import { coachGround, darkInk, drawFloor, type CoachLook } from "./surface";
import { applyMatrix, coachView, type CoachView, type Inset } from "./view";

export { escapeCoachText };

export interface BoardOptions {
  frameIndex?: number;
  selectedId?: string | null;
  routes?: boolean;
  variant?: "edit" | "play";
  locale?: CoachLocale;
  sceneKey?: string;
  /** Camera; left out: the whole field in a picture of 1000 × 620 units. */
  view?: CoachView;
  look?: CoachLook;
  /** Colours of the website for shirts and painted areas. */
  brand?: CoachBrand;
  kit?: CoachKit;
  /** Names below the shirts. On by default. */
  names?: boolean;
  /** Texture, reflections and lettering; small pictures do without. */
  detail?: boolean;
  /** Address of a texture tile, see coach-texture.ts. */
  texture?: string;
  /** Tangent of the tilt of the stand view. */
  lift?: number;
  /** Ground beyond the picture, for the view from the stand. */
  bleed?: Inset;
}

const n = (value: number) => Math.round(value * 100) / 100;
const matrixText = (matrix: readonly number[]) => matrix.map(value => Math.round(value * 1e4) / 1e4).join(" ");

export function sceneId(value: string) {
  let hash = 0;
  for (const letter of value) hash = (hash * 31 + letter.charCodeAt(0)) | 0;
  return "coach-" + (hash >>> 0).toString(36);
}
export function coachBoardLabel(play: CoachPlay, locale: CoachLocale) {
  return sportName(coachSport(play), locale) + (locale === "de" ? ", Taktiktafel" : ", tactics board");
}

function setting(play: CoachPlay, options: BoardOptions) {
  const sport = coachSport(play);
  const look = options.look ?? "field";
  const view = options.view ?? coachView(play);
  const ground = coachGround(sport, play.pitch, look);
  const locale = options.locale ?? play.locale;
  const index = options.frameIndex;
  const key = sceneId(
    options.sceneKey ??
      [sport, play.title, index, play.pitch, options.variant, look, view.turned, view.width].join(":"),
  );
  const style: FigureStyle = {
    sport,
    look,
    kit: options.kit ?? coachKit(options.brand, ground.base),
    locale,
    dark: darkInk(sport, play.pitch, look),
    names: options.names !== false,
    key,
  };
  return { sport, look, view, locale, style, key };
}

const svg = (view: CoachView, attributes: string, label: string, content: string, bleed?: Inset) =>
  `<svg ${attributes} xmlns="http://www.w3.org/2000/svg" viewBox="${bleed ? `${n(-bleed.left)} ${n(-bleed.top)} ${n(view.width + bleed.left + bleed.right)} ${n(view.height + bleed.top + bleed.bottom)}` : `0 0 ${n(view.width)} ${n(view.height)}`}" preserveAspectRatio="xMidYMid slice" ${label ? `role="img" aria-label="${escapeCoachText(label)}"` : 'aria-hidden="true"'} font-family="var(--coach-font, 'CMS UI'), system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif">${content}</svg>`;

function floor(play: CoachPlay, options: BoardOptions, { sport, look, view, key }: ReturnType<typeof setting>) {
  return drawFloor(sport, play.pitch, view, {
    key,
    look,
    detail: options.detail ?? true,
    lift: options.lift ?? 0,
    texture: options.texture,
    bleed: options.bleed,
    club: options.brand?.primary,
  });
}

/** Ground, lines and goals alone. The stage keeps them in a layer of their own and never redraws them while playing. */
export function renderCoachFloor(play: CoachPlay, options: BoardOptions = {}): string {
  const scene = setting(play, options);
  return svg(scene.view, 'data-coach-floor=""', "", floor(play, options, scene), options.bleed);
}

function motionLayer(
  tracks: CoachTrack[],
  poses: Map<string, Pose>,
  pieces: CoachPiece[],
  style: FigureStyle,
  view: CoachView,
) {
  const inks = new Map(
    pieces.map(piece => [
      piece.id,
      piece.tone
        ? coachTones[piece.tone][style.dark ? "ink" : "bright"]
        : pieceInk({ ...piece, kind: piece.kind === "ball" ? "pass" : "run" }, style, piece.kind === "defence"),
    ]),
  );
  const marks = tracks
    .map(track => {
      const pose = poses.get(track.id)!;
      const flight = track.mode === "kick" || track.mode === "pass";
      if (track.mode !== "runner" && !flight) return "";
      const id = escapeCoachText(track.id);
      const ink = inks.get(track.id);
      const goal = applyMatrix(view.board, track.toX, track.toY);
      const size = view.figure;
      return `<path data-motion-trail="${id}" d="${pose.trail}" opacity="${pose.opacity}" fill="none" stroke="${ink}" stroke-width="${n((flight ? 8 : 15) * size)}" stroke-linecap="round" stroke-linejoin="round"/>
      <path data-motion-tip="${id}" d="${pose.tail}" opacity="${pose.tipOpacity}" fill="none" stroke="${ink}" stroke-width="${n((flight ? 3.6 : 4) * size)}" stroke-linecap="round" stroke-linejoin="round"/>
      ${flight ? `<ellipse data-motion-landing="${id}" cx="${n(goal.x)}" cy="${n(goal.y)}" rx="${n(17 * size)}" ry="${n(13 * size)}" fill="none" stroke="${ink}" stroke-width="2" stroke-dasharray="4 5" opacity="${pose.landing}"/>` : ""}`;
    })
    .join("");
  return marks ? `<g data-motion-layer="" pointer-events="none" aria-hidden="true">${marks}</g>` : "";
}

/** An opponent's run keeps an opponent's colour. */
function rivalStart(route: CoachPiece, pieces: CoachPiece[]) {
  let nearest = 70;
  let rival = false;
  for (const piece of pieces) {
    if (!isPlayerKind(piece.kind)) continue;
    const gap = Math.hypot(piece.x - route.x, piece.y - route.y);
    if (gap >= nearest) continue;
    nearest = gap;
    rival = piece.kind === "defence";
  }
  return rival;
}

interface Placed {
  pose?: Pose;
  selected?: boolean;
  /** Arrows step back while the figures move. */
  quiet?: boolean;
}
function drawPiece(
  piece: CoachPiece,
  pieces: CoachPiece[],
  { view, style }: Pick<ReturnType<typeof setting>, "view" | "style">,
  { pose, selected = false, quiet = false }: Placed = {},
) {
  if (isAreaKind(piece.kind)) return drawArea(piece, style, view, selected);
  if (isArrowKind(piece.kind))
    return drawRoute(piece, style, view, rivalStart(piece, pieces), quiet && routeKinds.has(piece.kind));
  const beside = piece.kind === "ball" && !pose ? besideCarrier(piece, pieces, view) : undefined;
  return drawFigure(piece, style, view, pose, beside);
}

/** One piece of a phase as it is drawn inside its group: while a finger moves it, nothing else is drawn again. */
export function renderCoachPiece(play: CoachPlay, piece: CoachPiece, pieces: CoachPiece[], options: BoardOptions = {}) {
  return drawPiece(piece, pieces, setting(play, options), { selected: piece.id === options.selectedId });
}

function figures(play: CoachPlay, time: number, options: BoardOptions, { view, style }: ReturnType<typeof setting>) {
  const index = options.frameIndex ?? frameAt(play, time);
  const frame = play.frames[index];
  const playing = options.variant === "play";
  const tracks = playing ? viewTracks(coachTracks(play, index), view, play, index) : [];
  const progress =
    playing && frame && options.frameIndex === undefined
      ? coachMotionProgress(time, frameTimes(play)[index], frame.hold ?? 0, frame.seconds)
      : 0;
  const poses = new Map(tracks.map(track => [track.id, describeCoachTrack(track, progress, sampleCoachTrack)]));
  const pieces = playing || options.frameIndex !== undefined ? (frame?.items ?? []) : sampleCoachPieces(play, time);
  const inverse = matrixText([view.inverse[0], view.inverse[1], view.inverse[2], view.inverse[3], 0, 0]);

  const draw = (piece: CoachPiece) => {
    const pose = poses.get(piece.id);
    const selected = piece.id === options.selectedId;
    const content = drawPiece(piece, pieces, { view, style }, { pose, selected, quiet: playing });
    return `<g data-piece-id="${escapeCoachText(piece.id)}" data-kind="${piece.kind}"${selected ? ' data-selected=""' : ""} transform="${pose?.transform ?? `translate(${n(piece.x)} ${n(piece.y)})`}"><g transform="matrix(${inverse})">${content}</g></g>`;
  };
  // What stands nearer to the viewer covers what is behind it; the ball stays on top.
  const depth = (piece: CoachPiece) => applyMatrix(view.board, piece.x, piece.y).y;
  const areas = pieces.filter(piece => isAreaKind(piece.kind));
  const routes = pieces.filter(
    piece =>
      piece.kind === "line" ||
      (routeKinds.has(piece.kind) && (options.routes !== false || piece.id === options.selectedId)),
  );
  const standing = pieces
    .filter(piece => !isAreaKind(piece.kind) && !isArrowKind(piece.kind))
    .sort((a, b) => Number(a.kind === "ball") - Number(b.kind === "ball") || depth(a) - depth(b));
  const layer = (items: CoachPiece[], name: string) =>
    items.length
      ? `<g data-coach-layer="${name}" transform="matrix(${matrixText(view.board)})">${items.map(draw).join("")}</g>`
      : "";
  return `<defs>${figureDefs(style.key)}</defs>${layer(areas, "areas")}${layer(routes, "routes")}${options.routes !== false && playing ? motionLayer(tracks, poses, pieces, style, view) : ""}${layer(standing, "figures")}`;
}

/** Figures, arrows and zones on a transparent ground. */
export function renderCoachPieces(play: CoachPlay, time = 0, options: BoardOptions = {}): string {
  const scene = setting(play, options);
  return svg(
    scene.view,
    `data-coach-pitch="" data-sport="${scene.sport}"`,
    coachBoardLabel(play, scene.locale),
    figures(play, time, options, scene),
  );
}

export function renderCoachBoard(play: CoachPlay, time = 0, options: BoardOptions = {}): string {
  const scene = setting(play, options);
  return svg(
    scene.view,
    `data-coach-pitch="" data-sport="${scene.sport}"`,
    coachBoardLabel(play, scene.locale),
    floor(play, options, scene) + figures(play, time, options, scene),
  );
}

export const fieldOf = (play: CoachPlay) =>
  play.pitch === "whiteboard" ? null : coachFieldLayout(coachSport(play), play.pitch);
