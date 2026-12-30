/**
 * A rendered camera move as single pictures: the page decides the position, the film shows it. Pictures load from
 * coarse to fine, so an early scroll already has something to show, and only the ones around the current position stay
 * decoded, because a decoded picture needs a hundred times the memory of its file.
 */
export interface FilmSource {
  /** Folder below public/, e.g. "/comondi/gipfel/aufstieg". Files: <folder>/<large|small>/000.webp … */
  folder: string;
  /** Number of pictures. */
  count: number;
  /** Pictures at which the scene rests; reduced motion and data saving only load these. */
  stops: readonly number[];
  /** Changes with every new rendering, so browsers do not mix old and new pictures. */
  version: string;
}
export type FilmSize = "large" | "small";

export const filmPicture = (source: FilmSource, size: FilmSize, index: number) =>
  `${source.folder}/${size}/${String(index).padStart(3, "0")}.webp?v=${source.version}`;

/** Stops first, then every eighth, fourth, second and finally each picture. */
export function filmOrder(count: number, stops: readonly number[], calm = false): number[] {
  const order = new Set<number>(stops.filter(index => index >= 0 && index < count));
  if (!calm)
    for (const step of [8, 4, 2, 1])
      for (let index = 0; index < count; index += step) order.add(Math.min(index, count - 1));
  return [...order];
}

export const nearestStop = (stops: readonly number[], frame: number) =>
  stops.reduce((best, stop) => (Math.abs(stop - frame) < Math.abs(best - frame) ? stop : best), stops[0] ?? 0);

const keepDecoded = 7;
const parallel = 6;

export class Film {
  private files = new Map<number, Blob>();
  private decoded = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private queue: number[];
  private running = 0;
  private position = 0;
  private direction = 1;
  private closed = false;
  private shown = "";
  private context: CanvasRenderingContext2D | null;

  constructor(
    private canvas: HTMLCanvasElement,
    private source: FilmSource,
    private size: FilmSize,
    private calm: boolean,
    /** The canvas has drawn its first picture and can replace the still below it. */
    private onReady: () => void,
  ) {
    this.context = canvas.getContext("2d", { alpha: true });
    this.queue = filmOrder(source.count, source.stops, calm);
  }

  start() {
    while (this.running < parallel && this.queue.length && !this.closed) void this.load(this.queue.shift()!);
  }

  private async load(index: number) {
    this.running++;
    try {
      const response = await fetch(filmPicture(this.source, this.size, index));
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      if (this.closed) return;
      this.files.set(index, blob);
      if (Math.abs(index - this.position) <= keepDecoded || this.source.stops.includes(index)) await this.decode(index);
    } catch {
      // A missing picture is bridged by its neighbours.
    } finally {
      this.running--;
      this.start();
    }
  }

  private async decode(index: number) {
    if (this.closed || this.decoded.has(index) || this.decoding.has(index)) return;
    const file = this.files.get(index);
    if (!file) return;
    this.decoding.add(index);
    try {
      const picture = await createImageBitmap(file);
      if (this.closed || Math.abs(index - this.position) > keepDecoded * 2) return picture.close();
      this.decoded.set(index, picture);
      this.draw();
    } catch {
      this.files.delete(index);
    } finally {
      this.decoding.delete(index);
    }
  }

  /** Shows the picture at a position between 0 and count - 1; positions between two pictures blend them. */
  seek(position: number) {
    const last = this.source.count - 1;
    const next = Math.min(last, Math.max(0, this.calm ? nearestStop(this.source.stops, position) : position));
    if (next !== this.position) this.direction = next > this.position ? 1 : -1;
    this.position = next;
    for (const [index, picture] of this.decoded) {
      if (Math.abs(index - next) <= keepDecoded * 1.5) continue;
      picture.close();
      this.decoded.delete(index);
    }
    const base = Math.round(next);
    for (let offset = 0; offset <= keepDecoded; offset++) {
      void this.decode(base + offset * this.direction);
      if (offset && offset < 4) void this.decode(base - offset * this.direction);
    }
    this.draw();
  }

  private nearest(position: number, from: -1 | 1) {
    let best: number | undefined;
    for (const index of this.decoded.keys()) {
      if (from < 0 ? index > position : index < position) continue;
      if (best === undefined || Math.abs(index - position) < Math.abs(best - position)) best = index;
    }
    return best;
  }

  private draw() {
    const context = this.context;
    if (!context || this.closed) return;
    const below = this.nearest(this.position, -1);
    const above = this.nearest(this.position, 1);
    const a = below ?? above;
    if (a === undefined) return;
    const b = above ?? a;
    // Neighbours blend; across a gap that is still loading the closer one stands alone.
    const mix = b === a ? 0 : b - a > 2 ? Math.round((this.position - a) / (b - a)) : (this.position - a) / (b - a);
    const key = `${a}:${b}:${mix.toFixed(2)}`;
    if (key === this.shown) return;
    const first = this.decoded.get(a)!,
      second = this.decoded.get(b)!;
    const { width, height } = first;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const empty = !this.shown;
    this.shown = key;
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
    context.clearRect(0, 0, width, height);
    if (mix < 0.02) context.drawImage(first, 0, 0, width, height);
    else if (mix > 0.98) context.drawImage(second, 0, 0, width, height);
    else {
      // "lighter" adds both shares, so transparent edges do not get darker in the middle of the blend.
      context.globalAlpha = 1 - mix;
      context.drawImage(first, 0, 0, width, height);
      context.globalCompositeOperation = "lighter";
      context.globalAlpha = mix;
      context.drawImage(second, 0, 0, width, height);
      context.globalCompositeOperation = "source-over";
      context.globalAlpha = 1;
    }
    if (empty) this.onReady();
  }

  close() {
    this.closed = true;
    for (const picture of this.decoded.values()) picture.close();
    this.decoded.clear();
    this.files.clear();
    this.queue = [];
  }
}
