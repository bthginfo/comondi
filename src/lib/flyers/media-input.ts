// Reads duration, size and tracks of a clip or a music file with mediabunny, in the browser before the upload and on the
// server before the file is accepted. Refuses files the browser cannot decode for the video export.

import { MAX_FLYER_MEDIA_SECONDS, isVideoType, type FlyerMediaType } from "./media";

export type FlyerMediaShape = {
  kind: "video" | "audio";
  duration: number;
  width?: number;
  height?: number;
  hasAudio: boolean;
};

const VIDEO_CODECS = new Set(["avc", "vp8", "vp9", "av1"]);

export async function inspectFlyerMedia(source: Blob | Uint8Array, mimeType: FlyerMediaType): Promise<FlyerMediaShape> {
  const media = await import("mediabunny");
  const input = new media.Input({
    source: source instanceof Blob ? new media.BlobSource(source) : new media.BufferSource(source),
    formats: media.ALL_FORMATS,
  });
  try {
    const duration = await input.computeDuration();
    if (!Number.isFinite(duration) || duration < 0.1 || duration > MAX_FLYER_MEDIA_SECONDS)
      throw new Error("Die Datei muss zwischen 0,1 Sekunden und 10 Minuten lang sein.");
    const audio = await input.getPrimaryAudioTrack();
    if (!isVideoType(mimeType)) {
      if (!audio) throw new Error("In dieser Datei ist keine Tonspur.");
      return { kind: "audio", duration: Math.round(duration * 1000) / 1000, hasAudio: true };
    }
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("In dieser Datei ist kein Video.");
    const codec = await track.getCodec();
    if (codec === "hevc")
      throw new Error(
        "Dieses Video ist im Format HEVC (H.265) gespeichert. Bitte als H.264 exportieren, z. B. am iPhone unter Einstellungen → Kamera → Formate → „Maximale Kompatibilität“.",
      );
    if (!codec || !VIDEO_CODECS.has(codec))
      throw new Error("Dieses Videoformat wird nicht unterstützt. Bitte MP4 mit H.264 oder WebM verwenden.");
    const [width, height] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight()]);
    if (width < 2 || height < 2 || width * height > 3840 * 2160)
      throw new Error("Die Auflösung darf höchstens 4K betragen.");
    return { kind: "video", duration: Math.round(duration * 1000) / 1000, width, height, hasAudio: Boolean(audio) };
  } catch (error) {
    if (error instanceof Error && /^(Die |Dieses |In dieser )/.test(error.message)) throw error;
    throw new Error("Die Datei konnte nicht gelesen werden. Bitte ein gültiges Video oder eine Musikdatei wählen.");
  } finally {
    input.dispose();
  }
}
