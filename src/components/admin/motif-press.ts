import type { renderMotif } from "@/lib/motif/index.mjs";
import type { MotifPalette } from "@/lib/motif/palette.mjs";
import { sampleSize, sampleSource, tintSample } from "@/lib/motif/samples.mjs";

export type Motive = Parameters<typeof renderMotif>[0];
export interface MotifPicture {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}
interface Order {
  done: (picture: MotifPicture) => void;
  fail: (error: Error) => void;
}
interface Wish extends Order {
  motive: Motive;
}

/** Drawing was given up, because something newer is wanted. Nothing to tell anybody. */
export class MotifCancelled extends Error {}

/**
 * Draws motifs one after another in a worker, so that the page stays quick. Where a browser starts no worker, the page
 * draws itself.
 */
export function createMotifPress() {
  let worker: Worker | undefined;
  let count = 0;
  let broken = false;
  const orders = new Map<number, Order>();
  let waiting: Wish | undefined;
  let turning = false;

  function stop() {
    worker?.terminate();
    worker = undefined;
    const open = [...orders.values()];
    orders.clear();
    return open;
  }
  function start() {
    const next = new Worker(new URL("../../lib/motif/worker.mjs", import.meta.url), { type: "module" });
    next.addEventListener(
      "message",
      ({ data }: MessageEvent<{ id: number; picture?: MotifPicture; error?: string }>) => {
        const order = orders.get(data.id);
        orders.delete(data.id);
        if (data.picture) order?.done(data.picture);
        else order?.fail(new Error(data.error));
      },
    );
    next.addEventListener("error", event => {
      event.preventDefault();
      broken = true;
      for (const order of stop()) order.fail(new Error(event.message || "worker"));
    });
    return next;
  }
  async function drawHere(motive: Motive): Promise<MotifPicture> {
    const { renderMotif } = await import("@/lib/motif/index.mjs");
    return renderMotif(motive);
  }
  async function draw(motive: Motive): Promise<MotifPicture> {
    if (broken) return drawHere(motive);
    try {
      worker ??= start();
    } catch {
      broken = true;
      return drawHere(motive);
    }
    const id = ++count;
    const target = worker;
    try {
      return await new Promise<MotifPicture>((done, fail) => {
        orders.set(id, { done, fail });
        target.postMessage({ id, motive });
      });
    } catch (error) {
      if (!broken) throw error;
      return drawHere(motive);
    }
  }
  return {
    draw,
    /** Like `draw`, but only the newest wish waits for its turn: a slider asks faster than anybody can draw. */
    latest(motive: Motive) {
      return new Promise<MotifPicture>((done, fail) => {
        waiting?.fail(new MotifCancelled());
        waiting = { motive, done, fail };
        if (turning) return;
        turning = true;
        void (async () => {
          for (let next: Wish | undefined = waiting; next; next = waiting) {
            waiting = undefined;
            await draw(next.motive).then(next.done, next.fail);
          }
          turning = false;
        })();
      });
    },
    /** Gives up everything that is still open. The next picture starts a new worker. */
    cancel() {
      waiting?.fail(new MotifCancelled());
      waiting = undefined;
      if (orders.size) for (const order of stop()) order.fail(new MotifCancelled());
    },
    close() {
      this.cancel();
      stop();
    },
  };
}
export type MotifPress = ReturnType<typeof createMotifPress>;

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Puts the pixels into a canvas of the same size. */
export function paintMotif(canvas: HTMLCanvasElement, { data, width, height }: MotifPicture) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  canvas.getContext("2d")?.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
}

/** The finished picture as a file for the library: WebP, or JPEG in browsers whose canvas writes no WebP. */
export async function motifFile(picture: MotifPicture, name: string): Promise<File> {
  const canvas = canvasOf(picture.width, picture.height);
  paintMotif(canvas, picture);
  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
  let blob = await encode("image/webp", 0.92);
  if (blob?.type !== "image/webp") blob = await encode("image/jpeg", 0.93);
  if (!blob) throw new Error("Das Bild konnte nicht gesichert werden. Bitte versuchen Sie es noch einmal.");
  return new File([blob], `${name}.${blob.type === "image/webp" ? "webp" : "jpg"}`, { type: blob.type });
}

const samples = new Map<string, Promise<Uint8ClampedArray>>();
/** The small picture of a material in the colours of the website; it is delivered, not calculated. */
export async function motifSample(kind: string, palette: MotifPalette): Promise<MotifPicture> {
  let planes = samples.get(kind);
  if (!planes) {
    planes = (async () => {
      const image = new Image();
      image.src = sampleSource(kind);
      await image.decode();
      const context = canvasOf(sampleSize.width, sampleSize.height * 4).getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("canvas");
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, sampleSize.width, sampleSize.height * 4).data;
    })();
    samples.set(kind, planes);
    planes.catch(() => samples.delete(kind));
  }
  return tintSample(await planes, palette);
}
