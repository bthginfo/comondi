import { coachMotionProgress, coachTracks, sampleCoachTrack, type CoachTrack } from "./motion";
import { frameAt, frameTimes, type CoachPiece, type CoachPlay } from "./model";
import { applyLinear, type CoachView } from "./view";

type Sampler = typeof sampleCoachTrack;

/** A ball at a player's feet is drawn beside the shirt, where it covers no number. In units of a figure. */
export function besideCarrier(ball: CoachPiece, items: CoachPiece[], view: CoachView): readonly [number, number] {
  const reach = 23 * view.figure;
  const players = items
    .filter(piece => piece.kind === "attack" || piece.kind === "defence")
    .map(piece => applyLinear(view.board, piece.x - ball.x, piece.y - ball.y));
  const near = [...players].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  const distance = near ? Math.hypot(near.x, near.y) : reach;
  if (!near || distance >= reach) return [0, 0];
  const start = distance > 6 * view.figure ? Math.atan2(-near.y, -near.x) : 0.6;
  let best: readonly [number, number] = [0, 0];
  let room = -1;
  // The side it already lies on, or the nearest one where nobody else stands.
  for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
    const x = near.x + Math.cos(start + turn) * reach;
    const y = near.y + Math.sin(start + turn) * reach;
    const free = Math.min(
      reach,
      ...players.filter(player => player !== near).map(player => Math.hypot(player.x - x, player.y - y)),
    );
    if (free <= room + 0.5) continue;
    room = free;
    best = [x / view.figure, y / view.figure];
  }
  return best;
}

/** Tracks run in board units; trails are drawn in the picture, where up is up. */
export function viewTracks(tracks: CoachTrack[], view: CoachView, play: CoachPlay, index: number): CoachTrack[] {
  const round = (value: number) => Math.round(value * 1e4) / 1e4;
  const rest = (step: number, id: string) => {
    const items = play.frames[step]?.items ?? [];
    const ball = items.find(item => item.id === id);
    return ball ? besideCarrier(ball, items, view).map(round) : [0, 0];
  };
  return tracks.map(track => ({
    ...track,
    view: view.board.map(round),
    size: round(view.figure * (view.rise ?? 1)),
    ...(track.kind === "ball" && {
      rest: [...rest(index, track.id), ...rest(index + 1, track.id)] as unknown as [number, number, number, number],
    }),
  }));
}

/** Shared by live SVG playback and the standalone HTML file. */
export function describeCoachTrack(track: CoachTrack, progress: number, sample: Sampler, effects = true) {
  const pose = sample(track, progress);
  const format = {
    number(value: number) {
      return Math.round(value * 100) / 100;
    },
    // Trails lie in the picture: board units go through the camera, and height is always up.
    place(x: number, y: number, altitude: number) {
      const view = track.view;
      const across = view ? view[0] * x + view[2] * y + view[4] : x;
      const down = view ? view[1] * x + view[3] * y + view[5] : y;
      return format.number(across) + " " + format.number(down - altitude * (track.size ?? 1));
    },
  };
  const rest = track.rest ?? [0, 0, 0, 0];
  const besideX = rest[0] + (rest[2] - rest[0]) * progress;
  const besideY = rest[1] + (rest[3] - rest[1]) * progress;
  const airborne = track.mode === "pass" || track.mode === "kick";
  const showTrail = effects && progress > 0.02 && progress < 1 && (airborne || track.mode === "runner");
  const tailSpan = airborne ? 0.28 : 0.18;
  let trail = "";
  let tail = "";
  if (showTrail) {
    for (let index = 0; index <= 5; index++) {
      const past = sample(track, Math.max(0, progress - tailSpan * (1 - index / 5)));
      const point = format.place(past.x, past.y, past.altitude);
      trail += (index === 0 ? "M" : "L") + point;
      if (index >= 3) tail += (index === 3 ? "M" : "L") + point;
    }
  }
  const glow = showTrail ? Math.sin(Math.PI * progress) ** 0.7 : 0;
  return {
    transform: "translate(" + format.number(pose.x) + " " + format.number(pose.y) + ")",
    gear: "rotate(" + format.number(pose.angle) + ")",
    ball:
      "translate(" +
      format.number(besideX) +
      " " +
      format.number(besideY - pose.altitude) +
      ") rotate(" +
      format.number(pose.rotation) +
      ") scale(" +
      format.number(1 + pose.altitude / 225) +
      ")",
    shadow: format.number(Math.max(0.16, 0.48 - pose.altitude / 200)),
    ground:
      "translate(" +
      format.number(1 + besideX) +
      " " +
      format.number(4 + besideY) +
      ") scale(" +
      format.number(1 + pose.altitude / 185) +
      ")",
    trail,
    tail,
    opacity: format.number(glow * (airborne ? 0.48 : 0.24)),
    tipOpacity: format.number(glow * (airborne ? 0.92 : 0.52)),
    landing: airborne ? format.number(glow * 0.42) : 0,
  };
}

interface TrackNodes {
  track: CoachTrack;
  token: Element;
  gear: Element | null;
  ball: Element | null;
  shadow: Element | null;
  trail: Element | undefined;
  tail: Element | undefined;
  landing: Element | undefined;
}

export function bindCoachTracks(svg: ParentNode, tracks: CoachTrack[]): TrackNodes[] {
  const [tokens, trails, tails, landings] = [
    "data-piece-id",
    "data-motion-trail",
    "data-motion-tip",
    "data-motion-landing",
  ].map(
    attribute =>
      new Map(
        Array.from(svg.querySelectorAll("[" + attribute + "]"), element => [element.getAttribute(attribute), element]),
      ),
  );

  return tracks.flatMap(track => {
    const token = tokens.get(track.id);
    return token
      ? [
          {
            track,
            token,
            gear: token.querySelector("[data-motion-gear]"),
            ball: token.querySelector("[data-motion-ball]"),
            shadow: token.querySelector("[data-motion-shadow]"),
            trail: trails.get(track.id),
            tail: tails.get(track.id),
            landing: landings.get(track.id),
          },
        ]
      : [];
  });
}

/** No per-frame SVG parsing or re-creation of hit targets. */
export function paintCoachTracks(
  nodes: TrackNodes[],
  progress: number,
  sample: Sampler,
  describe: typeof describeCoachTrack,
  effects: boolean,
) {
  for (const { track, token, gear, ball, shadow, trail, tail, landing } of nodes) {
    const pose = describe(track, progress, sample, effects);
    token.setAttribute("transform", pose.transform);
    gear?.setAttribute("transform", pose.gear);
    ball?.setAttribute("transform", pose.ball);
    shadow?.setAttribute("opacity", String(pose.shadow));
    shadow?.setAttribute("transform", pose.ground);
    trail?.setAttribute("d", pose.trail);
    trail?.setAttribute("opacity", String(pose.opacity));
    tail?.setAttribute("d", pose.tail);
    tail?.setAttribute("opacity", String(pose.tipOpacity));
    landing?.setAttribute("opacity", String(pose.landing));
  }
}

const bindings = new WeakMap<
  SVGSVGElement,
  { play: CoachPlay; view?: CoachView; phase: number; start: number; nodes: TrackNodes[] }
>();

export function paintCoachBoard(container: ParentNode, play: CoachPlay, time: number, view?: CoachView) {
  const svg = container.querySelector<SVGSVGElement>("svg[data-coach-pitch]");
  if (!svg) return;
  const phase = frameAt(play, time);
  const frame = play.frames[phase];
  if (!frame) return;
  let cached = bindings.get(svg);
  if (!cached || cached.play !== play || cached.phase !== phase || cached.view !== view) {
    const tracks = coachTracks(play, phase);
    cached = {
      play,
      view,
      phase,
      start: frameTimes(play)[phase],
      nodes: bindCoachTracks(svg, view ? viewTracks(tracks, view, play, phase) : tracks),
    };
    bindings.set(svg, cached);
  }
  const progress = coachMotionProgress(time, cached.start, frame.hold ?? 0, frame.seconds);
  const effects = typeof matchMedia === "undefined" || !matchMedia("(prefers-reduced-motion: reduce)").matches;
  paintCoachTracks(cached.nodes, progress, sampleCoachTrack, describeCoachTrack, effects);
}
