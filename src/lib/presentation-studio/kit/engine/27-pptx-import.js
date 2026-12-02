/* PowerPoint import: read a .pptx in the browser (ZIP + XML) including positions, font sizes, shapes, pictures,
   tables, charts and SmartArt; understand each slide (title, lists, repeated boxes, numbers, dates, people, columns),
   rank our layouts for it with a reason, and build the slide in our style. The user picks slides and can change
   every mapping; nothing leaves the computer. */
const PPT_NS = {
  p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  c: 'http://schemas.openxmlformats.org/drawingml/2006/chart',
  dgm: 'http://schemas.openxmlformats.org/drawingml/2006/diagram',
  mc: 'http://schemas.openxmlformats.org/markup-compatibility/2006',
};
const PPT_TARGETS = ['title', 'chapter', 'agenda', 'statement', 'quote', 'bullets', 'cards', 'icongrid', 'checklist', 'process', 'cycle', 'timeline', 'stairs', 'stats', 'kpi', 'rings', 'versus', 'progress', 'compare', 'swot', 'matrix', 'pyramid', 'funnel', 'tree', 'venn', 'options', 'summary', 'table', 'columns', 'chart', 'line', 'donut', 'people', 'media', 'fullbleed', 'text', 'prose', 'textcols', 'bigtext', 'qa', 'closing'];
const PPT_ICONS = ['target', 'idea', 'shield', 'chart', 'team', 'rocket', 'doc', 'speed', 'globe', 'verified', 'hub', 'check'];
const PPT_LIMITS = { entry: 60e6, total: 400e6, images: 60 };
const PPT_SOURCE_LAYOUTS = new Set(['stats', 'kpi', 'rings', 'versus', 'progress', 'funnel', 'columns', 'chart', 'line', 'donut', 'bigtext']);

/** Minimal ZIP reader (stored and deflated entries) on top of DecompressionStream. */
function readZip(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('no zip');
  const entries = new Map();
  const count = view.getUint16(eocd + 10, true);
  let ptr = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  for (let n = 0; n < count && n < 5000 && ptr + 46 <= bytes.length; n += 1) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const nameLength = view.getUint16(ptr + 28, true);
    entries.set(decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLength)), { method: view.getUint16(ptr + 10, true), csize: view.getUint32(ptr + 20, true), size: view.getUint32(ptr + 24, true), local: view.getUint32(ptr + 42, true) });
    ptr += 46 + nameLength + view.getUint16(ptr + 30, true) + view.getUint16(ptr + 32, true);
  }
  let total = 0;
  const data = async name => {
    const entry = entries.get(name);
    if (!entry) return null;
    total += entry.size;
    if (entry.size > PPT_LIMITS.entry || total > PPT_LIMITS.total) throw new Error('too large');
    const start = entry.local + 30 + view.getUint16(entry.local + 26, true) + view.getUint16(entry.local + 28, true);
    const raw = bytes.subarray(start, start + entry.csize);
    if (entry.method === 0) return raw;
    if (entry.method !== 8) return null;
    return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  };
  return {
    has: name => entries.has(name),
    names: () => Array.from(entries.keys()),
    bytes: data,
    text: async name => {
      const raw = await data(name);
      return raw ? decoder.decode(raw) : null;
    },
    blob: async (name, type) => {
      const raw = await data(name);
      return raw ? new Blob([raw], { type }) : null;
    },
  };
}

/* XML helpers ------------------------------------------------------------------------------------- */
const pptXml = text => (text ? new DOMParser().parseFromString(text, 'application/xml') : null);
const pptAll = (node, ns, tag) => (node ? Array.from(node.getElementsByTagNameNS(PPT_NS[ns], tag)) : []);
const pptOne = (node, ns, tag) => pptAll(node, ns, tag)[0] || null;
const pptKids = (node, ns, tag) => (node ? Array.from(node.children).filter(el => el.namespaceURI === PPT_NS[ns] && el.localName === tag) : []);
const pptKid = (node, ns, tag) => pptKids(node, ns, tag)[0] || null;

function pptPath(base, target) {
  if (target.startsWith('/')) return target.slice(1);
  const parts = base.split('/').slice(0, -1);
  for (const part of target.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return parts.join('/');
}

async function pptRels(zip, part) {
  const doc = pptXml(await zip.text(part.replace(/([^/]+)$/, '_rels/$1.rels')));
  const map = new Map();
  if (!doc) return map;
  for (const rel of Array.from(doc.getElementsByTagName('Relationship'))) {
    if (rel.getAttribute('TargetMode') === 'External') continue;
    map.set(rel.getAttribute('Id'), { target: pptPath(part, rel.getAttribute('Target')), type: rel.getAttribute('Type') || '' });
  }
  return map;
}

/** Font size (pt) and bold per list level from a list style (lvl1pPr … lvl9pPr). */
function pptLevels(node) {
  const levels = [];
  for (let i = 1; node && i <= 9; i += 1) {
    const rPr = pptKid(pptKid(node, 'a', `lvl${i}pPr`), 'a', 'defRPr');
    if (rPr) levels[i - 1] = { size: Number(rPr.getAttribute('sz') || 0) / 100, bold: rPr.hasAttribute('b') ? rPr.getAttribute('b') === '1' : undefined };
  }
  return levels;
}

/** Most specific list style first; missing values fall through to the next one. */
function pptMergeLevels(...lists) {
  return Array.from({ length: 9 }, (_, i) => ({ size: lists.map(list => list?.[i]?.size).find(Boolean) || 0, bold: lists.map(list => list?.[i]?.bold).find(value => value !== undefined) === true }));
}

/** Paragraphs with level, bullet kind, font size (pt, inherited when not set on the run), bold and field type.
 *  A line break that also switches the style (bold heading, then normal text) splits the paragraph. */
function pptParas(txBody, base = []) {
  if (!txBody) return [];
  const fit = pptKid(pptKid(txBody, 'a', 'bodyPr'), 'a', 'normAutofit');
  const scale = Number(fit?.getAttribute('fontScale') || 100000) / 100000;
  const levels = pptMergeLevels(pptLevels(pptKid(txBody, 'a', 'lstStyle')), base);
  return pptKids(txBody, 'a', 'p')
    .flatMap(p => {
      const pPr = pptKid(p, 'a', 'pPr');
      const level = Number(pPr?.getAttribute('lvl') || 0);
      const def = levels[level] || levels[0];
      const bullet = pptKid(pPr, 'a', 'buAutoNum') ? 'num' : pptKid(pPr, 'a', 'buChar') ? 'char' : pptKid(pPr, 'a', 'buNone') ? 'none' : '';
      const lines = [{ text: '', size: 0, boldChars: 0, field: '' }];
      for (const el of Array.from(p.children)) {
        const seg = lines[lines.length - 1];
        if (el.localName === 'r' || el.localName === 'fld') {
          const run = pptKid(el, 'a', 't')?.textContent || '';
          seg.text += run;
          const rPr = pptKid(el, 'a', 'rPr');
          if (run.trim()) seg.size = Math.max(seg.size, Number(rPr?.getAttribute('sz') || 0) / 100 || def.size);
          if (rPr?.hasAttribute('b') ? rPr.getAttribute('b') === '1' : def.bold) seg.boldChars += run.replace(/\s/g, '').length;
          if (el.localName === 'fld') seg.field = el.getAttribute('type') || 'field';
        } else if (el.localName === 'br') lines.push({ text: '', size: 0, boldChars: 0, field: '' });
      }
      const para = seg => {
        const clean = seg.text.replace(/\s+/g, ' ').trim();
        const size = seg.size || Number(pptKid(p, 'a', 'endParaRPr')?.getAttribute('sz') || 0) / 100 || def.size;
        return { text: clean, level, size: Math.round(size * scale * 10) / 10, bold: Boolean(clean) && seg.boldChars >= clean.replace(/\s/g, '').length * 0.6, bullet, field: seg.field };
      };
      const parts = lines.filter(seg => seg.text.trim()).map(para);
      const mixed = parts.length > 1 && parts.some(part => part.bold !== parts[0].bold || Math.abs(part.size - parts[0].size) > 1);
      if (mixed) return parts;
      const all = lines.reduce((sum, seg) => ({ text: `${sum.text} ${seg.text}`, size: Math.max(sum.size, seg.size), boldChars: sum.boldChars + seg.boldChars, field: sum.field || seg.field }), { text: '', size: 0, boldChars: 0, field: '' });
      return [para(all)];
    })
    .filter(p => p.text);
}

function pptBox(xfrm) {
  const off = pptKid(xfrm, 'a', 'off');
  const ext = pptKid(xfrm, 'a', 'ext');
  return off && ext ? { x: Number(off.getAttribute('x')), y: Number(off.getAttribute('y')), w: Number(ext.getAttribute('cx')), h: Number(ext.getAttribute('cy')) } : null;
}

const pptXfrmOf = node => (node.localName === 'graphicFrame' ? pptKid(node, 'p', 'xfrm') : pptKid(pptKid(node, 'p', node.localName === 'grpSp' ? 'grpSpPr' : 'spPr'), 'a', 'xfrm'));
/** Picture crop (a:srcRect, thousandths of a percent per side) as fractions; null when uncropped. */
function pptCrop(blipFill) {
  const rect = pptKid(blipFill, 'a', 'srcRect');
  if (!rect) return null;
  const side = name => Math.min(0.45, Math.max(0, Number(rect.getAttribute(name) || 0) / 100000));
  const crop = { l: side('l'), t: side('t'), r: side('r'), b: side('b') };
  return crop.l + crop.t + crop.r + crop.b > 0.005 ? crop : null;
}
const pptPlace = (t, b) => b && { x: t.ox + b.x * t.sx, y: t.oy + b.y * t.sy, w: b.w * t.sx, h: b.h * t.sy };

/** Placeholders of a layout or master: position and list style, keyed by idx and type. */
function pptPlaceholders(tree) {
  const map = new Map();
  for (const sp of pptAll(tree, 'p', 'sp')) {
    const node = pptOne(pptKid(sp, 'p', 'nvSpPr'), 'p', 'ph');
    if (!node) continue;
    const entry = { type: node.getAttribute('type') || 'body', box: pptBox(pptXfrmOf(sp)), levels: pptLevels(pptKid(pptKid(sp, 'p', 'txBody'), 'a', 'lstStyle')) };
    if (node.getAttribute('idx')) map.set(`idx:${node.getAttribute('idx')}`, entry);
    if (!map.has(`type:${entry.type}`)) map.set(`type:${entry.type}`, entry);
  }
  return map;
}

async function pptMaster(zip, path, cache) {
  if (cache.has(path)) return cache.get(path);
  const doc = pptXml(await zip.text(path));
  const styles = pptOne(doc, 'p', 'txStyles');
  const master = { ph: pptPlaceholders(pptOne(doc, 'p', 'spTree')), styles: { title: pptLevels(pptKid(styles, 'p', 'titleStyle')), body: pptLevels(pptKid(styles, 'p', 'bodyStyle')) } };
  cache.set(path, master);
  return master;
}

/** Layout placeholders merged with the master's, so slide placeholders inherit position and font sizes. */
async function pptLayout(zip, path, cache) {
  if (cache.has(path)) return cache.get(path);
  const doc = pptXml(await zip.text(path));
  const masterRel = [...(await pptRels(zip, path)).values()].find(rel => rel.type.endsWith('/slideMaster'));
  const master = masterRel ? await pptMaster(zip, masterRel.target, cache) : { ph: new Map(), styles: {} };
  const masterType = type => (type === 'ctrTitle' ? 'title' : ['subTitle', 'obj'].includes(type) ? 'body' : type);
  const ph = new Map(master.ph);
  for (const [key, entry] of pptPlaceholders(pptOne(doc, 'p', 'spTree'))) {
    const base = master.ph.get(`type:${masterType(entry.type)}`);
    ph.set(key, { type: entry.type, box: entry.box || base?.box || null, levels: pptMergeLevels(entry.levels, base?.levels) });
  }
  const layout = { type: doc?.documentElement.getAttribute('type') || '', name: pptOne(doc, 'p', 'cSld')?.getAttribute('name') || '', ph, styles: master.styles };
  cache.set(path, layout);
  return layout;
}

/** Chart data: type, orientation, categories, all series, title and percent formats. */
async function pptChart(zip, path) {
  const doc = pptXml(await zip.text(path));
  const plot = pptOne(doc, 'c', 'plotArea');
  const kind = plot && Array.from(plot.children).find(child => /Chart$/.test(child.localName));
  if (!kind) return null;
  const cache = node => {
    const pts = pptAll(node, 'c', 'pt').sort((a, b) => Number(a.getAttribute('idx')) - Number(b.getAttribute('idx')));
    return { values: pts.map(pt => pptOne(pt, 'c', 'v')?.textContent ?? ''), format: pptOne(node, 'c', 'formatCode')?.textContent || '' };
  };
  const series = pptAll(kind, 'c', 'ser').map(ser => {
    const tx = pptKid(ser, 'c', 'tx');
    const val = cache(pptKid(ser, 'c', 'val'));
    return { name: pptOne(tx, 'c', 'v')?.textContent || pptAll(tx, 'a', 't').map(t => t.textContent).join('') || '', categories: cache(pptKid(ser, 'c', 'cat')).values, values: val.values.map(Number), format: val.format };
  });
  if (!series.length) return null;
  const percent = /%/.test(series[0].format) && series.every(s => s.values.every(v => !Number.isFinite(v) || Math.abs(v) <= 1.5));
  if (percent) series.forEach(s => (s.values = s.values.map(v => Math.round(v * 1000) / 10)));
  const title = pptAll(pptOne(pptOne(doc, 'c', 'chart'), 'c', 'title'), 'a', 't').map(t => t.textContent).join('').trim();
  return { type: kind.localName.replace(/3D/, '').replace(/Chart$/, '').toLowerCase(), bar: pptOne(kind, 'c', 'barDir')?.getAttribute('val') === 'bar', categories: series[0].categories, series, title, unit: percent ? '%' : '' };
}

/** SmartArt: node tree from the data model plus a kind from the layout (process, cycle, hierarchy …). */
async function pptSmartArt(zip, frame, rels) {
  const ids = pptOne(frame, 'dgm', 'relIds');
  const dataRel = ids && rels.get(ids.getAttributeNS(PPT_NS.r, 'dm'));
  if (!dataRel) return null;
  const data = pptXml(await zip.text(dataRel.target));
  const points = new Map();
  for (const pt of pptAll(data, 'dgm', 'pt')) points.set(pt.getAttribute('modelId'), { type: pt.getAttribute('type') || 'node', text: pptParas(pptKid(pt, 'dgm', 't')).map(p => p.text).join(' ') });
  const links = pptAll(data, 'dgm', 'cxn')
    .filter(cxn => !cxn.getAttribute('type') || cxn.getAttribute('type') === 'parOf')
    .map(cxn => ({ src: cxn.getAttribute('srcId'), dest: cxn.getAttribute('destId'), ord: Number(cxn.getAttribute('srcOrd') || 0) }));
  const children = id => links.filter(link => link.src === id && points.get(link.dest)?.type === 'node').sort((a, b) => a.ord - b.ord).map(link => link.dest);
  const tree = id => ({ title: points.get(id)?.text || '', children: children(id).map(tree).filter(node => node.title || node.children.length) });
  const root = [...points].find(([, pt]) => pt.type === 'doc')?.[0];
  if (!root) return null;
  const loRel = rels.get(ids.getAttributeNS(PPT_NS.r, 'lo'));
  const lo = loRel ? pptXml(await zip.text(loRel.target)) : null;
  const layoutDef = lo?.documentElement;
  const id = `${layoutDef?.getAttribute('uniqueId') || ''} ${pptAll(lo, 'dgm', 'cat').map(cat => cat.getAttribute('type')).join(' ')}`.toLowerCase();
  const kind = /timeline/.test(id) ? 'timeline' : /pyramid/.test(id) ? 'pyramid' : /funnel/.test(id) ? 'funnel' : /venn/.test(id) ? 'venn' : /matrix/.test(id) ? 'matrix' : /hierarchy|orgchart|org chart/.test(id) ? 'hierarchy' : /cycle|radial|circle|gear/.test(id) ? 'cycle' : /process|chevron|arrow|flow|step/.test(id) ? 'process' : 'list';
  let items = tree(root).children;
  let core = '';
  if (items.length === 1 && items[0].children.length >= 2 && /cycle|hierarchy/.test(kind)) {
    core = items[0].title;
    items = items[0].children;
  }
  return { kind, core, items: items.filter(item => item.title) };
}

/* Reading a slide --------------------------------------------------------------------------------- */
/** Everything we can carry over from one slide, with positions normalised to 0…1 of the slide size. */
async function pptSlide(zip, path, index, ctx) {
  const doc = pptXml(await zip.text(path));
  const rels = await pptRels(zip, path);
  const layoutRel = [...rels.values()].find(rel => rel.type.endsWith('/slideLayout'));
  const layout = layoutRel ? await pptLayout(zip, layoutRel.target, ctx.layouts) : { type: '', name: '', ph: new Map(), styles: {} };
  const model = { index, first: index === 0, hidden: doc?.documentElement.getAttribute('show') === '0', layoutType: layout.type, layoutName: layout.name, title: '', subtitle: '', titleSize: 0, titleRect: null, blocks: [], shapes: [], pictures: [], table: null, chart: null, smart: null, notes: '' };
  const norm = b => b && { x: b.x / ctx.width, y: b.y / ctx.height, w: b.w / ctx.width, h: b.h / ctx.height };
  const pictureRefs = [];
  let depth = 0;
  const visit = async (parent, t) => {
    for (const node of Array.from(parent.children)) {
      const tag = node.localName;
      if (node.namespaceURI === PPT_NS.mc && tag === 'AlternateContent') {
        const branch = pptKid(node, 'mc', 'Fallback') || pptKid(node, 'mc', 'Choice');
        if (branch) await visit(branch, t);
        continue;
      }
      if (tag === 'grpSp') {
        const xfrm = pptXfrmOf(node);
        const box = pptBox(xfrm);
        const chOff = pptKid(xfrm, 'a', 'chOff');
        const chExt = pptKid(xfrm, 'a', 'chExt');
        if (box && chOff && chExt && Number(chExt.getAttribute('cx')) && Number(chExt.getAttribute('cy'))) {
          const sx = box.w / Number(chExt.getAttribute('cx'));
          const sy = box.h / Number(chExt.getAttribute('cy'));
          await visit(node, { ox: t.ox + t.sx * (box.x - Number(chOff.getAttribute('x')) * sx), oy: t.oy + t.sy * (box.y - Number(chOff.getAttribute('y')) * sy), sx: t.sx * sx, sy: t.sy * sy });
        } else await visit(node, t);
        continue;
      }
      const nv = node.firstElementChild;
      const cNvPr = pptOne(nv, 'p', 'cNvPr');
      const phNode = pptOne(nv, 'p', 'ph');
      const ph = phNode ? phNode.getAttribute('type') || 'body' : null;
      if (ph && ['dt', 'ftr', 'sldNum', 'hdr'].includes(ph)) continue;
      const phEntry = phNode ? layout.ph.get(`idx:${phNode.getAttribute('idx')}`) || layout.ph.get(`type:${ph}`) : null;
      const xfrm = pptXfrmOf(node);
      let rect = norm(pptPlace(t, pptBox(xfrm)));
      if (!rect && phEntry?.box) rect = norm(phEntry.box);
      rect = { ...(rect || { x: 0.1, y: 0.3, w: 0.8, h: 0.5 }), z: (depth += 1) };
      const spPr = pptKid(node, 'p', 'spPr');
      const style = pptKid(node, 'p', 'style');
      const geom = pptKid(spPr, 'a', 'prstGeom')?.getAttribute('prst') || (pptKid(spPr, 'a', 'custGeom') ? 'custom' : '');
      if (tag === 'sp') {
        const txBody = pptKid(node, 'p', 'txBody');
        const base = pptMergeLevels(phEntry?.levels, ph ? layout.styles[/title/i.test(ph) ? 'title' : 'body'] : ctx.defaults);
        const paras = pptParas(txBody, base);
        const alpha = pptOne(pptKid(spPr, 'a', 'solidFill'), 'a', 'alpha')?.getAttribute('val');
        rect.opaque = !alpha || Number(alpha) >= 60000;
        const filled = !pptKid(spPr, 'a', 'noFill') && Boolean(pptKid(spPr, 'a', 'solidFill') || pptKid(spPr, 'a', 'gradFill') || pptKid(spPr, 'a', 'pattFill') || Number(pptKid(style, 'a', 'fillRef')?.getAttribute('idx') || 0) > 0);
        const ln = pptKid(spPr, 'a', 'ln');
        const outlined = !pptKid(ln, 'a', 'noFill') && Boolean(pptKid(ln, 'a', 'solidFill') || pptKid(ln, 'a', 'gradFill') || Number(pptKid(style, 'a', 'lnRef')?.getAttribute('idx') || 0) > 0);
        if (pptKid(spPr, 'a', 'blipFill')) pictureRefs.push({ ...rect, rel: pptOne(spPr, 'a', 'blip')?.getAttributeNS(PPT_NS.r, 'embed'), crop: pptCrop(pptKid(spPr, 'a', 'blipFill')), alt: cNvPr?.getAttribute('descr') || '' });
        if (!paras.length) {
          model.shapes.push({ ...rect, geom, filled, outlined, line: /line|connector/i.test(geom) || rect.h < 0.006 || rect.w < 0.004, arrow: /arrow|chevron|homePlate/i.test(geom) });
          continue;
        }
        const text = paras.map(p => p.text).join(' ');
        if (!/[\p{L}\p{N}]/u.test(text)) {
          // Symbols only (big quote marks, „+“, →): decoration, an arrow at most.
          model.shapes.push({ ...rect, geom: 'glyph', filled: false, outlined: false, line: false, arrow: /[\u2190-\u21ff\u27a0-\u27bf\u25b6\u25b8\u25ba>»]/.test(text) });
          continue;
        }
        if ((ph === 'title' || ph === 'ctrTitle') && !model.title) {
          // A second, clearly smaller title line is a subtitle.
          const split = paras.length >= 2 && ((paras[1].size && paras[1].size < paras[0].size * 0.8) || (paras[0].bold && !paras[1].bold));
          model.title = split ? paras[0].text : text;
          if (split && !model.subtitle) model.subtitle = paras.slice(1).map(p => p.text).join(' ');
          model.titleSize = Math.max(...paras.map(p => p.size));
          model.titleRect = rect;
          if (ph === 'ctrTitle') model.ctrTitle = true;
          continue;
        }
        if (ph === 'subTitle' && !model.subtitle) {
          model.subtitle = text;
          continue;
        }
        // Designers stack identical text boxes for glow or shadow effects; one is enough.
        if (model.blocks.some(b => b.text === text && pptOverlapX(b, rect) > 0.6 && Math.abs(b.y - rect.y) < 0.03)) continue;
        const rot = (((Number(xfrm?.getAttribute('rot') || 0) / 60000) % 180) + 180) % 180;
        const vert = pptKid(txBody, 'a', 'bodyPr')?.getAttribute('vert');
        model.blocks.push({ ...rect, slide: index, paras, text, ph, geom, filled, outlined, turned: Math.abs(rot - 90) < 25 || Boolean(vert && vert !== 'horz'), name: cNvPr?.getAttribute('name') || '', size: Math.max(0, ...paras.map(p => p.size)), bold: paras.every(p => p.bold) });
      } else if (tag === 'cxnSp') {
        const ln = pptKid(spPr, 'a', 'ln');
        const arrow = [pptKid(ln, 'a', 'headEnd'), pptKid(ln, 'a', 'tailEnd')].some(end => end && end.getAttribute('type') && end.getAttribute('type') !== 'none');
        model.shapes.push({ ...rect, geom: geom || 'line', line: true, arrow });
      } else if (tag === 'pic') {
        pictureRefs.push({ ...rect, rel: pptOne(node, 'a', 'blip')?.getAttributeNS(PPT_NS.r, 'embed'), crop: pptCrop(pptKid(node, 'p', 'blipFill')), alt: cNvPr?.getAttribute('descr') || '' });
      } else if (tag === 'graphicFrame') {
        const table = pptOne(node, 'a', 'tbl');
        const chart = pptOne(node, 'c', 'chart');
        const uri = pptOne(node, 'a', 'graphicData')?.getAttribute('uri') || '';
        if (table && !model.table) {
          model.table = pptAll(table, 'a', 'tr').map(tr => pptKids(tr, 'a', 'tc').map(tc => (tc.getAttribute('hMerge') || tc.getAttribute('vMerge') ? '' : pptParas(pptKid(tc, 'a', 'txBody')).map(p => p.text).join(' / '))));
          model.tableRect = rect;
        } else if (chart && !model.chart) {
          const rel = rels.get(chart.getAttributeNS(PPT_NS.r, 'id'));
          if (rel) model.chart = await pptChart(zip, rel.target);
        } else if (/diagram/.test(uri) && !model.smart) model.smart = await pptSmartArt(zip, node, rels);
      }
    }
  };
  const tree = pptOne(doc, 'p', 'spTree');
  if (tree) await visit(tree, { ox: 0, oy: 0, sx: 1, sy: 1 });
  const covers = [...model.shapes.filter(s => s.filled && s.opaque && !s.line), ...pictureRefs.filter(pic => pic.w * pic.h < 0.85)];
  model.blocks.forEach(b => {
    b.occluded = covers.some(o => o.z > b.z && o.x <= b.x + 0.005 && o.y <= b.y + 0.005 && o.x + o.w >= b.x + b.w - 0.005 && o.y + o.h >= b.y + b.h - 0.005);
  });
  if (model.titleRect && covers.some(o => o.z > model.titleRect.z && o.x <= model.titleRect.x + 0.005 && o.y <= model.titleRect.y + 0.005 && o.x + o.w >= model.titleRect.x + model.titleRect.w - 0.005 && o.y + o.h >= model.titleRect.y + model.titleRect.h - 0.005)) {
    model.title = '';
    model.titleRect = null;
  }
  // Pictures: the larger ones get loaded (photos, screenshots, portraits); tiny icons and logos stay flags.
  for (const ref of pictureRefs.sort((a, b) => b.w * b.h - a.w * a.h)) {
    const rel = rels.get(ref.rel);
    const ext = rel ? (rel.target.match(/\.(png|jpe?g|gif|webp)$/i) || [])[1] : null;
    const picture = { x: ref.x, y: ref.y, w: ref.w, h: ref.h, alt: ref.alt, src: rel?.target || '', data: '' };
    if (ext && ref.w * ref.h >= 0.006 && ctx.images < PPT_LIMITS.images && model.pictures.filter(pic => pic.data).length < 8) {
      try {
        const blob = await zip.blob(rel.target, `image/${ext.toLowerCase().replace('jpg', 'jpeg')}`);
        if (blob) {
          picture.data = await imageToDataUrl(blob, ref.crop);
          ctx.images += 1;
        }
      } catch {
        /* unreadable image: kept as a flag */
      }
    }
    model.pictures.push(picture);
  }
  const notesRel = [...rels.values()].find(rel => rel.type.endsWith('/notesSlide'));
  if (notesRel) {
    const notes = pptXml(await zip.text(notesRel.target));
    model.notes = pptAll(notes, 'p', 'sp')
      .filter(sp => pptOne(pptOne(sp, 'p', 'nvSpPr'), 'p', 'ph')?.getAttribute('type') === 'body')
      .flatMap(sp => pptParas(pptKid(sp, 'p', 'txBody')).map(p => p.text))
      .join('\n');
  }
  return model;
}

async function parsePptx(buffer, progress = () => {}) {
  const zip = readZip(buffer);
  const presentation = 'ppt/presentation.xml';
  if (!zip.has(presentation)) throw new Error('no pptx');
  const doc = pptXml(await zip.text(presentation));
  const rels = await pptRels(zip, presentation);
  const size = pptOne(doc, 'p', 'sldSz');
  const ctx = { width: Number(size?.getAttribute('cx') || 12192000), height: Number(size?.getAttribute('cy') || 6858000), layouts: new Map(), images: 0, defaults: pptMergeLevels(pptLevels(pptOne(doc, 'p', 'defaultTextStyle')), Array(9).fill({ size: 18 })) };
  const order = pptAll(doc, 'p', 'sldId').map(node => rels.get(node.getAttributeNS(PPT_NS.r, 'id'))?.target).filter(Boolean);
  const slides = [];
  for (const [i, path] of order.slice(0, 120).entries()) {
    progress(i + 1, order.length);
    slides.push(await pptSlide(zip, path, i, ctx));
  }
  pptChrome(slides);
  slides.forEach(model => (model.A = pptAnalyze(model)));
  pptBuildUps(slides);
  // A deck that opens with a build-up: its last step is the real title slide.
  const opener = slides[0]?.buildOf;
  if (opener !== undefined) {
    slides[opener].first = true;
    slides[opener].A = pptAnalyze(slides[opener]);
  }
  // Untitled slides after a section slide (screenshots, pictures) take the section's name.
  let section = '';
  for (const model of slides) {
    const A = model.A;
    if (A.title && !model.first && !A.units.length && !A.list.length && !model.table && !model.chart && !model.smart) section = A.title;
    else if (!A.title && section) A.title = section;
  }
  slides.forEach(model => (model.rank = pptRank(model, model.A, slides.length)));
  return slides;
}

/* Understanding a slide ----------------------------------------------------------------------------- */
const PPT_DATE = /^(?:(?:Q|H)[1-4]\s*[/'’]?\s*(?:19|20)?\d{2}|(?:Q|H)[1-4]|(?:19|20)\d{2}(?:\s*[–-]\s*(?:19|20)?\d{2})?|(?:KW|CW)\s?\d{1,2}(?:\s*\/\s*\d{2,4})?|\d{1,2}\.\s?\d{1,2}\.(?:\s?\d{2,4})?|\d{1,2}\.?\s(?:jan|feb|mär|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-zä]*\.?(?:\s\d{2,4})?|(?:jan|feb|mär|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-zä]*\.?(?:\s(?:19|20)?\d{2})?|(?:ab|bis|seit|since|by|until|ende|end|mitte|mid|anfang|early)\s.{0,12}\d{2,4})$/i;
const PPT_DATE_START = /^((?:(?:Q|H)[1-4]\s*[/'’]?\s*(?:19|20)?\d{2}|(?:Q|H)[1-4]|(?:19|20)\d{2}|(?:KW|CW)\s?\d{1,2}|\d{1,2}\.\s?\d{1,2}\.(?:\s?\d{2,4})?|(?:jan|feb|mär|mar|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-zä]*\.?(?:\s(?:19|20)?\d{2})?))\s*[:\u2013\u2014-]\s*(.+)$/i;
const PPT_STEP = /^(?:(?:schritt|step|phase|stufe|stage|level|etappe|sprint|welle|wave)\s*\d{1,2}[:.]?|0\d|\d{1,2}[.)]|#)$/i;
const PPT_NAME = /^(?:(?:Dr|Prof|Dipl|Ing|Mag)\.?(?:-\w+\.?)?\s+)*[A-ZÄÖÜ][a-zäöüß]+(?:[- ][A-ZÄÖÜ][a-zäöüß.]+){1,3}$/;
const PPT_QUOTE = /^[\u201e"\u201c\u00bb\u00ab\u2018\u201a']/;
const PPT_STATUS = [
  ['done', /^(?:✓|✔|☑|✅|\[x\])|\b(?:erledigt|abgeschlossen|fertig|done|completed?|umgesetzt|geliefert|delivered)\b/i],
  ['risk', /^(?:✗|✘|❌|⚠)|\b(?:risiko|kritisch|verzögert|blockiert|blocked|delayed|at risk|gefährdet|eskaliert)\b/i],
  ['next', /\b(?:in arbeit|läuft|laufend|in progress|ongoing|in umsetzung|wip|aktuell)\b/i],
  ['open', /^(?:☐|⬜|□|\[ \])|\b(?:offen|open|todo|to do|geplant|planned|ausstehend|pending|nächste woche)\b/i],
];
const PPT_CONTACT = /@|www\.|https?:|\+?\d[\d\s/()-]{7,}\d/;

/** "42 %", "1.200+", "3x", "€4,2 Mio.", "< 24 h" – short texts that are a number with a unit. */
function pptIsValue(text) {
  const s = String(text).trim();
  if (s.length > 22 || PPT_DATE.test(s)) return false;
  const m = s.match(/^([~≈<>≥≤+±\-\u2212]\s?)?([€$£]\s?)?(\d[\d.,'\u202f]*)(.*)$/);
  if (!m) return false;
  const rest = m[4].trim();
  return rest.length <= 12 && rest.split(/\s+/).filter(Boolean).length <= 2 && !/[.:!?]$/.test(rest.replace(/(mio|mrd|tsd|std|pkt|mill)\.$/i, ''));
}

const pptStatus = text => (PPT_STATUS.find(([, re]) => re.test(text)) || [])[0] || '';
const pptPercent = text => {
  const m = String(text).match(/(\d{1,3}(?:[.,]\d+)?)\s?%/);
  return m ? Number(m[1].replace(',', '.')) : null;
};
const pptStripMarker = text => String(text).replace(/^(?:[✓✔☑✅✗✘❌⚠☐⬜□•▪►–-]|\[[x ]\])\s*/i, '').replace(/^\d{1,2}[.)]\s+/, '').trim();
const pptOverlapX = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) / Math.max(0.001, Math.min(a.w, b.w));
const pptGapY = (a, b) => Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
const pptContains = (box, part) => part.x + part.w / 2 > box.x && part.x + part.w / 2 < box.x + box.w && part.y + part.h / 2 > box.y && part.y + part.h / 2 < box.y + box.h;

/** "Title: text", "Title – text" or a long sentence split after a short lead. */
function pptSplit(text) {
  const s = pptStripMarker(text);
  const m = s.match(/^(.{2,60}?)(?::\s+|\s[\u2013\u2014-]\s)(.+)$/);
  if (m) return { title: m[1].trim(), text: m[2].trim() };
  if (s.length > 90) {
    const cut = s.slice(0, 80).search(/[.;!?]\s/);
    if (cut > 15) return { title: s.slice(0, cut + 1).trim(), text: s.slice(cut + 1).trim() };
  }
  return { title: s, text: '' };
}

/** List items: level-0 paragraphs start an item, deeper levels become its text. */
function pptListItems(paras) {
  const items = [];
  for (const p of paras) {
    if (p.level > 0 && items.length) {
      const item = items[items.length - 1];
      item.lines.push(p.text);
      item.text = [item.text, p.text].filter(Boolean).join(' ');
      continue;
    }
    const parts = pptSplit(p.text);
    const dated = p.text.match(PPT_DATE_START);
    items.push({ ...parts, ...(dated ? { date: dated[1], title: pptSplit(dated[2]).title, text: pptSplit(dated[2]).text } : {}), raw: p.text, lines: [], state: pptStatus(p.text), percent: pptPercent(p.text), numbered: p.bullet === 'num' || /^\d{1,2}[.)]\s/.test(p.text), bold: p.bold, size: p.size });
  }
  return items;
}

/** What one group of boxes (heading + text, number + label, date + event, photo + name …) says. */
function pptUnit(parts) {
  const unit = { title: '', text: '', value: '', date: '', step: '', image: '', name: '', role: '', lines: [], state: '', percent: null, numbered: false, headed: parts.filter(part => !part.picture).length > 1 };
  const texts = [];
  const textParts = parts.filter(part => !part.picture).length;
  for (const part of parts) {
    if (part.picture) {
      if (part.data && !unit.image) unit.image = part.data;
      continue;
    }
    // Hand-wrapped lines in one box („Dynamische / Risikobewertung“) are one line.
    const p0 = part.paras[0];
    const wrapped = textParts > 1 && part.paras.length >= 2 && part.paras.length <= 3 && part.paras.every(p => p.bold === p0.bold && p.size === p0.size && !/^(char|num)$/.test(p.bullet)) && part.text.length <= 90 && !/[.!?:]$/.test(p0.text);
    texts.push(...(wrapped ? [{ ...p0, text: part.paras.map(p => p.text).join(' ') }] : part.paras).map(p => ({ ...p, filled: part.filled })));
  }
  const maxSize = Math.max(0, ...texts.map(p => p.size));
  const rest = [];
  for (const p of texts) {
    const clean = pptStripMarker(p.text);
    if (!unit.date && PPT_DATE.test(p.text)) unit.date = p.text;
    else if (!unit.step && PPT_STEP.test(p.text)) {
      unit.step = p.text;
      unit.numbered = true;
    } else if (!unit.value && pptIsValue(p.text) && (p.size >= maxSize || !p.size)) unit.value = p.text;
    else rest.push({ ...p, text: clean || p.text });
  }
  if (unit.image && rest.length && PPT_NAME.test(rest[0].text) && rest[0].text.length <= 40) {
    unit.name = rest[0].text;
    unit.role = rest[1]?.text || '';
    unit.text = rest.slice(2).map(p => p.text).join(' ');
    unit.title = unit.name;
  } else if (rest.length) {
    const head = rest.length > 1 && (rest[0].bold || rest[0].size > (rest[1].size || 0)) ? rest[0] : rest[0].text.length <= 70 ? rest[0] : null;
    if (head && head === rest[0] && rest.length > 1 && (rest[0].bold || rest[0].size > (rest[1].size || 0))) unit.headed = true;
    if (head) {
      const parts2 = rest.length === 1 ? pptSplit(head.text) : { title: head.text, text: '' };
      unit.title = parts2.title;
      unit.lines = rest.slice(1).map(p => p.text);
      unit.text = [parts2.text, ...unit.lines].filter(Boolean).join(' ');
    } else {
      const parts2 = pptSplit(rest[0].text);
      unit.title = parts2.title;
      unit.lines = rest.slice(1).map(p => p.text);
      unit.text = [parts2.text, ...unit.lines].filter(Boolean).join(' ');
    }
  }
  if (!unit.title && unit.value && unit.text) [unit.title, unit.text] = [unit.text, ''];
  unit.state = pptStatus(texts.map(p => p.text).join(' '));
  unit.percent = pptPercent(unit.value || unit.title);
  return unit;
}

const pptMedianSize = blocks => {
  const sizes = blocks.flatMap(b => b.paras.map(p => p.size)).filter(Boolean).sort((a, b) => a - b);
  return sizes.length ? sizes[Math.floor(sizes.length / 2)] : 18;
};
// Brand furniture on imported slides: the brand name (with legal form) and its claims are not content.
const PPT_CLAIM = (() => {
  const quote = text => String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
  const names = [BRAND.name, BRAND.legalName].filter(Boolean).map(name => `${quote(name)}(?:\\s+(?:ag|gmbh|se|kg|group|inc\\.?|ltd\\.?))?`);
  const claims = [].concat(BRAND.claims || []).filter(Boolean).map(claim => `${quote(claim).replace(/\\\.$/, '')}\\.?`);
  const parts = [...names, ...claims];
  return parts.length ? new RegExp(`^(?:${parts.join('|')})$`, 'i') : /(?!)/;
})();
const PPT_SOURCE = /^(?:quellen?|sources?|daten|data|stand)\s*[:：]|^\*\s?\S/i;

/** Deck furniture: running headers, logos, navigation bars, page numbers, claims and turned side labels are not content. */
function pptChrome(slides) {
  const norm = text => text.toLowerCase().replace(/\s+/g, ' ').trim();
  const need = slides.length >= 6 ? Math.max(3, Math.ceil(slides.length * 0.2)) : 2;
  const deckMedian = pptMedianSize(slides.flatMap(m => m.blocks));
  const byText = new Map();
  slides.forEach(m => m.blocks.forEach(b => byText.set(norm(b.text), [...(byText.get(norm(b.text)) || []), b])));
  const repeats = (list, item) => new Set(list.filter(o => Math.abs(o.x - item.x) < 0.04 && Math.abs(o.y - item.y) < 0.04).map(o => o.slide ?? o.index)).size;
  const edge = b => b.y + b.h / 2 < 0.11 || b.y + b.h / 2 > 0.89 || b.x + b.w / 2 < 0.07 || b.x + b.w / 2 > 0.93;
  for (const m of slides) {
    const top = Math.max(0, ...m.blocks.map(b => b.size));
    for (const b of m.blocks) {
      const small = b.size && b.size < top * 0.9;
      const footer = b.y + b.h / 2 > 0.93 && b.text.length < 90 && b.size && b.size <= deckMedian * 0.85 && !PPT_SOURCE.test(b.text);
      b.chrome = b.occluded || b.turned || b.x >= 0.99 || b.y >= 0.99 || b.x + b.w <= 0.01 || b.y + b.h <= 0.01 || b.paras.every(p => p.field) || PPT_CLAIM.test(b.text.trim()) || footer || (edge(b) && small && repeats(byText.get(norm(b.text)), b) >= need);
    }
    // A row of three or more short labels along the top or bottom edge is a navigation bar.
    const strip = m.blocks.filter(b => !b.chrome && edge(b) && b.text.length <= 40 && (b.y < 0.12 || b.y > 0.86));
    strip.forEach(b => {
      if (strip.filter(o => Math.abs(o.y - b.y) < 0.015).length >= 3) b.chrome = true;
    });
  }
  const pics = slides.flatMap(m => m.pictures.map(pic => ({ ...pic, index: m.index, ref: pic })));
  for (const pic of pics) {
    const area = pic.w * pic.h;
    const same = pics.filter(o => o.src && o.src === pic.src);
    const sidebar = (pic.w < 0.06 && pic.h > 0.6) || (pic.h < 0.06 && pic.w > 0.6);
    pic.ref.chrome = sidebar || (area < 0.25 ? repeats(same, pic) >= need : repeats(same, pic) >= Math.max(4, slides.length * 0.4));
  }
}

/** Build-ups (the same slide repeated with a little more each time): only the last step is worth importing. */
function pptBuildUps(slides) {
  const norm = text => String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const texts = m => new Set([m.A.title, ...m.blocks.filter(b => !b.chrome).map(b => b.text), ...(m.table || []).flat(), ...(m.smart?.items || []).map(item => item.title)].map(norm).filter(Boolean));
  const pictures = m => m.pictures.filter(pic => !pic.chrome).length;
  for (let i = slides.length - 2; i >= 0; i -= 1) {
    const [a, b] = [slides[i], slides[i + 1]];
    const [ta, tb] = [texts(a), texts(b)];
    if (a.hidden !== b.hidden || ta.size < 2) continue;
    const inside = [...ta].every(text => tb.has(text) || [...tb].some(other => other.includes(text)));
    if (inside && (tb.size > ta.size || pictures(b) > pictures(a) || (b.table?.length || 0) > (a.table?.length || 0))) a.buildOf = b.buildOf ?? b.index;
  }
  // The same slide again later (agenda before every chapter, a repeated divider): the first one is enough.
  const seen = new Map();
  for (const m of slides) {
    const key = [...texts(m)].sort().join('|');
    if (texts(m).size >= 3 && seen.has(key) && m.buildOf === undefined) m.repeatOf = seen.get(key);
    else if (!seen.has(key)) seen.set(key, m.index);
  }
}

/** Bold short lines followed by normal text: headed sections inside one text box. */
function pptSections(paras) {
  const heading = (p, i) => (p.bold || (paras[i + 1] && p.size > paras[i + 1].size * 1.15)) && p.text.length <= 90 && paras[i + 1] && !paras[i + 1].bold && p.level === 0;
  const heads = paras.filter(heading);
  if (heads.length < 2 || !heading(paras[0], 0)) return null;
  const sections = [];
  paras.forEach((p, i) => {
    if (heading(p, i)) sections.push({ title: pptStripMarker(p.text).replace(/[:：]$/, ''), lines: [], raw: p.text });
    else sections[sections.length - 1].lines.push(pptStripMarker(p.text));
  });
  return sections.map(s => ({ ...s, text: s.lines.join(' '), state: pptStatus(s.raw), percent: null, numbered: false, date: '', section: true }));
}

/** Slide structure: title, lead, source, list items, repeated units in rows/grids, columns, big picture. */
function pptAnalyze(model) {
  const A = { title: model.title, subtitle: model.subtitle, lead: '', eyebrow: '', takeaway: '', source: '', list: [], sections: null, units: [], rows: [], columns: null, quad: null, big: null, smallPictures: 0, chevrons: 0, arrows: 0, axis: false, paras: [], text: '' };
  let blocks = model.blocks.filter(b => !b.chrome);
  blocks = blocks.filter(b => {
    if (/^\d{1,3}$/.test(b.text) && b.w < 0.12 && b.y > 0.8) return false;
    if (b.y > 0.84 && b.paras.length <= 2 && b.text.length < 200) {
      if (PPT_SOURCE.test(b.text)) {
        A.source = b.text.replace(/^(quellen?|sources?)\s*[:：]\s*/i, '').replace(/^\*+\s*/, '');
        return false;
      }
      if (/©|copyright|vertraulich|confidential|nur für den internen|internal use|all rights reserved/i.test(b.text)) return false;
    }
    return true;
  });
  const median = pptMedianSize(blocks);
  let titleRect = model.titleRect;
  let titleSize = model.titleSize;
  if (!A.title) {
    // The title is the most prominent short text near the top – judged against this slide, not fixed sizes.
    const top = Math.max(0, ...blocks.map(b => b.size));
    const highest = Math.min(1, ...blocks.map(b => b.y));
    const prominence = b => (b.size || median) * (b.bold ? 1.12 : 1) - b.y * 8;
    const usable = b => b.text.length <= 140 && b.paras.length <= 3 && /[a-zäöüß]{2}/i.test(b.text) && (b.w >= 0.18 || b.text.length <= 30) && !PPT_QUOTE.test(b.text) && !pptIsValue(b.text) && !PPT_STEP.test(b.text);
    const cand = blocks.filter(b => usable(b) && b.y < (model.first ? 0.75 : 0.34) && (model.first || b.y <= highest + 0.08)).sort((a, b) => prominence(b) - prominence(a))[0];
    // A text clearly larger than everything else wins wherever it sits (a lone „Danke!“, a big question on the left).
    const big = blocks.filter(b => usable(b) && b.text.length <= 80 && b.y < 0.7).sort((a, b) => b.size - a.size)[0];
    const others = blocks.filter(b => b !== big && !PPT_STEP.test(b.text));
    const second = Math.max(0, ...others.map(b => b.size));
    const alone = big && !others.length && big.text.length <= 60;
    const pick = alone || (big && big.size >= Math.max(median * 1.3, second * 1.2) && (!cand || big.size >= cand.size * 1.2)) ? big : cand && (cand.size >= top * 0.88 || (cand.y < 0.2 && cand.size >= median * 1.15 && (cand.bold || cand.size >= median * 1.4))) ? cand : null;
    if (pick) {
      A.title = pick.text;
      titleRect = pick;
      titleSize = pick.size;
      blocks = blocks.filter(b => b !== pick);
    }
  }
  if (!A.title && model.chart?.title) A.title = model.chart.title;
  if (titleRect) {
    // „03“ right before the title is its chapter number.
    const number = blocks.find(b => /^0?\d{1,2}[.)]?$/.test(b.text) && Math.abs(b.y + b.h / 2 - (titleRect.y + titleRect.h / 2)) < 0.06 && b.x < titleRect.x && titleRect.x - (b.x + b.w) < 0.12);
    if (number) {
      A.number = number.text.replace(/\D/g, '');
      blocks = blocks.filter(b => b !== number);
    }
    const above = blocks.filter(b => b.y + b.h <= titleRect.y + 0.02 && titleRect.y - (b.y + b.h) < 0.1 && b.text.length <= 60 && b.paras.length === 1 && (!titleSize || b.size < titleSize * 0.75)).sort((a, b) => b.y - a.y)[0];
    if (above) {
      A.eyebrow = above.text;
      blocks = blocks.filter(b => b !== above);
    }
    const below = blocks.filter(b => b.y >= titleRect.y + titleRect.h - 0.03 && b.y - (titleRect.y + titleRect.h) < 0.08 && b.text.length <= 140 && b.paras.length <= 2 && !b.filled && pptOverlapX(b, titleRect) > 0.3 && !pptIsValue(b.text) && !PPT_QUOTE.test(b.text)).sort((a, b) => a.y - b.y)[0];
    if (below && !A.subtitle && below.size >= Math.max(median * 1.25, titleSize * 0.5) && (model.first || below.text.length <= 80)) {
      A.subtitle = below.text;
      blocks = blocks.filter(b => b !== below);
    }
  }
  const titleBottom = titleRect ? titleRect.y + titleRect.h : 0.2;
  // Cards: the outermost filled or outlined box (a panel holding several cards is not a card).
  const inside = (outer, inner) => inner.x >= outer.x - 0.01 && inner.y >= outer.y - 0.01 && inner.x + inner.w <= outer.x + outer.w + 0.01 && inner.y + inner.h <= outer.y + outer.h + 0.01;
  let boxes = model.shapes.filter(s => (s.filled || s.outlined) && !s.line && s.w > 0.05 && s.h > 0.04 && s.w * s.h < 0.45);
  const panels = new Set(
    boxes.filter(box => {
      const kids = boxes.filter(other => other !== box && inside(box, other)).filter((a, _, all) => !all.some(b => b !== a && inside(b, a)));
      return kids.length >= 2 && kids.reduce((sum, kid) => sum + kid.w * kid.h, 0) >= box.w * box.h * 0.35;
    }),
  );
  boxes = boxes.filter(box => !panels.has(box) && !boxes.some(other => other !== box && !panels.has(other) && inside(other, box) && other.w * other.h > box.w * box.h));
  const sibling = b => blocks.some(o => o !== b && Math.abs(o.y - b.y) < 0.04 && pptOverlapX(o, b) < 0.2 && o.w > b.w * 0.6);
  const lead = A.title && blocks.find(b => b.y >= titleBottom - 0.03 && b.y < titleBottom + 0.12 && b.paras.length === 1 && b.text.length <= 420 && b.w > 0.4 && !b.filled && !sibling(b) && !boxes.some(box => pptContains(box, b)) && !pptIsValue(b.text) && (!PPT_QUOTE.test(b.text) || blocks.length > 2));
  if (lead && blocks.length > 1) {
    A.lead = lead.text;
    blocks = blocks.filter(b => b !== lead);
  }
  const visible = model.pictures.filter(pic => !pic.chrome);
  const pictures = visible.filter(pic => pic.w * pic.h < 0.9 || visible.length === 1 || model.first);
  const bigPic = pictures.filter(pic => pic.w * pic.h >= 0.12).sort((a, b) => b.w * b.h - a.w * a.h)[0] || null;
  if (bigPic) A.big = bigPic;
  A.smallPictures = pictures.filter(pic => pic.w * pic.h < 0.012).length;
  A.chevrons = [...model.shapes, ...blocks].filter(s => /chevron|homePlate|pentagon|rightArrow|notchedRightArrow/i.test(s.geom || '')).length;
  A.arrows = model.shapes.filter(s => s.arrow).length;
  A.axis = model.shapes.some(s => s.line && s.w > 0.45 && s.h < 0.03);
  // Text boxes made of headed sections (bold line + points) read best as sections, not as boxes.
  const sectioned = blocks.map(b => ({ b, sections: pptSections(b.paras) })).filter(x => x.sections && x.sections.length >= 2);
  const early = sectioned.length > 0 && sectioned.reduce((sum, x) => sum + x.b.text.length, 0) >= blocks.reduce((sum, b) => sum + b.text.length, 0) * 0.7;
  if (early) {
    sectioned.sort((p, q) => (Math.abs(p.b.x - q.b.x) < 0.1 ? p.b.y - q.b.y : p.b.x - q.b.x));
    A.sections = sectioned.flatMap(x => x.sections);
    blocks = blocks.filter(b => !sectioned.some(x => x.b === b));
  }
  // Repeated units. Cards first: everything inside one box belongs together (boxes joined by a connector line
  // count as one). Free blocks then stack by column; number badges join their label.
  const numberLeft = b => blocks.some(o => o !== b && o.w < 0.1 && /^(?:#|0?\d{1,2}[.)]?)$/.test(o.text) && o.x < b.x && Math.abs(o.y + o.h / 2 - (b.y + b.h / 2)) < 0.035);
  const candidates = A.sections ? [] : [...blocks.filter(b => b.w < 0.62 || b.filled || b.outlined || numberLeft(b)).map(b => ({ ...b, block: b })), ...pictures.filter(pic => pic !== bigPic && pic.w * pic.h < 0.12 && pic.w * pic.h > 0.0015).map(pic => ({ ...pic, picture: true, paras: [] }))];
  const boxRoot = boxes.map((_, i) => i);
  const rootOf = i => (boxRoot[i] === i ? i : (boxRoot[i] = rootOf(boxRoot[i])));
  model.shapes
    .filter(s => s.line && s.h > s.w && s.h > 0.02)
    .forEach(line => {
      const x = line.x + line.w / 2;
      const upper = boxes.findIndex(box => x > box.x && x < box.x + box.w && Math.abs(box.y + box.h - line.y) < 0.04);
      const lower = boxes.findIndex(box => x > box.x && x < box.x + box.w && Math.abs(box.y - (line.y + line.h)) < 0.04);
      if (upper >= 0 && lower >= 0 && upper !== lower) boxRoot[rootOf(upper)] = rootOf(lower);
    });
  const boxOf = candidates.map(c => {
    const i = boxes.findIndex(box => pptContains(box, c));
    return i < 0 ? -1 : rootOf(i);
  });
  const badge = c => !c.picture && c.w < 0.1 && /^(?:#|0?\d{1,2}[.)]?)$/.test(c.text);
  const cy = c => c.y + c.h / 2;
  const parent = candidates.map((_, i) => i);
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const join = (i, j) => (parent[find(i)] = find(j));
  const solid = item => item.filled && !item.picture;
  const headed = item => !item.picture && item.paras.length >= 2 && (item.paras[0].bold || item.paras[0].size > (item.paras[1].size || 0));
  const role = c => (c.picture ? 'icon' : c.paras.length <= 2 && c.text.length <= 80 && (c.bold || c.size > median * 1.1) ? 'head' : 'body');
  candidates.forEach((a, i) => {
    if (badge(a) && boxOf[i] < 0) {
      const near = candidates
        .map((b, j) => ({ j, d: j === i || badge(b) ? Infinity : Math.abs(cy(a) - cy(b)) < 0.035 && b.x >= a.x + a.w - 0.01 && b.x - (a.x + a.w) < 0.08 ? b.x - a.x : pptOverlapX(a, b) > 0.3 && b.y >= a.y && pptGapY(a, b) < 0.06 ? pptGapY(a, b) + 0.05 : Infinity }))
        .sort((p, q) => p.d - q.d)[0];
      if (near && near.d < Infinity) join(i, near.j);
    }
  });
  candidates.forEach((a, i) =>
    candidates.forEach((b, j) => {
      if (j <= i) return;
      if (boxOf[i] >= 0 && boxOf[j] >= 0) {
        if (boxOf[i] === boxOf[j]) join(i, j);
        return;
      }
      if (badge(a) || badge(b)) return;
      if (boxOf[i] >= 0 || boxOf[j] >= 0) {
        // A heading sitting right on top of a card belongs to it.
        const box = boxes[Math.max(boxOf[i], boxOf[j])];
        const free = boxOf[i] >= 0 ? b : a;
        if (!free.picture && pptOverlapX(free, box) >= 0.6 && free.y < box.y && pptGapY(free, box) <= 0.04) join(i, j);
        return;
      }
      // Below a block of body text, a new heading or icon starts the next unit.
      const [upper, lower] = a.y <= b.y ? [a, b] : [b, a];
      if (role(upper) === 'body' && role(lower) !== 'body') return;
      if (!(solid(a) && solid(b)) && !(headed(a) && headed(b)) && pptOverlapX(a, b) >= 0.5 && pptGapY(a, b) <= 0.075 && (!a.picture || !b.picture)) join(i, j);
    }),
  );
  const groups = new Map();
  candidates.forEach((item, i) => groups.set(find(i), [...(groups.get(find(i)) || []), item]));
  let units = [...groups.values()]
    .filter(parts => parts.some(part => !part.picture && !badge(part)) || parts.some(part => part.data && part.w * part.h > 0.02))
    .map(parts => {
      const x = Math.min(...parts.map(p => p.x));
      const y = Math.min(...parts.map(p => p.y));
      return { parts: parts.sort((a, b) => a.y - b.y || a.x - b.x), x, y, w: Math.max(...parts.map(p => p.x + p.w)) - x, h: Math.max(...parts.map(p => p.y + p.h)) - y };
    });
  if (units.length >= 2) {
    const rows = [];
    for (const unit of [...units].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))) {
      const row = rows.find(r => Math.abs(r.cy - (unit.y + unit.h / 2)) < 0.09);
      if (row) row.units.push(unit);
      else rows.push({ cy: unit.y + unit.h / 2, units: [unit] });
    }
    rows.forEach(row => row.units.sort((a, b) => a.x - b.x));
    units = rows.flatMap(row => row.units);
    A.rows = rows.map(row => row.units.length);
    A.units = units.map(unit => ({ ...pptUnit(unit.parts), x: unit.x, y: unit.y, w: unit.w, h: unit.h }));
    const used = new Set(units.flatMap(unit => unit.parts.map(p => p.block).filter(Boolean)));
    blocks = blocks.filter(b => !used.has(b));
    // One sentence under the cards is the slide's takeaway.
    const bottom = Math.max(...A.units.map(u => u.y + u.h));
    const takeaway = blocks.find(b => b.paras.length === 1 && b.text.length <= 200 && b.w >= 0.35 && b.y >= bottom - 0.02 && !pptIsValue(b.text) && !boxes.some(box => pptContains(box, b)));
    if (takeaway) {
      A.takeaway = takeaway.text;
      blocks = blocks.filter(b => b !== takeaway);
    }
  }
  if (A.units.length === 2 && A.rows.length === 1 && A.units.every(u => u.lines.length >= 1 || u.text)) A.columns = A.units.map(u => ({ heading: u.headed ? u.title : '', lines: u.headed ? (u.lines.length ? u.lines : u.text ? [u.text] : []) : [u.title, ...u.lines].filter(Boolean) }));
  if (A.units.length === 4 && A.rows.length === 2 && A.rows.every(n => n === 2)) A.quad = A.units;
  blocks = blocks.filter(b => !(b.w < 0.1 && /^(?:#|0?\d{1,2}[.)]?)$/.test(b.text)));
  const listParas = blocks.flatMap(b => b.paras);
  A.paras = listParas;
  if (A.sections) A.list = [...A.sections, ...pptListItems(listParas)];
  else {
    A.sections = pptSections(listParas);
    A.list = A.sections || pptListItems(listParas);
  }
  if (!A.columns && A.units.length < 2 && !A.sections) {
    const sides = blocks.filter(b => b.paras.length >= 2 && b.w < 0.55 && b.y > 0.15).sort((a, b) => a.x - b.x);
    if (sides.length === 2 && Math.abs(sides[0].y - sides[1].y) < 0.15 && sides[1].x - sides[0].x > 0.3) {
      A.columns = sides.map(b => ({ heading: '', lines: b.paras.filter(p => p.level === 0).map(p => p.text) }));
    }
  }
  A.text = [A.lead, ...A.units.map(u => [u.value, u.date, u.title, u.text].join(' ')), ...(early ? A.sections.map(s => [s.title, s.text].join(' ')) : []), ...listParas.map(p => p.text), A.takeaway].join(' ').replace(/\s+/g, ' ').trim();
  return A;
}

/* Ranking our layouts ----------------------------------------------------------------------------- */
const PPT_KEYS = {
  agenda: /^(agenda|inhalt|inhalte|inhaltsverzeichnis|tagesordnung|overview|contents|table of contents|übersicht|themen|topics|ablauf heute|programm)\b/i,
  closing: /\b(danke|vielen dank|dankeschön|thank you|thanks|fragen\??|questions\??|q\s?&\s?a|kontakt|contact|diskussion|discussion)\b/i,
  process: /\b(schritt|schritte|phase|phasen|step|steps|stufe|ablauf|prozess|process|vorgehen|approach|workflow|methode|roadmap)\b/i,
  cycle: /\b(zyklus|kreislauf|pdca|cycle|iterativ|iteration|loop|kontinuierlich)\b/i,
  compare: /\b(vorher|nachher|heute|morgen|alt|neu|before|after|today|tomorrow|ist|soll|pro|contra|vorteile|nachteile|pros|cons|vs\.?|versus|gegenüber|vergleich|comparison)\b/i,
  swot: /\b(stärken|schwächen|chancen|risiken|strengths|weaknesses|opportunities|threats|swot)\b/i,
  team: /\b(team|unser team|our team|ansprechpartner|contacts?|people|köpfe|gesichter|wer wir sind|who we are)\b/i,
  summary: /\b(zusammenfassung|summary|executive summary|fazit|key takeaways|kernaussagen|auf einen blick|at a glance|ergebnis)\b/i,
  options: /\b(option|optionen|variante|varianten|paket|pakete|tarif|preis|preise|pricing|plans?|angebot)\b/i,
  stairs: /\b(reifegrad|maturity|stufenmodell|level|levels|ausbaustufe|entwicklungsstufe)\b/i,
  tree: /\b(organigramm|organisation|org chart|struktur|structure|hierarchie|aufbau)\b/i,
  funnel: /\b(funnel|trichter|conversion|pipeline|vertriebstrichter)\b/i,
  pyramid: /\b(pyramide|pyramid|ebenen|layers)\b/i,
  checklist: /\b(checkliste|checklist|to-?dos?|aufgaben|tasks|status|nächste schritte|next steps|maßnahmen|action items)\b/i,
  kpi: /\b(kpis?|kennzahlen|dashboard|metriken|metrics)\b/i,
};

/** All layouts that fit, best first, each with a reason the user can read. */
function pptRank(model, A, total) {
  const scores = new Map();
  const add = (layout, score, why) => {
    const prev = scores.get(layout);
    if (!prev || score > prev.score) scores.set(layout, { layout, score, why });
  };
  const titleText = `${A.title} ${A.subtitle}`;
  const all = `${titleText} ${A.text}`;
  const units = A.units;
  const list = A.list;
  const items = units.length >= 2 ? units : list;
  const n = items.length;
  const last = model.index >= total - 2;
  const contentless = !units.length && !list.length && !model.table && !model.chart && !model.smart && !A.big;
  const avgLength = n ? items.reduce((sum, item) => sum + `${item.title} ${item.text}`.length, 0) / n : 0;

  if (model.chart) {
    const c = model.chart;
    const timeLike = c.categories.filter(cat => PPT_DATE.test(String(cat)) || /^\d{4}$/.test(String(cat))).length >= c.categories.length * 0.6;
    if (/pie|doughnut/.test(c.type)) add('donut', 0.97, T('Kreisdiagramm', 'Pie chart'));
    else if (/line|area|scatter/.test(c.type) || (c.series.length > 1 && timeLike)) add('line', 0.96, T(`Liniendiagramm mit ${c.series.length} Reihe(n)`, `Line chart with ${c.series.length} series`));
    else if (c.series.length > 1) add('table', 0.9, T(`Diagramm mit ${c.series.length} Reihen – alle Werte als Tabelle`, `Chart with ${c.series.length} series – all values as a table`));
    else if (c.bar || c.categories.some(cat => String(cat).length > 14)) add('chart', 0.95, T('Balkendiagramm', 'Bar chart'));
    else add('columns', 0.95, T('Säulendiagramm', 'Column chart'));
    add('columns', 0.6, T('Säulen', 'Columns'));
    add('chart', 0.58, T('Balken', 'Bars'));
    add('line', 0.5, T('Verlauf', 'Trend'));
  }
  if (model.table) {
    const rows = model.table.length;
    const cols = Math.max(...model.table.map(row => row.length));
    add('table', 0.93, T(`Tabelle ${rows} × ${cols}`, `Table ${rows} × ${cols}`));
    if (cols === 2 && model.table.slice(1).every(row => pptIsValue(row[1]))) add('columns', 0.7, T('Zwei Spalten mit Zahlen', 'Two columns with numbers'));
    if (model.table.slice(1).filter(row => PPT_DATE.test(row[0])).length >= 3) add('timeline', 0.72, T('Erste Spalte sind Termine', 'First column holds dates'));
  }
  if (model.smart) {
    const s = model.smart;
    const map = { process: 'process', cycle: 'cycle', hierarchy: 'tree', pyramid: 'pyramid', funnel: 'funnel', venn: 'venn', matrix: 'matrix', timeline: 'timeline' };
    const target = map[s.kind] || (s.items.some(item => item.children.length) ? 'cards' : s.items.length > 6 ? 'icongrid' : 'bullets');
    add(target, 0.94, T(`SmartArt (${s.kind}) mit ${s.items.length} Elementen`, `SmartArt (${s.kind}) with ${s.items.length} items`));
    if (s.kind === 'matrix' && PPT_KEYS.swot.test(s.items.map(i => i.title).join(' '))) add('swot', 0.96, T('SmartArt-Matrix mit SWOT-Begriffen', 'SmartArt matrix with SWOT terms'));
    add('cards', 0.6, T('Elemente als Karten', 'Items as cards'));
    add('process', 0.55, T('Elemente als Ablauf', 'Items as steps'));
  }
  if (model.first || model.ctrTitle || model.layoutType === 'title') add('title', model.first || model.ctrTitle ? 0.95 : 0.8, T('Titelfolie', 'Title slide'));
  if (model.layoutType === 'secHead') add('chapter', 0.93, T('Abschnittsüberschrift', 'Section header'));
  const sentence = /[.?!]$/.test(A.title.trim()) || A.title.split(/\s+/).length > 6;
  if (contentless && A.title && !model.first && !last) add('chapter', /^(\d{1,2}|kapitel|teil|chapter|part)\b/i.test(A.title) ? 0.86 : sentence ? 0.58 : 0.7, T('Nur eine Überschrift', 'Just a heading'));
  const strongAgenda = /\b(agenda|inhaltsverzeichnis|tagesordnung|table of contents)\b/i.test(A.title) || /^(inhalt|inhalte|contents)\b/i.test(A.title.trim());
  if ((strongAgenda || PPT_KEYS.agenda.test(A.title)) && (n >= 2 || model.smart)) {
    if (strongAgenda || avgLength <= 40) add('agenda', strongAgenda ? 0.92 : 0.8, T('Überschrift „Agenda“', 'Heading “Agenda”'));
  }
  if (last && PPT_KEYS.closing.test(titleText)) add('closing', 0.9, T('Abschluss mit Dank oder Kontakt', 'Closing with thanks or contact'));
  if (last && n <= 4 && list.some(item => PPT_CONTACT.test(item.raw || ''))) add('closing', 0.8, T('Kontaktdaten', 'Contact details'));
  // A quote only carries the slide when it is most of what the slide says.
  const quoteText = [A.lead, ...list.map(i => i.raw), ...units.map(u => u.title)].find(text => PPT_QUOTE.test(text || ''));
  const words = text => String(text || '').split(/\s+/).filter(Boolean).length;
  if (quoteText && words(quoteText) <= 60 && words(A.text) - words(quoteText) <= Math.max(25, words(quoteText))) add('quote', 0.88, T('Text in Anführungszeichen', 'Text in quotation marks'));
  const people = units.filter(u => u.image && u.name);
  if (people.length >= 2) add('people', 0.93, T(`${people.length} Fotos mit Namen`, `${people.length} photos with names`));
  else if (PPT_KEYS.team.test(A.title) && units.filter(u => PPT_NAME.test(u.title)).length >= 2) add('people', 0.85, T('Team mit Namen', 'Team with names'));
  const swotHits = (PPT_KEYS.swot.test(A.title) ? 1 : 0) + items.filter(item => PPT_KEYS.swot.test(item.title)).length;
  if (swotHits >= 3) add('swot', 0.95, T('Stärken, Schwächen, Chancen, Risiken', 'Strengths, weaknesses, opportunities, threats'));
  if (A.quad && swotHits < 3) add('matrix', 0.72, T('Vier Felder im Quadrat', 'Four fields in a square'));

  const values = units.filter(u => u.value).length;
  const listValues = list.filter(item => pptIsValue(item.title.split(/\s+/).slice(0, 2).join(' ')) || /^[~≈<>+\-\u2212]?\s?[€$]?\d/.test(item.raw)).length;
  if (units.length >= 2 && values >= Math.max(2, units.length * 0.6)) {
    if (units.length <= 4) add('stats', 0.9, T(`${values} große Zahlen mit Beschriftung`, `${values} big numbers with labels`));
    if (units.length >= 4) add('kpi', units.length >= 5 ? 0.9 : 0.7, T(`${values} Kennzahlen`, `${values} KPIs`));
    if (units.filter(u => u.percent !== null && u.percent <= 100).length >= 2 && units.length <= 4) add('rings', 0.66, T('Prozentwerte', 'Percentages'));
    if (units.length <= 3 && PPT_KEYS.compare.test(all)) add('versus', 0.92, T('Zahlen im direkten Vergleich', 'Numbers side by side'));
    else if (units.length <= 3) add('versus', 0.6, T('Zahlen nebeneinander', 'Numbers side by side'));
    if (PPT_KEYS.options.test(all)) add('options', 0.88, T('Varianten mit Preis oder Wert', 'Options with price or value'));
  } else if (list.length >= 2 && list.length <= 4 && listValues >= list.length * 0.6) add('stats', 0.8, T('Aufzählung beginnt mit Zahlen', 'List starts with numbers'));
  if (PPT_KEYS.kpi.test(A.title) && n >= 4 && (values + listValues) >= n * 0.5) add('kpi', 0.8, T('Kennzahlen-Übersicht', 'KPI overview'));

  const dated = items.filter(item => item.date).length;
  if (n >= 3 && dated >= n * 0.6) add('timeline', A.axis ? 0.93 : 0.89, T(`${dated} Termine${A.axis ? ' auf einer Achse' : ''}`, `${dated} dates${A.axis ? ' on an axis' : ''}`));
  const percents = items.filter(item => item.percent !== null).length;
  if (n >= 3 && percents >= n * 0.7 && dated < n * 0.5) add('progress', 0.84, T('Fortschritt in Prozent je Punkt', 'Progress in percent per item'));
  const states = items.filter(item => item.state).length;
  if (n >= 3 && states >= n * 0.6) add('checklist', 0.88, T('Aufgaben mit Status', 'Tasks with status'));
  else if (PPT_KEYS.checklist.test(A.title) && n >= 3) add('checklist', 0.68, T('Aufgabenliste', 'Task list'));

  const rowUnits = units.length >= 3 && A.rows[0] === units.length;
  const numbered = items.filter(item => item.numbered || item.step).length;
  if (units.length >= 3 && units.length <= 8 && A.rows.every(count => count === 1) && numbered >= units.length * 0.6) add('agenda', 0.86, T(`${units.length} nummerierte Punkte untereinander`, `${units.length} numbered rows`));
  if (rowUnits && (A.chevrons >= 2 || A.arrows >= 2)) add('process', 0.9, T(`${units.length} Schritte mit Pfeilen`, `${units.length} steps with arrows`));
  else if (n >= 3 && n <= 6 && numbered >= n * 0.6) add('process', PPT_KEYS.agenda.test(A.title) ? 0.5 : 0.82, T('Nummerierte Schritte', 'Numbered steps'));
  else if (n >= 3 && n <= 6 && PPT_KEYS.process.test(titleText)) add('process', 0.74, T('Überschrift beschreibt einen Ablauf', 'Heading describes a process'));
  const heads = `${titleText} ${items.map(item => item.title).join(' ')}`;
  if (n >= 3 && n <= 6 && PPT_KEYS.cycle.test(heads)) add('cycle', 0.86, T('Kreislauf', 'Cycle'));
  if (n >= 3 && n <= 6 && PPT_KEYS.stairs.test(heads)) add('stairs', 0.82, T('Stufen eines Reifegrads', 'Maturity levels'));
  if (n >= 3 && n <= 6 && PPT_KEYS.funnel.test(heads)) add('funnel', 0.8, T('Trichter', 'Funnel'));
  if (n >= 3 && n <= 5 && PPT_KEYS.pyramid.test(heads)) add('pyramid', 0.78, T('Pyramide', 'Pyramid'));
  if (n >= 2 && n <= 5 && PPT_KEYS.tree.test(A.title)) add('tree', 0.76, T('Struktur oder Organigramm', 'Structure or org chart'));
  if (PPT_KEYS.summary.test(A.title) && n >= 2) add('summary', 0.84, T('Zusammenfassung', 'Summary'));

  if (A.columns) add('compare', PPT_KEYS.compare.test(`${titleText} ${A.columns.map(c => c.heading).join(' ')}`) ? 0.91 : 0.8, A.columns[0].heading ? T(`Zwei Spalten: „${A.columns[0].heading}“ und „${A.columns[1].heading}“`, `Two columns: “${A.columns[0].heading}” and “${A.columns[1].heading}”`) : T('Zwei Spalten nebeneinander', 'Two columns side by side'));
  if (A.sections && units.length < 2) {
    const count = A.sections.length;
    const long = A.sections.reduce((sum, s) => sum + s.text.length, 0) / count > 220;
    if (count <= 6) add('cards', long ? 0.7 : 0.8, T(`${count} Abschnitte mit Zwischenüberschrift`, `${count} sections with subheadings`));
    if (count >= 2 && count <= 4) add('textcols', long ? 0.76 : 0.82, T(`${count} Abschnitte als Textspalten`, `${count} sections as text columns`));
    if (count === 2 && PPT_KEYS.compare.test(`${titleText} ${A.sections.map(s => s.title).join(' ')}`)) add('compare', 0.86, T(`Zwei Abschnitte: „${A.sections[0].title}“ und „${A.sections[1].title}“`, `Two sections: “${A.sections[0].title}” and “${A.sections[1].title}”`));
    if (count > 6 || long || A.sections.some(s => s.lines.length > 5)) {
      add('text', 0.78, T('Abschnitte mit viel Text', 'Sections with a lot of text'));
      add('prose', 0.8, T('Abschnitte mit viel Text – als Textseite', 'Sections with a lot of text – as a text page'));
    }
  }
  if (units.length >= 2 && units.length <= 6 && units.filter(u => u.title && (u.text || u.lines.length)).length >= units.length * 0.6) add('cards', 0.78, T(`${units.length} Kästen mit Überschrift und Text`, `${units.length} boxes with heading and text`));
  if (units.length >= 2 && units.length <= 4 && avgLength > 110) add('textcols', 0.8, T(`${units.length} Textblöcke nebeneinander`, `${units.length} text blocks side by side`));
  if (n >= 2 && items.filter(item => /\?\s*$/.test(item.title || '')).length >= n * 0.6) add('qa', 0.88, T('Fragen mit Antworten', 'Questions with answers'));
  if ((units.length >= 7 || (list.length >= 7 && !A.sections)) && avgLength <= 60) add('icongrid', 0.76, T(`${n} kurze Punkte im Raster`, `${n} short points in a grid`));
  if (units.length >= 7 && avgLength > 60) {
    add('text', 0.72, T(`${units.length} Textblöcke`, `${units.length} text blocks`));
    add('prose', 0.74, T(`${units.length} Textblöcke – als Textseite`, `${units.length} text blocks – as a text page`));
  }
  if (units.length >= 2 && units.length <= 6) add('cards', 0.62, T('Kästen nebeneinander', 'Boxes side by side'));
  if (list.length >= 3 && list.length <= 6 && list.filter(item => item.text).length >= list.length * 0.7) add('cards', 0.68, T('Punkte mit Überschrift und Erklärung', 'Points with heading and explanation'));
  if (A.big) {
    const area = A.big.w * A.big.h;
    if ((area >= 0.5 && A.text.length < 160) || (area >= 0.3 && !A.text)) add('fullbleed', 0.9, T('Großes Foto mit wenig Text', 'Large photo with little text'));
    else add('media', A.text ? 0.84 : 0.7, T('Bild und Text', 'Image and text'));
  }
  if (avgLength > 150 || (list.length > 8 && avgLength > 70)) {
    add('text', 0.8, T('Längerer Fließtext', 'Longer body text'));
    add('prose', 0.82, T('Längerer Fließtext – als Textseite', 'Longer body text – as a text page'));
  }
  if (list.length >= 2 && list.length <= 6 && avgLength <= 150) add('bullets', 0.6, T(`${list.length} Aufzählungspunkte`, `${list.length} bullet points`));
  if (list.length >= 7) add('text', 0.62, T('Viele Punkte', 'Many points'));
  const single = !units.length && list.length === 1 ? list[0].raw.split(/\s+/).length : 0;
  if (single && single <= 32) add('statement', 0.78, T('Eine Aussage', 'One statement'));
  if (single >= 14 && single <= 70) add('bigtext', 0.8, T('Ein längerer Gedanke – groß gesetzt', 'One longer thought – set large'));
  if (contentless && A.title) add('statement', sentence ? 0.8 : 0.55, T('Nur eine Aussage', 'Just a statement'));
  add('bullets', 0.3, T('Aufzählung', 'Bullets'));
  add('text', 0.25, T('Text', 'Text'));
  // A layout that drops content scores lower: build the best candidates and count which words survive.
  const ranked = [...scores.values()].sort((a, b) => b.score - a.score);
  const source = pptWords(pptSourceText(model, A));
  if (source.size >= 6) {
    for (const item of ranked.slice(0, 8)) {
      try {
        const kept = pptWords(pptSlideText(convertPptSlide(model, item.layout).slide));
        item.coverage = [...source].filter(word => kept.has(word)).length / source.size;
        item.score -= 0.6 * Math.max(0, 0.85 - item.coverage);
      } catch {
        /* unbuildable candidate keeps its score */
      }
    }
  }
  return ranked.sort((a, b) => b.score - a.score);
}

const pptWords = text => new Set(String(text || '').toLowerCase().split(/[^a-zäöüß0-9]+/).filter(word => word.length >= 3));
const pptSourceText = (model, A) => [A.title, A.subtitle, A.eyebrow, A.lead, A.takeaway, ...A.units.flatMap(u => [u.value, u.date, u.title, u.text, u.name, u.role]), ...A.list.flatMap(item => [item.raw, ...(item.lines || [])]), ...(model.table || []).flat(), ...(model.smart?.items || []).flatMap(item => [item.title, ...item.children.map(child => child.title)]), ...(model.chart?.categories || [])].join(' ');
/** Visible text of a built slide (notes and technical fields left out). */
function pptSlideText(value, key = '') {
  if (['layout', 'notes', 'image', 'icon', 'coreicon', 'visual', 'side', 'loop', 'state', 'highlight', 'current', 'id'].includes(key)) return '';
  if (Array.isArray(value)) return value.map(item => pptSlideText(item)).join(' ');
  if (value && typeof value === 'object') return Object.entries(value).map(([k, v]) => pptSlideText(v, k)).join(' ');
  return typeof value === 'string' ? value : '';
}

/* Building our slide -------------------------------------------------------------------------------- */
const PPT_EN_ICONS = { security: 'shield', safety: 'shield', secure: 'shield', cost: 'euro', costs: 'euro', price: 'euro', budget: 'euro', revenue: 'money', growth: 'trend', customer: 'person', customers: 'team', people: 'team', time: 'clock', fast: 'speed', speed: 'speed', quality: 'verified', data: 'database', cloud: 'cloud', ai: 'brain', goal: 'target', goals: 'target', risk: 'warning', risks: 'warning', report: 'doc', reports: 'doc', testing: 'lab', certification: 'certificate', energy: 'energy', sustainability: 'leaf', global: 'globe', partner: 'handshake', partners: 'handshake', support: 'chat', training: 'school', learning: 'school', launch: 'rocket', plan: 'calendar', planning: 'calendar', market: 'chart', sales: 'trend', analysis: 'insights', digital: 'devices', software: 'code', automation: 'robot', production: 'factory', logistics: 'truck', compliance: 'policy', legal: 'law', innovation: 'idea' };
const PPT_DE_ICONS = { kosten: 'euro', preis: 'euro', budget: 'euro', umsatz: 'money', geld: 'money', wachstum: 'trend', steiger: 'trend', verbesser: 'trend', kunde: 'person', kunden: 'team', mitarbeit: 'team', team: 'team', prüfer: 'person', experte: 'person', daten: 'database', digital: 'devices', software: 'code', plattform: 'hub', portal: 'devices', app: 'phone', online: 'devices', automatisier: 'robot', qualität: 'verified', sicherheit: 'shield', datenschutz: 'lock', risiko: 'warning', risiken: 'warning', zeit: 'clock', warte: 'clock', dauer: 'clock', schnell: 'speed', tempo: 'speed', effizien: 'speed', bericht: 'doc', papier: 'doc', dokument: 'doc', prüfung: 'audit', prüfen: 'inspect', audit: 'audit', zertifi: 'certificate', schulung: 'school', training: 'school', lernen: 'school', wissen: 'school', innovation: 'idea', idee: 'idea', konzept: 'idea', strategie: 'target', ziel: 'target', markt: 'chart', vertrieb: 'trend', analyse: 'insights', auswert: 'insights', nachhaltig: 'leaf', energie: 'energy', partner: 'handshake', vertrag: 'handshake', service: 'chat', support: 'chat', status: 'feedback', meldung: 'feedback', rückmeld: 'feedback', kommunikation: 'chat', frage: 'question', start: 'rocket', rollout: 'rocket', launch: 'rocket', umsetz: 'rocket', einführ: 'rocket', pilot: 'science', test: 'lab', planung: 'calendar', planen: 'calendar', termin: 'calendar', buchung: 'calendar', buchen: 'calendar', kalender: 'calendar', meilenstein: 'flag', projekt: 'flag', entscheid: 'flag', produktion: 'factory', fertigung: 'factory', logistik: 'truck', lieferung: 'truck', compliance: 'policy', regel: 'policy', norm: 'policy', recht: 'law', gesetz: 'law', erfolg: 'trophy', ergebnis: 'trophy', welt: 'globe', international: 'globe', global: 'globe', standort: 'pin', region: 'map', foto: 'camera', bild: 'image', video: 'video', schnittstelle: 'api', integration: 'api', checkliste: 'checklist', aufgabe: 'checklist', medien: 'devices', system: 'hub', prozess: 'loop', ablauf: 'loop', kreislauf: 'loop', zufrieden: 'heart', vertrauen: 'heart', fahrzeug: 'car', auto: 'car', gebäude: 'building', bau: 'construction', gesundheit: 'health', medizin: 'medical', forschung: 'science', sensor: 'sensor', ki: 'brain', künstlich: 'brain', roboter: 'robot', cloud: 'cloud', sicher: 'shield' };

/** Picks a fitting icon per item from its words (German and English), without repeating icons on a slide. */
function pptIconPicker() {
  const used = new Set();
  const words = Object.entries(ICON_WORDS).map(([name, list]) => [name, list.split(' ').filter(word => word.length >= 3)]);
  const names = new Map(Object.keys(ICON_PATHS).map(name => [name.replace(/([A-Z])/g, ' $1').toLowerCase().trim(), name]));
  return (title, text = '') => {
    const split = value => String(value || '').toLowerCase().split(/[^a-zäöüß0-9]+/).filter(token => token.length >= 2);
    const tokens = [...split(title).map(token => [token, 2]), ...split(text).map(token => [token, 1])];
    const scores = new Map();
    // German compounds name their thing last (Kunden-portal is a portal), so suffix matches count more than prefixes.
    tokens.forEach(([token, weight]) => {
      const local = new Map();
      const bump = (name, value) => local.set(name, Math.max(local.get(name) || 0, value * weight));
      for (const [key, name] of Object.entries(PPT_DE_ICONS)) {
        if (token === key) bump(name, 4);
        else if (key.length >= 5 && token.endsWith(key)) bump(name, 3.5);
        else if (key.length >= 4 && token.startsWith(key)) bump(name, 2.5);
      }
      if (PPT_EN_ICONS[token]) bump(PPT_EN_ICONS[token], 3);
      if (names.has(token)) bump(names.get(token), 3);
      for (const [name, keys] of words) {
        for (const key of keys) {
          if (token === key) bump(name, 3);
          else if (key.length >= 5 && token.length > key.length && token.endsWith(key)) bump(name, 2.5);
          else if (key.length >= 5 && token.length > key.length && token.startsWith(key)) bump(name, 2);
        }
      }
      local.forEach((value, name) => scores.set(name, (scores.get(name) || 0) + value));
    });
    const best = [...scores].filter(([name]) => !used.has(name) && ICON_PATHS[name]).sort((a, b) => b[1] - a[1])[0];
    const pick = best && best[1] >= 2 ? best[0] : PPT_ICONS.find(name => !used.has(name)) || 'dot';
    used.add(pick);
    return pick;
  };
}

const pptValue = value => (Number.isFinite(value) ? formatNum(value, Number.isInteger(value) ? 0 : 1, LANG.base) : String(value ?? ''));
const pptNumberOf = item => {
  if (item.value) return { value: item.value, label: item.title, text: item.text };
  const m = pptStripMarker(item.raw || item.title).match(/^([~≈<>+\-\u2212]?\s?[€$]?\s?\d[\d.,']*\s?(?:%|x|×|k|Mio\.?|Mrd\.?|Tsd\.?|€|\$|h|Std\.?|Tage|days|Jahre|years|pp)?\+?)\s*[:\u2013\u2014-]?\s*(.*)$/i);
  if (m && /\d/.test(m[1])) {
    const rest = pptSplit(m[2]);
    return { value: m[1].trim(), label: rest.title || item.text, text: rest.title ? rest.text || item.text : '' };
  }
  return { value: '', label: item.title, text: item.text };
};
const pptShort = (text, words = 6) => {
  const list = String(text || '').split(/\s+/).filter(Boolean);
  return list.length <= words ? list.join(' ') : `${list.slice(0, words).join(' ')} …`;
};

/** The content items of a slide from its best source: SmartArt, repeated boxes, list, table rows, chart. */
function pptItemsOf(model, A) {
  if (model.smart?.items.length) return model.smart.items.map(node => ({ title: node.title, text: node.children.map(child => child.title).join(' · '), lines: node.children.map(child => child.title), raw: node.title, value: '', date: PPT_DATE.test(node.title) ? node.title : '', state: pptStatus(node.title), percent: pptPercent(node.title) }));
  if (A.units.length >= 2) return A.units.filter(unit => unit.title || unit.text || unit.value).map(unit => ({ ...unit, unit: true, raw: [unit.value, unit.title].filter(Boolean).join(' ') }));
  if (A.list.length) return A.list;
  if (model.table) return model.table.slice(1).map(row => ({ title: row[0] || '', text: row.slice(1).filter(Boolean).join(' · '), lines: row.slice(1), raw: row[0] || '', date: PPT_DATE.test(row[0] || '') ? row[0] : '' }));
  if (model.chart) return model.chart.categories.map((cat, i) => ({ title: String(cat), value: `${pptValue(model.chart.series[0].values[i])}${model.chart.unit ? ` ${model.chart.unit}` : ''}`, text: '', lines: [], raw: String(cat) }));
  return [];
}

/** Builds one slide in our style; returns the slide and the images it uses. */
function convertPptSlide(model, layout) {
  const A = model.A || (model.A = pptAnalyze(model));
  const items = pptItemsOf(model, A);
  const assets = {};
  const overflow = [];
  const icon = pptIconPicker();
  const title = A.title || '';
  const leadText = A.lead || A.takeaway;
  if (A.lead && A.takeaway) overflow.push(A.takeaway);
  const head = () => ({ ...(A.eyebrow ? { eyebrow: A.eyebrow } : {}), title, ...(A.subtitle && A.subtitle.length <= 80 ? { subtitle: A.subtitle } : {}), ...(leadText || (A.subtitle && A.subtitle.length > 80) ? { lead: leadText || A.subtitle } : {}) });
  const line = item => [item.date, item.value, item.title, item.text].filter(Boolean).join(' – ');
  // Text beside the cards: more items on open layouts, notes everywhere else – never silently dropped.
  if (A.units.length >= 2 && !model.smart && A.list.length) {
    if (['cards', 'icongrid', 'bullets', 'summary', 'media', 'text', 'prose', 'agenda'].includes(layout)) items.push(...A.list);
    else overflow.push(...A.list.map(item => [item.raw || line(item), ...(item.lines || [])].join(' ')));
  }
  const cap = (list, max) => {
    overflow.push(...list.slice(max).map(line));
    return list.slice(0, max);
  };
  const imageRef = data => {
    if (!data) return undefined;
    const id = `ppt${uid(5)}`;
    assets[id] = data;
    return `asset:${id}`;
  };
  const bigImage = () => imageRef(A.big?.data || model.pictures.find(pic => pic.data)?.data);
  const plain = item => ({ title: item.title || item.value || item.date, ...(item.text ? { text: item.text } : {}) });
  const chartRows = () => {
    if (model.chart) return model.chart.categories.map((label, i) => ({ label: String(label), value: `${pptValue(model.chart.series[0].values[i])}${model.chart.unit ? ` ${model.chart.unit}` : ''}` }));
    if (model.table && model.table[0]?.length >= 2) return model.table.slice(1).map(row => ({ label: row[0], value: row[1] }));
    return items.map(pptNumberOf).map(item => ({ label: item.label || item.text, value: item.value || '0' }));
  };
  let slide;
  switch (layout) {
    case 'title': {
      const lines = [A.lead, ...A.list.map(item => item.raw), ...A.units.map(unit => [unit.title, unit.text].filter(Boolean).join(' ')), A.takeaway].filter(Boolean);
      const eyebrow = A.eyebrow || lines.find(text => text.length <= 70 && /\b(19|20)\d{2}\b|·|\s\|\s/.test(text));
      const rest = lines.filter(text => text !== eyebrow);
      slide = { ...(eyebrow ? { eyebrow } : {}), title: title || rest.shift() || '', subtitle: A.subtitle || rest.shift() || '', ...(rest.length ? { lead: rest.join(' · ') } : {}) };
      const image = A.big ? bigImage() : undefined;
      if (image) Object.assign(slide, { visual: 'image', image });
      break;
    }
    case 'chapter': {
      const m = title.match(/^(\d{1,2})[.:)\s]+(.+)$/);
      slide = { title: m ? m[2] : title || A.list[0]?.raw || '', ...(m || A.number ? { number: m ? m[1] : A.number } : {}), ...(A.subtitle || A.lead || A.list[0] ? { lead: A.subtitle || A.lead || (title ? A.list.map(item => item.raw).join(' ') : '') } : {}) };
      break;
    }
    case 'statement': {
      const texts = [A.lead, ...items.map(item => [item.title, item.text].filter(Boolean).join(' '))].filter(Boolean);
      slide = texts.length ? { ...(title ? { eyebrow: title } : {}), text: texts[0], ...(texts[1] && texts[1].length <= 120 ? { accent: texts[1] } : {}) } : { text: title || A.subtitle };
      overflow.push(...texts.slice(texts[1] && texts[1].length <= 120 ? 2 : 1));
      break;
    }
    case 'bigtext': {
      const texts = [A.lead, ...items.map(item => item.raw || [item.title, item.text].filter(Boolean).join(' '))].filter(Boolean);
      slide = { ...(title ? { eyebrow: title } : {}), text: texts[0] || title || A.subtitle };
      overflow.push(...texts.slice(1));
      break;
    }
    case 'prose': {
      const lines = items.map(item => {
        if (item.section) return [`### ${item.title}`, ...item.lines.map(text => `- ${text}`)].join('\n');
        if (item.unit && item.title && item.text) return `### ${item.title}\n${item.text}`;
        return [item.raw || [item.title, item.text].filter(Boolean).join(': '), ...(item.raw ? item.lines || [] : [])].join(' ');
      });
      const body = lines.join('\n') || A.text;
      slide = { ...head(), body, columns: body.length > 950 ? 3 : body.length > 380 ? 2 : 1 };
      break;
    }
    case 'textcols':
      slide = { ...head(), items: cap(items, 4).map(item => ({ title: item.title || item.value || '', ...(item.lines?.length > 1 ? { text: item.lines.map(text => `- ${text}`).join('\n') } : item.text ? { text: item.text } : {}) })) };
      break;
    case 'qa':
      slide = { ...head(), items: cap(items, 8).map(item => ({ title: item.title, ...(item.text ? { text: item.text } : {}) })) };
      break;
    case 'quote': {
      const texts = [...A.list.map(item => item.raw), ...A.units.flatMap(unit => [unit.title, unit.text]), A.lead].filter(Boolean);
      const quote = texts.find(text => PPT_QUOTE.test(text)) || [...texts].sort((a, b) => b.length - a.length)[0] || title;
      const attribution = texts.find(text => text !== quote && /^[\u2013\u2014-]\s*\S/.test(text)) || texts.find(text => text !== quote && text.length <= 80) || '';
      const [name, ...role] = attribution.replace(/^[\u2013\u2014-]\s*/, '').split(/,\s*/);
      const portrait = model.pictures.find(pic => pic.data && Math.abs(pic.w / pic.h - 1) < 0.5 && pic.w * pic.h < 0.12);
      slide = { quote: quote.replace(/^[\u201e"\u201c\u00bb\u00ab\u2018\u201a']+|[\u201c"\u201d\u00ab\u00bb\u2019']+$/g, '').trim(), ...(name ? { name: name.trim() } : {}), ...(role.length ? { role: role.join(', ').trim() } : {}), ...(portrait ? { image: imageRef(portrait.data) } : {}) };
      break;
    }
    case 'bullets':
      slide = { ...head(), items: cap(items, 6).map(plain) };
      if (A.big?.data) slide.image = bigImage();
      break;
    case 'cards':
      slide = { ...head(), items: cap(items, 6).map(item => ({ icon: icon(item.title, item.text), ...plain(item), ...(item.value || item.date ? { tag: item.value || item.date } : {}) })) };
      break;
    case 'icongrid':
      slide = { ...head(), items: cap(items, 12).map(item => ({ icon: icon(item.title, item.text), title: pptShort(item.title, 5), ...(item.text ? { text: pptShort(item.text, 8) } : {}) })) };
      overflow.push(...items.slice(0, 12).filter(item => item.text.split(/\s+/).length > 8 || item.title.split(/\s+/).length > 5).map(line));
      break;
    case 'checklist':
      slide = { ...head(), items: cap(items, 10).map(item => ({ title: pptStripMarker(item.title).replace(/\s*[(\[]?(erledigt|offen|in arbeit|done|open|in progress)[)\]]?\s*$/i, ''), ...(item.text ? { text: item.text } : {}), state: item.state || 'open', ...(item.date ? { tag: item.date } : {}) })) };
      break;
    case 'process':
      slide = { ...head(), items: cap(items, 6).map(item => ({ icon: icon(item.title, item.text), ...plain(item) })) };
      if (PPT_KEYS.cycle.test(A.text)) slide.loop = 'yes';
      break;
    case 'cycle':
      slide = { ...head(), core: model.smart?.core || (title && title.split(/\s+/).length <= 2 ? title : T('Kreislauf', 'Cycle')), coreicon: 'loop', items: cap(items, 6).map(item => ({ icon: icon(item.title, item.text), ...plain(item) })) };
      break;
    case 'timeline': {
      const dated = items.map(item => (item.date ? item : { ...item, ...(item.raw?.match(PPT_DATE_START) ? { date: item.raw.match(PPT_DATE_START)[1], title: pptSplit(item.raw.match(PPT_DATE_START)[2]).title } : {}) }));
      const nowIndex = dated.findIndex(item => /heute|today|jetzt|now/i.test(`${item.date} ${item.title}`));
      slide = { ...head(), items: cap(dated, 7).map(item => ({ date: item.date || '', title: item.title, ...(item.text ? { text: item.text } : {}) })), ...(nowIndex >= 0 && nowIndex < 7 ? { current: nowIndex + 1 } : {}) };
      break;
    }
    case 'stairs':
      slide = { ...head(), items: cap(items, 6).map(plain) };
      break;
    case 'agenda':
      slide = { title: title || L('agenda'), items: cap(items, 8).map(item => ({ title: pptStripMarker(item.title), ...(item.text ? { text: item.text } : {}), ...(item.date || item.value ? { tag: item.date || item.value } : {}) })) };
      break;
    case 'stats':
      slide = { ...head(), items: cap(items, 4).map(pptNumberOf).map(item => ({ value: item.value || '–', label: item.label, ...(item.text ? { text: item.text } : {}) })) };
      break;
    case 'kpi':
      slide = { ...head(), items: cap(items, 6).map(pptNumberOf).map(item => ({ label: item.label, value: item.value || '–', ...(item.text ? { note: item.text } : {}) })) };
      break;
    case 'rings':
      slide = { ...head(), items: cap(items, 4).map(pptNumberOf).map(item => ({ value: item.value || '0 %', label: item.label, ...(item.text ? { text: item.text } : {}) })) };
      break;
    case 'versus':
      slide = { ...head(), items: cap(items, 3).map(pptNumberOf).map(item => ({ label: item.label, value: item.value || '–', ...(item.text ? { text: item.text } : {}) })), highlight: Math.min(items.length, 3) };
      break;
    case 'progress':
      slide = { ...head(), items: cap(items, 7).map(item => ({ title: item.title.replace(/\s*[:\u2013-]?\s*\d{1,3}(?:[.,]\d+)?\s?%\s*$/, ''), ...(item.text && !/^\d{1,3}(?:[.,]\d+)?\s?%$/.test(item.text.trim()) ? { text: item.text.replace(/\s*\d{1,3}(?:[.,]\d+)?\s?%\s*$/, '') } : {}), value: `${item.percent ?? 0} %`, ...(item.state === 'risk' ? { state: 'rot' } : item.state === 'done' ? { state: 'grün' } : {}) })) };
      break;
    case 'compare': {
      const columns = A.columns || [{ heading: '', lines: items.slice(0, Math.ceil(items.length / 2)).map(line) }, { heading: '', lines: items.slice(Math.ceil(items.length / 2)).map(line) }];
      const side = column => column.lines.slice(0, 4).map(text => plain(pptSplit(text)));
      overflow.push(...columns.flatMap(column => column.lines.slice(4)));
      slide = { ...head(), ...(columns[0].heading ? { left: columns[0].heading } : {}), leftitems: side(columns[0]), ...(columns[1].heading ? { right: columns[1].heading } : {}), rightitems: side(columns[1]) };
      break;
    }
    case 'swot': {
      const keys = [['strengths', /stärken|strengths/i], ['weaknesses', /schwächen|weaknesses/i], ['opportunities', /chancen|opportunities/i], ['threats', /risiken|bedrohungen|threats/i]];
      slide = { ...head() };
      const pool = items.length ? items : [];
      keys.forEach(([key, re], i) => {
        const found = pool.find(item => re.test(item.title)) || pool[i];
        if (found) slide[key] = (found.lines.length ? found.lines : found.text ? found.text.split(/\s*[;·]\s*|\.\s+/) : []).filter(Boolean).slice(0, 5).map(text => ({ title: text }));
      });
      break;
    }
    case 'matrix':
      slide = { ...head(), items: cap(items, 4).map(plain) };
      break;
    case 'pyramid':
      slide = { ...head(), items: cap(items, 5).map(plain) };
      break;
    case 'funnel':
      slide = { ...head(), items: cap(items, 6).map(pptNumberOf).map(item => ({ label: item.label, value: item.value || '', ...(item.text ? { text: item.text } : {}) })) };
      break;
    case 'tree':
      slide = { ...head(), core: model.smart?.core || pptShort(title, 4), coreicon: 'hub', items: cap(items, 5).map(item => ({ icon: icon(item.title, item.text), title: item.title, ...(item.lines?.length ? { features: item.lines.slice(0, 4).join(' | ') } : item.text ? { text: item.text } : {}) })) };
      break;
    case 'venn':
      slide = { ...head(), items: cap(items, 3).map(plain), ...(model.smart?.core ? { core: model.smart.core } : {}) };
      break;
    case 'options':
      slide = { ...head(), items: cap(items, 4).map(item => ({ title: item.title, ...(item.value ? { value: item.value } : {}), ...(item.lines?.length ? { features: item.lines.slice(0, 5).join(' | ') } : item.text ? { text: item.text } : {}) })), highlight: Math.min(2, items.length) };
      break;
    case 'summary': {
      const kpis = items.filter(item => item.value).slice(0, 4);
      const points = items.filter(item => !item.value);
      const recommendation = points.find(item => /empfehl|recommend|nächste|next step|wir schlagen|entscheidung/i.test(`${item.title} ${item.text}`));
      slide = { ...head(), items: cap(points.filter(item => item !== recommendation), 4).map(item => ({ icon: icon(item.title, item.text), ...plain(item) })), ...(kpis.length ? { kpis: kpis.map(item => ({ value: item.value, label: item.title })) } : {}), ...(recommendation ? { recommendation: line(recommendation) } : {}) };
      break;
    }
    case 'table':
      if (model.table) {
        const width = Math.max(...model.table.map(row => row.length));
        const rows = model.table.map(row => [...row, ...Array(width - row.length).fill('')]);
        slide = { ...head(), labels: rows[0].map(cell => cell || ' ').join(' | '), items: cap(rows.slice(1).map(row => ({ title: row[0] || '–', values: row.slice(1).map(cell => cell || '–').join(' | '), raw: row.join(' ') })), 9).map(({ raw, ...row }) => row) };
      } else if (model.chart && model.chart.series.length > 1) {
        slide = { ...head(), labels: ['', ...model.chart.series.map(s => s.name || '')].join(' | '), items: cap(model.chart.categories.map((cat, i) => ({ title: String(cat), values: model.chart.series.map(s => `${pptValue(s.values[i])}${model.chart.unit ? ` ${model.chart.unit}` : ''}`).join(' | '), raw: String(cat) })), 9).map(({ raw, ...row }) => row) };
      } else {
        slide = { ...head(), labels: `${T('Punkt', 'Point')} | ${T('Details', 'Details')}`, items: cap(items, 9).map(item => ({ title: item.title, values: item.text || item.value || '–' })) };
      }
      break;
    case 'columns':
    case 'chart':
    case 'donut':
      slide = { ...head(), items: chartRows().slice(0, layout === 'columns' ? 12 : layout === 'chart' ? 8 : 6) };
      if (layout === 'donut' && slide.items.length) {
        const top = slide.items.reduce((best, item) => (parseNum(item.value) > parseNum(best.value) ? item : best));
        Object.assign(slide, { center: top.value, centerlabel: top.label });
      } else if (model.chart?.series[0]?.name && model.chart.series[0].name !== title) slide.unit = model.chart.series[0].name;
      if (model.chart && model.chart.series.length > 1) overflow.push(T(`Weitere Reihen im Original: ${model.chart.series.slice(1).map(s => s.name).join(', ')}`, `More series in the original: ${model.chart.series.slice(1).map(s => s.name).join(', ')}`));
      break;
    case 'line':
      slide = model.chart
        ? { ...head(), labels: model.chart.categories.join(' | '), items: model.chart.series.slice(0, 4).map(series => ({ label: series.name || title, values: series.values.map(pptValue).join(' | ') })), ...(model.chart.unit ? { unit: model.chart.unit } : {}) }
        : { ...head(), labels: chartRows().map(row => row.label).join(' | '), items: [{ label: title || T('Reihe', 'Series'), values: chartRows().map(row => row.value).join(' | ') }] };
      break;
    case 'people':
      slide = { ...head(), items: cap(items, 6).map(item => ({ name: item.name || item.title, ...(item.role || item.text ? { role: item.role || pptShort(item.text, 8) } : {}), ...(item.role && item.text ? { text: item.text } : {}), ...(item.image ? { image: imageRef(item.image) } : {}) })) };
      break;
    case 'media': {
      const image = bigImage();
      slide = { ...head(), ...(image ? { image } : {}), ...(A.big && A.big.x + A.big.w / 2 < 0.5 ? { side: 'left' } : {}), items: cap(items, 4).map(item => ({ title: item.title, ...(item.text ? { text: item.text } : {}) })) };
      break;
    }
    case 'fullbleed': {
      const sub = [A.subtitle, leadText, items[0]?.title, items[0]?.text].find(text => text && text !== title);
      const image = bigImage();
      slide = { title: title || items[0]?.title || '', ...(sub ? { subtitle: sub } : {}), ...(image ? { image } : {}) };
      overflow.push(...items.map(line).filter(text => !text.includes(sub || '\u0000')));
      break;
    }
    case 'closing': {
      const texts = items.map(item => item.raw || item.title).concat(A.lead ? [A.lead] : []);
      const contacts = texts.filter(text => PPT_CONTACT.test(text));
      const rest = texts.filter(text => !contacts.includes(text));
      const sub = A.subtitle || (rest[0] && rest[0].split(/\s+/).length <= 4 ? rest.shift() : '');
      slide = { title: title || L('thanks'), ...(sub ? { subtitle: sub } : {}), ...(rest.length ? { lead: rest.join(' ') } : {}), ...(contacts.length ? { contacts: contacts.slice(0, 4).map(text => ({ title: text })) } : {}) };
      break;
    }
    default:
      slide = { ...head(), body: items.map(item => (item.section ? `**${item.title}** ${item.lines.join(' · ')}` : item.unit && item.title && item.text ? `**${item.title}** ${item.text}` : [item.raw || [item.title, item.text].filter(Boolean).join(': '), ...(item.raw ? item.lines || [] : [])].join(' '))).join('\n') || A.text };
      layout = 'text';
  }
  if (A.source) {
    if (PPT_SOURCE_LAYOUTS.has(layout)) slide.source = A.source;
    else overflow.push(`${T('Quelle', 'Source')}: ${A.source}`);
  }
  const notes = [model.notes, overflow.filter(Boolean).length ? `${T('Weitere Inhalte aus der PowerPoint-Folie:', 'More content from the PowerPoint slide:')}\n${overflow.filter(Boolean).map(text => `- ${text}`).join('\n')}` : ''].filter(Boolean).join('\n\n');
  const prune = value => (Array.isArray(value) ? value.map(prune) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => [k, prune(v)])) : value);
  return { slide: prune({ layout, ...slide, notes }), assets };
}

/* Dialog ------------------------------------------------------------------------------------------ */
function openPptxImport(file) {
  commitActiveEdit();
  const modal = openModal(
    `<div class="kn-ppt"><header class="kn-modal-head"><div><strong>${esc(T('PowerPoint \u00fcbernehmen', 'Import PowerPoint'))}</strong><span class="kn-ppt-sub">${esc(T('Inhalte einer .pptx-Datei in unseren Stil \u00fcbertragen \u2013 alles bleibt auf diesem Rechner.', 'Bring the content of a .pptx file into our style \u2013 everything stays on your computer.'))}</span></div><button type="button" class="kn-icon-btn" data-close aria-label="${esc(L('close'))}">${icon('close')}</button></header>
  <div class="kn-ppt-body kn-scroll"><label class="kn-ppt-drop">${icon('upload')}<b>${esc(T('PowerPoint-Datei w\u00e4hlen oder hierher ziehen', 'Choose a PowerPoint file or drop it here'))}</b><span>.pptx</span><input type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden></label></div>
  <footer class="kn-modal-foot" hidden><label class="kn-ppt-opt"><input type="checkbox" data-ppt-all><span>${esc(T('Alle', 'All'))}</span></label><label class="kn-ppt-opt"><input type="checkbox" data-ppt-replace${DECK.slides.length <= 1 ? ' checked' : ''}><span>${esc(T('Bestehende Folien ersetzen', 'Replace existing slides'))}</span></label><span class="kn-grid-count"></span><button type="button" class="kn-btn is-primary" data-ppt-go>${icon('check')}<span></span></button></footer></div>`,
    'is-wide is-ppt',
  );
  const body = modal.querySelector('.kn-ppt-body');
  const input = modal.querySelector('input[type="file"]');
  input.addEventListener('change', () => input.files[0] && load(input.files[0]));
  body.addEventListener('dragover', event => event.preventDefault());
  body.addEventListener('drop', event => {
    event.preventDefault();
    const dropped = event.dataTransfer.files[0];
    if (dropped) load(dropped);
  });
  let models = [];
  const choices = [];
  const options = model => {
    const current = choices[model.index].layout;
    const top = model.rank.slice(0, 4);
    const label = name => esc(L(`layout.${name}`));
    const rest = PPT_TARGETS.filter(name => !top.some(item => item.layout === name)).sort((a, b) => L(`layout.${a}`).localeCompare(L(`layout.${b}`)));
    return `<optgroup label="${esc(T('Vorschl\u00e4ge', 'Suggestions'))}">${top.map((item, i) => `<option value="${item.layout}"${item.layout === current ? ' selected' : ''}>${i === 0 ? '\u2605 ' : ''}${label(item.layout)}</option>`).join('')}</optgroup><optgroup label="${esc(T('Alle Layouts', 'All layouts'))}">${rest.map(name => `<option value="${name}"${name === current ? ' selected' : ''}>${label(name)}</option>`).join('')}</optgroup>`;
  };
  async function load(source) {
    body.innerHTML = `<p class="kn-ppt-status">${esc(T('Lese PowerPoint \u2026', 'Reading PowerPoint \u2026'))}</p>`;
    try {
      models = await parsePptx(await source.arrayBuffer(), (n, total) => {
        const status = body.querySelector('.kn-ppt-status');
        if (status) status.textContent = T(`Lese Folie ${n} von ${total} \u2026`, `Reading slide ${n} of ${total} \u2026`);
      });
    } catch {
      body.innerHTML = `<p class="kn-ppt-status is-error">${esc(T('Diese Datei konnte nicht gelesen werden. Bitte eine .pptx-Datei (PowerPoint 2007 oder neuer) w\u00e4hlen.', 'This file could not be read. Please choose a .pptx file (PowerPoint 2007 or newer).'))}</p>`;
      return;
    }
    if (!models.length) {
      body.innerHTML = `<p class="kn-ppt-status is-error">${esc(T('Keine Folien gefunden.', 'No slides found.'))}</p>`;
      return;
    }
    const hidden = models.filter(model => model.hidden).length;
    const steps = models.filter(model => model.buildOf !== undefined || model.repeatOf !== undefined).length;
    modal.querySelector('.kn-ppt-sub').textContent = T(`${models.length} Folien gefunden${hidden ? ` (${hidden} ausgeblendet)` : ''}${steps ? ` \u00b7 ${steps} Aufbau-Schritte/Wiederholungen abgew\u00e4hlt` : ''} \u00b7 je Folie ein Vorschlag mit Begr\u00fcndung, frei \u00e4nderbar`, `${models.length} slides found${hidden ? ` (${hidden} hidden)` : ''}${steps ? ` \u00b7 ${steps} build-up steps/repeats unticked` : ''} \u00b7 one suggestion with reason per slide, change it freely`);
    models.forEach(model => (choices[model.index] = { pick: !model.hidden && model.buildOf === undefined && model.repeatOf === undefined, layout: model.rank[0]?.layout || 'bullets' }));
    body.innerHTML = `<div class="kn-ppt-list">${models
      .map(model => {
        const shown = model.pictures.filter(pic => pic.data && !pic.chrome).length;
        const badges = [model.hidden && T('ausgeblendet', 'hidden'), model.buildOf !== undefined && T(`Aufbau-Schritt \u2013 vollst\u00e4ndig auf Folie ${pad(model.buildOf + 1)}`, `Build-up step \u2013 complete on slide ${pad(model.buildOf + 1)}`), model.repeatOf !== undefined && T(`Wiederholung von Folie ${pad(model.repeatOf + 1)}`, `Repeats slide ${pad(model.repeatOf + 1)}`), model.table && T('Tabelle', 'Table'), model.chart && T('Diagramm', 'Chart'), model.smart && 'SmartArt', shown && `${T('Bilder', 'Images')} \u00d7${shown}`, model.notes && T('Notizen', 'Notes')].filter(Boolean);
        const preview = [model.A.lead, ...pptItemsOf(model, model.A).slice(0, 4).map(item => [item.value || item.date, item.title].filter(Boolean).join(' '))].filter(Boolean).join(' \u00b7 ');
        return `<div class="kn-ppt-row" data-row="${model.index}"><label class="kn-ppt-check"><input type="checkbox" data-pick="${model.index}"${choices[model.index].pick ? ' checked' : ''}><b>${pad(model.index + 1)}</b></label><div class="kn-ppt-src"><strong>${esc(model.A.title || model.subtitle || T('(ohne Titel)', '(untitled)'))}</strong><span>${esc(preview.slice(0, 170))}</span>${badges.length ? `<em>${badges.map(badge => `<i>${esc(badge)}</i>`).join('')}</em>` : ''}</div><span class="kn-ppt-arrow">${icon('arrowForward')}</span><div class="kn-ppt-map"><select data-layout="${model.index}">${options(model)}</select><small class="kn-ppt-why">${esc(T('Erkannt: ', 'Detected: '))}${esc(model.rank[0]?.why || '')}</small></div>${thumbHTML()}</div>`;
      })
      .join('')}</div>`;
    modal.querySelector('.kn-modal-foot').hidden = false;
    body.querySelectorAll('.kn-ppt-row').forEach(row => drawThumb(Number(row.dataset.row)));
    update();
  }
  function drawThumb(index) {
    const row = body.querySelector(`[data-row="${index}"]`);
    const canvas = row?.querySelector('.kn-thumb-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.kn-slide').forEach(el => el.remove());
    const { slide, assets } = convertPptSlide(models[index], choices[index].layout);
    Object.assign(DECK.assets, assets);
    try {
      const view = withUid(localized(slide));
      const { el, builds } = slideElementFor(view, S.index, { static: true, fit: fitFor(view, S.index) });
      applyBuild(el, builds - 1);
      canvas.appendChild(el);
    } catch {
      /* preview only */
    }
  }
  function update() {
    const count = choices.filter(choice => choice && choice.pick).length;
    modal.querySelector('[data-ppt-go] span').textContent = T(`${count} Folien \u00fcbernehmen`, `Import ${count} slides`);
    modal.querySelector('[data-ppt-go]').disabled = !count;
    modal.querySelector('[data-ppt-all]').checked = count === models.length;
  }
  modal.addEventListener('change', event => {
    const target = event.target;
    if (target.dataset.pick !== undefined) choices[Number(target.dataset.pick)].pick = target.checked;
    else if (target.dataset.layout !== undefined) {
      const index = Number(target.dataset.layout);
      choices[index].layout = target.value;
      const reason = models[index].rank.find(item => item.layout === target.value);
      target.parentElement.querySelector('.kn-ppt-why').textContent = reason ? `${T('Passt, weil: ', 'Fits because: ')}${reason.why}` : T('Eigene Wahl', 'Your choice');
      drawThumb(index);
    } else if (target.dataset.pptAll !== undefined) {
      choices.forEach(choice => choice && (choice.pick = target.checked));
      body.querySelectorAll('[data-pick]').forEach(box => (box.checked = target.checked));
    }
    update();
  });
  modal.querySelector('[data-ppt-go]').addEventListener('click', () => {
    const picked = models.filter(model => choices[model.index].pick);
    if (!picked.length) return;
    const replace = modal.querySelector('[data-ppt-replace]').checked;
    pushUndo();
    const slides = picked.map(model => {
      const { slide, assets } = convertPptSlide(model, choices[model.index].layout);
      Object.assign(DECK.assets, assets);
      // Slides hidden in PowerPoint stay hidden while presenting.
      if (model.hidden) slide.hidden = 'yes';
      return ensureSlideId(withUid(slide));
    });
    closeModal();
    const at = replace ? 0 : S.index + 1;
    if (replace) {
      DECK.slides = slides;
      const first = picked.find(model => choices[model.index].layout === 'title');
      if (first?.A.title) DECK.meta.title = first.A.title;
    } else DECK.slides.splice(at, 0, ...slides);
    markDirty();
    show(at, 0, false);
    toast(T(`${slides.length} Folien aus PowerPoint \u00fcbernommen \u2013 Texte, Tabellen, Diagramme, Bilder und Notizen. Bitte kurz pr\u00fcfen.`, `${slides.length} slides imported from PowerPoint \u2013 texts, tables, charts, images and notes. Please give them a quick check.`), 5200);
  });
  if (file) load(file);
}

