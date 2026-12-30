import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID, scryptSync } from "node:crypto";
import { z } from "zod";
import { websiteSchema } from "../../src/lib/validation";

/** Earlier archives: one encrypted JSON document with the files inside as base64. */
const firstMagic = Buffer.from("WSBACKUP1\n");
/** Current archives: length of the JSON document, the document, then the bytes of its files one after another. */
const magic = Buffer.from("WSBACKUP2\n");
export const contentLimit = 96 * 1024 * 1024;
export const filesLimit = 512 * 1024 * 1024;
export const archiveLimit = contentLimit + filesLimit;
/** One file of the media library or the shop. */
export const mediaLimit = 12 * 1024 * 1024;
/** One file of the studios; video clips of the Design Studio may have this size. */
export const fileLimit = 200 * 1024 * 1024;
const timestamp = z.string().datetime();
const sha = z.string().regex(/^[a-f0-9]{64}$/);
const fileSchema = z
  .object({
    url: z.string().min(1).max(1500),
    visibility: z.enum(["public", "private"]),
    extension: z.enum([
      ...["svg", "png", "webp", "jpg", "gif", "avif", "pdf", "zip"],
      ...["mp4", "webm", "mov", "mp3", "m4a", "aac", "wav", "ogg"],
    ] as const),
    sha,
    bytes: z
      .string()
      .min(4)
      .max(Math.ceil(fileLimit / 3) * 4),
  })
  .strict();
const snapshotSchema = z.object({
  state: z.object({
    draft: websiteSchema,
    published: websiteSchema,
    revision: z.number().int().positive(),
    updatedAt: timestamp,
    publishedAt: timestamp.nullable(),
    revisions: z
      .array(
        z.object({ id: z.string().min(1), label: z.string().max(500), createdAt: timestamp, content: websiteSchema }),
      )
      .max(30),
  }),
  records: z.record(z.string().min(1).max(350), z.unknown()),
});
const archiveSchema = z
  .object({
    version: z.literal(1),
    createdAt: timestamp,
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    project: z.string().min(1).max(200),
    snapshot: snapshotSchema,
    files: z.array(fileSchema).max(10000),
  })
  .strict();
export type BackupArchive = z.infer<typeof archiveSchema>;
export type BackupSnapshot = {
  state: BackupArchive["snapshot"]["state"];
  records: Record<string, Record<string, unknown>>;
};
export type BackupFile = BackupArchive["files"][number];
export const backedUpCollections = [
  "settings",
  "media",
  "inquiries",
  "reservations-by-date",
  "commerce",
  "commerce-archive",
  "commerce-assets",
  "business-documents",
  "business-designs",
  "commerce-documents",
  "newsletter",
  "consultations",
  "flyers",
  "flyer-templates",
  "flyer-media",
  "presentations",
  "presentation-versions",
  "presentation-comments",
  "presentation-thumbnails",
  "presentation-assets",
  "coach-plays",
  "club",
  "club-messages",
  "club-avatars",
  "club-appearance-images",
  "staff-accounts",
  "social-projects",
  "social-brand",
  "social-assets",
  "social-studio-videos",
  "social-publications",
  "social-publishing-media",
  "social-publishing-connections",
  "social-connector-accounts",
  "analytics-settings",
  "analytics-sessions",
];
/** Working copies and counters of the Presentation Studio; the files themselves are in the archive. */
const derivedCollections = [
  "presentation-asset-data",
  "presentation-asset-usage",
  "presentation-revs",
  "presentation-presence",
];
/** Collections whose records are one encoded picture instead of an object. */
const pictureCollections = ["club-avatars", "club-appearance-images"];
export const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

type Entry = Record<string, unknown>;
const list = (value: unknown) => z.array(z.record(z.string(), z.unknown())).parse(value ?? []);

/** An order without its access to a running checkout and without a mail that is just being sent. */
function savedOrder(order: Entry): Entry {
  const {
    checkoutUrl: _url,
    checkoutRequest: _request,
    requestKey: _key,
    requestDigest: _digest,
    checkoutFirstAttempt: _attempt,
    ...saved
  } = order;
  const { leaseUntil: _until, leaseId: _lease, ...mail } = (saved.mail || {}) as Entry;
  return {
    ...saved,
    requestKey: "",
    requestDigest: "",
    mail: { ...mail, ...(mail.status === "sending" ? { status: "failed" } : {}) },
  };
}

const disconnected = "Aus einer Sicherung wiederhergestellt. Bitte dieses Konto neu verbinden.";
/**
 * Content of the modules without what grants access or triggers something: password hashes, invitations, share links,
 * booking and unsubscribe tokens, access to social accounts, and everything still waiting to be sent.
 */
const moduleContent: Record<string, (entry: Entry, id: string) => Entry | null> = {
  newsletter: ({ lease: _lease, pausedUntil: _paused, pauses: _pauses, ...entry }) => ({
    ...entry,
    settings: { ...(entry.settings as Entry), enabled: false },
    // Unconfirmed signups expire anyway; confirmed people get a new unsubscribe key on restore.
    subscribers: list(entry.subscribers)
      .filter(person => person.status !== "pending")
      .map(({ pending: _pending, unsubscribeKey: _key, ...person }) => person),
    campaigns: list(entry.campaigns).map(campaign => ({
      ...campaign,
      ...(campaign.status === "queued" ? { status: "stopped" } : {}),
      deliveries: list(campaign.deliveries).map(({ attempt: _attempt, retryAt: _retry, ...delivery }) => ({
        ...delivery,
        status:
          delivery.status === "queued" ? "skipped" : delivery.status === "sending" ? "uncertain" : delivery.status,
      })),
    })),
  }),
  consultations: entry => ({
    ...entry,
    bookings: list(entry.bookings).map(booking => ({ ...booking, tokenHash: "" })),
  }),
  presentations: entry => ({ ...entry, links: [] }),
  "coach-plays": entry => ("record" in entry ? { ...entry, links: [] } : entry),
  club: (entry, id) =>
    id === "directory"
      ? {
          ...entry,
          // Members keep their profile and are invited again; open invitations are closed.
          people: list(entry.people).map(({ hash: _hash, invitation: _invitation, ...person }) => ({
            ...person,
            sessionVersion: "",
            ...(person.status === "invited" ? { status: "disabled" } : {}),
          })),
        }
      : entry,
  // Bytes kept inside the record of early builds are archived as a file.
  "presentation-assets": ({ data: _data, ...entry }) => entry,
  // Name, role and lock stay. Without a password hash nobody can sign in until the owner resets the password.
  "staff-accounts": ({ login, name, role, enabled, changedAt }) => ({
    login,
    name,
    role,
    enabled: enabled === true,
    changedAt,
    version: "",
    hash: "",
  }),
  "social-projects": entry => ({ ...entry, receipts: {} }),
  "social-brand": entry => ({ ...entry, receipts: {} }),
  "social-publications": ({ entry, projectSnapshot }) => {
    if (!entry || typeof entry !== "object") return null;
    const post = entry as Entry;
    const waiting = ["scheduling", "scheduled", "processing"].includes(String(post.status));
    return {
      entry: {
        ...post,
        ...(waiting
          ? {
              status: "needs_review",
              process: {
                ...(post.process as Entry),
                phase: "review",
                lastError:
                  "Aus einer Sicherung wiederhergestellt. Bitte prüfen, ob der Beitrag schon erschienen ist, und neu freigeben.",
              },
            }
          : {}),
        approval: null,
        lease: null,
        nextActionAt: null,
      },
      projectSnapshot: projectSnapshot ?? null,
      approvedEpoch: null,
      receipts: [],
      wake: null,
    };
  },
  "social-publishing-connections": ({ view }) => ({
    view: { ...(view as Entry), status: "disconnected", lastError: disconnected },
    tokenCiphertext: "",
    receipts: [],
  }),
  "social-connector-accounts": ({ view, target, appRevision }) => ({
    view: { ...(view as Entry), status: "disconnected", lastError: disconnected },
    target,
    appRevision,
    sessionCiphertext: "",
    receipts: [],
    refreshLease: null,
    sendLease: null,
  }),
  // Visitor and visit numbers were derived with this key; without it they cannot be linked to a browser again.
  "analytics-settings": entry => ({ ...entry, secret: "" }),
};

/** Visits older than the retention period of the website do not come back through a backup. */
function dropExpiredVisits(records: BackupSnapshot["records"]) {
  const days = Number(records["analytics-settings:main"]?.retentionDays) || 90;
  const oldest = new Date(Date.now() - days * 86400000).toISOString();
  for (const [key, visit] of Object.entries(records))
    if (key.startsWith("analytics-sessions:") && !(String(visit.startedAt ?? "") >= oldest)) delete records[key];
}

/** New random values in place of the ones the archive never contains: team account versions and the statistics key. */
export function renewAccess(records: BackupSnapshot["records"]) {
  for (const [key, entry] of Object.entries(records))
    if (key.startsWith("staff-accounts:")) entry.version = randomUUID();
  const analytics = records["analytics-settings:main"];
  if (analytics) {
    analytics.secret = randomBytes(48).toString("base64url");
    analytics.generation = Number(analytics.generation) + 1;
  }
}

/** Confirmed subscribers need an unsubscribe key to receive mail; the archive never contains the previous ones. */
export function renewUnsubscribeKeys(records: BackupSnapshot["records"]) {
  const newsletter = records["newsletter:workspace"];
  if (newsletter)
    newsletter.subscribers = list(newsletter.subscribers).map(person =>
      person.status === "confirmed" ? { ...person, unsubscribeKey: randomBytes(32).toString("hex") } : person,
    );
}

/** Collections with data that the archive leaves out, with their number of records. */
export function skippedCollections(counts: Record<string, number>) {
  return Object.entries(counts)
    .filter(([name, count]) => count > 0 && !backedUpCollections.includes(name) && !derivedCollections.includes(name))
    .sort(([a], [b]) => a.localeCompare(b));
}

export function safeBackupSnapshot(value: unknown): BackupSnapshot {
  const snapshot = snapshotSchema.parse(value);
  const records: BackupSnapshot["records"] = {};
  for (const [key, original] of Object.entries(snapshot.records)) {
    const colon = key.indexOf(":");
    if (!backedUpCollections.includes(key.slice(0, colon)) || colon < 1 || colon === key.length - 1) continue;
    if (key.startsWith("reservations-by-date:")) {
      const source = Array.isArray(original)
        ? original
        : z.object({ bookings: z.array(z.unknown()) }).parse(original).bookings;
      const bookings = z.array(z.record(z.string(), z.unknown())).parse(source);
      records[key] = {
        bookings: bookings.map(booking => {
          const delivery = booking.delivery as { status?: string; at?: string } | undefined;
          return delivery?.status === "sending" ? { ...booking, delivery: { ...delivery, status: "failed" } } : booking;
        }),
      };
      continue;
    }
    if (pictureCollections.includes(key.slice(0, colon))) {
      records[key] = z.string().parse(original) as unknown as Entry;
      continue;
    }
    const entry = { ...z.record(z.string(), z.unknown()).parse(original) };
    if (key.startsWith("settings:")) {
      if (key !== "settings:site") continue;
      entry.smtp = { enabled: false, host: "", port: 465, secure: true, user: "", from: "", to: "", password: "" };
    }
    if (key.startsWith("inquiries:")) {
      delete entry.receiptLease;
      delete entry.submissionHash;
      const proposal = entry.proposal;
      if (proposal && typeof proposal === "object") {
        const { tokenHash: _token, ...view } = proposal as Record<string, unknown>;
        entry.proposal = { ...view, ...(view.status === "offered" ? { status: "revoked" } : {}) };
      }
    }
    if (key.startsWith("commerce-archive:")) {
      records[key] = savedOrder(entry);
      continue;
    }
    if (key.startsWith("commerce:")) {
      if (key !== "commerce:state" || !Array.isArray(entry.orders)) continue;
      entry.orders = entry.orders.map(savedOrder);
    }
    const content = moduleContent[key.slice(0, colon)];
    const kept = content ? content(entry, key.slice(colon + 1)) : entry;
    if (kept) records[key] = kept;
  }
  dropExpiredVisits(records);
  return { state: snapshot.state, records };
}

function keyFor(passphrase: string, salt: Uint8Array) {
  if (passphrase.length < 16 || passphrase.length > 512)
    throw new Error("Die Sicherung benötigt eine Passphrase mit 16 bis 512 Zeichen.");
  return scryptSync(passphrase, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

export function sealArchive(archive: BackupArchive, passphrase: string) {
  const { files, ...content } = archiveSchema.parse(archive);
  const bodies = files.map(file => Buffer.from(file.bytes, "base64"));
  const json = Buffer.from(
    JSON.stringify({
      ...content,
      files: files.map(({ bytes: _bytes, ...file }, index) => ({ ...file, size: bodies[index].length })),
    }),
  );
  if (json.length > contentLimit) throw new Error("Die Inhalte überschreiten das Archivlimit von 96 MB.");
  if (bodies.reduce((sum, body) => sum + body.length, 0) > filesLimit)
    throw new Error("Die Dateien überschreiten das Archivlimit von 512 MB.");
  const length = Buffer.alloc(4);
  length.writeUInt32LE(json.length);
  const salt = randomBytes(16),
    iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(passphrase, salt), iv);
  cipher.setAAD(magic);
  const encrypted = [length, json, ...bodies].map(part => cipher.update(part));
  encrypted.push(cipher.final());
  return Buffer.concat([magic, salt, iv, cipher.getAuthTag(), ...encrypted]);
}

/** The JSON document of a current archive, with the bytes of its files put back. */
function unpack(bytes: Buffer): unknown {
  const start = 4 + bytes.readUInt32LE(0);
  const archive = JSON.parse(bytes.toString("utf8", 4, start));
  let offset = start;
  const files = list(archive.files).map(({ size, ...file }) => {
    const end = offset + z.number().int().positive().max(fileLimit).parse(size);
    if (end > bytes.length) throw new Error("Eine Datei in der Sicherung ist unvollständig.");
    const body = bytes.toString("base64", offset, end);
    offset = end;
    return { ...file, bytes: body };
  });
  return { ...archive, files };
}

export function openArchive(encrypted: Buffer, passphrase: string): BackupArchive {
  const format = [firstMagic, magic].find(value => encrypted.subarray(0, value.length).equals(value));
  if (!format || encrypted.length <= format.length + 44 || encrypted.length > archiveLimit + format.length + 48)
    throw new Error("Diese Datei ist keine unterstützte Website-Sicherung.");
  const offset = format.length;
  let bytes: Buffer;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      keyFor(passphrase, encrypted.subarray(offset, offset + 16)),
      encrypted.subarray(offset + 16, offset + 28),
    );
    decipher.setAAD(format);
    decipher.setAuthTag(encrypted.subarray(offset + 28, offset + 44));
    bytes = Buffer.concat([decipher.update(encrypted.subarray(offset + 44)), decipher.final()]);
  } catch {
    throw new Error("Passphrase oder Integritätsprüfung der Sicherung stimmt nicht.");
  }
  const archive = archiveSchema.parse(format === magic ? unpack(bytes) : JSON.parse(bytes.toString("utf8")));
  for (const file of archive.files) {
    const body = Buffer.from(file.bytes, "base64");
    if (!body.length || body.length > fileLimit || sha256(body) !== file.sha)
      throw new Error("Eine Datei in der Sicherung ist unvollständig.");
  }
  return { ...archive, snapshot: safeBackupSnapshot(archive.snapshot) };
}

export function rebindMedia(value: unknown, locations: ReadonlyMap<string, string>): unknown {
  if (typeof value === "string") return locations.get(value) ?? value;
  if (Array.isArray(value)) return value.map(entry => rebindMedia(entry, locations));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      key === "srcSet" && typeof entry === "string"
        ? entry
            .split(",")
            .map(source => source.trim().replace(/^\S+/, url => locations.get(url) ?? url))
            .join(", ")
        : rebindMedia(entry, locations),
    ]),
  );
}
