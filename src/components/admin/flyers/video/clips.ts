// Einzelbilder aus Videoclips (für den Export): Mediabunny dekodiert die Datei aus media/ bildgenau.
// Nach dem Muster des Social Studios im Website-Starter: ein Lese-Cursor je Clip, der beim Vorwärtslaufen
// weiterliest und nur bei Sprüngen neu ansetzt.

import type { CanvasSink, Input, WrappedCanvas } from "mediabunny";

export type ClipFrame = { canvas: HTMLCanvasElement | OffscreenCanvas; width: number; height: number };

interface OpenClip {
  input: Input;
  sink: CanvasSink;
  first: number;
  end: number;
  next?: WrappedCanvas;
  current?: WrappedCanvas;
  cursor?: AsyncGenerator<WrappedCanvas, void, unknown>;
  at?: number;
  done?: boolean;
}

/** Verständliche Meldung, wenn der Browser ein Video nicht lesen kann (häufig: HEVC vom iPhone in Chrome unter Windows). */
export const DECODE_HELP =
  "Dieses Video kann der Browser nicht lesen. Am sichersten ist MP4 mit H.264. iPhone: Einstellungen → Kamera → Formate → „Maximale Kompatibilität“, oder das Video in QuickTime über „Exportieren als … 1080p“ speichern.";

async function openClip(src: string, maxSide: number): Promise<OpenClip> {
  const media = await import("mediabunny");
  const input = new media.Input({
    source: new media.UrlSource(new URL(src, location.origin).href, { maxCacheSize: 32 * 1024 * 1024 }),
    formats: media.ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error(DECODE_HELP);
    const [first, end, width, height] = await Promise.all([
      track.getFirstTimestamp(),
      track.computeDuration(),
      track.getDisplayWidth(),
      track.getDisplayHeight(),
    ]);
    const scale = Math.min(1, maxSide / Math.max(width, height));
    return {
      input,
      first,
      end,
      sink: new media.CanvasSink(track, {
        poolSize: 4,
        width: Math.max(2, Math.round(width * scale)),
        height: Math.max(2, Math.round(height * scale)),
        fit: "fill",
      }),
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

async function sample(clip: OpenClip, seconds: number): Promise<ClipFrame | undefined> {
  const time = Math.min(clip.end - 0.001, clip.first + Math.max(0, seconds));
  if (!clip.cursor || clip.at === undefined || time < clip.at - 0.002 || time - clip.at > 0.6) {
    await clip.cursor?.return(undefined);
    const exact = await clip.sink.getCanvas(time);
    clip.current = exact ?? undefined;
    clip.next = undefined;
    clip.done = false;
    clip.cursor = clip.sink.canvases(exact ? exact.timestamp + 0.000001 : clip.first);
  }
  clip.at = time;
  while (!clip.done && (!clip.next || clip.next.timestamp <= time)) {
    if (clip.next) clip.current = clip.next;
    const next = await clip.cursor.next();
    clip.next = next.done ? undefined : next.value;
    clip.done = Boolean(next.done);
  }
  const frame = clip.current ?? clip.next;
  return frame ? { canvas: frame.canvas, width: frame.canvas.width, height: frame.canvas.height } : undefined;
}

function dispose(clip: OpenClip) {
  void clip.cursor?.return(undefined).catch(() => {});
  clip.input.dispose();
}

/** Liefert Einzelbilder mehrerer Clips; `key` trennt gleichzeitige Nutzungen derselben Datei (z. B. bei Übergängen). */
export function createClipFrames(maxSide = 2160) {
  const sessions = new Map<string, Promise<OpenClip>>();
  let closed = false;
  function acquire(key: string, src: string) {
    let clip = sessions.get(key);
    if (clip) sessions.delete(key);
    else clip = openClip(src, maxSide);
    sessions.set(key, clip);
    if (sessions.size > 8) {
      const first = sessions.keys().next().value!;
      const previous = sessions.get(first)!;
      sessions.delete(first);
      void previous.then(dispose, () => {});
    }
    return clip;
  }
  return {
    async frame(key: string, src: string, seconds: number): Promise<ClipFrame | undefined> {
      if (closed) return undefined;
      const clip = await acquire(key, src);
      return closed ? undefined : sample(clip, seconds);
    },
    dispose() {
      closed = true;
      for (const clip of sessions.values()) void clip.then(dispose, () => {});
      sessions.clear();
    },
  };
}

/** Länge, Größe und Lesbarkeit einer Videodatei (beim Einfügen). */
export async function inspectClip(
  src: string,
): Promise<{ width: number; height: number; length: number; audio: boolean }> {
  const media = await import("mediabunny");
  const input = new media.Input({
    source: new media.UrlSource(new URL(src, location.origin).href),
    formats: media.ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("In der Datei ist kein Video.");
    if (!(await track.canDecode())) throw new Error(DECODE_HELP);
    const [width, height, first, end, audio] = await Promise.all([
      track.getDisplayWidth(),
      track.getDisplayHeight(),
      track.getFirstTimestamp(),
      track.computeDuration(),
      input.getPrimaryAudioTrack(),
    ]);
    return { width, height, length: Math.max(0.1, end - first), audio: Boolean(audio) };
  } finally {
    input.dispose();
  }
}

/** Länge einer Musikdatei in Sekunden. */
export async function audioLength(src: string): Promise<number> {
  const media = await import("mediabunny");
  const input = new media.Input({
    source: new media.UrlSource(new URL(src, location.origin).href),
    formats: media.ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error("In der Datei ist keine Tonspur.");
    if (!(await track.canDecode()))
      throw new Error("Diese Musikdatei kann der Browser nicht lesen. Am sichersten sind MP3 oder M4A.");
    return Math.max(0.1, (await track.computeDuration()) - (await track.getFirstTimestamp()));
  } finally {
    input.dispose();
  }
}

/** Vorschaubild eines Videos als JPEG (für die Mediathek, den Editor und PDF/Bild-Exporte). */
export async function posterOf(src: string, at = 0.5): Promise<{ blob: Blob; width: number; height: number }> {
  const media = await import("mediabunny");
  const input = new media.Input({
    source: new media.UrlSource(new URL(src, location.origin).href),
    formats: media.ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error(DECODE_HELP);
    const [first, end, width, height] = await Promise.all([
      track.getFirstTimestamp(),
      track.computeDuration(),
      track.getDisplayWidth(),
      track.getDisplayHeight(),
    ]);
    const scale = Math.min(1, 1920 / Math.max(width, height));
    const sink = new media.CanvasSink(track, {
      width: Math.max(2, Math.round(width * scale)),
      height: Math.max(2, Math.round(height * scale)),
      fit: "fill",
    });
    const frame = await sink.getCanvas(Math.min(end - 0.01, first + at));
    if (!frame) throw new Error(DECODE_HELP);
    const canvas = document.createElement("canvas");
    canvas.width = frame.canvas.width;
    canvas.height = frame.canvas.height;
    canvas.getContext("2d")!.drawImage(frame.canvas, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        value => (value ? resolve(value) : reject(new Error("Vorschaubild fehlgeschlagen."))),
        "image/jpeg",
        0.86,
      ),
    );
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    input.dispose();
  }
}

// ---- Platzhalter-Vorschaubilder ersetzen ---------------------------------------------------------------------------
/** Von der Kommandozeile eingefügte Clips haben ein Platzhalter-Bild (…-vorschau.svg). */
export const hasPlaceholderPoster = (element: { src?: string; video?: unknown }) =>
  Boolean(element.video) && /-vorschau\.svg$/i.test(element.src ?? "");

/**
 * Ersetzt Platzhalter-Vorschaubilder (Kommandozeile) durch ein echtes Standbild aus dem Clip.
 * Gibt die neuen Bildquellen je Element-ID zurück; leer, wenn nichts zu tun war.
 */
export async function realPosters(doc: {
  panels: { elements: { id: string; src?: string; video?: { src: string; start?: number; length?: number } }[] }[];
}): Promise<Map<string, { src: string; natural: { w: number; h: number } }>> {
  const result = new Map<string, { src: string; natural: { w: number; h: number } }>();
  const { uploadToMediaLibrary } = await import("../image-picker");
  for (const panel of doc.panels)
    for (const element of panel.elements) {
      if (!hasPlaceholderPoster(element) || !element.video) continue;
      try {
        const at = (element.video.start ?? 0) + Math.min(0.5, (element.video.length ?? 1.5) / 3);
        const poster = await posterOf(element.video.src, at);
        const name = element.src!.replace(/^\/media\//, "").replace(/\.svg$/i, ".jpg");
        const asset = await uploadToMediaLibrary(new File([poster.blob], name, { type: "image/jpeg" }));
        result.set(element.id, { src: asset.url, natural: { w: poster.width, h: poster.height } });
      } catch {
        /* Platzhalter bleibt – z. B. wenn Chrome das Video nicht lesen kann. */
      }
    }
  return result;
}

/** Wendet realPosters() auf ein Dokument an. */
export function withPosters<T extends { panels: { elements: { id: string }[] }[] }>(
  doc: T,
  posters: Map<string, { src: string; natural: { w: number; h: number } }>,
): T {
  if (!posters.size) return doc;
  return {
    ...doc,
    panels: doc.panels.map(panel => ({
      ...panel,
      elements: panel.elements.map(element =>
        posters.has(element.id) ? { ...element, ...posters.get(element.id) } : element,
      ),
    })),
  };
}
