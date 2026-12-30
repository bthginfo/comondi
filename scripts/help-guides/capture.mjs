// Takes the screenshots of the visual guides on the Help page and writes src/data/help-guides.json.
//
//   npm run build                                   (once, and again after changes to the CMS)
//   npm run help:capture                            (all guides, German and English)
//   npm run help:capture -- --only=medien,anfragen  (some guides; the others stay as they are)
//   npm run help:capture -- --lang=de               (one CMS language)
//   npm run help:capture -- --content=backup.json   (start from „Inhalte sichern“ of the live website)
//
// Each guide runs in its own throw-away copy of the content with fictitious accounts (sandbox.mjs), so the website's
// data, database, Blob store and mail server are never touched. Texts stay out of the pictures: the guide texts live in
// src/lib/help-guides.ts and the Help page draws highlight and pointer from the coordinates measured here.
// Details: docs/help-guides.md
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { loadPlaywright, openSandbox, prepareRuntime } from './sandbox.mjs';
import { websiteLanguage } from './english-site.mjs';
import { recipes } from './recipes.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const require = createRequire(path.join(root, 'package.json'));
const sharp = require('sharp');
const { helpGuides, manifestFiles, manifestProblems } = await import(path.join(root, 'src/lib/help-guides.ts'));

const args = Object.fromEntries(
  process.argv.slice(2).map(arg => {
    const [key, value = 'true'] = arg.replace(/^--/, '').split('=');
    return [key, value];
  }),
);
const only = args.only ? args.only.split(',') : null;
const languages = (args.lang ? args.lang.split(',') : ['de', 'en']).filter(language => ['de', 'en'].includes(language));
const port = Number(args.port || 3491);
const manifestFile = path.join(root, 'src/data/help-guides.json');
const publicDirectory = path.join(root, 'public/admin-help/guides');
const debugDirectory = path.join(root, '.checks/help-guides');

/** Pictures: the desktop viewport at twice its size, stored at 1520 px (sharp on dense screens, light to load). */
const viewport = { width: 1440, height: 900 };
const storeWidth = Number(args.width || 1520);
const coverWidth = 640;
const quality = Number(args.quality || 56);
const browserLocale = { de: 'de-DE', en: 'en-GB' };

for (const id of only ?? [])
  if (!helpGuides.some(guide => guide.id === id)) throw new Error(`Unbekannte Anleitung: ${id}`);
for (const guide of helpGuides) {
  const recipe = recipes[guide.id];
  if (!recipe) throw new Error(`Für „${guide.id}“ fehlt ein Ablauf in recipes.mjs.`);
  for (const step of guide.steps)
    if (typeof recipe.steps[step.id] !== 'function')
      throw new Error(`Für „${guide.id}/${step.id}“ fehlt ein Schritt in recipes.mjs.`);
}

const { chromium } = loadPlaywright();
const previous = existsSync(manifestFile) ? JSON.parse(await readFile(manifestFile, 'utf8')) : {};
const manifest = {
  version: 2,
  capturedAt: new Date().toISOString(),
  viewport,
  languages: previous.version === 2 ? (previous.languages ?? {}) : {},
};
const log = message => process.stdout.write(message + '\n');
const failures = [];

/** What can be seen of an element: its box, cut where a scrolled area around it ends. `cut` names those sides. */
function visibleBox(element) {
  const box = element.getBoundingClientRect();
  let { left, top, right, bottom } = box;
  for (let node = element; node && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (node !== element) {
      const area = node.getBoundingClientRect();
      if (style.overflowX !== 'visible') [left, right] = [Math.max(left, area.left), Math.min(right, area.right)];
      if (style.overflowY !== 'visible') [top, bottom] = [Math.max(top, area.top), Math.min(bottom, area.bottom)];
    }
    if (style.position === 'fixed') break;
  }
  if (right - left < 1 || bottom - top < 1) ({ left, top, right, bottom } = box);
  const cut = { left: left > box.left + 1, top: top > box.top + 1, right: right < box.right - 1 };
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    cut: { ...cut, bottom: bottom < box.bottom - 1 },
    radius: parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
  };
}

/** Visible box of one target or the union of several, in CSS pixels of the viewport. */
async function measure(page, target) {
  const targets = Array.isArray(target) ? target : [target];
  const boxes = [];
  let radius = 0;
  for (const entry of targets) {
    if (entry && typeof entry === 'object' && 'x' in entry && 'width' in entry) {
      boxes.push(entry);
      continue;
    }
    const locator = typeof entry === 'string' ? page.locator(entry).filter({ visible: true }).first() : entry;
    if (!(await locator.boundingBox()))
      throw new Error(`Kein sichtbares Element für ${typeof entry === 'string' ? entry : 'den Locator'}`);
    const box = await locator.evaluate(visibleBox);
    if (!boxes.length) radius = box.radius;
    boxes.push(box);
  }
  const left = Math.min(...boxes.map(box => box.x)),
    top = Math.min(...boxes.map(box => box.y));
  const right = Math.max(...boxes.map(box => box.x + box.width)),
    bottom = Math.max(...boxes.map(box => box.y + box.height));
  const cut = {
    left: boxes.some(box => box.cut?.left && box.x === left),
    top: boxes.some(box => box.cut?.top && box.y === top),
    right: boxes.some(box => box.cut?.right && box.x + box.width === right),
    bottom: boxes.some(box => box.cut?.bottom && box.y + box.height === bottom),
  };
  return { x: left, y: top, width: right - left, height: bottom - top, radius, cut };
}

/** The frame around a box; where the box is cut by a scrolled area, the frame stays inside of it. */
function framed(box, pad) {
  const space = side => (box.cut?.[side] ? -5 : pad);
  const x = Math.max(3, box.x - space('left')),
    y = Math.max(3, box.y - space('top'));
  const right = Math.min(viewport.width - 3, box.x + box.width + space('right')),
    bottom = Math.min(viewport.height - 3, box.y + box.height + space('bottom'));
  const round = value => Math.round(value * 10) / 10;
  return {
    x: round(x),
    y: round(y),
    width: round(right - x),
    height: round(bottom - y),
    radius: Math.round(Math.min(26, Math.max(8, box.radius + pad * 0.6))),
  };
}

async function pointer(page, target) {
  if (!target) return undefined;
  const offset = typeof target === 'object' && 'at' in target ? target.at : [0.5, 0.55];
  const box = await measure(page, typeof target === 'object' && 'target' in target ? target.target : target);
  return {
    x: Math.round(Math.min(viewport.width - 2, Math.max(2, box.x + box.width * offset[0]))),
    y: Math.round(Math.min(viewport.height - 2, Math.max(2, box.y + box.height * offset[1]))),
  };
}

/** Same look in every picture: no messages from earlier steps, and whatever is in view has finished loading. */
async function polish(page, keepToasts) {
  if (!keepToasts)
    await page.evaluate(() => {
      for (const toast of document.querySelectorAll('.cms-toasts > *')) toast.remove();
    });
  await page.evaluate(() => document.fonts?.ready);
  await page
    .waitForFunction(
      () => {
        const inView = element => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight;
        };
        const unfinished = [...document.querySelectorAll('[data-miniature][data-state="waiting"], .cms-skeleton')];
        return (
          [...document.images].filter(image => !image.complete).every(image => !inView(image)) &&
          !unfinished.some(inView)
        );
      },
      undefined,
      { timeout: 15000 },
    )
    .catch(() => undefined);
}

async function encode(png, width, file, q = quality) {
  const result = await sharp(png)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: q, effort: 6, smartSubsample: true })
    .toFile(file);
  return result.size;
}

async function captureGuide(browser, guide, language) {
  const recipe = recipes[guide.id];
  const finalDirectory = path.join(publicDirectory, language, guide.id);
  const directory = finalDirectory + '.new';
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  /** Picks the German or English variant of a text typed, searched for or shown as an example. */
  const t = (de, en) => (language === 'en' ? en : de);
  const sandbox = await openSandbox({
    port,
    runtime: runtime.directory,
    data: args.data ? path.resolve(args.data) : undefined,
    content: args.content ? path.resolve(args.content) : undefined,
    setup: async store => {
      websiteLanguage(store, language);
      await recipe.setup?.(store, { language, t });
    },
    account: recipe.account ?? 'owner',
  });
  const steps = {};
  let cover;
  let failedStep = '';
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    colorScheme: 'light',
    locale: browserLocale[language],
    timezoneId: 'Europe/Berlin',
  });
  try {
    const { hostname } = new URL(sandbox.base);
    await context.addCookies([
      ...sandbox.cookies,
      { name: 'ws_admin_language', value: language, domain: hostname, path: '/admin', secure: false, sameSite: 'Lax' },
    ]);
    await context.addInitScript(() => {
      try {
        localStorage.setItem('ws-admin-guided-tour-v3', 'complete');
        // The Design Studio has its own tour and tips on the first visit.
        localStorage.setItem('design-studio:tour-done', '1');
        localStorage.setItem('design-studio:tips-off', '1');
        localStorage.removeItem('ws-admin-scheme');
      } catch {
        /* storage blocked */
      }
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const helpers = {
      page,
      language,
      base: sandbox.base,
      viewport,
      t,
      settle: async (ms = 450) => {
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await page.waitForTimeout(ms);
      },
      go: async (address, ready = '.cms-app') => {
        await page.goto(sandbox.base + address);
        await page.waitForSelector(ready);
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await page.waitForTimeout(700);
      },
      /** A request to a public API of the copy, as a visitor's browser would send it. */
      post: async (address, body) => {
        const response = await fetch(sandbox.base + address, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: sandbox.base },
          body: JSON.stringify(body),
        });
        if (!response.ok) throw new Error(`${address}: ${response.status} ${await response.text()}`);
        return response.json();
      },
      get: async address => {
        const response = await fetch(sandbox.base + address);
        if (!response.ok) throw new Error(`${address}: ${response.status}`);
        return response.json();
      },
    };
    const files = new Map();
    for (const [index, step] of guide.steps.entries()) {
      failedStep = step.id;
      const result = await recipe.steps[step.id](helpers);
      await polish(page, result.keepToasts);
      await page.waitForTimeout(150);
      const png = await page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide' });
      const highlight = framed(await measure(page, result.highlight), result.pad ?? 8);
      const cursor = await pointer(page, result.cursor);
      // Steps that show the same screen share one file.
      const key = createHash('sha1').update(png).digest('hex');
      const shared = files.get(key);
      const name = shared?.name ?? `${index + 1}.webp`;
      const bytes = shared?.bytes ?? (await encode(png, storeWidth, path.join(directory, name)));
      if (!shared) files.set(key, { name, bytes });
      steps[step.id] = {
        src: `/admin-help/guides/${language}/${guide.id}/${name}`,
        width: viewport.width,
        height: viewport.height,
        highlight,
        ...(cursor ? { cursor } : {}),
        ...(result.zoom ? { zoom: result.zoom } : {}),
        bytes,
      };
      if (step.id === (guide.cover ?? guide.steps[0].id))
        cover = {
          src: `/admin-help/guides/${language}/${guide.id}/cover.webp`,
          width: viewport.width,
          height: viewport.height,
          bytes: await encode(png, coverWidth, path.join(directory, 'cover.webp'), quality - 4),
          step: step.id,
        };
      log(`  ${language} ${index + 1}. ${step.title} · ${shared ? 'wie ' + name : Math.round(bytes / 1024) + ' KB'}`);
    }
    if (errors.length) log(`  Hinweis: Fehler im Browser: ${[...new Set(errors)].join(' | ')}`);
    await rm(finalDirectory, { recursive: true, force: true });
    await rename(directory, finalDirectory);
    (manifest.languages[language] ??= {})[guide.id] = { cover, steps };
  } catch (error) {
    failures.push(`${language}/${guide.id}/${failedStep}: ${error.message.split('\n')[0]}`);
    log(`  Fehler bei „${failedStep}“: ${error.message.split('\n')[0]}`);
    await mkdir(debugDirectory, { recursive: true });
    for (const page of context.pages())
      await page
        .screenshot({ path: path.join(debugDirectory, `${language}-${guide.id}-${failedStep}.png`) })
        .catch(() => undefined);
    await rm(directory, { recursive: true, force: true });
  } finally {
    await context.close();
    await sandbox.close();
  }
}

/** Writes the manifest in the order of src/lib/help-guides.ts; called after every guide, so a failed run keeps the rest. */
async function save() {
  for (const language of Object.keys(manifest.languages))
    manifest.languages[language] = Object.fromEntries(
      helpGuides
        .filter(guide => manifest.languages[language][guide.id])
        .map(guide => [guide.id, manifest.languages[language][guide.id]]),
    );
  await writeFile(manifestFile, JSON.stringify(manifest, null, 1) + '\n');
}

const runtime = await prepareRuntime();
try {
  for (const language of languages) {
    // The browser language decides date and time fields, so each CMS language gets its own browser. On Linux it comes
    // from LANGUAGE; "en" alone would mean American times such as 05:30 PM beside the 17:30 of the CMS.
    const system = browserLocale[language].replace('-', '_');
    const browser = await chromium.launch({
      args: [`--lang=${browserLocale[language]}`],
      env: { ...process.env, LANG: system + '.UTF-8', LANGUAGE: system },
    });
    try {
      for (const guide of helpGuides) {
        if (only && !only.includes(guide.id)) continue;
        log(`${guide.title} (${language})`);
        await captureGuide(browser, guide, language);
        await save();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await runtime.close();
}

// Pictures of guides that no longer exist are removed, as are folders of interrupted runs.
for (const language of existsSync(publicDirectory) ? await readdir(publicDirectory) : []) {
  const folder = path.join(publicDirectory, language);
  for (const entry of await readdir(folder))
    if (entry.endsWith('.new') || !helpGuides.some(guide => guide.id === entry))
      await rm(path.join(folder, entry), { recursive: true, force: true });
}
await save();

const files = manifestFiles(manifest);
const total = [...files.values()].reduce((sum, bytes) => sum + bytes, 0);
log(
  `\nGespeichert: ${path.relative(root, manifestFile)} · ${files.size} Bilder, zusammen ${(total / 1024 / 1024).toFixed(2)} MB`,
);
const problems = manifestProblems(manifest);
if (failures.length) log('Fehlgeschlagen (Bildschirmfoto in .checks/help-guides):\n- ' + failures.join('\n- '));
if (problems.length) log('Offene Punkte:\n- ' + problems.join('\n- '));
if (failures.length || (problems.length && !only && languages.length === 2)) process.exitCode = 1;
