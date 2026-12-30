import { PITCH_HEIGHT, PITCH_WIDTH, type CoachPitch } from "./model";
import type { CoachSport } from "./sports";

type Field = { length: number; width: number; margin: number; zone?: number };
export type FieldPoint = readonly [number, number];

/** Metres (yards for gridiron). `zone` is where a close-up of one end begins. */
const fields = {
  rugby: { length: 120, width: 70, margin: 5, zone: 85 },
  football: { length: 105, width: 68, margin: 3.5, zone: 72 },
  "ice-hockey": { length: 60, width: 30, margin: 1.6, zone: 36.8 },
  basketball: { length: 28, width: 15, margin: 1.1 },
  handball: { length: 40, width: 20, margin: 1.25 },
  volleyball: { length: 18, width: 9, margin: 1.5 },
  tennis: { length: 23.77, width: 10.97, margin: 2.2, zone: 4.7 },
  "table-tennis": { length: 2.74, width: 1.525, margin: 0.36 },
  badminton: { length: 13.4, width: 6.1, margin: 1, zone: 0.6 },
  "field-hockey": { length: 91.4, width: 55, margin: 3, zone: 67.8 },
  futsal: { length: 40, width: 20, margin: 1.5 },
  "american-football": { length: 120, width: 160 / 3, margin: 3, zone: 86 },
} satisfies Record<CoachSport, Field>;

/**
 * How metres of a rugby field map to the stored board units. "classic" keeps the fixed margins and independent axes of
 * the first boards, so every rugby play saved so far stays where it is. "metric" places metres to scale, as for all
 * other sports. The camera (view.ts) shows both true to scale.
 */
export const RUGBY_BOARD = "classic" as "classic" | "metric";

/** The board retains its 1000 × 620 authoring coordinates. Field geometry uses metres (yards for gridiron). */
export function coachFieldLayout(sport: CoachSport, pitch: CoachPitch) {
  const field: Field = fields[sport];
  const { length, width } = field;
  if (sport === "rugby" && RUGBY_BOARD === "classic") {
    const start = pitch === "half" ? 60 : pitch === "22" ? 88 : 0;
    const scaleX = 928 / (length - start);
    const scaleY = 544 / width;
    const tx = 36 - start * scaleX;
    const matrix = [scaleX, 0, 0, scaleY, tx, 38];
    const project = ([x, y]: FieldPoint): FieldPoint => [tx + x * scaleX, 38 + y * scaleY];
    const box = { x0: start - (start ? 2.4 : 4.5), x1: length + (start ? 2.4 : 4.5), y0: -4.5, y1: width + 4.5 };
    return { field, scale: scaleX, project, matrix, box, left: 36, top: 38, width: 928, height: 544 };
  }
  // Three metres and a half around a rugby field as on the other large pitches when it is measured to scale.
  const margin = sport === "rugby" ? 3.5 : field.margin;
  const closeUp = pitch === "penalty-area" || pitch === "22" || pitch === "zone" || pitch === "service";
  const x0 = closeUp ? (field.zone ?? length / 2 - margin) : pitch === "half" ? length / 2 - margin * 0.65 : -margin;
  const x1 = pitch === "service" && sport === "tennis" ? 19.07 : length + margin;
  const y0 = -margin;
  const y1 = width + margin;
  const rotate = pitch === "penalty-area" || (pitch === "zone" && (sport === "ice-hockey" || sport === "field-hockey"));
  const viewWidth = rotate ? y1 - y0 : x1 - x0;
  const viewHeight = rotate ? x1 - x0 : y1 - y0;
  const scale = Math.min((PITCH_WIDTH - 42) / viewWidth, (PITCH_HEIGHT - 38) / viewHeight);
  const left = (PITCH_WIDTH - viewWidth * scale) / 2;
  const top = (PITCH_HEIGHT - viewHeight * scale) / 2;
  const tx = left - (rotate ? y0 : x0) * scale;
  const ty = top + (rotate ? x1 : -y0) * scale;
  const matrix = rotate ? [0, -scale, scale, 0, tx, ty] : [scale, 0, 0, scale, tx, ty];
  const project = ([x, y]: FieldPoint): FieldPoint =>
    rotate ? [tx + y * scale, ty - x * scale] : [tx + x * scale, ty + y * scale];
  return {
    field,
    scale,
    project,
    matrix,
    box: { x0, x1, y0, y1 },
    left,
    top,
    width: viewWidth * scale,
    height: viewHeight * scale,
  };
}

const path = (d: string, attrs = "") => `<path d="${d}" ${attrs}/>`;
const rect = (x: number, y: number, width: number, height: number, attrs = "") =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" ${attrs}/>`;
const circle = (x: number, y: number, r: number, attrs = "") => `<circle cx="${x}" cy="${y}" r="${r}" ${attrs}/>`;
const spot = (x: number, y: number, r: number) => circle(x, y, r, 'fill="currentColor" stroke="none"');
const vertical = (xs: number[], height: number, attrs = "") => path(xs.map(x => `M${x} 0V${height}`).join(" "), attrs);
const bothEnds = (length: number, markup: string) =>
  markup + `<g transform="translate(${length} 0) scale(-1 1)">${markup}</g>`;

/** Areas painted in a second colour carry a class of their own; the surface decides on the colour. */
const area = (shape: string) => `<g data-field-area="" fill="var(--area)" stroke="none">${shape}</g>`;

function corners(length: number, width: number, radius: number) {
  const arc = path(`M${radius} 0A${radius} ${radius} 0 0 1 0 ${radius}`);
  return bothEnds(length, arc + `<g transform="translate(0 ${width}) scale(1 -1)">${arc}</g>`);
}

function soccerField() {
  const { length, width } = fields.football;
  const centre = width / 2;
  const halfGoal = 7.32 / 2;
  const box = (depth: number, label: string) => {
    const from = centre - halfGoal - depth;
    const to = centre + halfGoal + depth;
    return path(`M0 ${from}H${depth}V${to}H0`, `data-field-mark="${label}"`);
  };
  const arc = Math.sqrt(9.15 ** 2 - (16.5 - 11) ** 2);
  const end =
    box(16.5, "penalty-area") +
    box(5.5, "goal-area") +
    spot(11, centre, 0.24) +
    path(`M16.5 ${centre - arc}A9.15 9.15 0 0 1 16.5 ${centre + arc}`, 'data-field-mark="penalty-arc"');
  return (
    rect(0, 0, length, width, 'data-field-boundary=""') +
    vertical([length / 2], width) +
    circle(length / 2, centre, 9.15, 'data-field-mark="centre-circle"') +
    spot(length / 2, centre, 0.24) +
    corners(length, width, 1) +
    bothEnds(length, end)
  );
}

function rugbyField() {
  const { length, width } = fields.rugby;
  const across = [15, 50, 70, 105].map(x => [5, 15, 35, 55, 65].map(y => `M${x} ${y - 2.5}v5`).join(" ")).join(" ");
  return (
    area(rect(0, 0, 10, width) + rect(length - 10, 0, 10, width)) +
    rect(0, 0, length, width, 'data-field-boundary=""') +
    vertical([10, 32, 60, 88, 110], width) +
    path("M59.75 35h.5") +
    path([5, 15, 55, 65].map(y => `M10 ${y}H110`).join(" "), 'stroke-dasharray="5 5" opacity=".72"') +
    path(across, 'opacity=".72"')
  );
}

function rink() {
  const { length, width } = fields["ice-hockey"];
  // Blue lines stand 22.86 m from the end boards.
  const blue = 22.86;
  const end =
    `<path d="M4 1.3V28.7" stroke="#c9485a"/>` +
    path("M4 13.17H5.5A1.83 1.83 0 0 1 5.5 16.83H4Z", 'fill="#bfe2f2" stroke="#c9485a"') +
    path("M0 10.73L4 11.65 M0 19.27L4 18.35", 'stroke="#d07885"') +
    [8, 22]
      .map(
        y =>
          circle(10, y, 4.5, 'stroke="#c9485a"') +
          circle(10, y, 0.3, 'fill="#c9485a" stroke="none"') +
          path(
            `M9.1 ${y - 0.3}h-.9v-.9M10.9 ${y - 0.3}h.9v-.9M9.1 ${y + 0.3}h-.9v.9M10.9 ${y + 0.3}h.9v.9`,
            'stroke="#c9485a" opacity=".8"',
          ) +
          circle(blue + 1.5, y, 0.3, 'fill="#c9485a" stroke="none"'),
      )
      .join("");
  return `${vertical([blue, length - blue], width, 'stroke="#2f6fbb" stroke-width=".34"')}
    ${vertical([30], width, 'stroke="#c9485a" stroke-width=".34"')}
    ${circle(30, 15, 4.5, 'stroke="#2f6fbb"')}${circle(30, 15, 0.16, 'fill="#2f6fbb" stroke="none"')}
    ${bothEnds(length, end)}`;
}

function basketballCourt() {
  const { length, width } = fields.basketball;
  const radial = 6.75;
  const ring = 1.575;
  const side = 0.9;
  const meet = ring + Math.sqrt(radial ** 2 - (width / 2 - side) ** 2);
  const end =
    area(rect(0, 5.05, 5.8, 4.9)) +
    path("M0 5.05H5.8V9.95H0", 'data-field-mark="lane"') +
    path("M5.8 5.7A1.8 1.8 0 0 1 5.8 9.3") +
    path("M5.8 5.7A1.8 1.8 0 0 0 5.8 9.3", 'stroke-dasharray=".35 .35" opacity=".8"') +
    path(`M0 ${side}H${meet}A${radial} ${radial} 0 0 1 ${meet} ${width - side}H0`, 'data-field-mark="three-point"') +
    path(`M1.2 6.2H${ring}A1.3 1.3 0 0 1 ${ring} 8.8H1.2`, 'opacity=".8"');
  return (
    area(circle(length / 2, width / 2, 1.8)) +
    rect(0, 0, length, width, 'data-field-boundary=""') +
    vertical([length / 2], width) +
    circle(length / 2, width / 2, 1.8) +
    bothEnds(length, end)
  );
}

function roundGoalArea(centre: number, halfGoal: number, radius: number, attrs = "") {
  const top = centre - halfGoal;
  const bottom = centre + halfGoal;
  const cutoff = Math.max(0, top - radius);
  const side = radius > top ? Math.sqrt(radius ** 2 - top ** 2) : 0;
  return path(
    `M${side} ${cutoff}A${radius} ${radius} 0 0 1 ${radius} ${top}V${bottom}A${radius} ${radius} 0 0 1 ${side} ${2 * centre - cutoff}`,
    attrs,
  );
}

function indoorGoalCourt(sport: "handball" | "futsal") {
  const { length, width } = fields[sport];
  const handball = sport === "handball";
  const centre = width / 2;
  const half = handball ? 1.5 : 1.58;
  const marks = handball
    ? roundGoalArea(centre, 1.5, 9, 'stroke-dasharray=".3 .3" opacity=".9"') + path("M7 9.5v1M4 9.925v.15")
    : spot(6, centre, 0.13) + spot(10, centre, 0.13);
  const end = roundGoalArea(centre, half, 6, 'data-field-mark="goal-area"');
  return (
    area(bothEnds(length, roundGoalArea(centre, half, 6))) +
    rect(0, 0, length, width, 'data-field-boundary=""') +
    vertical([length / 2], width) +
    circle(length / 2, centre, handball ? 2 : 3) +
    spot(length / 2, centre, 0.13) +
    bothEnds(length, end + marks) +
    (handball ? "" : corners(length, width, 0.25))
  );
}

function racketCourt(sport: "tennis" | "badminton" | "table-tennis", pitch: CoachPitch) {
  const { length, width } = fields[sport];
  const centre = length / 2;
  if (sport === "table-tennis")
    return rect(0, 0, length, width, 'data-field-boundary=""') + path(`M0 ${width / 2}H${length}`, 'opacity=".85"');
  const tennis = sport === "tennis";
  const alley = tennis ? (width - 8.23) / 2 : (width - 5.18) / 2;
  const service = centre - (tennis ? 6.4 : 1.98);
  const singles = path(`M0 ${alley}H${length}M0 ${width - alley}H${length}`);
  const serviceLines = tennis
    ? path(
        `M${service} ${alley}V${width - alley}M${length - service} ${alley}V${width - alley}M${service} ${width / 2}H${length - service}`,
      ) + bothEnds(length, path(`M0 ${width / 2}h.10`))
    : vertical([0.76, service, length - service, length - 0.76], width) +
      bothEnds(length, path(`M0 ${width / 2}H${service}`));
  const alleys = pitch === "doubles" ? "" : area(rect(0, 0, length, alley) + rect(0, width - alley, length, alley));
  return alleys + rect(0, 0, length, width, 'data-field-boundary=""') + singles + serviceLines;
}

function volleyballCourt() {
  return (
    area(rect(6, 0, 6, 9)) +
    rect(0, 0, 18, 9, 'data-field-boundary=""') +
    vertical([6, 9, 12], 9) +
    path("M6 -.4v-.35M6 -1.1v-.35M12 -.4v-.35M12 -1.1v-.35M6 9.4v.35M6 10.1v.35M12 9.4v.35M12 10.1v.35") +
    bothEnds(18, path("M-.2 0h-.15M-.2 9h-.15"))
  );
}

function fieldHockey() {
  const { length, width } = fields["field-hockey"];
  const centre = width / 2;
  const end =
    roundGoalArea(centre, 1.83, 14.63, 'data-field-mark="shooting-circle"') +
    roundGoalArea(centre, 1.83, 19.63, 'stroke-dasharray=".3 3" opacity=".8"') +
    spot(6.475, centre, 0.15) +
    path("M-.3 15.67H0M-.3 39.33H0M-.3 20.67H0M-.3 34.33H0");
  return (
    area(bothEnds(length, roundGoalArea(centre, 1.83, 14.63))) +
    rect(0, 0, length, width, 'data-field-boundary=""') +
    vertical([22.9, length / 2, length - 22.9], width) +
    bothEnds(length, end)
  );
}

function gridiron(numbers: boolean, turned: boolean) {
  const { length, width } = fields["american-football"];
  const short = Array.from({ length: 99 }, (_, i) => i + 11)
    .filter(x => x % 5 !== 0)
    .map(x => `M${x} .17v.67 M${x} 19.67v.67 M${x} ${width - 20.34}v.67 M${x} ${width - 0.84}v.67`)
    .join(" ");
  // The numbers stand upright for whoever looks at the board, whichever way the field lies.
  const figure = (x: number, y: number, text: string) =>
    `<text transform="translate(${x} ${y})${turned ? " rotate(90)" : ""}" text-anchor="middle" dominant-baseline="central">${text}</text>`;
  const labels = numbers
    ? [10, 20, 30, 40, 50, 40, 30, 20, 10]
        .map(
          (yards, index) =>
            figure(20 + index * 10, 8, String(yards)) + figure(20 + index * 10, width - 8, String(yards)),
        )
        .join("")
    : "";
  return (
    area(rect(0, 0, 10, width) + rect(length - 10, 0, 10, width)) +
    rect(0, 0, length, width, 'data-field-boundary=""') +
    vertical(
      Array.from({ length: 21 }, (_, i) => 10 + i * 5),
      width,
      'opacity=".9"',
    ) +
    path(short, 'opacity=".8"') +
    `<g fill="currentColor" stroke="none" font-size="4" font-weight="800" opacity=".78">${labels}</g>`
  );
}

/** Lines and painted areas in metres, drawn with currentColor and `--area`. */
export function fieldMarkings(sport: CoachSport, pitch: CoachPitch, { detail = true, turned = false } = {}) {
  switch (sport) {
    case "rugby":
      return rugbyField();
    case "football":
      return soccerField();
    case "ice-hockey":
      return rink();
    case "basketball":
      return basketballCourt();
    case "handball":
    case "futsal":
      return indoorGoalCourt(sport);
    case "volleyball":
      return volleyballCourt();
    case "tennis":
    case "table-tennis":
    case "badminton":
      return racketCourt(sport, pitch);
    case "field-hockey":
      return fieldHockey();
    case "american-football":
      return gridiron(detail, turned);
  }
}
