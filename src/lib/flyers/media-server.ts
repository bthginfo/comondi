import "server-only";
// Private clips and music of the Design Studio (see media.ts). Hosted: the browser uploads straight into the private
// Blob store with a short-lived token bound to one path, size and type; "complete" then checks the stored file and
// records it. Local installation: the file is posted to the route and written to the local data folder. Reading goes
// through the route with Range support, so the editor can seek in long clips.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { del, get } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { z } from "zod";
import { AppError, getRecord, listRecords, mutateRecord } from "@/lib/db";
import { localDataDirectory } from "@/lib/database-policy";
import { readVideoRange } from "@/lib/social/video-model";
import {
  FLYER_MEDIA_COLLECTION,
  flyerMediaExtension,
  flyerMediaId,
  flyerMediaSource,
  flyerMediaUploadSchema,
  flyerMediaView,
  type FlyerMediaAsset,
  type FlyerMediaUpload,
} from "./media";
import { inspectFlyerMedia } from "./media-input";

type StoredMedia = FlyerMediaAsset & { storageMode: "blob" | "local"; contentHash: string; createdBy: string };

const completeSchema = z.object({
  upload: flyerMediaUploadSchema,
  ticket: z.string().regex(/^[a-f0-9]{64}$/),
  expiresAt: z.number().int().positive(),
});
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const hosted = () => Boolean(process.env.VERCEL);
const directory = () => resolve(localDataDirectory(), "flyer-media");
const PREFIX = "design-studio/media";

function token() {
  const value = process.env.PRIVATE_DESIGN_BLOB_READ_WRITE_TOKEN || process.env.PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN;
  if (!value)
    throw new AppError(
      "Der private Speicher für Videos und Musik ist noch nicht verbunden (PRIVATE_DESIGN_BLOB_READ_WRITE_TOKEN).",
      503,
    );
  return value;
}
const basename = (upload: Pick<FlyerMediaUpload, "id" | "mimeType">) =>
  `${z.uuid().parse(upload.id)}.${flyerMediaExtension(upload.mimeType)}`;
const pathname = (upload: Pick<FlyerMediaUpload, "id" | "mimeType">) => `${PREFIX}/${basename(upload)}`;
const filepath = (upload: Pick<FlyerMediaUpload, "id" | "mimeType">) => resolve(directory(), basename(upload));
const stamp = (actor: string, upload: FlyerMediaUpload, expiresAt: number) =>
  createHmac("sha256", token())
    .update(
      JSON.stringify([
        "design-media-v1",
        actor,
        pathname(upload),
        upload.name,
        upload.mimeType,
        upload.size,
        expiresAt,
      ]),
    )
    .digest("hex");

async function readLimited(body: ReadableStream<Uint8Array> | null, expected: number) {
  if (!body) throw new AppError("Die Datei fehlt.", 422);
  const reader = body.getReader(),
    parts: Uint8Array[] = [];
  let received = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      received += next.value.byteLength;
      if (received > expected) {
        await reader.cancel();
        throw new AppError("Die Datei ist größer als angekündigt.", 422);
      }
      parts.push(next.value);
    }
  } finally {
    reader.releaseLock();
  }
  if (received !== expected) throw new AppError("Die Datei ist unvollständig. Bitte erneut hochladen.", 422);
  return Buffer.concat(parts);
}

/** Reads duration, size and tracks; refuses files that are not playable video or audio of the announced kind. */
async function shapeOf(upload: FlyerMediaUpload, bytes: Buffer) {
  try {
    return await inspectFlyerMedia(new Uint8Array(bytes), upload.mimeType);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : "Die Datei konnte nicht gelesen werden.", 422);
  }
}

async function record(actor: string, upload: FlyerMediaUpload, bytes: Buffer, mode: StoredMedia["storageMode"]) {
  const shape = await shapeOf(upload, bytes);
  const value: StoredMedia = {
    ...upload,
    ...shape,
    src: flyerMediaSource(upload),
    storageMode: mode,
    contentHash: sha(bytes),
    createdAt: new Date().toISOString(),
    createdBy: actor,
  };
  return (await mutateRecord<StoredMedia | null>(FLYER_MEDIA_COLLECTION, upload.id, null, current => {
    if (current && current.contentHash !== value.contentHash)
      throw new AppError("Diese Datei gehört zu einem anderen Upload.", 409);
    return current ?? value;
  }))!;
}

export async function listFlyerMedia(): Promise<FlyerMediaAsset[]> {
  const mode = hosted() ? "blob" : "local";
  return (await listRecords<StoredMedia>(FLYER_MEDIA_COLLECTION))
    .filter(item => item.storageMode === mode)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(flyerMediaView);
}

export async function initFlyerMedia(actor: string, input: unknown) {
  const upload = flyerMediaUploadSchema.parse(input);
  if (!hosted()) return { mode: "local" as const };
  if (await getRecord<StoredMedia>(FLYER_MEDIA_COLLECTION, upload.id))
    throw new AppError("Diese Datei wurde schon gespeichert.", 409);
  const expiresAt = Date.now() + 30 * 60_000;
  const uploadToken = await generateClientTokenFromReadWriteToken({
    token: token(),
    pathname: pathname(upload),
    maximumSizeInBytes: upload.size,
    allowedContentTypes: [upload.mimeType],
    validUntil: expiresAt,
    addRandomSuffix: false,
    allowOverwrite: false,
  });
  return {
    mode: "blob" as const,
    uploadToken,
    pathname: pathname(upload),
    ticket: stamp(actor, upload, expiresAt),
    expiresAt,
  };
}

export async function completeFlyerMedia(actor: string, input: unknown) {
  if (!hosted()) throw new AppError("Dieser Upload-Schritt ist hier nicht verfügbar.", 404);
  const { upload, ticket, expiresAt } = completeSchema.parse(input);
  if (
    expiresAt < Date.now() ||
    !timingSafeEqual(Buffer.from(ticket, "hex"), Buffer.from(stamp(actor, upload, expiresAt), "hex"))
  )
    throw new AppError("Bitte starten Sie den Upload erneut.", 403);
  const previous = await getRecord<StoredMedia>(FLYER_MEDIA_COLLECTION, upload.id);
  if (previous) {
    if (previous.name !== upload.name || previous.mimeType !== upload.mimeType || previous.size !== upload.size)
      throw new AppError("Diese Datei gehört zu einem anderen Upload.", 409);
    return flyerMediaView(previous);
  }
  const path = pathname(upload);
  const stored = await get(path, { token: token(), access: "private", useCache: false });
  if (!stored || stored.statusCode !== 200)
    throw new AppError("Die Datei ist noch nicht vollständig im Speicher angekommen.", 409);
  try {
    if (stored.blob.size !== upload.size || stored.blob.contentType !== upload.mimeType) {
      await stored.stream.cancel();
      throw new AppError("Größe oder Format der Datei stimmen nicht mit dem Upload überein.", 422);
    }
    return flyerMediaView(await record(actor, upload, await readLimited(stored.stream, upload.size), "blob"));
  } catch (error) {
    if (!(await getRecord(FLYER_MEDIA_COLLECTION, upload.id))) await del(path, { token: token() }).catch(() => {});
    throw error;
  }
}

export async function localFlyerMedia(actor: string, request: Request) {
  if (hosted()) throw new AppError("Dieser Upload-Schritt ist hier nicht verfügbar.", 404);
  const params = new URL(request.url).searchParams;
  const upload = flyerMediaUploadSchema.parse({
    id: params.get("id"),
    name: params.get("name"),
    mimeType: request.headers.get("content-type"),
    size: Number(params.get("size")),
  });
  const bytes = await readLimited(request.body, upload.size);
  const previous = await getRecord<StoredMedia>(FLYER_MEDIA_COLLECTION, upload.id);
  if (previous) {
    if (previous.contentHash !== sha(bytes)) throw new AppError("Diese Datei gehört zu einem anderen Upload.", 409);
    return flyerMediaView(previous);
  }
  await shapeOf(upload, bytes);
  await mkdir(directory(), { recursive: true });
  const file = filepath(upload);
  try {
    await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST" || sha(await readFile(file)) !== sha(bytes))
      throw new AppError("Die Datei konnte nicht gespeichert werden.", 409);
  }
  return flyerMediaView(await record(actor, upload, bytes, "local"));
}

/** Streams a clip or music file, with byte ranges for seeking. `name` is "<uuid>.<ext>". */
export async function readFlyerMedia(name: string, request: Request) {
  const id = flyerMediaId(`/api/admin/flyers/media/${name}`);
  const asset = id ? await getRecord<StoredMedia>(FLYER_MEDIA_COLLECTION, id) : null;
  if (!asset || asset.src !== `/api/admin/flyers/media/${name}` || hosted() !== (asset.storageMode === "blob"))
    throw new AppError("Diese Datei ist nicht verfügbar.", 404);
  const range = readVideoRange(request.headers.get("range"), asset.size);
  const headers: Record<string, string> = {
    "Content-Type": asset.mimeType,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
  };
  if (range === "invalid")
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${asset.size}` } });
  const count = range ? range.end - range.start + 1 : asset.size;
  if (range) headers["Content-Range"] = `bytes ${range.start}-${range.end}/${asset.size}`;
  headers["Content-Length"] = String(count);
  if (request.method === "HEAD") return new Response(null, { status: range ? 206 : 200, headers });
  let stream: ReadableStream<Uint8Array>;
  if (asset.storageMode === "local") {
    stream = Readable.toWeb(createReadStream(filepath(asset), range ?? {})) as ReadableStream<Uint8Array>;
  } else {
    const file = await get(pathname(asset), {
      token: token(),
      access: "private",
      headers: range ? { Range: `bytes=${range.start}-${range.end}` } : undefined,
    });
    if (!file || file.statusCode !== 200) throw new AppError("Die Datei ist gerade nicht verfügbar.", 404);
    if (range && file.headers.get("content-range") !== headers["Content-Range"]) {
      await file.stream.cancel();
      throw new AppError("Der Speicher hat einen ungültigen Ausschnitt geliefert.", 502);
    }
    stream = file.stream;
  }
  return new Response(stream, { status: range ? 206 : 200, headers });
}
