import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { withFileLock } from "../src/lib/server/atomic-file";

// `next dev`, build workers and scripts share .data/cms.json. Several processes may start on an empty folder at once,
// and reading or starting never writes back an older state over another process's save.
const repository = process.cwd();
const root = mkdtempSync(path.join(tmpdir(), "ws-local-processes-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
const url = (file: string) => JSON.stringify(pathToFileURL(path.join(repository, file)).href);

function run(directory: string, code: string): Promise<string> {
  const script = `
    import { registerHooks } from 'node:module';
    registerHooks({ resolve: (specifier, context, next) => specifier === 'server-only' ? { url: ${url("node_modules/server-only/empty.js")}, shortCircuit: true } : next(specifier, context) });
    const db = await import(${url("src/lib/db.ts")});
    ${code}`;
  const child = spawn(
    process.execPath,
    [
      "--import",
      pathToFileURL(path.join(repository, "node_modules/tsx/dist/loader.mjs")).href,
      "--input-type=module",
      "-e",
      script,
    ],
    {
      cwd: root,
      env: {
        PATH: process.env.PATH,
        NODE_ENV: "test",
        TSX_TSCONFIG_PATH: path.join(repository, "tsconfig.json"),
        WS_LOCAL_DATA_DIR: directory,
      },
    },
  );
  let output = "",
    errors = "";
  child.stdout.on("data", chunk => (output += chunk));
  child.stderr.on("data", chunk => (errors += chunk));
  return new Promise((resolve, reject) =>
    child.on("close", code => (code === 0 ? resolve(output.trim()) : reject(new Error(errors)))),
  );
}

test("processes starting together on an empty folder all read complete data and lose no write", async () => {
  const directory = path.join(root, "shared");
  await Promise.all(
    Array.from({ length: 4 }, (_, writer) =>
      run(
        directory,
        `await db.getPublished();
         for (let index = 0; index < 12; index++) {
           await db.setRecord('fixture', '${writer}-' + index, { index });
           await db.mutateRecord('fixture-counter', 'main', 0, value => value + 1);
         }`,
      ),
    ),
  );
  const { records } = JSON.parse(readFileSync(path.join(directory, "cms.json"), "utf8"));
  assert.equal(Object.keys(records).filter(key => key.startsWith("fixture:")).length, 48);
  assert.equal(records["fixture-counter:main"], 48);
  assert.deepEqual(readdirSync(directory), ["cms.json"], "no temporary or lock file stays behind");
});

test("starting and reading leave an existing data file untouched", async () => {
  const directory = path.join(root, "existing");
  await run(directory, "await db.getPublished();");
  const file = path.join(directory, "cms.json");
  const before = statSync(file);
  await run(directory, "await db.initialize(); await db.getState(); await db.listMedia();");
  assert.equal(statSync(file).ino, before.ino);
  assert.equal(statSync(file).mtimeMs, before.mtimeMs);
});

test("a lock left behind by a killed process is taken over, a fresh one is waited for", async () => {
  const file = path.join(root, "locked.json");
  writeFileSync(file + ".lock", "killed");
  utimesSync(file + ".lock", new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
  assert.equal(await withFileLock(file, async () => "done"), "done");
  assert.equal(existsSync(file + ".lock"), false);

  const order: string[] = [];
  const first = withFileLock(file, async () => {
    await new Promise(resolve => setTimeout(resolve, 60));
    order.push("first");
  });
  await new Promise(resolve => setTimeout(resolve, 15));
  await Promise.all([first, withFileLock(file, async () => void order.push("second"))]);
  assert.deepEqual(order, ["first", "second"]);

  await assert.rejects(
    withFileLock(file, async () => {
      throw new Error("refused");
    }),
    /refused/,
  );
  assert.equal(existsSync(file + ".lock"), false, "released after an error too");
});

test("several processes waiting for an abandoned lock take it over one after another", async () => {
  let overlaps = 0;
  for (let round = 0; round < 60; round++) {
    const file = path.join(root, "abandoned-" + round);
    writeFileSync(file + ".lock", "killed");
    utimesSync(file + ".lock", 1, 1);
    let holders = 0;
    await Promise.all(
      Array.from({ length: 6 }, () =>
        withFileLock(file, async () => {
          if (++holders > 1) overlaps++;
          await new Promise(resolve => setTimeout(resolve, 2));
          holders--;
        }),
      ),
    );
    assert.equal(existsSync(file + ".lock.takeover"), false);
  }
  assert.equal(overlaps, 0);
});
