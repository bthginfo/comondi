/* Studio: in-place editing, images, notes, slides, AI script round trip, save, drafts. */
const EDIT = { el: null, path: null, k: undefined, raw: false };
const HISTORY = { past: [], future: [] };
const SAVE = { handle: null };
// Set when the deck is served by the Keynote Studio; key comes from the edit link (?key=).
const SERVER = { info: null, key: '' };
const LT = '<';
const MARK = { deckStart: LT + '!--KN:DECK--' + '>', deckEnd: LT + '!--/KN:DECK--' + '>', dataStart: LT + '!--KN:DATA--' + '>', dataEnd: LT + '!--/KN:DATA--' + '>' };

const LAYOUT_DESC = {
  de: {
    title: 'Auftakt mit großer Headline, Chips und Visual',
    chapter: 'Kapiteltrenner mit großer Ziffer',
    statement: 'Eine Kernaussage, Pointe auf Klick',
    bullets: 'Nummerierte Punkte, einer pro Klick',
    cards: '2–6 Karten mit Icon, Titel, Text',
    process: 'Schritte als Ablauf, optional als Kreislauf',
    timeline: 'Meilensteine auf einem Zeitstrahl',
    stats: 'Große Zahlen, die hochzählen',
    compare: 'Vorher / nachher, zwei Spalten',
    media: 'Bild (auch Browser/Phone) plus Text',
    fullbleed: 'Foto über die ganze Folie',
    quote: 'Zitat mit Person',
    chart: 'Animierte Balken mit Werten',
    orbit: 'Kern mit Stationen im Kreis',
    code: 'Code- oder Prompt-Fenster',
    people: 'Team-Karten mit Avatar',
    agenda: 'Ablauf der Session',
    closing: 'Danke, Kontakt, QR-Code',
    custom: 'Freie Gestaltung mit Kit-Bausteinen',
    columns: 'Animierte Säulen mit Zielwert',
    line: 'Verlauf über Zeit, mehrere Reihen',
    donut: 'Anteile am Ganzen',
    matrix: 'Vier Quadranten mit Positionen',
    funnel: 'Stufen mit Conversion-Raten',
    journey: 'Phasen mit Stimmungskurve',
    roadmap: 'Vorhaben auf Zeitachse in Spuren',
    table: 'Merkmale im Vergleich, Favorit markiert',
    text: 'Längerer Text mit Fakten oder Zitat',
    summary: 'Kernpunkte, KPIs und Empfehlung',
    swot: 'Stärken, Schwächen, Chancen, Risiken',
    pyramid: 'Ebenen, die aufeinander aufbauen',
    kpi: 'Kennzahlen-Kacheln mit Trend',
    options: 'Varianten zur Entscheidung',
    rings: 'Zielerreichung als Ringe',
    progress: 'Status je Arbeitspaket mit Balken und Ampel',
    cycle: 'Kreislauf mit Pfeilen',
    venn: 'Schnittmenge aus zwei oder drei Bereichen',
    tree: 'Hierarchie: ein Kern, mehrere Äste',
    icongrid: 'Raster aus Icons, Funktionen, Logos',
    waterfall: 'Brücke von Ausgangs- zu Endwert',
    versus: 'Zwei Zahlen oder Optionen gegenüber',
    stairs: 'Stufenmodell mit „Wir sind hier“',
    checklist: 'Aufgaben mit Status und Fortschritt',
    prose: 'Reiner Text: ein-, zwei- oder dreispaltig, mit oder ohne Headline',
    textcols: '2–4 Textspalten oder nummerierte Absätze',
    bigtext: 'Ein Absatz in großer Schrift, Schlüsselwörter hervorgehoben',
    qa: 'Fragen und Antworten oder Begriffe mit Erklärung',
    letter: 'Brief, Vorwort oder Editorial mit Unterschrift',
    hub: 'Headline neben einem Kern mit 2–4 Bausteinen',
    phases: 'Phasen mit Icons und Pfeilen, „Wir sind hier“, Querschnitts-Band',
    pipeline: 'Listen, die zu einem hervorgehobenen Ergebnis führen',
    insight: 'Nutzerstimme, Entscheidung und Screen-Mockup',
    timer: 'Uhr, die beim Präsentieren herunterzählt, mit Aufgabe',
    poll: 'Antworten, auf die man beim Präsentieren Stimmen klickt',
    stickies: 'Zettelwand, frei oder in Spalten, Zettel lassen sich ziehen',
    kanban: 'Karten in 2–5 Spalten, beim Präsentieren verschiebbar',
    quiz: 'Frage mit 2–6 Antworten, Klick löst auf',
    wheel: 'Rad mit Namen oder Fragen, ein Klick dreht',
    scale: 'Regler zwischen zwei Polen, beim Präsentieren verschiebbar',
    iceberg: 'Sichtbares über, Verborgenes unter der Wasserlinie',
    curve: '4–7 Stationen auf einer Kurve durch das Tal',
    bridge: 'Vom Ufer heute zum Ziel, getragen von 2–5 Pfeilern',
    summit: 'Berg mit 3–7 Lagern und Fahne am Gipfel',
    horizons: 'Drei Zeithorizonte als wachsende Wellen',
    circles: '3–5 Kreise ineinander, vom Kern nach außen',
    house: 'Dach, 2–5 Säulen und Fundament',
    honeycomb: '3–11 Waben mit Symbol und Wort',
    mindmap: 'Thema in der Mitte mit 3–8 Ästen',
    fishbone: '4 oder 6 Ursachen führen zu einem Problem',
    swimlane: 'Ablauf über 2–5 Bereiche, Schritt für Schritt',
    modelcanvas: 'Geschäftsmodell mit 9 Feldern oder 4–8 freie Felder',
    riskmap: '2–8 Risiken auf einem Feld aus 5 × 5',
    stacked: '2–7 Balken aus 2–6 Teilen',
    bubble: '3–9 Blasen nach zwei Achsen und Größe',
    radar: '1–3 Profile auf 3–8 Achsen',
    gauge: '1–3 Halbkreise mit Zielmarke',
    sankey: 'Mengen, die von links nach rechts fließen',
    treemap: '3–10 Flächen nach Größe',
    slope: '2–6 Werte zu zwei Zeitpunkten',
    pictogram: '„7 von 10“ als Reihe von Symbolen',
    heatmap: 'Raster aus Werten, je mehr, desto kräftiger',
    calendar: 'Ein Monat mit bis zu 10 Terminen',
    gallery: '2–6 Bilder als Wand',
    reveal: 'Zwei Bilder mit einem Regler dazwischen',
    chat: '2–6 Nachrichten als Gespräch',
    words: '6–18 Wörter nach Gewicht',
    myths: '2–4 Irrtümer mit Auflösung',
    equation: '2–4 Zutaten und ihr Ergebnis',
    press: 'Titelseite, die das Ziel als Meldung erzählt',
    sequence: '3–5 Bildkacheln mit Pfeilen: Person, Skizze, Screen, Phone',
    kit: 'Gemeinsame Bausteine links, Produkte rechts',
    areas: 'Nummerierte Felder mit Name und einem Satz',
    device: 'Text neben Phone oder Browser mit Mock-Screen',
    persona: 'Persona-Karte mit Zielen, Hürden, Bedürfnissen',
    mockup: 'Screenshots in MacBook, Tablet und Phone, schweben sanft',
  },
  en: {
    title: 'Opener with big headline, chips and visual',
    chapter: 'Chapter divider with a big numeral',
    statement: 'One key message, punchline on click',
    bullets: 'Numbered points, one per click',
    cards: '2–6 cards with icon, title, text',
    process: 'Steps as a flow, optionally a loop',
    timeline: 'Milestones on a timeline',
    stats: 'Big numbers that count up',
    compare: 'Before / after, two columns',
    media: 'Image (browser/phone frame) plus text',
    fullbleed: 'Photo across the whole slide',
    quote: 'Quote with a person',
    chart: 'Animated bars with values',
    orbit: 'Core with stations on a ring',
    code: 'Code or prompt window',
    people: 'Team cards with avatars',
    agenda: 'Running order of the session',
    closing: 'Thank you, contact, QR code',
    custom: 'Free design with kit components',
    columns: 'Animated columns with a target',
    line: 'Trend over time, several series',
    donut: 'Shares of a whole',
    matrix: 'Four quadrants with positions',
    funnel: 'Stages with conversion rates',
    journey: 'Stages with an emotion curve',
    roadmap: 'Initiatives on a timeline in lanes',
    table: 'Feature comparison, favourite marked',
    text: 'Longer text with facts or a quote',
    summary: 'Key points, KPIs and recommendation',
    swot: 'Strengths, weaknesses, opportunities, threats',
    pyramid: 'Layers that build on each other',
    kpi: 'KPI tiles with trends',
    options: 'Variants to decide between',
    rings: 'Target achievement as rings',
    progress: 'Status per workstream with bar and traffic light',
    cycle: 'Cycle with arrows',
    venn: 'Overlap of two or three areas',
    tree: 'Hierarchy: one core, several branches',
    icongrid: 'Grid of icons, features, logos',
    waterfall: 'Bridge from start to end value',
    versus: 'Two numbers or options face to face',
    stairs: 'Maturity steps with “we are here”',
    checklist: 'Tasks with status and progress',
    prose: 'Pure text: one, two or three columns, with or without headline',
    textcols: '2–4 text columns or numbered paragraphs',
    bigtext: 'One paragraph in big type, key words highlighted',
    qa: 'Questions and answers or terms with explanations',
    letter: 'Letter, foreword or editorial with signature',
    hub: 'Headline beside a core with 2–4 parts',
    phases: 'Phases with icons and arrows, “we are here”, cross-cutting band',
    pipeline: 'Lists that lead to one highlighted result',
    insight: 'User voice, decision and screen mock-up',
    sequence: '3–5 picture tiles with arrows: person, sketch, screen, phone',
    press: 'Front page that tells the goal as news',
    equation: '2–4 ingredients and their result',
    myths: '2–4 misconceptions and what is true',
    words: '6–18 words by weight',
    chat: '2–6 messages as a conversation',
    reveal: 'Two pictures with a slider between them',
    gallery: '2–6 pictures as a wall',
    calendar: 'One month with up to 10 events',
    heatmap: 'Grid of values, the higher the stronger',
    pictogram: '“7 out of 10” as a row of symbols',
    slope: '2–6 values at two points in time',
    treemap: '3–10 areas by size',
    sankey: 'Quantities that flow from left to right',
    gauge: '1–3 half circles with a target mark',
    radar: '1–3 profiles on 3–8 axes',
    bubble: '3–9 bubbles by two axes and size',
    stacked: '2–7 bars made of 2–6 parts',
    riskmap: '2–8 risks on a 5 × 5 field',
    modelcanvas: 'Business model with 9 fields or 4–8 free fields',
    swimlane: 'Process across 2–5 areas, step by step',
    fishbone: '4 or 6 causes lead to one problem',
    mindmap: 'Topic in the middle with 3–8 branches',
    honeycomb: '3–11 cells with a symbol and a word',
    house: 'Roof, 2–5 pillars and foundation',
    circles: '3–5 circles inside each other, from the core outwards',
    horizons: 'Three time horizons as growing waves',
    summit: 'Mountain with 3–7 camps and a flag on the peak',
    bridge: 'From today to the goal, carried by 2–5 pillars',
    curve: '4–7 stations on a curve through the valley',
    iceberg: 'What shows above and what lies below the waterline',
    scale: 'Sliders between two poles that can be moved while presenting',
    wheel: 'Wheel with names or questions, a click spins it',
    quiz: 'Question with 2–6 answers, a click reveals the solution',
    kanban: 'Cards in 2–5 columns that can be moved while presenting',
    stickies: 'Wall of notes, free or in columns, notes can be dragged',
    poll: 'Answers that collect votes by clicking while presenting',
    timer: 'Clock that counts down while presenting, with the task',
    kit: 'Shared building blocks left, products right',
    areas: 'Numbered fields with a name and one sentence',
    device: 'Text beside a phone or browser with a mock screen',
    persona: 'Persona card with goals, hurdles, needs',
    mockup: 'Screenshots in a MacBook, tablet and phone, floating gently',
  },
};

/* Paths: "items.2.title"; a "|n" suffix addresses the n-th entry of a pipe list ("labels|2"). */
function getPath(obj, path) {
  const [base, cell] = path.split('|');
  const value = base.split('.').reduce((node, key) => (node == null ? undefined : node[key]), obj);
  return cell === undefined ? value : String(value ?? '').split(/\s*\|\s*/)[Number(cell)];
}

function setPath(obj, path, value) {
  const [base, cell] = path.split('|');
  if (cell !== undefined) {
    const parts = String(getPath(obj, base) ?? '').split(/\s*\|\s*/);
    parts[Number(cell)] = String(value).replace(/\|/g, '/').trim() || '–';
    setPath(obj, base, parts.join(' | '));
    return;
  }
  const keys = base.split('.');
  let node = obj;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const key = keys[i];
    if (node[key] == null) node[key] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    else if (typeof node[key] === 'string' && !Array.isArray(node)) node[key] = { title: node[key] };
    else if (Array.isArray(node) && typeof node[key] === 'string' && i < keys.length - 1) node[key] = { title: node[key] };
    node = node[key];
  }
  const last = keys[keys.length - 1];
  if (value === '' && !Array.isArray(node)) delete node[last];
  else node[last] = value;
}

/** Text fields in the active language: reads fall back to the base text, writes go to the translation. */
function getText(obj, path) {
  return getPath(obj, langPath(path)) ?? getPath(obj, path);
}

function setText(obj, path, value) {
  const target = langPath(path);
  if (target !== path) {
    // First edit in a language starts from the base text (for lists: the whole base list).
    const keys = target.split('|')[0].split('.');
    const depth = keys.findIndex(key => key.includes('@')) + 1;
    const root = keys.slice(0, depth).join('.');
    const from = path.split('|')[0].split('.').slice(0, depth).join('.');
    if (getPath(obj, root) === undefined && getPath(obj, from) !== undefined) setPath(obj, root, structuredClone(getPath(obj, from)));
  }
  setPath(obj, target, value);
}

/** Removes a field in every language. */
function clearField(obj, path) {
  setPath(obj, path, '');
  if (path.includes('|')) return;
  for (const code of LANG.list) if (code !== LANG.base) setPath(obj, `${path}@${code}`, '');
}

/* History, dirty state, drafts ---------------------------------------------------------------- */
function snapshot() {
  return JSON.stringify({ meta: DECK.meta, slides: DECK.slides, index: S.index });
}

function pushUndo() {
  HISTORY.past.push(snapshot());
  if (HISTORY.past.length > 100) HISTORY.past.shift();
  HISTORY.future = [];
}

function restoreSnapshot(text) {
  const data = JSON.parse(text);
  setDeck({ meta: data.meta, slides: data.slides });
  show(clamp(data.index, 0, DECK.slides.length - 1), 0, false);
  markDirty();
}

function undo() {
  if (!HISTORY.past.length) return;
  commitActiveEdit(true);
  HISTORY.future.push(snapshot());
  restoreSnapshot(HISTORY.past.pop());
}

function redo() {
  if (!HISTORY.future.length) return;
  commitActiveEdit(true);
  HISTORY.past.push(snapshot());
  restoreSnapshot(HISTORY.future.pop());
}

// Copies of one offline file share their id, so the file path keeps their drafts apart.
const draftKey = () => `kn-draft-${DOC.id}${location.protocol === 'file:' ? `@${location.pathname}` : ''}`;

const saveDraft = debounce(() => {
  if (collabOn()) return;
  const script = serializeDeck(DECK);
  try {
    STORE.setItem(draftKey(), JSON.stringify({ time: Date.now(), script, assets: usedAssets() }));
  } catch {
    try {
      STORE.setItem(draftKey(), JSON.stringify({ time: Date.now(), script }));
    } catch {
      /* storage full or blocked: the file itself still saves */
    }
  }
}, 700);

function clearDraft() {
  try {
    STORE.removeItem(draftKey());
  } catch {
    /* ignore */
  }
}

function markDirty() {
  S.dirty = true;
  SERVER.version = (SERVER.version || 0) + 1;
  saveDraft();
  scheduleAutosave();
  studioSync(true);
  hostDirty();
}

function checkDraft() {
  if (collabOn()) return false;
  let draft = null;
  try {
    draft = JSON.parse(STORE.getItem(draftKey()) || 'null');
  } catch {
    draft = null;
  }
  if (!draft || !draft.script) return false;
  if (draft.time <= DOC.saved || draft.script === serializeDeck(DECK)) {
    clearDraft();
    return false;
  }
  const time = new Date(draft.time).toLocaleString(UI_LANG === 'en' ? 'en-GB' : 'de-DE', { dateStyle: 'short', timeStyle: 'short' });
  document.body.insertAdjacentHTML('beforeend', `<div class="kn-banner" role="alert">${icon('history')}<span>${esc(L('draft.found', { time }))}</span><button type="button" class="kn-btn is-primary" data-draft="restore">${esc(L('draft.restore'))}</button><button type="button" class="kn-btn" data-draft="discard">${esc(L('draft.discard'))}</button></div>`);
  const banner = $('.kn-banner');
  banner.addEventListener('click', event => {
    const button = event.target.closest('[data-draft]');
    if (!button) return;
    if (button.dataset.draft === 'restore') {
      pushUndo();
      Object.assign(DECK.assets, cleanAssets(draft.assets));
      const parsed = parseDeck(draft.script);
      setDeck(parsed);
      S.dirty = true;
      show(clamp(S.index, 0, DECK.slides.length - 1), 0, false);
    } else clearDraft();
    banner.remove();
  });
  return true;
}

function usedAssets() {
  const text = serializeDeck(DECK);
  const used = {};
  for (const match of text.matchAll(/asset:([A-Za-z0-9_-]+)/g)) if (DECK.assets[match[1]]) used[match[1]] = DECK.assets[match[1]];
  return used;
}

/* Edit mode ------------------------------------------------------------------------------------ */
function setEdit(on) {
  if (on && HOST.readonly) return;
  if (on === S.edit) return;
  closeMenu();
  commitActiveEdit();
  if (on && AUTO.on) setAuto(false, false);
  S.edit = on;
  UI.root.classList.toggle('is-editing', on);
  UI.canvas.classList.toggle('kn-static', on);
  $('[data-act="edit"]', UI.controls).setAttribute('aria-pressed', String(on));
  if (on) buildEditUi();
  else {
    clearSelection();
    UI.root.classList.remove('is-advanced');
    $('.kn-toolbar')?.remove();
    $('.kn-notes-drawer')?.remove();
    $('.kn-insp')?.remove();
    currentEl()?.remove();
  }
  show(S.index, 0, !on);
  if (HOST.on) hostMoved();
}

function buildEditUi() {
  const tool = (t, iconName, label, extra = '') => `<button type="button" class="kn-tool${extra}" data-t="${t}" title="${esc(label)}" aria-label="${esc(label)}">${icon(iconName)}</button>`;
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="kn-toolbar" role="toolbar">
  ${serverMode() && !HOST.on ? `<div class="kn-tool-group"><button type="button" class="kn-tool is-label kn-tool-home" data-t="home" title="${esc(L(collabOn() ? 'collab.workspace.title' : 'home.title'))}">${icon('home')}<span>${esc(L(collabOn() ? 'collab.workspace' : 'home.btn'))}</span></button></div>` : `<div class="kn-tool-group is-badge"><span class="kn-tool-badge">${icon('edit')}${esc(L('t.editing'))}</span></div>`}
  <div class="kn-tool-group kn-tool-mode" role="radiogroup"><button type="button" class="kn-tool is-label" data-t="simple" role="radio">${esc(L('mode.simple'))}</button><button type="button" class="kn-tool is-label" data-t="advanced" role="radio">${esc(L('mode.advanced'))}</button></div>
  <div class="kn-tool-group kn-tool-sel"><span class="kn-tool-sel-label"></span>${tool('selParent', 'arrowUp', L('sel.parent'))}${tool('selSmaller', 'remove', L('sel.smaller'))}${tool('selBigger', 'add', L('sel.bigger'))}${tool('selReset', 'replay', L('sel.reset'))}${tool('selDup', 'copy', L('sel.dup'))}${tool('selGroup', 'layers', L('sel.group'))}${tool('selUngroup', 'apps', L('sel.ungroup'))}${tool('selDel', 'delete', L('sel.delete'), ' is-danger')}</div>
  <div class="kn-tool-group kn-tool-unhide"><button type="button" class="kn-tool is-label" data-t="unhide">${icon('eye')}<span class="kn-tool-unhide-label"></span></button></div>
  <div class="kn-tool-group">${tool('prev', 'chevronLeft', L('prev'))}<span class="kn-tool-count"></span>${tool('next', 'chevronRight', L('next'))}</div>
  <div class="kn-tool-group"><button type="button" class="kn-tool is-label" data-t="layout" title="${esc(L('t.layout'))}">${icon('dashboard')}<span class="kn-tool-layout"></span>${icon('expand')}</button><button type="button" class="kn-tool is-label is-accent" data-t="add" title="${esc(L('t.add'))}">${icon('add')}<span>${esc(L('lib.slide'))}</span></button><button type="button" class="kn-tool is-label is-accent" data-t="elements" title="${esc(L('lib.elements'))}">${icon('layers')}<span>${esc(L('lib.element'))}</span></button>${tool('dup', 'copy', L('t.duplicate'))}${tool('up', 'arrowBack', L('t.up'))}${tool('down', 'arrowForward', L('t.down'))}${tool('del', 'delete', L('t.delete'))}</div>
  ${drawToolbarHTML()}
  <div class="kn-tool-group"><button type="button" class="kn-tool is-label" data-t="build" title="${esc(L('t.build'))}">${icon('motion')}<span class="kn-tool-build"></span></button><button type="button" class="kn-tool kn-tool-timer" data-t="timing" title="${esc(L('t.timing'))}" aria-label="${esc(L('t.timing'))}">${icon('clock')}<span class="kn-tool-timing"></span></button>${tool('mode', 'contrast', L('t.mode'))}<button type="button" class="kn-tool is-label kn-tool-data" data-t="data" title="${esc(L('t.data'))}">${icon('grid')}<span>${esc(L('t.data'))}</span></button></div>
  <div class="kn-tool-group">${tool('overview', 'grid', L('overview'))}${tool('notes', 'notes', L('t.notes'))}${tool('check', 'checkCircle', L('t.check'))}${tool('undo', 'undo', L('t.undo'))}${tool('redo', 'redo', L('t.redo'))}</div>
  <div class="kn-tool-group"><button type="button" class="kn-tool is-label kn-tool-link" data-t="copylink" hidden title="${esc(L(collabOn() ? 'collab.invite.title' : 't.link'))}">${icon(collabOn() ? 'people' : 'link')}<span>${esc(L(collabOn() ? 'collab.invite' : 't.linkshort'))}</span></button><span class="kn-save-state" hidden></span><button type="button" class="kn-tool is-label kn-tool-save" data-t="save" title="${esc(L('save.choose'))}" aria-haspopup="menu">${icon('save')}<span>${esc(L('m.save'))}</span>${icon('expand')}</button>${tool('download', 'download', L('m.download'))}<button type="button" class="kn-tool is-label is-primary" data-t="done">${icon('check')}<span>${esc(L('t.done'))}</span></button></div>
</div>
<aside class="kn-insp" data-ui hidden></aside>
<div class="kn-notes-drawer"><header><strong>${icon('notes')}${esc(L('notes.title'))}</strong><span class="kn-notes-slide"></span><span class="kn-notes-hint">${esc(L('t.hint'))}</span></header><textarea class="kn-notes-text" spellcheck="true" placeholder="${esc(L('notes.ph'))}"></textarea></div>`,
  );
  $('.kn-toolbar').addEventListener('click', event => {
    const button = event.target.closest('[data-t]');
    if (button) TOOLS[button.dataset.t]?.();
  });
  setupDrawTools($('.kn-toolbar'));
  setupInspector($('.kn-insp'));
  const notes = $('.kn-notes-drawer textarea');
  notes.addEventListener('focus', () => {
    commitActiveEdit();
    pushUndo();
  });
  notes.addEventListener('input', () => {
    const value = notes.value;
    setNotes(DECK.slides[S.index], value);
    markDirty();
    if (P.win && !P.win.closed) {
      const pn = P.win.document.querySelector('.kp-notes-text');
      if (pn && P.win.document.activeElement !== pn) pn.value = value;
    }
  });
  UI.root.classList.toggle('notes-closed', S.notesClosed === true);
  UI.root.classList.toggle('is-advanced', ADV.mode === 'advanced');
}

const TOOLS = {
  prev: () => prev(),
  next: () => next(),
  layout: () => openLayoutPicker('change'),
  add: () => openLibrary('slides'),
  elements: () => openLibrary('elements'),
  data: () => openDataEditor(),
  timing: () => openAutoSettings(),
  mode: () => openModeDialog(),
  check: () => openLayoutCheck(),
  download: () => saveFile('download'),
  copylink: () => (collabOn() ? openInvite() : copyEditLink()),
  home: () => (collabOn() ? goWorkspace() : openHomeDialog()),
  dup: () => {
    commitActiveEdit();
    pushUndo();
    const copy = withUid(JSON.parse(JSON.stringify(DECK.slides[S.index])));
    delete copy.id;
    ensureSlideId(copy);
    DECK.slides.splice(S.index + 1, 0, copy);
    markDirty();
    show(S.index + 1, 0, false);
  },
  up: () => moveSlide(-1),
  down: () => moveSlide(1),
  del: () => {
    if (!window.confirm(L('confirm.delete'))) return;
    commitActiveEdit(true);
    pushUndo();
    DECK.slides.splice(S.index, 1);
    if (!DECK.slides.length) DECK.slides.push(withUid({ layout: 'title', ...LAYOUTS.title.sample() }));
    markDirty();
    show(Math.min(S.index, DECK.slides.length - 1), 0, false);
  },
  build: () => {
    commitActiveEdit();
    pushUndo();
    const slide = DECK.slides[S.index];
    const def = LAYOUTS[slide.layout].mode;
    const mode = slide.build === 'all' || slide.build === 'step' ? slide.build : def;
    const nextMode = mode === 'step' ? 'all' : 'step';
    if (nextMode === def) delete slide.build;
    else slide.build = nextMode;
    markDirty();
    show(S.index, 0, false);
  },
  overview: () => openOverview(),
  notes: () => {
    S.notesClosed = !S.notesClosed;
    UI.root.classList.toggle('notes-closed', S.notesClosed);
  },
  undo: () => undo(),
  redo: () => redo(),
  save: () => (serverMode() ? saveFile() : openSaveMenu()),
  done: () => setEdit(false),
  simple: () => setEditMode('simple'),
  advanced: () => setEditMode('advanced'),
  selParent: () => selectParent(),
  selSmaller: () => nudgeSelection(0, 0, 1 / 1.05),
  selBigger: () => nudgeSelection(0, 0, 1.05),
  selReset: () => resetSelection(),
  selDup: () => duplicateSelection(),
  selDel: () => (multiActive() ? deleteMulti() : deleteSelection()),
  selGroup: () => groupSelection(),
  selUngroup: () => ungroupSelection(),
  unhide: () => unhideAll(),
};

function moveSlide(delta) {
  moveSlideTo(S.index, S.index + delta);
}

