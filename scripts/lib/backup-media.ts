import { mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, head } from "@vercel/blob";
import { validateDigitalBytes, privateCommerceUrl } from "../../src/lib/commerce/assets";
import { localDataDirectory } from "../../src/lib/database-policy";
import { fileLimit, filesLimit, mediaLimit, sha256, type BackupFile, type BackupSnapshot } from "./backup-format";

const extensions: Record<string, BackupFile["extension"]> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/svg+xml": "svg",
  "image/avif": "avif",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
};

async function collect(stream: ReadableStream<Uint8Array>, limit = mediaLimit) {
  const reader = stream.getReader(),
    chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) {
        await reader.cancel();
        throw new Error(`Eine Datei überschreitet ${limit / 1048576} MB.`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}

export async function bundledBytes(root: string, url: string) {
  if (!/^\/[a-zA-Z0-9_.\/-]+$/.test(url) || url.startsWith("//") || url.split("/").includes(".."))
    throw new Error("Unsicherer lokaler Medienpfad.");
  const publicRoot = await realpath(path.join(root, "public"));
  const target = await realpath(path.join(publicRoot, url.slice(1)));
  const relative = path.relative(publicRoot, target);
  if (!relative || relative.startsWith(".." + path.sep) || path.isAbsolute(relative))
    throw new Error("Der Medienpfad liegt außerhalb des Projekts.");
  const info = await stat(target);
  if (!info.isFile() || info.size > mediaLimit) throw new Error("Die Mediendatei kann nicht gesichert werden.");
  return readFile(target);
}

// Uploads of a local installation (src/lib/local-media.ts): served by a route, stored in .data/media.
const localUpload = /^\/api\/media\/local\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp)$/;
async function localBytes(root: string, name: string) {
  const file = path.join(localDataDirectory(process.env, root), "media", name);
  const info = await stat(file);
  if (!info.isFile() || info.size > mediaLimit) throw new Error("Die Mediendatei kann nicht gesichert werden.");
  return readFile(file);
}

async function blobBytes(url: string, visibility: BackupFile["visibility"]) {
  const parsed = new URL(url);
  const isPublic =
    /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/media\//i.test(url) &&
    !parsed.username &&
    !parsed.password &&
    !parsed.port &&
    !parsed.search &&
    !parsed.hash;
  if (!(visibility === "private" ? privateCommerceUrl(url) : isPublic))
    throw new Error("Nur Medien aus dem eigenen Blob-Speicher können gesichert werden.");
  const token =
    visibility === "private" ? process.env.PRIVATE_COMMERCE_BLOB_READ_WRITE_TOKEN : process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("Der Zugang zum eigenen Blob-Speicher fehlt.");
  const abortSignal = AbortSignal.timeout(25000);
  const pathname = decodeURIComponent(parsed.pathname.slice(1));
  const meta = await head(pathname, { token, abortSignal });
  if (meta.url !== url || meta.size > mediaLimit)
    throw new Error("Die Datei gehört nicht zum verbundenen Speicher oder ist zu groß.");
  const result = await get(pathname, { access: visibility, token, abortSignal, useCache: false });
  if (result?.statusCode !== 200 || !result.stream || result.blob.url !== url)
    throw new Error("Die Datei konnte nicht vollständig gelesen werden.");
  return collect(result.stream);
}

export async function backupFiles(snapshot: BackupSnapshot, root: string, cloud: boolean) {
  const files = new Map<string, BackupFile>();
  let size = 0;
  for (const [key, data] of Object.entries(snapshot.records)) {
    if (!key.startsWith("media:") && !key.startsWith("commerce-assets:")) continue;
    const visibility = key.startsWith("commerce-assets:") ? "private" : "public";
    const url = String(data.url ?? "");
    if (files.has(visibility + url)) continue;
    try {
      const extension = extensions[String(visibility === "private" ? data.contentType : data.type)];
      if (!extension || (extension === "svg" && !url.startsWith("/")))
        throw new Error("Dieser Dateityp braucht eine gesonderte Sicherung.");
      if (!url.startsWith("/") && !cloud) throw new Error("Für Dateien im Blob-Speicher bitte --cloud-media angeben.");
      const upload = visibility === "public" ? localUpload.exec(url)?.[1] : undefined;
      const bytes = upload
        ? await localBytes(root, upload)
        : url.startsWith("/") && visibility === "public"
          ? await bundledBytes(root, url)
          : await blobBytes(url, visibility);
      const sha = sha256(bytes);
      if (visibility === "private") validateDigitalBytes(bytes, String(data.contentType));
      if (!bytes.length || (data.sha256 && data.sha256 !== sha))
        throw new Error("Der Inhalt stimmt nicht mit der gespeicherten Datei überein.");
      size += bytes.length;
      if (size > filesLimit) throw new Error("Die Mediendateien überschreiten das Archivlimit.");
      files.set(visibility + url, { url, visibility, extension, sha, bytes: bytes.toString("base64") });
    } catch (error) {
      throw new Error("Eine Datei in der Medienbibliothek oder im Shop fehlt oder kann nicht gesichert werden.", {
        cause: error,
      });
    }
  }
  return [...files.values()];
}

type Studio = {
  /** File below the data folder of a local installation. */
  local: string;
  /** Path in the private Blob store, and the variables that may hold its token. */
  blob: string;
  tokens: string[];
  type: string;
  size?: number;
  matches: (bytes: Buffer) => boolean;
  /** What the record needs once its file lies in the data folder `data`. */
  restored: (data: string) => Record<string, unknown>;
};
const studioTypes: Record<string, BackupFile["extension"]> = {
  ...extensions,
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
};
const socialToken = "PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Where the studios keep the private file of a record (src/lib/presentations/assets.ts, src/lib/flyers/media-server.ts,
 * src/lib/server/social/assets.ts, videos.ts and publishing/media-prepare.ts), or null for any other record.
 */
function studioFile(key: string, record: Record<string, unknown>): Studio | null {
  const colon = key.indexOf(":");
  const id = key.slice(colon + 1);
  const data = (record.data ?? {}) as Record<string, unknown>;
  const by = (hash: unknown) => (bytes: Buffer) => sha256(bytes) === hash;
  const local = () => ({ storageMode: "local" });
  switch (key.slice(0, colon)) {
    case "presentation-assets":
      if (!/^[a-f0-9]{64}$/.test(id)) break;
      return {
        local: "presentation-assets/" + id,
        blob: "presentation-studio/" + id,
        tokens: ["PRIVATE_PRESENTATION_BLOB_READ_WRITE_TOKEN", socialToken],
        type: String(record.type),
        size: Number(record.size),
        matches: bytes => sha256(Buffer.concat([Buffer.from(record.type + "\0"), bytes])) === id,
        restored: () => ({ storage: "local" }),
      };
    case "flyer-media": {
      if (!uuid.test(id)) break;
      const name = id + "." + studioTypes[String(record.mimeType)];
      return {
        local: "flyer-media/" + name,
        blob: "design-studio/media/" + name,
        tokens: ["PRIVATE_DESIGN_BLOB_READ_WRITE_TOKEN", socialToken],
        type: String(record.mimeType),
        size: Number(record.size),
        matches: by(record.contentHash),
        restored: local,
      };
    }
    case "social-studio-videos": {
      if (!uuid.test(id)) break;
      const name = id + "." + studioTypes[String(record.mimeType)];
      return {
        local: "social-assets/video/" + name,
        blob: "social-studio/video/" + name,
        tokens: [socialToken],
        type: String(record.mimeType),
        size: Number(record.size),
        matches: by(record.contentHash),
        restored: local,
      };
    }
    case "social-assets": {
      if (!uuid.test(id)) break;
      const file = "social-assets/" + id + ".webp";
      return {
        local: file,
        blob: "social-studio/" + id + ".webp",
        tokens: [socialToken],
        type: "image/webp",
        matches: by(record.preparedHash),
        restored: folder => ({ storageMode: "local", storagePath: path.join(folder, file) }),
      };
    }
    case "social-publishing-media": {
      if (!uuid.test(id)) break;
      const name = id + (data.mimeType === "image/jpeg" ? ".jpg" : ".mp4");
      return {
        local: "publishing-media/" + name,
        blob: "social-publishing/" + name,
        tokens: [socialToken],
        type: String(data.mimeType),
        size: Number(data.bytes),
        matches: by(data.sha256),
        restored: folder => ({ storageMode: "local", storagePath: path.join(folder, "publishing-media", name) }),
      };
    }
    default:
      return null;
  }
  throw new Error("Ein Dateiverweis der Studios ist ungültig: " + key);
}

/** The stored bytes, or null when the file no longer exists. */
async function studioBytes(
  file: Studio,
  mode: unknown,
  root: string,
  cloud: boolean,
  databaseBytes: () => Promise<string | null>,
) {
  if (mode === "record") {
    const data = await databaseBytes();
    return data ? Buffer.from(data, "base64") : null;
  }
  if (mode === "local") {
    return readFile(path.join(localDataDirectory(process.env, root), file.local)).catch(error => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
  }
  if (!cloud) throw new Error("Für Dateien der Studios im Blob-Speicher bitte --cloud-media angeben.");
  const token = file.tokens.map(name => process.env[name]).find(Boolean);
  if (!token) throw new Error(`Der Zugang zum privaten Speicher der Studios fehlt (${file.tokens[0]}).`);
  const result = await get(file.blob, {
    access: "private",
    token,
    abortSignal: AbortSignal.timeout(300_000),
    useCache: false,
  });
  if (!result) return null;
  if (result.statusCode !== 200 || !result.stream)
    throw new Error("Eine Datei der Studios konnte nicht vollständig gelesen werden.");
  return collect(result.stream, fileLimit);
}

/**
 * Private files of the Presentation, Design and Social Studio. They are addressed by the key of their record. Files that
 * no longer exist or do not fit into the archive are named in `missing`, and their records leave the snapshot.
 */
export async function backupStudioFiles(
  snapshot: BackupSnapshot,
  root: string,
  options: { cloud: boolean; used: number; databaseBytes?: (hash: string) => Promise<string | null> },
) {
  const files: BackupFile[] = [],
    missing: string[] = [];
  let size = options.used;
  for (const [key, record] of Object.entries(snapshot.records)) {
    const file = studioFile(key, record);
    if (!file) continue;
    const omit = (reason: string) => {
      missing.push(`${key}${record.name ? ` „${record.name}“` : ""}: ${reason}`);
      delete snapshot.records[key];
    };
    if (size + (file.size || 0) > filesLimit) {
      omit("passt nicht mehr in das Archiv");
      continue;
    }
    const bytes = await studioBytes(file, record.storage ?? record.storageMode, root, options.cloud, async () =>
      options.databaseBytes ? options.databaseBytes(key.slice(key.indexOf(":") + 1)) : null,
    );
    if (!bytes) {
      omit("Datei nicht gefunden");
      continue;
    }
    const extension = studioTypes[file.type];
    if (!extension || (file.size !== undefined && file.size !== bytes.length) || !file.matches(bytes))
      throw new Error("Eine Datei der Studios stimmt nicht mit ihrem Eintrag überein: " + key);
    if (size + bytes.length > filesLimit) {
      omit("passt nicht mehr in das Archiv");
      continue;
    }
    size += bytes.length;
    files.push({
      url: key,
      visibility: "private",
      extension,
      sha: sha256(bytes),
      bytes: bytes.toString("base64"),
    });
  }
  return { files, missing };
}

/** Puts a studio file back into the data folder and points its record there; false for any other file. */
export async function restoreStudioFile(records: BackupSnapshot["records"], file: BackupFile, data: string) {
  const record = file.visibility === "private" ? records[file.url] : undefined;
  const target = record && studioFile(file.url, record);
  if (!target) return false;
  const bytes = Buffer.from(file.bytes, "base64");
  if (!target.matches(bytes)) throw new Error("Eine Datei der Studios stimmt nicht mit ihrem Eintrag überein.");
  const full = path.join(data, target.local);
  await mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
  await writeFile(full, bytes, { flag: "wx", mode: 0o600 });
  Object.assign(record, target.restored(data));
  return true;
}
