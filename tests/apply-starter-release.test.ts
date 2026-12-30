import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  abortStarterRelease,
  applyStarterRelease,
  checkStarterRelease,
  conflictMarkers,
  continueStarterRelease,
  lineEnding,
  mergedParts,
  openConflicts,
  protectedReason,
  removeOldCopies,
  resolveNoise,
  significantLines,
  starterReleases,
  takeSide,
  tokenChanges,
} from "../scripts/apply-starter-release.mjs";

// The script commits with the identity of the project's owner. The temporary projects of these tests have none of
// their own, and a CI runner has no global one either.
Object.assign(process.env, {
  GIT_AUTHOR_NAME: "Starter Test",
  GIT_AUTHOR_EMAIL: "starter@example.invalid",
  GIT_COMMITTER_NAME: "Starter Test",
  GIT_COMMITTER_EMAIL: "starter@example.invalid",
});

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=Starter Test", "-c", "user.email=starter@example.invalid", ...args], {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
const file = (dir: string, name: string) => readFile(path.join(dir, name), "utf8");
async function put(dir: string, name: string, content: string | object) {
  const destination = path.join(dir, name);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, typeof content === "string" ? content : JSON.stringify(content, null, 2) + "\n");
}
function commit(dir: string, message = "Fixture") {
  git(dir, "add", "--all");
  git(dir, "commit", "-qm", message);
  return git(dir, "rev-parse", "HEAD");
}
const lines = (first: string, last: string) =>
  [first, "// 1", "// 2", "// 3", "// 4", "// 5", "// 6", last, ""].join("\n");
const cli = (cwd: string, ...args: string[]) =>
  spawnSync(process.execPath, [path.resolve("scripts/apply-starter-release.mjs"), ...args], { cwd, encoding: "utf8" });
// Files of the shared starting point that only the tests further down change.
const fields = Array.from(
  { length: 10 },
  (_, index) => `export const field${index} = "editing field number ${index}";`,
);
const attributes = (change: Record<number, string> = {}) =>
  Array.from({ length: 150 }, (_, index) => `data-a${index}="${change[index] ?? `value${index}`}"`).join(" ");
const longLine = (change?: Record<number, string>) => `export const view = <div ${attributes(change)} />;\n`;
const lock = (name: string, version: string, extra: Record<string, unknown> = {}) => ({
  name,
  version,
  lockfileVersion: 3,
  packages: { "": { name, version, dependencies: { left: "1.0.0", ...extra } } },
});

/** A starter with releases 1.0.0 → 1.1.0 → 1.2.0 and a website created from 1.0.0 with its own design, content and identity. */
async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), "starter-release-test-"));
  const starter = path.join(root, "starter"),
    site = path.join(root, "kunde");
  for (const dir of [starter, site]) {
    await mkdir(dir);
    git(dir, "init", "-q", "-b", "main");
    await put(dir, ".gitignore", ".env.local\n.data/\n");
  }
  const base = {
    "template.manifest.json": { name: "website-starter", version: "1.0.0", modules: ["cms"] },
    "package.json": { name: "website-starter", version: "1.0.0", dependencies: { left: "1.0.0" } },
    "package-lock.json": lock("website-starter", "1.0.0"),
    "src/app/view.ts": lines('const button = "old";', 'const theme = "starter";'),
    "src/lib/plain.ts": "export const plain = 1;\n",
    "src/lib/gone.ts": "export const gone = true;\n",
    "src/lib/zod-csp.ts": "export {};\n",
    "src/lib/entry.ts":
      "// Validation\nimport '@/lib/zod-csp';\nimport { plain } from \"./plain\";\nexport const entry = plain;\n",
    "src/components/editable.tsx": ['export const shell = "public";', ...fields, "export const end = true;", ""].join(
      "\n",
    ),
    "src/components/topic-search.tsx": "export const TopicSearch = 1;\n",
    "src/components/long.tsx": longLine(),
    "src/styles/site.css": ".a{color:red}\n",
    "tests/guard.test.ts": "export const guard = 1;\n",
    "src/data/content.json": { title: "Starter" },
    "project/brief.example.json": { projectName: "Beispiel" },
    "public/media/placeholder.svg": "<svg/>\n",
    ".env.example": "AUTH_SECRET=\n",
  };
  for (const [name, content] of Object.entries(base)) {
    await put(starter, name, content);
    await put(site, name, content);
  }
  commit(starter, "Release 1.0.0");
  // The website: own identity, own content and media, a design change next to the starter's button line.
  await put(site, "package.json", { name: "kunde", version: "0.4.0", dependencies: { left: "1.0.0" } });
  await put(site, "package-lock.json", lock("kunde", "0.4.0"));
  await put(site, "src/app/view.ts", lines('const button = "old";', 'const theme = "customer";'));
  await put(site, "src/data/content.json", { title: "Kundentexte" });
  await put(site, "project/brief.json", { projectName: "Kunde" });
  await put(site, "project/origin.json", {
    template: "website-starter",
    version: "1.0.0",
    sourceCommit: "0000000",
    profile: "kunde",
  });
  await put(site, "public/media/placeholder.svg", '<svg id="kunde"/>\n');
  await put(site, ".env.local", "FIXTURE_ONLY=synthetic\n");
  await put(site, ".data/cms.json", '{"fixture":true}\n');
  commit(site, "Website");
  // Release 1.1.0: a work commit, then the commit that bumps the version.
  await put(starter, "src/app/view.ts", lines('const button = "new";', 'const theme = "starter";'));
  await put(starter, "src/lib/added.ts", "export const added = 1;\n");
  await put(starter, "src/data/content.json", { title: "Neuer Seed" });
  await put(starter, "project/brief.example.json", { projectName: "Beispiel 2" });
  await put(starter, "public/media/placeholder.svg", '<svg id="starter"/>\n');
  await put(starter, ".env.local", "STARTER=1\n");
  await put(starter, ".data/cms.json", "{}\n");
  git(starter, "add", "-f", ".env.local", ".data/cms.json");
  commit(starter, "Buttons");
  await put(starter, "template.manifest.json", { name: "website-starter", version: "1.1.0", modules: ["cms"] });
  await put(starter, "package.json", {
    name: "website-starter",
    version: "1.1.0",
    dependencies: { left: "1.0.0", right: "2.0.0" },
  });
  await put(starter, "package-lock.json", lock("website-starter", "1.1.0", { right: "2.0.0" }));
  const first = commit(starter, "Release 1.1.0");
  // Release 1.2.0.
  await put(starter, "src/lib/plain.ts", "export const plain = 2;\n");
  await rm(path.join(starter, "src/lib/gone.ts"));
  await put(starter, ".env.example", "AUTH_SECRET=\nNEW_FLAG=\n");
  await put(
    starter,
    "src/app/page.ts",
    'import { theme } from "./view";\nimport { plain } from "@/lib/plain";\nexport const page = [theme, plain];\n',
  );
  await put(starter, "scripts/apply-starter-release.mjs", "// tool\n");
  await put(starter, "tests/apply-starter-release.test.ts", "// tool test\n");
  await put(
    starter,
    "tests/defaults.test.ts",
    "// starter-defaults: Schriften und Cache-Kopfzeilen des Starters\nexport {};\n",
  );
  await put(starter, "template.manifest.json", { name: "website-starter", version: "1.2.0", modules: ["cms", "shop"] });
  await put(starter, "package.json", {
    name: "website-starter",
    version: "1.2.0",
    dependencies: { left: "1.0.0", right: "2.0.0" },
  });
  await put(starter, "package-lock.json", lock("website-starter", "1.2.0", { right: "2.0.0" }));
  const second = commit(starter, "Release 1.2.0");
  return { root, starter, site, first, second };
}
/** The website on 1.2.0 and committed; `files` are the starter's changes of release 1.3.0 (null removes a file). */
async function release(f: { starter: string }, files: Record<string, string | object | null>) {
  for (const [name, content] of Object.entries(files)) {
    if (content === null) await rm(path.join(f.starter, name));
    else await put(f.starter, name, content);
  }
  await put(f.starter, "template.manifest.json", {
    name: "website-starter",
    version: "1.3.0",
    modules: ["cms", "shop", "blog"],
  });
  await put(f.starter, "package.json", {
    name: "website-starter",
    version: "1.3.0",
    dependencies: { left: "1.0.0", right: "2.0.0" },
  });
  await put(f.starter, "package-lock.json", lock("website-starter", "1.3.0", { right: "2.0.0" }));
  return commit(f.starter, "Release 1.3.0");
}
async function untouched(site: string) {
  assert.equal(JSON.parse(await file(site, "src/data/content.json")).title, "Kundentexte");
  assert.equal(JSON.parse(await file(site, "project/brief.example.json")).projectName, "Beispiel");
  assert.equal(await file(site, "public/media/placeholder.svg"), '<svg id="kunde"/>\n');
  assert.equal(await file(site, ".env.local"), "FIXTURE_ONLY=synthetic\n");
  assert.equal(await file(site, ".data/cms.json"), '{"fixture":true}\n');
}

test("protected paths cover content, project notes, media, environment files and local data", () => {
  for (const name of [
    "src/data/content.json",
    "project/origin.json",
    "project/design/notes.md",
    "public/media/hero.webp",
    ".env",
    ".env.local",
    ".env.production.local",
    "apps/web/.env.local",
    ".data/cms.json",
    ".vercel/project.json",
    "node_modules/x/index.js",
  ])
    assert.ok(protectedReason(name), name);
  // Both are the first import of a website: its texts and the list of its pictures.
  assert.equal(protectedReason("src/data/media.json"), protectedReason("src/data/content.json"));
  for (const name of [
    ".env.example",
    "src/data/seed.ts",
    "src/app/page.tsx",
    "public/placeholders/a.webp",
    "template.manifest.json",
    "package.json",
    "docs/setup.md",
  ])
    assert.equal(protectedReason(name), null, name);
});

test("a release range is merged into the website; identity, content and local files stay", async () => {
  const f = await fixture();
  try {
    assert.deepEqual(
      starterReleases(f.starter).map(r => r.version),
      ["1.0.0", "1.1.0", "1.2.0"],
    );
    const before = git(f.site, "rev-parse", "HEAD");
    const dry = await applyStarterRelease({ starter: f.starter, project: f.site, dryRun: true });
    assert.equal(dry.to, "1.2.0");
    assert.equal(git(f.site, "status", "--short"), "");
    const result = await applyStarterRelease({ starter: f.starter, project: f.site });
    assert.equal(result.from, "1.0.0");
    assert.equal(result.to, "1.2.0");
    assert.deepEqual(result.conflicts, []);
    assert.equal(result.complete, true);
    const step = result.steps[0];
    assert.deepEqual(step.skipped.map((s: { file: string }) => s.file).sort(), [
      ".data/cms.json",
      ".env.local",
      "project/brief.example.json",
      "public/media/placeholder.svg",
      "scripts/apply-starter-release.mjs",
      "src/data/content.json",
      "tests/apply-starter-release.test.ts",
    ]);
    const view = await file(f.site, "src/app/view.ts");
    assert.match(view, /button = "new"/);
    assert.match(view, /theme = "customer"/);
    assert.equal(await file(f.site, "src/lib/plain.ts"), "export const plain = 2;\n");
    assert.equal(await file(f.site, "src/lib/added.ts"), "export const added = 1;\n");
    await assert.rejects(file(f.site, "src/lib/gone.ts"), { code: "ENOENT" });
    assert.match(await file(f.site, ".env.example"), /NEW_FLAG/);
    const pkg = JSON.parse(await file(f.site, "package.json"));
    assert.equal(pkg.name, "kunde");
    assert.equal(pkg.version, "0.4.0");
    assert.equal(pkg.dependencies.right, "2.0.0");
    const locked = JSON.parse(await file(f.site, "package-lock.json"));
    assert.equal(locked.name, "kunde");
    assert.equal(locked.version, "0.4.0");
    assert.equal(locked.packages[""].version, "0.4.0");
    assert.equal(locked.packages[""].dependencies.right, "2.0.0");
    const manifest = JSON.parse(await file(f.site, "template.manifest.json"));
    assert.equal(manifest.version, "1.2.0");
    assert.deepEqual(manifest.modules, ["cms", "shop"]);
    assert.equal(result.manifestVersion, "1.2.0");
    await untouched(f.site);
    assert.equal(git(f.site, "rev-parse", "HEAD"), before);
    assert.equal(git(f.site, "diff", "--name-only"), "");
    assert.match(git(f.site, "diff", "--cached", "--name-only"), /src\/app\/view\.ts/);
    // A second run finds nothing to do.
    git(f.site, "commit", "-qm", "Starter 1.2.0");
    assert.equal((await applyStarterRelease({ starter: f.starter, project: f.site })).upToDate, true);
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("conflicts are marked in the file and listed; commit mode stops at the first conflicting commit", async () => {
  const f = await fixture();
  try {
    await put(f.site, "src/app/view.ts", lines('const button = "custom";', 'const theme = "customer";'));
    await put(f.site, "src/lib/gone.ts", 'export const gone = "kept by the website";\n');
    await put(f.site, "src/lib/added.ts", 'export const added = "website";\n');
    commit(f.site, "Eigener Button");
    await put(f.site, "src/lib/plain.ts", "export const plain = 1; // offen\n");
    await assert.rejects(applyStarterRelease({ starter: f.starter, project: f.site }), /ungespeicherte Änderungen/);
    git(f.site, "checkout", "--", "src/lib/plain.ts");
    const stepwise = await applyStarterRelease({ starter: f.starter, project: f.site, mode: "commits", dryRun: true });
    assert.equal(stepwise.complete, false);
    assert.equal(stepwise.steps.length, 1);
    assert.match(stepwise.steps[0].title, /Buttons/);
    assert.equal(stepwise.manifestVersion, "1.0.0");
    assert.ok(stepwise.resumeFrom);
    assert.equal(git(f.site, "status", "--short"), "");
    const result = await applyStarterRelease({ starter: f.starter, project: f.site, to: "1.2.0" });
    assert.deepEqual(result.conflicts.map((c: { file: string }) => c.file).sort(), [
      "src/app/view.ts",
      "src/lib/added.ts",
      "src/lib/gone.ts",
    ]);
    const view = await file(f.site, "src/app/view.ts");
    assert.match(view, /<<<<<<< Website/);
    assert.match(view, /button = "custom"/);
    assert.match(view, /button = "new"/);
    assert.equal(await file(f.site, "src/lib/gone.ts"), 'export const gone = "kept by the website";\n');
    assert.equal(await file(f.site, "src/lib/plain.ts"), "export const plain = 2;\n");
    // The index records the three sides like a merge, so git's own tools work on the file.
    const stages = git(f.site, "ls-files", "-u", "--", "src/app/view.ts")
      .split("\n")
      .map(line => line.split(/\s+/)[2]);
    assert.deepEqual(stages, ["1", "2", "3"]);
    assert.match(git(f.site, "show", ":3:src/app/view.ts"), /button = "new"/);
    assert.match(git(f.site, "show", ":2:src/app/view.ts"), /button = "custom"/);
    assert.match(git(f.site, "status", "--short", "--", "src/lib/gone.ts"), /^UD/);
    // The version is held back while conflicts are open, and files that load a conflicted file are named.
    assert.equal(result.versionPending, true);
    assert.equal(result.manifestVersion, "1.0.0");
    assert.equal(result.targetVersion, "1.2.0");
    const manifest = JSON.parse(await file(f.site, "template.manifest.json"));
    assert.equal(manifest.version, "1.0.0");
    assert.deepEqual(manifest.modules, ["cms", "shop"]);
    assert.deepEqual(result.dependents, [{ file: "src/app/page.ts", imports: ["src/app/view.ts"] }]);
    const check = await checkStarterRelease({ project: f.site });
    assert.equal(check.open, true);
    assert.deepEqual(check.markers.map((m: { file: string }) => m.file).sort(), [
      "src/app/view.ts",
      "src/lib/added.ts",
    ]);
    assert.ok(check.unmerged.includes("src/lib/gone.ts"));
    assert.equal(check.pending?.to, "1.2.0");
    await assert.rejects(
      applyStarterRelease({ starter: f.starter, project: f.site, allowDirty: true }),
      /noch Konflikte offen/,
    );
    await assert.rejects(continueStarterRelease({ project: f.site }), /Noch offen/);
    const cli = spawnSync(process.execPath, [path.resolve("scripts/apply-starter-release.mjs"), "--check"], {
      cwd: f.site,
      encoding: "utf8",
    });
    assert.equal(cli.status, 2);
    assert.match(cli.stdout, /src\/app\/view\.ts · 1 Konfliktstelle mit Marken · [^\n]*git add src\/app\/view\.ts\n/);
    assert.match(
      cli.stdout,
      /src\/lib\/gone\.ts · im Starter entfernt, in der Website verändert · behalten: git add src\/lib\/gone\.ts · entfernen: git rm src\/lib\/gone\.ts\n/,
    );
    assert.match(cli.stdout, /3 Datei\(en\) offen, davon 2 mit Marken/);
    // Resolving with git's own commands, then --continue records the version, also in project/origin.json.
    git(f.site, "checkout", "--theirs", "--", "src/app/view.ts", "src/lib/added.ts");
    git(f.site, "add", "src/app/view.ts", "src/lib/added.ts", "src/lib/gone.ts");
    assert.equal((await checkStarterRelease({ project: f.site })).open, false);
    const done = await continueStarterRelease({ project: f.site });
    assert.equal(done.manifestVersion, "1.2.0");
    assert.deepEqual(done.written, ["template.manifest.json", "project/origin.json"]);
    assert.equal(JSON.parse(await file(f.site, "template.manifest.json")).version, "1.2.0");
    const origin = JSON.parse(await file(f.site, "project/origin.json"));
    assert.equal(origin.version, "1.2.0");
    assert.equal(origin.sourceCommit, f.second);
    assert.equal(origin.profile, "kunde");
    await assert.rejects(continueStarterRelease({ project: f.site }), /keinen Lauf/);
    await untouched(f.site);
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("a run can be taken back; a dry run shows the conflicting lines and JSON; starter tools stay in the starter", async () => {
  const f = await fixture();
  try {
    await put(f.site, "src/app/view.ts", lines('const button = "custom";', 'const theme = "customer";'));
    await put(f.site, "scripts/apply-starter-release.mjs", "// old copy\n");
    commit(f.site, "Eigener Button");
    const snapshot = git(f.site, "ls-files", "-s");
    const dry = spawnSync(
      process.execPath,
      [path.resolve("scripts/apply-starter-release.mjs"), f.starter, "--dry-run", "--diff", "--json"],
      { cwd: f.site, encoding: "utf8" },
    );
    assert.equal(dry.status, 2, dry.stderr);
    const report = JSON.parse(dry.stdout);
    assert.equal(report.dryRun, true);
    assert.equal(report.versionPending, true);
    assert.equal(report.manifestVersion, "1.0.0");
    const conflict = report.steps[0].conflicts.find((c: { file: string }) => c.file === "src/app/view.ts");
    assert.equal(conflict.hunks.length, 1);
    assert.match(conflict.hunks[0], /^\s+1  <{7} Website\n\s+2  const button = "custom";/);
    assert.match(conflict.hunks[0], /button = "new"/);
    assert.equal(conflict.stages, undefined);
    assert.deepEqual(report.starterTests, [
      { file: "tests/defaults.test.ts", note: "Schriften und Cache-Kopfzeilen des Starters", changed: true },
    ]);
    assert.equal(git(f.site, "status", "--short"), "");
    const text = spawnSync(process.execPath, [path.resolve("scripts/apply-starter-release.mjs"), f.starter, "--diff"], {
      cwd: f.site,
      encoding: "utf8",
    });
    assert.equal(text.status, 2, text.stderr);
    assert.match(
      text.stdout,
      /Konfliktstellen je Datei \(1\)\n  src\/app\/view\.ts · 1 Stelle · Website 1 Zeile, Starter 1\n/,
    );
    assert.match(text.stdout, /--- src\/app\/view\.ts · Stelle 1 von 1\n\s+1  <{7} Website/);
    assert.match(text.stdout, /Website gegenüber vorher: „old“ → „custom“\n\s+Starter gegenüber vorher: „old“ → „new“/);
    assert.match(text.stdout, /Die Version in template\.manifest\.json bleibt 1\.0\.0, bis die Konflikte gelöst sind/);
    assert.match(text.stdout, /--continue Starter 1\.2\.0/);
    assert.match(
      text.stdout,
      /Tests mit Vorgaben des Starters[^\n]*\n\s+tests\/defaults\.test\.ts \(in diesem Lauf geändert\) · Schriften/,
    );
    assert.match(
      text.stdout,
      /lädt aber eine Datei mit Konflikt[^\n]*\n\s+src\/app\/page\.ts · lädt src\/app\/view\.ts/,
    );
    // The tool and its test are not copied; the website's older copy stays as it is.
    assert.equal(await file(f.site, "scripts/apply-starter-release.mjs"), "// old copy\n");
    await assert.rejects(file(f.site, "tests/apply-starter-release.test.ts"), { code: "ENOENT" });
    assert.match(text.stdout, /scripts\/apply-starter-release\.mjs · Werkzeug des Starters[^\n]*--remove-old-copy/);
    assert.match(
      text.stdout,
      /aktualisiert\s+template\.manifest\.json · übrige Felder übernommen; „version“ bleibt 1\.0\.0, bis --continue 1\.2\.0 einträgt/,
    );
    assert.equal(await file(f.site, "src/lib/added.ts"), "export const added = 1;\n");
    const back = await abortStarterRelease({ project: f.site });
    assert.ok(back.restored.includes("src/app/view.ts"));
    assert.equal(git(f.site, "status", "--short"), "");
    assert.equal(git(f.site, "ls-files", "-s"), snapshot);
    await assert.rejects(file(f.site, "src/lib/added.ts"), { code: "ENOENT" });
    assert.equal(await file(f.site, "src/lib/gone.ts"), "export const gone = true;\n");
    assert.equal(JSON.parse(await file(f.site, "project/origin.json")).version, "1.0.0");
    await assert.rejects(abortStarterRelease({ project: f.site }), /keinen Lauf/);
    // After a commit the way back is git's.
    git(f.site, "checkout", "-q", "HEAD~1", "--", "src/app/view.ts");
    commit(f.site, "Button wie im Starter");
    const clean = await applyStarterRelease({ starter: f.starter, project: f.site, commit: true });
    assert.equal(clean.versionPending, false);
    assert.equal(git(f.site, "status", "--short"), "");
    assert.equal(JSON.parse(git(f.site, "show", "HEAD:project/origin.json")).sourceCommit, f.second);
    await assert.rejects(abortStarterRelease({ project: f.site }), /git reset --hard/);
    await untouched(f.site);
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("a website with CRLF line endings is merged line by line and keeps its line endings", async () => {
  const f = await fixture();
  try {
    const crlf = (text: string) => text.replace(/\n/g, "\r\n");
    git(f.site, "config", "core.autocrlf", "false");
    await put(f.site, "src/app/view.ts", crlf(lines('const button = "old";', 'const theme = "customer";')));
    await put(f.site, "src/lib/plain.ts", crlf("export const plain = 1;\n"));
    await put(f.site, ".env.example", crlf("AUTH_SECRET=\n"));
    commit(f.site, "Windows-Checkout");
    assert.equal(lineEnding(Buffer.from("a\r\nb\r\n")), "\r\n");
    assert.equal(lineEnding(Buffer.from("a\nb\r\nc\n")), "\n");
    assert.equal(conflictMarkers(Buffer.from("x\n<<<<<<< Website\r\ny\n=======\n")), 1);
    const result = await applyStarterRelease({ starter: f.starter, project: f.site });
    assert.deepEqual(result.conflicts, []);
    const view = await file(f.site, "src/app/view.ts");
    assert.equal(view, crlf(lines('const button = "new";', 'const theme = "customer";')));
    assert.equal(await file(f.site, "src/lib/plain.ts"), "export const plain = 2;\r\n");
    assert.equal(await file(f.site, ".env.example"), "AUTH_SECRET=\r\nNEW_FLAG=\r\n");
    assert.equal(await file(f.site, "src/lib/added.ts"), "export const added = 1;\n");
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("commit mode applies every starter commit and can commit each one; the command line reports files", async () => {
  const f = await fixture();
  try {
    const result = await applyStarterRelease({
      starter: f.starter,
      project: f.site,
      mode: "commits",
      to: "1.1.0",
      commit: true,
    });
    assert.equal(result.steps.length, 2);
    assert.equal(result.complete, true);
    assert.match(
      git(f.site, "log", "--format=%s", "-3"),
      /Starter: Stand 1\.1\.0 vermerkt\nStarter: \w+ Release 1\.1\.0\nStarter: \w+ Buttons/,
    );
    assert.equal(git(f.site, "status", "--short"), "");
    assert.equal(JSON.parse(await file(f.site, "template.manifest.json")).version, "1.1.0");
    assert.equal(JSON.parse(await file(f.site, "package.json")).version, "0.4.0");
    const run = spawnSync(process.execPath, [path.resolve("scripts/apply-starter-release.mjs"), f.starter], {
      cwd: f.site,
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Website-Starter 1\.1\.0 → 1\.2\.0/);
    assert.match(run.stdout, /aktualisiert\s+src\/lib\/plain\.ts/);
    assert.match(run.stdout, /entfernt\s+src\/lib\/gone\.ts/);
    assert.match(run.stdout, /0 Konflikte/);
    assert.equal(JSON.parse(await file(f.site, "template.manifest.json")).version, "1.2.0");
    await untouched(f.site);
    await assert.rejects(
      applyStarterRelease({ starter: f.starter, project: f.site, from: "1.2.0", to: "1.1.0", allowDirty: true }),
      /Rückwärts/,
    );
    await assert.rejects(
      applyStarterRelease({ starter: f.starter, project: f.site, from: "9.9.9", allowDirty: true }),
      /weder eine Version/,
    );
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("differences in comments, whitespace or quote style are no conflict; the starter's lines are taken", async () => {
  const f = await fixture();
  try {
    await applyStarterRelease({ starter: f.starter, project: f.site, commit: true });
    // The website: another comment, double quotes and no semicolon; its own header on a file the starter adds later; a real change in CSS.
    await put(
      f.site,
      "src/lib/entry.ts",
      '// Kunde: Prüfung im Browser\nimport "@/lib/zod-csp"\nimport { plain } from "./plain";\nexport const entry = plain;\n',
    );
    await put(f.site, "src/lib/header.ts", "/**\n * Kunde\n */\nexport const header = 1;\n");
    await put(f.site, "src/styles/site.css", ".a{color:blue}\n");
    commit(f.site, "Eigene Fassung");
    await release(f, {
      "src/lib/entry.ts":
        "// Validation without eval\nimport '@/lib/zod-csp';\nimport { plain } from \"./plain\";\nexport const entry = plain;\n",
      "src/lib/header.ts": "/**\n * Starter\n * second line\n */\nexport const header = 1;\n",
      "src/styles/site.css": ".a{color:green}\n",
    });
    const result = await applyStarterRelease({ starter: f.starter, project: f.site });
    assert.deepEqual(
      result.conflicts.map((c: { file: string }) => c.file),
      ["src/styles/site.css"],
    );
    assert.deepEqual(result.noise, [
      { file: "src/lib/entry.ts", places: 1 },
      { file: "src/lib/header.ts", places: 1 },
    ]);
    assert.equal(await file(f.site, "src/lib/entry.ts"), await file(f.starter, "src/lib/entry.ts"));
    assert.equal(await file(f.site, "src/lib/header.ts"), await file(f.starter, "src/lib/header.ts"));
    assert.match(await file(f.site, "src/styles/site.css"), /<<<<<<< Website\n\.a\{color:blue\}/);
    assert.equal(git(f.site, "status", "--short", "--", "src/lib/entry.ts"), "M  src/lib/entry.ts");
    await abortStarterRelease({ project: f.site });
    const text = cli(f.site, f.starter, "--dry-run");
    assert.match(
      text.stdout,
      /Nur Kommentare, Leerraum oder Anführungszeichen verschieden: Starter-Fassung übernommen \(2\)\n  src\/lib\/entry\.ts · 1 Stelle\n/,
    );
    // The comparison itself: line breaks, strings, template literals and CSS selectors are never noise.
    const merged = (ours: string, theirs: string, base = "") =>
      `before\n<<<<<<< Website\n${ours}\n||||||| Starter a\n${base}\n=======\n${theirs}\n>>>>>>> Starter b\nafter\n`;
    const settled = (name: string, ours: string, theirs: string, base?: string) =>
      resolveNoise(merged(ours, theirs, base), name).resolved;
    assert.equal(settled("a.ts", "  const a = 'x';  // not a whole line", 'const a = "x";  // not a whole line'), 1);
    assert.equal(settled("a.ts", 'const a = "x";\n\n// note', "/* other */\nconst a = 'x';"), 1);
    assert.equal(settled("a.ts", 'const a = "x"; // note', 'const a = "x"; // other note'), 0);
    assert.equal(settled("a.ts", "return\nvalue;", "return value;"), 0);
    assert.equal(settled("a.ts", 'const a = "x y";', 'const a = "x  y";'), 0);
    assert.equal(settled("a.ts", "const a = `x`;", "const a = `x`;  "), 0);
    assert.equal(settled("a.ts", 'const a = "it\'s";', "const a = 'it\\'s';"), 0);
    assert.equal(settled("a.ts", "const a = 1;", "const a = 2;"), 0);
    assert.equal(settled("a.ts", "const a=1;", "const a = 1;"), 0);
    assert.equal(settled("a.css", ".a .b{color:red}", ".a.b{color:red}"), 0);
    assert.equal(settled("a.css", "  .a{color:red}\n/* note */", ".a{color:red}"), 1);
    assert.equal(settled("a.css", "// .a{color:red}", ".a{color:red}"), 0);
    assert.equal(settled("a.md", "text ", "text"), 0);
    // The website changed comments only where the starter changed code: the starter's code is taken.
    assert.equal(settled("a.ts", "// mine\nconst a = 1;", "const a = 2;", "const a = 1;"), 1);
    assert.equal(
      resolveNoise(merged("// mine\nconst a = 1;", "const a = 2;", "const a = 1;"), "a.ts").text,
      "before\nconst a = 2;\nafter\n",
    );
    assert.deepEqual(significantLines(["  import 'x';", "", "// c", "a  b"]), {
      lines: ['import "x"', "a b"],
      inComment: false,
    });
    assert.equal(mergedParts("x\n=======\n<<<<<<< not closed\n").length, 1);
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("missing imports, split files, a deleted test and a stale origin.json are reported", async () => {
  const f = await fixture();
  try {
    await applyStarterRelease({ starter: f.starter, project: f.site, commit: true });
    // The website never took the topic search, removed a test, changed a field and has its own zod entry point.
    git(f.site, "rm", "-q", "src/components/topic-search.tsx", "tests/guard.test.ts");
    await put(
      f.site,
      "src/components/editable.tsx",
      [
        'export const shell = "public";',
        ...fields.map((line, index) => (index === 3 ? 'export const field3 = "the customer\'s own wording";' : line)),
        "export const end = true;",
        "",
      ].join("\n"),
    );
    await put(f.site, "src/lib/own-entry.ts", 'import "@/lib/zod-csp";\nexport const own = 1;\n');
    await put(f.site, "project/origin.json", {
      template: "website-starter",
      version: "1.0.0",
      sourceCommit: "0000000",
      profile: "kunde",
    });
    commit(f.site, "Eigene Fassung");
    const target = await release(f, {
      "src/components/editing.tsx":
        'import { TopicSearch } from "./topic-search";\nimport { plain } from "@/lib/plain";\nimport { missing } from "./nowhere";\nexport const editing = [TopicSearch, plain, missing];\n',
      "src/components/editable.tsx": 'export const shell = "public";\nexport const end = true;\n',
      "src/components/editing-fields.tsx": [
        'import { shell } from "./editable";',
        ...fields,
        "export const all = shell;",
        "",
      ].join("\n"),
      "tests/guard.test.ts": "export const guard = 2;\n",
      "tests/entries.test.ts":
        "// starter-defaults: Einstiegspunkte mit zod\n// starter-defaults-entries: @/lib/zod-csp\nexport const entries = ['src/lib/entry.ts'];\n",
    });
    const result = await applyStarterRelease({ starter: f.starter, project: f.site, dryRun: true });
    assert.deepEqual(result.missingImports, [
      { file: "src/components/editing.tsx", imports: ["src/components/topic-search.tsx"] },
    ]);
    assert.deepEqual(result.splits, [
      { file: "src/components/editable.tsx", into: "src/components/editing-fields.tsx", lines: 10, changed: 1 },
    ]);
    assert.deepEqual(result.dependents, [
      { file: "src/components/editing-fields.tsx", imports: ["src/components/editable.tsx"] },
    ]);
    assert.match(
      result.conflicts.find((c: { file: string }) => c.file === "tests/guard.test.ts").reason,
      /im Projekt gelöscht; nicht wiederhergestellt\. Der Schutz, den dieser Test im Starter gibt, fehlt damit in der Website/,
    );
    assert.deepEqual(
      result.starterTests.find((t: { file: string }) => t.file === "tests/entries.test.ts"),
      {
        file: "tests/entries.test.ts",
        note: "Einstiegspunkte mit zod",
        changed: true,
        unlisted: [{ module: "@/lib/zod-csp", files: ["src/lib/own-entry.ts"] }],
      },
    );
    assert.equal(result.origin, null);
    const text = cli(f.site, f.starter, "--dry-run");
    assert.equal(text.status, 2, text.stderr);
    assert.match(
      text.stdout,
      /src\/components\/editing\.tsx · importiert src\/components\/topic-search\.tsx, das es in der Website nicht gibt/,
    );
    assert.match(
      text.stdout,
      /Eigene Änderungen in src\/components\/editable\.tsx können in die neue Datei src\/components\/editing-fields\.tsx gehören \(10 Zeilen sind dorthin gewandert, 1 davon hat die Website geändert\)/,
    );
    assert.match(
      text.stdout,
      /tests\/entries\.test\.ts \(in diesem Lauf geändert\) · Einstiegspunkte mit zod\n\s+importiert @\/lib\/zod-csp, steht aber nicht im Test: src\/lib\/own-entry\.ts/,
    );
    assert.match(text.stdout, /Die Version in template\.manifest\.json bliebe 1\.2\.0, bis die Konflikte gelöst sind/);
    // A run with a deleted file on one side is taken back completely, also after the starter's file was taken.
    await applyStarterRelease({ starter: f.starter, project: f.site });
    assert.match(git(f.site, "status", "--short", "--", "tests/guard.test.ts"), /^DU/);
    git(f.site, "checkout", "--theirs", "tests/guard.test.ts");
    git(f.site, "add", "tests/guard.test.ts");
    await abortStarterRelease({ project: f.site });
    assert.equal(git(f.site, "status", "--short"), "");
    // Resolving: the check names the command for each file; a deleted test stays deleted with git rm.
    await applyStarterRelease({ starter: f.starter, project: f.site });
    const check = cli(f.site, "--check");
    assert.match(
      check.stdout,
      /tests\/guard\.test\.ts · im Starter geändert, in der Website gelöscht · gelöscht lassen: git rm tests\/guard\.test\.ts · Starter-Datei nehmen: git checkout --theirs tests\/guard\.test\.ts && git add tests\/guard\.test\.ts\n/,
    );
    assert.match(cli(f.site, "--continue").stderr, /Noch offen:\n  src\/components\/editable\.tsx · 1 Konfliktstelle/);
    git(f.site, "rm", "-q", "tests/guard.test.ts");
    assert.deepEqual(await takeSide({ project: f.site, side: "starter", target: "src/components/editable.tsx" }), {
      file: "src/components/editable.tsx",
      side: "starter",
      taken: 1,
      remaining: 0,
      staged: true,
    });
    assert.equal((await checkStarterRelease({ project: f.site })).open, false);
    // --continue stages both version files itself and says what project/origin.json held.
    const done = cli(f.site, "--continue");
    assert.equal(done.status, 0, done.stderr);
    assert.match(
      done.stdout,
      /eingetragen in template\.manifest\.json und project\/origin\.json \(vorgemerkt\)\.\nproject\/origin\.json: version 1\.0\.0 → 1\.3\.0, sourceCommit 0000000 → \w{9} \(dort stand noch 1\.0\.0, nicht der Ausgangsstand 1\.2\.0/,
    );
    assert.equal(git(f.site, "diff", "--name-only"), "");
    assert.match(git(f.site, "diff", "--cached", "--name-only"), /project\/origin\.json\n[^]*template\.manifest\.json/);
    assert.equal(JSON.parse(await file(f.site, "project/origin.json")).sourceCommit, target);
    await assert.rejects(file(f.site, "tests/guard.test.ts"), { code: "ENOENT" });
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("--diff sums up each file, cuts very long lines to the first difference and shows one file in full; --take resolves single places", async () => {
  const f = await fixture();
  try {
    await put(f.site, "scripts/apply-starter-release.mjs", "// old copy\n");
    await put(f.site, "tests/apply-starter-release.test.ts", "// old copy of the test\n");
    commit(f.site, "Alte Kopien");
    await applyStarterRelease({ starter: f.starter, project: f.site, commit: true });
    await put(f.site, "src/components/long.tsx", longLine({ 40: "site40" }));
    await put(f.site, "src/app/view.ts", lines('const button = "custom";', 'const theme = "customer";'));
    await put(f.site, "src/lib/plain.ts", 'export const plain = "website";\n');
    commit(f.site, "Eigene Fassung");
    await release(f, {
      "src/components/long.tsx": longLine({ 100: "starter100" }),
      "src/app/view.ts": lines('const button = "newer";', 'const theme = "starter2";'),
      "src/lib/plain.ts": null,
    });
    const dry = cli(f.site, f.starter, "--dry-run", "--diff");
    assert.equal(dry.status, 2, dry.stderr);
    assert.match(
      dry.stdout,
      /Konfliktstellen je Datei \(2\)\n  src\/app\/view\.ts · 2 Stellen · Website 2 Zeilen, Starter 2\n  src\/components\/long\.tsx · 1 Stelle · Website 1 Zeile, Starter 1 · längste Zeile \d{4} Zeichen\n/,
    );
    assert.match(dry.stdout, /--- src\/app\/view\.ts · Stelle 2 von 2\n/);
    const website = dry.stdout.split("\n").find(line => /^\s+2  /.test(line) && line.includes("site40"))!;
    assert.ok(website.length < 500, String(website.length));
    assert.match(
      website,
      /data-a40="site40" [^\n]* … \[\d{4} Zeichen; erster Unterschied bei Zeichen \d+: „site40“ statt „value40“\]$/,
    );
    assert.match(
      dry.stdout,
      /Website gegenüber vorher: „value40“ → „site40“\n\s+Starter gegenüber vorher: „value100“ → „starter100“/,
    );
    assert.deepEqual(tokenChanges('a className="x y" b', 'a className="x z" b c'), [
      { removed: "y", added: "z" },
      { removed: "", added: "c" },
    ]);
    // One file in full: every character of the long line, nothing of the other files.
    const one = cli(f.site, f.starter, "--dry-run", "--diff", "src/components/long.tsx");
    assert.ok(one.stdout.includes(longLine({ 40: "site40" }).trimEnd()));
    assert.doesNotMatch(one.stdout, /--- src\/app\/view\.ts/);
    assert.doesNotMatch(one.stdout, /erster Unterschied/);
    assert.equal(git(f.site, "status", "--short"), "");
    // After the run the same views work without the starter, and single places are taken from one side.
    assert.equal(cli(f.site, f.starter).status, 2);
    const open = await openConflicts({ project: f.site });
    assert.deepEqual(
      open.conflicts.map((c: { file: string }) => c.file),
      ["src/app/view.ts", "src/components/long.tsx"],
    );
    assert.deepEqual(
      open.todo.map((t: { file: string }) => t.file),
      ["src/lib/plain.ts"],
    );
    assert.match(
      cli(f.site, "--diff", "src/app/view.ts").stdout,
      /--- src\/app\/view\.ts · Stelle 1 von 2\n\s+1  <{7} Website\n\s+2  const button = "custom";/,
    );
    assert.match(
      cli(f.site, "--diff").stdout,
      /Ohne Marken\n  src\/lib\/plain\.ts · im Starter entfernt, in der Website verändert · behalten: git add src\/lib\/plain\.ts · entfernen: git rm src\/lib\/plain\.ts/,
    );
    const second = cli(f.site, "--take", "website", "src/app/view.ts:2");
    assert.match(second.stdout, /src\/app\/view\.ts · 1 Stelle mit der Seite Website gelöst, 1 noch offen/);
    assert.match(git(f.site, "status", "--short", "--", "src/app/view.ts"), /^UU/);
    assert.match(cli(f.site, "--take", "starter", "src/app/view.ts").stdout, /nichts mehr offen, Datei vorgemerkt/);
    assert.equal(await file(f.site, "src/app/view.ts"), lines('const button = "newer";', 'const theme = "customer";'));
    assert.match(cli(f.site, "--take", "starter", "src/app/view.ts:1").stderr, /keine offenen Konfliktstellen/);
    await assert.rejects(
      takeSide({ project: f.site, side: "website", target: "src/components/long.tsx:2" }),
      /hat 1 offene Konfliktstelle\./,
    );
    assert.equal(
      (await takeSide({ project: f.site, side: "website", target: "src/components/long.tsx" })).staged,
      true,
    );
    assert.equal(await file(f.site, "src/components/long.tsx"), longLine({ 40: "site40" }));
    // A file one side removed goes as a whole.
    assert.deepEqual(await takeSide({ project: f.site, side: "starter", target: "src/lib/plain.ts" }), {
      file: "src/lib/plain.ts",
      side: "starter",
      taken: "removed",
      remaining: 0,
      staged: true,
    });
    await assert.rejects(file(f.site, "src/lib/plain.ts"), { code: "ENOENT" });
    assert.equal(cli(f.site, "--check").status, 0);
    // Old copies of the tool go on request.
    const removed = cli(f.site, "--remove-old-copy");
    assert.match(
      removed.stdout,
      /Gelöscht und vorgemerkt: scripts\/apply-starter-release\.mjs, tests\/apply-starter-release\.test\.ts/,
    );
    assert.match(
      git(f.site, "status", "--short", "--", "scripts", "tests/apply-starter-release.test.ts"),
      /^D  scripts\/apply-starter-release\.mjs\nD  tests\/apply-starter-release\.test\.ts$/,
    );
    assert.deepEqual(await removeOldCopies({ project: f.site }), { removed: [] });
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("a release that reformats a file keeps the website's own lines: both sides are formatted alike before merging", async () => {
  const f = await fixture();
  try {
    const dense =
      "export function total(items:{price:number,count:number}[]){let sum=0;for(const item of items){sum+=item.price*item.count}return sum}\nexport const label='Summe';\n";
    await put(f.starter, "src/lib/dense.ts", dense);
    await put(f.starter, "src/lib/both.ts", dense);
    const from = commit(f.starter, "Dense files");
    // The website changes the label in one file and the sum in the other.
    await put(f.site, "src/lib/dense.ts", dense.replace("'Summe'", "'Gesamt'"));
    await put(f.site, "src/lib/both.ts", dense.replace("item.price*item.count", "item.price*item.count*1.19"));
    commit(f.site, "Eigene Fassung");
    // The starter formats both files, adds a line at the top of the first and changes the same sum in the second.
    const formatted =
      'export function total(items: { price: number; count: number }[]) {\n  let sum = 0;\n  for (const item of items) {\n    sum += item.price * item.count;\n  }\n  return sum;\n}\nexport const label = "Summe";\n';
    await release(f, {
      ".prettierrc": { printWidth: 120, singleQuote: false },
      "src/lib/dense.ts": 'export const unit = "EUR";\n' + formatted,
      "src/lib/both.ts": formatted.replace("item.price * item.count", "item.price * item.count - 1"),
    });
    const result = await applyStarterRelease({ starter: f.starter, project: f.site, from });
    assert.deepEqual(result.formatted, [
      { file: "src/lib/both.ts", conflicts: 1 },
      { file: "src/lib/dense.ts", conflicts: 0 },
    ]);
    assert.equal(
      await file(f.site, "src/lib/dense.ts"),
      'export const unit = "EUR";\n' + formatted.replace('"Summe"', '"Gesamt"'),
    );
    assert.deepEqual(
      result.conflicts
        .filter((c: { file: string }) => c.file.startsWith("src/"))
        .map((c: { file: string; reason: string }) => [c.file, /einheitlich formatiert/.test(c.reason)]),
      [["src/lib/both.ts", true]],
    );
    // Only the line both sides changed is left between the markers.
    const both = await file(f.site, "src/lib/both.ts");
    assert.match(both, /<<<<<<< Website\n    sum \+= item\.price \* item\.count \* 1\.19;\n/);
    assert.match(both, /=======\n    sum \+= item\.price \* item\.count - 1;\n>>>>>>> /);
    assert.match(both, /^export function total\(items: \{ price: number; count: number \}\[\]\) \{\n  let sum = 0;\n/);
    await abortStarterRelease({ project: f.site });
    const text = cli(f.site, f.starter, "--dry-run", "--from", from);
    assert.match(
      text.stdout,
      /Vom Starter neu formatiert: Website-Fassung vor dem Zusammenführen gleich formatiert \(Prettier\) \(2\)\n  src\/lib\/both\.ts · 1 echte Konfliktstelle bleibt\n  src\/lib\/dense\.ts · sauber zusammengeführt\n/,
    );
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("a website without the Prettier settings gets them, although the release did not change them", async () => {
  const f = await fixture();
  try {
    // The settings arrive in the starter before the range that is applied; the website never had them.
    await put(f.starter, ".prettierrc", { printWidth: 120 });
    await put(f.starter, ".prettierignore", "public/\n");
    const from = commit(f.starter, "Prettier settings");
    await release(f, { "src/lib/plain.ts": "export const plain = 2;\n" });
    const dry = await applyStarterRelease({ starter: f.starter, project: f.site, from, dryRun: true });
    assert.equal(git(f.site, "status", "--short"), "");
    const delivered = (result: { steps: { applied: { file: string; action: string; note?: string }[] }[] }) =>
      result.steps[0].applied.filter(entry => entry.file.startsWith(".prettier"));
    assert.deepEqual(delivered(dry), [
      { file: ".prettierrc", action: "neu", note: "fehlte in der Website" },
      { file: ".prettierignore", action: "neu", note: "fehlte in der Website" },
    ]);
    const result = await applyStarterRelease({ starter: f.starter, project: f.site, from });
    assert.equal(delivered(result).length, 2);
    assert.deepEqual(JSON.parse(await file(f.site, ".prettierrc")), { printWidth: 120 });
    assert.equal(await file(f.site, ".prettierignore"), "public/\n");
    // Taking the run back removes them again.
    await abortStarterRelease({ project: f.site });
    assert.doesNotMatch(git(f.site, "status", "--short"), /prettier/);
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("Prettier settings the website keeps in its own form stay as they are", async () => {
  const f = await fixture();
  try {
    await put(f.starter, ".prettierrc", { printWidth: 120 });
    const from = commit(f.starter, "Prettier settings");
    await put(f.site, ".prettierrc", { printWidth: 100 });
    commit(f.site, "Eigene Formatierung");
    await release(f, { "src/lib/plain.ts": "export const plain = 2;\n" });
    const result = await applyStarterRelease({ starter: f.starter, project: f.site, from });
    assert(!result.steps[0].applied.some((entry: { file: string }) => entry.file === ".prettierrc"));
    assert.deepEqual(JSON.parse(await file(f.site, ".prettierrc")), { printWidth: 100 });
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("commit mode goes on after a resolved conflict: the held-back version is no conflict of the next release", async () => {
  const f = await fixture();
  try {
    await put(f.site, "src/lib/plain.ts", "export const plain = 7;\n");
    commit(f.site, "Eigener Wert");
    // Stops at the commit of release 1.2.0: the starter names a version there that the website has not recorded yet.
    await put(f.starter, "src/lib/later.ts", "export const later = 3;\n");
    commit(f.starter, "Danach");
    await put(f.starter, "template.manifest.json", {
      name: "website-starter",
      version: "1.3.0",
      modules: ["cms", "shop", "blog"],
    });
    commit(f.starter, "Release 1.3.0");
    const stopped = await applyStarterRelease({ starter: f.starter, project: f.site, mode: "commits", commit: true });
    assert.deepEqual(
      stopped.conflicts.map((c: { file: string }) => c.file),
      ["src/lib/plain.ts"],
    );
    git(f.site, "checkout", "--ours", "--", "src/lib/plain.ts");
    git(f.site, "add", "src/lib/plain.ts");
    commit(f.site, "Gelöst");
    const resumed = await applyStarterRelease({
      starter: f.starter,
      project: f.site,
      mode: "commits",
      commit: true,
      from: stopped.resumeFrom!,
    });
    assert.deepEqual(resumed.conflicts, []);
    const manifest = JSON.parse(await file(f.site, "template.manifest.json"));
    assert.equal(manifest.version, "1.3.0");
    assert.equal(git(f.site, "status", "--short"), "");
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("a website created between two releases starts at its exact commit", async () => {
  const f = await fixture();
  try {
    // Created from the starter after "Buttons", which came after 1.0.0 and before the commit that names 1.1.0.
    const created = git(f.starter, "rev-parse", f.first + "^");
    await put(f.site, "src/app/view.ts", lines('const button = "new";', 'const theme = "customer";'));
    await put(f.site, "src/lib/added.ts", "export const added = 1;\n");
    await put(f.site, "project/origin.json", { version: "1.0.0", sourceCommit: created });
    commit(f.site, "Website von einem Stand nach 1.0.0");
    await release(f, {
      "src/app/view.ts": lines('const button = "newest";', 'const theme = "starter";'),
      "src/lib/added.ts": "export const added = 2;\n",
    });
    const byVersion = await applyStarterRelease({
      starter: f.starter,
      project: f.site,
      from: "1.0.0",
      dryRun: true,
    });
    assert.deepEqual(
      byVersion.conflicts.map((c: { file: string }) => c.file).sort(),
      ["src/app/view.ts", "src/lib/added.ts"],
      "from the version commit the starter's own changes look like the website's",
    );
    const exact = await applyStarterRelease({ starter: f.starter, project: f.site });
    assert.equal(exact.from, "1.0.0");
    assert.deepEqual(exact.conflicts, []);
    assert.equal(await file(f.site, "src/app/view.ts"), lines('const button = "newest";', 'const theme = "customer";'));
    assert.equal(await file(f.site, "src/lib/added.ts"), "export const added = 2;\n");
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});
