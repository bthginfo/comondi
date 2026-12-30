import { contrast, hexToOklch, isHexColor, normalizeHex, oklchToHex } from "../cms-accent";
import { coachFieldLayout, fieldMarkings } from "./field-layout";
import type { CoachPitch } from "./model";
import { drawStanding } from "./standing";
import type { CoachSport } from "./sports";
import { applyMatrix, invertMatrix, type CoachView, type Inset } from "./view";

/** The field as it is, a dark board with chalk, or ink on white paper for the printer. */
export type CoachLook = "field" | "board" | "paper";
export type CoachMaterial =
  "grass" | "turf" | "clay" | "ice" | "parquet" | "vinyl" | "mat" | "table" | "slate" | "plain";

interface Ground {
  material: CoachMaterial;
  base: string;
  /** Second tone: mowing stripes or planks. */
  second?: string;
  around: string;
  line: string;
  /** Painted areas; "club" takes the colour of the website. */
  area: string;
  /** Mowing stripes over the length. */
  stripes?: number;
}

const grounds: Record<CoachSport, Ground> = {
  rugby: {
    material: "grass",
    base: "#3a8143",
    second: "#33763d",
    around: "#27592f",
    line: "#f6fbf1",
    area: "#1c4a2580",
    stripes: 24,
  },
  football: {
    material: "grass",
    base: "#3c8746",
    second: "#337a3e",
    around: "#275c31",
    line: "#f6fbf1",
    area: "none",
    stripes: 20,
  },
  "american-football": {
    material: "grass",
    base: "#35793e",
    second: "#2f7038",
    around: "#23522b",
    line: "#f6fbf1",
    area: "club",
    stripes: 24,
  },
  "field-hockey": {
    material: "turf",
    base: "#2b6cab",
    second: "#2866a3",
    around: "#2f7d4c",
    line: "#f7fbff",
    area: "#1f568f80",
    stripes: 12,
  },
  "ice-hockey": { material: "ice", base: "#eaf3f8", around: "#27333d", line: "#2f6fbb", area: "none" },
  basketball: {
    material: "parquet",
    base: "#d9a366",
    second: "#d09758",
    around: "#8d5a32",
    line: "#ffffff",
    area: "club",
  },
  futsal: { material: "vinyl", base: "#1f8a83", around: "#d6a46a", line: "#ffffff", area: "#17726c" },
  handball: { material: "vinyl", base: "#2f74b5", around: "#d6a46a", line: "#ffffff", area: "#255f99" },
  volleyball: { material: "vinyl", base: "#de7c43", around: "#22697f", line: "#ffffff", area: "#cf6b35" },
  badminton: { material: "mat", base: "#2a8a5d", around: "#5c6a72", line: "#ffffff", area: "#23774f" },
  tennis: { material: "clay", base: "#c4683f", around: "#a9552f", line: "#fff8ef", area: "#00000014" },
  "table-tennis": { material: "table", base: "#1f5c9e", around: "#7f3238", line: "#ffffff", area: "none" },
};
const plain = {
  field: { material: "plain", base: "#f4f6f3", around: "#f4f6f3", line: "#aab5ae", area: "none" },
  board: { material: "slate", base: "#1e2c29", around: "#1e2c29", line: "#e9f0ea", area: "#ffffff0d" },
  paper: { material: "plain", base: "#ffffff", around: "#ffffff", line: "#66737a", area: "#1f2a2e0f" },
} satisfies Record<CoachLook, Ground>;

export function coachGround(sport: CoachSport, pitch: CoachPitch, look: CoachLook = "field"): Ground {
  return look !== "field" || pitch === "whiteboard" ? plain[look] : grounds[sport];
}
/** Ink on the ground is dark: ice, a white board, paper. */
export const paleGround = (sport: CoachSport, pitch: CoachPitch, look: CoachLook = "field") =>
  hexToOklch(coachGround(sport, pitch, look).base).l > 0.8;

/** Arrows and words are dark on it: pale ground, and wood, on which white would drown. */
export const darkInk = (sport: CoachSport, pitch: CoachPitch, look: CoachLook = "field") =>
  paleGround(sport, pitch, look) ||
  (look === "field" && pitch !== "whiteboard" && coachGround(sport, pitch, look).material === "parquet");

/** The colour of the website as paint under white lines. */
function clubPaint(color: string | undefined, base: string) {
  if (!isHexColor(color)) return hexToOklch(base).l > 0.6 ? "#7a4a2a" : "#1f4e7a";
  const { l: light, c, h } = hexToOklch(normalizeHex(color));
  let l = Math.min(light, 0.5);
  while (l > 0.2 && contrast(oklchToHex({ l, c, h }), "#ffffff") < 4) l -= 0.03;
  return oklchToHex({ l: Math.max(l, 0.24), c, h });
}

const n = (value: number) => Math.round(value * 100) / 100;

export interface FloorOptions {
  /** Unique prefix for gradients and patterns of this picture. */
  key: string;
  look?: CoachLook;
  /** Small pictures leave out texture, reflections and lettering. */
  detail?: boolean;
  /** Tangent of the tilt: goals and nets rise by it. */
  lift?: number;
  /** Address of a seamless texture tile (coach-texture.ts), 256 units wide. */
  texture?: string;
  /** How far the ground continues beyond the picture, in picture units: seen from the stand, more of it shows. */
  bleed?: Inset;
  /** First colour of the website, for painted areas. */
  club?: string;
}

/** Ground, markings, light and everything that stands on the field, in picture units. */
export function drawFloor(
  sport: CoachSport,
  pitch: CoachPitch,
  view: CoachView,
  { key, look = "field", detail = true, lift = 0, texture, bleed, club }: FloorOptions,
) {
  const ground = coachGround(sport, pitch, look);
  const { width, height } = view;
  const real = look === "field" && pitch !== "whiteboard";
  const { top: above = 0, right: beyond = 0, bottom: below = 0, left: before = 0 } = bleed ?? {};
  const cover = `x="${n(-before)}" y="${n(-above)}" width="${n(width + before + beyond)}" height="${n(height + above + below)}"`;
  const defs: string[] = [];
  const parts = [`<rect ${cover} fill="${ground.around}"/>`];

  if (view.metric) {
    const { field } = coachFieldLayout(sport, pitch);
    const { length, width: across } = field;
    const matrix = view.metric.map(value => Math.round(value * 1e4) / 1e4).join(" ");
    const painted: string[] = [];
    const block = (x: number, y: number, w: number, h: number, fill: string, extra = "") =>
      `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra}/>`;
    if (real) {
      if (ground.stripes) {
        // The mower turns far beyond the lines: grass and stripes fill the whole picture, a little darker outside.
        const step = length / ground.stripes;
        const grass = ground.material === "grass";
        const back = invertMatrix(view.metric);
        const [near, far] = [applyMatrix(back, -before, -above), applyMatrix(back, width + beyond, height + below)];
        const [left, right] = grass ? [Math.min(near.x, far.x), Math.max(near.x, far.x)] : [0, length];
        const [top, bottom] = grass ? [Math.min(near.y, far.y), Math.max(near.y, far.y)] : [0, across];
        painted.push(block(left, top, right - left, bottom - top, ground.base));
        for (let index = Math.floor(left / step); index * step < right; index++) {
          if (index % 2) continue;
          const from = Math.max(left, index * step);
          const to = Math.min(right, (index + 1) * step);
          if (to > from) painted.push(block(from, top, to - from, bottom - top, ground.second!));
        }
        if (grass)
          painted.push(
            `<path d="M${n(left)} ${n(top)}H${n(right)}V${n(bottom)}H${n(left)}ZM0 0V${n(across)}H${length}V0Z" fill="#06180c" fill-opacity=".2" fill-rule="evenodd"/>`,
          );
      } else if (ground.material === "ice") {
        defs.push(
          `<linearGradient id="${key}-ice" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8fcfe"/><stop offset=".55" stop-color="#e6f0f6"/><stop offset="1" stop-color="#d3e3ec"/></linearGradient>`,
        );
        painted.push(block(0, 0, length, across, `url(#${key}-ice)`, ' rx="8.5"'));
      } else if (ground.material === "table") {
        // Legs and edge lie below the top; the shadow falls onto the floor of the hall.
        painted.push(
          block(0.03, 0.06, length + 0.05, across + 0.07, "#1b0508", ' rx=".03" opacity=".36"'),
          block(-0.012, -0.012, length + 0.024, across + 0.03, "#0e2440", ' rx=".012"'),
          block(0, 0, length, across, ground.base),
        );
      } else if (ground.material === "mat") {
        painted.push(
          block(-0.72, -0.72, length + 1.44, across + 1.44, "#1d6646", ' rx=".05"'),
          block(0, 0, length, across, ground.base),
        );
      } else painted.push(block(0, 0, length, across, ground.base));

      if (ground.material === "parquet" || ground.around === "#d6a46a") {
        // Planks lie along the court. One tile of eight rows is enough for the whole hall.
        const row = sport === "basketball" ? 0.24 : 0.34;
        const long = row * 11;
        const tones = [0.1, 0, 0.16, 0.05, 0.13, 0.02, 0.09, 0.18];
        const planks = tones
          .map((tone, index) => {
            const cut = ((index * 5) % 11) * row;
            return `<rect x="${n(cut - long)}" y="${n(index * row)}" width="${n(long)}" height="${row}" fill="#5b2f0f" opacity="${tone}"/><rect x="${n(cut)}" y="${n(index * row)}" width="${n(long)}" height="${row}" fill="#5b2f0f" opacity="${n(0.17 - tone * 0.8)}"/><path d="M${n(cut)} ${n(index * row)}v${row}" stroke="#4a260c" stroke-width="${n(row * 0.05)}" opacity=".5"/>`;
          })
          .join("");
        defs.push(
          `<pattern id="${key}-planks" width="${n(long)}" height="${n(row * tones.length)}" patternUnits="userSpaceOnUse" patternTransform="matrix(${matrix})">${planks}<path d="${tones.map((_, index) => `M0 ${n(index * row)}H${n(long)}`).join("")}" stroke="#4a260c" stroke-width="${n(row * 0.045)}" opacity=".34"/></pattern>`,
        );
      }
    }
    if (real && ground.around === "#d6a46a") parts.push(`<rect ${cover} fill="url(#${key}-planks)"/>`);
    parts.push(`<g transform="matrix(${matrix})">${painted.join("")}</g>`);
    if (ground.material === "parquet") {
      defs.push(
        `<clipPath id="${key}-court"><rect width="${length}" height="${across}" transform="matrix(${matrix})"/></clipPath>`,
      );
      parts.push(`<rect ${cover} fill="url(#${key}-planks)" clip-path="url(#${key}-court)"/>`);
    }
    if (real && ground.material === "ice") {
      // The boards: a white wall with a yellow kick plate, seen from above as a rail around the ice.
      const wall = Array.from({ length: lift ? 9 : 1 }, (_, index) => {
        const rise = n(-(index / 8) * 1.07 * view.scale * lift);
        const top = index === (lift ? 8 : 0);
        return `<g transform="translate(0 ${rise})"><rect x="-.16" y="-.16" width="${length + 0.32}" height="${across + 0.32}" rx="8.66" transform="matrix(${matrix})" fill="none" stroke="${top ? "#fdfefe" : index < 2 ? "#f2c230" : "#d5dee4"}" stroke-width=".32"/></g>`;
      }).join("");
      parts.push(
        `<rect x="-.1" y="-.1" width="${length + 1}" height="${across + 1}" rx="9" transform="matrix(${matrix})" fill="none" stroke="#0b1218" stroke-width=".9" opacity=".4"/>${wall}`,
      );
      if (!lift)
        parts.push(
          `<rect x=".08" y=".08" width="${length - 0.16}" height="${across - 0.16}" rx="8.4" transform="matrix(${matrix})" fill="none" stroke="#f2c230" stroke-width=".12"/>`,
        );
    }

    const stroke =
      Math.max(look === "field" ? 1.5 : 1.7, Math.min(4.2, view.scale * (look === "field" ? 0.13 : 0.12))) / view.scale;
    let marks = fieldMarkings(sport, pitch, { detail, turned: view.turned }).replaceAll(
      "var(--area)",
      ground.area === "club" ? clubPaint(club, ground.base) : ground.area,
    );
    if (look !== "field" && sport === "ice-hockey")
      // Without coloured ice red and blue lines become one ink.
      marks = marks.replaceAll(/#(?:c9485a|2f6fbb|d07885)/gu, "currentColor").replaceAll("#bfe2f2", ground.area);
    parts.push(
      `<g data-field-geometry="" transform="matrix(${matrix})" color="${ground.line}" fill="none" stroke="currentColor" stroke-width="${Math.round(stroke * 1e4) / 1e4}" stroke-linejoin="round"${look === "field" ? ' opacity=".93"' : look === "board" ? ' opacity=".62"' : ""}>${sport === "ice-hockey" && look !== "field" ? `<rect width="${length}" height="${across}" rx="8.5"/>` : ""}${marks}</g>`,
    );
  } else {
    const gap = 34;
    defs.push(
      `<pattern id="${key}-dots" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse"><circle cx="${gap / 2}" cy="${gap / 2}" r="1.15" fill="${ground.line}" opacity="${look === "board" ? ".3" : ".8"}"/></pattern>`,
    );
    parts.push(`<rect ${cover} fill="url(#${key}-dots)"/>`);
  }

  if (detail && texture) {
    defs.push(
      `<pattern id="${key}-tile" width="256" height="256" patternUnits="userSpaceOnUse"><image href="${texture}" width="256" height="256"/></pattern>`,
    );
    parts.push(`<rect data-coach-texture="" ${cover} fill="url(#${key}-tile)"/>`);
  }
  if (look === "board") {
    defs.push(
      `<radialGradient id="${key}-dust" gradientUnits="userSpaceOnUse" cx="${n(width * 0.38)}" cy="${n(height * 0.42)}" r="${n(Math.max(width, height) * 0.95)}"><stop offset="0" stop-color="#cfe0d8" stop-opacity=".1"/><stop offset=".5" stop-color="#cfe0d8" stop-opacity=".04"/><stop offset=".8" stop-color="#cfe0d8" stop-opacity="0"/></radialGradient>`,
    );
    parts.push(`<rect ${cover} fill="url(#${key}-dust)"/>`);
  }
  if (real) {
    const shiny = ground.material === "vinyl" || ground.material === "parquet" || ground.material === "ice";
    if (shiny && detail && view.metric) {
      // Lamps under the roof, mirrored by the floor.
      const { field } = coachFieldLayout(sport, pitch);
      const ice = ground.material === "ice";
      const matrix = view.metric.map(value => Math.round(value * 1e4) / 1e4).join(" ");
      defs.push(
        `<radialGradient id="${key}-lamp"><stop offset="0" stop-color="#fff" stop-opacity="${ice ? ".55" : ".13"}"/><stop offset=".5" stop-color="#fff" stop-opacity="${ice ? ".2" : ".05"}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
        `<clipPath id="${key}-floor"><rect width="${field.length}" height="${field.width}"${ice ? ' rx="8.5"' : ""} transform="matrix(${matrix})"/></clipPath>`,
      );
      const lamps = [0.1, 0.3, 0.5, 0.7, 0.9]
        .flatMap((x, column) => [0.2, 0.72].map(y => [x + (y > 0.5 ? 0.06 : 0), y + (column % 2) * 0.07]))
        .map(
          ([x, y]) =>
            `<ellipse cx="${n(width * x)}" cy="${n(height * y)}" rx="${n(Math.max(width, height) * 0.03)}" ry="${n(height * 0.24)}" fill="url(#${key}-lamp)"/>`,
        );
      parts.push(`<g clip-path="url(#${key}-floor)">${lamps.join("")}</g>`);
    }
    const shade = ground.material === "ice" ? 0.2 : 0.4;
    defs.push(
      `<radialGradient id="${key}-light" gradientUnits="userSpaceOnUse" cx="${n(width * 0.44)}" cy="${n(height * 0.36)}" r="${n(Math.hypot(width, height) * 0.62)}"><stop offset="0" stop-color="#fffbe2" stop-opacity="${ground.material === "ice" ? 0 : 0.17}"/><stop offset=".45" stop-color="#fffbe2" stop-opacity="0"/><stop offset=".46" stop-color="#03110a" stop-opacity="0"/><stop offset="1" stop-color="#03110a" stop-opacity="${shade}"/></radialGradient>`,
    );
    parts.push(`<rect ${cover} fill="url(#${key}-light)"/>`);
  }
  if (view.metric) parts.push(`<g data-coach-standing="">${drawStanding(sport, view, look, lift, detail)}</g>`);
  return `<defs>${defs.join("")}</defs>${parts.join("")}`;
}
