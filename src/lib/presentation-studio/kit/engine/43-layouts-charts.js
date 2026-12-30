/* More charts: stacked, bubble, radar, gauge, sankey, treemap, slope, pictogram, heatmap, calendar. Every number that is
   drawn also stands in the script and is written next to its mark; colours come from the palette of the deck (--p1 … --p6). */
const chartText = (s, r) => `${r.heading()}${r.t('p', 'kn-unit', 'unit', s.unit, { at: 0, d: 400, ph: L('ph.unit') })}`;
const chartSource = (s, r) => r.t('p', 'X-source', 'source', s.source, { at: 0, d: 700, ph: L('ph.source') });
const legendOf = (names, path) => (names.length > 1 ? `<ul class="X-legend">${names.map((name, i) => `<li style="${tintOf(i)}"><i></i><span data-f="${path(i)}">${esc(name)}</span></li>`).join('')}</ul>` : '');

/* stacked ------------------------------------------------------------------------------------ */
defineLayout('stacked', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const names = pipes(s.labels).slice(0, 6);
    const items = (s.items || []).slice(0, 7);
    const rows = items.map(item => pipes(item.values).slice(0, 6));
    const sums = rows.map(row => row.reduce((sum, v) => sum + Math.max(numOf(v, ctx.lang), 0), 0));
    const top = Math.max(...sums, 1);
    const bars = items
      .map((item, i) => {
        const parts = rows[i]
          .map((value, j) => {
            const size = (Math.max(numOf(value, ctx.lang), 0) / top) * 100;
            return size > 0 ? `<b style="flex-basis:${size.toFixed(2)}%;${tintOf(j)}"><span data-f="items.${i}.values|${j}">${size >= 4.5 ? esc(value) : ''}</span></b>` : '';
          })
          .join('');
        return `<li data-item="items.${i}">${r.t('strong', '', `items.${i}.label`, item.label || item.title, { ph: L('ph.label') })}<div${r.attrs({ ...itemBuild(r, i, 240, 90), fx: 'right' })}>${parts}</div></li>`;
      })
      .join('');
    return `<div class="X L-stacked"><div class="X-top">${chartText(s, r)}${legendOf(names, i => `labels|${i}`)}</div><ol class="X-stacks" data-list="items">${bars}</ol>${chartSource(s, r)}</div>`;
  },
  sample: () => ({ eyebrow: 'Zusammensetzung', title: 'Der Anteil der Beratung wächst.', unit: 'Umsatz in Mio. €', labels: 'Beratung | Training | Software', items: [{ label: '2024', values: '4 | 3 | 1' }, { label: '2025', values: '6 | 3 | 2' }, { label: '2026', values: '9 | 4 | 3' }], source: 'Beispieldaten' }),
});

/* bubble ------------------------------------------------------------------------------------- */
defineLayout('bubble', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 9);
    const most = Math.max(...items.map(item => numOf(item.value, ctx.lang)), 1);
    const order = items.map((_, i) => i).sort((a, b) => numOf(items[b].value, ctx.lang) - numOf(items[a].value, ctx.lang));
    const bubbles = order
      .map(i => {
        const item = items[i];
        const size = 66 + Math.sqrt(Math.max(numOf(item.value, ctx.lang), 0) / most) * 170;
        const x = 5 + clamp(numOf(item.x, ctx.lang), 0, 100) * 0.88;
        const y = 90 - clamp(numOf(item.y, ctx.lang), 0, 100) * 0.8;
        const inside = size >= 190 && String(item.title || item.label || '').length < 12;
        return `<div class="X-bubble${inside ? ' is-inside' : ''}" data-item="items.${i}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--s:${size.toFixed(0)}px;${tintOf(i)}"><i${r.attrs({ ...itemBuild(r, i, 240, 90), fx: 'pop' })}>${r.t('b', '', `items.${i}.value`, item.value, { ph: '0' })}</i>${r.t('strong', '', `items.${i}.title`, item.title || item.label, { ph: L('ph.label') })}</div>`;
      })
      .join('');
    return `<div class="X L-bubble"><div class="X-top">${chartText(s, r)}</div><div class="X-plot" data-list="items">${bubbles}${r.t('span', 'X-axis-top', 'yaxis', s.yaxis, { ph: T('Achse', 'Axis') })}${r.t('span', 'X-axis-end', 'xaxis', s.xaxis, { ph: T('Achse', 'Axis') })}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Portfolio', title: 'Wo sich Einsatz lohnt.', yaxis: 'Nutzen', xaxis: 'Machbarkeit', unit: 'Größe: Aufwand in Tagen', items: [{ title: 'Portal', value: '40', x: '35', y: '85' }, { title: 'Vorlagen', value: '8', x: '88', y: '70' }, { title: 'Suche', value: '20', x: '65', y: '48' }, { title: 'Archiv', value: '30', x: '25', y: '22' }] }),
});

/* radar -------------------------------------------------------------------------------------- */
defineLayout('radar', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const axes = pipes(s.labels).slice(0, 8);
    const n = Math.max(axes.length, 3);
    const max = r.has(s.max) ? numOf(s.max, ctx.lang) : 5;
    const items = (s.items || []).slice(0, 3);
    const point = (i, value) => {
      const angle = ((i * 2) / n - 0.5) * Math.PI;
      return [400 + Math.cos(angle) * value * 292, 400 + Math.sin(angle) * value * 292];
    };
    const shape = values => `M${values.map((v, i) => point(i, v).map(f1).join(' ')).join('L')}Z`;
    const web = [0.2, 0.4, 0.6, 0.8, 1].map(v => `<path class="X-web" d="${shape(Array(n).fill(v))}"/>`).join('') + axes.map((_, i) => `<path class="X-web" d="M400 400L${point(i, 1).map(f1).join(' ')}"/>`).join('');
    const areas = items
      .map((item, i) => {
        const values = pipes(item.values).map(v => clamp(numOf(v, ctx.lang) / (max || 1), 0, 1));
        while (values.length < n) values.push(0);
        const color = `var(--p${i + 1})`;
        return `<g class="X-shape"${r.attrs({ ...itemBuild(r, i, 260, 260), fx: 'zoom', style: `fill:${color};stroke:${color}` })}><path d="${shape(values.slice(0, n))}"/>${values.slice(0, n).map((v, j) => `<circle cx="${f1(point(j, v)[0])}" cy="${f1(point(j, v)[1])}" r="9"/>`).join('')}</g>`;
      })
      .join('');
    const names = axes
      .map((name, i) => {
        const [x, y] = point(i, 1.12);
        const side = x > 430 ? 'is-right' : x < 370 ? 'is-left' : y < 400 ? 'is-top' : 'is-bottom';
        return `<span class="${side}" style="left:${f1(x / 8)}%;top:${f1(y / 8)}%" data-f="labels|${i}">${esc(name)}</span>`;
      })
      .join('');
    const legend = items
      .map((item, i) => `<li data-item="items.${i}"${r.attrs({ ...itemBuild(r, i, 260, 260), style: `${tintOf(i)}` })}><i></i>${r.t('strong', '', `items.${i}.label`, item.label || item.title, { ph: L('ph.label') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</li>`)
      .join('');
    return `<div class="X L-radar"><div class="X-side">${chartText(s, r)}<ul class="X-keys" data-list="items">${legend}</ul></div><div class="X-net"><svg viewBox="0 0 800 800" aria-hidden="true">${web}${areas}</svg>${names}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Reifegrad', title: 'Führung und Feedback legen zu.', labels: 'Ziele | Rollen | Feedback | Werkzeuge | Tempo | Lernen', max: '5', items: [{ label: 'Heute', values: '4 | 3 | 4 | 3 | 3 | 4' }, { label: 'Vor einem Jahr', values: '2 | 2 | 1 | 3 | 2 | 2' }] }),
});

/* gauge -------------------------------------------------------------------------------------- */
defineLayout('gauge', {
  tint: true,
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 3);
    const max = r.has(s.max) ? numOf(s.max, ctx.lang) : 100;
    const target = r.has(s.target) ? clamp(numOf(s.target, ctx.lang) / (max || 1), 0, 1) : null;
    const dials = items
      .map((item, i) => {
        const share = clamp(numOf(item.value, ctx.lang) / (max || 1), 0, 1);
        const mark = target === null ? '' : `<g transform="rotate(${(target * 180 - 90).toFixed(1)} 100 100)"><path class="X-goal" d="M100 0V36"/></g>`;
        return `<article data-item="items.${i}" style="${tintOf(i)}"><div class="X-dial"><svg viewBox="0 0 200 104" aria-hidden="true"><path class="X-rest" d="M18 100A82 82 0 0 1 182 100" pathLength="1"/><path class="X-fill" style="--v:${share.toFixed(4)}" d="M18 100A82 82 0 0 1 182 100" pathLength="1"${r.attrs({ at: 0, d: 260 + i * 160, fx: 'fade' }).replace(/ style="([^"]*)"/, '')}/>${mark}</svg>${r.t('b', 'kn-count', `items.${i}.value`, item.value, { ph: '0' })}</div>${r.t('h3', '', `items.${i}.label`, item.label || item.title, { ph: L('ph.label') })}${r.t('p', '', `items.${i}.text`, item.text, { ph: L('ph.text') })}</article>`;
      })
      .join('');
    return `<div class="X L-gauge">${chartText(s, r)}<div class="X-dials n-${items.length}" data-list="items">${dials}</div>${target === null ? '' : `<p class="X-target"><i></i>${r.t('span', '', 'targetlabel', s.targetlabel || `${L('target')} ${s.target}`)}</p>`}${chartSource(s, r)}</div>`;
  },
  sample: () => ({ eyebrow: 'Auf einen Blick', title: 'Drei Werte zeigen den Stand.', max: '100', target: '80', targetlabel: 'Ziel: 80 %', items: [{ label: 'Pünktlich geliefert', value: '92 %' }, { label: 'Am selben Tag beantwortet', value: '74 %' }, { label: 'Weiterempfehlung', value: '61 %' }], source: 'Beispieldaten' }),
});

/* sankey ------------------------------------------------------------------------------------- */
/** Nodes with column, place and size from flows {from, to, value}. */
function sankeyPlan(flows, W, H) {
  const nodes = new Map();
  const node = name => {
    if (!nodes.has(name)) nodes.set(name, { name, level: 0, out: 0, in: 0 });
    return nodes.get(name);
  };
  for (const flow of flows) {
    node(flow.from).out += flow.value;
    node(flow.to).in += flow.value;
  }
  for (let round = 0; round < nodes.size; round += 1) {
    for (const flow of flows) node(flow.to).level = Math.min(Math.max(node(flow.to).level, node(flow.from).level + 1), 4);
  }
  const levels = Math.max(...[...nodes.values()].map(entry => entry.level), 1);
  const columns = Array.from({ length: levels + 1 }, (_, level) => [...nodes.values()].filter(entry => entry.level === level));
  const gap = 34;
  const scale = Math.min(...columns.filter(col => col.length).map(col => (H - gap * (col.length - 1)) / col.reduce((sum, entry) => sum + Math.max(entry.in, entry.out), 0)));
  columns.forEach((col, level) => {
    const total = col.reduce((sum, entry) => sum + Math.max(entry.in, entry.out) * scale, 0) + gap * (col.length - 1);
    let y = (H - total) / 2;
    for (const entry of col) {
      Object.assign(entry, { x: (level / levels) * (W - 40), y, h: Math.max(entry.in, entry.out) * scale, outAt: y, inAt: y });
      y += entry.h + gap;
    }
  });
  [...nodes.values()].forEach((entry, i) => {
    entry.color = i;
  });
  return { nodes: [...nodes.values()], node, scale, levels };
}
defineLayout('sankey', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const W = 1640;
    const H = 560;
    const flows = (s.items || [])
      .slice(0, 12)
      .map((item, i) => ({ i, from: String(item.from || '').trim(), to: String(item.to || '').trim(), value: Math.max(numOf(item.value, ctx.lang), 0), text: item.value }))
      .filter(flow => flow.from && flow.to && flow.value > 0 && flow.from !== flow.to);
    if (!flows.length) return `<div class="X L-sankey">${chartText(s, r)}</div>`;
    const plan = sankeyPlan(flows, W, H);
    const seen = new Set();
    const bands = flows
      .map((flow, k) => {
        const [a, b] = [plan.node(flow.from), plan.node(flow.to)];
        const h = flow.value * plan.scale;
        const [y0, y1] = [a.outAt, b.inAt];
        a.outAt += h;
        b.inAt += h;
        const [x0, x1, mid] = [a.x + 40, b.x, (a.x + 40 + b.x) / 2];
        return `<g${r.attrs({ at: r.step ? a.level : 0, d: 260 + k * 60, fx: 'fade' })}><path class="X-band" style="fill:var(--p${(a.color % 6) + 1})" d="M${f1(x0)} ${f1(y0)}C${f1(mid)} ${f1(y0)} ${f1(mid)} ${f1(y1)} ${f1(x1)} ${f1(y1)}V${f1(y1 + h)}C${f1(mid)} ${f1(y1 + h)} ${f1(mid)} ${f1(y0 + h)} ${f1(x0)} ${f1(y0 + h)}Z"/></g>`;
      })
      .join('');
    const blocks = plan.nodes.map(entry => `<rect x="${f1(entry.x)}" y="${f1(entry.y)}" width="40" height="${f1(Math.max(entry.h, 4))}" style="fill:var(--p${(entry.color % 6) + 1})"/>`).join('');
    // The name of a node belongs to the first flow that uses it; its number is the sum of its flows.
    const names = plan.nodes
      .map(entry => {
        const flow = flows.find(f => f.from === entry.name || f.to === entry.name);
        const key = flow.from === entry.name ? 'from' : 'to';
        const sum = Math.max(entry.in, entry.out);
        const once = !seen.has(entry.name) && flows.filter(f => f.from === entry.name || f.to === entry.name).length === 1;
        seen.add(entry.name);
        return `<div class="X-node${entry.level === plan.levels ? ' is-last' : ''}" style="${spot(entry.level === plan.levels ? entry.x : entry.x + 40, entry.y + entry.h / 2, W, H)}"><strong${once ? ` data-f="items.${flow.i}.${key}"` : ''}>${esc(entry.name)}</strong><span>${esc(formatNum(sum, Number.isInteger(sum) ? 0 : 1, ctx.lang))}</span></div>`;
      })
      .join('');
    return `<div class="X L-sankey">${chartText(s, r)}<div class="X-stage" data-list="items">${stageSvg(bands + blocks, W, H)}${names}</div>${chartSource(s, r)}</div>`;
  },
  sample: () => ({ eyebrow: 'Herkunft', title: 'Empfehlungen bringen die meisten Aufträge.', unit: 'Anfragen im Quartal', items: [{ from: 'Empfehlung', to: 'Auftrag', value: '40' }, { from: 'Empfehlung', to: 'Absage', value: '10' }, { from: 'Website', to: 'Auftrag', value: '18' }, { from: 'Website', to: 'Absage', value: '26' }], source: 'Beispieldaten' }),
});

/* treemap ------------------------------------------------------------------------------------ */
/** Squarified treemap: rectangles {x, y, w, h} in the order of the values. */
function treemapPlan(values, W, H) {
  const total = values.reduce((sum, v) => sum + v, 0) || 1;
  const order = values.map((v, i) => ({ i, area: (v / total) * W * H })).sort((a, b) => b.area - a.area);
  const out = [];
  let [x, y, w, h] = [0, 0, W, H];
  const worst = (row, side) => {
    const sum = row.reduce((a, e) => a + e.area, 0);
    return Math.max(...row.map(e => Math.max((side * side * e.area) / (sum * sum), (sum * sum) / (side * side * e.area))));
  };
  while (order.length) {
    const side = Math.min(w, h);
    const row = [order.shift()];
    while (order.length && worst([...row, order[0]], side) <= worst(row, side)) row.push(order.shift());
    const thick = row.reduce((a, e) => a + e.area, 0) / side;
    let at = 0;
    for (const entry of row) {
      const long = entry.area / thick;
      out[entry.i] = w >= h ? { x, y: y + at, w: thick, h: long } : { x: x + at, y, w: long, h: thick };
      at += long;
    }
    if (w >= h) [x, w] = [x + thick, w - thick];
    else [y, h] = [y + thick, h - thick];
  }
  return out;
}
defineLayout('treemap', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 10);
    const plan = treemapPlan(items.map(item => Math.max(numOf(item.value, ctx.lang), 0.001)), 1640, 600);
    const cells = items
      .map((item, i) => {
        const { x, y, w, h } = plan[i];
        const size = clamp(Math.sqrt(w * h) / 9, 24, 72);
        return `<article data-item="items.${i}" style="${spot(x, y)};width:${((w / STAGE_W) * 100).toFixed(2)}%;height:${((h / STAGE_H) * 100).toFixed(2)}%;--f:${size.toFixed(0)}px;${tintOf(i)}"><div${r.attrs({ ...itemBuild(r, i, 220, 90), fx: 'zoom' })}>${r.t('b', '', `items.${i}.value`, item.value, { ph: '0' })}${r.t('h3', '', `items.${i}.label`, item.label || item.title, { ph: L('ph.label') })}</div></article>`;
      })
      .join('');
    return `<div class="X L-treemap">${chartText(s, r)}<div class="X-stage" data-list="items">${cells}</div>${chartSource(s, r)}</div>`;
  },
  sample: () => ({ eyebrow: 'Aufwand', title: 'Ein Drittel der Zeit steckt in Abstimmung.', unit: 'Stunden pro Woche', items: [{ label: 'Abstimmung', value: '34' }, { label: 'Umsetzung', value: '26' }, { label: 'Suche', value: '14' }, { label: 'Berichte', value: '12' }, { label: 'Reisen', value: '8' }, { label: 'Pausen', value: '6' }], source: 'Beispieldaten' }),
});

/* slope -------------------------------------------------------------------------------------- */
defineLayout('slope', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const items = (s.items || []).slice(0, 6);
    const all = items.flatMap(item => [numOf(item.from, ctx.lang), numOf(item.to, ctx.lang)]);
    const [low, high] = [Math.min(...all), Math.max(...all)];
    const y = value => 60 + (1 - (value - low) / (high - low || 1)) * 480;
    const highlight = Number(s.highlight) - 1;
    /** Names on one side keep a distance, so close values stay readable. */
    const places = key => {
      const order = items.map((item, i) => ({ i, y: y(numOf(item[key], ctx.lang)) })).sort((a, b) => a.y - b.y);
      for (let k = 1; k < order.length; k += 1) order[k].y = Math.max(order[k].y, order[k - 1].y + 66);
      const over = order.length ? order[order.length - 1].y - 560 : 0;
      if (over > 0) for (let k = order.length - 1, top = 560; k >= 0; k -= 1, top -= 66) order[k].y = Math.min(order[k].y, top);
      return order.reduce((out, entry) => ({ ...out, [entry.i]: entry.y }), {});
    };
    const [left, right] = [places('from'), places('to')];
    const lines = items
      .map((item, i) => {
        const [a, b] = [y(numOf(item.from, ctx.lang)), y(numOf(item.to, ctx.lang))];
        const color = `var(--p${(i % 6) + 1})`;
        return `<g class="X-slope${highlight >= 0 && i !== highlight ? ' is-quiet' : ''}"><g${r.attrs({ ...itemBuild(r, i, 260, 140), fx: 'draw' })}><path d="M560 ${f1(a)}L1080 ${f1(b)}" pathLength="1" style="stroke:${color}"/></g><circle cx="560" cy="${f1(a)}" r="14" style="fill:${color}"/><circle cx="1080" cy="${f1(b)}" r="14" style="fill:${color}"/></g>`;
      })
      .join('');
    const texts = items
      .map((item, i) => `<div class="X-from${i === highlight ? ' is-hi' : ''}" data-item="items.${i}" style="${spot(530, left[i])}">${r.t('span', '', `items.${i}.label`, item.label || item.title, { ph: L('ph.label') })}${r.t('b', '', `items.${i}.from`, item.from, { ph: '0' })}</div><div class="X-to${i === highlight ? ' is-hi' : ''}" style="${spot(1110, right[i])}">${r.t('b', '', `items.${i}.to`, item.to, { ph: '0' })}${r.t('span', '', `items.${i}.delta`, item.delta, { ph: '+0' })}</div>`)
      .join('');
    return `<div class="X L-slope">${chartText(s, r)}<div class="X-ends">${r.t('strong', '', 'left', s.left, { ph: T('Vorher', 'Before') })}${r.t('strong', '', 'right', s.right, { ph: T('Nachher', 'After') })}</div><div class="X-stage" data-list="items">${stageSvg(lines)}${texts}</div>${chartSource(s, r)}</div>`;
  },
  sample: () => ({ eyebrow: 'Vorher und nachher', title: 'Der Service holt auf.', unit: 'Zufriedenheit von 100', left: '2024', right: '2026', highlight: 1, items: [{ label: 'Service', from: '48', to: '81', delta: '+33' }, { label: 'Vertrieb', from: '62', to: '70', delta: '+8' }, { label: 'Technik', from: '71', to: '74', delta: '+3' }], source: 'Beispieldaten' }),
});

/* pictogram ---------------------------------------------------------------------------------- */
defineLayout('pictogram', {
  tint: true,
  render(s, r, ctx) {
    const max = clamp(Math.round(r.has(s.max) ? numOf(s.max, ctx.lang) : 10), 1, 100);
    const count = clamp(numOf(s.number, ctx.lang), 0, max);
    const cols = max <= 10 ? 5 : max <= 24 ? 6 : 10;
    const marks = Array.from({ length: max }, (_, i) => `<i class="${i < count ? 'is-on' : ''}"${r.attrs({ at: 0, d: 240 + i * (max > 30 ? 10 : 50), fx: 'pop' })}>${r.has(s.icon) ? icon(s.icon) : icon('person')}</i>`).join('');
    return `<div class="X L-pictogram"><div class="X-side is-counting"><div class="X-ratio" data-el="number">${r.t('b', '', 'number', s.number, { at: 0, d: 160, ph: '7' })}<span>${T('von', 'of')} ${r.t('em', '', 'max', s.max || '10')}</span></div>${r.heading()}${chartSource(s, r)}</div><div class="X-people${max <= 10 ? ' is-few' : ''}" data-el="icon" style="--cols:${cols}">${marks}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Umfrage', title: 'wünschen sich weniger Meetings.', number: '7', max: '10', icon: 'person', source: 'Beispieldaten' }),
});

/* heatmap ------------------------------------------------------------------------------------ */
defineLayout('heatmap', {
  tint: true,
  render(s, r, ctx) {
    const heads = pipes(s.labels).slice(0, 12);
    const items = (s.items || []).slice(0, 8);
    const rows = items.map(item => pipes(item.values).slice(0, 12));
    const cols = Math.max(heads.length, ...rows.map(row => row.length), 1);
    const all = rows.flat().map(v => numOf(v, ctx.lang));
    const [low, high] = [Math.min(...all, 0), Math.max(...all, 1)];
    const body = items
      .map(
        (item, i) =>
          `<div data-item="items.${i}"${r.attrs(itemBuild(r, i, 220, 80))}>${r.t('strong', '', `items.${i}.label`, item.label || item.title, { ph: L('ph.label') })}${Array.from({ length: cols }, (_, j) => {
            const share = rows[i][j] === undefined ? 0 : (numOf(rows[i][j], ctx.lang) - low) / (high - low || 1);
            return `<b class="${share > 0.55 ? 'is-strong' : ''}" style="--v:${(8 + share * 92).toFixed(0)}%"><span data-f="items.${i}.values|${j}">${esc(rows[i][j] ?? '')}</span></b>`;
          }).join('')}</div>`,
      )
      .join('');
    return `<div class="X L-heatmap">${chartText(s, r)}<div class="X-cells" style="--cols:${cols}" data-list="items"><div class="X-heads"><span></span>${heads.map((head, j) => `<span data-f="labels|${j}">${esc(head)}</span>`).join('')}</div>${body}</div>${chartSource(s, r)}</div>`;
  },
  sample: () => ({ eyebrow: 'Auslastung', title: 'Dienstags wird es eng.', unit: 'Anfragen je Stunde', labels: 'Mo | Di | Mi | Do | Fr', items: [{ label: '8–10 Uhr', values: '12 | 31 | 14 | 18 | 9' }, { label: '10–12 Uhr', values: '18 | 42 | 21 | 24 | 12' }, { label: '13–15 Uhr', values: '9 | 26 | 17 | 15 | 7' }], source: 'Beispieldaten' }),
});

/* calendar ----------------------------------------------------------------------------------- */
defineLayout('calendar', {
  tint: true,
  mode: 'step',
  render(s, r, ctx) {
    const now = new Date();
    const found = String(s.date || '').match(/(\d{4})\D(\d{1,2})/);
    const year = found ? Number(found[1]) : now.getFullYear();
    const month = found ? clamp(Number(found[2]), 1, 12) - 1 : now.getMonth();
    const lang = ctx.lang === 'en' ? 'en-GB' : 'de-DE';
    const days = new Date(year, month + 1, 0).getDate();
    const lead = (new Date(year, month, 1).getDay() + 6) % 7;
    const weeks = Math.ceil((lead + days) / 7);
    const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1).toLocaleDateString(lang, { weekday: 'short' }));
    const items = (s.items || []).slice(0, 10);
    const cells = Array.from({ length: weeks * 7 }, (_, i) => {
      const day = i - lead + 1;
      return `<span style="grid-row:${Math.floor(i / 7) + 1};grid-column:${(i % 7) + 1}" class="${i % 7 > 4 ? 'is-weekend' : ''}${day < 1 || day > days ? ' is-out' : ''}">${day < 1 || day > days ? '' : day}</span>`;
    }).join('');
    const lanes = {};
    const events = items
      .map((item, i) => {
        const [from, to] = [...String(item.date || '').matchAll(/\d{1,2}/g)].map(m => clamp(Number(m[0]), 1, days));
        if (!from) return '';
        const [start, end] = [lead + from - 1, lead + Math.max(to || from, from) - 1];
        // An event over a weekend continues in the next row; its name stands on the first part.
        const parts = [];
        for (let at = start; at <= end; at = (Math.floor(at / 7) + 1) * 7) parts.push([at, Math.min(end, Math.floor(at / 7) * 7 + 6)]);
        return parts
          .map(([a, b], k) => {
            const week = Math.floor(a / 7);
            const taken = (lanes[week] = lanes[week] || []);
            let lane = 0;
            while (taken.some(entry => entry.lane === lane && entry.a <= b && entry.b >= a)) lane += 1;
            taken.push({ lane, a, b });
            return lane > 1 ? '' : `<div class="X-event"${k ? '' : ` data-item="items.${i}"`} style="grid-row:${week + 1};grid-column:${(a % 7) + 1} / ${(b % 7) + 2};--lane:${lane};${tintOf(i)}"><div${r.attrs(itemBuild(r, i, 240, 90))}>${k ? '&nbsp;' : r.t('strong', '', `items.${i}.title`, item.title, { ph: L('ph.item') })}</div></div>`;
          })
          .join('');
      })
      .join('');
    const title = new Date(year, month, 1).toLocaleDateString(lang, { month: 'long', year: 'numeric' });
    return `<div class="X L-calendar"><div class="X-top">${r.heading()}<b class="X-month" data-el="date">${esc(title)}</b></div><div class="X-days">${names.map(name => `<span>${esc(name)}</span>`).join('')}</div><div class="X-weeks" style="--weeks:${weeks}" data-list="items">${cells}${events}</div></div>`;
  },
  sample: () => ({ eyebrow: 'Termine', title: 'Der März im Überblick.', date: '2027-03', items: [{ date: '2', title: 'Auftakt' }, { date: '8-11', title: 'Interviews' }, { date: '16', title: 'Workshop' }, { date: '22-24', title: 'Auswertung' }, { date: '30', title: 'Ergebnisse' }] }),
});
