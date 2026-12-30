/**
 * The pictures a website brings along: which files exist, in which format, and how a section refers to them. The files
 * themselves are calculated by `scripts/lib/starter-motifs.mjs` in the colours of the website.
 */

/** @typedef {import('../types').ImageValue} ImageValue */
/**
 * @typedef {object} MotifFile
 * @property {number} width @property {number} height
 * @property {import('./frame.mjs').Calm} calm @property {number} [zoom] @property {number} [light]
 * @property {number} [room] share of the picture that stays free on the calm side, if it is not the usual one for text
 * @property {number} [drop] share of the height by which a free-standing motif sits lower, below a headline across the picture
 * @property {'main' | 'second' | 'person' | string} subject the main or the second kind of the website, a neutral figure
 *   for people, or a fixed kind
 * @property {[string, string]} title name in the media library, German and English
 * @property {string} [variant] composition, if it is not the one of the subject
 * @property {'primary'} [tone] material in the main colour; its calm side melts into an area of this colour
 * @property {number[]} [widths] smaller copies for phones
 * @property {'webp' | 'jpg'} [type]
 */

export const MOTIF_FOLDER = '/media/motifs/';

/** @type {Record<string, MotifFile>} */
export const motifFiles = {
  'hero-wide': {
    width: 1920,
    height: 1200,
    calm: 'left',
    subject: 'main',
    title: ['Motiv, Querformat', 'Motif, landscape'],
    widths: [640, 1080],
  },
  'hero-tall': {
    width: 1200,
    height: 1500,
    calm: 'top',
    subject: 'main',
    title: ['Motiv, Hochformat', 'Motif, portrait'],
    widths: [640],
  },
  'detail-1': {
    width: 1200,
    height: 900,
    calm: 'none',
    zoom: 1.7,
    subject: 'main',
    title: ['Motiv, Nahaufnahme', 'Motif, close-up'],
    widths: [640],
  },
  'detail-2': {
    width: 1200,
    height: 900,
    calm: 'none',
    subject: 'second',
    title: ['Zweites Motiv', 'Second motif'],
    widths: [640],
  },
  share: {
    width: 1200,
    height: 630,
    calm: 'left',
    light: 0.85,
    tone: 'primary',
    subject: 'main',
    title: ['Vorschaubild für geteilte Links', 'Preview picture for shared links'],
    type: 'jpg',
  },
  portrait: {
    width: 960,
    height: 1200,
    calm: 'none',
    subject: 'person',
    title: ['Porträtplatzhalter', 'Portrait placeholder'],
    widths: [640],
  },
};
/** Written for every website, whether a section already uses them or not. All others only where a section uses them. */
export const motifBasics = Object.keys(motifFiles);
const people = 4;
for (let person = 2; person <= people; person++)
  motifFiles[`portrait-${person}`] = {
    ...motifFiles.portrait,
    variant: `figure-${person}`,
    title: [`Porträtplatzhalter ${person}`, `Portrait placeholder ${person}`],
  };
// The main motif as a large dark stage: white type stands on it without a veil. The headline may run across the whole
// width and a button may follow it, so a coloured house or glass stands clearly below both.
motifFiles.stage = {
  width: 1920,
  height: 1080,
  calm: 'left',
  zoom: 0.92,
  drop: 0.16,
  light: 0.85,
  tone: 'primary',
  subject: 'main',
  title: ['Motiv als Bühne', 'Motif as a stage'],
  widths: [640, 1080],
};
// Three pictures for areas in the main colour, for example one per service. They grow out of the area without an edge.
for (const band of ['band-1', 'band-2', 'band-3'])
  motifFiles[band] = {
    width: 1200,
    height: 1400,
    calm: 'left',
    // The text stands beside the picture, so the motif may use nearly all of it.
    room: 0.12,
    tone: 'primary',
    subject: band,
    title: [`Motiv auf der Hauptfarbe ${band.at(-1)}`, `Motif on the main colour ${band.at(-1)}`],
    widths: [640],
  };
// One wide picture per kind for inner pages.
for (const [kind, german, english] of [
  ['relief', 'Relief', 'relief'],
  ['paper', 'Papier', 'paper'],
  ['glass', 'Glas', 'glass'],
  ['thread', 'Faden', 'thread'],
  ['sand', 'Sand', 'sand'],
  ['terrain', 'Gelände', 'terrain'],
  ['quarter', 'Häuser', 'houses'],
])
  motifFiles[kind] = {
    width: 1600,
    height: 1000,
    calm: 'left',
    subject: kind,
    title: [`Motiv ${german}`, `Motif, ${english}`],
    widths: [640],
  };

const address = (name, width) =>
  MOTIF_FOLDER + name + (width ? '-' + width : '') + '.' + (motifFiles[name].type ?? 'webp');

/** All files of a picture with their widths. @param {string} name */
export function motifSizes(name) {
  const { width, widths = [] } = motifFiles[name];
  return [...widths.map(size => ({ src: address(name, size), width: size })), { src: address(name), width }];
}

/**
 * The part that must stay visible when a picture is cropped: the motif, not the free side beside it.
 * @type {Record<import('./frame.mjs').Calm, NonNullable<ImageValue['position']>>}
 */
export const motifFocus = { left: '72% 50%', right: '28% 50%', top: '50% 70%', bottom: '50% 30%', none: '50% 50%' };

const texts = {
  main: 'Materialstudie in den Farben der Website',
  second: 'Zweite Materialstudie in den Farben der Website',
  person: 'Porträtplatzhalter; durch ein freigegebenes Foto der Person ersetzen',
};

/**
 * Finished picture for a section: `motifImage('hero-wide')`. The generator replaces the alternative text with a
 * description of the motif it has drawn.
 * @param {string} name @param {string} [alt]
 * @returns {ImageValue}
 */
export function motifImage(name, alt) {
  const file = motifFiles[name];
  if (!file) throw new Error(`Unbekanntes Motivbild: ${name}`);
  const sizes = motifSizes(name);
  return {
    src: address(name),
    ...(sizes.length > 1 ? { srcSet: sizes.map(size => `${size.src} ${size.width}w`).join(', ') } : {}),
    width: file.width,
    height: file.height,
    alt: alt ?? texts[file.subject] ?? texts.main,
    position: motifFocus[file.calm],
  };
}

/**
 * Placeholders in neutral greys for sections that are added later and for examples: they suit every website, whatever
 * its colours are. Drawn once for the starter with `npm run motifs -- --placeholders`. They belong to the starter and
 * reach existing websites with an update; `public/media` belongs to the website and is never touched by one.
 * @type {Record<string, { kind: string, variant: string, width: number, height: number, calm: import('./frame.mjs').Calm, type?: 'jpg' }>}
 */
export const placeholderFiles = {
  landscape: { kind: 'relief', variant: 'flow', width: 1600, height: 1000, calm: 'left' },
  detail: { kind: 'terrain', variant: 'hill', width: 1200, height: 900, calm: 'none' },
  portrait: { kind: 'paper', variant: 'figure', width: 960, height: 1200, calm: 'none' },
  paper: { kind: 'paper', variant: 'arch', width: 1200, height: 900, calm: 'none' },
  thread: { kind: 'thread', variant: 'hoop', width: 1200, height: 900, calm: 'none' },
  sand: { kind: 'sand', variant: 'stone', width: 1200, height: 900, calm: 'none' },
  glass: { kind: 'glass', variant: 'duo', width: 1200, height: 900, calm: 'none' },
  quarter: { kind: 'quarter', variant: 'towers', width: 1200, height: 900, calm: 'none' },
  share: { kind: 'relief', variant: 'flow', width: 1200, height: 630, calm: 'left', type: 'jpg' },
};
export const placeholderSource = name => `/assets/placeholders/${name}.${placeholderFiles[name].type ?? 'webp'}`;

/**
 * Placeholder for a section: `placeholderImage('landscape', 'Eigenes Story-Bild ergänzen')`.
 * @param {string} name @param {string} [alt]
 * @returns {ImageValue}
 */
export function placeholderImage(name, alt = 'Bildplatzhalter; durch ein eigenes Motiv ersetzen') {
  const { width, height, calm } = placeholderFiles[name];
  return { src: placeholderSource(name), width, height, alt, position: motifFocus[calm] };
}

/** Stand-in for the portrait of the n-th person of a team (from 0); four figures take turns. @param {number} index */
export const personImage = index => motifImage(index % people ? `portrait-${(index % people) + 1}` : 'portrait');

/** Name of the motif behind an address, or undefined. @param {string | undefined} src */
export function motifName(src) {
  const match = /^\/media\/motifs\/([a-z0-9-]+?)(?:-(?:640|1080))?\.(?:webp|jpg)$/.exec(src ?? '');
  return match && Object.hasOwn(motifFiles, match[1]) ? match[1] : undefined;
}

/** Whether a picture is the neutral figure that stands in for a person. @param {string | undefined} src */
export const isPersonPlaceholder = src =>
  Boolean(motifName(src)?.startsWith('portrait')) ||
  /(?:^|\/)(?:media\/placeholder-portrait\.svg|assets\/placeholders\/portrait\.webp)(?:$|[?#])/.test(src ?? '');
