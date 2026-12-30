/**
 * The run through the page. Rendered parts (data-kb-part) and guide points (data-kb-via) lie somewhere in the layout;
 * this file joins them with pipes into one way from top to bottom and lets the two marbles roll along it. Scrolling is
 * the drive: the way is spread over the page so that the marbles stay near the middle of the screen. Nothing is
 * measured while scrolling; the layout is read when sizes change.
 */
import { Marble, walls, type Wall } from "./marble";
import { media, parts, type PartData, type PartName } from "./part";
import s from "./run.module.css";

type Points = { x: Float32Array; y: Float32Array; l: Float32Array };
interface Stretch extends Points {
  kind: "part" | "pipe" | "wall";
  /** Start of this stretch on the whole way, and its length. */
  from: number;
  length: number;
  /** Size of a marble in px at both ends. */
  a: number;
  b: number;
  /** Share of the effort up to every point: spreads the way over the scroll distance. */
  effort: Float32Array;
  name?: PartName;
  part?: PartData;
  box?: { x: number; y: number; w: number; h: number };
  element?: HTMLElement;
  covers?: { image: HTMLImageElement; spans: number[][] }[];
  /** Rows of the page between which a marble is behind the wall. */
  mouth?: { top: number; bottom: number };
}
const svgNs = "http://www.w3.org/2000/svg";
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function line(points: number[][]): Points {
  const n = points.length;
  const x = new Float32Array(n),
    y = new Float32Array(n),
    l = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    [x[i], y[i]] = points[i];
    l[i] = i ? l[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]) : 0;
  }
  return { x, y, l };
}

/** Polyline with round corners as a dense list of points. */
function rounded(points: number[][], radius: number): number[][] {
  const out: number[][] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]),
      lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (la < 0.5 || lc < 0.5) continue;
    const ua = [(a[0] - b[0]) / la, (a[1] - b[1]) / la],
      uc = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc];
    const angle = Math.acos(clamp(ua[0] * uc[0] + ua[1] * uc[1], -1, 1));
    if (Math.PI - angle < 0.02) continue;
    const cut = Math.min(radius / Math.tan(angle / 2), la * 0.5, lc * 0.5);
    const p = [b[0] + ua[0] * cut, b[1] + ua[1] * cut],
      q = [b[0] + uc[0] * cut, b[1] + uc[1] * cut];
    const real = cut * Math.tan(angle / 2);
    const middle = [ua[0] + uc[0], ua[1] + uc[1]],
      ml = Math.hypot(...middle) || 1;
    const far = real / Math.sin(angle / 2);
    const o = [b[0] + (middle[0] / ml) * far, b[1] + (middle[1] / ml) * far];
    const start = Math.atan2(p[1] - o[1], p[0] - o[0]);
    let sweep = Math.atan2(q[1] - o[1], q[0] - o[0]) - start;
    if (sweep > Math.PI) sweep -= 2 * Math.PI;
    if (sweep < -Math.PI) sweep += 2 * Math.PI;
    const steps = Math.max(3, Math.ceil(Math.abs(sweep) / 0.14));
    for (let k = 0; k <= steps; k++) {
      const t = start + (sweep * k) / steps;
      out.push([o[0] + real * Math.cos(t), o[1] + real * Math.sin(t)]);
    }
  }
  out.push(points[points.length - 1]);
  // long straight pieces get points in between, so the effort is spread evenly
  return out.flatMap((point, i) => {
    if (!i) return [point];
    const before = out[i - 1],
      steps = Math.max(1, Math.ceil(Math.hypot(point[0] - before[0], point[1] - before[1]) / 40));
    return Array.from({ length: steps }, (_, k) => [
      before[0] + ((point[0] - before[0]) * (k + 1)) / steps,
      before[1] + ((point[1] - before[1]) * (k + 1)) / steps,
    ]);
  });
}

function finish(kind: Stretch["kind"], points: number[][], a: number, b: number): Stretch {
  const { x, y, l } = line(points);
  const effort = new Float32Array(x.length);
  for (let i = 1; i < x.length; i++) effort[i] = effort[i - 1] + Math.max(0, y[i] - y[i - 1]) + (l[i] - l[i - 1]) * 0.3;
  const all = effort[x.length - 1] || 1;
  for (let i = 0; i < x.length; i++) effort[i] /= all;
  return { kind, x, y, l, effort, a, b, from: 0, length: l[x.length - 1] };
}

/** Index and share between two entries of a rising list. */
function seek(list: Float32Array, value: number): [number, number] {
  let low = 0,
    high = list.length - 1;
  if (high < 1) return [0, 0];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (list[middle] <= value) low = middle;
    else high = middle;
  }
  const width = list[high] - list[low];
  return [low, width > 0 ? clamp((value - list[low]) / width) : 0];
}

/* ------------------------------------------------------------------ pipes between the parts */

const path = (points: number[][]) => `M${points.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}`;
function beside(points: number[][], distance: number) {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(points.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * distance, p[1] + ((b[0] - a[0]) / l) * distance];
  });
}
function svg(className: string, box: number[]) {
  const element = document.createElementNS(svgNs, "svg");
  element.setAttribute("class", className);
  element.setAttribute("viewBox", box.join(" "));
  element.setAttribute("width", String(box[2]));
  element.setAttribute("height", String(box[3]));
  element.style.left = `${box[0]}px`;
  element.style.top = `${box[1]}px`;
  return element;
}
const stroke = (parent: Element, d: string, width: number, className: string) => {
  const element = document.createElementNS(svgNs, "path");
  element.setAttribute("d", d);
  element.setAttribute("stroke-width", width.toFixed(2));
  element.setAttribute("class", className);
  parent.append(element);
};

function drawPipe(back: Element, front: Element, points: number[][], u: number) {
  const xs = points.map(p => p[0]),
    ys = points.map(p => p[1]);
  const pad = 3.2 * u;
  const box = [
    Math.floor(Math.min(...xs) - pad),
    Math.floor(Math.min(...ys)),
    Math.ceil(Math.max(...xs) - Math.min(...xs) + 2 * pad),
    Math.ceil(Math.max(...ys) - Math.min(...ys)),
  ];
  if (box[3] < 2) return;
  const under = svg(s.pipe, box),
    over = svg(s.pipe, box);
  const middle = path(points);
  const length = points.reduce(
    (sum, p, i) => (i ? sum + Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0),
    0,
  );
  if (length > 0.7 * u) {
    // the shadow runs over into the one of the neighbouring part, both fade there
    const soft = 1.1 * u,
      first = points[0],
      final = points[points.length - 1];
    const long = [[first[0], first[1] - soft], ...points, [final[0], final[1] + soft]];
    const shade = svg(`${s.pipe} ${s.pipeShade}`, [
      box[0] + Math.round(1.7 * u),
      box[1] + Math.round(1.35 * u - soft),
      box[2],
      box[3] + Math.ceil(2 * soft),
    ]);
    const group = document.createElementNS(svgNs, "g");
    group.setAttribute("transform", `translate(${1.7 * u} ${1.35 * u})`);
    stroke(group, path(long), 1.34 * u, s.shadeFill);
    stroke(group, path(beside(long, 0.6 * u)), 0.2 * u, s.shadeEdge);
    stroke(group, path(beside(long, -0.6 * u)), 0.2 * u, s.shadeEdge);
    shade.append(group);
    const run = (2 * soft).toFixed(1);
    shade.style.maskImage = `linear-gradient(#0000,#000 ${run}px,#000 calc(100% - ${run}px),#0000)`;
    back.append(shade);
  }
  stroke(under, middle, 1.34 * u, s.glass);
  stroke(under, middle, 1.34 * u, s.glassDeep);
  stroke(under, path(beside(points, 0.5 * u)), 0.24 * u, s.glassDeep);
  back.append(under);
  for (const side of [-1, 1]) {
    stroke(over, path(beside(points, side * 0.655 * u)), 0.05 * u, s.glassRim);
    stroke(over, path(beside(points, side * 0.61 * u)), 0.06 * u, s.glassEdge);
    stroke(over, path(beside(points, side * 0.54 * u)), 0.05 * u, s.glassRim);
  }
  stroke(over, path(beside(points, 0.36 * u)), 0.12 * u, s.shine);
  stroke(over, path(beside(points, -0.44 * u)), 0.06 * u, s.shineSoft);
  front.append(over);
}
/** Sleeve of a pipe, cut out of the same rendering as the parts: its back half lies behind the marbles. */
function sleeve(back: Element, front: Element, x: number, y: number, u: number, angle = 0) {
  for (const [parent, file] of [
    [back, "muffe"],
    [front, "muffe-vorn"],
  ] as const) {
    const image = document.createElement("img");
    image.src = media(file);
    image.alt = "";
    image.className = s.sleeve;
    image.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${(u * 2).toFixed(1)}px;rotate:${angle}deg`;
    parent.append(image);
  }
}

/* ------------------------------------------------------------------ the run */

export interface RunOptions {
  /** Marbles roll. Otherwise only the pipes are drawn and the still pictures keep their marbles. */
  live: boolean;
  sheet?: Uint8ClampedArray;
}

export function startRun(root: HTMLElement, stage: HTMLElement, { live, sheet }: RunOptions) {
  const back = stage.querySelector<HTMLElement>("[data-kb-back]")!,
    front = stage.querySelector<HTMLElement>("[data-kb-front]")!,
    balls = stage.querySelector<HTMLElement>("[data-kb-balls]")!,
    shades = stage.querySelector<HTMLElement>("[data-kb-shades]")!;
  const images = new Map<string, HTMLImageElement>();
  const cover = (file: string) => {
    let image = images.get(file);
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.src = media(file);
      image.onload = () => wake(true);
      images.set(file, image);
    }
    return image;
  };
  let way: Stretch[] = [],
    total = 0,
    grounds: { x: number; y: number; w: number; h: number; wall: Wall }[] = [],
    startAt = 0,
    endAt = 0,
    height = 1,
    view = innerHeight,
    top = 0,
    stops = new Float32Array(0),
    aims = new Float32Array(0),
    ratio = Math.min(2, devicePixelRatio || 1);

  const measure = () => {
    view = innerHeight;
    const page = root.getBoundingClientRect();
    top = page.top + scrollY;
    height = document.documentElement.scrollHeight;
    const at = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.left - page.left, y: box.top - page.top, w: box.width, h: box.height };
    };
    grounds = [...root.querySelectorAll<HTMLElement>("[data-kb-ground]")].map(element => ({
      ...at(element),
      wall: walls[element.dataset.kbGround!] ?? 0,
    }));
    const nodes = [...root.querySelectorAll<HTMLElement>("[data-kb-part],[data-kb-via]")]
      .filter(element => element.offsetParent !== null || element.getClientRects().length)
      .map(element => ({ element, box: at(element) }))
      .filter(({ box, element }) => box.w > 0 || element.dataset.kbVia !== undefined);
    const slim = page.width < 900;
    const next: Stretch[] = [];
    back.replaceChildren();
    front.replaceChildren();
    let last: { x: number; y: number; u: number; mouth: boolean } | undefined;
    nodes.forEach(({ element, box }, index) => {
      const name = element.dataset.kbPart as PartName | undefined;
      const part = name && parts[name];
      let entry: number[], leave: number[], u: number, stretch: Stretch | undefined;
      if (part && name) {
        u = box.w / part.units;
        const points: number[][] = [];
        for (let i = 0; i < part.way.length; i += 2)
          points.push([box.x + (part.way[i] / 5000) * box.w, box.y + (part.way[i + 1] / 5000) * box.w]);
        // the first part starts where its marbles stand in the still picture
        const own = line(points);
        stretch = finish("part", points, u, u);
        Object.assign(stretch, { name, part, box, element, l: own.l });
        stretch.covers = [
          ...part.covers.map((spans, i) => ({ image: cover(`${name}-vorn${i}`), spans })),
          ...(part.rings ? [{ image: cover(`${name}-ringe`), spans: [[0, 1]] }] : []),
        ];
        // the way enters and leaves at the edge of the picture
        entry = points.find(p => p[1] >= box.y) || points[0];
        entry = [entry[0], box.y];
        leave = [points[points.length - 1][0], box.y + box.h];
      } else {
        u = Number(getComputedStyle(element).getPropertyValue("--kb-u").replace("px", "")) || last?.u || 44;
        entry = leave = [box.x + box.w / 2, box.y + box.h / 2];
      }
      if (last) {
        const kind = element.dataset.kbVia;
        const down = entry[1] - last.y;
        const behind = last.mouth || (slim && down > 5 * u);
        if (behind) {
          // out of sight: a short pipe into the wall and another one out of it
          const stub = (at?: Element) => (at?.hasAttribute("data-kb-part") ? 0.12 * u : Math.min(1.5 * u, down * 0.3));
          const a = [last.x, last.y + (last.mouth ? 0 : stub(nodes[index - 1]?.element))],
            b = [entry[0], entry[1] - (kind === "out" ? 0 : stub(element))];
          if (!last.mouth) {
            const piece = [[last.x, last.y], a];
            drawPipe(back, front, piece, last.u);
            next.push(finish("pipe", piece, last.u, last.u));
          }
          sleeve(back, front, a[0], a[1], last.u * 1.06);
          const hidden = finish("wall", [a, [a[0], a[1] + 1], [b[0], b[1] - 1], b], last.u, u);
          hidden.mouth = { top: a[1], bottom: b[1] };
          next.push(hidden);
          if (kind !== "out") {
            const piece = [b, [entry[0], entry[1]]];
            drawPipe(back, front, piece, u);
            next.push(finish("pipe", piece, u, u));
          }
          sleeve(back, front, b[0], b[1], u * 1.06);
        } else if (down > 2) {
          const side = entry[0] - last.x;
          const v = Math.min(last.u, u);
          let points = [
            [last.x, last.y],
            [entry[0], entry[1]],
          ];
          if (Math.abs(side) > 1.5) {
            const slope = Math.min(Math.abs(side) * 0.09, down * 0.24, 1.4 * v);
            const low = Number(element.dataset.kbCross || 1.75) * v;
            const y = Math.max(last.y + down * 0.34, entry[1] - low - slope);
            points = [
              [last.x, last.y],
              [last.x, y - slope / 2],
              [entry[0], y + slope / 2],
              [entry[0], entry[1]],
            ];
          }
          const curve = rounded(points, 1.15 * v);
          drawPipe(back, front, curve, v);
          next.push(finish("pipe", curve, last.u, u));
          if (nodes[index - 1]?.element.dataset.kbPart) sleeve(back, front, last.x, last.y, Math.max(last.u, v));
          sleeve(back, front, entry[0], entry[1], Math.max(u, v));
          // long straight pipes are put together from pieces
          if (Math.abs(side) <= 1.5)
            for (let k = 1, n = Math.round(down / (9 * v)); k < n; k++)
              sleeve(back, front, last.x, last.y + (down * k) / n, v);
        }
      }
      if (stretch) next.push(stretch);
      // a run that starts with an open pipe gets a sleeve on it
      if (!last && stretch && name !== "start") sleeve(back, front, entry[0], entry[1], u);
      else if (!last && !stretch) sleeve(back, front, leave[0], leave[1], u);
      last = { x: leave[0], y: leave[1], u, mouth: element.dataset.kbVia === "in" };
    });
    way = next;
    total = 0;
    for (const stretch of way) {
      stretch.from = total;
      total += stretch.length;
    }
    if (!way.length) return;
    const first = way[0],
      final = way[way.length - 1];
    startAt = first.part ? first.part.rest[0] * first.length : Math.min(2.6 * first.a, total * 0.5);
    endAt = final.part ? final.from + final.part.rest[0] * final.length : total;
    // where the marble should be when the middle of the screen is at a row of the page
    const begin = place(startAt),
      goal = place(endAt);
    const bottom = Math.max(1, height - view);
    const done = Math.min(bottom, Math.max(1, goal.y + top - view * 0.56));
    const lead = clamp((begin.y + top) / view, 0.1, 0.95),
      close = (goal.y + top - done) / view;
    const n = 220;
    stops = new Float32Array(n + 1);
    aims = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const scroll = (done * i) / n;
      const early = 1 - clamp(scroll / (view * 0.8)),
        late = clamp((scroll - (done - view * 0.8)) / (view * 0.8));
      const middle = 0.47;
      const share =
        middle + (lead - middle) * early * early * (3 - 2 * early) + (close - middle) * late * late * (3 - 2 * late);
      stops[i] = scroll;
      aims[i] = scroll + share * view - top;
    }
    for (let i = 1; i <= n; i++) aims[i] = Math.max(aims[i], aims[i - 1] + 0.01);
    ratio = Math.min(2, devicePixelRatio || 1);
  };

  const place = (value: number) => {
    const l = clamp(value, 0, total);
    let index = way.findIndex(stretch => l <= stretch.from + stretch.length);
    if (index < 0) index = way.length - 1;
    const stretch = way[index],
      [i, f] = seek(stretch.l, l - stretch.from),
      j = Math.min(i + 1, stretch.x.length - 1);
    const share = stretch.length ? (l - stretch.from) / stretch.length : 0;
    const dx = stretch.x[j] - stretch.x[i],
      dy = stretch.y[j] - stretch.y[i],
      d = Math.hypot(dx, dy) || 1;
    return {
      stretch,
      share,
      x: stretch.x[i] + dx * f,
      y: stretch.y[i] + dy * f,
      dx: dx / d,
      dy: dy / d,
      u: stretch.a + (stretch.b - stretch.a) * share,
    };
  };
  /** Length of the way that belongs to the current scroll position. */
  const aim = () => {
    const scroll = clamp(scrollY, 0, stops[stops.length - 1]);
    const [i, f] = seek(stops, scroll);
    const row = aims[i] + (aims[Math.min(i + 1, aims.length - 1)] - aims[i]) * f;
    if (scroll <= 0.5) return startAt;
    if (scroll >= stops[stops.length - 1] - 0.5) return endAt;
    for (const stretch of way) {
      const a = stretch.y[0],
        b = stretch.y[stretch.y.length - 1];
      if (row > b && stretch !== way[way.length - 1]) continue;
      const share = b > a ? clamp((row - a) / (b - a)) : 1;
      const [k, g] = seek(stretch.effort, share);
      const l = stretch.l[k] + (stretch.l[Math.min(k + 1, stretch.l.length - 1)] - stretch.l[k]) * g;
      return clamp(stretch.from + l, startAt, endAt);
    }
    return endAt;
  };

  /* ---------------------------------------------------------------- marbles */
  interface Ball {
    marble: Marble;
    canvas: HTMLCanvasElement;
    context: CanvasRenderingContext2D;
    shade: HTMLElement;
    at: number;
    side: number;
  }
  const RIM = 1.7; // picture of a marble including its contact shadow, in marbles
  const team: Ball[] = [];
  let value = -1,
    speed = 0,
    tilt: number | undefined,
    frame = 0,
    then = 0,
    waiting = false;
  const gapAt = (l: number) => {
    const { u, stretch } = place(l);
    let gap = 1.06 * u;
    const first = way[0];
    if (first.part) {
      const rest = (first.part.rest[0] - first.part.rest[1]) * first.length;
      gap += (rest - gap) * clamp(1 - (l - startAt) / (6 * u));
    }
    const final = way[way.length - 1];
    if (final.part && stretch === final) {
      const rest = (final.part.rest[0] - final.part.rest[1]) * final.length;
      gap += (rest - gap) * clamp((l - (endAt - rest)) / rest);
    }
    return gap;
  };

  const paint = (ball: Ball, l: number, jump: boolean) => {
    const now = place(l);
    const { stretch, x, y, dx, dy, u } = now;
    const distance = l - ball.at;
    ball.at = l;
    if (Math.abs(dx) > 0.12) ball.side += (Math.sign(dx) - ball.side) * (jump ? 1 : 0.3);
    if (!jump) ball.marble.roll((distance / u) * 2, dx, dy, ball.side);
    const inView = y + top > scrollY - 3 * u && y + top < scrollY + view + 3 * u;
    const hidden = stretch.kind === "wall" && Math.min(y - stretch.mouth!.top, stretch.mouth!.bottom - y) > 0.6 * u;
    ball.canvas.style.visibility = ball.shade.style.visibility = inView && !hidden ? "visible" : "hidden";
    if (!inView || hidden) return now;
    let wall: Wall = 0;
    // later entries lie inside earlier ones
    for (const ground of grounds)
      if (ground.y <= y && y < ground.y + ground.h && ground.x <= x && x < ground.x + ground.w) wall = ground.wall;
    const side = ball.canvas.width,
      size = ball.marble.size,
      k = size / u,
      c = side / 2;
    const { context } = ball;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, side, side);
    if (stretch.kind === "part") {
      const soft = context.createRadialGradient(
        c + size * 0.1,
        c + size * 0.17,
        size * 0.3,
        c + size * 0.1,
        c + size * 0.17,
        size * 0.66,
      );
      soft.addColorStop(0, "rgba(38,3,24,.5)");
      soft.addColorStop(1, "rgba(38,3,24,0)");
      context.fillStyle = soft;
      context.fillRect(0, 0, side, side);
    }
    context.drawImage(ball.marble.draw(wall), c - size / 2, c - size / 2);
    context.globalCompositeOperation = "destination-out";
    // what stands in front of the marble at this point of the way cuts it off
    const pieces = new Set([stretch, way[way.indexOf(stretch) - 1], way[way.indexOf(stretch) + 1]]);
    for (const piece of pieces) {
      if (!piece?.covers || !piece.box) continue;
      const share = clamp((l - piece.from) / piece.length);
      for (const { image, spans } of piece.covers) {
        if (!image.naturalWidth || !spans.some(([a, b]) => share >= a && share <= b)) continue;
        const scale = image.naturalWidth / piece.box.w,
          reach = c / k;
        const sx = (x - reach - piece.box.x) * scale,
          sy = (y - reach - piece.box.y) * scale,
          sw = 2 * reach * scale;
        const x0 = Math.max(0, sx),
          y0 = Math.max(0, sy),
          x1 = Math.min(image.naturalWidth, sx + sw),
          y1 = Math.min(image.naturalHeight, sy + sw);
        if (x1 <= x0 || y1 <= y0) continue;
        const f = side / sw;
        context.drawImage(image, x0, y0, x1 - x0, y1 - y0, (x0 - sx) * f, (y0 - sy) * f, (x1 - x0) * f, (y1 - y0) * f);
      }
    }
    // a marble that enters the wall disappears behind the sleeve
    for (const piece of way) {
      if (!piece.mouth) continue;
      const { top: a, bottom: b } = piece.mouth;
      if (Math.abs(y - a) < 1.2 * u && y < (a + b) / 2) context.fillRect(0, c + (a - y) * k, side, side);
      else if (Math.abs(y - b) < 1.2 * u) context.fillRect(0, -side, side, side + c + (b - y) * k);
    }
    const shown = (side / k).toFixed(2);
    ball.canvas.style.transform = `translate3d(${(x - c / k).toFixed(2)}px,${(y - c / k).toFixed(2)}px,0)`;
    ball.canvas.style.width = ball.canvas.style.height = `${shown}px`;
    ball.shade.style.transform = `translate3d(${(x + 0.75 * u).toFixed(2)}px,${(y + 0.4 * u).toFixed(2)}px,0)`;
    ball.shade.style.width = ball.shade.style.height = `${(1.95 * u).toFixed(1)}px`;
    ball.shade.style.opacity = stretch.kind === "part" ? "1" : "0.8";
    return now;
  };

  /** Seesaw and lights follow the marbles. */
  const answer = (marbles: ReturnType<typeof place>[], jump: boolean) => {
    let moving = false;
    for (const stretch of way) {
      if (!stretch.element || !stretch.part) continue;
      if (stretch.part.mover) {
        const { angles, span } = stretch.part.mover;
        let load = 0;
        for (const { stretch: on, share } of marbles) {
          if (on !== stretch) continue;
          const f = (share - span[0]) / (span[1] - span[0]);
          if (f >= 0 && f < 1.3) load = Math.max(load, clamp((f - 0.5) / 0.25));
        }
        const target = angles[0] + (angles[1] - angles[0]) * load;
        if (tilt === undefined || jump) tilt = target;
        else tilt += (target - tilt) * (target > tilt ? 0.55 : 0.12);
        if (Math.abs(target - tilt) > 0.02) moving = true;
        const beam = stretch.element.querySelector<HTMLElement>(`.${s.beam}`);
        if (beam) beam.style.rotate = `${tilt.toFixed(2)}deg`;
      }
      if (stretch.name === "licht") {
        const lead = marbles[0];
        const local = lead.stretch === stretch ? lead.share : lead.stretch.from < stretch.from ? -0.1 : 1.1;
        const spot = place(stretch.from + clamp(local + 0.09) * stretch.length);
        const style = stretch.element.style;
        style.setProperty("--lx", `${(((spot.x - stretch.box!.x) / stretch.box!.w) * 100).toFixed(2)}%`);
        style.setProperty("--ly", `${(((spot.y - stretch.box!.y) / stretch.box!.h) * 100).toFixed(2)}%`);
        style.setProperty("--lit", clamp(1.6 - Math.abs(local - 0.5) * 1.6, 0.25, 1).toFixed(3));
      }
    }
    return moving;
  };

  const tick = (time: number) => {
    frame = 0;
    if (!way.length || !team.length) return;
    const goal = aim();
    const dt = clamp((time - then) / 1000, 0.001, 0.04);
    then = time;
    // a jump down the page does not chase the marbles through everything in between
    const jump = value < 0 || Math.abs(goal - value) > 5 * view;
    if (jump) [value, speed] = [goal, 0];
    else {
      const k = 2 / 0.13,
        distance = value - goal,
        push = speed + k * distance,
        fade = Math.exp(-k * dt);
      [value, speed] = [goal + (distance + push * dt) * fade, (speed - k * push * dt) * fade];
      if (Math.abs(value - goal) < 0.15 && Math.abs(speed) < 2) [value, speed] = [goal, 0];
    }
    const [lead, second] = team;
    const a = paint(lead, value, jump);
    const b = paint(second, Math.max(0, value - gapAt(value)), jump);
    const moving = answer([a, b], jump);
    if (value !== goal || moving || waiting) frame = requestAnimationFrame(tick);
    waiting = false;
  };
  const wake = (again = false) => {
    if (again) waiting = true;
    if (frame || !live) return;
    then = performance.now();
    frame = requestAnimationFrame(tick);
  };

  measure();
  if (live && sheet && way.length) {
    const largest = Math.max(...way.map(stretch => Math.max(stretch.a, stretch.b)));
    for (const coat of [2, 0] as const) {
      const size = Math.min(128, Math.max(24, Math.round(largest * ratio)));
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = Math.ceil(size * RIM);
      canvas.className = s.ball;
      const shade = document.createElement("i");
      shade.className = s.ballShade;
      balls.append(canvas);
      shades.append(shade);
      team.push({
        marble: new Marble(sheet, size, coat),
        canvas,
        context: canvas.getContext("2d")!,
        shade,
        at: startAt,
        side: -1,
      });
    }
    root.dataset.kbLive = "";
  }
  let later = 0;
  const relayout = () => {
    cancelAnimationFrame(later);
    later = requestAnimationFrame(() => {
      const share = total ? value / total : 0;
      measure();
      value = value < 0 ? -1 : share * total;
      wake(true);
    });
  };
  const sizes = new ResizeObserver(relayout);
  sizes.observe(root);
  const scroll = () => wake();
  addEventListener("scroll", scroll, { passive: true });
  addEventListener("resize", relayout);
  wake(true);
  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(later);
    sizes.disconnect();
    removeEventListener("scroll", scroll);
    removeEventListener("resize", relayout);
    delete root.dataset.kbLive;
    for (const element of [back, front, balls, shades]) element.replaceChildren();
    for (const stretch of way) {
      const beam = stretch.element?.querySelector<HTMLElement>(`.${s.beam}`);
      if (beam && stretch.part?.mover) beam.style.rotate = `${stretch.part.mover.angles[0]}deg`;
    }
  };
}
