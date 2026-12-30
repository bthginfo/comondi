/** Names and alternative texts of the motifs, in German and English. */

/** @typedef {'de' | 'en'} Language */

const names = {
  relief: ['Relief', 'Relief'],
  paper: ['Papier', 'Paper'],
  glass: ['Glas', 'Glass'],
  thread: ['Faden', 'Thread'],
  sand: ['Sand', 'Sand'],
  terrain: ['Gelände', 'Terrain'],
  quarter: ['Häuser', 'Houses'],
};

const texts = {
  'relief:flow': [
    'Wandrelief aus geschwungenen Lamellen, eine davon farbig',
    'Wall relief of curved lamellae, one of them coloured',
  ],
  'relief:ring': [
    'Wandrelief aus ringförmigen Lamellen, ein Ring davon farbig',
    'Wall relief of ring-shaped lamellae, one ring coloured',
  ],
  'paper:circle': [
    'Geschichtete Papierbögen mit runden Ausschnitten, ein Bogen farbig',
    'Layered sheets of paper with round openings, one sheet coloured',
  ],
  'paper:arch': [
    'Geschichtete Papierbögen mit bogenförmigen Ausschnitten, ein Bogen farbig',
    'Layered sheets of paper with arched openings, one sheet coloured',
  ],
  'paper:wave': [
    'Geschichtete Papierbögen mit wellenförmigen Kanten, ein Bogen farbig',
    'Layered sheets of paper with wavy edges, one sheet coloured',
  ],
  'paper:figure': ['Neutrale Figur aus geschichtetem Papier', 'Neutral figure of layered paper'],
  'glass:duo': [
    'Farbige Glasscheibe und klarer Glaswürfel auf liniertem Papier im Fensterlicht',
    'Coloured glass disc and clear glass cube on ruled paper in window light',
  ],
  'glass:trio': [
    'Halbe Scheibe aus farbigem Glas mit einem klaren und einem getönten Glaskörper auf liniertem Papier',
    'Half disc of coloured glass with a clear and a tinted glass body on ruled paper',
  ],
  'glass:cube': [
    'Farbiger Glaswürfel und klare Glasscheibe auf liniertem Papier im Fensterlicht',
    'Coloured glass cube and clear glass disc on ruled paper in window light',
  ],
  'thread:waist': [
    'Gespannte Fäden, die sich zu einer taillierten Form drehen, ein Bündel farbig',
    'Taut threads twisting into a narrow-waisted shape, one strand coloured',
  ],
  'thread:hoop': [
    'In einen Reif gespannte Fäden mit runder Öffnung, ein Bündel farbig',
    'Threads strung in a hoop around a round opening, one strand coloured',
  ],
  'sand:stone': [
    'Geharkter Sand mit Ringen um einen Stein, eine Furche farbig',
    'Raked sand with rings around a stone, one furrow coloured',
  ],
  'sand:pair': [
    'Geharkter Sand mit Ringen um zwei Steine, eine Furche farbig',
    'Raked sand with rings around two stones, one furrow coloured',
  ],
  'terrain:hill': [
    'Geländemodell aus geschichteter Pappe, eine Höhenstufe farbig',
    'Landscape model of stacked board, one contour layer coloured',
  ],
  'terrain:valley': [
    'Geländemodell aus geschichteter Pappe mit einem Tal zwischen zwei Hügeln, eine Höhenstufe farbig',
    'Landscape model of stacked board with a valley between two hills, one contour layer coloured',
  ],
  'quarter:blocks': [
    'Stadtmodell mit Höfen und einem farbigen Haus',
    'City model with courtyards and one coloured house',
  ],
  'quarter:towers': [
    'Stadtmodell mit Türmen und einem farbigen Haus',
    'City model with towers and one coloured building',
  ],
};

/** All kinds in the order in which they are offered, without loading the drawing itself. */
export const offeredKinds = Object.keys(names);
/** Compositions of a kind, as in `motifVariants`. @param {string} kind */
export const offeredVariants = kind =>
  Object.keys(texts)
    .filter(key => key.startsWith(kind + ':') && key !== 'paper:figure')
    .map(key => key.slice(kind.length + 1));

const pick = (entry, language) => entry?.[language === 'en' ? 1 : 0];

/** Name of a kind as it is offered in the CMS. @param {string} kind @param {Language} [language] */
export const motifLabel = (kind, language = 'de') => pick(names[kind], language) ?? kind;

/**
 * Alternative text: says what can be seen, without colour names, because the colours follow the brand.
 * @param {{ kind: string, variant?: string, zoom?: number, language?: Language }} motif
 */
export function describeMotif({ kind, variant, zoom = 1, language = 'de' }) {
  const text = pick(texts[`${kind}:${variant}`], language) ?? motifLabel(kind, language);
  if (zoom <= 1.2) return text;
  return language === 'en' ? 'Close-up: ' + text[0].toLowerCase() + text.slice(1) : 'Nahaufnahme: ' + text;
}

const closeUps = ['Nahaufnahme: ', 'Close-up: '];
const known = new Set(Object.values(texts).flat());
/** Whether an alternative text was written by `describeMotif`; texts by people stay untouched. @param {string} text */
export function isMotifText(text) {
  if (known.has(text)) return true;
  const prefix = closeUps.find(start => text.startsWith(start));
  if (!prefix) return false;
  const rest = text.slice(prefix.length);
  return known.has(rest) || known.has(rest.charAt(0).toUpperCase() + rest.slice(1));
}
