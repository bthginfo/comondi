// Ein Videobild zusammensetzen: Ebenen der Szene mit Animationen, Videoclips, Übergang und Untertitel.

import { visibleSource } from "@/lib/flyers/geometry";
import type { FlyerDocument } from "@/lib/flyers/schema";
import {
  cameraAt,
  clipTime,
  motionAt,
  motionDefaults,
  sceneAt,
  timelineOf,
  transitionAt,
  type TimelineScene,
} from "@/lib/flyers/video";
import { drawCaptions } from "./captions";
import type { createClipFrames } from "./clips";
import type { LayerItem, SceneLayers } from "./layers";

export interface ComposeContext {
  doc: FlyerDocument;
  layers: SceneLayers[];
  clips: ReturnType<typeof createClipFrames>;
  width: number;
  height: number;
  /** Seitengröße in mm. */
  page: { width: number; height: number };
  /** Pixel je mm. */
  k: number;
  /** Zweite Zeichenfläche in Ausgabegröße: Beim Überblenden entsteht die neue Szene zuerst hier. */
  scene: CanvasRenderingContext2D;
  /** Unschärfe-Filter verfügbar (nicht in jedem Browser). */
  filters: boolean;
}

function rotatedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rotation: number,
  radius = 0,
) {
  context.translate(x + w / 2, y + h / 2);
  if (rotation) context.rotate((rotation * Math.PI) / 180);
  context.beginPath();
  const r = Math.min(radius, w / 2, h / 2);
  if (r > 0) context.roundRect(-w / 2, -h / 2, w, h, r);
  else context.rect(-w / 2, -h / 2, w, h);
}

async function drawItem(
  ctx: ComposeContext,
  context: CanvasRenderingContext2D,
  item: LayerItem,
  scene: TimelineScene,
  local: number,
  key: string,
) {
  const { k, page } = ctx;
  // Unbewegte Ebene
  if (item.kind === "bitmap" && !item.element) {
    context.drawImage(item.bitmap, item.x, item.y);
    return;
  }
  const element = item.element!;
  const state = motionAt(element.motion, local, scene.duration, page);
  if (!state.visible || state.opacity <= 0.001) return;
  const camera = cameraAt(element.motion?.camera, local, scene.duration);
  context.save();
  context.globalAlpha *= state.opacity;
  if (state.blur > 0 && ctx.filters) context.filter = `blur(${(state.blur * k).toFixed(2)}px)`;
  // Mittelpunkt: bei Ebenen der sichtbare Bereich, bei Clips der Rahmen.
  const cx = item.kind === "bitmap" ? item.x + item.w / 2 : (element.x + element.w / 2) * k;
  const cy = item.kind === "bitmap" ? item.y + item.h / 2 : (element.y + element.h / 2) * k;
  context.translate(cx + state.dx * k, cy + state.dy * k);
  if (state.rotate) context.rotate((state.rotate * Math.PI) / 180);
  if (state.scale !== 1) context.scale(state.scale, state.scale);
  context.translate(-cx, -cy);
  // Aufdecken/Zudecken: Ausschnitt des sichtbaren Bereichs
  const { l, t, r, b } = state.clip;
  if (l || t || r || b) {
    const box =
      item.kind === "bitmap"
        ? { x: item.x, y: item.y, w: item.w, h: item.h }
        : { x: element.x * k, y: element.y * k, w: element.w * k, h: element.h * k };
    context.beginPath();
    context.rect(box.x + box.w * l, box.y + box.h * t, box.w * (1 - l - r), box.h * (1 - t - b));
    context.clip();
  }
  if (item.kind === "bitmap") {
    if (camera.scale !== 1 && element.type === "image") {
      // Kamerafahrt im Rahmen des Bildes
      const x = element.x * k;
      const y = element.y * k;
      const w = element.w * k;
      const h = element.h * k;
      context.save();
      rotatedRect(context, x, y, w, h, element.rotation, element.radius * k);
      context.clip();
      if (element.rotation) context.rotate((-element.rotation * Math.PI) / 180);
      context.translate(-(x + w / 2), -(y + h / 2));
      context.translate(x + w / 2 + camera.x * w, y + h / 2 + camera.y * h);
      context.scale(camera.scale, camera.scale);
      context.translate(-(x + w / 2), -(y + h / 2));
      context.drawImage(item.bitmap, item.x, item.y);
      context.restore();
    } else context.drawImage(item.bitmap, item.x, item.y);
    context.restore();
    return;
  }
  // Videoclip
  if (element.type !== "image" || !element.video) {
    context.restore();
    return;
  }
  const clip = element.video;
  let frame: CanvasImageSource | undefined;
  let natural = element.natural;
  try {
    const sampled = await ctx.clips.frame(
      key + element.id,
      clip.src,
      clipTime(clip, Math.max(0, local - motionDefaults(element.motion).delay)),
    );
    if (sampled) frame = sampled.canvas;
  } catch {
    frame = undefined;
  }
  if (!frame && item.poster) frame = item.poster;
  if (!frame) {
    context.restore();
    return;
  }
  const x = element.x * k;
  const y = element.y * k;
  const w = element.w * k;
  const h = element.h * k;
  context.globalAlpha *= element.opacity;
  rotatedRect(context, x, y, w, h, element.rotation, element.radius * k);
  context.clip();
  context.scale(camera.scale, camera.scale);
  context.translate((camera.x * w) / camera.scale, (camera.y * h) / camera.scale);
  const { sx, sy, scale } = visibleSource(natural, element.crop, { w: element.w, h: element.h });
  natural = element.natural;
  context.drawImage(
    frame,
    -w / 2 - sx * scale * k,
    -h / 2 - sy * scale * k,
    natural.w * scale * k,
    natural.h * scale * k,
  );
  context.restore();
}

async function drawScene(
  ctx: ComposeContext,
  context: CanvasRenderingContext2D,
  scene: TimelineScene,
  local: number,
  key: string,
) {
  const layers = ctx.layers[scene.index];
  const panel = ctx.doc.panels[scene.index];
  context.fillStyle = panel.background.color;
  context.fillRect(0, 0, ctx.width, ctx.height);
  for (const item of layers.items) await drawItem(ctx, context, item, scene, local, key);
}

/** Malt das Bild zur Zeit `t` (Sekunden). */
export async function composeFrame(ctx: ComposeContext, context: CanvasRenderingContext2D, t: number) {
  const timeline = timelineOf(ctx.doc);
  const { scene, local } = sceneAt(timeline, t);
  context.save();
  context.clearRect(0, 0, ctx.width, ctx.height);
  if (scene.index > 0 && scene.transition !== "none" && local < scene.transitionDuration) {
    const previous = timeline.scenes[scene.index - 1];
    const state = transitionAt(scene.transition, local / scene.transitionDuration, ctx.page);
    context.save();
    context.translate(state.oldDx * ctx.k, state.oldDy * ctx.k);
    await drawScene(ctx, context, previous, previous.duration - 0.001, "old:");
    context.restore();
    context.save();
    context.globalAlpha = state.opacity;
    if (state.blur > 0 && ctx.filters) context.filter = `blur(${(state.blur * ctx.k).toFixed(2)}px)`;
    context.translate(state.dx * ctx.k, state.dy * ctx.k);
    if (state.scale !== 1) {
      context.translate(ctx.width / 2, ctx.height / 2);
      context.scale(state.scale, state.scale);
      context.translate(-ctx.width / 2, -ctx.height / 2);
    }
    if (state.clipRight > 0) {
      context.beginPath();
      context.rect(0, 0, ctx.width * (1 - state.clipRight), ctx.height);
      context.clip();
    }
    // Wie in der Vorschau blendet die fertige Szene über, nicht jedes Element für sich (sonst scheint durch Elemente
    // der Hintergrund durch).
    if (state.opacity < 1 || (state.blur > 0 && ctx.filters)) {
      ctx.scene.clearRect(0, 0, ctx.width, ctx.height);
      await drawScene(ctx, ctx.scene, scene, local, "new:");
      context.drawImage(ctx.scene.canvas, 0, 0);
    } else await drawScene(ctx, context, scene, local, "new:");
    context.restore();
  } else await drawScene(ctx, context, scene, local, "new:");
  drawCaptions(context, ctx.doc.video?.captions, t, ctx.width, ctx.height, ctx.k);
  context.restore();
}
