// Takes the screenshots of the visual guides on the Help page and writes src/data/help-guides.json.
//
//   npm run build                                          (once, and again after UI changes)
//   npm run help:capture                                   (all guides)
//   npm run help:capture -- --only=medien,profil           (some guides; the others stay as they are)
//
// Each guide runs in its own throw-away copy of .data with fictitious accounts (sandbox.mjs), so the local data is
// never changed. Texts stay out of the pictures: the guide texts live in src/lib/help-guides.ts and the Help page draws
// highlight and pointer over the picture from the coordinates measured here. Details: docs/help-guides.md
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { loadPlaywright, openSandbox } from './sandbox.mjs';
import { clock, recipes } from './recipes.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const require = createRequire(path.join(root, 'package.json'));
const sharp = require('sharp');
const { helpGuides, manifestProblems } = await import(path.join(root, 'src/lib/help-guides.ts'));

const args = Object.fromEntries(
  process.argv.slice(2).map(arg => {
    const [key, ...value] = arg.replace(/^--/, '').split('=');
    return [key, value.length ? value.join('=') : 'true'];
  }),
);
const only = args.only ? args.only.split(',') : null;
const port = Number(args.port || 3501);
const manifestFile = path.join(root, 'src/data/help-guides.json');
const publicDirectory = path.join(root, 'public/admin-help/guides');
/** The CMS language of this website (Einstellungen → Allgemein → Standardsprache des CMS). */
const language = args.language === 'en' ? 'en' : 'de';
const locale = language === 'en' ? 'en-GB' : 'de-DE';

/** Pictures: the desktop viewport at twice its size, stored a little smaller; that is sharp on large screens and light. */
const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, storeWidth: 1920 };
const coverWidth = 640;
const quality = { webp: Number(args.quality || 70) };

for (const id of only ?? [])
  if (!helpGuides.some(guide => guide.id === id)) throw new Error(`Unbekannte Anleitung: ${id}`);
for (const guide of helpGuides) {
  const recipe = recipes[guide.id];
  if (!recipe) throw new Error(`Für „${guide.id}“ fehlt ein Ablauf in recipes.mjs.`);
  for (const step of guide.steps)
    if (typeof recipe.steps[step.id] !== 'function')
      throw new Error(`Für „${guide.id}/${step.id}“ fehlt ein Schritt in recipes.mjs.`);
}

const { chromium, devices } = loadPlaywright();
// Browser language as in the CMS, so dates read 30.11.2026 instead of 11/30/2026.
const browser = await chromium.launch({
  args: [`--lang=${locale}`],
  env: { ...process.env, LANG: `${locale.replace('-', '_')}.UTF-8`, LANGUAGE: language },
});
const previous = existsSync(manifestFile)
  ? JSON.parse(await readFile(manifestFile, 'utf8'))
  : { version: 1, guides: {} };
if (previous.language && previous.language !== language && only)
  throw new Error(
    `Die vorhandenen Bilder zeigen die Sprache „${previous.language}“. Nehmen Sie alle Anleitungen neu auf.`,
  );
const manifest = { version: 1, capturedAt: new Date().toISOString(), language, guides: { ...previous.guides } };
const log = message => process.stdout.write(message + '\n');

/** Bounding box of one target or the union of several, in CSS pixels of the viewport. */
async function measure(page, target) {
  const targets = Array.isArray(target) ? target : [target];
  const boxes = [];
  let radius = 0;
  for (const entry of targets) {
    if (entry && typeof entry === 'object' && 'x' in entry && 'width' in entry) {
      boxes.push(entry);
      continue;
    }
    const locator = typeof entry === 'string' ? page.locator(entry).first() : entry;
    const box = await locator.boundingBox();
    if (!box) throw new Error(`Kein sichtbares Element für ${typeof entry === 'string' ? entry : 'den Locator'}`);
    if (!boxes.length)
      radius = await locator.evaluate(element => parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0);
    boxes.push(box);
  }
  const left = Math.min(...boxes.map(box => box.x)),
    top = Math.min(...boxes.map(box => box.y));
  const right = Math.max(...boxes.map(box => box.x + box.width)),
    bottom = Math.max(...boxes.map(box => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top, radius };
}

function framed(box, viewport, pad) {
  const x = Math.max(3, box.x - pad),
    y = Math.max(3, box.y - pad);
  const right = Math.min(viewport.width - 3, box.x + box.width + pad),
    bottom = Math.min(viewport.height - 3, box.y + box.height + pad);
  const round = value => Math.round(value * 10) / 10;
  return {
    x: round(x),
    y: round(y),
    width: round(right - x),
    height: round(bottom - y),
    radius: Math.round(Math.min(26, Math.max(8, box.radius + pad * 0.6))),
  };
}

async function pointer(page, target, viewport) {
  if (!target) return undefined;
  if (typeof target === 'object' && 'x' in target && !('width' in target) && !('target' in target)) return target;
  const offset = typeof target === 'object' && 'at' in target ? target.at : [0.5, 0.55];
  const box = await measure(page, typeof target === 'object' && 'target' in target ? target.target : target);
  return {
    x: Math.round(Math.min(viewport.width - 2, Math.max(2, box.x + box.width * offset[0]))),
    y: Math.round(Math.min(viewport.height - 2, Math.max(2, box.y + box.height * offset[1]))),
  };
}

/** Same look in every picture: the production label, no messages from earlier steps, no caret. */
async function polish(page, keepToasts) {
  await page.evaluate(
    ({ keep, label }) => {
      for (const element of document.querySelectorAll('.cms-environment')) element.textContent = label;
      if (!keep) for (const toast of document.querySelectorAll('.cms-toasts > *')) toast.remove();
    },
    { keep: keepToasts, label: language === 'en' ? 'Website administration' : 'Website-Verwaltung' },
  );
  await page.evaluate(() => document.fonts?.ready);
}

async function encode(png, width, file) {
  const image = sharp(png).resize({ width, withoutEnlargement: true });
  const bytes = await image.webp({ quality: quality.webp, effort: 6, smartSubsample: true }).toFile(file);
  return bytes.size;
}

async function newContext(variant) {
  const common = { reducedMotion: 'reduce', colorScheme: 'light', locale, timezoneId: 'Europe/Berlin' };
  const options =
    variant === 'mobile'
      ? { ...devices['Pixel 7'], ...common }
      : { viewport: desktop.viewport, deviceScaleFactor: desktop.deviceScaleFactor, ...common };
  return browser.newContext(options);
}

async function captureGuide(guide) {
  const recipe = recipes[guide.id];
  const directory = path.join(publicDirectory, guide.id);
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  const sandbox = await openSandbox({
    port,
    data: args.data ? path.resolve(args.data) : undefined,
    role: recipe.role ?? 'owner',
    without: recipe.without,
    records: recipe.records?.(),
    setup: recipe.setup,
  });
  const steps = {};
  try {
    for (const variant of recipe.mobile ? ['desktop', 'mobile'] : ['desktop']) {
      const context = await newContext(variant);
      await context.addCookies([
        sandbox.cookie,
        {
          name: 'ws_admin_language',
          value: language,
          domain: new URL(sandbox.base).hostname,
          path: '/admin',
          sameSite: 'Lax',
        },
      ]);
      await context.addInitScript(() => {
        try {
          localStorage.setItem('ws-admin-guided-tour-v3', 'complete');
        } catch {
          /* storage blocked */
        }
      });
      const page = await context.newPage();
      await page.clock.setFixedTime(clock);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const viewport = page.viewportSize();
      const helpers = {
        page,
        mobile: variant === 'mobile',
        base: sandbox.base,
        settle: async (ms = 450) => {
          await page.waitForLoadState('networkidle').catch(() => undefined);
          await page.waitForTimeout(ms);
        },
        go: async (address, ready = '.cms-app') => {
          await page.goto(sandbox.base + address);
          await page.waitForSelector(ready);
          await page.waitForLoadState('networkidle').catch(() => undefined);
          await page.waitForTimeout(900);
        },
      };
      for (const [index, step] of guide.steps.entries()) {
        const result = await recipe.steps[step.id](helpers);
        if (!result) continue;
        await polish(page, result.keepToasts);
        await page.waitForTimeout(150);
        const png = await page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' });
        const highlight = framed(await measure(page, result.highlight), viewport, result.pad ?? 8);
        const cursor = await pointer(page, result.cursor, viewport);
        const name = `${index + 1}${variant === 'mobile' ? '-mobile' : ''}.webp`;
        const width = variant === 'mobile' ? Math.round(viewport.width * 2) : desktop.storeWidth;
        const bytes = await encode(png, width, path.join(directory, name));
        const shot = {
          src: `/admin-help/guides/${guide.id}/${name}`,
          width: viewport.width,
          height: viewport.height,
          highlight,
          ...(cursor ? { cursor } : {}),
          ...(result.zoom ? { zoom: result.zoom } : {}),
          bytes,
        };
        steps[step.id] = { ...steps[step.id], [variant]: shot };
        if (variant === 'desktop' && step.id === (guide.cover ?? guide.steps[0].id)) {
          const coverBytes = await encode(png, coverWidth, path.join(directory, 'cover.webp'));
          manifest.guides[guide.id] = {
            ...manifest.guides[guide.id],
            cover: {
              src: `/admin-help/guides/${guide.id}/cover.webp`,
              width: viewport.width,
              height: viewport.height,
              bytes: coverBytes,
              step: step.id,
            },
          };
        }
        log(
          `  ${variant === 'mobile' ? 'Handy  ' : 'Desktop'} ${index + 1}. ${step.title} · ${Math.round(bytes / 1024)} KB`,
        );
      }
      if (errors.length) log(`  Hinweis: Fehler im Browser: ${errors.join(' | ')}`);
      await context.close();
    }
  } finally {
    await sandbox.close();
  }
  manifest.guides[guide.id] = { cover: manifest.guides[guide.id].cover, steps };
}

/** Writes the manifest in the order of src/lib/help-guides.ts; called after every guide, so a failed run keeps the rest. */
async function save() {
  manifest.guides = Object.fromEntries(
    helpGuides.filter(guide => manifest.guides[guide.id]).map(guide => [guide.id, manifest.guides[guide.id]]),
  );
  await writeFile(manifestFile, JSON.stringify(manifest, null, 1) + '\n');
}

try {
  for (const guide of helpGuides) {
    if (only && !only.includes(guide.id)) continue;
    log(`${guide.title}`);
    await captureGuide(guide);
    await save();
  }
} finally {
  await browser.close();
}

// Pictures of guides that no longer exist are removed.
for (const entry of existsSync(publicDirectory) ? await readdir(publicDirectory) : [])
  if (!helpGuides.some(guide => guide.id === entry))
    await rm(path.join(publicDirectory, entry), { recursive: true, force: true });
await save();

const total = Object.values(manifest.guides).reduce(
  (sum, capture) =>
    sum +
    capture.cover.bytes +
    Object.values(capture.steps).reduce((inner, shots) => inner + shots.desktop.bytes + (shots.mobile?.bytes ?? 0), 0),
  0,
);
log(`\nGespeichert: ${path.relative(root, manifestFile)} · Bilder zusammen ${(total / 1024 / 1024).toFixed(2)} MB`);
const problems = manifestProblems(manifest);
if (problems.length) {
  log('Offene Punkte:\n- ' + problems.join('\n- '));
  process.exitCode = only ? 0 : 1;
}
