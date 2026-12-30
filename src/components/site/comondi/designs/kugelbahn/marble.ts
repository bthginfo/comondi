/**
 * The two marbles. Their look is rendered (one picture per wall colour, each marble in its colour and in the colour of
 * its inlay); the page only decides per pixel which of both coats shows, by turning the inlay with the marble. So the
 * light stays where it is while the marble rolls.
 */
export const SHEET = "/comondi/kugelbahn/kugeln.webp";
const TILE = 128;
export type Wall = 0 | 1 | 2 | 3;
export const walls: Record<string, Wall> = { pink: 0, rose: 1, tomato: 2, wine: 3 };

let sheet: Promise<Uint8ClampedArray> | undefined;
export function loadSheet() {
  sheet ??= new Promise<Uint8ClampedArray>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 4 * TILE;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(image, 0, 0, 4 * TILE, 4 * TILE);
      resolve(context.getImageData(0, 0, 4 * TILE, 4 * TILE).data);
    };
    image.onerror = () => {
      sheet = undefined;
      reject(new Error("Kugeln nicht geladen"));
    };
    image.src = SHEET;
  });
  return sheet;
}

type Vector = [number, number, number];
const turn = (v: Vector, a: Vector, angle: number): Vector => {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    d = (a[0] * v[0] + a[1] * v[1] + a[2] * v[2]) * (1 - c);
  return [
    v[0] * c + (a[1] * v[2] - a[2] * v[1]) * s + a[0] * d,
    v[1] * c + (a[2] * v[0] - a[0] * v[2]) * s + a[1] * d,
    v[2] * c + (a[0] * v[1] - a[1] * v[0]) * s + a[2] * d,
  ];
};

/** One marble: keeps its turning and draws its ball into a small picture of `size` device pixels. */
export class Marble {
  readonly ball = document.createElement("canvas");
  private context = this.ball.getContext("2d")!;
  private pixels: ImageData;
  /** Axis of the inlay (its band runs around it) and a second direction for the small dot. */
  private band: Vector = [0.45, 0.72, 0.53];
  private dot: Vector = [0.86, -0.42, 0.28];
  private fresh = true;
  private wall: Wall = 0;

  constructor(
    private data: Uint8ClampedArray,
    readonly size: number,
    private coat: 0 | 2,
  ) {
    this.ball.width = this.ball.height = size;
    this.pixels = this.context.createImageData(size, size);
  }

  /** Rolls by `distance` (in marble radii) in direction dx, dy of the screen; `side` tells on which side it touches. */
  roll(distance: number, dx: number, dy: number, side: number) {
    if (Math.abs(distance) < 0.0005) return;
    // seen from the front the marble turns like a wheel; a little of the turning goes over the top, so the inlay wanders
    const axis: Vector = [-dy * 0.42, dx * 0.42, side * 0.9];
    const length = Math.hypot(...axis) || 1;
    const unit: Vector = [axis[0] / length, axis[1] / length, axis[2] / length];
    this.band = turn(this.band, unit, distance);
    this.dot = turn(this.dot, unit, distance);
    this.fresh = true;
  }

  draw(wall: Wall) {
    if (!this.fresh && wall === this.wall) return this.ball;
    this.fresh = false;
    this.wall = wall;
    const { size, data, coat, band, dot } = this;
    const out = this.pixels.data;
    const r = size / 2,
      scale = TILE / size,
      soft = 2.2 / size,
      row = wall * TILE;
    const width = coat ? 0.17 : 0.1;
    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5 - r) / r;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - r) / r,
          at = (y * size + x) * 4,
          d2 = nx * nx + ny * ny;
        if (d2 > 1.06) {
          out[at + 3] = 0;
          continue;
        }
        const nz = Math.sqrt(Math.max(0, 1 - d2));
        const height = Math.abs(nx * band[0] + ny * band[1] + nz * band[2]);
        const near = nx * dot[0] + ny * dot[1] + nz * dot[2];
        let mix = Math.min(1, Math.max(0, (width - height) / soft + 0.5));
        if (coat === 0) mix = Math.max(mix, Math.min(1, Math.max(0, (near - 0.955) / (soft * 0.5) + 0.5)));
        const from = ((row + Math.min(TILE - 1, (y * scale) | 0)) * 4 * TILE + Math.min(TILE - 1, (x * scale) | 0)) * 4;
        const a = from + coat * TILE * 4,
          b = a + TILE * 4;
        out[at] = data[a] + (data[b] - data[a]) * mix;
        out[at + 1] = data[a + 1] + (data[b + 1] - data[a + 1]) * mix;
        out[at + 2] = data[a + 2] + (data[b + 2] - data[a + 2]) * mix;
        out[at + 3] = 255 * Math.min(1, Math.max(0, (1 - Math.sqrt(d2)) * r + 0.5));
      }
    }
    this.context.putImageData(this.pixels, 0, 0);
    return this.ball;
  }
}
