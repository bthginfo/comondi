/**
 * The own picture set of a website: material studies in its colours, drawn from its name. `create-site` writes them for
 * every new project, `npm run motifs` draws them again after the colours or the choice have changed. What is drawn
 * stands in `project/motifs.json`.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { describeMotif, isMotifText } from '../../src/lib/motif/describe.mjs';
import {
  MOTIF_FOLDER,
  motifBasics,
  motifFiles,
  motifImage,
  motifName,
  motifSizes,
  placeholderFiles,
  placeholderSource,
} from '../../src/lib/motif/images.mjs';
import { motifKinds, motifVariants, renderMotif } from '../../src/lib/motif/index.mjs';
import { createRandom } from '../../src/lib/motif/random.mjs';

export { motifImage };

/** @typedef {{ kind: string, variant: string }} Motif */
/** @typedef {{ seed: string, main: Motif, second: Motif, person: Motif } & Record<string, Motif | string>} MotifPlan */

// Kinds that suit the start design of a profile; the name of the website picks one of them.
const profileKinds = {
  services: { main: ['relief', 'quarter', 'glass'], second: ['paper', 'sand', 'thread'] },
  portfolio: { main: ['glass', 'thread', 'quarter'], second: ['relief', 'paper', 'terrain'] },
  consulting: { main: ['terrain', 'thread', 'sand'], second: ['glass', 'paper', 'relief'] },
  editorial: { main: ['paper', 'thread'], second: ['glass', 'sand', 'relief'] },
};

// Kinds with a strong form on a dark ground.
const bandKinds = ['thread', 'quarter', 'paper', 'glass', 'relief'];

/**
 * Which motifs a website gets. The same name and profile always lead to the same set.
 * @param {{ name: string, profile?: string, main?: string, second?: string }} website
 *   `main` and `second`: kind, or kind and composition as in `thread:hoop`
 * @returns {MotifPlan}
 */
export function motifPlan({ name, profile = 'services', main, second }) {
  const random = createRandom(name + ':set');
  const kinds = profileKinds[profile] ?? profileKinds.services;
  const motif = wish => {
    const [kind, variant] = wish.split(':');
    const chosen = random.pick(motifVariants(kind));
    if (!motifKinds.includes(kind) || (variant && !motifVariants(kind).includes(variant)))
      throw new Error(`Unbekanntes Motiv: ${wish}. Möglich sind ${motifKinds.join(', ')}.`);
    return { kind, variant: variant ?? chosen };
  };
  const choose = (wish, list) => {
    const chosen = random.pick(list);
    return motif(wish ?? chosen);
  };
  /** @type {MotifPlan} */
  const plan = {
    seed: name,
    main: choose(main, kinds.main),
    second: choose(second, kinds.second),
    person: { kind: 'paper', variant: 'figure' },
  };
  for (const kind of motifKinds) plan[kind] = motif(kind);
  // Two pictures of the same kind on different pages show different compositions.
  for (const taken of [plan.main, plan.second]) {
    const own = /** @type {Motif} */ (plan[taken.kind]);
    if (own.variant === taken.variant)
      own.variant = motifVariants(taken.kind).find(variant => variant !== taken.variant) ?? own.variant;
  }
  // The three pictures on the main colour show kinds the visitor has not seen in the hero and the second motif.
  let fresh = bandKinds.filter(kind => kind !== plan.main.kind && kind !== plan.second.kind);
  for (const band of ['band-1', 'band-2', 'band-3']) {
    const kind = random.pick(fresh);
    plan[band] = { kind, variant: random.pick(motifVariants(kind)) };
    fresh = fresh.filter(other => other !== kind);
  }
  return plan;
}

/** @typedef {'de' | 'en'} Language */
const languageOf = locale => (String(locale ?? 'de').startsWith('en') ? 'en' : 'de');
/** Language of the website: the one of its start page. @param {object} content @returns {Language} */
export const websiteLanguage = content => languageOf(content.pages?.find(page => page.slug === '')?.locale);

/** Every picture of the content with the language of the page it stands on. @param {Language} language */
function* pictures(node, language) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.src === 'string' && typeof node.alt === 'string') yield { picture: node, language };
  const own = typeof node.locale === 'string' ? languageOf(node.locale) : language;
  for (const child of Object.values(node)) yield* pictures(child, own);
}

/**
 * Gives every motif picture in the content the alternative text of the motif that is drawn for this website, and
 * returns the names of all files the website needs. Texts written for a single picture stay as they are.
 * @param {object} content @param {MotifPlan} plan
 */
export function describeMotifs(content, plan) {
  const names = new Set(motifBasics);
  for (const { picture, language } of pictures(content, websiteLanguage(content))) {
    const name = motifName(picture.src);
    if (!name) continue;
    names.add(name);
    const { subject, zoom } = motifFiles[name];
    if (subject !== 'person' && (picture.alt === motifImage(name).alt || isMotifText(picture.alt)))
      picture.alt = describeMotif({ .../** @type {Motif} */ (plan[subject]), zoom, language });
  }
  for (const [, name] of JSON.stringify(content).matchAll(/"\/media\/motifs\/([a-z0-9-]+)\.(?:webp|jpg)"/g))
    if (Object.hasOwn(motifFiles, name)) names.add(name);
  return [...names];
}

/** Pictures can only be written with the image library; a fresh copy of the starter has no packages installed yet. */
export async function canWriteMotifs() {
  try {
    await import('sharp');
    return true;
  } catch {
    return false;
  }
}

/** @typedef {{ primary: string, accent: string, background: string }} Theme */
/** @typedef {Parameters<typeof renderMotif>[0]} Motive */
/** @typedef {{ motive: Motive, files: { src: string, width: number }[], directory: string, draft?: boolean }} MotifJob */

/** Largest file in bytes: a picture across the whole screen, and one beside text or on a phone. */
const budget = width => (width > 1200 ? 250 : 120) * 1000;
/** Encodes a picture with less quality step by step until it fits its budget. @param {import('sharp').Sharp} image @param {boolean} jpeg @param {number} limit */
async function encode(image, jpeg, limit) {
  let data;
  for (const quality of [82, 74, 66, 58, 50]) {
    data = jpeg
      ? await image
          .clone()
          .jpeg({ quality: quality + 4, mozjpeg: true })
          .toBuffer()
      : await image.clone().webp({ quality, effort: 5, smartSubsample: true }).toBuffer();
    if (data.length <= limit) break;
  }
  return data;
}

/** Draws one motif and writes its files. @param {MotifJob} job */
async function writeMotif({ motive, files, directory, draft }) {
  const { default: sharp } = await import('sharp');
  // A draft has the right format and composition at an eighth of the size; the automated tests use it.
  const scale = draft ? 8 : 1;
  const picture = renderMotif({
    ...motive,
    width: Math.round(motive.width / scale),
    height: Math.round(motive.height / scale),
    draft,
  });
  const raw = { width: picture.width, height: picture.height, channels: /** @type {const} */ (4) };
  const written = [];
  for (const { src, width } of files) {
    const image = sharp(picture.data, { raw })
      .removeAlpha()
      .resize({ width: Math.round(width / scale) });
    const data = await encode(image, src.endsWith('.jpg'), budget(width));
    const target = path.join(directory, src);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
    written.push({ src, size: data.length });
  }
  return written;
}

/** What is drawn for one picture of the set. @param {string} name @param {MotifPlan} plan @param {Theme} theme @returns {Motive} */
function motiveOf(name, plan, theme) {
  const { subject, variant, tone, width, height, calm, room, zoom, drop, light } = motifFiles[name];
  const motif = /** @type {Motif} */ (plan[subject]);
  return {
    kind: motif.kind,
    variant: variant ?? motif.variant,
    seed: variant ? `${plan.seed}:${variant}` : plan.seed,
    colors: theme,
    ...(tone ? { tone, ground: theme[tone] } : {}),
    calm,
    room,
    zoom,
    drop,
    light,
    width,
    height,
  };
}

/**
 * Writes the picture set below `directory` (the `public` folder of a website).
 * @param {{ directory: string, theme: Theme, plan: MotifPlan, names?: string[], draft?: boolean, workers?: number }} options
 *   `draft` (or WS_MOTIFS=draft) writes small pictures in a moment
 */
export function writeMotifs({
  directory,
  theme: { primary, accent, background },
  plan,
  names = motifBasics,
  ...options
}) {
  const theme = { primary, accent, background };
  return writePictures(
    names.map(name => ({ motive: motiveOf(name, plan, theme), files: motifSizes(name), directory })),
    options,
  );
}

/** Writes the neutral placeholders of the starter below `directory`. @param {{ directory: string, names?: string[] }} options */
export function writePlaceholders({ directory, names = Object.keys(placeholderFiles), ...options }) {
  const colors = { primary: '#4b504d', accent: '#c9cbc6', background: '#ededea' };
  return writePictures(
    names.map(name => {
      const { type: _type, ...motive } = placeholderFiles[name];
      const files = [{ src: placeholderSource(name), width: motive.width }];
      return { motive: { ...motive, colors, seed: 'Platzhalter' }, files, directory };
    }),
    options,
  );
}

/**
 * Two to four pictures are drawn at the same time in worker threads.
 * @param {MotifJob[]} pictures @param {{ draft?: boolean, workers?: number }} options
 */
async function writePictures(
  pictures,
  {
    draft = process.env.WS_MOTIFS === 'draft',
    workers = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2))),
  },
) {
  const area = ({ motive }) => motive.width * motive.height;
  // Large pictures first, so that no worker is left alone with the longest one.
  const jobs = pictures.map(job => ({ ...job, draft })).sort((a, b) => area(b) - area(a));
  /** @type {{ src: string, size: number }[]} */
  const written = [];
  if (draft || workers < 2 || jobs.length < 2) for (const job of jobs) written.push(...(await writeMotif(job)));
  else
    await Promise.all(
      Array.from({ length: Math.min(workers, jobs.length) }, async () => {
        const worker = new Worker(fileURLToPath(import.meta.url), { workerData: 'motifs' });
        try {
          for (let job = jobs.shift(); job; job = jobs.shift()) written.push(...(await ask(worker, job)));
        } finally {
          await worker.terminate();
        }
      }),
    );
  return written.sort((a, b) => (a.src < b.src ? -1 : 1));
}

/**
 * Entries for the media library (`src/data/media.json`), one per picture. Names are read in the CMS, alternative texts
 * by visitors, so both have their own language.
 * @param {{ plan: MotifPlan, written: { src: string, size: number }[], content: object, createdAt?: string }} options
 */
export function motifAssets({ plan, written, content, createdAt = new Date().toISOString() }) {
  const language = websiteLanguage(content);
  const english = content.config.defaultAdminLanguage === 'en' ? 1 : 0;
  return Object.entries(motifFiles).flatMap(([name, file]) => {
    const { src, width, height, alt, position } = motifImage(name);
    const saved = written.find(entry => entry.src === src);
    if (!saved) return [];
    const text =
      file.subject === 'person'
        ? alt
        : describeMotif({ .../** @type {Motif} */ (plan[file.subject]), zoom: file.zoom, language });
    const type = file.type === 'jpg' ? 'image/jpeg' : 'image/webp';
    const id = 'motif-' + name;
    return [
      {
        id,
        url: src,
        name: file.title[english],
        alt: text,
        type,
        size: saved.size,
        createdAt,
        position,
        width,
        height,
      },
    ];
  });
}

/** Whether an entry of the media library belongs to the picture set. @param {{ url: string }} asset */
export const isMotifAsset = asset => asset.url.startsWith(MOTIF_FOLDER);

/** Removes pictures of the set that no longer belong to it. @param {string} directory @param {{ src: string }[]} written */
export async function clearMotifs(directory, written) {
  const folder = path.join(directory, MOTIF_FOLDER);
  const keep = new Set(written.map(entry => path.basename(entry.src)));
  const found = await readdir(folder).catch(() => []);
  await Promise.all(found.filter(file => !keep.has(file)).map(file => rm(path.join(folder, file))));
}

/** Hands a picture to a worker and waits for its files. @param {Worker} worker @param {MotifJob} job */
function ask(worker, job) {
  return new Promise((resolve, reject) => {
    const finish = result => {
      worker.off('message', done);
      worker.off('error', reject);
      if (result.error) reject(new Error(result.error));
      else resolve(result.written);
    };
    const done = finish;
    worker.on('message', done);
    worker.on('error', reject);
    worker.postMessage(job);
  });
}

if (!isMainThread && workerData === 'motifs')
  parentPort.on('message', async job => {
    try {
      parentPort.postMessage({ written: await writeMotif(job) });
    } catch (error) {
      parentPort.postMessage({ error: error instanceof Error ? (error.stack ?? error.message) : String(error) });
    }
  });
