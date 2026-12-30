// Videoexport im Browser: MP4 (H.264 + AAC), WebM (VP9 + Opus) oder animiertes GIF. Alles lokal, ohne Cloud.

import { MM_PER_PX, specsOf } from "@/lib/flyers/formats";
import type { FlyerDocument } from "@/lib/flyers/schema";
import { timelineOf } from "@/lib/flyers/video";
import type { AdminMessageValues } from "@/lib/admin-i18n/locale";
import { loadCaptionFont } from "./captions";
import { createClipFrames } from "./clips";
import { composeFrame, type ComposeContext } from "./compose";
import { prepareLayers, releaseLayers } from "./layers";

export type VideoFormat = "mp4" | "webm" | "gif";
export type VideoQuality = "klein" | "standard" | "hoch";

export interface VideoExportOptions {
  format: VideoFormat;
  /** Vielfaches der Originalgröße (0,5 = halbe Auflösung, 2 = doppelte). */
  scale: number;
  fps?: number;
  quality?: VideoQuality;
  /** Ton mitnehmen (Musik und Clip-Ton). */
  audio?: boolean;
  signal?: AbortSignal;
  onProgress?: (text: string, fraction?: number, values?: AdminMessageValues) => void;
}

/** Ausgabegröße in Pixeln (gerade Zahlen – H.264 verlangt das). GIF höchstens 720 px breit. */
export function videoSize(doc: FlyerDocument, scale: number, format: VideoFormat) {
  const spec = specsOf(doc)[0];
  let width = (spec.width / MM_PER_PX) * scale;
  let height = (spec.height / MM_PER_PX) * scale;
  const limit = format === "gif" ? 720 : 4096;
  const factor = Math.min(1, limit / Math.max(width, height));
  width = Math.max(2, Math.round((width * factor) / 2) * 2);
  height = Math.max(2, Math.round((height * factor) / 2) * 2);
  return { width, height, page: { width: spec.width, height: spec.height } };
}

const abortCheck = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new DOMException("Der Export wurde abgebrochen.", "AbortError");
};

export async function renderVideo(
  name: string,
  doc: FlyerDocument,
  options: VideoExportOptions,
): Promise<{ blob: Blob; extension: VideoFormat; seconds: number; width: number; height: number }> {
  const progress = options.onProgress;
  const timeline = timelineOf(doc);
  const total = timeline.total;
  const { width, height, page } = videoSize(doc, options.scale, options.format);
  const fps = options.format === "gif" ? Math.min(15, options.fps ?? 12) : (options.fps ?? doc.video?.fps ?? 30);
  progress?.("Szenen werden vorbereitet …", 0);
  const layers = await prepareLayers(name, doc, width, height, () => progress?.("Szenen werden vorbereitet …", 0));
  abortCheck(options.signal);
  await loadCaptionFont(doc.video?.captions);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: options.format === "gif" })!;
  const scene = document.createElement("canvas");
  scene.width = width;
  scene.height = height;
  const clips = createClipFrames(Math.max(width, height));
  const ctx: ComposeContext = {
    doc,
    layers,
    clips,
    width,
    height,
    page,
    k: width / page.width,
    scene: scene.getContext("2d")!,
    filters: typeof context.filter === "string",
  };
  const frames = Math.max(1, Math.ceil(total * fps));
  try {
    if (options.format === "gif") {
      const { buildPalette, createGifEncoder } = await import("./gif");
      // Palette aus einigen Bildern quer durch das Video
      const samples: Uint8ClampedArray[] = [];
      for (let index = 0; index < 8; index++) {
        await composeFrame(ctx, context, (total * (index + 0.5)) / 8);
        samples.push(context.getImageData(0, 0, width, height).data);
      }
      const encoder = createGifEncoder(width, height, buildPalette(samples), 1000 / fps);
      for (let frame = 0; frame < frames; frame++) {
        abortCheck(options.signal);
        await composeFrame(ctx, context, frame / fps);
        encoder.add(context.getImageData(0, 0, width, height).data);
        if (frame % 5 === 0) {
          progress?.(`GIF, ${Math.round((frame / frames) * 100)} %`, frame / frames);
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
      return { blob: encoder.finish(), extension: "gif", seconds: total, width, height };
    }

    const media = await import("mediabunny");
    const quality =
      options.quality === "klein"
        ? media.QUALITY_MEDIUM
        : options.quality === "hoch"
          ? media.QUALITY_VERY_HIGH
          : media.QUALITY_HIGH;
    const wantMp4 = options.format === "mp4";
    const videoCodec = wantMp4
      ? (await media.canEncodeVideo("avc", { width, height, bitrate: quality }))
        ? "avc"
        : null
      : (await media.canEncodeVideo("vp9", { width, height, bitrate: quality }))
        ? "vp9"
        : (await media.canEncodeVideo("vp8", { width, height, bitrate: quality }))
          ? "vp8"
          : null;
    if (!videoCodec)
      throw new Error(
        wantMp4
          ? "Dieser Browser kann hier kein MP4 erstellen. Bitte das Studio in Google Chrome öffnen – oder WebM wählen."
          : "Dieser Browser kann hier kein WebM erstellen. Bitte MP4 wählen oder Google Chrome nutzen.",
      );
    let audio: AudioBuffer | null = null;
    if (options.audio !== false) {
      const { mixAudio } = await import("./audio");
      audio = await mixAudio(doc, text => progress?.(text, 0));
      abortCheck(options.signal);
    }
    const audioCodec = audio
      ? wantMp4
        ? (await media.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000 }))
          ? "aac"
          : (await media.canEncodeAudio("opus", { numberOfChannels: 2, sampleRate: 48000 }))
            ? "opus"
            : null
        : (await media.canEncodeAudio("opus", { numberOfChannels: 2, sampleRate: 48000 }))
          ? "opus"
          : null
      : null;
    const target = new media.BufferTarget();
    const output = new media.Output({
      target,
      format: wantMp4 ? new media.Mp4OutputFormat({ fastStart: "in-memory" }) : new media.WebMOutputFormat(),
    });
    const source = new media.CanvasSource(canvas, {
      codec: videoCodec,
      bitrate: quality,
      keyFrameInterval: 2,
      latencyMode: "quality",
    });
    output.addVideoTrack(source, { frameRate: fps });
    const audioSource =
      audio && audioCodec ? new media.AudioBufferSource({ codec: audioCodec, bitrate: 192_000 }) : null;
    if (audioSource) output.addAudioTrack(audioSource);
    let started = false;
    try {
      await output.start();
      started = true;
      if (audioSource && audio) {
        await audioSource.add(audio);
        audioSource.close();
      }
      for (let frame = 0; frame < frames; frame++) {
        abortCheck(options.signal);
        await composeFrame(ctx, context, frame / fps);
        await source.add(frame / fps, 1 / fps);
        if (frame % 10 === 0) {
          progress?.(`${options.format.toUpperCase()}, ${Math.round((frame / frames) * 100)} %`, frame / frames);
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
      source.close();
      await output.finalize();
    } catch (error) {
      if (started) await output.cancel().catch(() => {});
      throw error;
    }
    if (!target.buffer) throw new Error("Die Videodatei ist leer. Bitte erneut exportieren.");
    progress?.("{format} ist fertig", 1, { format: options.format.toUpperCase() });
    return {
      blob: new Blob([target.buffer], { type: wantMp4 ? "video/mp4" : "video/webm" }),
      extension: options.format,
      seconds: total,
      width,
      height,
    };
  } finally {
    clips.dispose();
    releaseLayers(layers);
    canvas.width = 1;
    canvas.height = 1;
    scene.width = 1;
    scene.height = 1;
  }
}
