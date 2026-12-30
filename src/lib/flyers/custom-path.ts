// Eigene Formen: beliebige SVG-Pfade ("d"-Attribut) als Form im Design.
//
// Eine Form mit "shape": "custom" trägt ihren Pfad selbst ("path"), damit Designs ohne Zusatzdateien
// funktionieren. Der Pfad darf alle SVG-Befehle enthalten (M L H V C S Q T A Z, groß = absolut, klein = relativ).
// Er wird in absolute M/L/C/Z-Befehle umgerechnet (Bögen und Q-Kurven werden zu kubischen Kurven) und in den
// Rahmen der Form eingepasst: Der Bereich "pathBox" (Standard: die engen Grenzen des Pfads) füllt den Rahmen.
//
// Löcher (z. B. in einem Ring) zeichnet man gegenläufig zum Umriss; gefüllt wird nach der Nonzero-Regel, wie in
// SVG und PDF üblich. Benutzt von Editor, PDF-Export, Dateiprüfung und der Bausteine-Bibliothek (bausteine/formen).

export interface PathPoint {
  x: number;
  y: number;
}
export interface PathBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type PathSeg =
  | { c: "M"; p: PathPoint }
  | { c: "L"; p: PathPoint }
  | { c: "C"; c1: PathPoint; c2: PathPoint; p: PathPoint }
  | { c: "Z" };

export class PathError extends Error {}

const COMMANDS = "MmLlHhVvCcSsQqTtAaZz";
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const MAX_LENGTH = 60000;

/** Liest einen SVG-Pfad und gibt absolute M/L/C/Z-Stücke zurück. Wirft PathError mit verständlicher Meldung. */
export function parsePath(d: string): PathSeg[] {
  if (typeof d !== "string" || !d.trim()) throw new PathError("Der Pfad ist leer.");
  if (d.length > MAX_LENGTH) throw new PathError(`Der Pfad ist zu lang (höchstens ${MAX_LENGTH} Zeichen).`);
  let at = 0;
  const skip = () => {
    while (at < d.length && /[\s,]/.test(d[at])) at++;
  };
  const number = (): number => {
    skip();
    NUMBER.lastIndex = at;
    const match = NUMBER.exec(d);
    if (!match) throw new PathError(`Zahl erwartet an Stelle ${at + 1} („${d.slice(at, at + 12)}“).`);
    at = NUMBER.lastIndex;
    return Number(match[0]);
  };
  const flag = (): boolean => {
    skip();
    const char = d[at];
    if (char !== "0" && char !== "1") throw new PathError(`Bogen-Schalter 0 oder 1 erwartet an Stelle ${at + 1}.`);
    at++;
    return char === "1";
  };
  const hasNumber = () => {
    skip();
    return at < d.length && /[-+.\d]/.test(d[at]);
  };

  const segs: PathSeg[] = [];
  let cur: PathPoint = { x: 0, y: 0 };
  let start: PathPoint = { x: 0, y: 0 };
  let lastCubic: PathPoint | null = null;
  let lastQuad: PathPoint | null = null;
  let command = "";
  let open = false;
  const push = (seg: PathSeg) => {
    if (seg.c !== "M" && seg.c !== "Z" && !open) {
      segs.push({ c: "M", p: cur });
      open = true;
    }
    segs.push(seg);
  };
  const quad = (q: PathPoint, p: PathPoint) => {
    push({
      c: "C",
      c1: { x: cur.x + (2 / 3) * (q.x - cur.x), y: cur.y + (2 / 3) * (q.y - cur.y) },
      c2: { x: p.x + (2 / 3) * (q.x - p.x), y: p.y + (2 / 3) * (q.y - p.y) },
      p,
    });
  };

  skip();
  while (at < d.length) {
    if (COMMANDS.includes(d[at])) {
      command = d[at++];
    } else if (!command) {
      throw new PathError(`Der Pfad muss mit einem Befehl wie M beginnen (gefunden: „${d.slice(at, at + 12)}“).`);
    } else if (!hasNumber()) {
      throw new PathError(`Unbekanntes Zeichen „${d[at]}“ an Stelle ${at + 1}.`);
    }
    const rel = command === command.toLowerCase();
    const base = () => (rel ? cur : { x: 0, y: 0 });
    const point = (): PathPoint => {
      const o = base();
      const x = number();
      const y = number();
      return { x: o.x + x, y: o.y + y };
    };
    switch (command.toUpperCase()) {
      case "M": {
        cur = point();
        start = cur;
        segs.push({ c: "M", p: cur });
        open = true;
        lastCubic = lastQuad = null;
        // Weitere Zahlenpaare nach M sind Linien.
        command = rel ? "l" : "L";
        break;
      }
      case "L": {
        const p = point();
        push({ c: "L", p });
        cur = p;
        lastCubic = lastQuad = null;
        break;
      }
      case "H": {
        const x = number();
        const p = { x: rel ? cur.x + x : x, y: cur.y };
        push({ c: "L", p });
        cur = p;
        lastCubic = lastQuad = null;
        break;
      }
      case "V": {
        const y = number();
        const p = { x: cur.x, y: rel ? cur.y + y : y };
        push({ c: "L", p });
        cur = p;
        lastCubic = lastQuad = null;
        break;
      }
      case "C": {
        const c1 = point();
        const c2 = point();
        const p = point();
        push({ c: "C", c1, c2, p });
        cur = p;
        lastCubic = c2;
        lastQuad = null;
        break;
      }
      case "S": {
        const c1 = lastCubic ? { x: 2 * cur.x - lastCubic.x, y: 2 * cur.y - lastCubic.y } : cur;
        const c2 = point();
        const p = point();
        push({ c: "C", c1, c2, p });
        cur = p;
        lastCubic = c2;
        lastQuad = null;
        break;
      }
      case "Q": {
        const q = point();
        const p = point();
        quad(q, p);
        cur = p;
        lastQuad = q;
        lastCubic = null;
        break;
      }
      case "T": {
        const q: PathPoint = lastQuad ? { x: 2 * cur.x - lastQuad.x, y: 2 * cur.y - lastQuad.y } : cur;
        const p = point();
        quad(q, p);
        cur = p;
        lastQuad = q;
        lastCubic = null;
        break;
      }
      case "A": {
        const rx = Math.abs(number());
        const ry = Math.abs(number());
        const angle = number();
        const large = flag();
        const sweep = flag();
        const p = point();
        for (const seg of arcToCubics(cur, rx, ry, angle, large, sweep, p)) push(seg);
        cur = p;
        lastCubic = lastQuad = null;
        break;
      }
      case "Z": {
        if (open) segs.push({ c: "Z" });
        open = false;
        cur = start;
        lastCubic = lastQuad = null;
        command = "";
        break;
      }
    }
    skip();
  }
  for (const seg of segs)
    if (seg.c !== "Z")
      for (const value of [seg.p.x, seg.p.y])
        if (!Number.isFinite(value)) throw new PathError("Der Pfad enthält ungültige Zahlen.");
  if (!segs.some(seg => seg.c === "L" || seg.c === "C"))
    throw new PathError("Der Pfad zeichnet nichts (nur M-Befehle).");
  return segs;
}

/** SVG-Bogen (Endpunkt-Form) als kubische Kurven von höchstens einer Vierteldrehung. */
function arcToCubics(
  from: PathPoint,
  rx: number,
  ry: number,
  angleDeg: number,
  large: boolean,
  sweep: boolean,
  to: PathPoint,
): PathSeg[] {
  if ((from.x === to.x && from.y === to.y) || !rx || !ry) return [{ c: "L", p: to }];
  const phi = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (from.x - to.x) / 2;
  const dy = (from.y - to.y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  let factor = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) factor = -factor;
  const cx1 = (factor * rx * y1) / ry;
  const cy1 = (-factor * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from.x + to.x) / 2;
  const cy = sin * cx1 + cos * cy1 + (from.y + to.y) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const theta1 = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let delta = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  const parts = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / parts;
  const k = (4 / 3) * Math.tan(step / 4);
  const onEllipse = (t: number) => {
    const ex = rx * Math.cos(t);
    const ey = ry * Math.sin(t);
    return { x: cx + cos * ex - sin * ey, y: cy + sin * ex + cos * ey };
  };
  const tangent = (t: number) => {
    const ex = -rx * Math.sin(t);
    const ey = ry * Math.cos(t);
    return { x: cos * ex - sin * ey, y: sin * ex + cos * ey };
  };
  const segs: PathSeg[] = [];
  for (let index = 0; index < parts; index++) {
    const a = theta1 + index * step;
    const b = a + step;
    const p0 = onEllipse(a);
    const p3 = index === parts - 1 ? to : onEllipse(b);
    const t0 = tangent(a);
    const t1 = tangent(b);
    segs.push({
      c: "C",
      c1: { x: p0.x + k * t0.x, y: p0.y + k * t0.y },
      c2: { x: p3.x - k * t1.x, y: p3.y - k * t1.y },
      p: p3,
    });
  }
  return segs;
}

/** Enge Grenzen des Pfads (Kurven exakt, nicht nur über die Kontrollpunkte). */
export function pathBounds(segs: PathSeg[]): PathBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  let cur: PathPoint = { x: 0, y: 0 };
  let start: PathPoint = cur;
  for (const seg of segs) {
    if (seg.c === "Z") {
      cur = start;
      continue;
    }
    if (seg.c === "M") {
      cur = start = seg.p;
      continue;
    }
    if (seg.c === "L") {
      add(cur.x, cur.y);
      add(seg.p.x, seg.p.y);
      cur = seg.p;
      continue;
    }
    add(cur.x, cur.y);
    add(seg.p.x, seg.p.y);
    for (const axis of ["x", "y"] as const) {
      const p0 = cur[axis];
      const p1 = seg.c1[axis];
      const p2 = seg.c2[axis];
      const p3 = seg.p[axis];
      // Ableitung der kubischen Kurve: a t² + b t + c = 0
      const a = -p0 + 3 * p1 - 3 * p2 + p3;
      const b = 2 * (p0 - 2 * p1 + p2);
      const c = p1 - p0;
      const roots: number[] = [];
      if (Math.abs(a) < 1e-12) {
        if (Math.abs(b) > 1e-12) roots.push(-c / b);
      } else {
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const s = Math.sqrt(disc);
          roots.push((-b + s) / (2 * a), (-b - s) / (2 * a));
        }
      }
      for (const t of roots) {
        if (t <= 0 || t >= 1) continue;
        const mt = 1 - t;
        const value = mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
        if (axis === "x") add(value, cur.y);
        else add(cur.x, value);
      }
    }
    cur = seg.p;
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 1, h: 1 };
  return { x: minX, y: minY, w: Math.max(maxX - minX, 1e-6), h: Math.max(maxY - minY, 1e-6) };
}

/**
 * Wandelt Löcher nach der Evenodd-Regel (Standard vieler Icon-Programme) in die hier benutzte Nonzero-Regel um:
 * Jeder Teilpfad bekommt die Drehrichtung, die zu seiner Verschachtelungstiefe passt (außen rechtsherum, Loch
 * linksherum, Insel im Loch wieder rechtsherum …). Gilt für Umrisse, die sich nicht selbst kreuzen.
 */
export function evenOddToNonzero(segs: PathSeg[]): PathSeg[] {
  type Sub = { segs: PathSeg[]; poly: PathPoint[] };
  const subs: Sub[] = [];
  let current: Sub | null = null;
  for (const seg of segs) {
    if (seg.c === "M") {
      current = { segs: [seg], poly: [seg.p] };
      subs.push(current);
      continue;
    }
    if (!current) continue;
    current.segs.push(seg);
    if (seg.c === "L") current.poly.push(seg.p);
    if (seg.c === "C") {
      const p0 = current.poly[current.poly.length - 1];
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        const mt = 1 - t;
        current.poly.push({
          x: mt * mt * mt * p0.x + 3 * mt * mt * t * seg.c1.x + 3 * mt * t * t * seg.c2.x + t * t * t * seg.p.x,
          y: mt * mt * mt * p0.y + 3 * mt * mt * t * seg.c1.y + 3 * mt * t * t * seg.c2.y + t * t * t * seg.p.y,
        });
      }
    }
  }
  const areaOf = (poly: PathPoint[]) =>
    poly.reduce((sum, p, i) => {
      const q = poly[(i + 1) % poly.length];
      return sum + (p.x * q.y - q.x * p.y);
    }, 0) / 2;
  const inside = (point: PathPoint, poly: PathPoint[]) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  };
  const out: PathSeg[] = [];
  subs.forEach((sub, index) => {
    const area = areaOf(sub.poly);
    // Ein Punkt in der Mitte der ersten Kante liegt sicher auf dem Rand dieses Teilpfads, nicht auf anderen.
    const probe =
      sub.poly.length > 1
        ? { x: (sub.poly[0].x + sub.poly[1].x) / 2, y: (sub.poly[0].y + sub.poly[1].y) / 2 }
        : sub.poly[0];
    const depth = subs.filter((other, j) => j !== index && other.poly.length > 2 && inside(probe, other.poly)).length;
    const wanted = depth % 2 === 0 ? 1 : -1;
    if (area === 0 || Math.sign(area) === wanted) out.push(...sub.segs);
    else out.push(...reverseSub(sub.segs));
  });
  return out;
}

/** Ein Teilpfad (beginnt mit M) rückwärts. */
function reverseSub(segs: PathSeg[]): PathSeg[] {
  const closed = segs[segs.length - 1]?.c === "Z";
  const body = segs.filter(seg => seg.c !== "Z") as Exclude<PathSeg, { c: "Z" }>[];
  const start = body[0].p;
  const last = body[body.length - 1].p;
  if (closed && (last.x !== start.x || last.y !== start.y)) body.push({ c: "L", p: start });
  const points = body.map(seg => seg.p);
  const result: PathSeg[] = [{ c: "M", p: points[points.length - 1] }];
  for (let i = body.length - 1; i >= 1; i--) {
    const seg = body[i];
    const previous = points[i - 1];
    result.push(seg.c === "C" ? { c: "C", c1: seg.c2, c2: seg.c1, p: previous } : { c: "L", p: previous });
  }
  if (closed) result.push({ c: "Z" });
  return result;
}

const round = (value: number) => {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

/** Stücke als kompakter Pfadtext. */
export function segsToPath(segs: PathSeg[], map: (p: PathPoint) => PathPoint = p => p): string {
  const pt = (p: PathPoint) => {
    const q = map(p);
    return `${round(q.x)} ${round(q.y)}`;
  };
  return segs
    .map(seg =>
      seg.c === "Z" ? "Z" : seg.c === "C" ? `C${pt(seg.c1)} ${pt(seg.c2)} ${pt(seg.p)}` : `${seg.c}${pt(seg.p)}`,
    )
    .join("");
}

/** Prüft einen Pfad; null = in Ordnung, sonst eine Fehlermeldung. */
export function pathProblem(d: string): string | null {
  try {
    parsePath(d);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

const cache = new Map<string, { segs: PathSeg[]; bounds: PathBox }>();
function parsed(d: string) {
  let entry = cache.get(d);
  if (!entry) {
    let segs: PathSeg[];
    try {
      segs = parsePath(d);
    } catch {
      segs = [
        { c: "M", p: { x: 0, y: 0 } },
        { c: "L", p: { x: 1, y: 0 } },
        { c: "L", p: { x: 1, y: 1 } },
        { c: "L", p: { x: 0, y: 1 } },
        { c: "Z" },
      ];
    }
    entry = { segs, bounds: pathBounds(segs) };
    if (cache.size > 300) cache.clear();
    cache.set(d, entry);
  }
  return entry;
}

/** Den Pfad so strecken, dass `box` (Standard: seine engen Grenzen) genau den Rahmen `frame` füllt. */
export function fitPath(d: string, frame: PathBox, box?: PathBox | null): string {
  const { segs, bounds } = parsed(d);
  const from = box && box.w > 0 && box.h > 0 ? box : bounds;
  const sx = frame.w / from.w;
  const sy = frame.h / from.h;
  return segsToPath(segs, p => ({ x: frame.x + (p.x - from.x) * sx, y: frame.y + (p.y - from.y) * sy }));
}

/** Seitenverhältnis (Breite / Höhe) eines Pfads, z. B. für die Startgröße einer neuen Form. */
export function pathAspect(d: string, box?: PathBox | null): number {
  const b = box && box.w > 0 && box.h > 0 ? box : parsed(d).bounds;
  return b.w / b.h;
}

/** Pfad aufräumen: absolute Befehle, auf 3 Nachkommastellen gerundet, links oben bei 0 0 (für Bausteine). */
export function normalizePath(d: string, evenOdd = false): { path: string; box: PathBox } {
  const segs = evenOdd ? evenOddToNonzero(parsePath(d)) : parsePath(d);
  const b = pathBounds(segs);
  return {
    path: segsToPath(segs, p => ({ x: p.x - b.x, y: p.y - b.y })),
    box: { x: 0, y: 0, w: Number(round(b.w)), h: Number(round(b.h)) },
  };
}

// ---- Einfache SVG-Dateien ------------------------------------------------------------------------------------------

const attr = (tag: string, name: string): string | null => {
  const match = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);
  return match ? (match[2] ?? match[3]) : null;
};
const numAttr = (tag: string, name: string, fallback = 0) => {
  const value = attr(tag, name);
  const parsedValue = value === null ? NaN : parseFloat(value);
  return Number.isFinite(parsedValue) ? parsedValue : fallback;
};

/**
 * Macht aus einer einfachen SVG-Datei (z. B. aus Figma, Illustrator, Inkscape oder von einer KI geschrieben) einen
 * Pfad. Unterstützt: path, polygon, polyline, rect, circle, ellipse (Flächen; fill="none" wird übersprungen),
 * fill-rule="evenodd" und <title> als Name. Nicht unterstützt: transform, Text, eingebettete Bilder – dann gibt es
 * eine klare Fehlermeldung.
 */
export function svgToPath(svg: string): { path: string; box: PathBox; colors: string[]; title?: string } {
  const title = /<title[^>]*>([^<]{1,60})<\/title>/i.exec(svg)?.[1].trim() || undefined;
  const cleaned = svg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(defs|clipPath|mask|metadata|title|desc|style)\b[\s\S]*?<\/\1>/gi, "");
  const root = /<svg\b[^>]*>/i.exec(cleaned);
  if (!root) throw new PathError("Keine <svg>-Datei.");
  if (/<(text|image|use|foreignObject)\b/i.test(cleaned))
    throw new PathError("Die SVG enthält Text, Bilder oder <use>. Bitte vorher in Pfade umwandeln.");
  if (/\stransform\s*=/i.test(cleaned.slice(root.index + root[0].length)))
    throw new PathError(
      "Die SVG nutzt transform. Bitte „Transformation anwenden“ bzw. „In Pfade umwandeln“ und neu speichern – oder die Koordinaten direkt in den Pfad schreiben.",
    );
  const parts: string[] = [];
  const colors: string[] = [];
  for (const match of cleaned.matchAll(/<(path|polygon|polyline|rect|circle|ellipse)\b[^>]*>/gi)) {
    const tag = match[0];
    const kind = match[1].toLowerCase();
    const fill = attr(tag, "fill");
    if (fill && fill.toLowerCase() === "none") continue;
    if (fill && /^#[0-9a-f]{3,8}$/i.test(fill)) colors.push(fill.toLowerCase());
    if (kind === "path") {
      const d = attr(tag, "d");
      if (d) parts.push(d);
    } else if (kind === "polygon" || kind === "polyline") {
      const values = (attr(tag, "points") ?? "")
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (values.length >= 4 && values.every(Number.isFinite)) {
        const pairs: string[] = [];
        for (let i = 0; i + 1 < values.length; i += 2) pairs.push(`${values[i]} ${values[i + 1]}`);
        parts.push(`M${pairs.join("L")}Z`);
      }
    } else if (kind === "rect") {
      const x = numAttr(tag, "x");
      const y = numAttr(tag, "y");
      const w = numAttr(tag, "width");
      const h = numAttr(tag, "height");
      let rx = numAttr(tag, "rx", NaN);
      let ry = numAttr(tag, "ry", NaN);
      if (!Number.isFinite(rx)) rx = Number.isFinite(ry) ? ry : 0;
      if (!Number.isFinite(ry)) ry = rx;
      rx = Math.min(rx, w / 2);
      ry = Math.min(ry, h / 2);
      if (w > 0 && h > 0)
        parts.push(
          rx > 0
            ? `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`
            : `M${x} ${y}H${x + w}V${y + h}H${x}Z`,
        );
    } else {
      const cx = numAttr(tag, "cx");
      const cy = numAttr(tag, "cy");
      const rx = kind === "circle" ? numAttr(tag, "r") : numAttr(tag, "rx");
      const ry = kind === "circle" ? rx : numAttr(tag, "ry");
      if (rx > 0 && ry > 0)
        parts.push(`M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`);
    }
  }
  if (!parts.length)
    throw new PathError("In der SVG wurde keine gefüllte Fläche gefunden (path, polygon, rect, circle, ellipse).");
  const evenOdd = /fill-rule\s*[:=]\s*["']?evenodd/i.test(cleaned);
  const segs = evenOdd ? evenOddToNonzero(parsePath(parts.join(" "))) : parsePath(parts.join(" "));
  // Die Form bekommt die engen Grenzen ihrer Flächen; leerer Rand aus der viewBox fällt weg.
  const box = pathBounds(segs);
  return {
    path: segsToPath(segs, p => ({ x: p.x - box.x, y: p.y - box.y })),
    box: { x: 0, y: 0, w: Number(round(box.w)), h: Number(round(box.h)) },
    colors: [...new Set(colors)],
    title,
  };
}
