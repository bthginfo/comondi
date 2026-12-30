// Every shade of one hue for the colour wheel, evenly spaced to the eye (OKLab). Between black, white and the most
// colourful shade a screen can show lies everything a hue has; the field in the middle of the wheel is that triangle
// pulled into a square: more colour to the right, more light to the top.
import { hexToOklch, oklchToHex } from "@/lib/cms-accent";

export type Shade = { hue: number; colour: number; light: number };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Linear red, green and blue of a point in OKLab. */
function linear(l: number, a: number, b: number): [number, number, number] {
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ];
}
const direction = (hue: number) => [Math.cos((hue * Math.PI) / 180), Math.sin((hue * Math.PI) / 180)] as const;
const shown = (rgb: readonly number[]) => rgb.every(channel => channel > -0.0005 && channel < 1.0005);

const peaks = new Map<number, { l: number; c: number }>();
/** The most colourful shade of a hue. */
export function peakOf(hue: number) {
  const key = ((Math.round(hue) % 360) + 360) % 360;
  const known = peaks.get(key);
  if (known) return known;
  const [x, y] = direction(key);
  let best = { l: 0.6, c: 0 };
  for (let l = 0.4; l < 0.98; l += 0.01) {
    let low = best.c,
      high = 0.4;
    if (!shown(linear(l, x * low, y * low))) continue;
    while (high - low > 0.0005) {
      const middle = (low + high) / 2;
      if (shown(linear(l, x * middle, y * middle))) low = middle;
      else high = middle;
    }
    if (low > best.c) best = { l, c: low };
  }
  peaks.set(key, best);
  return best;
}

export function shadeToHex({ hue, colour, light }: Shade): string {
  const peak = peakOf(hue);
  return oklchToHex({ l: light * (1 - colour * (1 - peak.l)), c: light * colour * peak.c, h: hue });
}

/** Where a colour lies on the wheel and in the field. A grey has no hue of its own and keeps the last one. */
export function shadeOf(hex: string, lastHue = 0): Shade {
  const { l, c, h } = hexToOklch(hex);
  const hue = c < 0.012 ? lastHue : h;
  const peak = peakOf(hue);
  const share = Math.min(1, c / peak.c);
  const light = clamp(l + share * (1 - peak.l));
  return { hue, colour: light ? clamp(share / light) : 0, light };
}

/** The colour wheel as a gradient, starting at the top like a clock. */
export const wheel = `conic-gradient(${Array.from({ length: 37 }, (_, step) =>
  oklchToHex({ l: 0.76, c: 0.135, h: step * 10 }),
).join(", ")})`;

/** Paints the field of one hue. */
export function paintField(canvas: HTMLCanvasElement, hue: number) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas;
  const picture = context.createImageData(width, height);
  const peak = peakOf(hue);
  const [x, y] = direction(hue);
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      const colour = column / (width - 1),
        light = 1 - row / (height - 1);
      const c = light * colour * peak.c;
      const rgb = linear(light * (1 - colour * (1 - peak.l)), x * c, y * c);
      const at = (row * width + column) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const value = clamp(rgb[channel]);
        picture.data[at + channel] = 255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
      }
      picture.data[at + 3] = 255;
    }
  context.putImageData(picture, 0, 0);
}

/* ---------- A name for a colour ------------------------------------------------------------------------------------ */

const hues: readonly [upTo: number, name: string][] = [
  [14, "Pink"],
  [42, "Rot"],
  [72, "Orange"],
  [98, "Goldgelb"],
  [114, "Gelb"],
  [134, "Gelbgrün"],
  [164, "Grün"],
  [204, "Türkis"],
  [246, "Himmelblau"],
  [282, "Blau"],
  [312, "Violett"],
  [344, "Magenta"],
  [361, "Pink"],
];
/** "Helles Gelbgrün" instead of #d6f478. Every noun is a neuter one, so each adjective fits each of them. */
export function colourName(hex: string): { message: string; noun?: string } {
  const { l, c, h } = hexToOklch(hex);
  if (l > 0.975 && c < 0.02) return { message: "Weiß" };
  if (l < 0.17) return { message: "Schwarz" };
  if (c < 0.022) return { message: l > 0.8 ? "Helles Grau" : l < 0.42 ? "Dunkles Grau" : "Grau" };
  const warm = h > 35 && h < 100;
  const noun =
    warm && l > 0.82 && c < 0.07
      ? "Beige"
      : h > 25 && h < 90 && l < 0.56 && c < 0.13
        ? "Braun"
        : (h < 30 || h > 344) && l > 0.78
          ? "Rosa"
          : h >= 90 && h < 125 && l < 0.62
            ? "Oliv"
            : hues.find(([upTo]) => h < upTo)![1];
  const message =
    l > 0.86
      ? "Helles {p1}"
      : l < 0.42
        ? "Dunkles {p1}"
        : c > 0.15
          ? "Kräftiges {p1}"
          : c < 0.075
            ? "Gedecktes {p1}"
            : "{p1}";
  return { message, noun };
}
