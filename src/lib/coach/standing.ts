import { applyMatrix, type CoachView } from "./view";
import type { CoachSport } from "./sports";

/**
 * Goals, nets, posts and boards. They stand on the field: seen from above they are drawn flat, from the stand every
 * height moves its point up the picture by `lift` (the tangent of the tilt), so the same drawing serves both views.
 */
type Vec = readonly [number, number];
type Ink = { frame: string; under: string; net: string; ground: string; shadow: number };

const n = (value: number) => Math.round(value * 10) / 10;
const at = ([x, y]: Vec) => n(x) + " " + n(y);
const line = (...points: Vec[]) => "M" + points.map(at).join("L");
const between = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Threads of a net between four corners. */
function mesh(a: Vec, b: Vec, c: Vec, d: Vec, across: number, down: number) {
  let path = "";
  for (let i = 1; i < across; i++) path += line(between(a, b, i / across), between(d, c, i / across));
  for (let i = 1; i < down; i++) path += line(between(a, d, i / down), between(b, c, i / down));
  return path;
}

const looks = {
  field: { frame: "#ffffff", under: "#0b1914", net: "#ffffff", ground: "#06120d", shadow: 0.24 },
  board: { frame: "#eef3ee", under: "#0b1412", net: "#eef3ee", ground: "#000", shadow: 0 },
  paper: { frame: "#1f2a2e", under: "#ffffff", net: "#1f2a2e", ground: "#000", shadow: 0 },
} satisfies Record<string, Ink>;

export function drawStanding(
  sport: CoachSport,
  view: CoachView,
  look: keyof typeof looks,
  lift: number,
  detail: boolean,
) {
  if (!view.metric) return "";
  const { metric, scale } = view;
  const ink: Ink = looks[look];
  const field = look === "field";
  const P = (x: number, y: number, z = 0): Vec => {
    const point = applyMatrix(metric, x, y);
    return [point.x, point.y - z * scale * lift];
  };
  /** Shadow of a standing edge, cast to the lower right by the light from the upper left. */
  const fall = (x: number, y: number, z: number): Vec => {
    const [px, py] = P(x, y);
    return [px + z * scale * 0.3, py + z * scale * 0.34];
  };
  const thick = Math.max(1.8, Math.min(5, scale * 0.13));
  const post = (path: string, color = ink.frame, width = thick) =>
    `<path d="${path}" fill="none" stroke="${ink.under}" stroke-opacity=".42" stroke-width="${n(width + 1.6)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const threads = (path: string, opacity = 0.5) =>
    detail && path
      ? `<path d="${path}" fill="none" stroke="${ink.net}" stroke-opacity="${opacity}" stroke-width="${n(Math.max(0.5, Math.min(1.1, scale * 0.03)))}"/>`
      : "";
  const shade = (path: string, opacity = ink.shadow) =>
    ink.shadow ? `<path d="${path}Z" fill="${ink.ground}" fill-opacity="${opacity}"/>` : "";

  const goal = (x: number, y: number, out: 1 | -1, width: number, height: number, depth: number, color = ink.frame) => {
    const [y0, y1] = [y - width / 2, y + width / 2];
    const roof = x + out * depth * 0.42;
    const back = x + out * depth;
    const [a, b] = [P(x, y0, height), P(x, y1, height)];
    const [c, d] = [P(roof, y1, height), P(roof, y0, height)];
    const [e, f] = [P(back, y1), P(back, y0)];
    const cells = Math.round(width / 0.55);
    return (
      shade(
        line(
          P(x, y0),
          fall(x, y0, height),
          fall(back, y0, height * 0.4),
          fall(back, y1, height * 0.4),
          fall(x, y1, height),
          P(x, y1),
        ),
      ) +
      `<path d="${line(a, b, c, e, f, d)}Z" fill="${ink.net}" fill-opacity="${field ? 0.13 : 0.06}"/>` +
      threads(mesh(a, b, c, d, cells, 2) + mesh(d, c, e, f, cells, 4) + mesh(P(x, y0, height), d, f, P(x, y0), 3, 3)) +
      threads(line(d, c) + line(d, f) + line(c, e) + line(f, e) + line(P(x, y0), f) + line(P(x, y1), e), 0.8) +
      post(line(P(x, y0), a, b, P(x, y1)), color)
    );
  };
  const net = (x: number, y0: number, y1: number, low: number, high: number, tape = ink.frame) => {
    const [a, b, c, d] = [P(x, y0, high), P(x, y1, high), P(x, y1, low), P(x, y0, low)];
    return (
      (ink.shadow
        ? `<path d="${line(P(x, y0), P(x, y1))}" transform="translate(${n(scale * high * 0.16 + 1.5)} ${n(scale * high * 0.2 + 1.5)})" stroke="${ink.ground}" stroke-opacity=".3" stroke-width="${n(Math.max(2, scale * 0.05))}"/>`
        : "") +
      `<path d="${line(a, b, c, d)}Z" fill="${field ? "#0c1713" : ink.net}" fill-opacity="${field ? 0.34 : 0.08}"/>` +
      threads(mesh(a, b, c, d, Math.round((y1 - y0) / Math.max(0.1, (high - low) / 5)), 5), 0.42) +
      post(
        line(P(x, y0), P(x, y0, high)) + line(P(x, y1), P(x, y1, high)),
        field ? "#cfd8d4" : ink.frame,
        thick * 1.1,
      ) +
      post(line(a, b), tape, Math.max(1.8, Math.min(5, scale * 0.07)))
    );
  };
  const flag = (x: number, y: number, color: string) => {
    const [foot, top] = [P(x, y), P(x, y, 1.5)];
    const size = Math.max(4, Math.min(9, scale * 0.6));
    return `<circle cx="${n(foot[0])}" cy="${n(foot[1])}" r="${n(Math.max(1.4, scale * 0.14))}" fill="${ink.frame}"/>${lift ? post(line(foot, top), ink.frame, 1.5) : ""}
      <path d="M${at(top)}l${n(size)} ${n(size * 0.38)}l${n(-size)} ${n(size * 0.38)}Z" fill="${field ? color : ink.frame}"/>`;
  };
  const ends = (length: number, draw: (x: number, out: 1 | -1) => string) => {
    // Whatever stands further back is drawn first.
    const sides: [number, 1 | -1][] = [
      [0, -1],
      [length, 1],
    ];
    if (P(0, 0)[1] > P(length, 0)[1]) sides.reverse();
    return sides.map(([x, out]) => draw(x, out)).join("");
  };
  const around = (length: number, width: number, color: string) =>
    [
      [0, 0],
      [length, 0],
      [0, width],
      [length, width],
    ]
      .sort((a, b) => P(a[0], a[1])[1] - P(b[0], b[1])[1])
      .map(([x, y]) => flag(x, y, color))
      .join("");

  switch (sport) {
    case "football":
      return ends(105, (x, out) => goal(x, 34, out, 7.32, 2.44, 2.2)) + around(105, 68, "#ffd23c");
    case "futsal":
      return ends(40, (x, out) => goal(x, 10, out, 3, 2, 1));
    case "handball":
      return ends(40, (x, out) => goal(x, 10, out, 3, 2, 1, field ? "#e2433b" : ink.frame));
    case "field-hockey":
      return ends(91.4, (x, out) => goal(x, 27.5, out, 3.66, 2.14, 1.2)) + around(91.4, 55, "#ff7d3b");
    case "ice-hockey":
      return ends(60, (x, out) => goal(x === 0 ? 4 : 56, 15, out, 1.83, 1.22, 1.12, field ? "#d2343f" : ink.frame));
    case "rugby":
      return (
        ends(120, x => {
          const goalLine = x === 0 ? 10 : 110;
          const height = 9;
          const bar = line(P(goalLine, 32.2, 3), P(goalLine, 37.8, 3));
          const uprights =
            line(P(goalLine, 32.2), P(goalLine, 32.2, height)) + line(P(goalLine, 37.8), P(goalLine, 37.8, height));
          const pads =
            line(P(goalLine, 32.2), P(goalLine, 32.2, 1.6)) + line(P(goalLine, 37.8), P(goalLine, 37.8, 1.6));
          return (
            shade(
              line(P(goalLine, 32.2), fall(goalLine, 32.2, height), fall(goalLine, 32.25, height), P(goalLine, 32.45)),
              0.2,
            ) +
            shade(
              line(P(goalLine, 37.8), fall(goalLine, 37.8, height), fall(goalLine, 37.85, height), P(goalLine, 38.05)),
              0.2,
            ) +
            (lift
              ? post(pads, field ? "#d5303a" : ink.frame, thick * 2) + post(uprights) + post(bar)
              : post(bar, ink.frame, thick * 0.8) +
                [32.2, 37.8]
                  .map(y => {
                    const [cx, cy] = P(goalLine, y);
                    const r = Math.max(2.4, Math.min(7, scale * 0.34));
                    return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${ink.frame}" stroke="${ink.under}" stroke-opacity=".45"/>`;
                  })
                  .join(""))
          );
        }) + around(120, 70, "#ff7d3b")
      );
    case "american-football":
      return ends(120, (x, out) => {
        const c = 80 / 3;
        const color = field ? "#ffd23c" : ink.frame;
        const foot = x + out * 1.6;
        return (
          shade(line(P(x, c - 3.08), fall(x, c - 3.08, 9), fall(x, c - 3, 9), P(x, c - 2.8)), 0.18) +
          shade(line(P(x, c + 3.08), fall(x, c + 3.08, 9), fall(x, c + 3.16, 9), P(x, c + 3.36)), 0.18) +
          post(line(P(foot, c), P(foot, c, 2.6), P(x, c, 3.33)), color, thick * 1.2) +
          post(line(P(x, c - 3.08, 12), P(x, c - 3.08, 3.33), P(x, c + 3.08, 3.33), P(x, c + 3.08, 12)), color)
        );
      });
    case "basketball":
      return ends(28, (x, out) => {
        const face = x - out * 1.2;
        const centre = x - out * 1.575;
        const [hx, hy] = P(centre, 7.5, 3.05);
        const [gx, gy] = P(centre, 7.5);
        const r = 0.2286 * scale;
        const board = line(P(face, 6.6, 2.9), P(face, 8.4, 2.9), P(face, 8.4, 3.95), P(face, 6.6, 3.95)) + "Z";
        return (
          (ink.shadow
            ? `<ellipse cx="${n(gx + r * 0.5)}" cy="${n(gy + r * 0.6)}" rx="${n(r * 1.2)}" ry="${n(r * 0.9)}" fill="#2a1206" opacity=".22"/>`
            : "") +
          post(
            line(P(x + out * 0.9, 7.5), P(x + out * 0.9, 7.5, 2.6), P(face, 7.5, 3.2)),
            field ? "#39444d" : ink.frame,
            thick * 1.5,
          ) +
          (lift
            ? `<path d="${board}" fill="#fff" fill-opacity="${field ? 0.82 : 0.1}" stroke="${field ? "#2c3338" : ink.frame}" stroke-width="1.4"/>`
            : post(line(P(face, 6.6), P(face, 8.4)), ink.frame, Math.max(2.4, scale * 0.08))) +
          post(line(P(face, 7.5, 3.05), P(x - out * 1.35, 7.5, 3.05)), "#e8541e", Math.max(1.6, scale * 0.05)) +
          `<ellipse cx="${n(hx)}" cy="${n(hy)}" rx="${n(r)}" ry="${n(r)}" fill="#fff" fill-opacity=".22" stroke="${field ? "#e8541e" : ink.frame}" stroke-width="${n(Math.max(1.8, scale * 0.055))}"/>`
        );
      });
    case "volleyball":
      return (
        net(9, -0.75, 9.75, 1.43, 2.43) +
        (lift && field
          ? post(line(P(9, 0, 1.43), P(9, 0, 3.2)) + line(P(9, 9, 1.43), P(9, 9, 3.2)), "#e2433b", 1.6)
          : "")
      );
    case "tennis":
      return net(11.885, -0.914, 11.884, 0, 1.0);
    case "badminton":
      return net(6.7, 0, 6.1, 0.79, 1.55);
    case "table-tennis":
      return net(1.37, -0.1525, 1.6775, 0, 0.1525);
  }
}
