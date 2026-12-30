#!/usr/bin/env node
/**
 * Draws the picture set of this website again, for example after a change of colours:
 *
 *   npm run motifs
 *   npm run motifs -- --main thread:hoop --second glass
 *   npm run motifs -- --colors "#142b27,#d6f07d,#f6f4ed" --name "Atelier Nord"
 *   npm run motifs -- --only band-1,share
 *
 * The pictures land in `public/media/motifs`, the choice in `project/motifs.json`, alternative texts and the entries of
 * the media library in `src/data`. A website that is already online keeps its texts: its content lives in the database.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { motifKinds, motifVariants } from '../src/lib/motif/index.mjs';
import { motifFiles } from '../src/lib/motif/images.mjs';
import { writeSamples } from './lib/motif-samples.mjs';
import {
  clearMotifs,
  describeMotifs,
  isMotifAsset,
  motifAssets,
  motifPlan,
  writeMotifs,
  writePlaceholders,
} from './lib/starter-motifs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = async (file, fallback) => {
  try {
    return JSON.parse(await readFile(path.join(root, file), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw error;
  }
};
const save = async (file, value) => {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
};

const { values } = parseArgs({
  options: {
    main: { type: 'string' },
    second: { type: 'string' },
    name: { type: 'string' },
    colors: { type: 'string' },
    only: { type: 'string' },
    placeholders: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  },
});

if (values.help) {
  console.log(
    'npm run motifs -- [--main ART[:VARIANTE]] [--second ART[:VARIANTE]] [--name NAME] [--colors "#haupt,#akzent,#grund"] [--only BILD,BILD]\n\nMotivarten:',
  );
  for (const kind of motifKinds) console.log('  ' + kind.padEnd(9) + motifVariants(kind).join(', '));
  console.log('\nBilder: ' + Object.keys(motifFiles).join(', '));
  process.exit(0);
}

if (values.placeholders) {
  // Only the starter itself needs this: grey placeholders for new sections and the small pictures of the materials in
  // the CMS dialog, the same in every project.
  const directory = path.join(root, 'public');
  const files = [...(await writePlaceholders({ directory })), ...(await writeSamples({ directory }))];
  console.log(files.map(({ src, size }) => `${src} ${Math.round(size / 1024)} KB`).join('\n'));
  process.exit(0);
}

const content = await read('src/data/content.json');
const { profile } = await read('project/brief.json', {});
const { config } = content;
const theme = { ...config.theme };
if (values.colors) {
  const [primary, accent, background] = values.colors.split(',').map(value => value.trim());
  if (![primary, accent, background].every(value => /^#[0-9a-f]{6}$/i.test(value ?? '')))
    throw new Error('--colors braucht drei Farben: "#142b27,#d6f07d,#f6f4ed".');
  Object.assign(theme, { primary, accent, background });
}

const saved = await read('project/motifs.json', null);
const wish = motif => motif && `${motif.kind}:${motif.variant}`;
const drawn = motifPlan({
  name: values.name ?? saved?.seed ?? config.name,
  profile,
  main: values.main ?? (values.name ? undefined : wish(saved?.main)),
  second: values.second ?? (values.name ? undefined : wish(saved?.second)),
});
// Choices that were changed by hand in project/motifs.json stay, unless a new set was asked for.
const plan = values.name || values.main || values.second ? drawn : { ...drawn, ...saved };

// Saved at once: drawing takes a while, and somebody may work on the texts in the meantime.
const before = JSON.stringify(content);
const names = describeMotifs(content, plan);
if (JSON.stringify(content) !== before) await save('src/data/content.json', content);
const only = values.only?.split(',').map(name => name.trim());
for (const name of only ?? []) if (!motifFiles[name]) throw new Error(`Unbekanntes Bild: ${name}`);
const directory = path.join(root, 'public');
const started = performance.now();
const written = await writeMotifs({ directory, theme, plan, names: only ?? names });
if (!only) await clearMotifs(directory, written);

const library = await read('src/data/media.json', []);
const createdAt = library.find(isMotifAsset)?.createdAt;
const assets = motifAssets({ plan, written, content, createdAt });
const drawnNow = new Map(assets.map(asset => [asset.id, asset]));
const known = new Set(library.map(asset => asset.id));
// Single pictures keep their place in the library, a whole set replaces the old one.
await save(
  'src/data/media.json',
  only
    ? [...assets.filter(asset => !known.has(asset.id)), ...library.map(asset => drawnNow.get(asset.id) ?? asset)]
    : [...assets, ...library.filter(asset => !isMotifAsset(asset))],
);
await save('project/motifs.json', plan);

const size = written.reduce((sum, file) => sum + file.size, 0);
console.log(
  `${(only ?? names).length} Motive in ${written.length} Dateien (${Math.round(size / 1024)} KB) in ${Math.round((performance.now() - started) / 1000)} s: ` +
    `${plan.main.kind} und ${plan.second.kind}, Ordner public/media/motifs`,
);
