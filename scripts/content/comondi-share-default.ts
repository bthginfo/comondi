/**
 * One-off migration: /comondi/og.png becomes the default sharing image (Settings › General), pages, posts and
 * templates that only repeat it lose it as their own image. Start it by hand:
 *
 *   npm run content:comondi-share-default                                   dry run, nothing is written
 *   npm run content:comondi-share-default -- --apply --backup <folder>      backup first, then save
 *
 * Draft and published version are saved together through the app's own store function (saveSnapshots), with a
 * revision and an entry in the version history, exactly like publishing a post. Without WS_USE_REMOTE_DATABASE=1 the
 * script works on the local .data store, even when a DATABASE_URL is present.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CmsState } from "../../src/lib/types";
import { runShareDefaultMigration } from "./comondi-share-default-migration";

const argv = process.argv.slice(2);
const usage =
  "Aufruf: npm run content:comondi-share-default -- [--dry-run] [--apply --backup <Ordner>]\nOhne WS_USE_REMOTE_DATABASE=1 arbeitet das Skript mit den lokalen Daten in .data.";
if (argv.includes("--help") || argv.includes("-h")) {
  console.log(usage);
  process.exit(0);
}
let backupDir: string | undefined;
const flags = new Set<string>();
for (let index = 0; index < argv.length; index++) {
  const arg = argv[index];
  if (arg === "--backup") {
    backupDir = argv[++index];
    if (!backupDir || backupDir.startsWith("--")) {
      console.error("--backup braucht einen Ordner.");
      process.exit(2);
    }
  } else if (arg.startsWith("--backup=")) backupDir = arg.slice("--backup=".length);
  else if (arg === "--dry-run" || arg === "--apply") flags.add(arg);
  else {
    console.error(`Unbekannte Option: ${arg}\n${usage}`);
    process.exit(2);
  }
}
if (flags.has("--dry-run") && flags.has("--apply")) {
  console.error("--dry-run und --apply schließen sich aus.");
  process.exit(2);
}
const apply = flags.has("--apply");
if (apply && !backupDir) {
  console.error("--apply braucht --backup <Ordner>: Vor dem Speichern wird eine vollständige Sicherung geschrieben.");
  process.exit(2);
}

const remote = process.env.WS_USE_REMOTE_DATABASE === "1" && Boolean(process.env.DATABASE_URL);
if (!remote) delete process.env.DATABASE_URL;
if (process.env.WS_USE_REMOTE_DATABASE === "1" && !remote) {
  console.error("WS_USE_REMOTE_DATABASE=1 ist gesetzt, aber DATABASE_URL fehlt.");
  process.exit(2);
}
const source = remote
  ? `Datenbank ${new URL(process.env.DATABASE_URL!).hostname}`
  : `lokale Daten (${path.join(process.cwd(), ".data", "cms.json")})`;

/** Writes draft and published version (with revision and timestamps) and reads the file back before anything is saved. */
async function writeBackup(state: CmsState): Promise<string> {
  const folder = path.resolve(backupDir!);
  await mkdir(folder, { recursive: true });
  const file = path.join(
    folder,
    `comondi-share-default-backup-r${state.revision}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
  );
  const backup = {
    createdAt: new Date().toISOString(),
    source,
    revision: state.revision,
    updatedAt: state.updatedAt,
    publishedAt: state.publishedAt,
    draft: state.draft,
    published: state.published,
  };
  await writeFile(file, JSON.stringify(backup, null, 2), { mode: 0o600, flag: "wx" });
  const check = JSON.parse(await readFile(file, "utf8"));
  if (
    JSON.stringify(check.draft) !== JSON.stringify(state.draft) ||
    JSON.stringify(check.published) !== JSON.stringify(state.published)
  )
    throw new Error(`Die Sicherung ${file} ist unvollständig. Es wurde nichts gespeichert.`);
  return file;
}

async function main() {
  // The data source is chosen when db.ts is loaded, so it is imported after the checks above.
  const db = await import("../../src/lib/db");
  const { siteUrl } = await db.getSettings();
  await runShareDefaultMigration(
    { getState: db.getState, saveSnapshots: db.saveSnapshots },
    {
      apply,
      base: (siteUrl || "http://localhost:3000").replace(/\/$/, ""),
      source,
      log: line => console.log(line),
      backup: writeBackup,
    },
  );
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
