// Private video clips and music of the Design Studio. They never go into the public media library: the browser uploads
// them straight into the private store (or the local data folder of an installation without one) and the studio reads
// them back through /api/admin/flyers/media/<uuid>.<ext> with the CMS session. Poster frames of clips are ordinary
// images of the media library.

import { z } from "zod";

export const FLYER_MEDIA_PREFIX = "/api/admin/flyers/media/";
export const FLYER_MEDIA_COLLECTION = "flyer-media";

export const FLYER_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"] as const;
export const FLYER_AUDIO_TYPES = ["audio/mpeg", "audio/mp4", "audio/aac", "audio/wav", "audio/ogg"] as const;
export const FLYER_MEDIA_TYPES = [...FLYER_VIDEO_TYPES, ...FLYER_AUDIO_TYPES] as const;
export type FlyerMediaType = (typeof FLYER_MEDIA_TYPES)[number];

export const MAX_FLYER_VIDEO_BYTES = 200 * 1024 * 1024;
export const MAX_FLYER_AUDIO_BYTES = 40 * 1024 * 1024;
/** Same upper bound as a video design (10 minutes). */
export const MAX_FLYER_MEDIA_SECONDS = 600;

const EXTENSIONS: Record<FlyerMediaType, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
};
const BY_EXTENSION: Record<string, FlyerMediaType> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/ogg",
};

export const isVideoType = (type: string) => (FLYER_VIDEO_TYPES as readonly string[]).includes(type);
export const flyerMediaExtension = (type: FlyerMediaType) => EXTENSIONS[type];

/** MIME type of a file the browser offers, by its type or (when the system gives none) by its extension. */
export function flyerMediaType(file: { type: string; name: string }): FlyerMediaType | null {
  const declared = file.type === "audio/x-m4a" ? "audio/mp4" : file.type === "audio/mp3" ? "audio/mpeg" : file.type;
  if ((FLYER_MEDIA_TYPES as readonly string[]).includes(declared)) return declared as FlyerMediaType;
  if (declared === "audio/wave" || declared === "audio/x-wav") return "audio/wav";
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase();
  return (extension && BY_EXTENSION[extension]) || null;
}

export const flyerMediaUploadSchema = z
  .object({
    id: z.uuid(),
    name: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine(value => !/[\u0000-\u001f\u007f/\\]/.test(value)),
    mimeType: z.enum(FLYER_MEDIA_TYPES),
    size: z.number().int().positive(),
  })
  .strict()
  .superRefine((value, context) => {
    const limit = isVideoType(value.mimeType) ? MAX_FLYER_VIDEO_BYTES : MAX_FLYER_AUDIO_BYTES;
    if (value.size > limit)
      context.addIssue({
        code: "custom",
        path: ["size"],
        message: isVideoType(value.mimeType)
          ? "Ein Video darf höchstens 200 MB groß sein."
          : "Eine Musikdatei darf höchstens 40 MB groß sein.",
      });
  });
export type FlyerMediaUpload = z.infer<typeof flyerMediaUploadSchema>;

export type FlyerMediaAsset = FlyerMediaUpload & {
  src: string;
  kind: "video" | "audio";
  /** Seconds. */
  duration: number;
  width?: number;
  height?: number;
  hasAudio: boolean;
  createdAt: string;
};

export const flyerMediaSource = (upload: Pick<FlyerMediaUpload, "id" | "mimeType">) =>
  `${FLYER_MEDIA_PREFIX}${upload.id}.${EXTENSIONS[upload.mimeType]}`;

/** Id of a private studio file from its address, or null for anything else. */
export function flyerMediaId(source: string): string | null {
  if (!source.startsWith(FLYER_MEDIA_PREFIX)) return null;
  const match = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.[a-z0-9]+$/.exec(
    source.slice(FLYER_MEDIA_PREFIX.length),
  );
  return match ? match[1] : null;
}

export const flyerMediaView = ({
  id,
  name,
  mimeType,
  size,
  src,
  kind,
  duration,
  width,
  height,
  hasAudio,
  createdAt,
}: FlyerMediaAsset): FlyerMediaAsset => ({
  id,
  name,
  mimeType,
  size,
  src,
  kind,
  duration,
  width,
  height,
  hasAudio,
  createdAt,
});
