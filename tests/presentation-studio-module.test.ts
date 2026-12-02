import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

// The Presentation Studio is an optional module, off by default. Tested through the real API routes with stand-ins for
// "server-only", next/headers (a cookie jar) and next/cache, and an empty temporary data directory (never .data):
// switched off there is no route; switched on, owners and the editorial team create and save presentations, saves on an
// older revision merge slide by slide, the same slide changed twice becomes a conflict, rights per presentation hold,
// share links expire into view or edit rights, and the studio document is sandboxed and framed only by the website.

const repository = process.cwd();
const root = mkdtempSync(path.join(tmpdir(), 'ws-presentation-studio-'));
process.on('exit', () => { for (const link of linked) try { unlinkSync(link); } catch { /* not linked */ } rmSync(root, { recursive: true, force: true }); });
const serverOnly = pathToFileURL(path.resolve('node_modules/server-only/empty.js')).href;
const stub = (name: string, code: string) => { writeFileSync(path.join(root, name), code); return pathToFileURL(path.join(root, name)).href; };
const nextHeaders = stub('next-headers.cjs', 'const jar=globalThis.__presentationCookies=new Map();exports.cookies=async()=>({has:name=>jar.has(name),get:name=>jar.has(name)?{name,value:jar.get(name)}:undefined,set:(name,value)=>{jar.set(name,value);},delete:name=>{jar.delete(name);}});exports.headers=async()=>new Map();');
const nextCache = stub('next-cache.cjs', 'exports.unstable_cache=fn=>fn;exports.revalidateTag=()=>{};exports.revalidatePath=()=>{};');
registerHooks({
  resolve: (specifier, context, next) => specifier === 'server-only' ? { url: serverOnly, shortCircuit: true }
    : specifier === 'next/headers' ? { url: nextHeaders, shortCircuit: true }
      : specifier === 'next/cache' ? { url: nextCache, shortCircuit: true } : next(specifier, context),
});
// Every data path of the website is `process.cwd()/.data` (src/lib/db.ts): the test works in the temporary directory,
// which links the files the studio reads at runtime (kit and fonts). The project brand package (brands/site) stays out,
// so the module is tested with the brand derived from the design settings and its generic start deck.
const linked: string[] = [];
const studioFolder = 'src/lib/presentation-studio';
const links = [...readdirSync(path.join(repository, studioFolder)).filter(name => name !== 'brands').map(name => path.join(studioFolder, name)), path.join(studioFolder, 'brands/neutral'), 'src/assets/flyer-fonts'];
for (const entry of links) {
  mkdirSync(path.dirname(path.join(root, entry)), { recursive: true });
  symlinkSync(path.join(repository, entry), path.join(root, entry));
  linked.push(path.join(root, entry));
}
process.chdir(root);
const jar = () => (globalThis as unknown as { __presentationCookies: Map<string, string> }).__presentationCookies;

type Route = { GET: (request: Request) => Promise<Response>; POST: (request: Request) => Promise<Response>; PUT: (request: Request) => Promise<Response>; PATCH: (request: Request) => Promise<Response>; DELETE: (request: Request) => Promise<Response> };
let admin: Route;
let shared: Route;
let studio: { GET: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response> };
let db: typeof import('../src/lib/db');
let owner = '';
let editor = '';

async function signIn(role: 'owner' | 'editor' | 'shop') {
  const { createSession, authConfig } = await import('../src/lib/auth');
  jar().clear();
  if (role === 'owner') await createSession(await authConfig());
  else {
    const account = { login: role, name: role === 'editor' ? 'Redaktion' : 'Shop', role, version: crypto.randomUUID(), changedAt: new Date().toISOString(), enabled: true, hash: 'x' };
    await db.setRecord('staff-accounts', role, account);
    await createSession(account, role);
  }
  return jar().get('ws_admin_session')!;
}
async function setModule(enabled: boolean) {
  const state = await db.getState();
  const draft = structuredClone(state.draft);
  draft.config.modules = { ...draft.config.modules, presentationStudio: { enabled } };
  await db.saveDraft(draft, state.revision);
}
type Call = { status: number; headers: Headers; body: any };
async function call(route: Route, method: string, pathname: string, body?: unknown, options: { origin?: string; session?: string; cookies?: Record<string, string> } = {}): Promise<Call> {
  const headers: Record<string, string> = { origin: options.origin ?? 'http://localhost' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  jar().clear();
  if (options.session) jar().set('ws_admin_session', options.session);
  for (const [name, value] of Object.entries(options.cookies ?? {})) jar().set(name, value);
  const response = await (route as unknown as Record<string, (request: Request) => Promise<Response>>)[method](new Request('http://localhost' + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
  const type = response.headers.get('content-type') ?? '';
  return { status: response.status, headers: response.headers, body: type.includes('json') ? await response.json() : await response.text() };
}

before(async () => {
  const { hashPassword } = await import('../src/lib/security');
  process.env.ADMIN_INITIAL_PASSWORD_HASH = await hashPassword('presentation-test-passwort');
  db = await import('../src/lib/db');
  await db.getState();
  admin = await import('../src/app/api/admin/presentations/[[...operation]]/route') as unknown as Route;
  shared = await import('../src/app/api/presentations/shared/[[...operation]]/route') as unknown as Route;
  studio = await import('../src/app/api/presentations/studio/[id]/route');
  owner = await signIn('owner');
  editor = await signIn('editor');
});

test('the module is off by default: no API, no studio document, no navigation entry', async () => {
  const { seedContent } = await import('../src/data/seed');
  const { presentationStudioEnabledIn } = await import('../src/lib/presentations/enabled');
  const { canOpenWorkspace } = await import('../src/lib/team/permissions');
  assert.equal(presentationStudioEnabledIn(seedContent.config), false, 'new websites start without the Presentation Studio');
  assert.equal((await call(admin, 'GET', '/api/admin/presentations', undefined, { session: owner })).status, 404);
  // The navigation shows the area to owners and the editorial team once the saved draft switches the module on.
  assert.equal(canOpenWorkspace('owner', 'presentations'), true);
  assert.equal(canOpenWorkspace('editor', 'presentations'), true);
  assert.equal(canOpenWorkspace('shop', 'presentations'), false);
  const app = readFileSync(path.join(repository, 'src/components/admin/admin-app.tsx'), 'utf8');
  assert.match(app, /const presentationsEnabled = \(owner \|\| role === "editor"\) && data\.state\.draft\.config\.modules\?\.presentationStudio\?\.enabled === true;/);
  assert.match(app, /\(item\.id!=="presentations"\|\|presentationsEnabled\)/);
  const { projectPublicSiteConfig } = await import('../src/lib/public-projection');
  const config = structuredClone(seedContent.config);
  config.modules = { ...config.modules, presentationStudio: { enabled: true } };
  assert.equal(projectPublicSiteConfig(config).modules?.presentationStudio, undefined, 'the switch never reaches public pages');
});

test('switched on: create, merge slide by slide, conflicts, versions, rights and the sandboxed studio document', async () => {
  await setModule(true);
  const shop = await signIn('shop');
  assert.equal((await call(admin, 'GET', '/api/admin/presentations', undefined, { session: shop })).status, 403);
  assert.equal((await call(admin, 'POST', '/api/admin/presentations', { title: 'X', source: 'blank' }, { session: owner, origin: 'https://evil.example' })).status, 403);
  const created = await call(admin, 'POST', '/api/admin/presentations', { title: 'Kundentermin', source: 'start', lang: 'de' }, { session: owner });
  assert.equal(created.status, 201);
  const id = created.body.presentation.id as string;
  assert.equal(created.body.presentation.slides, 6);
  // Every slide has an id: the merge works slide by slide.
  const base = created.body.presentation.script as string;
  assert.equal((base.match(/^id: s-[a-z0-9]{5}$/gm) ?? []).length, 6);
  // The editorial team changes the agenda, the owner (still on revision 1) the closing slide: both survive.
  const a = await call(admin, 'PUT', '/api/admin/presentations/item', { id, base: 1, script: base.replace('title: Ablauf', 'title: Ablauf heute'), assets: [] }, { session: editor });
  assert.deepEqual([a.status, a.body.revision], [200, 2]);
  const b = await call(admin, 'PUT', '/api/admin/presentations/item', { id, base: 1, script: base.replace('title: Danke.', 'title: Vielen Dank.'), assets: [] }, { session: owner });
  assert.equal(b.status, 200);
  assert.match(b.body.merged, /Ablauf heute/);
  assert.match(b.body.merged, /Vielen Dank/);
  // The same slide on both sides: a conflict, and nothing is stored until it is decided.
  const c = await call(admin, 'PUT', '/api/admin/presentations/item', { id, base: 1, script: base.replace('title: Ablauf', 'title: Ablauf morgen'), assets: [] }, { session: owner });
  assert.equal(c.status, 409);
  assert.equal(c.body.reason, 'slides');
  assert.equal(c.body.conflicts.length, 1);
  const keep = await call(admin, 'PUT', '/api/admin/presentations/item', { id, base: 1, script: base.replace('title: Ablauf', 'title: Ablauf morgen'), assets: [], resolve: { expect: c.body.revision, choices: { [c.body.conflicts[0].id]: 'both' } } }, { session: owner });
  assert.equal(keep.status, 200);
  assert.match(keep.body.merged, /Ablauf heute[\s\S]*Ablauf morgen/);
  // Scripts with JavaScript in HTML are refused; AI answers with prose and code fences are tidied.
  assert.equal((await call(admin, 'POST', '/api/admin/presentations', { title: 'X', source: 'script', script: '---\ntitle: X\n---\nlayout: bullets\ntitle: <img src=x onerror=alert(1)>' }, { session: owner })).status, 422);
  const ai = await call(admin, 'POST', '/api/admin/presentations', { title: 'KI', source: 'ai', script: 'Hier:\n```\n---\ntitle: Aus der KI\nlang: de\n---\nlayout: titel\ntitle: Hallo\n```\nViel Erfolg!' }, { session: editor });
  assert.equal(ai.status, 201);
  assert.equal(ai.body.presentation.title, 'KI');
  assert.match(ai.body.presentation.script, /^layout: title$/m);
  // Versions: the first state, the editor's save (another person), restore keeps the replaced state.
  const versions = await call(admin, 'GET', `/api/admin/presentations/versions?id=${id}`, undefined, { session: owner });
  assert(versions.body.versions.some((version: { kind: string }) => version.kind === 'created'));
  const first = versions.body.versions.find((version: { kind: string }) => version.kind === 'created');
  const current = (await call(admin, 'GET', `/api/admin/presentations/item?id=${id}`, undefined, { session: owner })).body.presentation;
  const restored = await call(admin, 'POST', '/api/admin/presentations/restore', { id, version: first.id, base: current.revision }, { session: owner });
  assert.equal(restored.status, 200);
  assert.equal(restored.body.script, base);
  // Rights: only who manages a presentation deletes it; restricted presentations disappear for others.
  assert.equal((await call(admin, 'DELETE', '/api/admin/presentations', { id, confirm: 'Kundentermin' }, { session: editor })).status, 403);
  assert.equal((await call(admin, 'PATCH', '/api/admin/presentations/access', { id, restricted: true, members: {} }, { session: owner })).status, 200);
  assert.equal((await call(admin, 'GET', `/api/admin/presentations/item?id=${id}`, undefined, { session: editor })).status, 404);
  assert.equal((await call(admin, 'PATCH', '/api/admin/presentations/access', { id, restricted: true, members: { 'staff:editor': 'view' } }, { session: owner })).status, 200);
  assert.equal((await call(admin, 'GET', `/api/admin/presentations/item?id=${id}`, undefined, { session: editor })).body.presentation.role, 'view');
  assert.equal((await call(admin, 'PUT', '/api/admin/presentations/item', { id, base: restored.body.revision, script: base, assets: [] }, { session: editor })).status, 403);
  // Comments with a mention of the editor count for the editor only.
  assert.equal((await call(admin, 'POST', '/api/admin/presentations/comments', { id, slide: 's-x', text: 'Bitte prüfen', mentions: ['staff:editor'] }, { session: owner })).status, 201);
  const list = await call(admin, 'GET', '/api/admin/presentations', undefined, { session: editor });
  assert.equal(list.body.presentations.find((entry: { id: string }) => entry.id === id).mentions, 1);
  // The studio document: sandboxed by its own CSP, framed by this website only, never cached, the deck inside.
  jar().clear(); jar().set('ws_admin_session', owner);
  const doc = await studio.GET(new Request(`http://localhost/api/presentations/studio/${id}`), { params: Promise.resolve({ id }) });
  const html = await doc.text();
  assert.equal(doc.status, 200);
  assert.match(doc.headers.get('content-security-policy') ?? '', /script-src 'sha256-[^']+' 'unsafe-eval';[\s\S]*connect-src 'none'[\s\S]*frame-ancestors 'self'; sandbox allow-scripts allow-popups allow-modals allow-downloads$/);
  assert.equal(doc.headers.get('cache-control'), 'private, no-store');
  assert.match(html, /"host":\{"origin":"http:\/\/localhost","rev":\d+,"readonly":false,"media":true\}/);
  assert.match(html, /Kundentermin/);
  // Script export as Markdown with a fenced script that tidyScript reads back.
  const md = await call(admin, 'GET', `/api/admin/presentations/export?id=${id}&format=md`, undefined, { session: owner });
  assert.match(md.headers.get('content-disposition') ?? '', /attachment; filename="kundentermin\.md"/);
  const { validateDeck } = await import('../src/lib/presentations/validate');
  assert.equal(validateDeck(md.body).slides, 6);
});

test('share links: secret only in the fragment, httpOnly cookie, view links cannot save, revoked links stop at once', async () => {
  await setModule(true);
  const created = await call(admin, 'POST', '/api/admin/presentations', { title: 'Geteilt', source: 'start', lang: 'de' }, { session: owner });
  const id = created.body.presentation.id as string;
  const view = await call(admin, 'POST', '/api/admin/presentations/links', { id, role: 'view', name: 'Kundin', days: 7 }, { session: owner });
  assert.equal(view.status, 201);
  assert.match(view.body.path, new RegExp(`^/praesentation/zugang#${id}\\.[A-Za-z0-9_-]{43}$`));
  const token = view.body.path.split('#')[1];
  const redeemed = await call(shared, 'POST', '/api/presentations/shared/access', { token });
  assert.equal(redeemed.status, 200);
  const cookie = /ws_presentation_[a-f0-9]{32}=([^;]+);[^]*HttpOnly[^]*SameSite=strict/i.exec(redeemed.headers.get('set-cookie') ?? '');
  assert(cookie, redeemed.headers.get('set-cookie') ?? '');
  const name = `ws_presentation_${id.replace(/-/g, '')}`;
  const item = await call(shared, 'GET', `/api/presentations/shared/item?id=${id}`, undefined, { cookies: { [name]: cookie[1] } });
  assert.equal(item.body.presentation.role, 'view');
  assert.deepEqual(item.body.presentation.access.members, {}, 'guests see no team members');
  const script = item.body.presentation.script as string;
  assert.equal((await call(shared, 'PUT', '/api/presentations/shared/item', { id, base: 1, script, assets: [] }, { cookies: { [name]: cookie[1] } })).status, 403);
  jar().clear(); jar().set(name, cookie[1]);
  const doc = await studio.GET(new Request(`http://localhost/api/presentations/studio/${id}`), { params: Promise.resolve({ id }) });
  assert.match(await doc.text(), /"readonly":true,"media":false/);
  const links = await call(admin, 'GET', `/api/admin/presentations/links?id=${id}`, undefined, { session: owner });
  assert.equal(links.body.links[0].hash, undefined, 'only the hash is stored, and it never leaves the server');
  await call(admin, 'DELETE', '/api/admin/presentations/links', { id, link: links.body.links[0].id }, { session: owner });
  assert.equal((await call(shared, 'GET', `/api/presentations/shared/item?id=${id}`, undefined, { cookies: { [name]: cookie[1] } })).status, 404);
  // An edit link saves with the guest's name in the history.
  const edit = await call(admin, 'POST', '/api/admin/presentations/links', { id, role: 'edit', name: 'Agentur', days: 1 }, { session: owner });
  const editToken = edit.body.path.split('#')[1];
  const editCookie = /=([^;]+);/.exec((await call(shared, 'POST', '/api/presentations/shared/access', { token: editToken })).headers.get('set-cookie') ?? '')![1];
  const saved = await call(shared, 'PUT', '/api/presentations/shared/item', { id, base: 1, script: script.replace('title: Ablauf', 'title: Ablauf (Agentur)'), assets: [] }, { cookies: { [name]: editCookie } });
  assert.equal(saved.status, 200);
  const after = await call(admin, 'GET', `/api/admin/presentations/item?id=${id}`, undefined, { session: owner });
  assert.equal(after.body.presentation.updatedBy.name, 'Agentur (Link)');
  assert.equal((await call(shared, 'POST', '/api/presentations/shared/access', { token: `${id}.${'x'.repeat(43)}` })).status, 404);
});

test('slide operations and outlines of the MCP tools keep the other slides and their ids', async () => {
  const { applySlideOperations, scriptFromOutline, catalogue, layoutCatalogue, elementCatalogue } = await import('../src/lib/presentations/agent');
  const { deckFacts, normalizeScript } = await import('../src/lib/presentations/merge');
  const script = normalizeScript(scriptFromOutline({ title: 'Q4', slides: [{ layout: 'title', title: 'Q4' }, { title: 'Ergebnisse', items: [{ title: 'A' }, { title: 'B' }] }, { layout: 'closing', title: 'Danke.' }] })).script;
  const before = deckFacts(script).outline;
  assert.deepEqual(before.map(slide => slide.layout), ['title', 'cards', 'closing']);
  const next = applySlideOperations(script, { replace: [{ id: before[1].id, script: 'layout: stats\ntitle: Drei Zahlen.\nitems:\n  - value: 42 %\n    label: mehr' }], insert: [{ after: before[1].id, script: 'layout: statement\ntitle: Kernaussage.' }], move: [{ id: before[2].id, after: null }] });
  const after = deckFacts(next).outline;
  assert.deepEqual(after.map(slide => slide.layout), ['closing', 'title', 'stats', 'statement']);
  assert.equal(after[0].id, before[2].id);
  assert.equal(after[2].id, before[1].id, 'a replaced slide keeps its id');
  assert.throws(() => applySlideOperations(script, { remove: ['s-nicht'] }), /gibt es nicht/);
  assert.equal(layoutCatalogue().length, 58);
  assert(elementCatalogue().length >= 70);
  assert.equal((catalogue({ kind: 'templates', id: 'roadmap' }) as { template: { layout: string } }).template.layout, 'roadmap');
});

test('every t(…) text of the Presentation Studio has an English translation, and no German sits outside t(…)', async () => {
  const { adminPresentationEnglish } = await import('../src/lib/admin-i18n/presentations.en');
  const { adminModuleEnglish } = await import('../src/lib/admin-i18n/modules.en');
  const { adminCoreEnglish } = await import('../src/lib/admin-i18n/core.en');
  const english = (key: string) => Object.hasOwn(adminPresentationEnglish, key) || Object.hasOwn(adminModuleEnglish, key) || Object.hasOwn(adminCoreEnglish, key);
  const directory = 'src/components/admin/presentations';
  const files = [...readdirSync(path.join(repository, directory)).filter(name => /\.tsx?$/.test(name)).map(name => path.join(directory, name)), 'src/components/admin/presentation-studio-loader.tsx'];
  const missing: string[] = [];
  let count = 0;
  for (const file of files) {
    const source = readFileSync(path.join(repository, file), 'utf8');
    for (const match of source.matchAll(/(?<![\w.$])t\("((?:[^"\\]|\\.)*)"/g)) { count++; const text = JSON.parse(`"${match[1]}"`); if (/[a-zäöüß]/i.test(text) && !english(text)) missing.push(`${file}: ${text}`); }
    for (const match of source.matchAll(/(?<![=-])>\s*([A-Za-zÄÖÜäöü„][^<>{}\n;()=]*[a-zäöü][^<>{}\n;()=]*)\s*(?=<|\n)/g)) if (!/^(PDF|PowerPoint)$/.test(match[1].trim())) missing.push(`${file}: raw text ${match[1].trim()}`);
  }
  assert(count > 150, `${count} texts found`);
  assert.deepEqual(missing, []);
});

test('three-way merge: deletions, moves and additions on both sides; conflicts only for real collisions', async () => {
  const { mergeScripts, normalizeScript, deckFacts } = await import('../src/lib/presentations/merge');
  const base = normalizeScript('---\ntitle: T\n---\nlayout: title\nid: a\ntitle: A\n---\nlayout: statement\nid: b\ntitle: B\n---\nlayout: statement\nid: c\ntitle: C\n---\nlayout: closing\nid: d\ntitle: D').script;
  const ids = (script: string) => deckFacts(script).outline.map(slide => slide.id).join(',');
  const without = (script: string, id: string) => script.replace(new RegExp(`---\\nlayout: statement\\ntitle: ${id.toUpperCase()}\\nid: ${id}\\n\\n`), '');
  // One side deletes b, the other adds e after c: both happen.
  const added = base.replace('id: c\n', 'id: c\n\n---\nlayout: statement\ntitle: E\nid: e\n');
  assert.equal(ids(mergeScripts(base, without(base, 'b'), added).script), 'a,c,e,d');
  // Both delete the same slide: no conflict.
  assert.equal(mergeScripts(base, without(base, 'c'), without(base, 'c')).conflicts.length, 0);
  // Deleted on one side, edited on the other: a conflict that "both" (keep) resolves without loss.
  const edited = base.replace('title: B', 'title: B2');
  const merge = mergeScripts(base, without(base, 'b'), edited);
  assert.deepEqual(merge.conflicts.map(conflict => conflict.kind), ['mine-deleted']);
  assert.match(mergeScripts(base, without(base, 'b'), edited, { b: 'both' }).script, /title: B2/);
  // Only one side moves slides: its order wins; the head block changes on one side only are taken.
  const moved = normalizeScript(base).deck;
  moved.slides.reverse();
  const { serializeDeck } = await import('../src/lib/presentation-studio/deck-format.mjs');
  const result = mergeScripts(base, serializeDeck(moved), base.replace('title: T', 'title: T2'));
  assert.equal(ids(result.script), 'd,c,b,a');
  assert.equal(deckFacts(result.script).title, 'T2');
});

// ---- Concurrency, files and quota ----------------------------------------------------------------------------------

type Store = typeof import('../src/lib/presentations/store');
const ownerActor = { kind: 'admin' as const, person: { id: 'owner', name: 'Inhaber' }, siteRole: 'owner' as const };
const editorActor = { kind: 'admin' as const, person: { id: 'staff:editor', name: 'Redaktion' }, siteRole: 'editor' as const };
const png = (bytes: number, seed = 0) => { const body = Buffer.alloc(Math.max(16, bytes)); body.fill(seed % 251); body.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); body.writeUInt32BE(seed, 8); return `data:image/png;base64,${body.toString('base64')}`; };

/** Moves an upload back in time: older than PENDING_ASSET_MS (30 minutes), the stored file as well. */
async function makeOld(id: string, name: string) {
  const record = await db.getRecord<{ assets: Record<string, { hash: string; uploadedAt?: string }> }>('presentations', id);
  const old = new Date(Date.now() - 31 * 60_000).toISOString();
  record!.assets[name].uploadedAt = old;
  await db.setRecord('presentations', id, record);
  const file = await db.getRecord<{ createdAt: string; usedAt?: string }>('presentation-assets', record!.assets[name].hash);
  await db.setRecord('presentation-assets', record!.assets[name].hash, { ...file, createdAt: old, usedAt: old });
}

/**
 * Replays the database path of updateExistingRecord (src/lib/db.ts): read, update, compare and swap, and on a lost swap
 * the same update again on the newer record. `interfere` runs once between the update and the swap of the next write –
 * another person's request that lands first.
 */
function databaseLikeUpdates(store: Store) {
  const state: { interfere: (() => Promise<unknown>) | null; lost: number } = { interfere: null, lost: 0 };
  store.replacePresentationRecordUpdate(async <T,>(collection: string, id: string, update: (record: T) => T): Promise<T | null> => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const previous = await db.getRecord<T>(collection, id);
      if (previous === null) return null;
      const next = update(structuredClone(previous));
      if (isDeepStrictEqual(previous, next)) return previous;
      if (state.interfere) { const run = state.interfere; state.interfere = null; await run(); }
      if (!isDeepStrictEqual(await db.getRecord<T>(collection, id), previous)) { state.lost += 1; continue; }
      await db.setRecord(collection, id, next);
      return next;
    }
    throw new Error('compare and swap failed 12 times');
  });
  return state;
}

test('a save that loses the compare and swap is merged again, never reported as saved with someone else\'s revision', async () => {
  await setModule(true);
  const store = await import('../src/lib/presentations/store');
  const cas = databaseLikeUpdates(store);
  try {
    const created = await store.createPresentation({ title: 'Gleichzeitig', source: 'start', lang: 'de' }, ownerActor);
    const base = created.script;
    // The owner's save lands between the editor's update and its compare and swap.
    cas.interfere = () => store.savePresentation({ id: created.id, base: 1, script: base.replace('title: Danke.', 'title: Vielen Dank.'), assets: [] }, ownerActor);
    const result = await store.savePresentation({ id: created.id, base: 1, script: base.replace('title: Ablauf', 'title: Ablauf heute'), assets: [] }, editorActor);
    assert.equal(cas.lost, 1, 'the first swap was lost');
    assert(result.ok);
    assert.equal(result.revision, 3, 'the editor\'s save is a revision of its own, not the owner\'s');
    const stored = await store.getPresentation(created.id, ownerActor);
    assert.equal(stored.revision, 3);
    assert.match(stored.script, /Ablauf heute/);
    assert.match(stored.script, /Vielen Dank/);
    assert.equal(stored.updatedBy.id, 'staff:editor');
  } finally { store.replacePresentationRecordUpdate(null); }
});

test('uploads of one person survive the saves of another; missing files get a typed answer', async () => {
  await setModule(true);
  const store = await import('../src/lib/presentations/store');
  const cas = databaseLikeUpdates(store);
  try {
    const created = await store.createPresentation({ title: 'Bilder', source: 'start', lang: 'de' }, ownerActor);
    const base = created.script;
    await store.uploadPresentationAsset({ id: created.id, name: 'pic', data: png(400, 1) }, ownerActor);
    // The editor read the presentation before the owner's second upload; that upload lands just before the editor's swap.
    cas.interfere = () => store.uploadPresentationAsset({ id: created.id, name: 'pic2', data: png(400, 2) }, ownerActor);
    const editor = await store.savePresentation({ id: created.id, base: 1, script: base.replace('title: Ablauf', 'title: Ablauf heute'), assets: [] }, editorActor);
    assert(editor.ok);
    let stored = await store.getPresentation(created.id, ownerActor);
    assert.deepEqual(Object.keys(stored.assets).sort(), ['pic', 'pic2'], 'unsaved uploads stay through someone else\'s save');
    // Now the owner saves the slides that use them (merged with the editor's change).
    const withPictures = base.replace('title: Danke.', 'title: Danke.\nimage: asset:pic').replace('layout: statement\n', 'layout: statement\nimage: asset:pic2\n');
    const owner = await store.savePresentation({ id: created.id, base: 1, script: withPictures, assets: ['pic', 'pic2'] }, ownerActor);
    assert(owner.ok, JSON.stringify(owner));
    // A file the browser uses but the server does not have: a typed answer instead of a conflict to overwrite.
    stored = await store.getPresentation(created.id, ownerActor);
    const ghost = await call(admin, 'PUT', '/api/admin/presentations/item', { id: created.id, base: stored.revision, script: stored.script.replace('image: asset:pic\n', 'image: asset:ghost\n'), assets: ['pic2', 'ghost'] }, { session: await signIn('owner') });
    assert.equal(ghost.status, 409);
    assert.deepEqual([ghost.body.reason, ghost.body.missing], ['assets', ['ghost']]);
    // Uploads nobody saved for PENDING_ASSET_MS go with the next save.
    await store.uploadPresentationAsset({ id: created.id, name: 'old', data: png(300, 3) }, ownerActor);
    await makeOld(created.id, 'old');
    stored = await store.getPresentation(created.id, ownerActor);
    const later = await store.savePresentation({ id: created.id, base: stored.revision, script: stored.script.replace('title: Ablauf heute', 'title: Ablauf später'), assets: ['pic', 'pic2'] }, ownerActor);
    assert(later.ok);
    assert.deepEqual(Object.keys((await store.getPresentation(created.id, ownerActor)).assets).sort(), ['pic', 'pic2']);
  } finally { store.replacePresentationRecordUpdate(null); }
});

test('the quota counts every stored file; files nothing holds any more are removed when merge bases rotate out', async () => {
  await setModule(true);
  const store = await import('../src/lib/presentations/store');
  const { MAX_ASSET_BYTES, MAX_PRESENTATION_ASSET_BYTES, MAX_RECORD_ASSET_BYTES, MERGE_BASES } = await import('../src/lib/presentations/model');
  const { assetLimits, readAsset } = await import('../src/lib/presentations/assets');
  // Without a private Blob store on Vercel the files go to the database: a much smaller limit, also for all together.
  process.env.VERCEL = '1';
  try { assert.deepEqual(assetLimits(), { presentation: MAX_RECORD_ASSET_BYTES, total: 100 * 1024 * 1024, database: true }); }
  finally { delete process.env.VERCEL; }
  const created = await store.createPresentation({ title: 'Quote', source: 'blank', lang: 'de' }, ownerActor);
  // A picture used once and replaced: it still counts while the merge bases and versions hold it.
  const first = await store.uploadPresentationAsset({ id: created.id, name: 'first', data: png(2000, 10) }, ownerActor);
  await makeOld(created.id, 'first');
  let current = await store.getPresentation(created.id, ownerActor);
  const used = await store.savePresentation({ id: created.id, base: current.revision, script: current.script.replace(/\n$/, '\nimage: asset:first\n'), assets: ['first'] }, ownerActor);
  assert(used.ok);
  current = await store.getPresentation(created.id, ownerActor);
  const replaced = await store.savePresentation({ id: created.id, base: current.revision, script: current.script.replace('image: asset:first\n', ''), assets: [] }, ownerActor);
  assert(replaced.ok);
  assert.equal(Object.keys((await store.getPresentation(created.id, ownerActor)).assets).length, 0);
  const files = async () => (await db.getRecord<{ files: Record<string, number> }>('presentations', created.id))!.files;
  assert.equal((await files())[first.hash], first.size, 'no longer used, still counted');
  assert(await readAsset(first.hash));
  // The versions of this test are "created" and auto versions; remove them so only the merge bases hold the file.
  for (const version of await store.listVersions(created.id, ownerActor)) await db.deleteRecord('presentation-versions', `${created.id}:${version.id}`);
  for (let index = 0; index < MERGE_BASES; index += 1) {
    current = await store.getPresentation(created.id, ownerActor);
    const result = await store.savePresentation({ id: created.id, base: current.revision, script: current.script.replace(/title: Quote[^\n]*\n(?![\s\S]*title: Quote)/, `title: Quote ${index}\n`), assets: [] }, ownerActor);
    assert(result.ok);
  }
  assert.equal((await files())[first.hash], undefined, 'released once no merge base holds it');
  assert.equal(await readAsset(first.hash), null, 'and removed from storage');
  // 60 MB of files: the next one is refused before anything is stored.
  const size = MAX_ASSET_BYTES - 16;
  for (let index = 0; index < Math.floor(MAX_PRESENTATION_ASSET_BYTES / MAX_ASSET_BYTES); index += 1) await store.uploadPresentationAsset({ id: created.id, name: `big${index}`, data: png(size, 100 + index) }, ownerActor);
  await assert.rejects(() => store.uploadPresentationAsset({ id: created.id, name: 'onemore', data: png(size, 999) }, ownerActor), (error: { status?: number; message?: string }) => error.status === 413 && /60 MB/.test(error.message ?? ''));
  // The same content again costs nothing.
  await store.uploadPresentationAsset({ id: created.id, name: 'again', data: png(size, 100) }, ownerActor);
  // Deleting the presentation removes its files.
  const hashes = Object.keys(await files());
  await store.deletePresentation(created.id, 'Quote', ownerActor);
  for (const hash of hashes) assert.equal(await readAsset(hash), null);
});

test('conflict choices answer exactly one stored revision; after another save they get fresh conflicts', async () => {
  await setModule(true);
  const store = await import('../src/lib/presentations/store');
  const created = await store.createPresentation({ title: 'Entscheidung', source: 'start', lang: 'de' }, ownerActor);
  const base = created.script;
  assert((await store.savePresentation({ id: created.id, base: 1, script: base.replace('title: Ablauf', 'title: Ablauf A'), assets: [] }, editorActor)).ok);
  const mine = base.replace('title: Ablauf', 'title: Ablauf B');
  const conflict = await store.savePresentation({ id: created.id, base: 1, script: mine, assets: [] }, ownerActor);
  assert(!conflict.ok && conflict.reason === 'slides');
  // While the owner decides, the editor saves the same slide again.
  assert((await store.savePresentation({ id: created.id, base: 2, script: base.replace('title: Ablauf', 'title: Ablauf C'), assets: [] }, editorActor)).ok);
  const stale = await store.savePresentation({ id: created.id, base: 1, script: mine, assets: [], resolve: { expect: conflict.revision, choices: { [conflict.conflicts[0].id]: 'mine' } } }, ownerActor);
  assert(!stale.ok && stale.reason === 'slides', 'the old decision does not overwrite the newer save');
  assert.equal(stale.revision, 3);
  assert.equal(stale.conflicts[0].theirs?.includes('Ablauf C'), true);
  assert.match((await store.getPresentation(created.id, ownerActor)).script, /Ablauf C/);
  const decided = await store.savePresentation({ id: created.id, base: 1, script: mine, assets: [], resolve: { expect: stale.revision, choices: { [stale.conflicts[0].id]: 'mine' } } }, ownerActor);
  assert(decided.ok);
  assert.match((await store.getPresentation(created.id, ownerActor)).script, /Ablauf B/);
});
