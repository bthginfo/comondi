// A throw-away CMS for the help screenshots: a copy of the local data with fictitious accounts, served by the existing
// production build on its own port. The real .data folder is never written to.
// Used by scripts/help-guides/capture.mjs and the browser checks in docs/help-guides.md.
//
// Every data path of the app is `process.cwd()/.data`, so the server runs with the copy as its working directory and
// the project as the directory `next start` serves (`next start <project>`); the build itself is shared.
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomBytes, randomUUID, scrypt } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

/**
 * The people in the screenshots. Fictitious; they only exist in the copy of the local data. The owner account is the
 * one co:mondi works with (publishing, inquiries); the editor account has the role "Redaktion".
 */
export const demoAccounts = {
  owner: { name: 'Lena Berger' },
  editor: { login: 'redaktion.demo', name: 'Jonas Keller', role: 'editor' },
};

/** Playwright from the project, else from a global installation (PLAYWRIGHT_MODULES or /opt/node22/lib/node_modules). */
export function loadPlaywright() {
  const places = [
    path.join(root, 'package.json'),
    path.join(process.env.PLAYWRIGHT_MODULES || '/opt/node22/lib/node_modules', 'noop.js'),
  ];
  for (const place of places) {
    try {
      return createRequire(place)('playwright');
    } catch {
      /* next place */
    }
  }
  throw new Error(
    'Playwright wurde nicht gefunden. Setzen Sie PLAYWRIGHT_MODULES auf den Ordner, der „playwright“ enthält.',
  );
}

function hash(password) {
  const salt = randomBytes(24).toString('base64url');
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, (error, key) =>
      error ? reject(error) : resolve(`scrypt:v1:${salt}:${key.toString('base64url')}`),
    ),
  );
}

/** The subpages as they are online: the local copy may still hold the content before `npm run content:comondi-subpages`. */
async function currentSubpages(state) {
  const { applySubpages } = await import(path.join(root, 'scripts/content/comondi-subpages-migration.ts'));
  for (const key of ['draft', 'published']) {
    if (state[key]?.pages?.length) state[key] = applySubpages(state[key]).content;
  }
}

/**
 * Copies the data folder into `<directory>/.data`, leaves out sessions, rate limits, inquiries and `without` (record
 * prefixes) and adds the demo accounts with random passwords. `records` adds or replaces records (e.g. sample inquiries);
 * `setup(data)` may change the copy further, e.g. switch a module on in draft and published version.
 */
export async function prepareData(
  source = path.join(root, '.data'),
  { without = [], records = {}, subpages = true, setup } = {},
) {
  if (!existsSync(path.join(source, 'cms.json')))
    throw new Error(
      `Keine lokalen Daten unter ${source}. Starten Sie die Website einmal lokal oder geben Sie --data an.`,
    );
  const base = process.env.HELP_SANDBOX_DIR || tmpdir();
  await mkdir(base, { recursive: true });
  const directory = await mkdtemp(path.join(base, 'comondi-help-'));
  await cp(source, path.join(directory, '.data'), { recursive: true });
  const file = path.join(directory, '.data', 'cms.json');
  const data = JSON.parse(await readFile(file, 'utf8'));
  const passwords = { owner: randomBytes(18).toString('base64url'), editor: randomBytes(18).toString('base64url') };
  const at = new Date().toISOString();
  data.records ??= {};
  // Sessions, rate limits and messages of the original stay out of the sandbox.
  for (const key of Object.keys(data.records))
    if (
      ['sessions:', 'limit:', 'rate:', 'inquiries:', 'staff-accounts:', 'auth:', ...without].some(prefix =>
        key.startsWith(prefix),
      )
    )
      delete data.records[key];
  data.records['auth:admin'] = {
    hash: await hash(passwords.owner),
    version: randomUUID(),
    changedAt: at,
    name: demoAccounts.owner.name,
  };
  const editor = demoAccounts.editor;
  data.records[`staff-accounts:${editor.login}`] = {
    login: editor.login,
    name: editor.name,
    role: editor.role,
    enabled: true,
    version: randomUUID(),
    changedAt: at,
    hash: await hash(passwords.editor),
  };
  // Addresses in the screenshots show the public website instead of the local test address.
  const settings = data.records['settings:site'];
  // No mail leaves the sandbox: the e-mail delivery of the copy is always off and has no password.
  const smtp = {
    host: '',
    port: 465,
    secure: true,
    user: '',
    from: '',
    to: '',
    ...settings?.smtp,
    enabled: false,
    password: '',
  };
  data.records['settings:site'] = {
    retentionDays: 365,
    storageRegion: 'fra1',
    databaseRegion: 'fra1',
    ...settings,
    smtp,
    onboardingComplete: true,
    siteUrl: 'https://comondi.vercel.app',
  };
  Object.assign(data.records, records);
  if (subpages) await currentSubpages(data.state);
  await setup?.(data);
  await writeFile(file, JSON.stringify(data));
  return { directory, passwords };
}

async function waitFor(url, child, timeout = 90000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (child.exitCode !== null) throw new Error(`Der Server wurde beendet (Code ${child.exitCode}).`);
    try {
      const response = await fetch(url, { redirect: 'manual' });
      if (response.status < 500) return;
    } catch {
      /* not yet */
    }
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  throw new Error(`Der Server unter ${url} hat nicht rechtzeitig geantwortet.`);
}

/** Starts `next start` on the sandbox data. Requires a production build (npm run build). */
export async function startServer({ port = 3501, directory, log = 'ignore' }) {
  if (!existsSync(path.join(root, '.next', 'BUILD_ID')))
    throw new Error('Es gibt noch keinen Production-Build. Führen Sie zuerst „npm run build“ aus.');
  // Some routes read files of the project at runtime from `process.cwd()/src` (on Vercel through
  // outputFileTracingIncludes): the kit and brand package of the Presentation Studio and its fonts.
  if (!existsSync(path.join(directory, 'src')))
    await symlink(path.join(root, 'src'), path.join(directory, 'src'), 'dir');
  const bin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    AUTH_SECRET: randomBytes(32).toString('base64url'),
    NEXT_TELEMETRY_DISABLED: '1',
  };
  // Never a customer database: the copy is the only data source.
  delete env.DATABASE_URL;
  delete env.WS_USE_REMOTE_DATABASE;
  delete env.BLOB_READ_WRITE_TOKEN;
  const child = spawn(process.execPath, [bin, 'start', root, '--hostname', '127.0.0.1', '-p', String(port)], {
    cwd: directory,
    env,
    stdio: ['ignore', log, log],
    detached: true,
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    await waitFor(base + '/admin/login', child);
  } catch (error) {
    stop(child);
    throw error;
  }
  return { base, child, stop: () => stop(child) };
}

function stop(child) {
  if (child.exitCode !== null) return;
  // `next start` runs next-server as a child; ending the whole process group ends both.
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      /* gone */
    }
  }
}

/** Signs in through the API and returns the session cookie for a browser context (without Secure, for plain http). */
export async function signIn(base, password, login) {
  const agent =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const response = await fetch(base + '/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: base, 'user-agent': agent },
    body: JSON.stringify(login ? { password, login } : { password }),
  });
  if (!response.ok) throw new Error(`Anmeldung fehlgeschlagen (${response.status}): ${await response.text()}`);
  const header =
    response.headers.getSetCookie?.().find(value => value.startsWith('ws_admin_session=')) ??
    response.headers.get('set-cookie') ??
    '';
  const token = /ws_admin_session=([^;]+)/.exec(header)?.[1];
  if (!token) throw new Error('Die Anmeldung hat kein Sitzungs-Cookie geliefert.');
  const { hostname } = new URL(base);
  return {
    name: 'ws_admin_session',
    value: token,
    domain: hostname,
    path: '/',
    httpOnly: true,
    secure: false,
    sameSite: 'Strict',
  };
}

/** Everything at once: data copy, server, cookie for `role`. `close()` ends the server and removes the copy. */
export async function openSandbox({ port, data, log, role = 'owner', without, records, subpages, setup } = {}) {
  const { directory, passwords } = await prepareData(data, { without, records, subpages, setup });
  let server;
  try {
    server = await startServer({ port, directory, log });
    const cookie = await signIn(server.base, passwords[role], role === 'owner' ? undefined : demoAccounts[role].login);
    const cookieFor = async other =>
      signIn(server.base, passwords[other], other === 'owner' ? undefined : demoAccounts[other].login);
    return {
      base: server.base,
      cookie,
      cookieFor,
      directory,
      close: async () => {
        server.stop();
        await new Promise(resolve => setTimeout(resolve, 400));
        await rm(directory, { recursive: true, force: true });
      },
    };
  } catch (error) {
    server?.stop();
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}
