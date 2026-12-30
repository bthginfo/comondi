/* Design "Leinwand" (head block: design: canvas): one thought per slide in large type on a flat ground, a picture across
   the whole title and closing slide, a sequence as one line with dots, a comparison as two surfaces. It changes only how
   slides are drawn: fields, editing, clicks and exports stay the same, and a deck without `design:` keeps the look it was
   made with. Layouts that are not listed here use their normal markup. Styles: 16-design-canvas.css. */
const canvasDeck = () => ['canvas', 'poster'].includes(String(DECK.meta.design || '').trim().toLowerCase());

/**
 * The brand colour as a ground with the ink that reads best on it (else the action colour, made for white text), and
 * the colour of lines and large numbers on the light stage: the brand colour where it is dark enough, else ink.
 */
const canvasColors = (() => {
  let found = null;
  const light = value => {
    const [r, g, b] = (parseCssColor(value) || [0, 0, 0]).map(channel => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  return () => {
    if (found) return found;
    const { dark = {}, light: paper = {} } = BRAND.colors || {};
    const brand = dark.brand || '#2563c9';
    const ink = [dark.bg, paper.ink, '#0b0f14'].filter(Boolean).find(value => contrast(value, brand) >= 4.5);
    const [ground, on] = contrast('#ffffff', brand) >= 4.5 ? [brand, '#ffffff'] : ink ? [brand, ink] : [dark.action || '#1f4fa8', '#ffffff'];
    found = { ground, on, mark: contrast(brand, paper.bg || '#ffffff') >= 3 ? 'var(--kn-accent)' : 'var(--kn-ink)' };
    return found;
  };
})();

const canvasText = value => String(value ?? '').replace(/<[^>]*>|[*_[\]]/g, '').trim();

function canvasSlide(el, slide, light) {
  const { ground, on, mark } = canvasColors();
  const said = localized(slide);
  const items = (said.items || []).map(item => canvasText(item?.title ?? item?.label ?? item?.text ?? item));
  const longest = words => words.reduce((length, word) => Math.max(length, word.length), 0);
  const values = {
    '--c-ground': ground,
    '--c-on': on,
    '--c-mark': light ? mark : 'var(--kn-accent)',
    // Large type follows the text: characters of the title, of the longest item and of its longest word.
    '--c-title': canvasText(slide.layout === 'statement' ? `${said.title ?? said.text ?? ''} ${said.accent ?? ''}` : said.title).length,
    '--c-title-word': Math.max(longest(canvasText(said.title).split(/[\s\-–/]+/)), 1),
    '--c-item': longest(items),
    '--c-word': Math.max(longest(items.join(' ').split(/[\s\-–/]+/)), 1),
  };
  el.classList.add('kn-canvas-look');
  for (const [name, value] of Object.entries(values)) el.style.setProperty(name, String(value));
}

/** The picture across the slide. `imagelight` is its version for the light stage; only editing shows an empty place. */
function canvasPicture(s, r) {
  if (normKey(s.visual || '') === 'none') return '';
  const ref = (slideMode(s) === 'light' && s.imagelight) || s.image;
  if (!ref && !r.edit) return '';
  const picture = r.media('image', ref, { at: 0, fx: 'fade' });
  return `<div class="C-picture${ref ? '' : ' is-empty'}" data-el="visual">${picture}</div>${ref ? '<div class="C-veil" aria-hidden="true"></div>' : ''}`;
}

const canvasMark = () => `<div class="C-mark">${brandLogos() || `<b>${esc(BRAND_NAME)}</b>`}</div>`;

/** Steps or dates on one line: the segment to a step is drawn when the step comes in. */
function canvasLine(items, r, { dates = false, current = -1 } = {}) {
  const steps = items
    .map((item, i) => {
      const state = i === current ? ' is-current' : current >= 0 && i > current ? ' is-future' : '';
      const date = dates ? r.t('span', 'C-date', `items.${i}.date`, item.date, { ph: L('ph.date') }) : '';
      return `<li class="C-step${state}" data-item="items.${i}"${r.attrs(itemBuild(r, i, 200, 140))}>${date}<i class="C-seg"></i><i class="C-dot"></i>${r.t('h3', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</li>`;
    })
    .join('');
  return `<ol class="C-line${dates ? ' has-dates' : ''}" style="--n:${Math.max(items.length, 1)}" data-list="items">${steps}</ol>`;
}

const CANVAS_LAYOUTS = {
  title(s, r) {
    if (!s.image && (s.items || []).length) return LAYOUTS.title.render(s, r);
    const picture = canvasPicture(s, r);
    const cta = s.cta ? `<div class="L-title-cta" data-el="cta"${r.attrs({ at: 0, d: 600 })}><span class="kn-cta" data-next>${r.t('span', '', 'cta', s.cta)}${icon('arrow')}</span></div>` : '';
    return `<div class="C-cover${s.image ? ' has-picture' : ''}">${picture}${canvasMark()}<div class="C-cover-text">${r.heading({ level: 1, leadDelay: 320 })}${chipsRow(s, r)}${cta}</div></div>`;
  },
  closing(s, r) {
    // A picture with a caption or "contain" is something to scan or to read (a QR code): it stays a card.
    const card = s.image && (s.caption || s.fit === 'contain');
    const picture = card ? '' : canvasPicture(s, r);
    const contacts = s.contacts || [];
    const list = contacts.length || r.edit
      ? `<ul class="C-contacts" data-list="contacts">${contacts.map((item, i) => `<li data-item="contacts.${i}"${r.attrs({ at: 0, d: 420 + i * 90 })}>${r.t('span', '', `contacts.${i}.title`, item.title, { ph: `name@${BRAND_DOMAIN}` })}</li>`).join('')}</ul>`
      : '';
    const code = card ? `<div class="C-card" data-el="card"${r.attrs({ at: 0, d: 300 })}>${r.media('image', s.image, { contain: true })}${r.t('span', '', 'caption', s.caption, { ph: L('ph.caption') })}</div>` : '';
    // The motif the presentation was made with (deck-pictures.ts): its calm side takes the ground of the slide. A photo of your own stays whole.
    const motif = /^asset:motif-end(?:-|$)/.test(String(s.image || ''));
    return `<div class="C-cover is-closing${picture && s.image ? ' has-picture' : ''}${motif ? ' has-motif' : ''}">${picture}${canvasMark()}<div class="C-cover-text">${r.heading({ level: 1, title: s.title ?? L('thanks') })}${list}${chipsRow(s, r, { d: 600 })}</div>${code}</div>`;
  },
  chapter: (s, r) => `<div class="C-chapter">${r.heading({ titleCls: 'kn-title kn-xl' })}</div>`,
  process(s, r) {
    const items = (s.items || []).slice(0, 6);
    const again = isTruthy(s.loop) ? `<span class="C-again" data-el="loop"${r.attrs({ at: r.step ? items.length : 0, d: 300, fx: 'fade' })}>${icon('replay')}</span>` : '';
    const record = s.record ? `<p class="C-record" data-el="record"${r.attrs({ at: r.step ? items.length : 0, d: 500 })}>${r.t('span', '', 'record', s.record)}</p>` : '';
    return `<div class="C-process n-${Math.max(items.length, 1)}">${r.heading()}<div class="C-track">${canvasLine(items, r)}${again}</div>${record}</div>`;
  },
  timeline(s, r) {
    const items = (s.items || []).slice(0, 7);
    return `<div class="C-process n-${Math.max(items.length, 1)}">${r.heading()}<div class="C-track">${canvasLine(items, r, { dates: true, current: Number(s.current) - 1 })}</div></div>`;
  },
  stats(s, r) {
    const [item, second] = s.items || [];
    if (!item || second) return LAYOUTS.stats.render(s, r);
    // One number: as large as its length allows, the sentence beside it (or below, when the number needs the width).
    const [labelKey, label] = fieldOf(item, ['label', 'title']);
    const length = String(item.value || '').replace(/[\s.,:]/g, '').length;
    const tail = /[gjpqy,;]/.test(canvasText(item.value)) ? ' has-tail' : '';
    return `<div class="C-number is-${length <= 2 ? 'l' : length <= 4 ? 'm' : 's'}${tail}">${hasHeading(s, r) ? r.heading() : ''}<div class="C-number-row" data-list="items" data-item="items.0">${r.t('b', 'kn-count', 'items.0.value', item.value, { at: 0, d: 120, ph: L('ph.value') })}<div${r.attrs({ at: 0, d: 260 })}>${r.t('p', 'C-number-label', `items.0.${labelKey}`, label, { ph: L('ph.label') })}${r.t('p', 'C-number-text', 'items.0.text', item.text, { ph: L('ph.text') })}</div></div>${r.t('p', 'kn-footnote', 'source', s.source, { at: 0, d: 700, ph: L('ph.source') })}</div>`;
  },
  quote(s, r) {
    const path = s.quote !== undefined || s.text === undefined ? 'quote' : 'text';
    const url = resolveImage(s.image, r.assets);
    const [open, close] = /^\s*[„“"»«]/.test(String(s[path] || '')) ? ['', ''] : (LANG.active || UI_LANG) === 'en' ? ['“', '”'] : ['„', '“'];
    const portrait = url || r.edit ? `<div class="kn-avatar" data-img="image">${url ? `<img src="${esc(url)}" alt="">` : esc(initials(s.name))}</div>` : '';
    return `<div class="C-quote"><blockquote class="kn-quote"${r.attrs({ at: 0, d: 120 })}>${open ? `<span>${open}</span>` : ''}${r.t('span', '', path, s[path], { ph: L('ph.title'), multi: true })}${close ? `<span>${close}</span>` : ''}</blockquote><div class="C-who" data-el="person"${r.attrs({ at: 0, d: 420 })}>${portrait}<div>${r.t('b', '', 'name', s.name, { ph: L('ph.name') })}${r.t('span', '', 'role', s.role, { ph: L('ph.role') })}</div></div></div>`;
  },
};

/** The renderer of a layout in the deck's design. */
const layoutRender = name => (canvasDeck() && Object.hasOwn(CANVAS_LAYOUTS, name) ? CANVAS_LAYOUTS[name] : (LAYOUTS[name] || LAYOUTS.bullets).render);

/**
 * Editing: an empty field takes no room, so the slide stands as it will be shown. It offers itself as a small button at
 * its block, for the pointer over the block and for the keyboard. A block without any text shows its fields.
 */
function canvasOffers(el) {
  const blocks = new Map();
  for (const field of el.querySelectorAll('[data-f][data-empty]')) {
    const block = field.closest('.kn-heading, [data-item], [data-el]') || field.parentElement;
    if (!block.matches('.kn-heading') && !block.querySelector('[data-f]:not([data-empty])')) continue;
    if (!blocks.has(block)) blocks.set(block, []);
    blocks.get(block).push(field);
  }
  for (const [block, fields] of blocks) {
    if (getComputedStyle(block).position === 'static') block.style.position = 'relative';
    if (fields.length === block.querySelectorAll('[data-f]').length) block.classList.add('is-offered');
    fields.forEach(field => field.classList.add('is-offered'));
    const buttons = fields.map(field => `<button type="button" data-offer="${esc(field.dataset.f)}">${icon('add')}<span>${esc(field.textContent)}</span></button>`);
    block.insertAdjacentHTML('beforeend', `<span class="C-offers" data-ui>${buttons.join('')}</span>`);
    // The mouse acts on mousedown (15-modes-images-save.js); a click without a pointer is Enter or the space bar.
    block.lastElementChild.addEventListener('click', event => {
      const offer = event.detail === 0 && event.target.closest('[data-offer]');
      if (offer) canvasTake(offer.dataset.offer);
    });
  }
}

/** Write into an offered field. */
function canvasTake(path) {
  commitActiveEdit();
  const field = currentEl()?.querySelector(`[data-f="${CSS.escape(path)}"]`);
  if (!field) return;
  field.classList.remove('is-offered');
  field.closest('.kn-heading')?.classList.remove('is-offered');
  startEdit(field, 0, 0, 'all');
}
