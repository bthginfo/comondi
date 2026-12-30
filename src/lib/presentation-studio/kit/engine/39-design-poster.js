/* Design "Plakat" (head block: design: poster): every slide stands on a full, flat colour, the type is large and heavy,
   cards are colour fields, and geometric tiles take the place of a missing picture. It builds on the design "Leinwand"
   (same markup, same editing and exports) and adds grounds, tiles and its own type. The colours come from a palette
   (head block: palette: <id>): the brand package can bring its own (`palettes` in brand.json), one is always made from the
   brand colours. A slide keeps its ground when others move: `ground: 1–6` on the slide sets it by hand.
   Styles: 17-design-poster.css. */
const posterDeck = () => String(DECK.meta.design || '').trim().toLowerCase() === 'poster';

const pcRgb = value => {
  const c = parseCssColor(String(value || ''));
  return c ? c.slice(0, 3) : [128, 128, 128];
};
const pcHex = rgb => `#${rgb.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
const pcMix = (a, b, t) => {
  const [x, y] = [pcRgb(a), pcRgb(b)];
  return pcHex(x.map((v, i) => v + (y[i] - v) * t));
};
const pcLight = value => {
  const [r, g, b] = pcRgb(value).map(channel => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const pcContrast = (a, b) => {
  const [x, y] = [pcLight(a), pcLight(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Palettes of the brand (compose.mjs, brandPalettes): its own first, its brand colours last. Ink and paper carry text. */
const PALETTES = () => BRAND.palettes;

const posterPalette = () => {
  const id = String(DECK.meta.palette || '').trim().toLowerCase();
  return PALETTES().find(p => p.id === id) || PALETTES()[0];
};

/** Layouts whose content needs a calm ground: many small texts, lines and several colours of their own. */
const POSTER_CALM = new Set(['table', 'line', 'columns', 'chart', 'donut', 'waterfall', 'funnel', 'roadmap', 'journey', 'kpi', 'text', 'prose', 'letter', 'code', 'device', 'mockup', 'insight', 'sequence', 'kit', 'persona', 'progress', 'summary', 'swot', 'matrix', 'custom', 'tree', 'rings', 'pipeline', 'media', 'radar', 'riskmap', 'stacked', 'bubble', 'sankey', 'treemap', 'slope', 'calendar', 'kanban', 'stickies', 'fishbone', 'swimlane', 'modelcanvas', 'press', 'gallery', 'reveal', 'horizons', 'scale']);
const POSTER_BOLD = new Set(['title', 'chapter', 'statement', 'closing', 'bigtext', 'quote', 'timer', 'wheel', 'quiz']);

/** Number of the ground (1–6) a slide stands on, 0 for paper. Own value first, else by layout and place in the chapter. */
function posterGround(slide, index) {
  const own = Number.parseInt(slide.ground, 10);
  if (String(slide.ground ?? '').trim() !== '' && own >= 0 && own <= 6) return own;
  const at = Math.max(0, DECK.slides.indexOf(slide) >= 0 ? DECK.slides.indexOf(slide) : index);
  const before = DECK.slides.slice(0, at);
  const chapter = before.filter(s => s.layout === 'chapter').length + (slide.layout === 'chapter' ? 1 : 0);
  const count = posterPalette().grounds.length;
  if (slide.layout === 'title') return 1;
  if (slide.layout === 'closing') return Math.min(5, count);
  if (slide.layout === 'chapter') return 1 + (chapter % count);
  if (POSTER_BOLD.has(slide.layout)) return 1 + ((chapter + before.filter(s => POSTER_BOLD.has(s.layout)).length) % count);
  if (POSTER_CALM.has(slide.layout)) return 0;
  // The remaining slides alternate: paper, colour, paper, colour …
  const run = before.filter(s => !POSTER_BOLD.has(s.layout) && !POSTER_CALM.has(s.layout)).length;
  return run % 2 ? 1 + ((chapter + run) % count) : 0;
}

/** Text colour on a ground: the palette's ink or paper, whichever reads better. */
const posterInk = (ground, palette) => (pcContrast(ground, palette.ink) >= pcContrast(ground, palette.paper) ? palette.ink : palette.paper);

/** The colour a slide stands on and the stage (light or dark) its content is drawn for. */
function posterColor(slide, index = DECK.slides.indexOf(slide)) {
  const palette = posterPalette();
  const no = posterGround(slide, Math.max(index, 0));
  const paper = stageMode(slide) === 'light' ? palette.paper : palette.ink;
  return { palette, no, ground: no ? palette.grounds[(no - 1) % palette.grounds.length] : paper };
}
const posterMode = slide => {
  const { palette, ground } = posterColor(slide);
  return pcLight(posterInk(ground, palette)) > pcLight(ground) ? 'dark' : 'light';
};

/** Every colour of the palette as RGB, for the layout check. */
const posterColors = () => {
  const palette = posterPalette();
  const grounds = [...palette.grounds, palette.ink, palette.paper];
  // Surfaces are the ground with a breath of its ink (17-design-poster.css, --kn-surface).
  const surfaces = grounds.map(ground => pcMix(ground, posterInk(ground, palette), 0.12));
  return [...grounds, ...surfaces].map(pcRgb).map(([r, g, b]) => ({ r, g, b }));
};

/** Name, logo and number stand in the ink of the slide they belong to. */
function posterChrome(index) {
  const slide = DECK.slides[index];
  if (!slide) return '';
  const { palette, ground, no } = posterColor(slide, index);
  const ink = posterInk(ground, palette);
  return ` data-poster="${no ? 'coloured' : 'paper'}" style="--kn-ink:${ink};--kn-muted:${ink};--kn-faint:${ink};--p-ink:${ink}"`;
}

/* Tiles: a mosaic from few shapes, always the same for the same slide. They carry no meaning (aria-hidden). */
const POSTER_SHAPES = [
  (a, b) => `<circle cx="50" cy="50" r="50" fill="${a}"/>`,
  (a, b) => `<path d="M0 0A100 100 0 0 1 100 100H0Z" fill="${a}"/>`,
  (a, b) => `<path d="M0 0A100 100 0 0 1 100 100H0Z" fill="${a}"/><path d="M0 50A50 50 0 0 1 50 100H0Z" fill="${b}"/>`,
  (a, b) => `<path d="M0 50A50 50 0 0 1 100 50Z" fill="${a}"/><path d="M0 100A50 50 0 0 1 100 100Z" fill="${b}"/>`,
  (a, b) => `<circle cx="50" cy="50" r="50" fill="${a}"/><circle cx="50" cy="50" r="22" fill="${b}"/>`,
  (a, b) => `<path d="M50 0A50 50 0 0 1 50 100A50 50 0 0 1 0 50V0Z" fill="${a}"/>`,
  (a, b) => `<path d="M0 0H50A50 50 0 0 1 50 100H0Z" fill="${a}"/><circle cx="50" cy="50" r="18" fill="${b}"/>`,
  (a, b) => [0, 1, 2].map(i => [0, 1, 2].map(j => `<circle cx="${20 + i * 30}" cy="${20 + j * 30}" r="8" fill="${a}"/>`).join('')).join(''),
];

function posterRandom(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** `cols` × `rows` tiles; no colour stands on itself and never on the slide's own ground next to it. */
function posterTiles(cols, rows, { seed, ground, palette, keep = () => true }) {
  const rand = posterRandom(seed);
  const pool = [...new Set([...palette.grounds, palette.paper])].filter(c => pcContrast(c, ground) > 1.12);
  const pick = (...not) => {
    const free = pool.filter(c => !not.includes(c));
    return (free.length ? free : pool)[Math.floor(rand() * (free.length || pool.length))];
  };
  const back = [];
  const tiles = [];
  let last = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = y * cols + x;
      const bare = rand() < 0.16;
      back[i] = bare ? 'none' : pick(back[i - 1], back[i - cols]);
      if (!keep(x, y)) continue;
      let shape = Math.floor(rand() * POSTER_SHAPES.length);
      if (shape === last) shape = (shape + 1 + Math.floor(rand() * 3)) % POSTER_SHAPES.length;
      last = shape;
      const a = pick(back[i], ground);
      const b = pick(a, back[i]);
      const turn = Math.floor(rand() * 4) * 90;
      tiles.push(`<svg class="P-tile" viewBox="0 0 100 100" style="grid-area:${y + 1}/${x + 1};--i:${x + y};--turn:${turn}deg">${back[i] === 'none' ? '' : `<rect width="100" height="100" fill="${back[i]}"/>`}<g transform="rotate(${turn} 50 50)">${POSTER_SHAPES[shape](a, b)}</g></svg>`);
    }
  }
  return `<div class="P-tiles" style="--cols:${cols};--rows:${rows}" aria-hidden="true">${tiles.join('')}</div>`;
}

/** Ground, ink and card colours of a slide, and its tiles where a cover or a chapter has no picture. */
function posterSlide(el, slide, index) {
  const { palette, no, ground } = posterColor(slide, DECK.slides.includes(slide) ? undefined : index);
  const ink = posterInk(ground, palette);
  // The accent of a slide: the first colour of the palette that stands out from its ground and still reads as large type.
  const accent = palette.grounds.find(c => c !== ground && pcContrast(c, ground) >= 3) || ink;
  // Card colours: all grounds but the slide's own, so a card is always seen.
  const cards = palette.grounds.filter(c => pcContrast(c, ground) > 1.12);
  while (cards.length && cards.length < 6) cards.push(...cards.slice(0, 6 - cards.length));
  el.classList.add('kn-poster-look', no ? 'is-coloured' : 'is-paper');
  const lead = cards.find(c => pcContrast(c, ground) >= 1.9) || cards[0] || ink;
  const values = { '--p-ground': ground, '--p-ink': ink, '--p-accent': accent, '--p-lead': lead, '--p-lead-ink': posterInk(lead, palette), '--c-ground': lead, '--c-on': posterInk(lead, palette), '--c-mark': accent };
  cards.slice(0, 6).forEach((c, i) => {
    values[`--p${i + 1}`] = c;
    values[`--p${i + 1}-ink`] = posterInk(c, palette);
  });
  for (const [name, value] of Object.entries(values)) el.style.setProperty(name, value);
  const cover = el.querySelector(':scope > .C-cover');
  const seed = slide.id || `${slide.layout}-${index}`;
  if (cover && !cover.classList.contains('has-picture') && normKey(slide.visual || '') !== 'none' && !cover.querySelector('.C-card')) {
    cover.classList.add('has-tiles');
    cover.insertAdjacentHTML('afterbegin', posterTiles(3, 4, { seed, ground, palette }));
  }
  const chapter = el.querySelector(':scope > .C-chapter');
  if (chapter) {
    const nth = DECK.slides.slice(0, Math.max(DECK.slides.indexOf(slide), 0)).filter(s => s.layout === 'chapter').length + 1;
    chapter.insertAdjacentHTML('afterbegin', `<b class="P-number" aria-hidden="true">${esc(slide.number || nth)}</b>${posterTiles(7, 1, { seed, ground, palette })}`);
  }
}

/** Palettes of the deck and the ground of the current slide, for the dialog "Darstellung". */
function posterPickers(slide) {
  const now = posterPalette();
  const own = String(slide.ground ?? '').trim();
  const { no } = posterColor(slide);
  const palettes = PALETTES()
    .map(p => `<button type="button" class="kn-pal${p === now ? ' is-on' : ''}" data-palette="${esc(p.id)}" aria-pressed="${p === now}"><span aria-hidden="true">${p.grounds.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${esc(UI_LANG === 'en' ? p.nameEn || p.name : p.name)}</b></button>`)
    .join('');
  const chip = (value, color, label) => `<button type="button" class="kn-ground${value === own ? ' is-on' : ''}" data-ground="${value}" aria-pressed="${value === own}" title="${esc(label)}" aria-label="${esc(label)}" style="--g:${color}"></button>`;
  const paper = stageMode(slide) === 'light' ? now.paper : now.ink;
  return `<section><h3>${esc(L('mode.palette'))}</h3><div class="kn-pals">${palettes}</div></section>
<section><h3>${esc(L('mode.ground'))}</h3><div class="kn-grounds"><button type="button" class="kn-seg${own === '' ? ' is-on' : ''}" data-ground="" aria-pressed="${own === ''}"><i style="background:${no ? now.grounds[(no - 1) % now.grounds.length] : paper}"></i><span>${esc(L('mode.ground.auto'))}</span></button>${chip('0', paper, L('mode.ground.paper'))}${now.grounds.map((c, i) => chip(String(i + 1), c, L('mode.ground.n', { n: i + 1 }))).join('')}</div></section>`;
}

/* The head block's palette and the ground of a slide, from the dialog "Darstellung" (15-modes-images-save.js). */
function setDeckPalette(id) {
  commitActiveEdit();
  pushUndo();
  DECK.meta.palette = id;
  const palette = posterPalette();
  afterModeChange(`${L('mode.palette')}: ${UI_LANG === 'en' ? palette.nameEn || palette.name : palette.name}`);
}

function setSlideGround(index, value) {
  const slide = DECK.slides[index];
  if (!slide) return;
  commitActiveEdit();
  pushUndo();
  if (value === '') delete slide.ground;
  else slide.ground = String(value);
  afterModeChange(L('mode.ground.done', { n: index + 1 }));
}
