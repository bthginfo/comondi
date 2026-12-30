import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, randomBytes, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { wakeFor } from "../src/lib/server/social/publishing/types";
import { analyticsSettingsSchema } from "../src/lib/analytics/model";
import { verifyPassword } from "../src/lib/security";
import { publicationRecordSchema } from "../src/lib/social/publishing/model";
import seed from "./fixtures/starter-content.json";
import {
  openArchive,
  renewAccess,
  renewUnsubscribeKeys,
  safeBackupSnapshot,
  sealArchive,
  sha256,
  skippedCollections,
  type BackupSnapshot,
} from "../scripts/lib/backup-format";
import { backupFiles, backupStudioFiles, restoreStudioFile } from "../scripts/lib/backup-media";

const at = "2026-11-05T15:30:00.000Z";
const passphrase = "isolated backup passphrase for tests";
const state = { draft: seed, published: seed, revision: 1, updatedAt: at, publishedAt: at, revisions: [] };
const image = "/api/media/local/11111111-1111-4111-8111-111111111111.webp";

test("the archive keeps the content of the modules and drops everything that grants access or sends", () => {
  const snapshot = safeBackupSnapshot({
    state,
    records: {
      "newsletter:workspace": {
        settings: { revision: 3, enabled: true, provider: "Fixture", everEnabled: true },
        groups: [{ id: "g", name: "Neuigkeiten" }],
        subscribers: [
          {
            id: "1",
            email: "leserin@example.org",
            status: "confirmed",
            consent: { id: "c" },
            unsubscribeKey: "private",
          },
          { id: "2", email: "offen@example.org", status: "pending", pending: { hash: "private" } },
        ],
        campaigns: [
          {
            id: "k",
            subject: "Herbst",
            status: "queued",
            deliveries: [
              { subscriberId: "1", status: "queued", attempt: "private" },
              { subscriberId: "3", status: "sent" },
            ],
          },
        ],
        days: {},
        lease: { token: "private", until: at },
      },
      "consultations:main": { slots: [{ id: "s" }], bookings: [{ id: "b", name: "Rosa", tokenHash: "private" }] },
      "flyers:f": { id: "f", doc: { image } },
      "flyer-templates:t": { id: "t", name: "Vorlage" },
      "presentations:p": { id: "p", script: "title: Vortrag", links: [{ id: "l", hash: "private" }] },
      "coach-plays:c": { record: { id: "c", title: "Angriff" }, links: [{ hash: "private" }] },
      "coach-plays:d": { deletedAt: at },
      "club:directory": {
        teams: [{ id: "t" }],
        people: [
          { id: "1", name: "Mia", status: "active", hash: "private", sessionVersion: "private" },
          {
            id: "2",
            name: "Noah",
            status: "invited",
            invitation: { hash: "private", expiresAt: at },
            sessionVersion: "x",
          },
        ],
      },
      "club:calendar": { trainings: [{ id: "tr" }] },
      "club-avatars:1": "aW1hZ2U=",
      "staff-accounts:lena": { hash: "private" },
      "mcp-control:keys": { hash: "private" },
    },
  });
  const sealed = sealArchive(
    { version: 1, createdAt: at, commit: "a".repeat(40), project: "fixture", snapshot, files: [] },
    passphrase,
  );
  const { records } = openArchive(sealed, passphrase).snapshot as BackupSnapshot;
  assert.doesNotMatch(JSON.stringify(records), /private/);
  const newsletter = records["newsletter:workspace"] as any;
  assert.equal(newsletter.settings.enabled, false);
  assert.deepEqual(
    newsletter.subscribers.map((person: { email: string }) => person.email),
    ["leserin@example.org"],
  );
  assert.equal(newsletter.campaigns[0].status, "stopped");
  assert.deepEqual(
    newsletter.campaigns[0].deliveries.map((delivery: { status: string }) => delivery.status),
    ["skipped", "sent"],
  );
  assert.equal((records["consultations:main"] as any).bookings[0].tokenHash, "");
  assert.deepEqual(records["flyers:f"], { id: "f", doc: { image } });
  assert.deepEqual(records["presentations:p"], { id: "p", script: "title: Vortrag", links: [] });
  assert.deepEqual(records["coach-plays:d"], { deletedAt: at });
  assert.deepEqual(
    (records["club:directory"] as any).people.map((person: { name: string; status: string }) => [
      person.name,
      person.status,
    ]),
    [
      ["Mia", "active"],
      ["Noah", "disabled"],
    ],
  );
  assert.equal(records["club-avatars:1"] as unknown, "aW1hZ2U=");
  assert(!Object.keys(records).some(key => /^mcp-control:/.test(key)));

  renewUnsubscribeKeys(records);
  assert.match((records["newsletter:workspace"] as any).subscribers[0].unsubscribeKey, /^[a-f0-9]{64}$/);
  renewUnsubscribeKeys({});
});

test("the backup names collections with data it leaves out", () => {
  assert.deepEqual(
    skippedCollections({
      media: 4,
      "social-projects": 2,
      "presentation-revs": 2,
      "social-connector-apps": 2,
      "mcp-audit": 1,
      sessions: 0,
    }),
    [
      ["mcp-audit", 1],
      ["social-connector-apps", 2],
    ],
  );
});

test("uploads of a local installation are read from the data folder, never from another path", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "ws-backup-media-"));
  const previous = process.env.WS_LOCAL_DATA_DIR;
  delete process.env.WS_LOCAL_DATA_DIR;
  try {
    const bytes = Buffer.from("fixture image");
    mkdirSync(path.join(root, "public"));
    mkdirSync(path.join(root, ".data/media"), { recursive: true });
    writeFileSync(path.join(root, ".data/media", path.basename(image)), bytes);
    writeFileSync(path.join(root, ".data/secret.webp"), "secret");
    const backup = (url: string) =>
      backupFiles({ state: state as never, records: { "media:a": { id: "a", url, type: "image/webp" } } }, root, false);
    assert.deepEqual(await backup(image), [
      { url: image, visibility: "public", extension: "webp", sha: sha256(bytes), bytes: bytes.toString("base64") },
    ]);
    await assert.rejects(backup("/api/media/local/../secret.webp"));
    await assert.rejects(backup("/api/media/local/secret.webp"));
  } finally {
    if (previous !== undefined) process.env.WS_LOCAL_DATA_DIR = previous;
    rmSync(root, { recursive: true, force: true });
  }
});

const id = (digit: number) => `${digit}`.repeat(8) + "-1111-4111-8111-111111111111";
const daysAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
const post = (status: string, extra = {}) => ({
  id: id(1),
  source: {
    ...{ origin: "reference", formatId: "reference", title: "Notiz", brandKey: "default", brandLabel: "Marke" },
    ...{ kind: "note", slides: 1, url: null, snapshotHash: "a".repeat(64) },
  },
  ...{ kind: "text", slideIndex: 0, caption: "Text", altText: "", accountId: id(2), scheduledAt: at },
  ...{ timeZone: "Europe/Berlin", platform: "threads", delivery: "automatic", connectionMode: "native" },
  ...{ revision: 4, generation: 2, media: null, status, nextActionAt: at, createdAt: at, updatedAt: at },
  approval: { by: "private", at, contentHash: "b".repeat(64), mediaHash: "b".repeat(64), connectionGeneration: 1 },
  process: {
    ...{ phase: "create", containerId: null, containerCreatedAt: null, polls: 0, publishStartedAt: null },
    ...{ mediaId: null, confirmedAt: null, lastError: null },
  },
  lease: { token: id(3), until: at },
  ...extra,
});

test("team accounts, social accounts and statistics come back without any access", async () => {
  const visit = { visitor: "v", pages: [], generation: 2 };
  const snapshot = safeBackupSnapshot({
    state,
    records: {
      "staff-accounts:lena": {
        ...{ login: "lena", name: "Lena", role: "editor", enabled: true, changedAt: at, version: "private" },
        ...{ hash: "private", totp: { secret: "private", recovery: ["private"] }, totpSetup: { secret: "private" } },
      },
      "social-projects:p": { project: { id: "p", title: "Post" }, revision: 2, receipts: { private: {} } },
      "social-publications:a": {
        entry: post("scheduled"),
        projectSnapshot: null,
        approvedEpoch: 1,
        receipts: [{ id: "private" }],
        wake: { id: "private", dispatchLease: { token: "private" } },
      },
      "social-publications:b": {
        entry: post("published", { approval: null, lease: null, nextActionAt: null }),
        projectSnapshot: null,
      },
      "social-publishing-connections:c": {
        view: { id: "c", status: "connected", label: "Studio" },
        tokenCiphertext: "private",
        receipts: [],
      },
      "social-connector-accounts:d": {
        view: { id: "d", status: "connected", label: "Kanal" },
        ...{ target: { id: "t" }, appRevision: 1, sessionCiphertext: "private", refreshLease: { token: "private" } },
      },
      "social-connector-apps:threads": { clientId: "private", secretCiphertext: "private" },
      "social-connector-flows:f": { stateHash: "private" },
      "social-connector-jobs:j": { stateCiphertext: "private" },
      "workspace-push-devices:x": { endpoint: "private" },
      "sessions:s": { id: "private" },
      "analytics-settings:main": {
        ...{ revision: 3, enabled: true, everEnabled: true, generation: 2, retentionDays: 90, changedAt: at },
        ...{ secret: "private", goals: [] },
      },
      "analytics-sessions:new": { ...visit, startedAt: daysAgo(3) },
      "analytics-sessions:old": { ...visit, startedAt: daysAgo(120) },
    },
  });
  const archive = { version: 1 as const, createdAt: at, commit: "a".repeat(40), project: "fixture", files: [] };
  const records = openArchive(sealArchive({ ...archive, snapshot }, passphrase), passphrase).snapshot
    .records as BackupSnapshot["records"];
  assert.doesNotMatch(JSON.stringify(records), /private/);
  assert(!Object.keys(records).some(key => /^(social-connector-(apps|flows|jobs)|workspace-push|sessions)/.test(key)));

  renewAccess(records);
  const lena = records["staff-accounts:lena"];
  assert.deepEqual(
    [lena.login, lena.role, lena.enabled, lena.hash, "totp" in lena],
    ["lena", "editor", true, "", false],
  );
  assert.match(String(lena.version), /^[0-9a-f-]{36}$/);
  assert.equal(await verifyPassword("", String(lena.hash)), false);

  const planned = publicationRecordSchema.parse((records["social-publications:a"] as any).entry);
  assert.deepEqual(
    [planned.status, planned.approval, planned.lease, planned.caption],
    ["needs_review", null, null, "Text"],
  );
  assert.equal(wakeFor(planned), null);
  assert.equal(records["social-publications:a"].wake, null);
  assert.equal((records["social-publications:b"] as any).entry.status, "published");
  for (const [key, secret] of [
    ["social-publishing-connections:c", "tokenCiphertext"],
    ["social-connector-accounts:d", "sessionCiphertext"],
  ]) {
    assert.equal((records[key] as any).view.status, "disconnected");
    assert.equal(records[key][secret], "");
  }

  const settings = analyticsSettingsSchema.parse(records["analytics-settings:main"]);
  assert.equal(settings.generation, 3);
  assert(records["analytics-sessions:new"]);
  assert(!records["analytics-sessions:old"]);
});

test("private studio files return to the data folder and are checked against their records", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "ws-backup-studio-"));
  const previous = process.env.WS_LOCAL_DATA_DIR;
  delete process.env.WS_LOCAL_DATA_DIR;
  try {
    const bytes = Buffer.from("fixture file");
    const sha = sha256(bytes);
    const hash = sha256(Buffer.concat([Buffer.from("image/png\0"), bytes]));
    const names = {
      [`presentation-assets:${hash}`]: `presentation-assets/${hash}`,
      [`flyer-media:${id(1)}`]: `flyer-media/${id(1)}.mov`,
      [`social-assets:${id(2)}`]: `social-assets/${id(2)}.webp`,
      [`social-studio-videos:${id(3)}`]: `social-assets/video/${id(3)}.mp4`,
      [`social-publishing-media:${id(4)}`]: `publishing-media/${id(4)}.jpg`,
    };
    const keys = Object.keys(names);
    const source = () =>
      safeBackupSnapshot({
        state,
        records: {
          [keys[0]]: { hash, type: "image/png", size: bytes.length, storage: "record", data: "early build" },
          [keys[1]]: { mimeType: "video/quicktime", size: bytes.length, storageMode: "local", contentHash: sha },
          [keys[2]]: { storageMode: "local", storagePath: "/elsewhere/image.webp", preparedHash: sha },
          [keys[3]]: { mimeType: "video/mp4", size: bytes.length, storageMode: "local", contentHash: sha },
          [keys[4]]: {
            data: { mimeType: "image/jpeg", bytes: bytes.length, sha256: sha },
            ...{ storageMode: "local", storagePath: "/elsewhere/post.jpg" },
          },
          [`flyer-media:${id(5)}`]: { name: "Weg.mp4", mimeType: "video/mp4", size: 5, storageMode: "local" },
        },
      });
    for (const key of keys.slice(1)) {
      mkdirSync(path.dirname(path.join(root, ".data", names[key])), { recursive: true });
      writeFileSync(path.join(root, ".data", names[key]), bytes);
    }
    const databaseBytes = async (wanted: string) => (wanted === hash ? bytes.toString("base64") : null);
    const snapshot = source();
    const { files, missing } = await backupStudioFiles(snapshot, root, { cloud: false, used: 0, databaseBytes });
    assert.deepEqual(missing, [`flyer-media:${id(5)} „Weg.mp4“: Datei nicht gefunden`]);
    assert.deepEqual(
      files.map(file => [file.url, file.visibility]),
      keys.map(key => [key, "private"]),
    );
    const archive = openArchive(
      sealArchive(
        { version: 1, createdAt: at, commit: "a".repeat(40), project: "fixture", snapshot, files },
        passphrase,
      ),
      passphrase,
    );
    const records = archive.snapshot.records as BackupSnapshot["records"];
    assert.deepEqual(Object.keys(records).sort(), [...keys].sort());
    const target = path.join(root, "restored/.data");
    for (const file of archive.files) assert.equal(await restoreStudioFile(records, file, target), true);
    for (const key of keys) assert.deepEqual(readFileSync(path.join(target, names[key])), bytes);
    assert.deepEqual([records[keys[0]].storage, records[keys[0]].data], ["local", undefined]);
    assert.equal(records[keys[2]].storagePath, path.join(target, names[keys[2]]));
    assert.equal(records[keys[4]].storagePath, path.join(target, names[keys[4]]));
    const product = { ...archive.files[0], url: "https://example.org/product.pdf" };
    assert.equal(await restoreStudioFile(records, product, target), false);

    writeFileSync(path.join(root, ".data", names[keys[1]]), "changed file");
    await assert.rejects(backupStudioFiles(source(), root, { cloud: false, used: 0, databaseBytes }), /stimmt nicht/);
    const hosted = source();
    hosted.records[keys[0]].storage = "blob";
    await assert.rejects(backupStudioFiles(hosted, root, { cloud: false, used: 0 }), /--cloud-media/);
    const traversal = { ...hosted, records: { "flyer-media:../../secret": { storageMode: "local" } } };
    await assert.rejects(backupStudioFiles(traversal, root, { cloud: false, used: 0 }), /ungültig/);
    assert(!existsSync(path.join(root, "secret")));
  } finally {
    if (previous !== undefined) process.env.WS_LOCAL_DATA_DIR = previous;
    rmSync(root, { recursive: true, force: true });
  }
});

test("archives of earlier versions still open", () => {
  const magic = Buffer.from("WSBACKUP1\n");
  const bytes = Buffer.from("fixture");
  const file = { url: "/a.png", visibility: "public", extension: "png", sha: sha256(bytes) } as const;
  const files = [{ ...file, bytes: bytes.toString("base64") }];
  const snapshot = { state, records: { "flyers:f": { id: "f" } } };
  const salt = randomBytes(16),
    iv = randomBytes(12);
  const key = scryptSync(passphrase, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(magic);
  const json = JSON.stringify({
    ...{ version: 1, createdAt: at, commit: "a".repeat(40), project: "fixture" },
    ...{ snapshot, files },
  });
  const body = Buffer.concat([cipher.update(json), cipher.final()]);
  const archive = openArchive(Buffer.concat([magic, salt, iv, cipher.getAuthTag(), body]), passphrase);
  assert.deepEqual(archive.files, files);
  assert.deepEqual(archive.snapshot.records, snapshot.records);
  renewAccess(archive.snapshot.records as BackupSnapshot["records"]);
});
