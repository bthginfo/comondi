import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import fixture from "./fixtures/starter-content.json";

// A publication that is saved in the database counts: failing housekeeping does not turn it into an error, and the
// public cache is renewed even when the answer after the commit gets lost. The database driver is a stand-in.
const serverOnly = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
const root = mkdtempSync(path.join(tmpdir(), "ws-publish-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
const stub = (name: string, code: string) => {
  writeFileSync(path.join(root, name), code);
  return pathToFileURL(path.join(root, name)).href;
};
const stubs: Record<string, string> = {
  "server-only": serverOnly,
  "next/headers": stub(
    "next-headers.cjs",
    "exports.cookies=async()=>({has:()=>true,get:name=>({name,value:'a'.repeat(43)}),set:()=>{},delete:()=>{}});exports.headers=async()=>new Headers();",
  ),
  "next/cache": stub(
    "next-cache.cjs",
    "exports.unstable_cache=fn=>fn;exports.revalidateTag=tag=>globalThis.__publish.tags.push(tag);exports.revalidatePath=()=>{};",
  ),
  "@neondatabase/serverless": stub(
    "neon.cjs",
    "exports.neon=()=>({query:(...input)=>globalThis.__publish.query(...input)});",
  ),
};
registerHooks({
  resolve: (specifier, context, next) =>
    stubs[specifier] ? { url: stubs[specifier], shortCircuit: true } : next(specifier, context),
});
process.chdir(root);
Object.assign(process.env, {
  WS_USE_REMOTE_DATABASE: "1",
  DATABASE_URL: "postgres://fixture:fixture@fixture.invalid/fixture",
});

const at = "2026-12-01T10:00:00.000Z";
const control = { tags: [] as string[], committed: false, failRead: false, writes: 0, query };
(globalThis as unknown as { __publish: typeof control }).__publish = control;
async function query(sql: string): Promise<Record<string, unknown>[]> {
  if (sql.includes("AS credentials"))
    return [
      {
        session: { createdAt: at, expiresAt: "2999-01-01T00:00:00.000Z", credentialVersion: "v" },
        credentials: { version: "v", changedAt: at },
      },
    ];
  if (sql.startsWith("SELECT data FROM ws_records")) return [{ data: { visits: 1, note: "" } }];
  if (sql.startsWith("UPDATE ws_records")) {
    control.writes++;
    return [{ data: { visits: 2, note: "" } }];
  }
  if (sql.startsWith("DELETE FROM ws_revisions")) throw new Error("connection lost");
  if (sql.includes("SET published=draft") || sql.includes("published=$2::jsonb")) {
    control.committed = true;
    return [{ revision: 2 }];
  }
  if (sql.startsWith("SELECT draft,")) {
    if (control.committed && control.failRead) throw new Error("connection lost");
    return [
      {
        draft: fixture,
        published: null,
        same_snapshot: true,
        revision: control.committed ? 2 : 1,
        updated_at: at,
        published_at: at,
        revisions: [],
      },
    ];
  }
  return [];
}

let route: typeof import("../src/app/api/admin/[...action]/route");
let db: typeof import("../src/lib/db");
before(async () => {
  db = await import("../src/lib/db");
  route = await import("../src/app/api/admin/[...action]/route");
});
beforeEach(() => Object.assign(control, { tags: [], committed: false, failRead: false, writes: 0 }));
const publish = () =>
  route.POST(
    new Request("http://localhost/api/admin/publish", {
      method: "POST",
      headers: { origin: "http://localhost", "content-type": "application/json" },
      body: JSON.stringify({ revision: 1 }),
    }),
  );

test("failing to remove old revisions does not fail the publication", async () => {
  assert.equal((await db.publish(1)).revision, 2);
  control.committed = false;
  assert.equal((await db.saveSnapshots(fixture as never, fixture as never, 1, "Fixture")).revision, 2);
});

test("the public cache is renewed after the commit, also when the state cannot be read again", async () => {
  control.failRead = true;
  const response = await publish();
  assert.equal(control.committed, true, await response.text());
  assert.equal(response.status, 500);
  assert(control.tags.includes("ws-published"));
});

test("an update that changes nothing does not write the record again", async () => {
  type Row = { visits: number; note: string };
  const initial: Row = { visits: 0, note: "" };
  assert.deepEqual(await db.mutateRecord<Row>("fixture", "one", initial, row => ({ ...row })), { visits: 1, note: "" });
  assert.equal(control.writes, 0);
  assert.equal((await db.mutateRecord<Row>("fixture", "one", initial, row => ({ ...row, visits: 2 }))).visits, 2);
  assert.equal(control.writes, 1);
});
