// Uploads a clip or a music file into the studio's private store (see src/lib/flyers/media.ts). Hosted, the file goes
// straight from the browser into the private Blob store; locally it is posted to the route. The result has the shape
// of a media library entry, so the editor lists clips and music next to the images.

import {
  FLYER_MEDIA_PREFIX,
  flyerMediaType,
  flyerMediaUploadSchema,
  type FlyerMediaAsset,
  type FlyerMediaUpload,
} from "@/lib/flyers/media";
import type { MediaAsset } from "@/lib/types";

type Grant =
  { mode: "local" } | { mode: "blob"; pathname: string; uploadToken: string; ticket: string; expiresAt: number };

/** A private clip or music file as an entry of the editor's media list. */
export const mediaEntry = (asset: FlyerMediaAsset): MediaAsset => ({
  id: asset.id,
  url: asset.src,
  name: asset.name,
  alt: "",
  type: asset.mimeType,
  size: asset.size,
  createdAt: asset.createdAt,
  position: "50% 50%",
  width: asset.width,
  height: asset.height,
});

async function send<T>(path: string, body: BodyInit, headers: HeadersInit): Promise<T> {
  const response = await fetch(FLYER_MEDIA_PREFIX + path, {
    method: "POST",
    body,
    headers,
    credentials: "same-origin",
  });
  const data = (await response.json().catch(() => null)) as { result?: T; error?: string } | null;
  if (!response.ok || !data?.result) throw new Error(data?.error || "Das Hochladen konnte nicht abgeschlossen werden.");
  return data.result;
}

export async function loadFlyerMedia(): Promise<MediaAsset[]> {
  const response = await fetch("/api/admin/flyers/media", { credentials: "same-origin" });
  if (!response.ok) return [];
  const data = (await response.json()) as { media?: FlyerMediaAsset[] };
  return (data.media ?? []).map(mediaEntry);
}

export async function uploadAvFile(file: File, onProgress?: (fraction: number) => void): Promise<MediaAsset> {
  const mimeType = flyerMediaType(file);
  if (!mimeType) throw new Error("Bitte ein Video (MP4, MOV, WebM) oder eine Musikdatei (MP3, M4A, WAV, OGG) wählen.");
  const parsed = flyerMediaUploadSchema.safeParse({
    id: crypto.randomUUID(),
    name:
      file.name
        .trim()
        .replace(/[/\\\u0000-\u001f\u007f]/g, "")
        .slice(0, 200) || "Datei",
    mimeType,
    size: file.size,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || "Diese Datei lässt sich nicht hochladen.");
  const upload: FlyerMediaUpload = parsed.data;
  const { inspectFlyerMedia } = await import("@/lib/flyers/media-input");
  await inspectFlyerMedia(file, upload.mimeType);
  const grant = await send<Grant>("init", JSON.stringify(upload), { "Content-Type": "application/json" });
  if (grant.mode === "local") {
    const query = new URLSearchParams({ id: upload.id, name: upload.name, size: String(upload.size) });
    const asset = await send<FlyerMediaAsset>(`local?${query}`, file, { "Content-Type": upload.mimeType });
    onProgress?.(1);
    return mediaEntry(asset);
  }
  const { put } = await import("@vercel/blob/client");
  await put(grant.pathname, file, {
    access: "private",
    token: grant.uploadToken,
    contentType: upload.mimeType,
    multipart: file.size > 5 * 1024 * 1024,
    onUploadProgress: event => onProgress?.(Math.min(0.98, event.percentage / 100)),
  });
  const body = JSON.stringify({ upload, ticket: grant.ticket, expiresAt: grant.expiresAt });
  const complete = () => send<FlyerMediaAsset>("complete", body, { "Content-Type": "application/json" });
  let asset: FlyerMediaAsset;
  try {
    asset = await complete();
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    asset = await complete();
  }
  onProgress?.(1);
  return mediaEntry(asset);
}
